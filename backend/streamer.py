import argparse
import sys
import time
import numpy as np
import mne
from pylsl import StreamInfo, StreamOutlet
from config import *

args = argparse.ArgumentParser(description="จำลองสตรีม EEG จากไฟล์ชุด E")
args.add_argument("--subject", default="A01", choices=[f"A0{i}" for i in range(1, 10)])
args.add_argument("--speed", type=float, default=10, help="1 = เวลาจริง (ราว 35-40 นาที)")
args = args.parse_args()

GDF = DATA_DIR / f"{args.subject}E.gdf"
SPEED = args.speed

raw = mne.io.read_raw_gdf(GDF, preload=True)
events, ev = mne.events_from_annotations(raw)
cues = events[events[:, 2] == ev["783"], 0] - raw.first_samp
raw.pick(list(range(N_CHANS)))
data = raw.get_data().astype(np.float32)           # หน่วยโวลต์เหมือนตอนเทรน

start = max(int(cues[0]) - 10 * FS, 0)             # เริ่มก่อน cue แรก 10 วินาที (ให้ตัวกรองนิ่ง)
cue_idx = [int(c) - start for c in cues]           # ตำแหน่ง cue นับจากจุดเริ่มสตรีม
end = int(cues[-1]) + 4 * FS

info = StreamInfo(EEG_STREAM, "EEG", N_CHANS, FS, "float32", "sim-eeg")
meta = info.desc()
meta.append_child_value("subject", args.subject)
meta.append_child_value("demo", "1")                # มีเฉลย ใช้ทดสอบเท่านั้น
meta.append_child_value("speed", f"{SPEED:g}")
eeg = StreamOutlet(info)
mk = StreamOutlet(StreamInfo(MARKER_STREAM, "Markers", 1, 0, "string", "sim-mk"))

print("รอ receiver เชื่อมต่อ...")
while not (eeg.have_consumers() and mk.have_consumers()):
    time.sleep(0.2)
print(f"เริ่มสตรีม {len(cue_idx)} trials | SPEED x{SPEED}")

pending = list(cue_idx)
t_next = time.perf_counter()
for s in range(start, end, CHUNK):
    if not (eeg.have_consumers() and mk.have_consumers()):
        # ถ้าเล่นต่อ receiver ที่มาทีหลังจะเริ่มนับ trial ผิดตำแหน่ง เฉลยจะเหลื่อม
        sys.exit("receiver หลุด หยุดสตรีม")
    pos = s - start
    while pending and pending[0] < pos + CHUNK:     # ส่ง marker ก่อนก้อนที่มี cue
        mk.push_sample([str(pending.pop(0))])
    eeg.push_chunk(data[:, s:s + CHUNK].T)
    t_next += CHUNK / FS / SPEED
    time.sleep(max(0.0, t_next - time.perf_counter()))

mk.push_sample(["END"])
time.sleep(1)
print("จบสตรีม")