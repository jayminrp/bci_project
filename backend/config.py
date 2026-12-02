from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data" / "raw"
MODEL_DIR = ROOT / "models"
MODEL_PATH = MODEL_DIR / "csp_lda.joblib"

FS = 250
N_WINDOWS = 6      # หน้าต่างต่อ trial (จบที่ 2.5 ... 3.0 s หลัง cue)
STEP = 25          # เลื่อนทีละ 0.1 s
N_CHANS = 22
BAND = (4.0, 38.0)
ORDER = 4
WIN_TMIN, WIN_TMAX = 0.5, 2.5      # วินาทีหลัง cue
CHUNK = 25                          # 0.1 วินาทีต่อก้อน
EEG_STREAM = "NeuroPlay-EEG"
MARKER_STREAM = "NeuroPlay-Markers"

# โมเดลหลัก (filter-bank ensemble)
FB_BANDS = [(4.0 + 4 * i, 8.0 + 4 * i) for i in range(9)]
CSP_ORDER, TS_ORDER = 4, 5          # อันดับตัวกรองของส่วน FBCSP / Riemannian
TO_UV = 1e6                         # โวลต์ -> ไมโครโวลต์
CH_NAMES = ["Fz", "FC3", "FC1", "FCz", "FC2", "FC4", "C5", "C3", "C1", "Cz", "C2", "C4",
            "C6", "CP3", "CP1", "CPz", "CP2", "CP4", "P1", "Pz", "P2", "POz"]


def model_path(subject):
    return MODEL_DIR / f"fb_{subject}.joblib"


def report_path(subject):
    return MODEL_DIR / f"report_{subject}.json"
