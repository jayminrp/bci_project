import time
import numpy as np
import joblib
from pylsl import StreamInlet, resolve_byprop
from config import *
from dsp import StreamingBandpass
from bci_common import load_mat_labels, CLASSES

model = joblib.load(MODEL_PATH)
true = load_mat_labels("A01E.mat")                 # ใช้เทียบผลสด ๆ เท่านั้น ไม่ได้ป้อนให้โมเดล
A = round(WIN_TMIN * FS)                           # 125
B = round(WIN_TMAX * FS) + 1                       # 626 -> หน้าต่างยาว 501 samples


def connect(name):
    print("รอสตรีม", name)
    while True:
        found = resolve_byprop("name", name, timeout=2)
        if found:
            inlet = StreamInlet(found[0], max_buflen=60)
            inlet.open_stream()
            return inlet


eeg_in, mk_in = connect(EEG_STREAM), connect(MARKER_STREAM)
filt = StreamingBandpass()

buf = np.zeros((N_CHANS, 0))
offset = 0                                         # index ของ sample แรกใน buf
pending, done, correct, ended = [], 0, 0, False

while True:
    chunk, ts = eeg_in.pull_chunk(timeout=0.05, max_samples=FS)
    if ts:
        x = np.asarray(chunk, dtype=np.float64).T          # (22, n)
        buf = np.concatenate([buf, filt(x)], axis=1)       # กรองก่อนเก็บ

    msgs, _ = mk_in.pull_chunk(timeout=0.0)
    for m in msgs:
        if m[0] == "END":
            ended = True
        else:
            pending.append(int(m[0]))

    n_total = offset + buf.shape[1]
    for c in [c for c in pending if c + B <= n_total]:      # หน้าต่างครบแล้ว
        pending.remove(c)
        t0 = time.perf_counter()
        win = buf[:, c + A - offset: c + B - offset]        # (22, 501)
        proba = model.predict_proba(win[None])[0]
        pred = int(proba.argmax())
        ms = (time.perf_counter() - t0) * 1000
        ok = pred == true[done]
        correct += ok
        done += 1
        print(f"trial {done:3d}: ทาย {CLASSES[pred]:<14} conf {proba[pred]:.2f} | "
              f"เฉลย {CLASSES[true[done-1]]:<14} {'✅' if ok else '❌'} | "
              f"{ms:.1f} ms | acc สะสม {correct/done*100:.1f}%")

    if buf.shape[1] > 20 * FS:                              # เก็บแค่ 20 วินาทีล่าสุด
        drop = buf.shape[1] - 20 * FS
        buf, offset = buf[:, drop:], offset + drop

    if ended and not pending:
        break

print(f"\nสรุป: {correct}/{done} = {correct/done*100:.1f}%")