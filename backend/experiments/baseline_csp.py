import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from sklearn.metrics import cohen_kappa_score, confusion_matrix
from bci_common import load_trials

Xtr, ytr = load_trials("A01T.gdf", normalize=False)
Xte, yte = load_trials("A01E.gdf", "A01E.mat", normalize=False)

pipe = make_pipeline(CSP(n_components=8, log=True), LDA())
pipe.fit(Xtr.astype(np.float64), ytr)
pred = pipe.predict(Xte.astype(np.float64))

print(f"accuracy = {(pred == yte).mean()*100:.2f}%")
print(f"kappa    = {cohen_kappa_score(pred, yte):.3f}")
print(confusion_matrix(yte, pred))