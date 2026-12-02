import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import cross_val_score, StratifiedKFold
from bci_common import load_trials
from config import WIN_TMIN, WIN_TMAX

kw = dict(normalize=False, tmin=WIN_TMIN, tmax=WIN_TMAX, causal=True)
data = {}
for s in range(1, 10):                       # โหลดแต่ละไฟล์ครั้งเดียว
    X, y = load_trials(f"A0{s}T.gdf", **kw)
    data[s] = (X.astype(np.float64), y)

variants = {
    "baseline CSP8 + LDA":         lambda: make_pipeline(CSP(n_components=8, log=True), LDA()),
    "CSP4 + LDA":                  lambda: make_pipeline(CSP(n_components=4, log=True), LDA()),
    "CSP12 + LDA":                 lambda: make_pipeline(CSP(n_components=12, log=True), LDA()),
    "CSP8 reg=ledoit_wolf + LDA":  lambda: make_pipeline(CSP(n_components=8, reg="ledoit_wolf", log=True), LDA()),
    "CSP8 + LDA shrinkage":        lambda: make_pipeline(CSP(n_components=8, log=True),
                                                         LDA(solver="lsqr", shrinkage="auto")),
}

cv = StratifiedKFold(5, shuffle=True, random_state=0)
print(f"{'variant':<30}" + " ".join(f"A0{s}" for s in range(1, 10)) + "  | เฉลี่ย")
for name, make in variants.items():
    accs = [cross_val_score(make(), *data[s], cv=cv).mean() * 100 for s in range(1, 10)]
    print(f"{name:<30}" + " ".join(f"{a:3.0f}" for a in accs) + f"  | {np.mean(accs):.1f}%")