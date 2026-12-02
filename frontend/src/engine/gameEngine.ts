import { BIOMES, type BiomeConfig } from './biomes';
import {
  buildLayeredBiomeBackground,
  type ParallaxBiomeLayers,
} from './biomeSceneRenderer';
import {
  buildCustomCatSprites,
  getSpriteAtlas,
  type CatDirection,
  type CatSpriteSet,
  type SpriteAtlas,
} from './pixelSprites';
import { soundFX } from './soundFx';
import {
  DEFAULT_CAT_CUSTOMIZATION,
  MI_CLASS_META,
  type CatActionState,
  type CatCustomization,
  type GameHUDState,
  type MIClass,
  type SubjectId,
} from '../types/bci';

interface TrailDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Collectible {
  id: number;
  x: number;
  y: number;
  kind: 'fish' | 'yarn';
  bobOffset: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface ScorePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

const COLLECTIBLE_COUNT = 7;

export class NeuroCatGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private catSprites: CatSpriteSet;
  private customization: CatCustomization = DEFAULT_CAT_CUSTOMIZATION;

  private biomeLayers: ParallaxBiomeLayers | null = null;
  private layersDirty = true;

  private width = 800;
  private height = 600;
  private dpr = 1;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;

  private subject: SubjectId = 'A01';
  private biome: BiomeConfig = BIOMES.A01;
  private isPlaying = false;

  // Cat physics & action state
  private catX = 400;
  private catY = 440;
  private vx = 0;
  private vy = 0;
  private direction: CatDirection = 'down';
  private catActionState: CatActionState = 'WALKING';
  private animTimer = 0;
  private animFrame: 0 | 1 = 0;

  // Input / MI state
  private activePrediction: MIClass | null = null;
  private keyboardOverride: MIClass | null = null;
  private manualEnabled = false;
  private pressedKeys = new Set<string>();

  // Entities
  private trail: TrailDust[] = [];
  private trailSpawnTimer = 0;
  private collectibles: Collectible[] = [];
  private nextCollectibleId = 1;
  private particles: BurstParticle[] = [];
  private popups: ScorePopup[] = [];
  private ambientMotes: AmbientMote[] = [];

  // Score & HUD callback
  private score = 0;
  private collectedCount = 0;
  private hudSyncTimer = 0;
  private onHUDUpdate?: (hud: GameHUDState) => void;

  // Physics constants
  private readonly accel = 680;
  private readonly maxSpeed = 245;
  private readonly frictionPer60Hz = 0.92;

  constructor(
    canvas: HTMLCanvasElement,
    initialSubject: SubjectId,
    initialCustom: CatCustomization,
    onHUDUpdate?: (hud: GameHUDState) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.atlas = getSpriteAtlas();
    this.customization = initialCustom;
    this.catSprites = buildCustomCatSprites(initialCustom);
    this.subject = initialSubject;
    this.biome = BIOMES[initialSubject];
    this.onHUDUpdate = onHUDUpdate;

    this.resize();
    this.resetCatToCenter();
    this.spawnInitialCollectibles();
    this.initAmbientMotes();
  }

  private getGroundLineY(): number {
    const ratio = this.biomeLayers?.groundRatio ?? 0.66;
    return Math.round(this.height * ratio);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    const loop = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (
      w === this.width &&
      h === this.height &&
      this.dpr === (window.devicePixelRatio || 1)
    ) {
      return;
    }
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.layersDirty = true;

    this.catX = Math.max(24, Math.min(this.width - 24, this.catX));
    this.catY = Math.max(24, Math.min(this.height - 24, this.catY));
    this.initAmbientMotes();
  }

  public setPlaying(playing: boolean): void {
    if (this.isPlaying === playing) return;
    this.isPlaying = playing;
    if (playing) {
      this.resetCatToCenter();
      this.spawnInitialCollectibles();
      this.particles = [];
      this.popups = [];
    } else {
      this.vx = 0;
      this.vy = 0;
      this.trail = [];
    }
  }

  public setCustomization(custom: CatCustomization): void {
    this.customization = custom;
    this.catSprites = buildCustomCatSprites(custom);
  }

  public setSubject(subject: SubjectId): void {
    if (this.subject === subject) return;
    this.subject = subject;
    this.biome = BIOMES[subject];
    this.layersDirty = true;
    this.resetCatToCenter();
    this.trail = [];
    this.particles = [];
    this.popups = [];
    this.initAmbientMotes();
    this.spawnInitialCollectibles();
  }

  public resetCatToCenter(): void {
    this.catX = this.width / 2;
    // Start safely inside the Ground zone so initial action is WALKING
    this.catY = Math.round(this.height * 0.8);
    this.vx = 0;
    this.vy = 0;
    this.trail = [];
    this.catActionState = 'WALKING';
    this.notifyHUD(0);
  }

  public setPrediction(prediction: MIClass | null): void {
    this.activePrediction = prediction;
  }

  /** Manual steering is off while EEG is streaming, so it cannot inflate a decoded run. */
  public setManualEnabled(enabled: boolean): void {
    this.manualEnabled = enabled;
    this.pressedKeys.clear();
    this.keyboardOverride = null;
  }

  public resetScore(): void {
    this.score = 0;
    this.collectedCount = 0;
    this.notifyHUD(0);
  }

  public setManualOverride(override: MIClass | null): void {
    if (!this.manualEnabled) return;
    this.keyboardOverride = override;
  }

  private handleBlur = (): void => {
    this.pressedKeys.clear();
    this.keyboardOverride = null;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.isPlaying || !this.manualEnabled) return;
    if (e.target instanceof HTMLInputElement) return;
    const key = e.key.toLowerCase();
    if (
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === 'w' ||
      key === 'a' ||
      key === 's' ||
      key === 'd'
    ) {
      e.preventDefault();
      this.pressedKeys.add(key);
      this.updateKeyboardOverride();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();
    if (this.pressedKeys.has(key)) {
      this.pressedKeys.delete(key);
      this.updateKeyboardOverride();
    }
  };

  private updateKeyboardOverride(): void {
    if (this.pressedKeys.has('arrowleft') || this.pressedKeys.has('a')) {
      this.keyboardOverride = 'left';
    } else if (this.pressedKeys.has('arrowright') || this.pressedKeys.has('d')) {
      this.keyboardOverride = 'right';
    } else if (this.pressedKeys.has('arrowup') || this.pressedKeys.has('w')) {
      this.keyboardOverride = 'tongue';
    } else if (this.pressedKeys.has('arrowdown') || this.pressedKeys.has('s')) {
      this.keyboardOverride = 'feet';
    } else {
      this.keyboardOverride = null;
    }
  }

  private spawnInitialCollectibles(): void {
    this.collectibles = [];
    for (let i = 0; i < COLLECTIBLE_COUNT; i++) {
      this.collectibles.push(this.createCollectible());
    }
  }

  private createCollectible(): Collectible {
    const margin = 52;
    let x = margin + Math.random() * Math.max(40, this.width - margin * 2);
    let y = margin + Math.random() * Math.max(40, this.height - margin * 2);

    for (let attempt = 0; attempt < 8; attempt++) {
      const dx = x - this.catX;
      const dy = y - this.catY;
      if (Math.hypot(dx, dy) > 88) break;
      x = margin + Math.random() * Math.max(40, this.width - margin * 2);
      y = margin + Math.random() * Math.max(40, this.height - margin * 2);
    }

    return {
      id: this.nextCollectibleId++,
      x,
      y,
      kind: Math.random() < 0.58 ? 'fish' : 'yarn',
      bobOffset: Math.random() * Math.PI * 2,
    };
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    const count = 28;
    for (let i = 0; i < count; i++) {
      this.ambientMotes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 20,
        vy:
          this.biome.ambientType === 'snow' || this.biome.ambientType === 'autumn'
            ? 14 + Math.random() * 20
            : this.biome.ambientType === 'magma' ||
                this.biome.ambientType === 'ocean'
              ? -(14 + Math.random() * 22)
              : (Math.random() - 0.5) * 10,
        size: Math.random() < 0.65 ? 3 : 4,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private spawnTransitionPuff(x: number, y: number, isTakeoff: boolean): void {
    const colors = isTakeoff
      ? ['#FFFFFF', '#BAE6FD', '#00F0FF']
      : ['#E2E8F0', '#CBD5E1', '#94A3B8'];
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10;
      const spd = 35 + Math.random() * 55;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + 10,
        vx: Math.cos(angle) * spd,
        vy: (isTakeoff ? 1 : -0.6) * Math.abs(Math.sin(angle)) * spd,
        color: colors[i % colors.length],
        size: 4,
        life: 0.38,
        maxLife: 0.38,
      });
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;

    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 0) m.x += this.width;
      if (m.x >= this.width) m.x -= this.width;
      if (m.y < 0) m.y += this.height;
      if (m.y >= this.height) m.y -= this.height;
    }

    if (!this.isPlaying) {
      this.animTimer += dt;
      if (this.animTimer >= 0.45) {
        this.animTimer = 0;
        this.animFrame = this.animFrame === 0 ? 1 : 0;
      }
      return;
    }

    const effectiveCommand = this.keyboardOverride ?? this.activePrediction;

    // 1. Apply 4-class acceleration
    let ax = 0;
    let ay = 0;
    if (effectiveCommand === 'left') {
      ax = -this.accel;
      this.direction = 'left';
    } else if (effectiveCommand === 'right') {
      ax = this.accel;
      this.direction = 'right';
    } else if (effectiveCommand === 'tongue') {
      ay = -this.accel;
      this.direction = 'up';
    } else if (effectiveCommand === 'feet') {
      ay = this.accel;
      this.direction = 'down';
    }

    this.vx += ax * dt;
    this.vy += ay * dt;

    // 2. Frame-rate normalized friction (0.92 per 60Hz frame)
    const damping = Math.pow(this.frictionPer60Hz, dt * 60);
    this.vx *= damping;
    this.vy *= damping;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      const ratio = this.maxSpeed / speed;
      this.vx *= ratio;
      this.vy *= ratio;
    }

    const prevY = this.catY;
    this.catX += this.vx * dt;
    this.catY += this.vy * dt;

    // 3. Seamless Asteroids-style wrap-around
    let wrapped = false;
    if (this.catX < 0) {
      this.catX += this.width;
      wrapped = true;
    } else if (this.catX >= this.width) {
      this.catX -= this.width;
      wrapped = true;
    }

    if (this.catY < 0) {
      this.catY += this.height;
      wrapped = true;
    } else if (this.catY >= this.height) {
      this.catY -= this.height;
      wrapped = true;
    }

    // 4. Determine WALKING vs FLYING action based on Sky/Ground horizon line
    const groundLineY = this.getGroundLineY();
    const prevAction = this.catActionState;
    const nextAction: CatActionState =
      this.catY < groundLineY ? 'FLYING' : 'WALKING';

    if (nextAction !== prevAction) {
      this.catActionState = nextAction;
      if (!wrapped && Math.abs(this.catY - prevY) < 120) {
        this.spawnTransitionPuff(
          this.catX,
          groundLineY,
          nextAction === 'FLYING'
        );
      }
      this.notifyHUD(speed);
    }

    // 5. Cat 2-frame animation cycle (faster wing flap when flying)
    const animRate =
      this.catActionState === 'FLYING'
        ? 0.13
        : speed > 25
          ? 0.16
          : 0.42;
    this.animTimer += dt;
    if (this.animTimer >= animRate) {
      this.animTimer = 0;
      this.animFrame = this.animFrame === 0 ? 1 : 0;
    }

    // 6. Color-coded pixel trail + sky wind streaks when FLYING
    if ((effectiveCommand && speed > 18) || this.catActionState === 'FLYING') {
      this.trailSpawnTimer += dt;
      if (this.trailSpawnTimer >= 0.028) {
        this.trailSpawnTimer = 0;
        const trailColor = effectiveCommand
          ? MI_CLASS_META[effectiveCommand].color
          : '#BAE6FD';
        for (let i = 0; i < 2; i++) {
          const isSkyWind = this.catActionState === 'FLYING' && i === 1;
          this.trail.push({
            x: this.catX + (Math.random() - 0.5) * 16,
            y: this.catY + (isSkyWind ? 4 : 12) + (Math.random() - 0.5) * 10,
            vx: -this.vx * 0.12 + (Math.random() - 0.5) * 24,
            vy:
              -this.vy * 0.12 +
              (isSkyWind ? 18 : 0) +
              (Math.random() - 0.5) * 20,
            color: isSkyWind ? '#E0F2FE' : trailColor,
            size: isSkyWind ? 3 : Math.random() < 0.55 ? 4 : 6,
            life: isSkyWind ? 0.36 : 0.55,
            maxLife: isSkyWind ? 0.36 : 0.55,
          });
        }
        if (this.trail.length > 220) {
          this.trail.splice(0, this.trail.length - 220);
        }
      }
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      const t = this.trail[i];
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) {
        this.trail.splice(i, 1);
      }
    }

    // 7. Collectible collision detection
    for (let i = 0; i < this.collectibles.length; i++) {
      const item = this.collectibles[i];
      const dist = Math.hypot(item.x - this.catX, item.y - this.catY);
      if (dist < 30) {
        const points = item.kind === 'fish' ? 10 : 15;
        this.score += points;
        this.collectedCount += 1;

        this.spawnCollectBurst(
          item.x,
          item.y,
          item.kind === 'fish' ? '#38BDF8' : '#FB7185'
        );
        this.popups.push({
          x: item.x,
          y: item.y - 10,
          text: `+${points}`,
          color: '#FFE600',
          life: 0.75,
          maxLife: 0.75,
        });
        soundFX.playCollect(item.kind);

        this.collectibles[i] = this.createCollectible();
        this.notifyHUD(speed);
      }
    }

    // 8. Burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 9. Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 32 * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    // Periodic HUD sync
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.notifyHUD(speed);
    }
  }

  private spawnCollectBurst(x: number, y: number, primaryColor: string): void {
    const colors = [primaryColor, '#FFE600', '#FFFFFF'];
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const spd = 60 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        color: colors[i % colors.length],
        size: i % 2 === 0 ? 4 : 6,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
      });
    }
  }

  private notifyHUD(speed: number): void {
    if (!this.onHUDUpdate) return;
    const groundLineY = this.getGroundLineY();
    const altitude =
      this.catActionState === 'FLYING'
        ? Math.max(1, Math.round((groundLineY - this.catY) / 8))
        : 0;

    this.onHUDUpdate({
      score: this.score,
      collectedCount: this.collectedCount,
      speed: Math.round(speed),
      catState: this.catActionState,
      altitude,
    });
  }

  private rebuildLayers(): void {
    this.biomeLayers = buildLayeredBiomeBackground(
      this.subject,
      this.width,
      this.height
    );
    this.layersDirty = false;
  }

  private render(): void {
    if (this.layersDirty || !this.biomeLayers) {
      this.rebuildLayers();
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    const layers = this.biomeLayers!;
    const normX = this.catX / this.width - 0.5;
    const normY = this.catY / this.height - 0.5;

    // 1. Parallax Layer 1 (Far sky, mountains, clouds, city skyline)
    const farShiftX = Math.round(-normX * 18 - 18);
    const farShiftY = Math.round(-normY * 6 - 6);
    ctx.drawImage(
      layers.farCanvas,
      0,
      0,
      layers.virtualW,
      layers.virtualH,
      farShiftX,
      farShiftY,
      this.width + 54,
      this.height + 24
    );

    // 2. Parallax Layer 2 (Mid/foreground cottage, storefront, twisted trees, ground ledge)
    const midShiftX = Math.round(-normX * 34 - 24);
    const midShiftY = Math.round(-normY * 8 - 8);
    ctx.drawImage(
      layers.midCanvas,
      0,
      0,
      layers.virtualW,
      layers.virtualH,
      midShiftX,
      midShiftY,
      this.width + 64,
      this.height + 26
    );

    // 3. Subtle Horizon Sky / Ground Divider Line
    const groundLineY = this.getGroundLineY();
    this.renderHorizonDivider(ctx, groundLineY);

    // 4. Animated ambient biome particles
    this.renderAmbientBiomeFX(ctx);

    if (this.isPlaying) {
      // 5. Color-coded pixel dust trail
      for (let i = 0; i < this.trail.length; i++) {
        const t = this.trail[i];
        const alpha = Math.max(0, t.life / t.maxLife) * 0.85;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = t.color;
        ctx.fillRect(
          Math.round(t.x - t.size / 2),
          Math.round(t.y - t.size / 2),
          t.size,
          t.size
        );
      }
      ctx.globalAlpha = 1;

      // 6. Collectibles (Fish & Yarn Balls)
      const itemFrame: 0 | 1 = Math.floor(this.elapsed * 3.5) % 2 === 0 ? 0 : 1;
      for (let i = 0; i < this.collectibles.length; i++) {
        const item = this.collectibles[i];
        const bob = Math.round(Math.sin(this.elapsed * 4 + item.bobOffset) * 3);
        const sprite =
          item.kind === 'fish'
            ? this.atlas.fish[itemFrame]
            : this.atlas.yarn[itemFrame];

        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(Math.round(item.x - 10), Math.round(item.y + 13), 20, 4);

        const drawSize = 36;
        ctx.drawImage(
          sprite,
          0,
          0,
          16,
          16,
          Math.round(item.x - drawSize / 2),
          Math.round(item.y - drawSize / 2 + bob),
          drawSize,
          drawSize
        );
      }

      // 7. Main Character (Walking or Flying 24x20 8-Bit Cat)
      this.renderCat(ctx, groundLineY);

      // 8. 8-bit Burst Particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(
          Math.round(p.x - p.size / 2),
          Math.round(p.y - p.size / 2),
          p.size,
          p.size
        );
      }
      ctx.globalAlpha = 1;

      // 9. Floating Pixel Score Popups
      if (this.popups.length > 0) {
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        for (let i = 0; i < this.popups.length; i++) {
          const pop = this.popups[i];
          ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
          ctx.fillStyle = '#090B10';
          ctx.fillText(pop.text, Math.round(pop.x + 2), Math.round(pop.y + 2));
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
        }
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();
  }

  private renderHorizonDivider(
    ctx: CanvasRenderingContext2D,
    groundLineY: number
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, groundLineY + 0.5);
    ctx.lineTo(this.width, groundLineY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.isPlaying) {
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle =
        this.catActionState === 'FLYING'
          ? 'rgba(0, 240, 255, 0.78)'
          : 'rgba(255, 255, 255, 0.4)';
      ctx.fillText('▲ SKY · FLYING', 12, groundLineY - 7);

      ctx.fillStyle =
        this.catActionState === 'WALKING'
          ? 'rgba(57, 255, 20, 0.8)'
          : 'rgba(255, 255, 255, 0.4)';
      ctx.fillText('▼ GROUND · WALKING', 12, groundLineY + 14);
    }
    ctx.restore();
  }

  private renderCat(ctx: CanvasRenderingContext2D, groundLineY: number): void {
    const isFlying = this.catActionState === 'FLYING';
    const sprite = isFlying
      ? this.catSprites.fly[this.direction][this.animFrame]
      : this.catSprites.walk[this.direction][this.animFrame];

    const catW = 72; // 24 * 3x crisp pixel scale
    const catH = 60; // 20 * 3x crisp pixel scale

    const effective = this.keyboardOverride ?? this.activePrediction;

    // Projected shadow: shrinks & sits on groundLineY when flying, sits under feet when walking
    if (isFlying) {
      const altRatio = Math.max(0.25, 1 - (groundLineY - this.catY) / groundLineY);
      const shadowW = Math.round(30 * altRatio);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.35 * altRatio).toFixed(2)})`;
      ctx.fillRect(
        Math.round(this.catX - shadowW / 2),
        Math.round(groundLineY + 10),
        shadowW,
        5
      );
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(Math.round(this.catX - 15), Math.round(this.catY + 20), 30, 6);
    }

    if (effective) {
      ctx.fillStyle = MI_CLASS_META[effective].color;
      ctx.globalAlpha = 0.25 + 0.1 * Math.sin(this.elapsed * 8);
      ctx.fillRect(Math.round(this.catX - 18), Math.round(this.catY + 18), 36, 6);
      ctx.globalAlpha = 1;
    }

    const bobY = isFlying
      ? Math.round(Math.sin(this.elapsed * 6) * 4)
      : this.animFrame === 1
        ? -2
        : 0;
    const drawX = Math.round(this.catX - catW / 2);
    const drawY = Math.round(this.catY - catH / 2 + bobY);

    ctx.drawImage(sprite, 0, 0, 24, 20, drawX, drawY, catW, catH);
  }

  private renderAmbientBiomeFX(ctx: CanvasRenderingContext2D): void {
    const type = this.biome.ambientType;

    if (type === 'cyber') {
      const pulse = 0.08 + 0.05 * Math.sin(this.elapsed * 3.2);
      ctx.fillStyle = `rgba(0, 240, 255, ${pulse})`;
      const scanY = Math.round(((this.elapsed * 55) % (this.height + 60)) - 30);
      ctx.fillRect(0, scanY, this.width, 3);
    } else if (type === 'magma' || type === 'dungeon') {
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        const alpha = 0.45 + 0.35 * Math.sin(this.elapsed * 6 + m.phase);
        ctx.fillStyle = i % 2 === 0 ? '#FF6B00' : '#FDE047';
        ctx.globalAlpha = Math.max(0.1, alpha);
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.globalAlpha = 1;
    } else if (type === 'snow') {
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        ctx.globalAlpha = 0.78;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.globalAlpha = 1;
    } else if (type === 'ocean') {
      ctx.fillStyle = '#BAE6FD';
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        ctx.globalAlpha = 0.48;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.globalAlpha = 1;
    } else if (type === 'space') {
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        const twinkle =
          0.3 + 0.65 * Math.abs(Math.sin(this.elapsed * 2.5 + m.phase));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = i % 3 === 0 ? '#A78BFA' : '#FFFFFF';
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.globalAlpha = 1;
    } else if (type === 'autumn' || type === 'flowers') {
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        ctx.globalAlpha = 0.45 + 0.4 * Math.sin(this.elapsed * 3.5 + m.phase);
        ctx.fillStyle =
          type === 'autumn'
            ? '#FDE047'
            : i % 2 === 0
              ? '#FEF08A'
              : '#FFFFFF';
        ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      ctx.globalAlpha = 1;
    }
  }
}
