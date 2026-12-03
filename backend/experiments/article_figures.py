"""รูปที่ 1-3 ของบทความ (รูปที่ 4-6 เป็นภาพหน้าจอของเว็บ)

ต้องรัน article_stats.py ก่อน
รันจาก backend/:  python experiments/article_figures.py [โฟลเดอร์ผลลัพธ์]
"""
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "article_figures"
OUT.mkdir(parents=True, exist_ok=True)
D = json.loads((HERE / "article_stats.json").read_text(encoding="utf8"))
BLUE, ORANGE, AQUA, INK, MUTED = "#2a78d6", "#eb6834", "#1baf7a", "#222222", "#555555"
plt.rcParams.update({"font.size": 9, "axes.edgecolor": "#999999"})

# fig 1: architecture
f, ax = plt.subplots(figsize=(7.2, 3.4)); ax.set_xlim(0, 100); ax.set_ylim(0, 64); ax.axis("off")
def box(x, y, w, h, t, dash=False, bold=False, fs=6.9):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1", fc="white" if dash else "#f4f7fd", ec="#888888" if dash else BLUE, lw=1.2, ls="--" if dash else "-"))
    ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=fs, color=MUTED if dash else INK)
def arr(x0, y0, x1, y1, t=None, dx=1.2, dash=False):
    ax.annotate("", (x1, y1), (x0, y0), arrowprops=dict(arrowstyle="-|>", color="#555555", lw=1.2, ls="--" if dash else "-"))
    if t: ax.text((x0 + x1) / 2 + dx, (y0 + y1) / 2, t, fontsize=7.5, color=MUTED, va="center")
box(1, 52, 25, 11, "Recorded EEG (9 subjects)\nGDF, session E")
box(34, 52, 27, 11, "Streamer (LSL outlets)\nEEG: 22 ch, 250 Hz\nMarker: cue sample index")
box(74, 52, 25, 11, "Real EEG device\n(locked, future work)", dash=True)
arr(26, 57.5, 34, 57.5); arr(74, 57.5, 61, 57.5, dash=True); arr(47.5, 52, 47.5, 46.5, "LSL")
ax.add_patch(FancyBboxPatch((1, 21), 98, 25.5, boxstyle="round,pad=0,rounding_size=1", fc="white", ec="#555555", lw=1.2))
ax.text(3, 43.4, "Inference engine (Python)", fontsize=8.5, weight="bold", color=INK)
box(3, 25, 16, 13.5, "Causal filter bank\n9 bands\n4–40 Hz")
box(23, 25, 16, 13.5, "Cue-locked\nwindows\n2 s × 6")
box(43, 32.6, 21, 6.6, "FBCSP + shrinkage LDA", fs=6.3); box(43, 24, 21, 6.6, "Tangent space\n+ shrinkage LDA", fs=6.3)
box(68, 25, 13, 13.5, "Average of\nboth models"); box(85, 25, 12, 13.5, "Mean of\n6 windows\n→ decision")
for a in ((19, 31.8, 23, 31.8), (39, 33.5, 43, 35.6), (39, 30, 43, 27.6), (64, 35.6, 68, 33.5), (64, 27.6, 68, 30), (81, 31.8, 85, 31.8)): arr(*a)
box(1, 2, 37, 12, "FastAPI server\nWebSocket /ws, /ws/ui (JSON)\nREST /api/report"); arr(19.5, 21, 19.5, 14)
box(57, 2, 42, 12, "Web client (React + Canvas 2D)\nsignal charts · model interpretation\ngame simulation"); arr(38, 9.6, 57, 9.6); arr(57, 6, 38, 6)
ax.text(47.5, 11.2, "decisions, EEG", ha="center", fontsize=7.5, color=MUTED); ax.text(47.5, 2.4, "subject selection", ha="center", fontsize=7.5, color=MUTED)
f.savefig(OUT / "fig1_architecture.png", dpi=220, bbox_inches="tight", pad_inches=.03)

# fig 2: kappa
ang = [.68, .42, .75, .48, .40, .27, .77, .75, .61, .57]      # Ang และคณะ
add = lambda v: list(v) + [np.mean(v)]
f, ax = plt.subplots(figsize=(7, 2.8)); x = np.arange(10); w = .26
for i, (v, c, n) in enumerate(((add(D["models"]["csp"]["kappa1"]), AQUA, "Baseline (CSP + LDA)"), (add(D["models"]["ens"]["kappa6"]), BLUE, "This work (FBCSP + tangent space)"), (ang, ORANGE, "Competition winner (Ang, FBCSP)"))):
    ax.bar(x + (i - 1) * (w + .02), v, w, color=c, label=n)
ax.set_xticks(x, [f"A0{i}" for i in range(1, 10)] + ["Mean"]); ax.set_ylabel("Cohen's kappa"); ax.set_ylim(0, .9)
ax.axvline(8.5, color="#dddddd"); ax.grid(axis="y", color="#e6e6e6"); ax.set_axisbelow(True); ax.spines[["top", "right"]].set_visible(False)
ax.legend(ncol=3, frameon=False, fontsize=8, loc="lower center", bbox_to_anchor=(.5, 1)); f.savefig(OUT / "fig2_kappa.png", dpi=220, bbox_inches="tight", pad_inches=.03)

# fig 3: per window
c = np.array(D["curve"]) * 100; t = 2.5 + .1 * np.arange(6)
f, ax = plt.subplots(figsize=(6, 2.6))
ax.plot(t, c[:, 1], "-o", color=BLUE, lw=2, label="Cumulative mean of probabilities"); ax.plot(t, c[:, 0], "-s", color=ORANGE, lw=2, label="Single window")
ax.set_ylim(66, 71); ax.set_xlabel("End time of the 2-s window (s after cue onset)"); ax.set_ylabel("Mean accuracy, 9 subjects (%)")
ax.grid(axis="y", color="#e6e6e6"); ax.spines[["top", "right"]].set_visible(False); ax.legend(frameon=False, fontsize=8, loc="lower left")
f.savefig(OUT / "fig3_windows.png", dpi=220, bbox_inches="tight", pad_inches=.03)
