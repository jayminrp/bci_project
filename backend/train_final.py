import joblib
import numpy as np
from mne.decoding import CSP
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.pipeline import make_pipeline
from bci_common import load_trials
from config import WIN_TMIN, WIN_TMAX, MODEL_PATH

kw = dict(normalize=False, tmin=WIN_TMIN, tmax=WIN_TMAX, causal=True)
X, y = load_trials("A01T.gdf", **kw)
print("train:", X.shape)

pipe = make_pipeline(CSP(n_components=8, log=True), LDA())
pipe.fit(X.astype(np.float64), y)
joblib.dump(pipe, MODEL_PATH)
print("saved", MODEL_PATH)