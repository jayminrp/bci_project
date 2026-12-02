import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from sklearn.metrics import cohen_kappa_score
from bci_common import load_trials

for tmin, tmax in [(0, 4), (0.5, 2.5), (0.5, 3.5), (1.0, 3.0), (1.0, 4.0)]:
    Xtr, ytr = load_trials("A01T.gdf", normalize=False, tmin=tmin, tmax=tmax)
    Xte, yte = load_trials("A01E.gdf", "A01E.mat", normalize=False, tmin=tmin, tmax=tmax)
    pipe = make_pipeline(CSP(n_components=8, log=True), LDA())
    pipe.fit(Xtr.astype(np.float64), ytr)
    pred = pipe.predict(Xte.astype(np.float64))
    print(f"{tmin}-{tmax}s | acc {(pred == yte).mean()*100:.1f}% | kappa {cohen_kappa_score(pred, yte):.3f}")