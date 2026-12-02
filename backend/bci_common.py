from pathlib import Path
from config import DATA_DIR

def _resolve(p):
    p = Path(p)
    return p if p.exists() else DATA_DIR / p

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)
warnings.filterwarnings("ignore", message="Channel names are not unique")

import numpy as np
import scipy.io
import mne
from scipy.signal import butter, sosfilt
from dsp import make_sos

mne.set_log_level("WARNING")

N_CHANS = 22
CLASSES = ["Left (ซ้าย)", "Right (ขวา)", "Feet (เท้า)", "Tongue (ลิ้น)"]
LABELED_CUES = ["769", "770", "771", "772"]


def load_mat_labels(path):
    path = _resolve(path)
    """รองรับ A0xE.mat (ตัวแปร classlabel) และ A0xT.mat (struct data)"""
    mat = scipy.io.loadmat(path, squeeze_me=True, struct_as_record=False)
    if "classlabel" in mat:
        return np.asarray(mat["classlabel"]).ravel().astype(int) - 1
    if "data" in mat:
        ys = []
        for run in np.atleast_1d(mat["data"]):
            y = np.atleast_1d(np.asarray(run.y)).ravel()
            if y.size > 0:
                ys.append(y)
        return (np.concatenate(ys).astype(int) - 1) if ys else np.array([], dtype=int)
    keys = [k for k in mat if not k.startswith("__")]
    raise KeyError(f"ไม่พบ 'classlabel' หรือ 'data' ใน {path} | ตัวแปรที่มี: {keys}")




def load_trials(gdf_path, mat_path=None, normalize=True, tmin=0.0, tmax=4.0, causal=False):
    gdf_path = _resolve(gdf_path)
    raw = mne.io.read_raw_gdf(gdf_path, preload=True)
    raw.pick(list(range(N_CHANS))) 
    if causal:
        sos = make_sos()
        raw.apply_function(lambda x: sosfilt(sos, x), channel_wise=True)
    else:         # 22 ช่อง EEG แรก
        raw.filter(4.0, 38.0)

    events, ev_dict = mne.events_from_annotations(raw)

    if "769" in ev_dict:                    # ไฟล์ T: label อยู่ใน GDF
        ids = {k: ev_dict[k] for k in LABELED_CUES if k in ev_dict}
        epochs = mne.Epochs(raw, events, event_id=ids, tmin=tmin, tmax=tmax,
                            baseline=None, preload=True)
        id2label = {ev_dict[k]: i for i, k in enumerate(LABELED_CUES) if k in ev_dict}
        y = np.array([id2label[e] for e in epochs.events[:, -1]])
    elif "783" in ev_dict:                  # ไฟล์ E: label อยู่ใน .mat
        epochs = mne.Epochs(raw, events, event_id={"783": ev_dict["783"]},
                            tmin=tmin, tmax=tmax, baseline=None, preload=True)
        if mat_path is None:
            raise ValueError("ไฟล์ E ต้องมี .mat สำหรับ label")
        y = load_mat_labels(mat_path)
        if len(y) != len(epochs):
            raise RuntimeError(f"label {len(y)} ข้อ != epochs {len(epochs)} ข้อ")
    else:
        raise RuntimeError(f"ไม่พบ cue event, มี: {sorted(ev_dict)}")

    X = epochs.get_data()[:, :N_CHANS, :]   # (n, 22, 1001)
    if normalize:
        # z-score ต่อ trial ต่อช่อง (แก้ปัญหาสเกลหน่วยโวลต์)
        X = (X - X.mean(axis=2, keepdims=True)) / (X.std(axis=2, keepdims=True) + 1e-8)
    return X.astype(np.float32), y