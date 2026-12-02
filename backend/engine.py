import numpy as np
import joblib
from pylsl import StreamInlet, resolve_byprop
from config import *
from dsp import StreamingBandpass
from bci_common import load_mat_labels, CLASSES

A = round(WIN_TMIN * FS)          # 125
B = round(WIN_TMAX * FS) + 1      # 626 -> หน้าต่างยาว 501 samples


def connect(name):
    while True:
        found = resolve_byprop("name", name, timeout=2)
        if found:
            inlet = StreamInlet(found[0], max_buflen=60)
            inlet.open_stream()
            return inlet


def run_engine(emit, stop_event):
    """emit(dict) ถูกเรียกทุกครั้งที่มีผลทำนายใหม่"""
    model = joblib.load(MODEL_PATH)
    truth = load_mat_labels("A01E.mat")      # ใช้แนบไปกับผลเพื่อทดสอบเดโมเท่านั้น

    eeg_in, mk_in = connect(EEG_STREAM), connect(MARKER_STREAM)
    filt = StreamingBandpass()
    buf, offset = np.zeros((N_CHANS, 0)), 0
    active, n_trial, ended = [], 0, False

    while not stop_event.is_set():
        chunk, ts = eeg_in.pull_chunk(timeout=0.05, max_samples=FS)
        if ts:
            x = np.asarray(chunk, dtype=np.float64).T
            buf = np.concatenate([buf, filt(x)], axis=1)

        msgs, _ = mk_in.pull_chunk(timeout=0.0)
        for m in msgs:
            if m[0] == "END":
                ended = True
            else:
                n_trial += 1
                active.append(dict(id=n_trial, cue=int(m[0]), k=0, probs=[]))

        n_total = offset + buf.shape[1]
        for tr in list(active):
            while tr["k"] < N_WINDOWS and tr["cue"] + B + STEP * tr["k"] <= n_total:
                s = tr["cue"] + A + STEP * tr["k"] - offset
                win = buf[:, s:s + (B - A)]                       # (22, 501)
                p = model.predict_proba(win[None])[0]
                tr["probs"].append(p)
                mean = np.mean(tr["probs"], axis=0)               # smoothing: เฉลี่ยสะสม
                pred = int(mean.argmax())
                emit({
                    "type": "window",
                    "trial": tr["id"],
                    "window": tr["k"],
                    "pred": pred,
                    "label": CLASSES[pred],
                    "conf": float(mean[pred]),
                    "probs": [float(v) for v in mean],
                    "final": tr["k"] == N_WINDOWS - 1,
                    "truth": int(truth[tr["id"] - 1]),            # เดโมเท่านั้น ลบทิ้งเมื่อใช้จริง
                })
                tr["k"] += 1
            if tr["k"] >= N_WINDOWS:
                active.remove(tr)

        if buf.shape[1] > 20 * FS:                                # เก็บ 20 วินาทีล่าสุด
            drop = buf.shape[1] - 20 * FS
            buf, offset = buf[:, drop:], offset + drop

        if ended and not active:
            emit({"type": "end"})
            break