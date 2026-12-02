# WebSocket contract

## ws://127.0.0.1:8000/ws (สัญญาเดิม ไม่เปลี่ยน)

window (ทุก 0.1 s ในช่วง 2.5-3.0 s หลัง cue):
{"type":"window","trial":12,"window":5,"pred":3,"label":"Tongue (ลิ้น)",
 "conf":0.64,"probs":[p0,p1,p2,p3],"final":true,"truth":2}

- pred: 0=Left 1=Right 2=Feet 3=Tongue
- label คือชื่อของ pred ไม่ใช่เฉลย
- final=true คือหน้าต่างสุดท้ายของ trial -> ใช้ pred นี้เป็นคำสั่งให้เกม
- truth: มีเฉพาะสตรีมจำลองจากไฟล์ ไม่มีในระบบจริง
- {"type":"end"} เมื่อจบสตรีม จากนั้น engine รอสตรีมรอบถัดไปเอง
- ปิดด้วยรหัส 1011 = engine พัง, 1013 = ไคลเอนต์รับไม่ทัน

## ws://127.0.0.1:8000/ws/ui (หน้าเว็บ)

ข้อความ window และ end เหมือนด้านบน และเพิ่ม
- {"type":"status","state":"waiting|streaming|lost|ended","subject":"A01","model":"...","demo":true,"speed":"10"}
  (subject, model, demo, speed มีเฉพาะ streaming)
- {"type":"cue","trial":12}
- {"type":"eeg","fs":250,"band":"4-38 Hz","unit":"uV","channels":{"C3":[25 ค่า],"Cz":[...],"C4":[...]}}
  เป็นสัญญาณหลังกรอง ไม่ใช่ดิบ และอาจถูกข้ามเมื่อจอรับไม่ทัน (window ไม่ถูกข้าม)

หน้าเว็บส่งได้
- {"type":"ping"} -> {"type":"pong"}
- {"type":"select_subject","subject":"A03"} -> {"type":"subject_ack","requested":"A03","active":"A01","accepted":false}
  subject ถูกกำหนดโดยสตรีม (streamer.py --subject) ไม่ใช่หน้าเว็บ

## GET http://127.0.0.1:8000/api/report/A01

ผลประเมินออฟไลน์และข้อมูลแปลผลจาก train_ensemble.py (404 ถ้ายังไม่ได้ฝึก)
