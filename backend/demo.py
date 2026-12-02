"""Demonstration player: เปิด streamer.py เล่นสัญญาณจริงจากไฟล์ dataset ตาม subject ที่หน้าเว็บเลือก"""
import asyncio
import re
import sys
from config import DATA_DIR, ROOT

SPEEDS = (1, 10)
START_FAILED = "streamer หยุดก่อนจบ ดูรายละเอียดใน log ของ server"


class DemoPlayer:
    """เล่นได้ทีละคน: สตรีมสองตัวพร้อมกันทำให้ engine จับคู่ EEG กับ marker ผิดตัวได้"""

    def __init__(self, on_failure):
        self.on_failure = on_failure
        self.proc = None
        self.lock = asyncio.Lock()

    @property
    def running(self):
        return self.proc is not None and self.proc.returncode is None

    async def start(self, subject, speed, external_stream):
        """คืนเหตุผลที่ปฏิเสธ หรือ None ถ้าเริ่มได้"""
        if not isinstance(subject, str) or not re.fullmatch(r"A0[1-9]", subject):
            return "ไม่รู้จัก subject นี้"
        if speed not in SPEEDS:
            return f"speed ต้องเป็นหนึ่งใน {SPEEDS}"
        if not (DATA_DIR / f"{subject}E.gdf").exists():
            return f"ไม่พบไฟล์ {subject}E.gdf"
        async with self.lock:
            if not self.running and external_stream():
                return "มี streamer ที่เปิดเองทำงานอยู่ ให้ปิดก่อน"
            await self._kill()
            self.proc = await asyncio.create_subprocess_exec(
                sys.executable, str(ROOT / "streamer.py"),
                "--subject", subject, "--speed", str(speed),
                cwd=ROOT, stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL)
            asyncio.create_task(self._watch(self.proc, subject))
        return None

    async def stop(self):
        async with self.lock:
            await self._kill()

    async def _kill(self):
        proc, self.proc = self.proc, None
        if proc is not None and proc.returncode is None:
            proc.terminate()
            await proc.wait()          # ต้องตายจริงก่อนเปิดตัวใหม่

    async def _watch(self, proc, subject):
        code = await proc.wait()
        if code != 0 and proc is self.proc:      # ตัวที่เราสั่งปิดเองจะไม่ใช่ self.proc แล้ว
            self.on_failure(subject, START_FAILED)
