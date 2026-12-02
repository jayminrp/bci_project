import { useState } from 'react';
import { BrainCircuit } from 'lucide-react';
import type { ReportState } from '../services/report';
import {
  BACKEND_CLASSES,
  MI_CLASS_META,
  type SubjectId,
  type SubjectReport,
} from '../types/bci';
import { Topomap } from './Topomap';

const pct = (v: number) => `${(100 * v).toFixed(1)}%`;
const ACC_COLOR = '#3987E5';
const COVERAGE_COLOR = '#C98500';

function Panel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="pixel-panel p-3 flex flex-col gap-2 min-w-0">
      <div>
        <h3 className="font-pixel text-[10px] text-slate-100">{title}</h3>
        <p className="font-mono-tech text-[11px] text-slate-400 mt-1.5">{note}</p>
      </div>
      {children}
    </section>
  );
}

function ErdMaps({ report }: { report: SubjectReport }) {
  const [band, setBand] = useState<'mu' | 'beta'>('mu');
  const maps = report.erd_T[band];
  // One shared scale so the four heads can be compared; round up to a readable limit.
  const limit = Math.max(10, Math.ceil(Math.max(...maps.flat().map(Math.abs)) / 10) * 10);
  return (
    <Panel
      title="WHERE POWER CHANGES (ERD / ERS)"
      note="Session T, 0.5–2.5 s after cue versus 1.5–0.5 s before it. Blue = power drops (ERD), red = rises. Dots are electrodes; colour between and outside them is interpolated."
    >
      <div className="flex gap-1.5" role="group" aria-label="Frequency band">
        {(['mu', 'beta'] as const).map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={band === b}
            onClick={() => setBand(b)}
            className={`px-2 py-0.5 border font-mono-tech text-[11px] cursor-pointer ${
              band === b
                ? 'bg-[#212A42] border-amber-300 text-amber-300'
                : 'bg-[#0E121D] border-[#2A324B] text-slate-400 hover:text-slate-200'
            }`}
          >
            {b === 'mu' ? 'Mu 8–12 Hz' : 'Beta 16–24 Hz'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {BACKEND_CLASSES.map((cls, i) => (
          <Topomap
            key={cls}
            names={report.ch_names}
            values={maps[i]}
            limit={limit}
            title={MI_CLASS_META[cls].label}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 font-mono-tech text-[10px] text-slate-400">
        <span>−{limit}%</span>
        <div
          className="h-2 flex-1 max-w-60"
          style={{ background: 'linear-gradient(to right,#3987E5,#383838,#E34948)' }}
        />
        <span>+{limit}%</span>
      </div>
    </Panel>
  );
}

function ConfusionMatrix({ report }: { report: SubjectReport }) {
  return (
    <Panel
      title="WHAT GETS CONFUSED"
      note={`Session E, ${report.eval_E.correct}/${report.eval_E.n} correct. Rows = true class, columns = decoded, cells = trials.`}
    >
      <table className="w-full border-separate border-spacing-0.5 font-mono-tech text-[11px]">
        <thead>
          <tr>
            <th className="text-left text-slate-500 font-normal">true ↓</th>
            {BACKEND_CLASSES.map((c) => (
              <th key={c} scope="col" className="text-slate-300 font-normal pb-1">
                {MI_CLASS_META[c].shortLabel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.eval_E.confusion.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0);
            return (
              <tr key={BACKEND_CLASSES[i]}>
                <th scope="row" className="text-left text-slate-300 font-normal pr-2">
                  {MI_CLASS_META[BACKEND_CLASSES[i]].shortLabel}
                </th>
                {row.map((n, j) => (
                  <td
                    key={BACKEND_CLASSES[j]}
                    title={`${n}/${total} = ${pct(n / total)}`}
                    className={`text-center py-2.5 tabular-nums text-slate-100 ${i === j ? 'font-bold' : ''}`}
                    style={{ backgroundColor: `rgba(57,135,229,${(0.06 + 0.74 * (n / total)).toFixed(3)})` }}
                  >
                    {n}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

function ConfidenceCurve({ report, threshold }: { report: SubjectReport; threshold: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const curve = report.conf_curve_T;
  const W = 420;
  const H = 190;
  const [l, r, t, b] = [36, 70, 10, 26];
  const x = (v: number) => l + ((v - 0.25) / 0.7) * (W - l - r);
  const y = (v: number) => t + (1 - v) * (H - t - b);
  const acc = curve.filter((c): c is typeof c & { acc: number } => c.acc !== null);
  const path = (pts: Array<[number, number]>) =>
    pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('');
  const last = acc[acc.length - 1];
  const shown = hover === null ? null : curve[hover];
  return (
    <Panel
      title="CONFIDENCE GATE"
      note={`Session T, out-of-fold. Default gate ${report.conf_threshold.toFixed(2)} was chosen here, never on session E.`}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Accuracy and share of trials kept for each confidence threshold"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const v = 0.25 + ((((e.clientX - box.left) / box.width) * W - l) / (W - l - r)) * 0.7;
          setHover(Math.max(0, Math.min(curve.length - 1, Math.round((v - 0.25) / 0.05))));
        }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <g key={g}>
            <line x1={l} x2={W - r} y1={y(g)} y2={y(g)} stroke="#232B42" />
            <text x={l - 5} y={y(g) + 3} textAnchor="end" fontSize={9} fill="#94A3B8">
              {g * 100}%
            </text>
          </g>
        ))}
        {[0.25, 0.45, 0.65, 0.85].map((g) => (
          <text key={g} x={x(g)} y={H - 10} textAnchor="middle" fontSize={9} fill="#94A3B8">
            {g.toFixed(2)}
          </text>
        ))}
        <line x1={x(threshold)} x2={x(threshold)} y1={t} y2={H - b} stroke="#E2E8F0" strokeDasharray="3 3" />
        <path d={path(curve.map((c) => [x(c.threshold), y(c.coverage)]))} fill="none" stroke={COVERAGE_COLOR} strokeWidth={2} />
        <path d={path(acc.map((c) => [x(c.threshold), y(c.acc)]))} fill="none" stroke={ACC_COLOR} strokeWidth={2} />
        <text x={W - r + 5} y={y(last.acc) + 3} fontSize={10} fill="#E2E8F0">
          accuracy
        </text>
        <text x={W - r + 5} y={y(curve[curve.length - 1].coverage) + 3} fontSize={10} fill="#E2E8F0">
          kept
        </text>
        {shown && (
          <g pointerEvents="none">
            <line x1={x(shown.threshold)} x2={x(shown.threshold)} y1={t} y2={H - b} stroke="#64748B" />
            <circle cx={x(shown.threshold)} cy={y(shown.coverage)} r={4} fill={COVERAGE_COLOR} />
            {shown.acc !== null && <circle cx={x(shown.threshold)} cy={y(shown.acc)} r={4} fill={ACC_COLOR} />}
          </g>
        )}
      </svg>
      <div className="flex flex-wrap gap-x-4 font-mono-tech text-[11px] text-slate-300 min-h-[18px]">
        <span><span style={{ color: ACC_COLOR }}>━</span> accuracy of kept trials</span>
        <span><span style={{ color: COVERAGE_COLOR }}>━</span> trials kept</span>
        <span>┊ gate in use</span>
        {shown && (
          <span className="text-slate-100">
            ≥{shown.threshold.toFixed(2)}: {shown.acc === null ? '—' : pct(shown.acc)} correct, {pct(shown.coverage)} kept
          </span>
        )}
      </div>
    </Panel>
  );
}

function BandBars({ report }: { report: SubjectReport }) {
  const best = Math.max(...report.band_acc_T);
  return (
    <Panel
      title="WHICH FREQUENCIES CARRY INFORMATION"
      note="Session T, 5-fold CV using CSP on one band at a time. Dashed line = chance (25%)."
    >
      <div className="relative flex flex-col gap-1">
        {report.bands.map(([lo, hi], i) => (
          <div
            key={lo}
            className="grid grid-cols-[64px_1fr_52px] items-center gap-2 font-mono-tech text-[11px]"
            title={`${lo}–${hi} Hz: ${pct(report.band_acc_T[i])}`}
          >
            <span className="text-slate-400 text-right">{lo}–{hi} Hz</span>
            <div className="relative h-4 bg-[#0B0E17]">
              <div
                className="h-full rounded-r"
                style={{ width: `${100 * report.band_acc_T[i]}%`, backgroundColor: ACC_COLOR }}
              />
              <div className="absolute inset-y-0 left-1/4 border-l border-dashed border-slate-200" />
            </div>
            <span className={`tabular-nums ${report.band_acc_T[i] === best ? 'text-slate-100 font-bold' : 'text-slate-400'}`}>
              {pct(report.band_acc_T[i])}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

interface InterpretationPanelProps {
  subject: SubjectId;
  state: ReportState;
  threshold: number;
}

export function InterpretationPanel({ subject, state, threshold }: InterpretationPanelProps) {
  return (
    <section id="interpretation" aria-label="Model Interpretation" className="flex flex-col gap-4 scroll-mt-28">
      <div className="flex items-center gap-2.5 border-b-2 border-[#232B42] pb-2.5">
        <BrainCircuit className="w-5 h-5 text-[#3987E5] shrink-0" aria-hidden="true" />
        <div>
          <h2 className="font-pixel text-xs sm:text-sm text-slate-100">02. MODEL INTERPRETATION</h2>
          <p className="font-mono-tech text-xs text-slate-400 mt-0.5">
            Recorded evaluation of {subject}
            {state.kind === 'ready' && ` · ${state.report.model}`}
          </p>
        </div>
      </div>

      {state.kind !== 'ready' ? (
        <div className="pixel-panel p-4 font-mono-tech text-xs text-slate-300">
          {state.kind === 'loading'
            ? 'Loading report…'
            : `No report available (${state.message}). Start the backend, and run train_ensemble.py if it has not been run.`}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Session E accuracy', pct(state.report.eval_E.acc)],
              ['Session E kappa', state.report.eval_E.kappa.toFixed(3)],
              ['Session T cross-validation', pct(state.report.cv_T.acc)],
              ['Chance level', '25.0%'],
            ].map(([label, value]) => (
              <div key={label} className="pixel-panel p-3">
                <dt className="font-mono-tech text-[11px] text-slate-400">{label}</dt>
                <dd className="font-mono-tech text-xl font-bold text-slate-100 mt-1">{value}</dd>
              </div>
            ))}
          </dl>
          <ErdMaps report={state.report} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            <ConfusionMatrix report={state.report} />
            <BandBars report={state.report} />
            <ConfidenceCurve report={state.report} threshold={threshold} />
          </div>
        </>
      )}
    </section>
  );
}
