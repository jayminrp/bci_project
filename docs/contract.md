# WebSocket contract  (ws://127.0.0.1:8000/ws)

window (ทุก 0.1 s ในช่วง 2.5-3.0 s หลัง cue):
{"type":"window","trial":12,"window":5,"pred":3,"label":"Tongue (ลิ้น)",
 "conf":0.64,"probs":[p0,p1,p2,p3],"final":true,"truth":2}

- pred: 0=Left 1=Right 2=Feet 3=Tongue
- final=true คือหน้าต่างสุดท้ายของ trial -> ใช้ pred นี้เป็นคำสั่งให้เกม
- truth: มีเฉพาะเดโมออฟไลน์ ไม่มีในระบบจริง
- {"type":"end"} เมื่อจบสตรีม