"""Inference engine: LSL -> กรอง -> ทำนาย -> emit(dict)

ข้อความที่ emit: status, cue, eeg, window, end (รายละเอียดใน docs/contract.md)
"""
import os
import numpy as np
from pylsl import StreamInlet, resolve_byprop
from pylsl.util import LostError, TimeoutError as LslTimeout
from bci_common import CLASSES, load_mat_labels
from config import (CH_NAMES, CHUNK, EEG_STREAM, FS, MARKER_STREAM, N_CHANS, N_WINDOWS,
                    STEP, TO_UV, WIN_TMAX, WIN_TMIN)
from decoder import DECODERS
from dsp import StreamingBandpass

A = round(WIN_TMIN * FS)          # 125
B = round(WIN_TMAX * FS) + 1      # 626 -> หน้าต่างยาว 501 samples
MODEL = os.environ.get("NEUROPLAY_MODEL", "ensemble")
SHOW = {name: CH_NAMES.index(name) for name in ("C3", "Cz", "C4")}
RECONNECT_WAIT = 3.0              # รอให้ outlet ของรอบก่อนหายไปก่อนค้นหาใหม่
SILENCE_LIMIT = 10.0              # ไม่มีข้อมูลนานเท่านี้ถือว่าสตรีมหลุด


def connect(name, stop_event):
    while not stop_event.is_set():
        found = resolve_byprop("name", name, timeout=2)
        if found:
            # recover=False: สตรีมหลุดแล้วต้องเริ่มนับตำแหน่งใหม่ ห้ามต่อเองเงียบ ๆ
            inlet = StreamInlet(found[0], max_buflen=60, recover=False)
            inlet.open_stream(timeout=10)
            return inlet
    return None


def run_engine(emit, stop_event):
    """รับสตรีมทีละรอบจนกว่าจะสั่งหยุด"""
    while not stop_event.is_set():
        emit({"type": "status", "state": "waiting"})
        eeg_in = mk_in = None
        try:                          # สตรีมอาจถูกปิดระหว่างเชื่อมต่อ (เช่นเปลี่ยน subject เร็ว ๆ)
            eeg_in = connect(EEG_STREAM, stop_event)
            mk_in = connect(MARKER_STREAM, stop_event)
            if eeg_in is None or mk_in is None:
                return
            run_session(eeg_in, mk_in, emit, stop_event)
        except (LostError, LslTimeout, TimeoutError) as e:
            emit({"type": "status", "state": "lost", "detail": str(e)})
        finally:
            for inlet in (eeg_in, mk_in):
                if inlet is not None:
                    inlet.close_stream()
        stop_event.wait(RECONNECT_WAIT)


def run_session(eeg_in, mk_in, emit, stop_event):
    info = eeg_in.info(timeout=10)                 # ต้องถือไว้ระหว่างอ่าน: desc() ชี้หน่วยความจำของ info
    meta = {k: info.desc().child_value(k) for k in ("subject", "demo", "speed")}
    subject = meta["subject"]
    if not subject:
        raise RuntimeError("สตรีมไม่ระบุ subject ใน metadata จึงเลือกโมเดลไม่ได้")
    demo = meta["demo"] == "1"         # เฉลยมีเฉพาะสตรีมจำลองจากไฟล์
    truth = load_mat_labels(f"{subject}E.mat") if demo else None

    decoder = DECODERS[MODEL](subject)
    display = StreamingBandpass()                  # 4-38 Hz สำหรับแสดงผล
    total, n_trial, ended, silent = 0, 0, False, 0.0
    active, shown = [], np.zeros((len(SHOW), 0))
    emit({"type": "status", "state": "streaming", "subject": subject,
          "model": decoder.name, "demo": demo, "speed": meta["speed"]})

    while not stop_event.is_set():
        chunk, ts = eeg_in.pull_chunk(timeout=0.05, max_samples=FS)
        if ts:
            silent = 0.0
            x = np.asarray(chunk, dtype=np.float64).T
            decoder.push(x)
            total += x.shape[1]
            shown = np.concatenate([shown, display(x)[list(SHOW.values())] * TO_UV], axis=1)
            while shown.shape[1] >= CHUNK:
                emit({"type": "eeg", "fs": FS, "band": "4-38 Hz", "unit": "uV",
                      "channels": {n: [round(float(v), 2) for v in shown[i, :CHUNK]]
                                   for i, n in enumerate(SHOW)}})
                shown = shown[:, CHUNK:]
        elif not ended:
            silent += 0.05
            if silent >= SILENCE_LIMIT:
                raise TimeoutError(f"ไม่มีข้อมูล EEG นาน {SILENCE_LIMIT:.0f} วินาที")

        for m in mk_in.pull_chunk(timeout=0.0)[0]:
            if m[0] == "END":
                ended = True
            else:
                n_trial += 1
                active.append(dict(id=n_trial, cue=int(m[0]), k=0, probs=[], announced=False))

        for tr in list(active):
            if not tr["announced"] and tr["cue"] <= total:
                tr["announced"] = True
                emit({"type": "cue", "trial": tr["id"]})
            while tr["k"] < N_WINDOWS and tr["cue"] + B + STEP * tr["k"] <= total:
                p = decoder.predict_proba(tr["cue"] + A + STEP * tr["k"], B - A)
                tr["probs"].append(p)
                mean = np.mean(tr["probs"], axis=0)               # smoothing: เฉลี่ยสะสม
                pred = int(mean.argmax())
                msg = {
                    "type": "window",
                    "trial": tr["id"],
                    "window": tr["k"],
                    "pred": pred,
                    "label": CLASSES[pred],
                    "conf": float(mean[pred]),
                    "probs": [float(v) for v in mean],
                    "final": tr["k"] == N_WINDOWS - 1,
                }
                if truth is not None:
                    msg["truth"] = int(truth[tr["id"] - 1])
                emit(msg)
                tr["k"] += 1
            if tr["k"] >= N_WINDOWS:
                active.remove(tr)

        if ended and not active:
            emit({"type": "end"})
            return
