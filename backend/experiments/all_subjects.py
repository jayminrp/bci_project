import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from sklearn.metrics import cohen_kappa_score
from sklearn.model_selection import cross_val_score, StratifiedKFold
from bci_common import load_trials
from config import WIN_TMIN, WIN_TMAX

ANG = [0.68, 0.42, 0.75, 0.48, 0.40, 0.27, 0.77, 0.75, 0.61]   # kappa ผู้ชนะ (FBCSP) ต่อ subject
kw = dict(normalize=False, tmin=WIN_TMIN, tmax=WIN_TMAX, causal=True)

print("subj | CV acc บน T | acc บน E | kappa บน E | kappa Ang")
kappas = []
for s in range(1, 10):
    try:
        Xtr, ytr = load_trials(f"A0{s}T.gdf", **kw)
        Xte, yte = load_trials(f"A0{s}E.gdf", f"A0{s}E.mat", **kw)
    except Exception as e:
        print(f"A0{s} | ข้าม: {e}")
        continue
    Xtr, Xte = Xtr.astype(np.float64), Xte.astype(np.float64)

    make = lambda: make_pipeline(CSP(n_components=8, log=True), LDA())
    cv = cross_val_score(make(), Xtr, ytr, cv=StratifiedKFold(5, shuffle=True, random_state=0)).mean()
    pred = make().fit(Xtr, ytr).predict(Xte)
    k = cohen_kappa_score(pred, yte)
    kappas.append(k)
    print(f"A0{s} |   {cv*100:5.1f}%   | {(pred == yte).mean()*100:5.1f}% |   {k:.3f}    |   {ANG[s-1]:.2f}")

if kappas:
    print(f"\nkappa เฉลี่ย (n={len(kappas)}): {np.mean(kappas):.3f} ± {np.std(kappas):.3f}"
          f"   | Ang เฉลี่ย 9 คน: 0.57")