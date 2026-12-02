import asyncio
import logging
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from engine import run_engine

log = logging.getLogger("uvicorn.error")
clients = set()
stop = threading.Event()
engine_failed = threading.Event()


async def broadcast(msg):
    for ws in list(clients):
        try:
            await ws.send_json(msg)
        except Exception:
            clients.discard(ws)


async def close_all():
    for ws in list(clients):
        clients.discard(ws)
        try:
            await ws.close(code=1011, reason="engine failed")
        except Exception:
            pass                         # ไคลเอนต์หลุดไปก่อนแล้ว


def engine_worker(loop):
    """ถ้า engine พัง ต้องแจ้งทั้ง log และไคลเอนต์ ไม่ปล่อยให้หน้าจอค้างเงียบ ๆ"""
    emit = lambda msg: asyncio.run_coroutine_threadsafe(broadcast(msg), loop)
    try:
        run_engine(emit, stop)
    except Exception:
        log.exception("engine หยุดทำงาน")
        engine_failed.set()
        asyncio.run_coroutine_threadsafe(close_all(), loop)


@asynccontextmanager
async def lifespan(app):
    loop = asyncio.get_running_loop()
    threading.Thread(target=engine_worker, args=(loop,), daemon=True).start()
    yield
    stop.set()


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    if engine_failed.is_set():
        await ws.close(code=1011, reason="engine failed")
        return
    clients.add(ws)
    try:
        while True:
            await ws.receive_text()      # รอจนฝั่งเกมตัดการเชื่อมต่อ
    except WebSocketDisconnect:
        clients.discard(ws)