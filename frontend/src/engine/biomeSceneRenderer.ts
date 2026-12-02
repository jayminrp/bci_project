import type { SubjectId } from '../types/bci';

export interface ParallaxBiomeLayers {
  farCanvas: HTMLCanvasElement;
  midCanvas: HTMLCanvasElement;
  virtualW: number;
  virtualH: number;
  groundRatio: number;
}

const PIXEL_SCALE = 3;
const GROUND_RATIO = 0.66;

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  lightColor = '#FFFFFF',
  shadeColor = '#CFE8F7'
): void {
  const s = scale;
  rect(ctx, x + 4 * s, y, 10 * s, 2 * s, lightColor);
  rect(ctx, x + 2 * s, y + 2 * s, 16 * s, 3 * s, lightColor);
  rect(ctx, x, y + 4 * s, 22 * s, 3 * s, lightColor);
  rect(ctx, x + 1 * s, y + 6 * s, 20 * s, 2 * s, shadeColor);
}

function drawRoundedTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  trunkH: number,
  trunkColor: string,
  barkShadow: string,
  leafDark: string,
  leafMid: string,
  leafLight: string
): void {
  // Trunk + roots
  rect(ctx, cx - 3, groundY - trunkH, 6, trunkH, trunkColor);
  rect(ctx, cx + 1, groundY - trunkH, 2, trunkH, barkShadow);
  rect(ctx, cx - 5, groundY - 3, 10, 3, trunkColor);

  // Lush layered canopy
  const topY = groundY - trunkH;
  rect(ctx, cx - 15, topY - 12, 30, 14, leafDark);
  rect(ctx, cx - 12, topY - 18, 24, 12, leafMid);
  rect(ctx, cx - 16, topY - 10, 12, 8, leafMid);
  rect(ctx, cx + 4, topY - 10, 12, 8, leafMid);
  rect(ctx, cx - 9, topY - 17, 16, 6, leafLight);
  rect(ctx, cx - 13, topY - 10, 8, 4, leafLight);
  rect(ctx, cx + 5, topY - 10, 7, 4, leafLight);
}

function drawPixelMushroom(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number
): void {
  rect(ctx, x - 2, groundY - 4, 4, 4, '#FDE68A');
  rect(ctx, x - 4, groundY - 7, 8, 3, '#DC2626');
  rect(ctx, x - 3, groundY - 9, 6, 2, '#EF4444');
  rect(ctx, x - 2, groundY - 8, 1, 1, '#FFFFFF');
  rect(ctx, x + 1, groundY - 7, 2, 1, '#FFFFFF');
}

function drawGrassStoneGround(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  groundTop: number,
  grassLight: string,
  grassDark: string,
  brickA: string,
  brickB: string,
  mortar: string
): void {
  // Stone brick / earth base
  rect(ctx, 0, groundTop, vw, vh - groundTop, mortar);
  for (let by = groundTop + 3; by < vh; by += 6) {
    const rowIdx = Math.floor((by - groundTop) / 6);
    const offset = rowIdx % 2 === 0 ? 0 : 6;
    for (let bx = -offset; bx < vw; bx += 12) {
      rect(ctx, bx + 1, by, 10, 5, (bx + rowIdx) % 24 === 0 ? brickA : brickB);
    }
  }

  // Overhanging lush pixel grass fringe
  rect(ctx, 0, groundTop - 2, vw, 4, grassLight);
  rect(ctx, 0, groundTop + 2, vw, 2, grassDark);
  for (let gx = 0; gx < vw; gx += 4) {
    const drop = ((gx * 7) % 5) + 1;
    rect(ctx, gx, groundTop + 2, 2, drop, grassLight);
    if (gx % 8 === 0) {
      rect(ctx, gx + 1, groundTop - 3, 2, 1, grassLight);
    }
  }
}

export function buildLayeredBiomeBackground(
  subject: SubjectId,
  screenW: number,
  screenH: number
): ParallaxBiomeLayers {
  const virtualW = Math.max(160, Math.ceil(screenW / PIXEL_SCALE) + 24);
  const virtualH = Math.max(120, Math.ceil(screenH / PIXEL_SCALE) + 16);

  const farCanvas = document.createElement('canvas');
  farCanvas.width = virtualW;
  farCanvas.height = virtualH;
  const fctx = farCanvas.getContext('2d')!;
  fctx.imageSmoothingEnabled = false;

  const midCanvas = document.createElement('canvas');
  midCanvas.width = virtualW;
  midCanvas.height = virtualH;
  const mctx = midCanvas.getContext('2d')!;
  mctx.imageSmoothingEnabled = false;

  const groundY = Math.floor(virtualH * GROUND_RATIO);

  switch (subject) {
    case 'A01': {
      // Sunny Village Meadow (Inspired by image_d74a859f.png)
      const skyBands = ['#2596E8', '#38AEF5', '#5FC5FA', '#9BE0FD'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Fluffy clouds
      drawPixelCloud(fctx, Math.floor(virtualW * 0.28), 14, 2);
      drawPixelCloud(fctx, Math.floor(virtualW * 0.66), 18, 2);
      drawPixelCloud(fctx, Math.floor(virtualW * 0.45), 34, 1);

      // Distant hazy blue mountains
      for (let mx = -10; mx < virtualW + 20; mx += 44) {
        const peakH = 26 + ((mx * 3) % 18);
        for (let row = 0; row < peakH; row++) {
          const w = Math.floor((row / peakH) * 52);
          rect(
            fctx,
            mx + 26 - w / 2,
            groundY - peakH + row - 18,
            w,
            1,
            row < 7 ? '#E0F2FE' : '#648DC4'
          );
        }
      }

      // Distant tree line silhouette
      for (let tx = 0; tx < virtualW; tx += 18) {
        const h = 20 + ((tx * 5) % 12);
        rect(fctx, tx, groundY - h - 8, 18, h + 10, '#2A9D49');
        rect(fctx, tx + 2, groundY - h - 10, 12, 6, '#38B857');
      }

      // MIDGROUND: Cozy Mushroom-Chimney Cottage (left)
      const hx = Math.max(18, Math.floor(virtualW * 0.06));
      const hy = groundY;
      // Brick chimney with mushroom cap
      rect(mctx, hx + 42, hy - 72, 12, 42, '#EAB308');
      rect(mctx, hx + 44, hy - 70, 8, 38, '#FDE047');
      // Red mushroom roof on chimney
      rect(mctx, hx + 39, hy - 78, 18, 6, '#DC2626');
      rect(mctx, hx + 41, hy - 82, 14, 4, '#EF4444');
      rect(mctx, hx + 44, hy - 85, 8, 3, '#EF4444');
      rect(mctx, hx + 42, hy - 80, 3, 2, '#FFFFFF');
      rect(mctx, hx + 50, hy - 79, 3, 2, '#FFFFFF');
      rect(mctx, hx + 47, hy - 83, 2, 2, '#FFFFFF');

      // Cottage wooden wall
      rect(mctx, hx, hy - 34, 48, 34, '#6B4226');
      for (let px = hx + 2; px < hx + 46; px += 4) {
        rect(mctx, px, hy - 32, 2, 30, '#855331');
      }
      // Door & windows
      rect(mctx, hx + 19, hy - 22, 10, 22, '#3F2413');
      rect(mctx, hx + 21, hy - 20, 6, 18, '#54321D');
      rect(mctx, hx + 6, hy - 22, 8, 9, '#1E293B');
      rect(mctx, hx + 7, hy - 21, 6, 7, '#38BDF8');
      rect(mctx, hx + 34, hy - 22, 8, 9, '#1E293B');
      rect(mctx, hx + 35, hy - 21, 6, 7, '#38BDF8');

      // Red tiled cottage roof
      for (let r = 0; r < 22; r++) {
        const shrink = Math.floor(r * 0.7);
        rect(
          mctx,
          hx - 4 + shrink,
          hy - 34 - r,
          56 - shrink * 2,
          1,
          r % 3 === 0 ? '#991B1B' : '#DC2626'
        );
      }

      // Lush rounded mid-ground trees
      drawRoundedTree(
        mctx,
        Math.floor(virtualW * 0.34),
        groundY,
        28,
        '#7C3F18',
        '#4E250B',
        '#15803D',
        '#22C55E',
        '#86EFAC'
      );
      drawRoundedTree(
        mctx,
        Math.floor(virtualW * 0.44),
        groundY,
        22,
        '#7C3F18',
        '#4E250B',
        '#15803D',
        '#22C55E',
        '#86EFAC'
      );
      drawRoundedTree(
        mctx,
        Math.floor(virtualW * 0.88),
        groundY,
        36,
        '#7C3F18',
        '#4E250B',
        '#15803D',
        '#22C55E',
        '#86EFAC'
      );

      // Wooden pasture fence
      const fx = Math.floor(virtualW * 0.62);
      rect(mctx, fx, groundY - 14, 3, 14, '#B45309');
      rect(mctx, fx + 24, groundY - 14, 3, 14, '#B45309');
      rect(mctx, fx - 3, groundY - 11, 33, 3, '#D97706');
      rect(mctx, fx - 3, groundY - 6, 33, 3, '#D97706');

      // Pixel mushrooms
      drawPixelMushroom(mctx, hx + 8, groundY);
      drawPixelMushroom(mctx, Math.floor(virtualW * 0.78), groundY);

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#65D643',
        '#2A8C2D',
        '#9A7B56',
        '#7A5E3E',
        '#2C221A'
      );
      break;
    }

    case 'A02': {
      // Retro Convenience Street / Cyber Neon Town (Inspired by image_8f8817a0.png)
      const skyBands = ['#1B1336', '#2A1D4D', '#3B2866', '#4E377D'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Distant city towers & leafy tree canopy behind shop
      for (let bx = 0; bx < virtualW; bx += 22) {
        const bh = 38 + ((bx * 7) % 34);
        rect(fctx, bx, groundY - bh - 12, 18, bh + 12, '#1A1330');
        for (let wy = groundY - bh - 6; wy < groundY - 16; wy += 6) {
          if ((bx + wy) % 3 === 0) {
            rect(fctx, bx + 4, wy, 3, 3, '#00F0FF');
            rect(fctx, bx + 11, wy, 3, 3, '#FF2A85');
          }
        }
      }

      // Lush tree canopy behind the convenience store
      for (let cx = Math.floor(virtualW * 0.25); cx < virtualW - 10; cx += 16) {
        rect(fctx, cx - 10, groundY - 62, 22, 22, '#0F4C3A');
        rect(fctx, cx - 7, groundY - 65, 16, 14, '#15805B');
        rect(fctx, cx - 4, groundY - 63, 8, 6, '#34D399');
      }

      // Convenience Storefront (right-center)
      const sx = Math.floor(virtualW * 0.3);
      const sw = Math.floor(virtualW * 0.56);
      const sh = 46;
      // Building body
      rect(mctx, sx, groundY - sh, sw, sh, '#3E3A4D');
      // Striped retro awning (orange, cyan, magenta)
      rect(mctx, sx - 2, groundY - sh - 6, sw + 4, 12, '#E2E8F0');
      rect(mctx, sx - 2, groundY - sh - 4, sw + 4, 3, '#FF6B00');
      rect(mctx, sx - 2, groundY - sh - 1, sw + 4, 3, '#00F0FF');
      rect(mctx, sx - 2, groundY - sh + 2, sw + 4, 3, '#FF2A85');

      // Glowing storefront windows
      rect(mctx, sx + 6, groundY - 30, sw - 12, 28, '#93C5FD');
      rect(mctx, sx + 8, groundY - 28, sw - 16, 24, '#DBEAFE');
      // Window frames & interior shelves
      for (let fx = sx + 18; fx < sx + sw - 14; fx += 18) {
        rect(mctx, fx, groundY - 30, 2, 28, '#475569');
        rect(mctx, fx - 12, groundY - 22, 8, 12, '#10B981');
        rect(mctx, fx - 10, groundY - 20, 4, 6, '#F43F5E');
      }

      // Potted shrub & trash bin outside
      rect(mctx, sx + 22, groundY - 12, 8, 12, '#0F172A');
      rect(mctx, sx + 24, groundY - 10, 4, 2, '#F43F5E');
      rect(mctx, sx + sw - 22, groundY - 14, 10, 10, '#16A34A');
      rect(mctx, sx + sw - 20, groundY - 4, 6, 4, '#334155');

      // Streetlamp & powerlines on left
      const lx = Math.max(18, Math.floor(virtualW * 0.1));
      rect(mctx, lx, groundY - 64, 3, 64, '#64748B');
      rect(mctx, lx - 2, groundY - 64, 8, 4, '#F59E0B');
      rect(mctx, lx - 4, groundY - 60, 12, 3, 'rgba(253, 224, 71, 0.35)');
      // Powerlines
      rect(mctx, 0, groundY - 68, virtualW, 1, '#090A10');
      rect(mctx, 0, groundY - 62, virtualW, 1, '#090A10');

      // Street signposts
      rect(mctx, lx + 18, groundY - 36, 2, 36, '#94A3B8');
      rect(mctx, lx + 8, groundY - 34, 16, 5, '#0D9488');
      rect(mctx, lx + 16, groundY - 27, 16, 5, '#0F766E');

      // Curb & Crosswalk street floor
      rect(mctx, 0, groundY - 2, virtualW, 3, '#FACC15');
      rect(mctx, 0, groundY + 1, virtualW, virtualH - groundY, '#1E293B');
      // Crosswalk zebra stripes
      for (let zx = 8; zx < virtualW * 0.42; zx += 10) {
        rect(mctx, zx, groundY + 6, 12, 4, '#E2E8F0');
        rect(mctx, zx - 3, groundY + 12, 14, 4, '#CBD5E1');
      }
      // Subtle cyber neon horizon line
      rect(mctx, 0, groundY, virtualW, 1, '#00F0FF');
      break;
    }

    case 'A07': {
      // Twilight Mystic Forest (Inspired by image_102b36d3.png)
      const skyBands = ['#0B2B36', '#14454E', '#21636A', '#3D8C8B'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Far misty vertical tree trunks
      for (let tx = 4; tx < virtualW; tx += 14) {
        const w = 3 + ((tx * 3) % 5);
        rect(fctx, tx, 0, w, groundY, '#1D4D54');
      }
      // Closer misty dark-teal trunks
      for (let tx = 10; tx < virtualW; tx += 22) {
        const w = 5 + ((tx * 7) % 6);
        rect(fctx, tx, 0, w, groundY, '#0F3038');
      }

      // Dense dark-green mossy bushes along horizon
      for (let bx = 0; bx < virtualW; bx += 14) {
        const bh = 10 + ((bx * 5) % 9);
        rect(mctx, bx - 4, groundY - bh, 18, bh, '#174A28');
        rect(mctx, bx - 2, groundY - bh - 2, 12, 5, '#256B33');
      }

      // Foreground gnarled ancient trees with hanging vines
      const treePositions = [
        Math.floor(virtualW * 0.08),
        Math.floor(virtualW * 0.36),
        Math.floor(virtualW * 0.86),
      ];
      treePositions.forEach((tx, idx) => {
        const trunkW = idx === 1 ? 8 : 13;
        // Root flare
        rect(mctx, tx - 6, groundY - 10, trunkW + 12, 10, '#452712');
        rect(mctx, tx - 3, groundY - 16, trunkW + 6, 8, '#5C3419');
        // Bark trunk
        rect(mctx, tx, 0, trunkW, groundY, '#4A2A14');
        rect(mctx, tx + 2, 0, Math.max(2, trunkW - 6), groundY, '#6E4222');
        rect(mctx, tx + trunkW - 3, 0, 3, groundY, '#261409');
        // Branches
        rect(mctx, tx - 14, 18 + idx * 6, 16, 4, '#4A2A14');
        rect(mctx, tx + trunkW, 12 + idx * 8, 18, 4, '#4A2A14');
      });

      // Canopy & hanging moss vines across top
      rect(mctx, 0, 0, virtualW, 6, '#081214');
      for (let vx = 4; vx < virtualW; vx += 7) {
        const vLen = 10 + ((vx * 11) % 24);
        rect(mctx, vx, 4, 2, vLen, '#0B1D1D');
      }

      // Bright flowers on forest floor
      rect(mctx, Math.floor(virtualW * 0.34), groundY - 5, 3, 3, '#FACC15');
      rect(mctx, Math.floor(virtualW * 0.46), groundY - 5, 3, 3, '#EF4444');

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#84CC16',
        '#3F6212',
        '#422A1B',
        '#2E1C11',
        '#0A0E12'
      );
      break;
    }

    case 'A03': {
      // Sandy Desert Oasis
      const skyBands = ['#F97316', '#FB923C', '#FBBF24', '#FDE68A'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Desert sun
      rect(fctx, Math.floor(virtualW * 0.72), 16, 18, 18, '#FEF08A');
      rect(fctx, Math.floor(virtualW * 0.72) + 2, 14, 14, 22, '#FEF08A');

      // Distant Pyramids
      const pyX = Math.floor(virtualW * 0.18);
      for (let r = 0; r < 34; r++) {
        rect(fctx, pyX + 34 - r, groundY - 34 + r, r, 1, '#D97706');
        rect(fctx, pyX + 34, groundY - 34 + r, r, 1, '#92400E');
      }
      const py2X = Math.floor(virtualW * 0.42);
      for (let r = 0; r < 24; r++) {
        rect(fctx, py2X + 24 - r, groundY - 24 + r, r, 1, '#B45309');
        rect(fctx, py2X + 24, groundY - 24 + r, r, 1, '#78350F');
      }

      // Midground Oasis water pool & Palm tree
      const ox = Math.floor(virtualW * 0.65);
      rect(mctx, ox - 24, groundY - 3, 52, 6, '#0284C7');
      rect(mctx, ox - 20, groundY - 2, 44, 3, '#38BDF8');

      // Palm tree
      rect(mctx, ox + 22, groundY - 38, 4, 38, '#78350F');
      rect(mctx, ox + 10, groundY - 40, 28, 4, '#16A34A');
      rect(mctx, ox + 14, groundY - 43, 20, 4, '#22C55E');

      // Pixel Saguaro Cacti
      [Math.floor(virtualW * 0.14), Math.floor(virtualW * 0.88)].forEach((cx) => {
        rect(mctx, cx, groundY - 24, 4, 24, '#15803D');
        rect(mctx, cx - 5, groundY - 16, 5, 3, '#15803D');
        rect(mctx, cx - 5, groundY - 22, 3, 6, '#16A34A');
        rect(mctx, cx + 4, groundY - 14, 5, 3, '#15803D');
        rect(mctx, cx + 6, groundY - 20, 3, 6, '#16A34A');
      });

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#F59E0B',
        '#D97706',
        '#B45309',
        '#92400E',
        '#451A03'
      );
      break;
    }

    case 'A04': {
      // Frozen Tundra
      const skyBands = ['#0F172A', '#1E3A5F', '#2B5B84', '#5CA4D6'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Aurora ribbon
      for (let ax = 0; ax < virtualW; ax += 6) {
        const ay = 16 + Math.round(Math.sin(ax * 0.08) * 5);
        rect(fctx, ax, ay, 6, 4, 'rgba(56, 189, 248, 0.35)');
        rect(fctx, ax, ay + 2, 6, 3, 'rgba(52, 211, 153, 0.3)');
      }

      // Snow-capped peaks
      for (let mx = -8; mx < virtualW + 20; mx += 40) {
        const peakH = 34 + ((mx * 5) % 16);
        for (let row = 0; row < peakH; row++) {
          const w = Math.floor((row / peakH) * 48);
          rect(
            fctx,
            mx + 24 - w / 2,
            groundY - peakH + row,
            w,
            1,
            row < 11 ? '#F8FAFC' : '#64748B'
          );
        }
      }

      // Frosted pine trees & crystal ice spires
      [0.12, 0.24, 0.74, 0.88].forEach((p) => {
        const tx = Math.floor(virtualW * p);
        rect(mctx, tx - 2, groundY - 8, 4, 8, '#475569');
        for (let tier = 0; tier < 3; tier++) {
          const w = 16 - tier * 4;
          rect(mctx, tx - w / 2, groundY - 14 - tier * 7, w, 6, '#0F766E');
          rect(mctx, tx - w / 2 + 1, groundY - 14 - tier * 7, w - 2, 2, '#E0F2FE');
        }
      });

      // Ice crystal spire
      const ix = Math.floor(virtualW * 0.5);
      rect(mctx, ix - 6, groundY - 18, 12, 18, '#38BDF8');
      rect(mctx, ix - 3, groundY - 26, 6, 8, '#7DD3FC');
      rect(mctx, ix - 1, groundY - 28, 2, 20, '#FFFFFF');

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#E0F2FE',
        '#7DD3FC',
        '#38BDF8',
        '#0284C7',
        '#0C4A6E'
      );
      break;
    }

    case 'A05': {
      // Volcanic Magma Cavern
      const skyBands = ['#140B10', '#241118', '#38151D', '#5C1D1B'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Hanging cavern stalactites
      for (let sx = 0; sx < virtualW; sx += 12) {
        const sh = 10 + ((sx * 7) % 18);
        rect(fctx, sx, 0, 8, sh - 4, '#110A0E');
        rect(fctx, sx + 2, sh - 4, 4, 4, '#110A0E');
      }

      // Distant basalt ridge + lava fall
      for (let bx = 0; bx < virtualW; bx += 26) {
        const bh = 28 + ((bx * 3) % 20);
        rect(fctx, bx, groundY - bh, 24, bh, '#29171E');
      }
      const lx = Math.floor(virtualW * 0.72);
      rect(mctx, lx, groundY - 52, 8, 52, '#EA580C');
      rect(mctx, lx + 2, groundY - 52, 4, 52, '#FACC15');

      // Midground obsidian pillars with glowing magma cracks
      [0.14, 0.42, 0.88].forEach((p) => {
        const px = Math.floor(virtualW * p);
        rect(mctx, px - 8, groundY - 36, 16, 36, '#1C141A');
        rect(mctx, px - 2, groundY - 28, 3, 18, '#FF4500');
        rect(mctx, px - 1, groundY - 24, 1, 10, '#FDE047');
      });

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#FF6B00',
        '#B91C1C',
        '#291E26',
        '#1F161D',
        '#0E090C'
      );
      break;
    }

    case 'A06': {
      // Deep Ocean Reef
      const skyBands = ['#0284C7', '#0369A1', '#074B78', '#082F49'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Sunlit underwater caustic shafts
      for (let r = 0; r < 5; r++) {
        const rx = Math.floor((virtualW / 5) * r) + 12;
        for (let y = 0; y < groundY; y += 4) {
          rect(
            fctx,
            rx + Math.floor(y * 0.15),
            y,
            10,
            4,
            'rgba(186, 230, 253, 0.08)'
          );
        }
      }

      // Distant sunken reef silhouettes
      for (let kx = 6; kx < virtualW; kx += 20) {
        const kh = 24 + ((kx * 5) % 24);
        rect(fctx, kx, groundY - kh, 5, kh, '#0A3B5C');
        rect(fctx, kx + 4, groundY - kh + 6, 4, kh - 6, '#0A3B5C');
      }

      // Midground swaying kelp & vibrant corals
      [0.1, 0.32, 0.62, 0.85].forEach((p, i) => {
        const cx = Math.floor(virtualW * p);
        // Kelp stalk
        for (let y = 0; y < 38; y += 4) {
          const sway = Math.round(Math.sin(y * 0.25 + i) * 2);
          rect(mctx, cx + sway, groundY - y - 4, 3, 4, '#10B981');
        }
        // Coral cluster
        const coralCol = i % 2 === 0 ? '#FB7185' : '#F472B6';
        rect(mctx, cx + 10, groundY - 12, 8, 12, coralCol);
        rect(mctx, cx + 8, groundY - 15, 4, 6, coralCol);
        rect(mctx, cx + 16, groundY - 14, 4, 6, coralCol);
      });

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#38BDF8',
        '#0284C7',
        '#D97706',
        '#B45309',
        '#082F49'
      );
      break;
    }

    case 'A08': {
      // Starry Outer Space
      const skyBands = ['#04050D', '#090C1E', '#111633', '#191F47'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Nebula haze & pixel stars
      for (let i = 0; i < 45; i++) {
        const sx = (i * 53 + 17) % virtualW;
        const sy = (i * 29 + 9) % (groundY - 10);
        rect(fctx, sx, sy, 1, 1, i % 4 === 0 ? '#A78BFA' : '#E2E8F0');
      }

      // Ringed Pixel Planet
      const px = Math.floor(virtualW * 0.72);
      const py = 28;
      rect(fctx, px - 10, py - 10, 20, 20, '#6366F1');
      rect(fctx, px - 8, py - 8, 14, 14, '#818CF8');
      rect(fctx, px - 18, py - 1, 36, 3, '#38BDF8');

      // Distant moon crater hills
      for (let hx = 0; hx < virtualW; hx += 34) {
        const hh = 16 + ((hx * 3) % 14);
        rect(mctx, hx, groundY - hh, 30, hh, '#1E293B');
        rect(mctx, hx + 4, groundY - hh - 2, 22, 2, '#334155');
      }

      // Glowing alien crystal beacons
      [0.2, 0.55, 0.85].forEach((p) => {
        const cx = Math.floor(virtualW * p);
        rect(mctx, cx - 2, groundY - 16, 4, 16, '#A855F7');
        rect(mctx, cx - 1, groundY - 20, 2, 4, '#E879F9');
      });

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#818CF8',
        '#4338CA',
        '#334155',
        '#1E293B',
        '#090C18'
      );
      break;
    }

    case 'A09': {
      // Retro Dungeon Castle
      const skyBands = ['#11131A', '#181B26', '#202433', '#282D3F'];
      const bandH = Math.ceil(groundY / skyBands.length);
      skyBands.forEach((col, i) =>
        rect(fctx, 0, i * bandH, virtualW, bandH + 2, col)
      );

      // Stone wall blocks in far backdrop
      for (let by = 8; by < groundY; by += 12) {
        for (let bx = 0; bx < virtualW; bx += 22) {
          rect(fctx, bx + 1, by + 1, 20, 10, '#222634');
        }
      }

      // Moonlit Gothic Arched Window
      const wx = Math.floor(virtualW * 0.5) - 12;
      rect(mctx, wx, 18, 24, 34, '#0F172A');
      rect(mctx, wx + 2, 20, 20, 30, '#38BDF8');
      rect(mctx, wx + 11, 20, 2, 30, '#0F172A');
      rect(mctx, wx + 2, 34, 20, 2, '#0F172A');

      // Hanging Crimson Castle Banners & Iron Torches
      [0.2, 0.8].forEach((p) => {
        const bx = Math.floor(virtualW * p);
        rect(mctx, bx - 6, 16, 12, 34, '#991B1B');
        rect(mctx, bx - 4, 18, 8, 28, '#DC2626');
        rect(mctx, bx - 2, 24, 4, 8, '#FACC15');

        // Wall torch beside banner
        const tx = bx + 16;
        rect(mctx, tx, groundY - 28, 3, 10, '#78350F');
        rect(mctx, tx - 2, groundY - 34, 7, 6, '#F59E0B');
        rect(mctx, tx - 1, groundY - 36, 5, 4, '#FEF08A');
      });

      drawGrassStoneGround(
        mctx,
        virtualW,
        virtualH,
        groundY,
        '#64748B',
        '#475569',
        '#334155',
        '#272C3A',
        '#0F1117'
      );
      break;
    }
  }

  return {
    farCanvas,
    midCanvas,
    virtualW,
    virtualH,
    groundRatio: GROUND_RATIO,
  };
}
