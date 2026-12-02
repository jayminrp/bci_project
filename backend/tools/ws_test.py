import asyncio, json, sys
import websockets

N_TRIALS = 288      # จำนวน trial ของ A01E

async def main():
    ok = n = 0
    ended = False
    async with websockets.connect("ws://localhost:8000/ws") as ws:
        print("เชื่อมต่อแล้ว รอ streamer...")
        async for m in ws:
            d = json.loads(m)
            if d["type"] == "end":
                ended = True
                break
            if d["type"] == "window" and d["final"]:
                n += 1
                ok += d["pred"] == d["truth"]
                print(f"trial {d['trial']:3d} -> {d['label']:<14} conf {d['conf']:.2f} "
                      f"{'✅' if d['pred'] == d['truth'] else '❌'} | acc {ok/n*100:.1f}%")
    if not ended or n != N_TRIALS:
        print(f"\nไม่สมบูรณ์: ได้ {n}/{N_TRIALS} trials, ข้อความ end: {ended}")
        return 1
    print(f"\nสรุป: {ok}/{n} = {ok/n*100:.1f}%")
    return 0

sys.exit(asyncio.run(main()))