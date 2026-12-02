import asyncio
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from engine import run_engine

clients = set()
stop = threading.Event()


async def broadcast(msg):
    for ws in list(clients):
        try:
            await ws.send_json(msg)
        except Exception:
            clients.discard(ws)


@asynccontextmanager
async def lifespan(app):
    loop = asyncio.get_running_loop()
    emit = lambda msg: asyncio.run_coroutine_threadsafe(broadcast(msg), loop)
    threading.Thread(target=run_engine, args=(emit, stop), daemon=True).start()
    yield
    stop.set()


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    clients.add(ws)
    try:
        while True:
            await ws.receive_text()      # รอจนฝั่งเกมตัดการเชื่อมต่อ
    except WebSocketDisconnect:
        clients.discard(ws)