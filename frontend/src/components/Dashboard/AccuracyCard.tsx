import { RotateCcw } from 'lucide-react';
import { MI_CLASS_META, type AccuracyStats } from '../../types/bci';

interface AccuracyCardProps {
  stats: AccuracyStats;
  onResetStats: () => void;
}

export function AccuracyCard({ stats, onResetStats }: AccuracyCardProps) {
  const predMeta = stats.currentPrediction
    ? MI_CLASS_META[stats.currentPrediction]
    : null;
  const gtMeta = stats.groundTruth ? MI_CLASS_META[stats.groundTruth] : null;

  const matchLabel = stats.lastMatch ?? 'WAITING';
  const matchColor =
    stats.lastMatch === 'HIT'
      ? 'text-[#39FF14] border-[#39FF14] bg-[#102E14]'
      : stats.lastMatch === 'MISS'
        ? 'text-[#FF4D6D] border-[#FF4D6D] bg-[#36101B]'
        : 'text-slate-400 border-[#2A324B] bg-[#0B0E17]';

  return (
    <section className="pixel-panel h-full p-3 flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between border-b border-[#232B42] pb-1.5">
        <h2 className="font-pixel text-[10px] text-slate-100">
          DECODER ACCURACY
        </h2>
        <button
          type="button"
          onClick={onResetStats}
          className="pixel-btn px-2 py-1 bg-[#1A2033] text-slate-300 hover:text-white flex items-center gap-1 font-mono-tech text-[11px] cursor-pointer"
          title="Reset session accuracy counters"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#0B0E17] border border-[#232B42] p-2">
          <div className="font-mono-tech text-[10px] text-slate-400">
            PREDICTION
          </div>
          <div
            className="font-pixel text-[11px] mt-1 truncate"
            style={{ color: predMeta ? predMeta.color : '#64748B' }}
          >
            {predMeta ? predMeta.shortLabel : 'IDLE'}
          </div>
        </div>

        <div className="bg-[#0B0E17] border border-[#232B42] p-2">
          <div className="font-mono-tech text-[10px] text-slate-400">
            GROUND TRUTH
          </div>
          <div
            className="font-pixel text-[11px] mt-1 truncate"
            style={{ color: gtMeta ? gtMeta.color : '#94A3B8' }}
          >
            {gtMeta ? gtMeta.shortLabel : 'UNLABELED'}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 bg-[#0B0E17] border border-[#232B42] px-2.5 py-2">
        <div className="flex flex-col">
          <span className="font-mono-tech text-[10px] text-slate-400">
            SESSION ACCURACY
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-pixel text-sm text-amber-300 tabular-nums">
              {stats.total > 0 ? `${stats.accuracy.toFixed(1)}%` : '--.-%'}
            </span>
            <span className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {stats.hits}/{stats.total} trials
            </span>
          </div>
        </div>

        <div
          className={`px-2.5 py-1.5 border-2 font-pixel text-[10px] tracking-wider ${matchColor}`}
        >
          {matchLabel}
        </div>
      </div>
    </section>
  );
}
