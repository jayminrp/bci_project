"""ตัวเลขสถิติในบทความ: ตารางที่ 4-5, รูปที่ 2-3, ค่า p, เกณฑ์ conf และเวลาทำนาย

ต้องฝึกโมเดลก่อน (train_ensemble.py)  ชุด E ใช้รายงานผลเท่านั้น
รันจาก backend/:  python experiments/article_stats.py   (ผลเก็บใน experiments/article_stats.json)
"""
import json
import sys
import time
import warnings
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import joblib
import mne
import numpy as np
from mne.decoding import CSP
from scipy.signal import sosfilt
from scipy.stats import wilcoxon
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis as LDA
from sklearn.metrics import cohen_kappa_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from config import (CHUNK, CSP_ORDER, FB_BANDS, N_WINDOWS, STEP, TO_UV, TS_ORDER,
                    model_path, report_path)
from decoder import EnsembleDecoder
from dsp import make_sos
from fbmodel import CSP_REG, FilterBankEnsemble, covariances
from train_ensemble import A, B, epochs, load_session, window_covs

warnings.filterwarnings("ignore")
mne.set_log_level("ERROR")
SUBJECTS = [f"A0{i}" for i in range(1, 10)]
MODELS = ("csp", "fbcsp", "ts", "ens")
ANG = [.68, .42, .75, .48, .40, .27, .77, .75, .61]      # kappa ที่ Ang และคณะรายงาน
LONG = (125, 1001)                                       # 0.5-4.0 วินาที


def baseline_epochs(x, cues):
    g = sosfilt(make_sos(), x, axis=-1) / TO_UV
    return [epochs(g, cues, A + STEP * k, B + STEP * k) for k in range(N_WINDOWS)]


def probas(csp, ens, X, Cc, Cr, idx=slice(None)):
    """ความน่าจะเป็น [หน้าต่าง, trial, คลาส] ของแต่ละแบบจำลอง"""
    out = {m: [] for m in MODELS}
    for k in range(N_WINDOWS):
        p = ens.lda_csp_.predict_proba(ens._csp([c[idx] for c in Cc[k]]))
        q = ens.lda_ts_.predict_proba(ens._ts([c[idx] for c in Cr[k]]))
        for m, v in zip(MODELS, (csp.predict_proba(X[k][idx]), p, q, (p + q) / 2)):
            out[m].append(v)
    return {m: np.stack(v) for m, v in out.items()}


def fit_csp_lda(X, y):
    return make_pipeline(CSP(n_components=8, log=True), LDA()).fit(X, y)


def cv_on_T(X, Cc, Cr, y):
    P = {m: np.zeros((len(y), 4)) for m in MODELS}
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(y, y):
        ens = FilterBankEnsemble().fit([c[tr] for c in Cc[0]], [c[tr] for c in Cr[0]], y[tr])
        for m, p in probas(fit_csp_lda(X[0][tr], y[tr]), ens, X, Cc, Cr, te).items():
            P[m][te] = p.mean(0)
    return {m: float((p.argmax(1) == y).mean()) for m, p in P.items()}


def long_window(xT, cT, yT, xE, cE, yE):
    def covs(x, c):
        return [[covariances(epochs(sosfilt(make_sos(b, order), x, axis=-1), c, *LONG), reg)
                 for b in FB_BANDS] for order, reg in ((CSP_ORDER, CSP_REG), (TS_ORDER, 0.0))]
    pred = FilterBankEnsemble().fit(*covs(xT, cT), yT).predict_proba(*covs(xE, cE)).argmax(1)
    return float((pred == yE).mean()), float(cohen_kappa_score(yE, pred))


def latency(subject="A07"):
    """เวลาของ push ต่อก้อน 0.1 วินาที และ predict ต่อหน้าต่าง (ขึ้นกับเครื่องที่รัน)"""
    x, cues, _ = load_session(subject, "E")
    x = x / TO_UV
    origin = int(cues[0]) - 2500
    n = -(-(int(cues[-1]) + 1000 - origin) // CHUNK) * CHUNK      # เต็มก้อนแบบเดียวกับ streamer
    x = x[:, origin:origin + n]
    due = [int(c) - origin + A + STEP * k for c in cues for k in range(N_WINDOWS)]
    dec, push, pred = EnsembleDecoder(subject), [], []
    for end in range(CHUNK, x.shape[1] + 1, CHUNK):
        t = time.perf_counter()
        dec.push(x[:, end - CHUNK:end])
        push.append(time.perf_counter() - t)
        while due and due[0] + B - A <= end:
            t = time.perf_counter()
            dec.predict_proba(due.pop(0), B - A)
            pred.append(time.perf_counter() - t)
    return {n: dict(n=len(v), mean=np.mean(v) * 1e3, median=np.median(v) * 1e3,
                    p95=np.percentile(v, 95) * 1e3, max=np.max(v) * 1e3)
            for n, v in (("push_ms", push), ("predict_ms", pred))}


def holm(p):
    order, adj, top = np.argsort(p), [0.0] * len(p), 0.0
    for rank, i in enumerate(order):
        top = max(top, (len(p) - rank) * p[i])
        adj[i] = min(top, 1.0)
    return adj


def main():
    res = {m: {k: [] for k in ("cv", "correct6", "acc1", "kappa1", "acc6", "kappa6")} for m in MODELS}
    curve, gates, confs, longs = [], [], [], []
    for s in SUBJECTS:
        xT, cT, yT = load_session(s, "T")
        xE, cE, yE = load_session(s, "E")
        XT, XE = baseline_epochs(xT, cT), baseline_epochs(xE, cE)
        TCc, TCr = window_covs(xT, cT)
        P = probas(fit_csp_lda(XT[0], yT), joblib.load(model_path(s)), XE, *window_covs(xE, cE))
        for m, v in cv_on_T(XT, TCc, TCr, yT).items():
            res[m]["cv"].append(v)
        for m, p in P.items():
            for tag, q in (("1", p[0]), ("6", p.mean(0))):
                y = q.argmax(1)
                res[m]["acc" + tag].append(float((y == yE).mean()))
                res[m]["kappa" + tag].append(float(cohen_kappa_score(yE, y)))
            res[m]["correct6"].append(int((y == yE).sum()))
        p = P["ens"]
        curve.append([[float((q.argmax(1) == yE).mean()) for q in (p[k], p[:k + 1].mean(0))]
                      for k in range(N_WINDOWS)])
        conf, ok = p.mean(0).max(1), p.mean(0).argmax(1) == yE
        th = json.loads(Path(report_path(s)).read_text(encoding="utf8"))["conf_threshold"]
        gates.append([s, th, int((conf >= th).sum()), int(ok[conf >= th].sum())])
        confs += list(zip(conf, ok))
        longs.append(long_window(xT, cT, yT, xE, cE, yE))
        print(s, {m: res[m]["correct6"][-1] for m in MODELS}, flush=True)

    for m, v in res.items():
        print(m, {k: round(float(np.mean(x)), 4) for k, x in v.items() if k != "correct6"}, sum(v["correct6"]))
    others = ("csp", "fbcsp", "ts")
    p6 = [float(wilcoxon(res["ens"]["kappa6"], res[m]["kappa6"]).pvalue) for m in others]
    tests = dict(kappa6=dict(zip(others, p6)), kappa6_holm=dict(zip(others, holm(p6))),
                 kappa1={m: float(wilcoxon(res["ens"]["kappa1"], res[m]["kappa1"]).pvalue) for m in others},
                 vs_ang=float(wilcoxon(np.round(res["ens"]["kappa6"], 2), ANG).pvalue))
    conf, ok = map(np.array, zip(*confs))
    bins = [[lo, hi, int(i.sum()), float(ok[i].mean())]
            for lo, hi in ((0, .4), (.4, .6), (.6, .8), (.8, .9), (.9, 1.01))
            for i in [(conf >= lo) & (conf < hi)]]
    kept = sum(g[2] for g in gates)
    out = dict(models=res, wilcoxon=tests, curve=np.mean(curve, 0).tolist(), gates=gates,
               gate_kept=kept / len(ok), gate_acc=sum(g[3] for g in gates) / kept, conf_bins=bins,
               long_window=dict(zip(("acc", "kappa"), np.mean(longs, 0).tolist())), latency_A07=latency())
    print(json.dumps({k: v for k, v in out.items() if k != "models"}, indent=1))
    Path(__file__).with_suffix(".json").write_text(json.dumps(out, indent=1), encoding="utf8")


if __name__ == "__main__":
    main()
