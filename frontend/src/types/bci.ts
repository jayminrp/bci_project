export type MIClass = 'left' | 'right' | 'tongue' | 'feet';

export type SubjectId =
  | 'A01'
  | 'A02'
  | 'A03'
  | 'A04'
  | 'A05'
  | 'A06'
  | 'A07'
  | 'A08'
  | 'A09';

export type ConnectionStatus = 'CONNECTED' | 'RECONNECTING';

export interface MIProbabilities {
  left: number;
  right: number;
  tongue: number;
  feet: number;
}

export interface EEGSample {
  C3: number;
  Cz: number;
  C4: number;
}

export interface EEGFrame {
  type: 'eeg';
  fs: number;
  samples: EEGSample[];
}

export interface DecoderWindow {
  type: 'window';
  trial: number;
  /** 0-5; the decision is the last window (final). */
  index: number;
  prediction: MIClass;
  confidence: number;
  probabilities: MIProbabilities;
  final: boolean;
  /** Only present for recorded demo streams. */
  truth: MIClass | null;
}

export type StreamState = 'waiting' | 'streaming' | 'lost' | 'ended';

export interface StreamStatus {
  type: 'status';
  state: StreamState;
  subject: SubjectId | null;
  model: string | null;
  speed: number;
  demo: boolean;
}

export type ServerMessage =
  | EEGFrame
  | DecoderWindow
  | StreamStatus
  | { type: 'cue'; trial: number }
  | { type: 'end' }
  | { type: 'subject_ack'; accepted: boolean; reason: string }
  | { type: 'demo_error'; detail: string };

/** Playback speeds the backend accepts; 1 is real time. */
export const DEMO_SPEEDS = [1, 10] as const;
export type DemoSpeed = (typeof DEMO_SPEEDS)[number];

/** A final decision after the confidence gate. */
export interface TrialResult {
  trial: number;
  prediction: MIClass;
  confidence: number;
  accepted: boolean;
  truth: MIClass | null;
}

export interface SessionStats {
  total: number;
  /** Final decisions that carried a ground truth. */
  labeled: number;
  hits: number;
  accepted: number;
  acceptedLabeled: number;
  acceptedHits: number;
}

export interface ClassScores {
  acc: number;
  kappa: number;
  n: number;
  correct: number;
  confusion: number[][];
}

export interface SubjectReport {
  subject: SubjectId;
  model: string;
  window: [number, number];
  n_windows: number;
  cv_T: ClassScores;
  eval_E: ClassScores;
  conf_curve_T: Array<{ threshold: number; coverage: number; acc: number | null }>;
  conf_threshold: number;
  bands: Array<[number, number]>;
  band_acc_T: number[];
  ch_names: string[];
  erd_T: Record<'mu' | 'beta', number[][]>;
}

export type CatActionState = 'WALKING' | 'FLYING';

export interface GameHUDState {
  score: number;
  collectedCount: number;
  speed: number;
  catState: CatActionState;
  altitude: number;
}

export type GamePlayState = 'LOBBY' | 'CUSTOMIZE' | 'PLAYING';

export type CatFurId =
  | 'ginger'
  | 'tuxedo'
  | 'siamese'
  | 'calico'
  | 'sakura'
  | 'cyber';

export type CatHatId =
  | 'none'
  | 'mushroom'
  | 'wizard'
  | 'cap'
  | 'crown'
  | 'goggles';

export type CatOutfitId =
  | 'none'
  | 'scarf'
  | 'cape'
  | 'bell'
  | 'vest'
  | 'bowtie';

export interface CatCustomization {
  fur: CatFurId;
  hat: CatHatId;
  outfit: CatOutfitId;
}

export const DEFAULT_CAT_CUSTOMIZATION: CatCustomization = {
  fur: 'ginger',
  hat: 'none',
  outfit: 'scarf',
};

/** Class order used by the backend for indices and matrices. */
export const BACKEND_CLASSES: MIClass[] = ['left', 'right', 'feet', 'tongue'];

export const MI_CLASSES: MIClass[] = ['left', 'right', 'tongue', 'feet'];

export const MI_CLASS_META: Record<
  MIClass,
  {
    label: string;
    shortLabel: string;
    directionLabel: string;
    color: string;
    dimColor: string;
    channelHint: string;
  }
> = {
  left: {
    label: 'Left Hand',
    shortLabel: 'LEFT',
    directionLabel: 'MOVE LEFT',
    color: '#3987E5',
    dimColor: '#173A63',
    channelHint: 'C4 ERD',
  },
  right: {
    label: 'Right Hand',
    shortLabel: 'RIGHT',
    directionLabel: 'MOVE RIGHT',
    color: '#FF6B00',
    dimColor: '#592908',
    channelHint: 'C3 ERD',
  },
  tongue: {
    label: 'Tongue',
    shortLabel: 'TONGUE',
    directionLabel: 'MOVE UP',
    color: '#FFE600',
    dimColor: '#574F07',
    channelHint: 'UP / +Y',
  },
  feet: {
    label: 'Both Feet',
    shortLabel: 'FEET',
    directionLabel: 'MOVE DOWN',
    color: '#199E70',
    dimColor: '#0B4531',
    channelHint: 'Cz ERD',
  },
};
