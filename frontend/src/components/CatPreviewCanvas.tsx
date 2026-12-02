import { useEffect, useRef } from 'react';
import { buildCustomCatSprites, type CatDirection } from '../engine/pixelSprites';
import type { CatCustomization } from '../types/bci';

interface CatPreviewCanvasProps {
  customization: CatCustomization;
  direction?: CatDirection;
  flying?: boolean;
  scale?: number;
}

export function CatPreviewCanvas({
  customization,
  direction = 'down',
  flying = false,
  scale = 5,
}: CatPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef(buildCustomCatSprites(customization));
  const dirRef = useRef<CatDirection>(direction);
  const flyingRef = useRef<boolean>(flying);
  dirRef.current = direction;
  flyingRef.current = flying;

  useEffect(() => {
    spritesRef.current = buildCustomCatSprites(customization);
  }, [customization]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 24 * scale;
    const h = 20 * scale;
    canvas.width = w;
    canvas.height = h;

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const elapsed = (now - start) / 1000;
      const isFly = flyingRef.current;
      const rate = isFly ? 5.5 : 3;
      const frame: 0 | 1 = Math.floor(elapsed * rate) % 2 === 0 ? 0 : 1;
      const set = isFly ? spritesRef.current.fly : spritesRef.current.walk;
      const sprite = set[dirRef.current][frame];

      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;

      // Ground shadow
      ctx.fillStyle = isFly ? 'rgba(0, 0, 0, 0.25)' : 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(
        Math.round(w * 0.28),
        Math.round(h * 0.87),
        Math.round(w * 0.44),
        Math.round(scale * 1.2)
      );

      const bob = isFly
        ? Math.round(Math.sin(elapsed * 5) * scale * 0.9) - scale
        : frame === 1
          ? -scale
          : 0;
      ctx.drawImage(sprite, 0, 0, 24, 20, 0, bob, w, h);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [scale]);

  return (
    <canvas
      ref={canvasRef}
      className="block mx-auto"
      style={{ width: 24 * scale, height: 20 * scale }}
    />
  );
}
