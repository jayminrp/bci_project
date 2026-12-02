import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { EEGSample, MIClass } from '../types/bci';

export interface EEGChartHandle {
  pushSamples: (samples: EEGSample[]) => void;
  clear: () => void;
}

interface EEGChartProps {
  activePrediction: MIClass | null;
}

const BUFFER_SIZE = 240;
type GainScale = 25 | 50 | 100;

const CHANNELS: Array<{
  key: keyof EEGSample;
  label: string;
  sublabel: string;
  color: string;
}> = [
  { key: 'C3', label: 'C3', sublabel: 'L-MOTOR', color: '#00F0FF' },
  { key: 'Cz', label: 'Cz', sublabel: 'CENTRAL', color: '#39FF14' },
  { key: 'C4', label: 'C4', sublabel: 'R-MOTOR', color: '#FF6B00' },
];

export const EEGChart = forwardRef<EEGChartHandle, EEGChartProps>(
  function EEGChart({ activePrediction }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const predictionRef = useRef<MIClass | null>(activePrediction);
    predictionRef.current = activePrediction;

    const [gainScale, setGainScale] = useState<GainScale>(50);
    const gainScaleRef = useRef<GainScale>(50);
    gainScaleRef.current = gainScale;

    const [frozen, setFrozen] = useState(false);
    const frozenRef = useRef(false);
    frozenRef.current = frozen;

    const buffersRef = useRef<{
      C3: Float32Array;
      Cz: Float32Array;
      C4: Float32Array;
      writeIdx: number;
      filled: number;
    }>({
      C3: new Float32Array(BUFFER_SIZE),
      Cz: new Float32Array(BUFFER_SIZE),
      C4: new Float32Array(BUFFER_SIZE),
      writeIdx: 0,
      filled: 0,
    });

    useImperativeHandle(ref, () => ({
      pushSamples(samples: EEGSample[]) {
        if (frozenRef.current) return;
        const buf = buffersRef.current;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          buf.C3[buf.writeIdx] = s.C3;
          buf.Cz[buf.writeIdx] = s.Cz;
          buf.C4[buf.writeIdx] = s.C4;
          buf.writeIdx = (buf.writeIdx + 1) % BUFFER_SIZE;
          if (buf.filled < BUFFER_SIZE) buf.filled += 1;
        }
      },
      clear() {
        const buf = buffersRef.current;
        buf.C3.fill(0);
        buf.Cz.fill(0);
        buf.C4.fill(0);
        buf.writeIdx = 0;
        buf.filled = 0;
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      let width = 400;
      let height = 260;
      let dpr = 1;

      const handleResize = () => {
        const rect = canvas.getBoundingClientRect();
        width = Math.max(240, Math.floor(rect.width));
        height = Math.max(180, Math.floor(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      };

      handleResize();
      const observer = new ResizeObserver(handleResize);
      observer.observe(canvas);

      const render = () => {
        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#0B0E17';
        ctx.fillRect(0, 0, width, height);

        const compact = width < 440;
        const leftPad = compact ? 46 : 58;
        const rightPad = compact ? 44 : 56;
        const plotW = Math.max(80, width - leftPad - rightPad);
        const laneH = height / 3;

        // Vertical time gridlines
        ctx.strokeStyle = '#192033';
        ctx.lineWidth = 1;
        const vCols = compact ? 6 : 10;
        for (let c = 0; c <= vCols; c++) {
          const gx = Math.round(leftPad + (plotW * c) / vCols) + 0.5;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
          ctx.stroke();
        }

        const buf = buffersRef.current;
        const pred = predictionRef.current;
        const maxUv = gainScaleRef.current;

        CHANNELS.forEach((ch, laneIdx) => {
          const topY = laneIdx * laneH;
          const midY = topY + laneH / 2;

          // Active ERD highlight
          const isHighlighted =
            (pred === 'left' && ch.key === 'C4') ||
            (pred === 'right' && ch.key === 'C3') ||
            (pred === 'feet' && ch.key === 'Cz');

          if (isHighlighted) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
            ctx.fillRect(leftPad, topY, plotW, laneH);
          }

          // Lane divider
          if (laneIdx > 0) {
            ctx.strokeStyle = '#252E47';
            ctx.beginPath();
            ctx.moveTo(0, Math.round(topY) + 0.5);
            ctx.lineTo(width, Math.round(topY) + 0.5);
            ctx.stroke();
          }

          // Baseline zero-line
          ctx.strokeStyle = '#1E2740';
          ctx.beginPath();
          ctx.moveTo(leftPad, Math.round(midY) + 0.5);
          ctx.lineTo(leftPad + plotW, Math.round(midY) + 0.5);
          ctx.stroke();

          // Channel label column
          ctx.fillStyle = ch.color;
          ctx.font = 'bold 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(ch.label, 8, midY - 2);

          if (!compact) {
            ctx.fillStyle = '#64748B';
            ctx.font = '9px "JetBrains Mono", monospace';
            ctx.fillText(ch.sublabel, 8, midY + 11);
          }

          // Waveform trace + RMS computation over last 40 samples
          const data = buf[ch.key];
          const amplitudeScale = (laneH * 0.4) / maxUv;
          let sumSq = 0;
          const rmsWindow = 40;

          ctx.strokeStyle = ch.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();

          for (let i = 0; i < BUFFER_SIZE; i++) {
            const idx = (buf.writeIdx + i) % BUFFER_SIZE;
            const val = data[idx];
            if (i >= BUFFER_SIZE - rmsWindow) {
              sumSq += val * val;
            }
            const px = leftPad + (i / (BUFFER_SIZE - 1)) * plotW;
            const clamped = Math.max(-maxUv * 0.96, Math.min(maxUv * 0.96, val));
            const py = midY - clamped * amplitudeScale;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Leading phosphor cursor
          const latestIdx = (buf.writeIdx - 1 + BUFFER_SIZE) % BUFFER_SIZE;
          const latestVal = Math.max(
            -maxUv * 0.96,
            Math.min(maxUv * 0.96, data[latestIdx])
          );
          const dotY = midY - latestVal * amplitudeScale;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(Math.round(leftPad + plotW - 2), Math.round(dotY - 2), 4, 4);

          // Right-side RMS readout
          const rms = Math.sqrt(sumSq / rmsWindow);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${rms.toFixed(1)}µV`, width - 6, midY + 3);
        });

        ctx.restore();
        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);

      return () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }, []);

    return (
      <div className="pixel-panel flex flex-col min-h-0 h-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b-2 border-[#232B42] bg-[#161B29]">
          <div className="flex items-center gap-2">
            <h3 className="font-pixel text-[10px] tracking-wide text-slate-100">
              TIME-DOMAIN EEG WAVEFORM
            </h3>
            <span className="hidden sm:inline font-mono-tech text-[11px] text-slate-400">
              C3 · Cz · C4
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {([25, 50, 100] as GainScale[]).map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => setGainScale(scale)}
                className={`px-2 py-0.5 border font-mono-tech text-[10px] cursor-pointer transition-colors ${
                  gainScale === scale
                    ? 'bg-[#212A42] border-[#00F0FF] text-[#00F0FF]'
                    : 'bg-[#0E121D] border-[#2A324B] text-slate-400 hover:text-slate-200'
                }`}
                title={`Set amplitude scale to ±${scale} µV`}
              >
                ±{scale}µV
              </button>
            ))}

            <button
              type="button"
              onClick={() => setFrozen((prev) => !prev)}
              className={`px-2 py-0.5 border flex items-center gap-1 font-mono-tech text-[10px] cursor-pointer ${
                frozen
                  ? 'bg-[#362010] border-[#FF6B00] text-[#FF6B00]'
                  : 'bg-[#0E121D] border-[#2A324B] text-slate-300 hover:text-white'
              }`}
              title={frozen ? 'Resume live waveform' : 'Freeze waveform frame'}
            >
              {frozen ? (
                <Play className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Pause className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{frozen ? 'Paused' : 'Live'}</span>
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[240px] sm:min-h-[290px] bg-[#0B0E17]">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
      </div>
    );
  }
);
