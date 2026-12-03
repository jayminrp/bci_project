"""ผลของ data leakage ที่อ้างในบทความข้อ 3.3 (ชุด T เท่านั้น, สุ่มแบ่ง 80/20 10 ครั้ง, 0.5-3.0 วินาที)

notebook ของ Aitim และ Bagybek (ที่ให้ผล 81.8%) ฝึก CSP กับทุก trial ก่อนแบ่งข้อมูล แต่เลือกคุณลักษณะใน nested CV
แถว "CSP on all trials" จึงใกล้ notebook ที่สุด ส่วน "CSP+selection" ใกล้ไฟล์ fbcsp_pipeline.py ซึ่งไม่ใช่ที่มาของ 81.8%
เป็นการจำลองของเราเอง ไม่รวม ICA และการตัด trial ไม่ใช่การรันโค้ดของงานที่อ้าง
รันจาก backend/:  python experiments/article_leakage.py
"""
import sys
import warnings
from functools import partial
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mne
import numpy as np
from sklearn.feature_selection import mutual_info_classif
from sklearn.model_selection import StratifiedShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from scipy.linalg import eigh
from bci_common import LABELED_CUES
from config import DATA_DIR, N_CHANS, TO_UV
from fbmodel import CSP_REG, covariances, csp_features
from train_ensemble import epochs

warnings.filterwarnings("ignore")
mne.set_log_level("ERROR")
BANDS = [(4, 8), (8, 12), (10, 14), (12, 16), (16, 20), (20, 24), (22, 26), (26, 30)]
WINDOW, PAIRS = (125, 751), 4
mutual_info = partial(mutual_info_classif, random_state=0)


def features_source(subject):
    raw = mne.io.read_raw_gdf(DATA_DIR / f"{subject}T.gdf", preload=True)
    ev, ids = mne.events_from_annotations(raw)
    raw.pick(list(range(N_CHANS)))
    raw.filter(8, 28, fir_design="firwin")
    raw.set_eeg_reference("average")
    code = {ids[k]: i for i, k in enumerate(LABELED_CUES)}
    rows = [(e[0], code[e[2]]) for e in ev if e[2] in code]
    cues, y = [r[0] for r in rows], np.array([r[1] for r in rows])
    covs = [covariances(epochs(raw.copy().filter(*b, fir_design="firwin").get_data() * TO_UV, cues, *WINDOW), CSP_REG)
            for b in BANDS]
    return covs, y


def fit_csp(C, y):
    C = C / np.trace(C, axis1=1, axis2=2)[:, None, None]
    out = []
    for k in range(4):
        a, b = C[y == k].mean(0), C[y != k].mean(0)
        _, v = eigh(a, a + b)
        out.append(np.c_[v[:, :PAIRS], v[:, -PAIRS:]])
    return out


def features(covs, y, fit):
    return np.concatenate([csp_features(C, fit_csp(C[fit], y[fit])) for C in covs], axis=1)


def svc_predict(Xtr, ytr, Xte):
    return make_pipeline(StandardScaler(), LinearSVC(C=1, dual=False, max_iter=10000)).fit(Xtr, ytr).predict(Xte)


def ranked(X, y):
    return np.argsort(mutual_info(X, y))[::-1]


def nested(Xtr, ytr, Xte):
    score = {16: 0, 32: 0, 64: 0}
    for a, b in StratifiedShuffleSplit(3, test_size=.2, random_state=42).split(Xtr, ytr):
        o = ranked(Xtr[a], ytr[a])
        for k in score:
            score[k] += (svc_predict(Xtr[a][:, o[:k]], ytr[a], Xtr[b][:, o[:k]]) == ytr[b]).mean()
    o = ranked(Xtr, ytr)[:max(score, key=score.get)]
    return svc_predict(Xtr[:, o], ytr, Xte[:, o])


def run(subject):
    covs, y = features_source(subject)
    Xall = features(covs, y, np.arange(len(y)))
    leaked = ranked(Xall, y)[:64]
    acc = np.zeros(3)
    for tr, te in StratifiedShuffleSplit(10, test_size=.2, random_state=42).split(y, y):
        X = features(covs, y, tr)
        preds = (svc_predict(Xall[tr][:, leaked], y[tr], Xall[te][:, leaked]),
                 nested(Xall[tr], y[tr], Xall[te]), nested(X[tr], y[tr], X[te]))
        acc += [(p == y[te]).mean() * 10 for p in preds]
    return acc


if __name__ == "__main__":
    R = []
    for i in range(1, 10):
        R.append(run(f"A0{i}"))
        print(f"A0{i}", np.round(R[-1], 1), flush=True)
    for n, v in zip(("CSP+selection on all trials", "CSP on all trials", "leak-free"), np.mean(R, 0)):
        print(f"{n:30s}{v:.2f}")
