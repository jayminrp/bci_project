import type { BiomeConfig } from './biomes';
import type {
  CatCustomization,
  CatFurId,
  CatHatId,
  CatOutfitId,
  SubjectId,
} from '../types/bci';

export type CatDirection = 'left' | 'right' | 'up' | 'down';

export const CAT_FUR_OPTIONS: Array<{
  id: CatFurId;
  label: string;
  swatch: string;
  palette: Record<string, string>;
}> = [
  {
    id: 'ginger',
    label: 'Ginger Tabby',
    swatch: '#F59E0B',
    palette: {
      K: '#12131A',
      O: '#F59E0B',
      D: '#B45309',
      C: '#FEF3C7',
      P: '#FB7185',
      W: '#FFFFFF',
      E: '#1E293B',
    },
  },
  {
    id: 'tuxedo',
    label: 'Tuxedo',
    swatch: '#1E293B',
    palette: {
      K: '#090A0F',
      O: '#272C3A',
      D: '#151821',
      C: '#F8FAFC',
      P: '#F472B6',
      W: '#FFFFFF',
      E: '#FDE047',
    },
  },
  {
    id: 'siamese',
    label: 'Siamese',
    swatch: '#E7D3B1',
    palette: {
      K: '#171210',
      O: '#E7D3B1',
      D: '#6B4423',
      C: '#FFF8EB',
      P: '#FB7185',
      W: '#FFFFFF',
      E: '#38BDF8',
    },
  },
  {
    id: 'calico',
    label: 'Calico',
    swatch: '#F8FAFC',
    palette: {
      K: '#12131A',
      O: '#F8FAFC',
      D: '#EA580C',
      C: '#FFFBEB',
      P: '#FB7185',
      W: '#FFFFFF',
      E: '#1E293B',
    },
  },
  {
    id: 'sakura',
    label: 'Sakura Peach',
    swatch: '#FDA4AF',
    palette: {
      K: '#23131A',
      O: '#FDA4AF',
      D: '#E11D48',
      C: '#FFF1F2',
      P: '#F43F5E',
      W: '#FFFFFF',
      E: '#1E293B',
    },
  },
  {
    id: 'cyber',
    label: 'Cyber Neon',
    swatch: '#00F0FF',
    palette: {
      K: '#090B14',
      O: '#1E3A8A',
      D: '#38BDF8',
      C: '#CFFAFE',
      P: '#F472B6',
      W: '#FFFFFF',
      E: '#00F0FF',
    },
  },
];

export const CAT_HAT_OPTIONS: Array<{
  id: CatHatId;
  label: string;
  accent: string;
}> = [
  { id: 'none', label: 'No Hat', accent: '#64748B' },
  { id: 'mushroom', label: 'Shroom Cap', accent: '#EF4444' },
  { id: 'wizard', label: 'Wizard Hat', accent: '#6366F1' },
  { id: 'cap', label: 'Arcade Cap', accent: '#F97316' },
  { id: 'crown', label: 'Gold Crown', accent: '#FACC15' },
  { id: 'goggles', label: 'Pilot Goggles', accent: '#38BDF8' },
];

export const CAT_OUTFIT_OPTIONS: Array<{
  id: CatOutfitId;
  label: string;
  accent: string;
}> = [
  { id: 'none', label: 'None', accent: '#64748B' },
  { id: 'scarf', label: 'Cozy Scarf', accent: '#F43F5E' },
  { id: 'cape', label: 'Hero Cape', accent: '#A855F7' },
  { id: 'bell', label: 'Gold Bell', accent: '#FBBF24' },
  { id: 'vest', label: 'Scout Vest', accent: '#84CC16' },
  { id: 'bowtie', label: 'Teal Bowtie', accent: '#14B8A6' },
];

// 16x16 Base Cat Matrices (drawn offset at (4, 4) inside a 24x20 sprite canvas)
const CAT_DOWN_0: string[] = [
  '..KK......KK....',
  '.KPKK....KKPK...',
  '.KOPKKKKKKPOK...',
  '.KOOODDDDOOOK...',
  'KOOOOOOOOOOOOK..',
  'KOOEWOOCOOEWOK..',
  'KOOCOOOPOOOCOK..',
  'KOOCCCCCCCCOOK..',
  '.KOOOOOOOOOOK...',
  '.KOODCCCCDOOK...',
  '.KOOCCCCCCOOOK..',
  '.KOOCOOOOOCODK..',
  '..KOOCCCCOOKDK..',
  '..KCCK..KCCKK...',
  '..KKKK..KKKK....',
  '................',
];

const CAT_DOWN_1: string[] = [
  '..KK......KK....',
  '.KPKK....KKPK...',
  '.KOPKKKKKKPOK...',
  '.KOOODDDDOOOK...',
  'KOOOOOOOOOOOOK..',
  'KOOEWOOCOOEWOK..',
  'KOOCOOOPOOOCOK..',
  'KOOCCCCCCCCOOK..',
  '.KOOOOOOOOOOK...',
  '.KOODCCCCDOOK...',
  '.KOOCCCCCCOOOK..',
  '.KOOCOOOOOCOK...',
  '..KCCKOOOKDDK...',
  '..KKKK..KCCKK...',
  '........KKKK....',
  '................',
];

const CAT_UP_0: string[] = [
  '..KK......KK....',
  '.KOOK....KOOK...',
  '.KODKKKKKKDOK...',
  '.KOOODDDDOOOK...',
  'KOOOOOOOOOOOOK..',
  'KOOODDDDDDOOOK..',
  'KOOOOOOOOOOOOK..',
  '.KOOOOOOOOOOK...',
  '.KOOODDDDOOOK...',
  '.KOOOOOOOOOOK...',
  '.KOOOOOKOOOOK...',
  '..KOOOKOKOOOK...',
  '..KCCK.KKCCK....',
  '..KKKK..KODK....',
  '........KKK.....',
  '................',
];

const CAT_UP_1: string[] = [
  '..KK......KK....',
  '.KOOK....KOOK...',
  '.KODKKKKKKDOK...',
  '.KOOODDDDOOOK...',
  'KOOOOOOOOOOOOK..',
  'KOOODDDDDDOOOK..',
  'KOOOOOOOOOOOOK..',
  '.KOOOOOOOOOOK...',
  '.KOOODDDDOOOK...',
  '.KOOOOOOOOOOK...',
  '.KOOOOOKOOOOK...',
  '..KCCKKOKOOOK...',
  '..KKKK.KKOOK....',
  '.......KCCK.....',
  '.......KKKK.....',
  '................',
];

const CAT_LEFT_0: string[] = [
  '....KK..KK......',
  '...KPKKKOK......',
  '..KOOOOOOOOOK...',
  '.KOOODDOOOOOOK..',
  '.KOWEOOOOOOOOK..',
  'KPOCCOOOOOOOK...',
  '.KCCCOOOOOOOK...',
  '..KKOOOOOOOOKKK.',
  '...KOOCCOOOOOKDK',
  '...KOOCCOOOOOKOK',
  '...KOOOOOOOOOKK.',
  '...KOOK..KOOK...',
  '..KCCK....KCCK..',
  '..KKKK....KKKK..',
  '................',
  '................',
];

const CAT_LEFT_1: string[] = [
  '....KK..KK......',
  '...KPKKKOK......',
  '..KOOOOOOOOOK...',
  '.KOOODDOOOOOOK..',
  '.KOWEOOOOOOOOK..',
  'KPOCCOOOOOOOK...',
  '.KCCCOOOOOOOK...',
  '..KKOOOOOOOOK...',
  '...KOOCCOOOOOKKK',
  '...KOOCCOOOOOKDK',
  '...KOOOOOOOOOKK.',
  '....KCCKKOOK....',
  '....KKKK.KCCK...',
  '.........KKKK...',
  '................',
  '................',
];

function mirrorMatrix(rows: string[]): string[] {
  return rows.map((row) => row.split('').reverse().join(''));
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Offset +2 horizontally compared to old 20x20 so 16x16 body sits at x=4 in 24x20
function drawOutfitLayer(
  ctx: CanvasRenderingContext2D,
  outfit: CatOutfitId,
  dir: CatDirection,
  isBackPass: boolean
): void {
  if (outfit === 'none') return;

  if (outfit === 'cape') {
    if (dir === 'up' && !isBackPass) {
      px(ctx, 7, 11, 8, 6, '#7E22CE');
      px(ctx, 8, 12, 6, 5, '#9333EA');
      px(ctx, 7, 11, 8, 1, '#FACC15');
    } else if (dir === 'down' && isBackPass) {
      px(ctx, 5, 12, 12, 6, '#7E22CE');
      px(ctx, 6, 13, 10, 5, '#9333EA');
    } else if ((dir === 'left' || dir === 'right') && isBackPass) {
      const startX = dir === 'left' ? 11 : 5;
      px(ctx, startX, 11, 7, 6, '#7E22CE');
      px(ctx, startX + 1, 12, 5, 4, '#9333EA');
    } else if (dir === 'down' && !isBackPass) {
      px(ctx, 7, 12, 8, 1, '#FACC15');
    }
    return;
  }

  if (isBackPass) return;

  if (outfit === 'scarf') {
    if (dir === 'down') {
      px(ctx, 6, 11, 10, 2, '#E11D48');
      px(ctx, 7, 11, 8, 1, '#FB7185');
      px(ctx, 12, 13, 3, 3, '#BE123C');
    } else if (dir === 'up') {
      px(ctx, 6, 11, 10, 2, '#E11D48');
      px(ctx, 13, 12, 2, 4, '#BE123C');
    } else if (dir === 'left') {
      px(ctx, 7, 11, 8, 2, '#E11D48');
      px(ctx, 13, 12, 3, 3, '#BE123C');
    } else {
      px(ctx, 9, 11, 8, 2, '#E11D48');
      px(ctx, 8, 12, 3, 3, '#BE123C');
    }
  } else if (outfit === 'bell') {
    if (dir === 'down') {
      px(ctx, 7, 11, 8, 1, '#DC2626');
      px(ctx, 10, 12, 2, 2, '#FACC15');
      px(ctx, 10, 12, 1, 1, '#FEF08A');
    } else if (dir === 'up') {
      px(ctx, 7, 11, 8, 1, '#DC2626');
    } else if (dir === 'left') {
      px(ctx, 7, 11, 7, 1, '#DC2626');
      px(ctx, 7, 12, 2, 2, '#FACC15');
    } else {
      px(ctx, 10, 11, 7, 1, '#DC2626');
      px(ctx, 15, 12, 2, 2, '#FACC15');
    }
  } else if (outfit === 'vest') {
    if (dir === 'down') {
      px(ctx, 6, 12, 2, 4, '#4D7C0F');
      px(ctx, 14, 12, 2, 4, '#4D7C0F');
      px(ctx, 7, 13, 1, 2, '#84CC16');
      px(ctx, 14, 13, 1, 2, '#84CC16');
    } else if (dir === 'up') {
      px(ctx, 7, 12, 8, 4, '#4D7C0F');
      px(ctx, 8, 13, 6, 2, '#65A30D');
    } else {
      px(ctx, 9, 12, 6, 4, '#4D7C0F');
      px(ctx, 10, 13, 4, 2, '#65A30D');
    }
  } else if (outfit === 'bowtie') {
    if (dir === 'down') {
      px(ctx, 8, 11, 2, 2, '#0D9488');
      px(ctx, 12, 11, 2, 2, '#0D9488');
      px(ctx, 10, 11, 2, 2, '#2DD4BF');
    } else if (dir === 'left') {
      px(ctx, 6, 11, 3, 2, '#2DD4BF');
    } else if (dir === 'right') {
      px(ctx, 15, 11, 3, 2, '#2DD4BF');
    }
  }
}

function drawHatLayer(
  ctx: CanvasRenderingContext2D,
  hat: CatHatId,
  dir: CatDirection
): void {
  if (hat === 'none') return;

  const cx = dir === 'left' ? 10 : dir === 'right' ? 13 : 11;

  if (hat === 'mushroom') {
    px(ctx, cx - 5, 3, 10, 2, '#12131A');
    px(ctx, cx - 6, 4, 12, 3, '#DC2626');
    px(ctx, cx - 4, 2, 8, 2, '#EF4444');
    px(ctx, cx - 3, 4, 2, 2, '#FFFFFF');
    px(ctx, cx + 1, 3, 2, 2, '#FFFFFF');
    px(ctx, cx + 3, 5, 2, 1, '#FFFFFF');
    px(ctx, cx - 5, 7, 10, 1, '#FEF3C7');
  } else if (hat === 'wizard') {
    px(ctx, cx - 6, 6, 12, 1, '#312E81');
    px(ctx, cx - 4, 4, 8, 2, '#4338CA');
    px(ctx, cx - 2, 2, 5, 2, '#4F46E5');
    px(ctx, cx, 0, 3, 2, '#6366F1');
    px(ctx, cx - 4, 5, 8, 1, '#FACC15');
  } else if (hat === 'cap') {
    px(ctx, cx - 4, 3, 8, 3, '#EA580C');
    px(ctx, cx - 3, 2, 6, 1, '#FB923C');
    if (dir === 'left') {
      px(ctx, cx - 7, 5, 5, 1, '#12131A');
      px(ctx, cx - 6, 5, 4, 1, '#F97316');
    } else if (dir === 'right') {
      px(ctx, cx + 2, 5, 5, 1, '#12131A');
      px(ctx, cx + 2, 5, 4, 1, '#F97316');
    } else if (dir === 'down') {
      px(ctx, cx - 3, 5, 6, 1, '#FEF3C7');
    }
  } else if (hat === 'crown') {
    px(ctx, cx - 4, 4, 8, 2, '#EAB308');
    px(ctx, cx - 4, 2, 2, 2, '#FACC15');
    px(ctx, cx - 1, 1, 2, 3, '#FEF08A');
    px(ctx, cx + 2, 2, 2, 2, '#FACC15');
    px(ctx, cx - 1, 4, 2, 1, '#EF4444');
  } else if (hat === 'goggles') {
    px(ctx, cx - 5, 5, 10, 2, '#78350F');
    px(ctx, cx - 4, 4, 3, 3, '#38BDF8');
    px(ctx, cx + 1, 4, 3, 3, '#38BDF8');
    px(ctx, cx - 3, 5, 1, 1, '#FFFFFF');
    px(ctx, cx + 2, 5, 1, 1, '#FFFFFF');
  }
}

function drawFlyingWings(
  ctx: CanvasRenderingContext2D,
  dir: CatDirection,
  flapFrame: 0 | 1,
  fur: CatFurId
): void {
  const outline = '#0F172A';
  const main = fur === 'cyber' ? '#38BDF8' : '#FFFFFF';
  const shade = fur === 'cyber' ? '#0284C7' : '#BAE6FD';

  if (dir === 'down' || dir === 'up') {
    // Symmetrical left & right wings
    if (flapFrame === 0) {
      // Wings UP
      px(ctx, 0, 7, 5, 5, outline);
      px(ctx, 1, 8, 4, 3, main);
      px(ctx, 1, 10, 3, 1, shade);
      px(ctx, 19, 7, 5, 5, outline);
      px(ctx, 19, 8, 4, 3, main);
      px(ctx, 20, 10, 3, 1, shade);
    } else {
      // Wings DOWN
      px(ctx, 0, 11, 5, 5, outline);
      px(ctx, 1, 12, 4, 3, main);
      px(ctx, 2, 14, 3, 1, shade);
      px(ctx, 19, 11, 5, 5, outline);
      px(ctx, 19, 12, 4, 3, main);
      px(ctx, 19, 14, 3, 1, shade);
    }
  } else if (dir === 'left') {
    // Wing trailing to the right side of the back
    if (flapFrame === 0) {
      px(ctx, 14, 6, 8, 6, outline);
      px(ctx, 15, 7, 6, 4, main);
      px(ctx, 16, 10, 5, 1, shade);
    } else {
      px(ctx, 14, 10, 8, 6, outline);
      px(ctx, 15, 11, 6, 4, main);
      px(ctx, 16, 14, 5, 1, shade);
    }
  } else {
    // Facing right: wing trailing to the left side
    if (flapFrame === 0) {
      px(ctx, 2, 6, 8, 6, outline);
      px(ctx, 3, 7, 6, 4, main);
      px(ctx, 3, 10, 5, 1, shade);
    } else {
      px(ctx, 2, 10, 8, 6, outline);
      px(ctx, 3, 11, 6, 4, main);
      px(ctx, 3, 14, 5, 1, shade);
    }
  }
}

function createCustomizedCatFrame(
  matrix: string[],
  custom: CatCustomization,
  dir: CatDirection,
  flying: boolean,
  flapFrame: 0 | 1
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 20;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const furOpt =
    CAT_FUR_OPTIONS.find((f) => f.id === custom.fur) ?? CAT_FUR_OPTIONS[0];
  const palette = furOpt.palette;

  // Wings behind body when facing down/left/right
  if (flying && dir !== 'up') {
    drawFlyingWings(ctx, dir, flapFrame, custom.fur);
  }

  // Back-pass accessory (cape behind body)
  drawOutfitLayer(ctx, custom.outfit, dir, true);

  // Base 16x16 cat offset at (4, 4)
  for (let y = 0; y < matrix.length; y++) {
    const row = matrix[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x + 4, y + 4, 1, 1);
      }
    }
  }

  if (custom.fur === 'calico') {
    if (dir === 'down' || dir === 'up') {
      px(ctx, 7, 8, 3, 2, '#EA580C');
      px(ctx, 13, 12, 2, 2, '#1E293B');
    } else if (dir === 'left') {
      px(ctx, 11, 8, 3, 2, '#EA580C');
      px(ctx, 12, 12, 2, 2, '#1E293B');
    } else {
      px(ctx, 10, 8, 3, 2, '#EA580C');
      px(ctx, 10, 12, 2, 2, '#1E293B');
    }
  }

  // Front-pass outfit & hat
  drawOutfitLayer(ctx, custom.outfit, dir, false);
  drawHatLayer(ctx, custom.hat, dir);

  // Wings drawn over back when facing up
  if (flying && dir === 'up') {
    drawFlyingWings(ctx, dir, flapFrame, custom.fur);
  }

  return canvas;
}

export interface CatSpriteSet {
  walk: Record<CatDirection, [HTMLCanvasElement, HTMLCanvasElement]>;
  fly: Record<CatDirection, [HTMLCanvasElement, HTMLCanvasElement]>;
}

export function buildCustomCatSprites(custom: CatCustomization): CatSpriteSet {
  return {
    walk: {
      down: [
        createCustomizedCatFrame(CAT_DOWN_0, custom, 'down', false, 0),
        createCustomizedCatFrame(CAT_DOWN_1, custom, 'down', false, 1),
      ],
      up: [
        createCustomizedCatFrame(CAT_UP_0, custom, 'up', false, 0),
        createCustomizedCatFrame(CAT_UP_1, custom, 'up', false, 1),
      ],
      left: [
        createCustomizedCatFrame(CAT_LEFT_0, custom, 'left', false, 0),
        createCustomizedCatFrame(CAT_LEFT_1, custom, 'left', false, 1),
      ],
      right: [
        createCustomizedCatFrame(mirrorMatrix(CAT_LEFT_0), custom, 'right', false, 0),
        createCustomizedCatFrame(mirrorMatrix(CAT_LEFT_1), custom, 'right', false, 1),
      ],
    },
    fly: {
      down: [
        createCustomizedCatFrame(CAT_DOWN_0, custom, 'down', true, 0),
        createCustomizedCatFrame(CAT_DOWN_1, custom, 'down', true, 1),
      ],
      up: [
        createCustomizedCatFrame(CAT_UP_0, custom, 'up', true, 0),
        createCustomizedCatFrame(CAT_UP_1, custom, 'up', true, 1),
      ],
      left: [
        createCustomizedCatFrame(CAT_LEFT_0, custom, 'left', true, 0),
        createCustomizedCatFrame(CAT_LEFT_1, custom, 'left', true, 1),
      ],
      right: [
        createCustomizedCatFrame(mirrorMatrix(CAT_LEFT_0), custom, 'right', true, 0),
        createCustomizedCatFrame(mirrorMatrix(CAT_LEFT_1), custom, 'right', true, 1),
      ],
    },
  };
}

const COLLECTIBLE_PALETTE: Record<string, string> = {
  '.': '',
  K: '#12131A',
  B: '#38BDF8',
  L: '#BAE6FD',
  D: '#0284C7',
  W: '#FFFFFF',
  Y: '#F43F5E',
  R: '#FB7185',
  S: '#9F1239',
};

const FISH_0: string[] = [
  '................',
  '......KKKKK.....',
  '....KKLLLLLKK...',
  '...KLLBBBBBBBK..',
  '.KKLBBWKBDDDDKK.',
  'KDKLBBBBBBBBBBK.',
  'KDDKBBBBLLBBBBK.',
  'KDKLBBBBBBBBBBK.',
  '.KKLBBBBDDDDKK..',
  '...KLLBBBBBBK...',
  '....KKDDDDDKK...',
  '......KKKKK.....',
  '................',
  '................',
  '................',
  '................',
];

const FISH_1: string[] = [
  '................',
  '......KKKKK.....',
  '....KKLLLLLKK...',
  '...KLLBBBBBBBK..',
  'KK.LBBWKBDDDDKK.',
  'KDKLBBBBBBBBBBK.',
  'KDDKBBBBLLBBBBK.',
  'KDKLBBBBBBBBBBK.',
  'KK.LBBBBDDDDKK..',
  '...KLLBBBBBBK...',
  '....KKDDDDDKK...',
  '......KKKKK.....',
  '................',
  '................',
  '................',
  '................',
];

const YARN_0: string[] = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRYYYYYYRRK..',
  '.KRYRSSSSSSRYYK.',
  '.KRYRYYRRRRRYYK.',
  'KRYRYYRSSSSSRYYK',
  'KRYYYRYRYYYYRYYK',
  'KRSSSRYRYYYYRSYK',
  'KRYRRYRSSSSSRSYK',
  '.KRYRYYRRRRRSYK.',
  '.KRYSSSSSSSRYYK.',
  '..KRRYYYYYYRRK..',
  '...KKSSSSSSKK...',
  '.....KKKKKKR....',
  '..........KRK...',
  '...........KK...',
];

const YARN_1: string[] = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRYYYYYYRRK..',
  '.KRYRSSSSSSRYYK.',
  '.KRYRYYRRRRRYYK.',
  'KRYRYYRSSSSSRYYK',
  'KRYYYRYRYYYYRYYK',
  'KRSSSRYRYYYYRSYK',
  'KRYRRYRSSSSSRSYK',
  '.KRYRYYRRRRRSYK.',
  '.KRYSSSSSSSRYYK.',
  '..KRRYYYYYYRRK..',
  '...KKSSSSSSKK...',
  '.....KKKKKKR....',
  '...........KRK..',
  '............KK..',
];

function createMatrixCanvas(
  matrix: string[],
  palette: Record<string, string>
): HTMLCanvasElement {
  const height = matrix.length;
  const width = matrix[0]?.length ?? 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  for (let y = 0; y < height; y++) {
    const row = matrix[y];
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas;
}

export interface SpriteAtlas {
  fish: [HTMLCanvasElement, HTMLCanvasElement];
  yarn: [HTMLCanvasElement, HTMLCanvasElement];
}

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;

  cachedAtlas = {
    fish: [
      createMatrixCanvas(FISH_0, COLLECTIBLE_PALETTE),
      createMatrixCanvas(FISH_1, COLLECTIBLE_PALETTE),
    ],
    yarn: [
      createMatrixCanvas(YARN_0, COLLECTIBLE_PALETTE),
      createMatrixCanvas(YARN_1, COLLECTIBLE_PALETTE),
    ],
  };

  return cachedAtlas;
}

function hash2d(x: number, y: number, seed: number): number {
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export interface BiomeTileSet {
  baseTiles: HTMLCanvasElement[];
  propTiles: HTMLCanvasElement[];
}

const tileCache = new Map<SubjectId, BiomeTileSet>();

export function getBiomeTileSet(biome: BiomeConfig): BiomeTileSet {
  const existing = tileCache.get(biome.id);
  if (existing) return existing;

  const baseTiles: HTMLCanvasElement[] = [];
  const propTiles: HTMLCanvasElement[] = [];

  for (let variant = 0; variant < 3; variant++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = variant === 1 ? biome.tileB : biome.tileA;
    ctx.fillRect(0, 0, 16, 16);

    for (let i = 0; i < 4; i++) {
      const rx = Math.floor(hash2d(i, variant, 3) * 14) + 1;
      const ry = Math.floor(hash2d(variant, i, 7) * 14) + 1;
      ctx.fillStyle = i % 2 === 0 ? biome.tileShadow : biome.accent;
      ctx.fillRect(rx, ry, 2, 1);
    }
    baseTiles.push(c);
  }

  for (let p = 0; p < 2; p++) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(baseTiles[0], 0, 0);
    propTiles.push(c);
  }

  const result = { baseTiles, propTiles };
  tileCache.set(biome.id, result);
  return result;
}
