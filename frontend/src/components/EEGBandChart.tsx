import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { EEGFrame, EEGSample } from '../types/bci';

export interface EEGBandChartHandle {
  pushFrame: (frame: EEGFrame) => void;
  clear: () => void;
}

const FFT_WINDOW = 250; // 1 s at 250 Hz, 1 Hz bins
const MAX_AMPLITUDE_UV = 12;
const FREQ_BINS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];

const CHANNEL_META: Array<{
  key: keyof EEGSample;
  label: string;
  color: string;
}> = [
  { key: 'C3', label: 'C3', color: '#9085E9' },
  { key: 'Cz', label: 'Cz', color: '#C98500' },
  { key: 'C4', label: 'C4', color: '#D55181' },
];

// Sine amplitude (µV) at one frequency: Hann-windowed Goertzel, coherent gain 0.5
function goertzelAmplitude(
  ring: Float32Array,
  writeIdx: number,
  targetHz: number,
  fs: number
): number {
  const omega = (2 * Math.PI * targetHz) / fs;
  const coeff = 2 * Math.cos(omega);
  let q0 = 0;
  let q1 = 0;
  let q2 = 0;

  for (let i = 0; i < FFT_WINDOW; i++) {
    const idx = (writeIdx + i) % FFT_WINDOW;
    // Hann window reduces spectral leakage
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_WINDOW - 1)));
    const sample = ring[idx] * hann;
    q0 = coeff * q1 - q2 + sample;
    q2 = q1;
    q1 = q0;
  }

  const power = q1 * q1 + q2 * q2 - q1 * q2 * coeff;
  return (4 * Math.sqrt(Math.max(0, power))) / FFT_WINDOW;
}

export const EEGBandChart = forwardRef<EEGBandChartHandle>(
  function EEGBandChart(_, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const fsRef = useRef(250);
    const buffersRef = useRef<{
      C3: Float32Array;
      Cz: Float32Array;
      C4: Float32Array;
      writeIdx: number;
    }>({
      C3: new Float32Array(FFT_WINDOW),
      Cz: new Float32Array(FFT_WINDOW),
      C4: new Float32Array(FFT_WINDOW),
      writeIdx: 0,
    });

    const smoothedRef = useRef<{
      C3: Float32Array;
      Cz: Float32Array;
      C4: Float32Array;
      lateralIndex: number;
    }>({
      C3: new Float32Array(FREQ_BINS.length),
      Cz: new Float32Array(FREQ_BINS.length),
      C4: new Float32Array(FREQ_BINS.length),
      lateralIndex: 0,
    });

    useImperativeHandle(ref, () => ({
      pushFrame({ fs, samples }: EEGFrame) {
        fsRef.current = fs;
        const buf = buffersRef.current;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          buf.C3[buf.writeIdx] = s.C3;
          buf.Cz[buf.writeIdx] = s.Cz;
          buf.C4[buf.writeIdx] = s.C4;
          buf.writeIdx = (buf.writeIdx + 1) % FFT_WINDOW;
        }
      },
      clear() {
        buffersRef.current.C3.fill(0);
        buffersRef.current.Cz.fill(0);
        buffersRef.current.C4.fill(0);
        smoothedRef.current.C3.fill(0);
        smoothedRef.current.Cz.fill(0);
        smoothedRef.current.C4.fill(0);
        smoothedRef.current.lateralIndex = 0;
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      let width = 360;
      let height = 240;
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
        const buf = buffersRef.current;
        const sm = smoothedRef.current;

        // Amplitude spectrum, 4-30 Hz
        let c3Mu = 0;
        let c4Mu = 0;

        for (const ch of CHANNEL_META) {
          const ring = buf[ch.key];
          const targetArr = sm[ch.key];
          for (let b = 0; b < FREQ_BINS.length; b++) {
            const p = goertzelAmplitude(ring, buf.writeIdx, FREQ_BINS[b], fsRef.current);
            targetArr[b] += (p - targetArr[b]) * 0.22;
            const hz = FREQ_BINS[b];
            if (hz >= 8 && hz <= 12) {
              if (ch.key === 'C3') c3Mu += targetArr[b];
              if (ch.key === 'C4') c4Mu += targetArr[b];
            }
          }
        }

        // Lateralization index: positive when C3 > C4 (C4 ERD => Left hand), negative when C4 > C3 (C3 ERD => Right hand)
        const denom = c3Mu + c4Mu + 0.001;
        const rawLat = Math.max(-1, Math.min(1, (c3Mu - c4Mu) / denom));
        sm.lateralIndex += (rawLat - sm.lateralIndex) * 0.18;

        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#0B0E17';
        ctx.fillRect(0, 0, width, height);

        const padL = 34;
        const padR = 14;
        const padT = 24;
        const bottomHudH = 44;
        const plotW = Math.max(100, width - padL - padR);
        const plotH = Math.max(80, height - padT - bottomHudH - 22);

        // Shaded Mu Band (8-12 Hz: bins index 2..4) and Beta Band (14-30 Hz: bins 5..13)
        const xForBin = (b: number) =>
          padL + (b / (FREQ_BINS.length - 1)) * plotW;

        const muStart = xForBin(2);
        const muEnd = xForBin(4);
        ctx.fillStyle = 'rgba(0, 240, 255, 0.07)';
        ctx.fillRect(muStart, padT, muEnd - muStart, plotH);

        const betaStart = xForBin(5);
        const betaEnd = xForBin(13);
        ctx.fillStyle = 'rgba(255, 107, 0, 0.06)';
        ctx.fillRect(betaStart, padT, betaEnd - betaStart, plotH);

        // Band labels
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('MU 8-12Hz', (muStart + muEnd) / 2, padT - 7);
        ctx.fillStyle = '#FB923C';
        ctx.fillText('BETA 14-30Hz', (betaStart + betaEnd) / 2, padT - 7);

        // Horizontal gridlines
        ctx.strokeStyle = '#192033';
        ctx.lineWidth = 1;
        for (let r = 0; r <= 3; r++) {
          const gy = Math.round(padT + (plotH * r) / 3) + 0.5;
          ctx.beginPath();
          ctx.moveTo(padL, gy);
          ctx.lineTo(padL + plotW, gy);
          ctx.stroke();
        }

        // X-axis Hz labels
        ctx.fillStyle = '#64748B';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        [0, 2, 4, 6, 8, 10, 13].forEach((binIdx) => {
          const x = xForBin(binIdx);
          ctx.fillText(`${FREQ_BINS[binIdx]}`, x, padT + plotH + 12);
        });

        // Y-axis label
        ctx.textAlign = 'right';
        for (let r = 0; r <= 3; r++) {
          const uv = MAX_AMPLITUDE_UV * (1 - r / 3);
          ctx.fillText(r === 0 ? `${uv}µV` : `${uv}`, padL - 5, padT + (plotH * r) / 3 + 3);
        }

        // Draw spectral lines for C3, Cz, C4
        for (const ch of CHANNEL_META) {
          const vals = sm[ch.key];
          ctx.strokeStyle = ch.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let b = 0; b < FREQ_BINS.length; b++) {
            const px = xForBin(b);
            const norm = Math.min(1, vals[b] / MAX_AMPLITUDE_UV);
            const py = padT + plotH - norm * plotH;
            if (b === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Crisp pixel nodes at each bin
          ctx.fillStyle = ch.color;
          for (let b = 0; b < FREQ_BINS.length; b++) {
            const px = xForBin(b);
            const norm = Math.min(1, vals[b] / MAX_AMPLITUDE_UV);
            const py = padT + plotH - norm * plotH;
            ctx.fillRect(Math.round(px - 1.5), Math.round(py - 1.5), 3, 3);
          }
        }

        // Bottom Motor Cortex Lateralization Bar (C3 vs C4 ERD)
        const meterY = height - bottomHudH + 8;
        const meterW = plotW;
        const meterH = 10;
        const centerX = padL + meterW / 2;

        ctx.fillStyle = '#94A3B8';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('C3 mu lower', padL, meterY - 3);
        ctx.textAlign = 'right';
        ctx.fillText('C4 mu lower', padL + meterW, meterY - 3);

        ctx.fillStyle = '#151B2B';
        ctx.fillRect(padL, meterY, meterW, meterH);
        ctx.strokeStyle = '#2A324B';
        ctx.strokeRect(padL + 0.5, meterY + 0.5, meterW - 1, meterH - 1);

        // Center tick
        ctx.fillStyle = '#475569';
        ctx.fillRect(Math.round(centerX) - 1, meterY - 2, 2, meterH + 4);

        // Active asymmetry bar
        const fillW = Math.abs(sm.lateralIndex) * (meterW / 2 - 4);
        if (sm.lateralIndex >= 0) {
          ctx.fillStyle = '#D55181';
          ctx.fillRect(Math.round(centerX + 2), meterY + 2, Math.round(fillW), meterH - 4);
        } else {
          ctx.fillStyle = '#9085E9';
          ctx.fillRect(
            Math.round(centerX - 2 - fillW),
            meterY + 2,
            Math.round(fillW),
            meterH - 4
          );
        }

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
          <h3 className="font-pixel text-[10px] tracking-wide text-slate-100">
            AMPLITUDE SPECTRUM (LAST 1 s)
          </h3>
          <div className="flex items-center gap-2.5 font-mono-tech text-[10px]">
            <span className="text-[#9085E9]">■ C3</span>
            <span className="text-[#C98500]">■ Cz</span>
            <span className="text-[#D55181]">■ C4</span>
          </div>
        </div>
        <div className="relative flex-1 min-h-[210px] sm:min-h-[240px] bg-[#0B0E17]">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
      </div>
    );
  }
);
