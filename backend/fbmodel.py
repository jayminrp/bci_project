"""โมเดลหลัก: เฉลี่ยความน่าจะเป็นของ FBCSP และ Riemannian tangent space (9 แบนด์ 4-40 Hz)

ทั้งสองส่วนใช้แค่ covariance ของแต่ละแบนด์ จึงรับ covariance ไม่ใช่สัญญาณดิบ
โครงสร้างและค่าคงที่เลือกจาก CV บนชุด T เท่านั้น
"""
import numpy as np
from scipy.linalg import eigh
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from config import N_CHANS

N_CLASSES = 4
CSP_PAIRS = 2            # ตัวกรอง CSP หัว-ท้าย อย่างละ 2 ต่อคลาสต่อแบนด์
CSP_REG = 0.01           # กัน covariance ของ FBCSP ใกล้ singular
MEAN_ITER = 12           # รอบสูงสุดของการหาค่าเฉลี่ยแบบ Riemannian

_IU = np.triu_indices(N_CHANS)
_WEIGHT = np.where(_IU[0] == _IU[1], 1.0, np.sqrt(2.0))


def covariances(X, reg):
    """X: (n, ช่อง, เวลา) -> (n, ช่อง, ช่อง)"""
    X = X - X.mean(axis=2, keepdims=True)
    C = np.einsum("nct,ndt->ncd", X, X, optimize=True) / (X.shape[2] - 1)
    scale = np.trace(C, axis1=1, axis2=2) / C.shape[1]
    return (1 - reg) * C + reg * scale[:, None, None] * np.eye(C.shape[1])


def _sym_map(C, f):
    """ใช้ฟังก์ชัน f กับ eigenvalue ของเมทริกซ์สมมาตร"""
    w, v = np.linalg.eigh(C)
    return (v * f(w)[..., None, :]) @ np.swapaxes(v, -1, -2)


def _log(C):
    return _sym_map(C, lambda w: np.log(np.maximum(w, 1e-12)))


def _sqrt(C):
    return _sym_map(C, lambda w: np.sqrt(np.maximum(w, 1e-12)))


def _inv_sqrt(C):
    return _sym_map(C, lambda w: 1 / np.sqrt(np.maximum(w, 1e-12)))


def riemannian_mean(C):
    M = C.mean(axis=0)
    for _ in range(MEAN_ITER):
        root, inv = _sqrt(M), _inv_sqrt(M)
        J = _log(inv @ C @ inv).mean(axis=0)
        M = root @ _sym_map(J, np.exp) @ root
        if np.linalg.norm(J) < 1e-5:
            break
    return M


def tangent_space(C, inv_root):
    """ฉาย covariance ลงระนาบสัมผัสที่ค่าเฉลี่ยของชุดฝึก -> เวกเตอร์ธรรมดา"""
    return _log(inv_root @ C @ inv_root)[:, _IU[0], _IU[1]] * _WEIGHT


def fit_csp(C, y):
    """CSP แบบ one-vs-rest: list ของตัวกรอง (ช่อง, 2*CSP_PAIRS) ต่อคลาส"""
    C = C / np.trace(C, axis1=1, axis2=2)[:, None, None]
    filters = []
    for k in range(N_CLASSES):
        a, b = C[y == k].mean(axis=0), C[y != k].mean(axis=0)
        _, v = eigh(a, a + b)
        filters.append(np.c_[v[:, :CSP_PAIRS], v[:, -CSP_PAIRS:]])
    return filters


def csp_features(C, filters):
    out = []
    for W in filters:
        p = np.einsum("ci,ncd,di->ni", W, C, W, optimize=True)
        out.append(np.log(p / p.sum(axis=1, keepdims=True)))
    return np.concatenate(out, axis=1)


def shrinkage_lda():
    return LDA(solver="lsqr", shrinkage="auto")


class FilterBankEnsemble:
    """Cc, Cr: list ต่อแบนด์ของ covariance (n, ช่อง, ช่อง) สำหรับ FBCSP และ Riemannian"""

    def fit(self, Cc, Cr, y):
        self.csp_ = [fit_csp(C, y) for C in Cc]
        self.inv_ = [_inv_sqrt(riemannian_mean(C)) for C in Cr]
        self.lda_csp_ = shrinkage_lda().fit(self._csp(Cc), y)
        self.lda_ts_ = shrinkage_lda().fit(self._ts(Cr), y)
        return self

    def _csp(self, Cc):
        return np.concatenate([csp_features(C, f) for C, f in zip(Cc, self.csp_)], axis=1)

    def _ts(self, Cr):
        return np.concatenate([tangent_space(C, m) for C, m in zip(Cr, self.inv_)], axis=1)

    def predict_proba(self, Cc, Cr):
        return (self.lda_csp_.predict_proba(self._csp(Cc))
                + self.lda_ts_.predict_proba(self._ts(Cr))) / 2

    def predict_proba_window(self, csp_win, ts_win):
        """หน้าต่างเดียวจากสตรีม: (แบนด์, ช่อง, เวลา) หน่วย µV"""
        Cc = [covariances(w[None], CSP_REG) for w in csp_win]
        Cr = [covariances(w[None], 0.0) for w in ts_win]
        return self.predict_proba(Cc, Cr)[0]
