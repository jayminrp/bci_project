# NeuroPlay

ระบบ BCI แบบจินตนาการการเคลื่อนไหว 4 คลาส (มือซ้าย มือขวา เท้า ลิ้น) ที่ถอดรหัส EEG ทีละก้อนแบบสตรีม
แสดงผลเป็นกราฟ แปลผลโมเดล และใช้ผลทำนายบังคับเกม

> **Demonstration เท่านั้น:** สัญญาณคือการเล่นซ้ำ EEG จริงที่บันทึกไว้ (BCI Competition IV 2a, 9 คน, session E)
> ไม่ใช่การวัดสด ปุ่ม Real EEG ถูกล็อกไว้สำหรับอนาคต ยังไม่มีการเชื่อมต่ออุปกรณ์

## สถาปัตยกรรม

```
ไฟล์ GDF -> streamer.py -> LSL -> engine.py -> decoder.py -> server.py (WebSocket) -> React + Canvas
                                   (นับ cue)    (กรอง+ทำนาย)
```

| ไฟล์ใน `backend/` | หน้าที่ |
|---|---|
| `config.py` | ค่าตั้งต้นทั้งหมด |
| `streamer.py` | เล่นไฟล์ session E ออกเป็นสตรีม LSL |
| `demo.py` | เปิด/ปิด streamer ตาม subject ที่หน้าเว็บเลือก (ทีละคน) |
| `dsp.py` | ตัวกรอง causal แบบสตรีม |
| `fbmodel.py` | โมเดล FBCSP + Riemannian tangent space |
| `decoder.py` | บัฟเฟอร์และการทำนายหน้าต่าง |
| `engine.py` | จับคู่ cue กับข้อมูล ทำนาย 6 หน้าต่างต่อ trial |
| `server.py` | WebSocket และ API รายงาน |
| `train_ensemble.py` | ฝึกด้วย session T และสร้างรายงานแปลผล |
| `experiments/article_stats.py`, `article_shin.py`, `article_leakage.py`, `article_figures.py` | ตัวเลขสถิติ การเทียบกับ Shin และ Chung การจำลอง data leakage และรูปที่ 1-3 ของบทความ |

รูปแบบข้อความอยู่ใน [docs/contract.md](docs/contract.md)

## ติดตั้ง

ทดสอบกับ Windows 11, Python 3.14, Node.js 26

```powershell
python -m venv venv
venv\Scripts\python.exe -m pip install -r requirements.txt
cd frontend; npm install; cd ..
```

1. วางไฟล์ `A01T.gdf`, `A01T.mat`, `A01E.gdf`, `A01E.mat` ถึง `A09` ไว้ใน `backend/data/raw/` (ไม่อยู่ใน git)
2. ฝึกโมเดลทั้ง 9 คน (ราว 5 นาที): `cd backend; ..\venv\Scripts\python.exe train_ensemble.py`

## รัน

```powershell
cd backend;  ..\venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000
cd frontend; npm run dev
```

เปิด http://127.0.0.1:3000 เลือก x1 (เวลาจริง) หรือ x10 แล้วกด subject

## ทดสอบ

```powershell
cd backend
..\venv\Scripts\python.exe -m unittest discover -s tests      # unit test
..\venv\Scripts\python.exe tools\ws_test.py                   # ทั้งระบบ: เปิด server ก่อน แล้วรัน streamer.py อีกหน้าต่าง
cd ..\frontend; npm run lint; npm run build
```

`ws_test.py` กับ A01 ต้องได้ 239/288 และเมื่อตั้ง `NEUROPLAY_MODEL=csp_lda` ก่อนเปิด server ต้องได้ 200/288
(โมเดล baseline สร้างด้วย `train_final.py`)

## ผล

ฝึกด้วย session T ทดสอบด้วย session E, ตัดสินที่ 3.0 วินาทีหลัง cue, รันผ่านสตรีมครบรอบ (x10) ได้จำนวนถูกเท่ากับออฟไลน์ทุกคน

| | A01 | A02 | A03 | A04 | A05 | A06 | A07 | A08 | A09 | เฉลี่ย |
|---|---|---|---|---|---|---|---|---|---|---|
| ถูก/288 | 239 | 133 | 231 | 187 | 176 | 138 | 243 | 231 | 226 | |
| Acc % | 83.0 | 46.2 | 80.2 | 64.9 | 61.1 | 47.9 | 84.4 | 80.2 | 78.5 | **69.60** |
| Kappa | .773 | .282 | .736 | .532 | .481 | .306 | .792 | .736 | .713 | **.595** |

baseline CSP+LDA หน้าต่างเดียว: 59.03%, kappa 0.454

## ข้อจำกัด

- **ที่มาของช่วงเวลา 0.5–2.5 วินาทีและ 6 หน้าต่าง:** ช่วง 0.5–2.5 วินาทีเลือกโดยดูผลของแบบจำลองฐาน (CSP+LDA) บน session E ของ A01
  แล้วใช้ค่าเดียวกันกับทั้ง 9 คน (ตามที่บันทึกไว้ในบทความ ข้อ 2.6 และ 3.2)
  ส่วนเหตุผลของจำนวน 6 หน้าต่างไม่มีบันทึก มีเพียงสคริปต์ `experiments/window_slide_check.py` ที่เทียบค่านี้บน session E ของ A01
  ผลของ A01 จึงอาจสูงเกินจริง หากไม่นับ A01 ค่าเฉลี่ย 8 คนคือ 67.93%
  ส่วนชนิดโมเดลและเกณฑ์ conf เลือกจาก session T เท่านั้น
- A02 และ A06 ถูกไม่ถึง 50%
- ต้องมี cue ไม่มีการตรวจจับช่วงพัก (idle)
- การจับเวลา cue อิงลำดับ sample ยังไม่รองรับอุปกรณ์จริงที่ข้อมูลอาจหาย
- แผง ERD และรายแบนด์แสดงลักษณะข้อมูล ไม่ใช่เหตุผลของการตัดสินแต่ละ trial
- โมเดลฝึกแยกรายคน ไม่ได้ทดสอบข้ามคน
