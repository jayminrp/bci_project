# NeuroPlay

**การพัฒนาเกมเชิงโต้ตอบสำหรับระบบเชื่อมต่อสมองกับคอมพิวเตอร์ผ่านการจำแนกจินตภาพการเคลื่อนไหว**
(NeuroPlay: An Interactive Game for Brain-Computer Interface via Motor Imagery Classification)

ณัฐพัชร์ รีศิริวัฒนกุล, รพีพรรณวดี โปรดปราน · คณะวิศวกรรมศาสตร์ มหาวิทยาลัยธรรมศาสตร์

ต้นแบบระบบ BCI แบบสตรีมที่จำแนกจินตภาพการเคลื่อนไหว 4 คลาส (มือซ้าย มือขวา เท้า ลิ้น) จาก EEG 22 ช่อง
ของชุดข้อมูล BCI Competition IV 2a แล้วแสดงสัญญาณ แปลผลแบบจำลอง และใช้ผลจำแนกบังคับแมวในเกมบนเว็บ

> **ข้อจำกัดสำคัญ:** สัญญาณคือการเล่นซ้ำ EEG จริงที่บันทึกไว้ (session E ของ 9 subjects) ผ่าน Lab Streaming Layer
> ไม่ใช่การวัดสด ปุ่ม Real EEG บนหน้าเว็บถูกล็อกไว้ ระบบยังไม่ได้ทดสอบกับอุปกรณ์ EEG จริงและยังไม่ได้ประเมินกับผู้ใช้

## ผลโดยสรุป

| | ค่า |
|---|---|
| Accuracy / kappa เฉลี่ย 9 subjects (ฝึก T ทดสอบ E) | **69.60% / 0.595** |
| CSP+LDA หน้าต่างเดียว (แบบจำลองฐาน) | 59.03% / 0.454 |
| ผลสตรีมเทียบออฟไลน์ (จำนวน trial ที่ถูก) | ตรงกันครบ 9 subjects |
| เวลาทำนายต่อหน้าต่าง (A07) | เฉลี่ย 5.45 ms (p95 6.72 ms) |
| เวลาออกคำตัดสิน | 3.0 วินาทีหลัง cue |

| | A01 | A02 | A03 | A04 | A05 | A06 | A07 | A08 | A09 | เฉลี่ย |
|---|---|---|---|---|---|---|---|---|---|---|
| ถูก/288 | 239 | 133 | 231 | 187 | 176 | 138 | 243 | 231 | 226 | 1,804/2,592 |
| Acc (%) | 83.0 | 46.2 | 80.2 | 64.9 | 61.1 | 47.9 | 84.4 | 80.2 | 78.5 | **69.6** |
| Kappa | .773 | .282 | .736 | .532 | .481 | .306 | .792 | .736 | .713 | **.595** |

## สถาปัตยกรรม

```
ไฟล์ GDF (session E) -> streamer.py --LSL--> engine.py -> decoder.py -> server.py --WebSocket--> React + Canvas 2D
                                              (จับคู่ cue)  (กรอง 9 แถบ,       (/ws, /ws/ui,
                                                            FBCSP + tangent     /api/report)
                                                            space, 6 หน้าต่าง)
```

ขั้นตอนต่อ trial: กรองแบบ causal 9 แถบ (4-40 Hz) ทีละก้อน 25 ตัวอย่าง → เมื่อได้ marker ของ cue ตัดหน้าต่าง 2 วินาที
(501 ตัวอย่าง) 6 หน้าต่างที่สิ้นสุด 2.5, 2.6, …, 3.0 วินาทีหลัง cue → เฉลี่ยความน่าจะเป็นของ FBCSP กับ Riemannian
tangent space (แต่ละตัวใช้ shrinkage LDA) → เฉลี่ยสะสมข้าม 6 หน้าต่าง → หน้าต่างสุดท้ายคือคำตัดสิน
หน้าเว็บส่งคำสั่งเข้าเกมเมื่อ conf ถึงเกณฑ์รายบุคคลที่เลือกจาก out-of-fold บนชุด T

### โครงสร้างโค้ด

| `backend/` | หน้าที่ |
|---|---|
| `config.py` | ค่าคงที่ (250 Hz, 22 ช่อง, แถบความถี่, ช่วงหน้าต่าง, ชื่อสตรีม) |
| `bci_common.py` | อ่านไฟล์ GDF และฉลากจาก `.mat` |
| `dsp.py` | ตัวกรอง Butterworth และตัวกรองแบบสตรีมที่คงสถานะ |
| `fbmodel.py` | CSP, Riemannian tangent space, shrinkage LDA และการรวมผล (สมการที่ 1-7 ในบทความ) |
| `decoder.py` | rolling buffer 6 วินาทีและตัวเรียกแบบจำลอง |
| `engine.py` | รับ LSL ตัด 6 หน้าต่างต่อ cue และส่งผล (อัลกอริทึมที่ 2) |
| `streamer.py` | ตัวจำลองอุปกรณ์: เล่นไฟล์ session E ออกเป็นสตรีม LSL |
| `demo.py`, `server.py` | FastAPI, WebSocket และการเปิด streamer ตามที่หน้าเว็บเลือก |
| `train_ensemble.py` | ฝึกแบบจำลองรายบุคคล เลือกเกณฑ์ conf และสร้างรายงาน (อัลกอริทึมที่ 1) |
| `train_final.py` | ฝึกแบบจำลองฐาน CSP+LDA ของ A01 (ใช้ตรวจว่าระบบสตรีมไม่เปลี่ยนผล) |
| `tests/`, `tools/ws_test.py` | unit test และการทดสอบทั้งระบบผ่าน WebSocket |
| `experiments/` | สคริปต์ที่ใช้สร้างตัวเลขในบทความ (ดูหัวข้อ [ทำซ้ำผลในบทความ](#ทำซ้ำผลในบทความ)) |

| `frontend/src/` | หน้าที่ |
|---|---|
| `App.tsx` | รับผลจำแนก กรองด้วยเกณฑ์ conf และส่งคำสั่งเข้าเกม |
| `components/` | กราฟสัญญาณและสเปกตรัม ความน่าจะเป็น แผงแปลผล (ERD/ERS, confusion matrix, รายแถบ, เกณฑ์) และเกม |
| `engine/` | ตัวเกมบน Canvas 2D |
| `services/wsClient.ts` | การเชื่อมต่อ WebSocket |

รูปแบบข้อความ WebSocket และ REST อยู่ใน [docs/contract.md](docs/contract.md)

## ติดตั้ง

ทดสอบกับ Windows 11, Python 3.14 และ Node.js 26 เวอร์ชันแพ็กเกจ Python อยู่ใน [requirements.txt](requirements.txt)

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd frontend; npm install; cd ..
```

### ข้อมูล

ดาวน์โหลดชุดข้อมูล 2a จาก [BCI Competition IV](https://www.bbci.de/competition/iv/) (ฉลากของ session E เผยแพร่แยกใน
[หน้าผลการแข่งขัน](https://www.bbci.de/competition/iv/results/index.html)) แล้ววางไว้ใน `backend/data/raw/` (ไม่อยู่ใน git)

```
backend/data/raw/
  A01T.gdf ... A09T.gdf    session T (ฝึกสอน ฉลากอยู่ในไฟล์)
  A01E.gdf ... A09E.gdf    session E (ทดสอบ)
  A01E.mat ... A09E.mat    ฉลากของ session E
```

### ฝึกแบบจำลอง

```powershell
cd backend
python train_ensemble.py          # ทุก subject (ราว 5 นาที) หรือ python train_ensemble.py A01
```

ได้ `models/fb_A0x.joblib` และ `models/report_A0x.json` พร้อมพิมพ์ accuracy บน E และเกณฑ์ conf ของแต่ละ subject
ชุด E ใช้รายงานผลเท่านั้น ไม่ใช้เลือกค่าใด

## รัน

เปิดสองหน้าต่าง (เปิด venv ไว้ทั้งคู่)

```powershell
cd backend;  uvicorn server:app --host 127.0.0.1 --port 8000
cd frontend; npm run dev
```

เปิด http://127.0.0.1:3000 เลือกความเร็ว x1 (เวลาจริง ราว 39 นาทีต่อ session) หรือ x10 แล้วกดเลือก subject
เซิร์ฟเวอร์จะเปิด `streamer.py` ให้เอง หรือรันเองด้วย `python streamer.py --subject A01 --speed 10`
(ใช้ได้ทีละแบบ เซิร์ฟเวอร์จะปฏิเสธการสาธิตจากหน้าเว็บเมื่อมีสตรีมภายนอกอยู่)

แต่ละ cue จะมีผลหน้าต่างเข้ามา 6 ครั้ง ผลสุดท้ายที่ 3.0 วินาทีหลัง cue คือคำตัดสินที่เกมใช้
ทิศในเกม: มือซ้าย = ซ้าย, มือขวา = ขวา, ลิ้น = ขึ้น, เท้า = ลง ขณะมีสตรีม EEG คีย์บอร์ดถูกปิด

## ทดสอบ

```powershell
cd backend
python -m unittest discover -s tests     # 9 การทดสอบ
python tools\ws_test.py                  # เปิด server ก่อน แล้วเล่น A01 (จากหน้าเว็บหรือ streamer.py)
cd ..\frontend; npm run lint; npm run build
```

`ws_test.py` ตรวจว่าได้ครบ 288 trials และข้อความ end สำหรับ A01 ต้องได้ 239/288
ถ้าตั้ง `NEUROPLAY_MODEL=csp_lda` ก่อนเปิด server (ใช้แบบจำลองฐานจาก `train_final.py`) ต้องได้ 200/288

## ทำซ้ำผลในบทความ

รันจาก `backend/` หลังฝึกแบบจำลองแล้ว ชุด E ใช้รายงานผลเท่านั้น

| ผลในบทความ | สคริปต์ | ผลลัพธ์ |
|---|---|---|
| ตารางที่ 4, 5, รูปที่ 3, ค่า p (Wilcoxon + Holm), เกณฑ์ conf, เวลาทำนาย (ข้อ 3.1, 3.3, 3.4) | `experiments/article_stats.py` | `experiments/article_stats.json` |
| ตารางที่ 6 (เทียบกับ Shin และ Chung) | `experiments/article_shin.py` | `experiments/article_shin.json` |
| การจำลอง data leakage (ข้อ 3.3) | `experiments/article_leakage.py` | พิมพ์ทางหน้าจอ |
| รูปที่ 1-3 | `experiments/article_figures.py` (รัน `article_stats.py` ก่อน) | ไฟล์ PNG |
| ตารางที่ 7 (สตรีมเทียบออฟไลน์) | `tools/ws_test.py` ขณะสตรีมแต่ละ subject เทียบกับ `eval_E.correct` ใน `models/report_A0x.json` | |
| ตารางที่ 8 (confusion matrix รวม) | ผลรวมของ `eval_E.confusion` ใน `models/report_A0x.json` | |
| ผลเบื้องต้นบน A01 (ข้อ 3.2) | `experiments/sweep_window.py`, `causal_check.py`, `cv_sweep.py` | พิมพ์ทางหน้าจอ |
| EEGNet บน A01 (ข้อ 3.1) | `experiments/eegnet/train.py`, `eval.py` (ต้องติดตั้ง torch และ braindecode เพิ่ม) | |

ผล EEGNet และผลเบื้องต้นในข้อ 3.2 เป็นค่าจากการทดลองก่อนหน้าที่ไม่ได้รันซ้ำ

## ข้อจำกัด

- เล่นซ้ำข้อมูลที่บันทึกไว้ ยังไม่ผ่านอุปกรณ์จริง และระบุตำแหน่ง cue ด้วยลำดับตัวอย่าง จึงยังไม่รองรับข้อมูลสูญหาย
  (อุปกรณ์จริงต้องแปลง timestamp ของ marker เป็นเลขตัวอย่าง หรือแก้ engine ให้ใช้ timestamp)
- ต้องฝึกรายบุคคลและอาศัย cue ไม่มีการตรวจจับช่วงพัก ไม่มีการปรับเทียบข้ามบุคคลหรือข้ามวัน
- ช่วงหน้าต่าง 0.5-2.5 วินาทีเลือกโดยดูผลของแบบจำลองฐานบน A01E แล้วใช้ค่าเดียวกันกับทั้ง 9 subjects (บทความข้อ 2.8 และ 3.2)
  ผลของ A01 จึงอาจสูงเกินจริง หากไม่นับ A01 accuracy เฉลี่ย 8 subjects คือ 67.9%
  ส่วนโครงสร้างแบบจำลองและเกณฑ์ conf เลือกจาก session T เท่านั้น
- A02 และ A06 ได้ accuracy ไม่ถึง 50% คลาสเท้าและลิ้นแม่นยำน้อยกว่าคลาสมือ (64.0% เทียบกับ 75.2%)
- ไม่มีการตัด trial หรือแก้สัญญาณรบกวน และค่า conf ยังไม่ได้ calibrate
- แผง ERD/ERS และรายแถบความถี่แสดงลักษณะของข้อมูล ไม่ใช่เหตุผลของการตัดสินแต่ละ trial

การใช้กับอุปกรณ์ EEG ของผู้ใช้เอง (ข้อกำหนดของสตรีม marker และการฝึกรายบุคคล) อธิบายไว้ในบทความข้อ 2.9
และ [docs/contract.md](docs/contract.md)

## การใช้ปัญญาประดิษฐ์

โค้ดหน้าเว็บและเกมตั้งต้นสร้างด้วย Google AI Studio ส่วนประมวลผล ระบบสตรีม การเชื่อมต่อหน้าเว็บ และสคริปต์วิเคราะห์ผล
เขียนและแก้โดยมี Claude Opus 5.5 ผ่าน Claude Code ช่วย ระบบไม่เรียกใช้แบบจำลองภาษาขณะทำงาน
ตัวเลขทุกค่ามาจากการรันโค้ดกับชุดข้อมูลจริง

## เอกสารอ้างอิงหลัก

- Brunner et al. (2008). BCI Competition 2008 – Graz data set A.
- Ang et al. (2012). Filter Bank Common Spatial Pattern algorithm on BCI Competition IV Datasets 2a and 2b. *Frontiers in Neuroscience* 6:39.
- Barachant et al. (2012). Multiclass Brain–Computer Interface Classification by Riemannian Geometry. *IEEE TBME* 59(4).
- Shin and Chung (2023). Multi-class Motor Imagery Classification using Multi-class SVM with Multi-band Riemannian Tangent Space Mapping. *BCI Winter Conference*.
