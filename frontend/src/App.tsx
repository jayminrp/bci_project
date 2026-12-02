import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { AccuracyCard } from './components/Dashboard/AccuracyCard';
import { HeaderBar } from './components/Dashboard/HeaderBar';
import { ProbabilityMeters } from './components/Dashboard/ProbabilityMeters';
import { EEGBandChart, type EEGBandChartHandle } from './components/EEGBandChart';
import { EEGChart, type EEGChartHandle } from './components/EEGChart';
import { GameViewport } from './components/GameViewport';
import { soundFX } from './engine/soundFx';
import { MockBCIStream } from './services/mockStream';
import { wsClient } from './services/wsClient';
import {
  DEFAULT_CAT_CUSTOMIZATION,
  type AccuracyStats,
  type BCIPacket,
  type CatCustomization,
  type ConnectionStatus,
  type GameHUDState,
  type GamePlayState,
  type MIClass,
  type MIProbabilities,
  type SubjectId,
} from './types/bci';

const INITIAL_PROBS: MIProbabilities = {
  left: 0.25,
  right: 0.25,
  tongue: 0.25,
  feet: 0.25,
};

const INITIAL_ACCURACY: AccuracyStats = {
  hits: 0,
  total: 0,
  accuracy: 0,
  lastMatch: null,
  currentPrediction: null,
  groundTruth: null,
};

export default function App() {
  const [activeSubject, setActiveSubject] = useState<SubjectId>('A01');
  const [mockMode, setMockMode] = useState<boolean>(true);
  const [status, setStatus] = useState<ConnectionStatus>('MOCK MODE');
  const [crtEnabled, setCrtEnabled] = useState<boolean>(false);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [wsUrl, setWsUrl] = useState<string>(() => wsClient.getUrl());

  const [gameState, setGameState] = useState<GamePlayState>('LOBBY');
  const [catCustomization, setCatCustomization] = useState<CatCustomization>(
    DEFAULT_CAT_CUSTOMIZATION
  );

  const [probabilities, setProbabilities] = useState<MIProbabilities>(INITIAL_PROBS);
  const [activePrediction, setActivePrediction] = useState<MIClass | null>('feet');
  const [accuracyStats, setAccuracyStats] = useState<AccuracyStats>(INITIAL_ACCURACY);
  const [hud, setHud] = useState<GameHUDState>({
    score: 0,
    collectedCount: 0,
    speed: 0,
    catState: 'WALKING',
    altitude: 0,
  });

  const eegChartRef = useRef<EEGChartHandle | null>(null);
  const eegBandRef = useRef<EEGBandChartHandle | null>(null);
  const mockStreamRef = useRef<MockBCIStream | null>(null);

  const handlePacket = useCallback((packet: BCIPacket) => {
    if (packet.eegSamples.length > 0) {
      eegChartRef.current?.pushSamples(packet.eegSamples);
      eegBandRef.current?.pushSamples(packet.eegSamples);
    }

    setActivePrediction(packet.prediction);
    setProbabilities(packet.probabilities);

    if (packet.isWindowPrediction !== false) {
      setAccuracyStats((prev) => {
        const gt = packet.groundTruth ?? null;
        if (!gt) {
          return {
            ...prev,
            currentPrediction: packet.prediction,
            groundTruth: null,
            lastMatch: null,
          };
        }
        const isHit = packet.prediction === gt;
        const hits = prev.hits + (isHit ? 1 : 0);
        const total = prev.total + 1;
        return {
          hits,
          total,
          accuracy: (hits / total) * 100,
          lastMatch: isHit ? 'HIT' : 'MISS',
          currentPrediction: packet.prediction,
          groundTruth: gt,
        };
      });
    }
  }, []);

  useEffect(() => {
    const unsubStatus = wsClient.onStatusChange((nextStatus) => {
      if (!mockMode) {
        setStatus(nextStatus);
      }
    });

    const unsubPacket = wsClient.onPacket((packet) => {
      if (!mockMode) {
        handlePacket(packet);
      }
    });

    if (mockMode) {
      wsClient.disconnect(true);
      setStatus('MOCK MODE');
      const mock = new MockBCIStream(handlePacket);
      mock.setSubject(activeSubject);
      mock.start();
      mockStreamRef.current = mock;

      return () => {
        mock.stop();
        mockStreamRef.current = null;
        unsubStatus();
        unsubPacket();
      };
    }

    mockStreamRef.current?.stop();
    mockStreamRef.current = null;
    wsClient.connect();
    wsClient.sendSubjectSelect(activeSubject);

    return () => {
      wsClient.disconnect(false);
      unsubStatus();
      unsubPacket();
    };
    // Subject changes are sent imperatively in handleSelectSubject without tearing down the stream
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mockMode, handlePacket]);

  const handleSelectSubject = useCallback((subject: SubjectId) => {
    setActiveSubject(subject);
    soundFX.playSubjectSwitch();
    eegChartRef.current?.clear();
    eegBandRef.current?.clear();
    setAccuracyStats(INITIAL_ACCURACY);
    mockStreamRef.current?.setSubject(subject);
    wsClient.sendSubjectSelect(subject);
  }, []);

  const handleToggleMockMode = useCallback(() => {
    setMockMode((prev) => !prev);
  }, []);

  const handleToggleCrt = useCallback(() => {
    setCrtEnabled((prev) => !prev);
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      soundFX.setEnabled(next);
      return next;
    });
  }, []);

  const handleChangeWsUrl = useCallback((nextUrl: string) => {
    const trimmed = nextUrl.trim();
    if (!trimmed) return;
    setWsUrl(trimmed);
    wsClient.setUrl(trimmed);
  }, []);

  const handleResetStats = useCallback(() => {
    setAccuracyStats(INITIAL_ACCURACY);
  }, []);

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0C0E14] text-slate-100 select-none">
      <HeaderBar
        status={status}
        activeSubject={activeSubject}
        onSelectSubject={handleSelectSubject}
        mockMode={mockMode}
        onToggleMockMode={handleToggleMockMode}
        crtEnabled={crtEnabled}
        onToggleCrt={handleToggleCrt}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
        wsUrl={wsUrl}
        onChangeWsUrl={handleChangeWsUrl}
      />

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-5 py-4 sm:py-6 flex flex-col gap-8">
        {/* SECTION 1: EEG Signal Visualization & BCI Decoder Telemetry */}
        <section
          id="eeg-visualization"
          aria-label="EEG Signal Visualization Section"
          className="flex flex-col gap-4 scroll-mt-28"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#232B42] pb-2.5">
            <div className="flex items-center gap-2.5">
              <Activity
                className="w-5 h-5 text-[#00F0FF] shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-pixel text-xs sm:text-sm text-slate-100">
                  01. EEG SIGNAL VISUALIZATION
                </h2>
                <p className="font-mono-tech text-xs text-slate-400 mt-0.5">
                  Motor cortex waveforms (C3, Cz, C4), Mu/Beta spectral density &amp;
                  4-class decoder telemetry
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-xs text-slate-400">
              BCI Competition IV 2a · {activeSubject}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 flex flex-col">
              <EEGChart ref={eegChartRef} activePrediction={activePrediction} />
            </div>
            <div className="lg:col-span-5 flex flex-col">
              <EEGBandChart ref={eegBandRef} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <ProbabilityMeters
              probabilities={probabilities}
              activePrediction={activePrediction}
            />
            <AccuracyCard
              stats={accuracyStats}
              onResetStats={handleResetStats}
            />
          </div>
        </section>

        {/* SECTION 2: Dedicated 8-Bit Game Arena */}
        <GameViewport
          subject={activeSubject}
          activePrediction={activePrediction}
          hud={hud}
          onHUDUpdate={setHud}
          crtEnabled={crtEnabled}
          mockMode={mockMode}
          gameState={gameState}
          onChangeGameState={setGameState}
          customization={catCustomization}
          onChangeCustomization={setCatCustomization}
        />
      </main>
    </div>
  );
}
