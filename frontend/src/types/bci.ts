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

export type ConnectionStatus = 'CONNECTED' | 'RECONNECTING' | 'MOCK MODE';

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

export interface BCIPacket {
  subject?: SubjectId;
  prediction: MIClass;
  groundTruth?: MIClass | null;
  probabilities: MIProbabilities;
  eegSamples: EEGSample[];
  timestamp: number;
  isWindowPrediction?: boolean;
}

export interface AccuracyStats {
  hits: number;
  total: number;
  accuracy: number;
  lastMatch: 'HIT' | 'MISS' | null;
  currentPrediction: MIClass | null;
  groundTruth: MIClass | null;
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
    color: '#00F0FF',
    dimColor: '#0A4B54',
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
    color: '#39FF14',
    dimColor: '#15540B',
    channelHint: 'Cz ERD',
  },
};
