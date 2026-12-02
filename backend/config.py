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
MODEL_PATH = "csp_lda.joblib"