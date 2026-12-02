import { useEffect, useRef } from 'react';

/** Approximate 10-20 positions on a unit head (x right, y front). */
const POS: Record<string, [number, number]> = {
  Fz: [0, 0.5],
  FC3: [-0.42, 0.26], FC1: [-0.21, 0.25], FCz: [0, 0.25], FC2: [0.21, 0.25], FC4: [0.42, 0.26],
  C5: [-0.63, 0], C3: [-0.42, 0], C1: [-0.21, 0], Cz: [0, 0], C2: [0.21, 0], C4: [0.42, 0], C6: [0.63, 0],
  CP3: [-0.42, -0.26], CP1: [-0.21, -0.25], CPz: [0, -0.25], CP2: [0.21, -0.25], CP4: [0.42, -0.26],
  P1: [-0.21, -0.49], Pz: [0, -0.5], P2: [0.21, -0.49],
  POz: [0, -0.72],
};

const NEG = [57, 135, 229];
const MID = [56, 56, 56];
const POSITIVE = [227, 73, 72];

/** Diverging colour: blue = power decrease (ERD), grey = no change, red = increase. */
export function divergingColor(v: number): [number, number, number] {
  const t = Math.min(1, Math.abs(v));
  const pole = v < 0 ? NEG : POSITIVE;
  return MID.map((m, i) => Math.round(m + (pole[i] - m) * t)) as [number, number, number];
}

interface TopomapProps {
  names: string[];
  values: number[];
  /** Symmetric colour limit in %. */
  limit: number;
  title: string;
}

const SIZE = 150;
const R = 64;

export function Topomap({ names, values, limit, title }: TopomapProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(SIZE, SIZE);
    for (let py = 0; py < SIZE; py++) {
      for (let px = 0; px < SIZE; px++) {
        const x = (px - SIZE / 2) / R;
        const y = -(py - SIZE / 2) / R;
        if (x * x + y * y > 1) continue;
        // Inverse-distance weighting between electrodes
        let sum = 0;
        let weight = 0;
        for (let i = 0; i < names.length; i++) {
          const [ex, ey] = POS[names[i]];
          const w = 1 / Math.pow((x - ex) ** 2 + (y - ey) ** 2 + 0.004, 1.5);
          sum += w * values[i];
          weight += w;
        }
        const [r, g, b] = divergingColor(sum / weight / limit);
        img.data.set([r, g, b, 255], 4 * (py * SIZE + px));
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [names, values, limit]);

  const at = (name: string) => ({
    cx: SIZE / 2 + POS[name][0] * R,
    cy: SIZE / 2 - POS[name][1] * R,
  });

  return (
    <figure className="flex flex-col items-center">
      <figcaption className="font-mono-tech text-xs text-slate-200 mb-1">{title}</figcaption>
      <div className="relative w-full max-w-[180px] aspect-square">
        <canvas ref={ref} width={SIZE} height={SIZE} className="absolute inset-0 w-full h-full" />
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="absolute inset-0 w-full h-full"
          role="img"
          aria-label={`${title}: ${names.map((n, i) => `${n} ${values[i].toFixed(0)}%`).join(', ')}`}
        >
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#94A3B8" strokeWidth={1.5} />
          <path
            d={`M ${SIZE / 2 - 8} ${SIZE / 2 - R} L ${SIZE / 2} ${SIZE / 2 - R - 9} L ${SIZE / 2 + 8} ${SIZE / 2 - R}`}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={1.5}
          />
          {names.map((n, i) => (
            <g key={n}>
              <circle {...at(n)} r={1.8} fill="#E2E8F0" />
              <circle {...at(n)} r={7} fill="transparent">
                <title>{`${n}: ${values[i].toFixed(1)}%`}</title>
              </circle>
            </g>
          ))}
          {['C3', 'Cz', 'C4'].map((n) => (
            <text
              key={n}
              x={at(n).cx}
              y={at(n).cy - 4}
              textAnchor="middle"
              fontSize={8}
              fill="#F8FAFC"
              pointerEvents="none"
            >
              {n}
            </text>
          ))}
        </svg>
      </div>
    </figure>
  );
}
