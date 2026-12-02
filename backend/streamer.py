import time
import numpy as np
import mne
from pylsl import StreamInfo, StreamOutlet
from config import *

GDF = DATA_DIR / "A01E.gdf"
SPEED = 10          # 1 = เวลาจริง (ทั้งไฟล์ราว 35-40 นาที), 10 = เร็วขึ้น 10 เท่าไว้ทดสอบ

raw = mne.io.read_raw_gdf(GDF, preload=True)
events, ev = mne.events_from_annotations(raw)
cues = events[events[:, 2] == ev["783"], 0] - raw.first_samp
raw.pick(list(range(N_CHANS)))
data = raw.get_data().astype(np.float32)           # หน่วยโวลต์เหมือนตอนเทรน

start = max(int(cues[0]) - 10 * FS, 0)             # เริ่มก่อน cue แรก 10 วินาที (ให้ตัวกรองนิ่ง)
cue_idx = [int(c) - start for c in cues]           # ตำแหน่ง cue นับจากจุดเริ่มสตรีม
end = int(cues[-1]) + 4 * FS

eeg = StreamOutlet(StreamInfo(EEG_STREAM, "EEG", N_CHANS, FS, "float32", "sim-eeg"))
mk = StreamOutlet(StreamInfo(MARKER_STREAM, "Markers", 1, 0, "string", "sim-mk"))

print("รอ receiver เชื่อมต่อ...")
while not (eeg.have_consumers() and mk.have_consumers()):
    time.sleep(0.2)
print(f"เริ่มสตรีม {len(cue_idx)} trials | SPEED x{SPEED}")

pending = list(cue_idx)
t_next = time.perf_counter()
for s in range(start, end, CHUNK):
    pos = s - start
    while pending and pending[0] < pos + CHUNK:     # ส่ง marker ก่อนก้อนที่มี cue
        mk.push_sample([str(pending.pop(0))])
    eeg.push_chunk(data[:, s:s + CHUNK].T)
    t_next += CHUNK / FS / SPEED
    time.sleep(max(0.0, t_next - time.perf_counter()))

mk.push_sample(["END"])
time.sleep(1)
print("จบสตรีม")