import { useEffect, useRef } from 'react';
import { Crosshair, Gamepad2, Play, Shirt } from 'lucide-react';
import { BIOMES } from '../engine/biomes';
import { NeuroCatGameEngine } from '../engine/gameEngine';
import {
  MI_CLASSES,
  MI_CLASS_META,
  type CatCustomization,
  type GameHUDState,
  type GamePlayState,
  type MIClass,
  type SubjectId,
  type TrialResult,
} from '../types/bci';
import { CatCustomizer } from './CatCustomizer';
import { CatPreviewCanvas } from './CatPreviewCanvas';

interface GameViewportProps {
  subject: SubjectId;
  /** Accepted command while it is still active, else null. */
  command: MIClass | null;
  lastResult: TrialResult | null;
  threshold: number;
  simulated: boolean;
  /** Changes when a new run starts. */
  runId: number;
  hud: GameHUDState;
  onHUDUpdate: (hud: GameHUDState) => void;
  crtEnabled: boolean;
  gameState: GamePlayState;
  onChangeGameState: (next: GamePlayState) => void;
  customization: CatCustomization;
  onChangeCustomization: (next: CatCustomization) => void;
}

export function GameViewport({
  subject,
  command,
  lastResult,
  threshold,
  simulated,
  runId,
  hud,
  onHUDUpdate,
  crtEnabled,
  gameState,
  onChangeGameState,
  customization,
  onChangeCustomization,
}: GameViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeuroCatGameEngine | null>(null);
  const onHUDUpdateRef = useRef(onHUDUpdate);
  onHUDUpdateRef.current = onHUDUpdate;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NeuroCatGameEngine(
      canvas,
      subject,
      customization,
      (nextHud) => {
        onHUDUpdateRef.current(nextHud);
      }
    );
    engine.setPlaying(gameState === 'PLAYING');
    engineRef.current = engine;
    engine.start();

    const observer = new ResizeObserver(() => {
      engine.resize();
    });
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // Initialize once on mount; state props synced via dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setSubject(subject);
  }, [subject]);

  useEffect(() => {
    engineRef.current?.setPrediction(command);
  }, [command]);

  useEffect(() => {
    engineRef.current?.setManualEnabled(simulated);
  }, [simulated]);

  useEffect(() => {
    engineRef.current?.resetScore();
  }, [runId]);

  useEffect(() => {
    engineRef.current?.setCustomization(customization);
  }, [customization]);

  useEffect(() => {
    engineRef.current?.setPlaying(gameState === 'PLAYING');
  }, [gameState]);

  const biome = BIOMES[subject];
  const activeMeta = command ? MI_CLASS_META[command] : null;

  const dpadCellStyle = (cls: MIClass) => {
    const active = command === cls;
    return {
      borderColor: active ? MI_CLASS_META[cls].color : '#334155',
      backgroundColor: active
        ? MI_CLASS_META[cls].color
        : 'rgba(11, 14, 23, 0.88)',
      color: active ? '#090B10' : '#94A3B8',
    };
  };

  const handleDpadPress = (cls: MIClass) => {
    engineRef.current?.setManualOverride(cls);
  };

  const handleDpadRelease = () => {
    engineRef.current?.setManualOverride(null);
  };

  return (
    <section
      id="game-section"
      aria-label="8-Bit Motor Imagery Game Section"
      className="flex flex-col gap-3 scroll-mt-28"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#232B42] pb-2.5">
        <div className="flex items-center gap-2.5">
          <Gamepad2
            className="w-5 h-5 text-amber-300 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-pixel text-xs sm:text-sm text-slate-100">
              03. 8-BIT GAME ARENA
            </h2>
            <p className="font-mono-tech text-xs text-slate-400 mt-0.5">
              Dimensional parallax world · {subject} ({biome.fullName})
            </p>
          </div>
        </div>

        {/* Trail Color Key & Arena Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-3 font-mono-tech text-[11px] text-slate-300">
            {MI_CLASSES.map((cls) => (
              <span key={cls} className="flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5"
                  style={{ backgroundColor: MI_CLASS_META[cls].color }}
                  aria-hidden="true"
                />
                <span>{MI_CLASS_META[cls].shortLabel}</span>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onChangeGameState('CUSTOMIZE')}
            className="pixel-btn px-3 py-1.5 bg-[#1B2236] text-slate-100 hover:border-amber-300 flex items-center gap-1.5 font-mono-tech text-xs cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5 text-[#00F0FF]" aria-hidden="true" />
            <span>Custom Your Cat</span>
          </button>

          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => engineRef.current?.resetCatToCenter()}
              className="pixel-btn px-3 py-1.5 bg-[#151A28] text-slate-200 hover:text-white flex items-center gap-1.5 font-mono-tech text-xs cursor-pointer"
              title="Center cat and clear trail"
            >
              <Crosshair
                className="w-3.5 h-3.5 text-amber-300"
                aria-hidden="true"
              />
              <span>Center Cat</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive Game Canvas Container */}
      <div className="pixel-panel relative w-full h-[460px] sm:h-[540px] lg:h-[620px] bg-[#07090F] overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* LOBBY / START SCREEN OVERLAY */}
        {gameState === 'LOBBY' && (
          <div className="absolute inset-0 z-10 bg-[#080B12]/60 flex items-center justify-center p-4">
            <div className="pixel-panel max-w-md w-full p-5 sm:p-6 flex flex-col items-center text-center gap-4 bg-[#10141F]/95">
              <div className="font-mono-tech text-xs tracking-wider uppercase text-slate-400">
                {subject} · {biome.fullName}
              </div>

              <h3 className="font-pixel text-sm sm:text-base text-amber-300 leading-relaxed">
                NEUROCAT ADVENTURE
              </h3>

              <div className="bg-[#0B0E17] border-2 border-[#232B42] px-8 py-4">
                <CatPreviewCanvas
                  customization={customization}
                  direction="down"
                  scale={5}
                />
              </div>

              <p className="font-mono-tech text-xs text-slate-300 leading-relaxed">
                Customize your cat&apos;s coat, hat, and outfit, then press Start
                to steer with decoded Motor Imagery EEG and collect Fish &amp; Yarn.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full pt-1">
                <button
                  type="button"
                  onClick={() => onChangeGameState('PLAYING')}
                  className="pixel-btn flex-1 px-5 py-3 bg-[#15803D] border-[#39FF14] text-white hover:bg-[#16A34A] flex items-center justify-center gap-2 font-pixel text-xs cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>START</span>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeGameState('CUSTOMIZE')}
                  className="pixel-btn flex-1 px-4 py-3 bg-[#1D253B] border-[#00F0FF] text-[#00F0FF] hover:bg-[#25304D] flex items-center justify-center gap-2 font-pixel text-[10px] cursor-pointer"
                >
                  <Shirt className="w-4 h-4" aria-hidden="true" />
                  <span>CUSTOM YOUR CAT</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CUSTOMIZE YOUR CAT OVERLAY */}
        {gameState === 'CUSTOMIZE' && (
          <CatCustomizer
            customization={customization}
            onChange={onChangeCustomization}
            onStartGame={() => onChangeGameState('PLAYING')}
            onBack={() => onChangeGameState('LOBBY')}
          />
        )}

        {/* ACTIVE PLAYING HUD OVERLAYS */}
        {gameState === 'PLAYING' && (
          <>
            {/* Top-Left Floating HUD: Score, Action State & Speed */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1 bg-[#0C0E14]/88 border-2 border-[#2A324B] px-3 py-2">
              <div className="flex items-baseline gap-2.5">
                <span className="font-pixel text-[9px] sm:text-[10px] text-slate-300">
                  SCORE
                </span>
                <span className="font-pixel text-xs sm:text-sm text-amber-300 tabular-nums">
                  {String(hud.score).padStart(5, '0')}
                </span>
                <span
                  className={`font-pixel text-[9px] ml-1 ${
                    hud.catState === 'FLYING'
                      ? 'text-[#00F0FF]'
                      : 'text-[#39FF14]'
                  }`}
                >
                  {hud.catState}
                </span>
              </div>
              <div className="flex items-center gap-2.5 font-mono-tech text-[11px] text-slate-400 tabular-nums">
                <span>ITEMS: {hud.collectedCount}</span>
                <span aria-hidden="true">·</span>
                <span>ALT: {hud.altitude}m</span>
                <span aria-hidden="true">·</span>
                <span>VEL: {hud.speed} px/s</span>
              </div>
            </div>

            {/* Top-Right Floating HUD: Active Subject & Biome */}
            <div className="pointer-events-none absolute top-3 right-3 bg-[#0C0E14]/88 border-2 border-[#2A324B] px-3 py-2 text-right max-w-[55%]">
              <div
                className="font-pixel text-[9px] sm:text-[10px] truncate"
                style={{ color: biome.accent }}
              >
                {subject} · {biome.fullName.toUpperCase()}
              </div>
              <div className="font-mono-tech text-[11px] text-slate-400 mt-0.5 truncate">
                {biome.subtitle}
              </div>
            </div>

            {/* Bottom-Left Subtle Control Hint */}
            {lastResult && (
              <div
                className="pointer-events-none absolute top-20 sm:top-3 left-1/2 -translate-x-1/2 bg-[#0C0E14]/90 border-2 px-3 py-2 text-center font-mono-tech text-xs whitespace-nowrap"
                style={{
                  borderColor: lastResult.accepted
                    ? MI_CLASS_META[lastResult.prediction].color
                    : '#475569',
                }}
                aria-live="polite"
              >
                <div className="text-slate-100 font-semibold">
                  #{lastResult.trial} {MI_CLASS_META[lastResult.prediction].shortLabel}{' '}
                  {lastResult.accepted ? '→ MOVE' : '✕ HOLD'}
                </div>
                <div className="text-slate-400">
                  conf {lastResult.confidence.toFixed(2)} {lastResult.accepted ? '≥' : '<'}{' '}
                  {threshold.toFixed(2)}
                </div>
              </div>
            )}

            {simulated && (
              <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 bg-[#0C0E14]/82 border border-[#2A324B] px-2.5 py-1.5 font-mono-tech text-[11px] text-slate-400">
                SIMULATED · WASD / Arrows or D-Pad to steer
              </div>
            )}

            {/* Bottom-Right Interactive 8-Bit D-Pad Indicator */}
            <div className="absolute bottom-3 right-3 bg-[#0C0E14]/90 border-2 border-[#2A324B] p-2 flex flex-col items-center gap-1.5">
              <div className="grid grid-cols-3 gap-1 w-[88px] h-[88px] sm:w-24 sm:h-24">
                <div />
                <button
                  type="button"
                  onPointerDown={() => handleDpadPress('tongue')}
                  onPointerUp={handleDpadRelease}
                  onPointerLeave={handleDpadRelease}
                  onPointerCancel={handleDpadRelease}
                  aria-label="Steer Up (Tongue)"
                  className="border-2 flex items-center justify-center font-pixel text-[10px] cursor-pointer touch-none"
                  style={dpadCellStyle('tongue')}
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => handleDpadPress('left')}
                  onPointerUp={handleDpadRelease}
                  onPointerLeave={handleDpadRelease}
                  onPointerCancel={handleDpadRelease}
                  aria-label="Steer Left (Left Hand)"
                  className="border-2 flex items-center justify-center font-pixel text-[10px] cursor-pointer touch-none"
                  style={dpadCellStyle('left')}
                >
                  ◀
                </button>
                <div className="border-2 border-[#232B42] bg-[#131722] flex items-center justify-center">
                  <div
                    className="w-2.5 h-2.5"
                    style={{
                      backgroundColor: activeMeta ? activeMeta.color : '#334155',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onPointerDown={() => handleDpadPress('right')}
                  onPointerUp={handleDpadRelease}
                  onPointerLeave={handleDpadRelease}
                  onPointerCancel={handleDpadRelease}
                  aria-label="Steer Right (Right Hand)"
                  className="border-2 flex items-center justify-center font-pixel text-[10px] cursor-pointer touch-none"
                  style={dpadCellStyle('right')}
                >
                  ▶
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => handleDpadPress('feet')}
                  onPointerUp={handleDpadRelease}
                  onPointerLeave={handleDpadRelease}
                  onPointerCancel={handleDpadRelease}
                  aria-label="Steer Down (Feet)"
                  className="border-2 flex items-center justify-center font-pixel text-[10px] cursor-pointer touch-none"
                  style={dpadCellStyle('feet')}
                >
                  ▼
                </button>
                <div />
              </div>
              <div
                className="font-pixel text-[8px] tracking-wide"
                style={{ color: activeMeta ? activeMeta.color : '#64748B' }}
              >
                {activeMeta ? activeMeta.directionLabel : 'STANDBY'}
              </div>
            </div>
          </>
        )}

        {/* Optional CRT Scanline + Vignette Overlay */}
        {crtEnabled && (
          <div
            className="pointer-events-none absolute inset-0 crt-scanlines crt-vignette z-20"
            aria-hidden="true"
          />
        )}
      </div>
    </section>
  );
}
