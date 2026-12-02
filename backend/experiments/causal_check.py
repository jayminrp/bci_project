import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from sklearn.metrics import cohen_kappa_score
from bci_common import load_trials

for causal in [False, True]:
    kw = dict(normalize=False, tmin=0.5, tmax=2.5, causal=causal)
    Xtr, ytr = load_trials("A01T.gdf", **kw)
    Xte, yte = load_trials("A01E.gdf", "A01E.mat", **kw)
    pipe = make_pipeline(CSP(n_components=8, log=True), LDA())
    pipe.fit(Xtr.astype(np.float64), ytr)
    pred = pipe.predict(Xte.astype(np.float64))
    print(f"causal={causal} | acc {(pred == yte).mean()*100:.1f}% | kappa {cohen_kappa_score(pred, yte):.3f}")