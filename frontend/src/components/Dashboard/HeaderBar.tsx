import { useState } from 'react';
import { Lock, Monitor, Radio, Settings2, Volume2, VolumeX } from 'lucide-react';
import { BIOMES, SUBJECT_LIST } from '../../engine/biomes';
import { DEMO_SPEEDS, type ConnectionStatus, type DemoSpeed, type SubjectId } from '../../types/bci';

interface HeaderBarProps {
  status: ConnectionStatus;
  streamLabel: string;
  /** Subject requested but not streaming yet. */
  pendingSubject: SubjectId | null;
  activeSubject: SubjectId;
  onSelectSubject: (subject: SubjectId) => void;
  demoSpeed: DemoSpeed;
  onChangeDemoSpeed: (speed: DemoSpeed) => void;
  crtEnabled: boolean;
  onToggleCrt: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  wsUrl: string;
  onChangeWsUrl: (url: string) => void;
}

export function HeaderBar({
  status,
  streamLabel,
  pendingSubject,
  activeSubject,
  onSelectSubject,
  demoSpeed,
  onChangeDemoSpeed,
  crtEnabled,
  onToggleCrt,
  sfxEnabled,
  onToggleSfx,
  wsUrl,
  onChangeWsUrl,
}: HeaderBarProps) {
  const [showWsPopover, setShowWsPopover] = useState(false);
  const [draftUrl, setDraftUrl] = useState(wsUrl);

  const statusColor =
    status === 'CONNECTED'
      ? 'text-[#39FF14]'
      : 'text-[#FFE600]';

  const statusDotBg =
    status === 'CONNECTED'
      ? 'bg-[#39FF14]'
      : 'bg-[#FFE600]';

  const handleSaveWs = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeWsUrl(draftUrl);
    setShowWsPopover(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#10141F]/95 backdrop-blur-xs border-b-2 border-[#2A324B]">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-2.5">
        {/* Top Row: Brand + Section Links + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand Title & Connection Telemetry */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
            <h1 className="font-pixel text-xs sm:text-[13px] tracking-tight text-amber-300 whitespace-nowrap shrink-0">
              NEUROCAT 2A
            </h1>
            <div
              className="flex items-center gap-2 font-mono-tech text-[11px] font-semibold whitespace-nowrap shrink-0"
              aria-live="polite"
            >
              <span
                className={`inline-block w-2 h-2 ${statusDotBg} ${
                  status === 'RECONNECTING' ? 'animate-pulse' : ''
                }`}
                aria-hidden="true"
              />
              <span className={statusColor}>{status}</span>
              <span className="text-slate-400 font-normal">{streamLabel}</span>
            </div>
          </div>

          {/* Section Navigation Links */}
          <nav
            aria-label="Page Sections"
            className="hidden md:flex items-center gap-6 font-mono-tech text-xs font-semibold text-slate-300"
          >
            <a
              href="#eeg-visualization"
              className="hover:text-[#00F0FF] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              EEG Visualization
            </a>
            <a
              href="#interpretation"
              className="hover:text-[#3987E5] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Model Interpretation
            </a>
            <a
              href="#game-section"
              className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              8-Bit Game Arena
            </a>
          </nav>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Signal source"
              className="flex items-center gap-1.5 shrink-0"
            >
              <span
                className="pixel-btn px-2.5 py-1.5 min-h-[36px] flex items-center gap-1.5 font-mono-tech text-xs font-semibold bg-[#0C3642] border-[#00F0FF] text-[#00F0FF]"
                title="Plays recorded EEG from the dataset. Choose a subject below."
              >
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                Demonstration
              </span>
              <button
                type="button"
                disabled
                title="Reserved for a future EEG device. Not implemented."
                className="pixel-btn px-2.5 py-1.5 min-h-[36px] flex items-center gap-1.5 font-mono-tech text-xs bg-[#151A28] text-slate-400 cursor-not-allowed"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Real EEG (locked)
              </button>
            </div>

            <div role="group" aria-label="Playback speed for the next subject" className="flex shrink-0">
              {DEMO_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  aria-pressed={speed === demoSpeed}
                  onClick={() => onChangeDemoSpeed(speed)}
                  title={`Play the next selected subject at ${speed}x${speed === 1 ? ' (real time)' : ''}`}
                  className={`pixel-btn px-2 py-1.5 min-h-[36px] font-mono-tech text-xs cursor-pointer ${
                    speed === demoSpeed
                      ? 'bg-[#212A42] border-amber-300 text-amber-300'
                      : 'bg-[#171D2E] text-slate-400 hover:text-white'
                  }`}
                >
                  x{speed}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setDraftUrl(wsUrl);
                setShowWsPopover((prev) => !prev);
              }}
              className="pixel-btn px-2.5 py-1.5 min-h-[36px] bg-[#171D2E] text-slate-300 hover:text-white flex items-center gap-1 font-mono-tech text-xs whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              title="Configure WebSocket endpoint"
              aria-expanded={showWsPopover}
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">WS</span>
            </button>

            <button
              type="button"
              onClick={onToggleCrt}
              className={`pixel-btn px-2.5 py-1.5 min-h-[36px] flex items-center gap-1 font-mono-tech text-xs whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                crtEnabled
                  ? 'bg-[#262038] border-amber-300 text-amber-300'
                  : 'bg-[#171D2E] text-slate-400 hover:text-white'
              }`}
              title="Toggle CRT scanline filter"
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CRT</span>
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              className={`pixel-btn px-2.5 py-1.5 min-h-[36px] flex items-center gap-1 font-mono-tech text-xs whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                sfxEnabled
                  ? 'bg-[#1A2920] border-[#39FF14] text-[#39FF14]'
                  : 'bg-[#171D2E] text-slate-400 hover:text-white'
              }`}
              title="Toggle 8-bit sound effects"
              aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {sfxEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Quick-Jump Strip */}
        <div className="flex md:hidden items-center gap-4 text-xs font-mono-tech text-slate-300 border-t border-[#1D2438] pt-2">
          <a
            href="#eeg-visualization"
            className="hover:text-[#00F0FF] underline-offset-4 hover:underline"
          >
            EEG Visualization
          </a>
          <span aria-hidden="true" className="text-slate-600">
            /
          </span>
          <a
            href="#game-section"
            className="hover:text-amber-300 underline-offset-4 hover:underline"
          >
            8-Bit Game Arena
          </a>
        </div>

        {/* Subject Biome Selector (Responsive 3-col mobile -> 5-col tablet -> 9-col desktop) */}
        <nav
          aria-label="Dataset Subjects A01 through A09"
          className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5"
        >
          {SUBJECT_LIST.map((subj) => {
            const biome = BIOMES[subj];
            const isActive = subj === activeSubject;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => onSelectSubject(subj)}
                disabled={pendingSubject !== null}
                aria-pressed={isActive}
                title={`Play the recorded EEG of ${subj} (${biome.fullName})`}
                className={`pixel-btn px-2 py-1.5 flex items-center justify-between sm:flex-col sm:justify-center whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  isActive
                    ? 'bg-[#212A42] border-amber-300 text-white'
                    : 'bg-[#151A28] text-slate-400 hover:text-slate-100 hover:bg-[#1C2336]'
                }`}
                style={
                  isActive
                    ? {
                        borderColor: biome.accent,
                        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.18), 0 0 0 1px ${biome.accent}`,
                      }
                    : undefined
                }
              >
                <span className="font-pixel text-[9px] leading-none">{subj}</span>
                <span
                  className="font-mono-tech text-[10px] leading-tight sm:mt-1 tracking-tight"
                  style={{ color: isActive ? biome.accent : undefined }}
                >
                  {biome.shortName}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Compact WebSocket URL Config Popover */}
      {showWsPopover && (
        <form
          onSubmit={handleSaveWs}
          className="absolute right-3 sm:right-5 top-full mt-2 w-[calc(100vw-24px)] max-w-80 pixel-panel p-3 z-50 flex flex-col gap-2"
        >
          <label
            htmlFor="ws-endpoint-input"
            className="font-pixel text-[9px] text-slate-200"
          >
            BACKEND WEBSOCKET URL
          </label>
          <input
            id="ws-endpoint-input"
            type="text"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="ws://127.0.0.1:8000/ws/ui"
            className="w-full bg-[#0B0E17] border-2 border-[#2A324B] px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 focus:outline-none focus:border-[#00F0FF]"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowWsPopover(false)}
              className="pixel-btn px-2.5 py-1 bg-[#1A2033] text-slate-300 font-mono-tech text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="pixel-btn px-2.5 py-1 bg-[#0C3642] border-[#00F0FF] text-[#00F0FF] font-mono-tech text-xs font-semibold cursor-pointer"
            >
              Save URL
            </button>
          </div>
        </form>
      )}
    </header>
  );
}
