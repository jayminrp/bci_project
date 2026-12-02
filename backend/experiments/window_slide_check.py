import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from bci_common import load_trials

Xtr, ytr = load_trials("A01T.gdf", normalize=False, tmin=0.5, tmax=2.5, causal=True)
Xte, yte = load_trials("A01E.gdf", "A01E.mat", normalize=False, tmin=0.5, tmax=4.0, causal=True)
print("test shape:", Xte.shape)            # ควรได้ (288, 22, 876)

model = make_pipeline(CSP(n_components=8, log=True), LDA())
model.fit(Xtr.astype(np.float64), ytr)

# 16 หน้าต่าง ยาว 501 samples เลื่อนทีละ 25 samples (0.1 s)
P = np.stack([model.predict_proba(Xte[:, :, 25*k:25*k + 501].astype(np.float64))
              for k in range(16)])          # (16, 288, 4)

print("k | จบที่ (s หลัง cue) | acc หน้าต่างเดี่ยว | acc เฉลี่ยสะสม")
for k in range(16):
    single = (P[k].argmax(1) == yte).mean() * 100
    running = (P[:k + 1].mean(0).argmax(1) == yte).mean() * 100
    print(f"{k:2d} | {2.5 + 0.1*k:.1f} | {single:5.1f}% | {running:5.1f}%")