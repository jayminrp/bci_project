"""WebSocket server

/ws     สัญญาเดิม: ส่งเฉพาะ window และ end
/ws/ui  สำหรับหน้าเว็บ: เพิ่ม status, cue, eeg และรับ ping / select_subject
"""
import asyncio
import json
import logging
import re
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from config import report_path
from demo import DemoPlayer
from engine import run_engine

log = logging.getLogger("uvicorn.error")
stop = threading.Event()
engine_failed = threading.Event()

QUEUE_SIZE = 500                     # ~ 8 วินาทีของข้อความที่ความเร็ว x10
LEGACY_TYPES = {"window", "end"}


class Client:
    """คิวแยกต่อไคลเอนต์ จอที่ช้าจึงไม่หน่วงไคลเอนต์อื่น"""

    def __init__(self, ws, types=None):
        self.ws, self.types = ws, types
        self.queue = asyncio.Queue(QUEUE_SIZE)
        self.alive = True

    def offer(self, msg):
        if not self.alive or (self.types and msg["type"] not in self.types):
            return
        try:
            self.queue.put_nowait(msg)
        except asyncio.QueueFull:
            if msg["type"] != "eeg":     # กราฟขาดได้ แต่คำสั่งห้ามหาย: ตัดการเชื่อมต่อให้รู้ตัว
                self.alive = False
                asyncio.create_task(self.close(1013, "client too slow"))

    async def close(self, code, reason):
        self.alive = False
        clients.discard(self)
        try:
            await self.ws.close(code=code, reason=reason)
        except Exception:
            pass                         # ไคลเอนต์หลุดไปก่อนแล้ว

    async def sender(self):
        while self.alive:
            await self.ws.send_json(await self.queue.get())


clients: set[Client] = set()
last_status = {"type": "status", "state": "waiting"}


def publish(msg):
    """เรียกใน event loop เท่านั้น (ลำดับข้อความจึงคงเดิม)"""
    global last_status
    if msg["type"] == "status":
        last_status = msg
    elif msg["type"] == "end":
        last_status = {"type": "status", "state": "ended"}
    for c in list(clients):
        c.offer(msg)


async def close_all():
    for c in list(clients):
        await c.close(1011, "engine failed")


def external_stream():
    return last_status.get("state") == "streaming"


def demo_failed(subject, detail):
    publish({"type": "demo_error", "subject": subject, "detail": detail})


player = DemoPlayer(demo_failed)


def engine_worker(loop):
    """ถ้า engine พัง ต้องแจ้งทั้ง log และไคลเอนต์ ไม่ปล่อยให้หน้าจอค้างเงียบ ๆ"""
    try:
        run_engine(lambda msg: loop.call_soon_threadsafe(publish, msg), stop)
    except Exception:
        if stop.is_set():
            return
        log.exception("engine หยุดทำงาน")
        engine_failed.set()
        asyncio.run_coroutine_threadsafe(close_all(), loop)


@asynccontextmanager
async def lifespan(app):
    thread = threading.Thread(target=engine_worker, args=(asyncio.get_running_loop(),), daemon=True)
    thread.start()
    yield
    await player.stop()
    stop.set()
    await asyncio.to_thread(thread.join, 5)


app = FastAPI(lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_methods=["GET"],
                   allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"])


async def reply(text):
    """ตอบข้อความจากหน้าเว็บ คืน None ถ้าไม่รู้จัก"""
    try:
        msg = json.loads(text)
    except ValueError:
        return None
    if not isinstance(msg, dict):
        return None
    if msg.get("type") == "ping":
        return {"type": "pong"}
    if msg.get("type") == "select_subject":
        reason = await player.start(msg.get("subject"), msg.get("speed", 1), external_stream)
        return {"type": "subject_ack", "requested": msg.get("subject"),
                "accepted": reason is None, "reason": reason}
    return None


async def serve(ws, types=None):
    await ws.accept()
    if engine_failed.is_set():
        await ws.close(code=1011, reason="engine failed")
        return
    client = Client(ws, types)
    client.offer(last_status)
    clients.add(client)
    sender = asyncio.create_task(client.sender())
    try:
        while True:
            text = await ws.receive_text()
            if types is None and (answer := await reply(text)):
                client.offer(answer)
    except WebSocketDisconnect:
        pass
    finally:
        client.alive = False
        clients.discard(client)
        sender.cancel()
        await asyncio.gather(sender, return_exceptions=True)


@app.websocket("/ws")
async def ws_legacy(ws: WebSocket):
    await serve(ws, LEGACY_TYPES)


@app.websocket("/ws/ui")
async def ws_ui(ws: WebSocket):
    await serve(ws)


@app.get("/api/report/{subject}")
def report(subject: str):
    path = report_path(subject)
    if not re.fullmatch(r"A0[1-9]", subject) or not path.exists():
        raise HTTPException(404, "ไม่มีรายงานของ subject นี้ (รัน train_ensemble.py ก่อน)")
    return json.loads(path.read_text(encoding="utf-8"))
