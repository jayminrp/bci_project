import { RotateCcw } from 'lucide-react';
import { MI_CLASS_META, type SessionStats, type TrialResult } from '../../types/bci';

interface AccuracyCardProps {
  stats: SessionStats;
  history: TrialResult[];
  threshold: number;
  thresholdSource: string;
  onChangeThreshold: (value: number) => void;
  onReset: () => void;
}

const GLYPH = { left: '◀', right: '▶', tongue: '▲', feet: '▼' } as const;

const ratio = (a: number, b: number) =>
  b > 0 ? `${((100 * a) / b).toFixed(1)}% (${a}/${b})` : '—';

export function AccuracyCard({
  stats,
  history,
  threshold,
  thresholdSource,
  onChangeThreshold,
  onReset,
}: AccuracyCardProps) {
  const tiles = [
    ['All decisions correct', ratio(stats.hits, stats.labeled)],
    ['Commands sent', ratio(stats.accepted, stats.total)],
    ['Sent commands correct', ratio(stats.acceptedHits, stats.acceptedLabeled)],
  ];
  return (
    <section className="pixel-panel h-full p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between border-b border-[#232B42] pb-1.5">
        <h2 className="font-pixel text-[10px] text-slate-100">THIS RUN</h2>
        <button
          type="button"
          onClick={onReset}
          className="pixel-btn px-2 py-1 bg-[#1A2033] text-slate-300 hover:text-white flex items-center gap-1 font-mono-tech text-[11px] cursor-pointer"
          title="Reset counters and game score"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([label, value]) => (
          <div key={label} className="bg-[#0B0E17] border border-[#232B42] p-2">
            <div className="font-mono-tech text-[10px] text-slate-400">{label}</div>
            <div className="font-mono-tech text-xs font-semibold text-slate-100 mt-1 tabular-nums">
              {value}
            </div>
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2 font-mono-tech text-[11px] text-slate-300">
        <span className="whitespace-nowrap">Confidence ≥ {threshold.toFixed(2)}</span>
        <input
          type="range"
          min={0.25}
          max={0.95}
          step={0.05}
          value={threshold}
          onChange={(e) => onChangeThreshold(Number(e.target.value))}
          className="flex-1 accent-amber-300"
        />
        <span className="text-slate-500 whitespace-nowrap">{thresholdSource}</span>
      </label>

      <div>
        <div className="font-mono-tech text-[10px] text-slate-400 mb-1">
          Recent decisions (newest right · ✓ correct · ✕ wrong · faded = held)
        </div>
        <div className="flex gap-1 min-h-[46px] overflow-hidden justify-end">
          {history.map((r) => {
            const meta = MI_CLASS_META[r.prediction];
            const mark = r.truth === null ? '' : r.truth === r.prediction ? '✓' : '✕';
            return (
              <div
                key={r.trial}
                title={`#${r.trial} ${meta.label}, conf ${r.confidence.toFixed(2)}${
                  r.truth ? `, truth ${MI_CLASS_META[r.truth].label}` : ''
                }${r.accepted ? '' : ', held'}`}
                className="w-7 shrink-0 flex flex-col items-center border-b-4 bg-[#0B0E17] font-mono-tech text-[11px] text-slate-100"
                style={{ borderColor: meta.color, opacity: r.accepted ? 1 : 0.45 }}
              >
                <span>{GLYPH[r.prediction]}</span>
                <span>{mark}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
