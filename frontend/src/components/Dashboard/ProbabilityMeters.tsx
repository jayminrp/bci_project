import { MI_CLASSES, MI_CLASS_META, type MIClass, type MIProbabilities } from '../../types/bci';

interface ProbabilityMetersProps {
  probabilities: MIProbabilities;
  activePrediction: MIClass | null;
  caption: string;
}

const SEGMENTS = 16;

const DIRECTION_GLYPH: Record<MIClass, string> = {
  left: '◀',
  right: '▶',
  tongue: '▲',
  feet: '▼',
};

export function ProbabilityMeters({
  probabilities,
  activePrediction,
  caption,
}: ProbabilityMetersProps) {
  return (
    <section className="pixel-panel h-full p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between border-b border-[#232B42] pb-1.5">
        <h2 className="font-pixel text-[10px] text-slate-100">
          4-CLASS PROBABILITIES
        </h2>
        <span className="font-mono-tech text-[11px] text-slate-400">
          {caption}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {MI_CLASSES.map((cls) => {
          const meta = MI_CLASS_META[cls];
          const rawProb = probabilities[cls] ?? 0;
          const pct = Math.max(0, Math.min(100, rawProb * 100));
          const activeBlocks = Math.round((pct / 100) * SEGMENTS);
          const isTop = activePrediction === cls;

          return (
            <div key={cls} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-mono-tech">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block w-4 text-center font-bold"
                    style={{ color: meta.color }}
                    aria-hidden="true"
                  >
                    {DIRECTION_GLYPH[cls]}
                  </span>
                  <span
                    className={`font-semibold ${
                      isTop ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {meta.channelHint}
                  </span>
                </div>
                <span
                  className="font-bold tabular-nums"
                  style={{ color: isTop ? meta.color : '#CBD5E1' }}
                >
                  {pct.toFixed(1)}%
                </span>
              </div>

              {/* 16-segment retro pixel bar */}
              <div
                className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-0.5 bg-[#090C14] p-1 border border-[#232B42]"
                role="progressbar"
                aria-label={`${meta.label} probability`}
                aria-valuenow={Math.round(pct)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {Array.from({ length: SEGMENTS }).map((_, idx) => {
                  const filled = idx < activeBlocks;
                  return (
                    <div
                      key={idx}
                      className="h-2.5"
                      style={{
                        backgroundColor: filled ? meta.color : '#1A2033',
                        opacity: filled ? (isTop ? 1 : 0.78) : 0.6,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
