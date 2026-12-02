import { useState } from 'react';
import { Dices, Play, RotateCw, ArrowLeft } from 'lucide-react';
import {
  CAT_FUR_OPTIONS,
  CAT_HAT_OPTIONS,
  CAT_OUTFIT_OPTIONS,
  type CatDirection,
} from '../engine/pixelSprites';
import type { CatCustomization } from '../types/bci';
import { CatPreviewCanvas } from './CatPreviewCanvas';

interface CatCustomizerProps {
  customization: CatCustomization;
  onChange: (next: CatCustomization) => void;
  onStartGame: () => void;
  onBack: () => void;
}

const DIRECTIONS: CatDirection[] = ['down', 'right', 'up', 'left'];

export function CatCustomizer({
  customization,
  onChange,
  onStartGame,
  onBack,
}: CatCustomizerProps) {
  const [dirIdx, setDirIdx] = useState(0);
  const [previewFlying, setPreviewFlying] = useState(false);

  const handleRandomize = () => {
    const fur =
      CAT_FUR_OPTIONS[Math.floor(Math.random() * CAT_FUR_OPTIONS.length)].id;
    const hat =
      CAT_HAT_OPTIONS[Math.floor(Math.random() * CAT_HAT_OPTIONS.length)].id;
    const outfit =
      CAT_OUTFIT_OPTIONS[Math.floor(Math.random() * CAT_OUTFIT_OPTIONS.length)]
        .id;
    onChange({ fur, hat, outfit });
  };

  return (
    <div className="absolute inset-0 z-10 bg-[#080B12]/88 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="pixel-panel w-full max-w-3xl p-4 sm:p-5 flex flex-col gap-4 my-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#232B42] pb-3">
          <div>
            <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
              CUSTOM YOUR CAT
            </h3>
            <p className="font-mono-tech text-xs text-slate-400 mt-1">
              Choose fur coat, headwear, and outfit before entering the arena
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandomize}
              className="pixel-btn px-2.5 py-1.5 bg-[#1B2236] text-slate-200 hover:text-white flex items-center gap-1.5 font-mono-tech text-xs cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5 text-[#00F0FF]" aria-hidden="true" />
              <span>Random</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="pixel-btn px-2.5 py-1.5 bg-[#161B29] text-slate-300 hover:text-white flex items-center gap-1 font-mono-tech text-xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Main Studio Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Left Preview Pedestal */}
          <div className="md:col-span-4 bg-[#0B0E17] border-2 border-[#232B42] p-4 flex flex-col items-center justify-between gap-3">
            <span className="font-pixel text-[9px] text-slate-400">
              LIVE PREVIEW
            </span>

            <div className="py-2">
              <CatPreviewCanvas
                customization={customization}
                direction={DIRECTIONS[dirIdx]}
                flying={previewFlying}
                scale={5}
              />
            </div>

            <div className="flex items-center gap-1.5 w-full">
              <button
                type="button"
                onClick={() => setDirIdx((prev) => (prev + 1) % DIRECTIONS.length)}
                className="pixel-btn flex-1 px-2 py-1.5 bg-[#161C2E] text-slate-200 hover:text-white flex items-center justify-center gap-1 font-mono-tech text-[11px] cursor-pointer"
              >
                <RotateCw className="w-3 h-3 text-amber-300" aria-hidden="true" />
                <span>{DIRECTIONS[dirIdx].toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewFlying((prev) => !prev)}
                className={`pixel-btn flex-1 px-2 py-1.5 flex items-center justify-center font-mono-tech text-[11px] cursor-pointer ${
                  previewFlying
                    ? 'bg-[#0C3642] border-[#00F0FF] text-[#00F0FF]'
                    : 'bg-[#161C2E] text-slate-300 hover:text-white'
                }`}
              >
                {previewFlying ? 'FLYING' : 'WALKING'}
              </button>
            </div>
          </div>

          {/* Right Wardrobe Options */}
          <div className="md:col-span-8 flex flex-col gap-3">
            {/* Fur Coat */}
            <div>
              <div className="font-pixel text-[9px] text-slate-300 mb-1.5">
                FUR COAT
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CAT_FUR_OPTIONS.map((opt) => {
                  const selected = customization.fur === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChange({ ...customization, fur: opt.id })
                      }
                      className={`pixel-btn px-2.5 py-1.5 flex items-center gap-2 font-mono-tech text-xs cursor-pointer ${
                        selected
                          ? 'bg-[#212A42] border-amber-300 text-white'
                          : 'bg-[#121725] text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-block w-3 h-3 border border-black shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Headwear */}
            <div>
              <div className="font-pixel text-[9px] text-slate-300 mb-1.5">
                HEADWEAR
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CAT_HAT_OPTIONS.map((opt) => {
                  const selected = customization.hat === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChange({ ...customization, hat: opt.id })
                      }
                      className={`pixel-btn px-2.5 py-1.5 flex items-center gap-2 font-mono-tech text-xs cursor-pointer ${
                        selected
                          ? 'bg-[#212A42] border-[#00F0FF] text-white'
                          : 'bg-[#121725] text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-block w-2.5 h-2.5 shrink-0"
                        style={{ backgroundColor: opt.accent }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outfit / Collar */}
            <div>
              <div className="font-pixel text-[9px] text-slate-300 mb-1.5">
                OUTFIT &amp; ACCESSORY
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CAT_OUTFIT_OPTIONS.map((opt) => {
                  const selected = customization.outfit === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChange({ ...customization, outfit: opt.id })
                      }
                      className={`pixel-btn px-2.5 py-1.5 flex items-center gap-2 font-mono-tech text-xs cursor-pointer ${
                        selected
                          ? 'bg-[#212A42] border-[#39FF14] text-white'
                          : 'bg-[#121725] text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-block w-2.5 h-2.5 shrink-0"
                        style={{ backgroundColor: opt.accent }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-end gap-3 border-t-2 border-[#232B42] pt-3">
          <button
            type="button"
            onClick={onStartGame}
            className="pixel-btn px-5 py-2.5 bg-[#15803D] border-[#39FF14] text-white hover:bg-[#16A34A] flex items-center gap-2 font-pixel text-[11px] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>START GAME</span>
          </button>
        </div>
      </div>
    </div>
  );
}
