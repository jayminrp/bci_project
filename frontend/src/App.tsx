import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { AccuracyCard } from './components/Dashboard/AccuracyCard';
import { HeaderBar } from './components/Dashboard/HeaderBar';
import { ProbabilityMeters } from './components/Dashboard/ProbabilityMeters';
import { EEGBandChart, type EEGBandChartHandle } from './components/EEGBandChart';
import { EEGChart, type EEGChartHandle } from './components/EEGChart';
import { GameViewport } from './components/GameViewport';
import { InterpretationPanel } from './components/InterpretationPanel';
import { soundFX } from './engine/soundFx';
import { apiBase, useReport } from './services/report';
import { wsClient } from './services/wsClient';
import {
  DEFAULT_CAT_CUSTOMIZATION,
  type CatCustomization,
  type ConnectionStatus,
  type DecoderWindow,
  type DemoSpeed,
  type GameHUDState,
  type GamePlayState,
  type MIClass,
  type MIProbabilities,
  type ServerMessage,
  type SessionStats,
  type StreamStatus,
  type SubjectId,
  type TrialResult,
} from './types/bci';

const INITIAL_PROBS: MIProbabilities = { left: 0.25, right: 0.25, tongue: 0.25, feet: 0.25 };
const INITIAL_STATS: SessionStats = {
  total: 0,
  labeled: 0,
  hits: 0,
  accepted: 0,
  acceptedLabeled: 0,
  acceptedHits: 0,
};
const INITIAL_HUD: GameHUDState = {
  score: 0,
  collectedCount: 0,
  speed: 0,
  catState: 'WALKING',
  altitude: 0,
};
const HISTORY = 16;
const COMMAND_MS = 1500; // how long one accepted decision moves the cat at real-time speed
const MIN_COMMAND_MS = 400;
const FALLBACK_THRESHOLD = 0.5; // used only until a report is available

export default function App() {
  const [activeSubject, setActiveSubject] = useState<SubjectId>('A01');
  const [pendingSubject, setPendingSubject] = useState<SubjectId | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoSpeed, setDemoSpeed] = useState<DemoSpeed>(1);
  const [status, setStatus] = useState<ConnectionStatus>('RECONNECTING');
  const [stream, setStream] = useState<StreamStatus | null>(null);
  const [crtEnabled, setCrtEnabled] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [wsUrl, setWsUrl] = useState(() => wsClient.getUrl());

  const [gameState, setGameState] = useState<GamePlayState>('LOBBY');
  const [customization, setCustomization] = useState<CatCustomization>(DEFAULT_CAT_CUSTOMIZATION);
  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);

  const [live, setLive] = useState<DecoderWindow | null>(null);
  const [command, setCommand] = useState<MIClass | null>(null);
  const [history, setHistory] = useState<TrialResult[]>([]);
  const [stats, setStats] = useState<SessionStats>(INITIAL_STATS);
  const [runId, setRunId] = useState(0);
  const [manualThreshold, setManualThreshold] = useState<number | null>(null);

  const report = useReport(apiBase(wsUrl), activeSubject, status);
  const reportThreshold = report.kind === 'ready' ? report.report.conf_threshold : null;
  const threshold = manualThreshold ?? reportThreshold ?? FALLBACK_THRESHOLD;

  const eegChartRef = useRef<EEGChartHandle | null>(null);
  const eegBandRef = useRef<EEGBandChartHandle | null>(null);
  const commandTimer = useRef<number | null>(null);
  // Read inside the message handler without re-subscribing the socket
  const thresholdRef = useRef(threshold);
  thresholdRef.current = threshold;
  const speedRef = useRef(1);

  const stopCommand = useCallback(() => {
    if (commandTimer.current !== null) window.clearTimeout(commandTimer.current);
    commandTimer.current = null;
    setCommand(null);
  }, []);

  const resetRun = useCallback(() => {
    stopCommand();
    setLive(null);
    setHistory([]);
    setStats(INITIAL_STATS);
    setRunId((id) => id + 1);
    eegChartRef.current?.clear();
    eegBandRef.current?.clear();
  }, [stopCommand]);

  const handleFinal = useCallback(
    (w: DecoderWindow) => {
      const accepted = w.confidence >= thresholdRef.current;
      const labeled = w.truth !== null ? 1 : 0;
      const hit = w.truth === w.prediction ? 1 : 0;
      const sent = accepted ? 1 : 0;
      setStats((s) => ({
        total: s.total + 1,
        labeled: s.labeled + labeled,
        hits: s.hits + hit,
        accepted: s.accepted + sent,
        acceptedLabeled: s.acceptedLabeled + sent * labeled,
        acceptedHits: s.acceptedHits + sent * hit,
      }));
      const result: TrialResult = {
        trial: w.trial,
        prediction: w.prediction,
        confidence: w.confidence,
        accepted,
        truth: w.truth,
      };
      setHistory((h) => [...h, result].slice(-HISTORY));
      stopCommand();
      if (accepted) {
        setCommand(w.prediction);
        commandTimer.current = window.setTimeout(
          stopCommand,
          Math.max(MIN_COMMAND_MS, COMMAND_MS / speedRef.current)
        );
      }
    },
    [stopCommand]
  );

  const handleMessage = useCallback(
    (m: ServerMessage) => {
      switch (m.type) {
        case 'eeg':
          eegChartRef.current?.pushFrame(m);
          eegBandRef.current?.pushFrame(m);
          break;
        case 'window':
          setLive(m);
          if (m.final) handleFinal(m);
          break;
        case 'status':
          setStream(m);
          if (m.state === 'streaming') {
            speedRef.current = m.speed;
            setPendingSubject(null);
            setDemoError(null);
            if (m.subject) setActiveSubject(m.subject);
            setManualThreshold(null);
            resetRun();
          } else {
            stopCommand();
          }
          break;
        case 'end':
          stopCommand();
          setStream((s) => (s ? { ...s, state: 'ended' } : s));
          break;
        case 'subject_ack':
          if (!m.accepted) {
            setPendingSubject(null);
            setDemoError(m.reason);
          }
          break;
        case 'demo_error':
          setPendingSubject(null);
          setDemoError(m.detail);
          break;
        case 'cue':
          setLive(null);
          break;
      }
    },
    [handleFinal, resetRun, stopCommand]
  );

  useEffect(() => {
    resetRun();
    setStream(null);
    speedRef.current = 1;
    const offStatus = wsClient.onStatusChange((next) => {
      setStatus(next);
      if (next !== 'CONNECTED') {
        setStream(null);
        setPendingSubject(null);
        stopCommand();
      }
    });
    const offMessage = wsClient.onMessage(handleMessage);
    wsClient.connect();
    return () => {
      offStatus();
      offMessage();
      wsClient.disconnect();
    };
  }, [handleMessage, resetRun, stopCommand]);

  useEffect(() => stopCommand, [stopCommand]);

  const handleSelectSubject = useCallback((subject: SubjectId) => {
    // While connected, the subject changes when its signal actually starts playing,
    // so the page never shows one subject's name over another's signal.
    setDemoError(null);
    if (wsClient.playSubject(subject, demoSpeed)) setPendingSubject(subject);
    else setActiveSubject(subject);
    soundFX.playSubjectSwitch();
  }, [demoSpeed]);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      soundFX.setEnabled(!prev);
      return !prev;
    });
  }, []);

  const handleChangeWsUrl = useCallback((next: string) => {
    const url = next.trim();
    if (!url) return;
    setWsUrl(url);
    wsClient.setUrl(url);
  }, []);

  const streaming = stream?.state === 'streaming';
  const streamLabel = pendingSubject
    ? `loading ${pendingSubject}…`
    : stream
      ? `${stream.state}${stream.subject ? ` · ${stream.subject}` : ''}${
          streaming && stream.demo ? ` · recorded, x${stream.speed}` : ''
        }`
      : '';

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0C0E14] text-slate-100">
      <HeaderBar
        status={status}
        streamLabel={streamLabel}
        pendingSubject={pendingSubject}
        activeSubject={activeSubject}
        onSelectSubject={handleSelectSubject}
        demoSpeed={demoSpeed}
        onChangeDemoSpeed={setDemoSpeed}
        crtEnabled={crtEnabled}
        onToggleCrt={() => setCrtEnabled((prev) => !prev)}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
        wsUrl={wsUrl}
        onChangeWsUrl={handleChangeWsUrl}
      />

      {demoError && (
        <div
          role="alert"
          className="bg-amber-300 text-black font-mono-tech text-xs font-bold text-center py-1.5 px-3"
        >
          ⚠ Cannot play: {demoError}
        </div>
      )}

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-5 py-4 sm:py-6 flex flex-col gap-8">
        <section
          id="eeg-visualization"
          aria-label="EEG Signal Visualization Section"
          className="flex flex-col gap-4 scroll-mt-28"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#232B42] pb-2.5">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-[#00F0FF] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-pixel text-xs sm:text-sm text-slate-100">
                  01. EEG SIGNAL VISUALIZATION
                </h2>
                <p className="font-mono-tech text-xs text-slate-400 mt-0.5">
                  Filtered motor-cortex signal and the decoder&apos;s running decision
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-xs text-slate-400">
              Recorded EEG · BCI Competition IV 2a · {activeSubject} session E
              {live && ` · trial ${live.trial}, window ${live.index + 1}/6`}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 flex flex-col">
              <EEGChart ref={eegChartRef} />
            </div>
            <div className="lg:col-span-5 flex flex-col">
              <EEGBandChart ref={eegBandRef} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <ProbabilityMeters
              probabilities={live?.probabilities ?? INITIAL_PROBS}
              activePrediction={live?.prediction ?? null}
              caption={live ? 'RUNNING MEAN POSTERIOR' : 'WAITING FOR WINDOW'}
            />
            <AccuracyCard
              stats={stats}
              history={history}
              threshold={threshold}
              thresholdSource={
                manualThreshold !== null ? 'manual' : reportThreshold !== null ? 'from session T' : 'fallback'
              }
              onChangeThreshold={setManualThreshold}
              onReset={resetRun}
            />
          </div>
        </section>

        <InterpretationPanel subject={activeSubject} state={report} threshold={threshold} />

        <GameViewport
          subject={activeSubject}
          command={command}
          lastResult={history[history.length - 1] ?? null}
          threshold={threshold}
          manual={!streaming}
          runId={runId}
          hud={hud}
          onHUDUpdate={setHud}
          crtEnabled={crtEnabled}
          gameState={gameState}
          onChangeGameState={setGameState}
          customization={customization}
          onChangeCustomization={setCustomization}
        />
      </main>
    </div>
  );
}
