"""ฝึกโมเดลหลักทุก subject (ชุด T) และสร้างรายงานแปลผลสำหรับหน้าแสดงผล

ชุด E ใช้รายงานผลเท่านั้น ไม่มีค่าใดถูกเลือกจากชุด E
รันจาก backend/:  python train_ensemble.py [A01 A02 ...]
"""
import json
import sys
import numpy as np
import joblib
import mne
from scipy.signal import sosfilt
from sklearn.metrics import cohen_kappa_score, confusion_matrix
from sklearn.model_selection import StratifiedKFold
from bci_common import LABELED_CUES, load_mat_labels
from config import (DATA_DIR, MODEL_DIR, FS, N_CHANS, N_WINDOWS, STEP, WIN_TMIN, WIN_TMAX,
                    FB_BANDS, CSP_ORDER, TS_ORDER, TO_UV, CH_NAMES, model_path, report_path)
from dsp import make_sos
from fbmodel import (FilterBankEnsemble, covariances, csp_features, fit_csp,
                     shrinkage_lda, CSP_REG)

A, B = round(WIN_TMIN * FS), round(WIN_TMAX * FS) + 1
MIN_COVERAGE, TARGET_ACC = 0.5, 0.75      # กติกาเลือกเกณฑ์ conf (ใช้ T out-of-fold เท่านั้น)


def load_session(subject, session):
    raw = mne.io.read_raw_gdf(DATA_DIR / f"{subject}{session}.gdf", preload=True)
    ev, ids = mne.events_from_annotations(raw)
    x = raw.get_data()[:N_CHANS] * TO_UV
    if session == "T":
        code = {ids[k]: i for i, k in enumerate(LABELED_CUES)}
        rows = [(e[0], code[e[2]]) for e in ev if e[2] in code]
        cues, y = np.array([r[0] for r in rows]), np.array([r[1] for r in rows])
    else:
        cues, y = ev[ev[:, 2] == ids["783"], 0], load_mat_labels(f"{subject}E.mat")
    if len(cues) != len(y):
        raise RuntimeError(f"{subject}{session}: cue {len(cues)} != label {len(y)}")
    return x, cues, y


def epochs(x, cues, start, stop):
    return np.stack([x[:, c + start:c + stop] for c in cues])


def window_covs(x, cues):
    """คืน (Cc, Cr) แต่ละตัวจัดเป็น [หน้าต่าง][แบนด์] -> (n, ช่อง, ช่อง)"""
    out = []
    for order, reg in ((CSP_ORDER, CSP_REG), (TS_ORDER, 0.0)):
        per_band = []
        for band in FB_BANDS:
            f = sosfilt(make_sos(band, order), x, axis=-1)
            per_band.append([covariances(epochs(f, cues, A + STEP * k, B + STEP * k), reg)
                             for k in range(N_WINDOWS)])
        out.append([[b[k] for b in per_band] for k in range(N_WINDOWS)])
    return out


def mean_proba(model, Cc, Cr, idx=slice(None)):
    """ค่าเฉลี่ยความน่าจะเป็นของ 6 หน้าต่าง เหมือนที่ engine ใช้ตัดสิน"""
    return np.mean([model.predict_proba([c[idx] for c in Cc[k]], [c[idx] for c in Cr[k]])
                    for k in range(N_WINDOWS)], axis=0)


def scores(y, pred):
    return dict(acc=float((pred == y).mean()), kappa=float(cohen_kappa_score(y, pred)),
                n=int(len(y)), correct=int((pred == y).sum()),
                confusion=confusion_matrix(y, pred, labels=range(4)).tolist())


def confidence_curve(y, P):
    conf, ok = P.max(axis=1), P.argmax(axis=1) == y
    curve = []
    for t in np.arange(0.25, 0.96, 0.05):
        keep = conf >= t
        curve.append(dict(threshold=round(float(t), 2), coverage=float(keep.mean()),
                          acc=float(ok[keep].mean()) if keep.any() else None))
    usable = [c for c in curve if c["coverage"] >= MIN_COVERAGE]
    good = [c for c in usable if c["acc"] >= TARGET_ACC]
    # ถึงเป้าแล้วเลือกเกณฑ์ต่ำสุด (ได้คำสั่งมากสุด) ถ้าไม่ถึงเลือกเกณฑ์สูงสุดที่ยังเหลือ trial พอ
    return curve, (good[0] if good else usable[-1])["threshold"]


def erd_maps(x, cues, y):
    """ERD% = (กำลังช่วงจินตนาการ - ก่อน cue) / ก่อน cue ; ติดลบ = กำลังลด"""
    out = {}
    for name, band in (("mu", (8.0, 12.0)), ("beta", (16.0, 24.0))):
        p = sosfilt(make_sos(band, CSP_ORDER), x, axis=-1) ** 2
        ref = epochs(p, cues, -round(1.5 * FS), -round(0.5 * FS)).mean(axis=2)
        act = epochs(p, cues, A, B).mean(axis=2)
        out[name] = [(100 * (act[y == k].mean(0) / ref[y == k].mean(0) - 1)).round(2).tolist()
                     for k in range(4)]
    return out


def train(subject):
    xT, cT, yT = load_session(subject, "T")
    Cc, Cr = window_covs(xT, cT)

    oof, band_ok = np.zeros((len(yT), 4)), np.zeros(len(FB_BANDS))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=0).split(yT, yT):
        fold = FilterBankEnsemble().fit([c[tr] for c in Cc[0]], [c[tr] for c in Cr[0]], yT[tr])
        oof[te] = mean_proba(fold, Cc, Cr, te)
        for b, C in enumerate(Cc[0]):
            W = fit_csp(C[tr], yT[tr])
            lda = shrinkage_lda().fit(csp_features(C[tr], W), yT[tr])
            band_ok[b] += (lda.predict(csp_features(C[te], W)) == yT[te]).sum()

    model = FilterBankEnsemble().fit(Cc[0], Cr[0], yT)
    joblib.dump(model, model_path(subject))

    xE, cE, yE = load_session(subject, "E")
    eval_e = scores(yE, mean_proba(model, *window_covs(xE, cE)).argmax(axis=1))
    curve, threshold = confidence_curve(yT, oof)
    report = dict(subject=subject, model="FBCSP + Riemannian TS (shrinkage LDA)",
                  window=[WIN_TMIN, WIN_TMAX], n_windows=N_WINDOWS,
                  cv_T=scores(yT, oof.argmax(axis=1)), eval_E=eval_e,
                  conf_curve_T=curve, conf_threshold=threshold,
                  bands=[list(b) for b in FB_BANDS],
                  band_acc_T=(band_ok / len(yT)).tolist(),
                  ch_names=CH_NAMES, erd_T=erd_maps(xT, cT, yT))
    report_path(subject).write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    MODEL_DIR.mkdir(exist_ok=True)
    done = []
    for s in sys.argv[1:] or [f"A0{i}" for i in range(1, 10)]:
        r = train(s)
        done.append(r)
        e = r["eval_E"]
        print(f"{s} | CV T {r['cv_T']['acc']*100:5.1f}% | E {e['correct']}/{e['n']} = {e['acc']*100:5.1f}%"
              f" kappa {e['kappa']:.3f} | conf >= {r['conf_threshold']}", flush=True)
    print(f"เฉลี่ย E: acc {np.mean([r['eval_E']['acc'] for r in done])*100:.2f}%"
          f" kappa {np.mean([r['eval_E']['kappa'] for r in done]):.3f}")
