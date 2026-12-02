import type { SubjectId } from '../types/bci';

export interface BiomeConfig {
  id: SubjectId;
  shortName: string;
  fullName: string;
  subtitle: string;
  bgBase: string;
  tileA: string;
  tileB: string;
  tileShadow: string;
  detailPrimary: string;
  detailSecondary: string;
  accent: string;
  ambientType:
    | 'flowers'
    | 'cyber'
    | 'desert'
    | 'snow'
    | 'magma'
    | 'ocean'
    | 'autumn'
    | 'space'
    | 'dungeon';
}

export const SUBJECT_LIST: SubjectId[] = [
  'A01',
  'A02',
  'A03',
  'A04',
  'A05',
  'A06',
  'A07',
  'A08',
  'A09',
];

export const BIOMES: Record<SubjectId, BiomeConfig> = {
  A01: {
    id: 'A01',
    shortName: 'MEADOW',
    fullName: 'Lush Green Meadow',
    subtitle: 'Wildflower Plains',
    bgBase: '#276B2C',
    tileA: '#318436',
    tileB: '#2B7530',
    tileShadow: '#1D5221',
    detailPrimary: '#FFE600',
    detailSecondary: '#FF6B9D',
    accent: '#78E043',
    ambientType: 'flowers',
  },
  A02: {
    id: 'A02',
    shortName: 'CYBER',
    fullName: 'Cyber Neon Grid',
    subtitle: 'Synthwave Sector',
    bgBase: '#120824',
    tileA: '#190D33',
    tileB: '#140A29',
    tileShadow: '#0A0416',
    detailPrimary: '#00F0FF',
    detailSecondary: '#FF2A85',
    accent: '#00F0FF',
    ambientType: 'cyber',
  },
  A03: {
    id: 'A03',
    shortName: 'OASIS',
    fullName: 'Sandy Desert Oasis',
    subtitle: 'Sunlit Dunes',
    bgBase: '#C8923E',
    tileA: '#D9A24B',
    tileB: '#BA8434',
    tileShadow: '#8F6121',
    detailPrimary: '#2DA44E',
    detailSecondary: '#4CC9F0',
    accent: '#FDE047',
    ambientType: 'desert',
  },
  A04: {
    id: 'A04',
    shortName: 'TUNDRA',
    fullName: 'Frozen Tundra',
    subtitle: 'Glacial Shelf',
    bgBase: '#9BD4EA',
    tileA: '#B5E4F5',
    tileB: '#89C5DE',
    tileShadow: '#5897B8',
    detailPrimary: '#FFFFFF',
    detailSecondary: '#4B8BB3',
    accent: '#E0F7FF',
    ambientType: 'snow',
  },
  A05: {
    id: 'A05',
    shortName: 'MAGMA',
    fullName: 'Volcanic Magma Cavern',
    subtitle: 'Obsidian Caldera',
    bgBase: '#1C141A',
    tileA: '#291E26',
    tileB: '#21181F',
    tileShadow: '#110C10',
    detailPrimary: '#FF4500',
    detailSecondary: '#FFB703',
    accent: '#FF6B00',
    ambientType: 'magma',
  },
  A06: {
    id: 'A06',
    shortName: 'REEF',
    fullName: 'Deep Ocean Reef',
    subtitle: 'Abyssal Lagoon',
    bgBase: '#0A2E5C',
    tileA: '#0E3B73',
    tileB: '#0B3263',
    tileShadow: '#061D3D',
    detailPrimary: '#FF5E7E',
    detailSecondary: '#2EC4B6',
    accent: '#38BDF8',
    ambientType: 'ocean',
  },
  A07: {
    id: 'A07',
    shortName: 'AUTUMN',
    fullName: 'Autumn Forest',
    subtitle: 'Amber Woodland',
    bgBase: '#6B3418',
    tileA: '#82401E',
    tileB: '#73381A',
    tileShadow: '#4A220E',
    detailPrimary: '#F97316',
    detailSecondary: '#EAB308',
    accent: '#FB923C',
    ambientType: 'autumn',
  },
  A08: {
    id: 'A08',
    shortName: 'SPACE',
    fullName: 'Starry Outer Space',
    subtitle: 'Deep Nebula',
    bgBase: '#070814',
    tileA: '#0D1026',
    tileB: '#0A0C1D',
    tileShadow: '#04050D',
    detailPrimary: '#E2E8F0',
    detailSecondary: '#818CF8',
    accent: '#A78BFA',
    ambientType: 'space',
  },
  A09: {
    id: 'A09',
    shortName: 'CASTLE',
    fullName: 'Retro Dungeon Castle',
    subtitle: 'Stone Keep',
    bgBase: '#272932',
    tileA: '#363945',
    tileB: '#2E303B',
    tileShadow: '#1A1C24',
    detailPrimary: '#F59E0B',
    detailSecondary: '#64748B',
    accent: '#FBBF24',
    ambientType: 'dungeon',
  },
};
