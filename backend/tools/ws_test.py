import asyncio, json
import websockets

async def main():
    ok = n = 0
    async with websockets.connect("ws://localhost:8000/ws") as ws:
        print("เชื่อมต่อแล้ว รอ streamer...")
        async for m in ws:
            d = json.loads(m)
            if d["type"] == "end":
                break
            if d["final"]:
                n += 1
                ok += d["pred"] == d["truth"]
                print(f"trial {d['trial']:3d} -> {d['label']:<14} conf {d['conf']:.2f} "
                      f"{'✅' if d['pred'] == d['truth'] else '❌'} | acc {ok/n*100:.1f}%")
    print(f"\nสรุป: {ok}/{n} = {ok/n*100:.1f}%")

asyncio.run(main())