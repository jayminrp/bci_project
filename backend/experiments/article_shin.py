"""ตารางที่ 6 ของบทความ: เทียบกับวิธีของ Shin และ Chung (2023) ในเงื่อนไขเดียวกัน

ฝึก T ทดสอบ E, หน้าต่างเดียว, ตัวกรอง causal  ชุด E ใช้รายงานผลเท่านั้น ไม่ใช้เลือกค่าใด
SHIN เขียนขึ้นใหม่ตามเปเปอร์ (9 แบนด์, Butterworth อันดับ 5, tangent space, RSSVM C=1, eps=5)
เปเปอร์ไม่ระบุชนิดตัวกรองและการตัด artifact จึงไม่ใช่โค้ดของผู้เขียน
รันจาก backend/:  python experiments/article_shin.py   (ผลเก็บใน experiments/article_shin.json)
"""
import json
import sys
import warnings
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mne
import numpy as np
from mne.decoding import CSP
from scipy.signal import sosfilt
from scipy.stats import wilcoxon
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.metrics import cohen_kappa_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from config import CSP_ORDER, FB_BANDS, TS_ORDER
from dsp import make_sos
from fbmodel import CSP_REG, N_CLASSES, FilterBankEnsemble, covariances
from train_ensemble import epochs, load_session

warnings.filterwarnings("ignore")
mne.set_log_level("ERROR")
WINDOWS = {"0.5-2.5": (125, 626), "0.5-4.0": (125, 1001)}
PUBLISHED = np.array([87.5, 54.9, 83.0, 66.0, 69.1, 54.9, 88.2, 79.9, 81.3])     # Table III ของเปเปอร์


class RSSVM:
    """Regular simplex SVM: แก้ปัญหา dual ด้วย coordinate descent (C, eps ตามเปเปอร์)"""

    def __init__(self, C=1.0, eps=5.0):
        self.C, self.eps = C, eps

    def fit(self, Z, y):
        u, _, _ = np.linalg.svd(np.eye(N_CLASSES) - 1 / N_CLASSES)
        self.V = u[:, :N_CLASSES - 1]
        self.V = self.V / np.linalg.norm(self.V, axis=1, keepdims=True)
        Z = np.c_[Z, np.ones(len(Z))]
        i = np.repeat(np.arange(len(y)), N_CLASSES - 1)
        other = np.concatenate([[k for k in range(N_CLASSES) if k != t] for t in y])
        D = 2 * (self.V[y[i]] - self.V[other])
        Q = (Z @ Z.T)[np.ix_(i, i)] * (D @ D.T)
        a, grad, diag = np.zeros(len(i)), np.full(len(i), -self.eps), np.diag(Q)
        rng = np.random.default_rng(0)
        for _ in range(300):
            largest = 0.0
            for j in rng.permutation(len(a)):
                step = min(max(a[j] - grad[j] / diag[j], 0.0), self.C) - a[j]
                if step:
                    grad += step * Q[:, j]
                    a[j] += step
                    largest = max(largest, abs(step) * np.sqrt(diag[j]))
            if largest < 1e-3:
                break
        self.W = (a[:, None] * Z[i]).T @ D
        return self

    def predict(self, Z):
        return (np.c_[Z, np.ones(len(Z))] @ self.W @ self.V.T).argmax(1)


def prepare(subject, session, window):
    x, cues, y = load_session(subject, session)

    def cut(sos):
        return epochs(sosfilt(sos, x, axis=-1), cues, *window)
    return (cut(make_sos()), [covariances(cut(make_sos(b, CSP_ORDER)), CSP_REG) for b in FB_BANDS],
            [covariances(cut(make_sos(b, TS_ORDER)), 0.0) for b in FB_BANDS], y)


def predict_all(train, test, tr=slice(None), te=slice(None)):
    X, Cc, Cr, y = train
    y = y[tr]
    m = FilterBankEnsemble().fit([c[tr] for c in Cc], [c[tr] for c in Cr], y)
    Z = m._ts([c[te] for c in test[2]])
    p = m.lda_csp_.predict_proba(m._csp([c[te] for c in test[1]]))
    q = m.lda_ts_.predict_proba(Z)
    return {"CSP+LDA": make_pipeline(CSP(n_components=8, log=True), LDA()).fit(X[tr], y).predict(test[0][te]),
            "FBCSP": p.argmax(1), "TS": q.argmax(1), "OURS": (p + q).argmax(1),
            "SHIN": RSSVM().fit(m._ts([c[tr] for c in Cr]), y).predict(Z)}


def main():
    out = {}
    for name, window in WINDOWS.items():
        acc, kappa, cv = {}, {}, {}
        for s in (f"A0{i}" for i in range(1, 10)):
            T, E = prepare(s, "T", window), prepare(s, "E", window)
            right = {}
            for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(T[3], T[3]):
                for m, p in predict_all(T, T, tr, te).items():
                    right[m] = right.get(m, 0) + int((p == T[3][te]).sum())
            for m, p in predict_all(T, E).items():
                cv.setdefault(m, []).append(100 * right[m] / len(T[3]))
                acc.setdefault(m, []).append(100 * float((p == E[3]).mean()))
                kappa.setdefault(m, []).append(float(cohen_kappa_score(E[3], p)))
            print(name, s, {m: round(v[-1], 1) for m, v in acc.items()}, flush=True)
        ours = np.array(acc["OURS"])
        rows = {m: dict(cv_T=float(np.mean(cv[m])), acc=float(np.mean(acc[m])), kappa=float(np.mean(kappa[m])),
                        per_subject=acc[m]) for m in acc}
        for m, other in [(m, np.array(v)) for m, v in acc.items() if m != "OURS"] + [("PUBLISHED", PUBLISHED)]:
            if m == "PUBLISHED" and name != "0.5-4.0":
                continue
            rows.setdefault(m, {}).update(p_vs_ours=float(wilcoxon(ours, other).pvalue),
                                          ours_wins=int((ours > other).sum()), ties=int((ours == other).sum()))
        out[name] = rows
        for m, r in rows.items():
            print(name, m, {k: round(v, 3) for k, v in r.items() if k != "per_subject"})
    Path(__file__).with_suffix(".json").write_text(json.dumps(out, indent=1), encoding="utf8")


if __name__ == "__main__":
    main()
