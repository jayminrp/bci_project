import type {
  BCIPacket,
  EEGSample,
  MIClass,
  MIProbabilities,
  SubjectId,
} from '../types/bci';

// Realistic sliding-window burst pattern (e.g., feet x10 -> left x10 -> right x10 -> tongue x10)
const BURST_SEQUENCE: Array<{ groundTruth: MIClass; windows: number }> = [
  { groundTruth: 'feet', windows: 10 },
  { groundTruth: 'left', windows: 10 },
  { groundTruth: 'right', windows: 10 },
  { groundTruth: 'tongue', windows: 10 },
  { groundTruth: 'left', windows: 8 },
  { groundTruth: 'feet', windows: 8 },
  { groundTruth: 'right', windows: 9 },
  { groundTruth: 'tongue', windows: 7 },
];

export class MockBCIStream {
  private timer: number | null = null;
  private running = false;
  private subject: SubjectId = 'A01';
  private seqIndex = 0;
  private windowCount = 0;
  private tickCount = 0;
  private phase = 0;
  private smoothedProbs: MIProbabilities = {
    left: 0.12,
    right: 0.12,
    tongue: 0.12,
    feet: 0.64,
  };
  private currentPrediction: MIClass = 'feet';
  private onPacket: (packet: BCIPacket) => void;

  constructor(onPacket: (packet: BCIPacket) => void) {
    this.onPacket = onPacket;
  }

  public setSubject(subject: SubjectId): void {
    this.subject = subject;
    // Reset burst cleanly on subject switch
    this.seqIndex = 0;
    this.windowCount = 0;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;

    // Emit at 20 Hz (every 50ms) with 4 EEG samples per frame (~80 Hz EEG sampling)
    this.timer = window.setInterval(() => {
      if (!this.running) return;
      this.step();
    }, 50);
  }

  public stop(): void {
    this.running = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private step(): void {
    const activeTrial = BURST_SEQUENCE[this.seqIndex];
    const gt = activeTrial.groundTruth;

    // Advance sliding-window prediction every 4 ticks (~200ms per MI prediction burst)
    this.tickCount += 1;
    if (this.tickCount % 4 === 0) {
      this.windowCount += 1;
      if (this.windowCount >= activeTrial.windows) {
        this.windowCount = 0;
        this.seqIndex = (this.seqIndex + 1) % BURST_SEQUENCE.length;
      }
    }

    // Occasional natural BCI classification noise (~14% chance of transient miss on edge windows)
    const isTransitionEdge = this.windowCount === 0 || this.windowCount === activeTrial.windows - 1;
    const missChance = isTransitionEdge ? 0.18 : 0.08;
    let targetClass: MIClass = gt;
    if (this.tickCount % 4 === 0) {
      if (Math.random() < missChance) {
        const others = (['left', 'right', 'tongue', 'feet'] as MIClass[]).filter(
          (c) => c !== gt
        );
        targetClass = others[Math.floor(Math.random() * others.length)];
      }
      this.currentPrediction = targetClass;
    }

    // Smooth class probabilities toward active prediction with realistic variance
    const desired: MIProbabilities = {
      left: this.currentPrediction === 'left' ? 0.72 + Math.random() * 0.2 : 0.04 + Math.random() * 0.08,
      right: this.currentPrediction === 'right' ? 0.72 + Math.random() * 0.2 : 0.04 + Math.random() * 0.08,
      tongue: this.currentPrediction === 'tongue' ? 0.72 + Math.random() * 0.2 : 0.04 + Math.random() * 0.08,
      feet: this.currentPrediction === 'feet' ? 0.72 + Math.random() * 0.2 : 0.04 + Math.random() * 0.08,
    };

    const sum = desired.left + desired.right + desired.tongue + desired.feet;
    const norm: MIProbabilities = {
      left: desired.left / sum,
      right: desired.right / sum,
      tongue: desired.tongue / sum,
      feet: desired.feet / sum,
    };

    const alpha = 0.28;
    this.smoothedProbs = {
      left: this.smoothedProbs.left + (norm.left - this.smoothedProbs.left) * alpha,
      right: this.smoothedProbs.right + (norm.right - this.smoothedProbs.right) * alpha,
      tongue: this.smoothedProbs.tongue + (norm.tongue - this.smoothedProbs.tongue) * alpha,
      feet: this.smoothedProbs.feet + (norm.feet - this.smoothedProbs.feet) * alpha,
    };

    // Argmax prediction from smoothed probabilities
    let bestClass: MIClass = 'left';
    let bestVal = -1;
    const classes: MIClass[] = ['left', 'right', 'tongue', 'feet'];
    for (const cls of classes) {
      if (this.smoothedProbs[cls] > bestVal) {
        bestVal = this.smoothedProbs[cls];
        bestClass = cls;
      }
    }

    // Generate 4 synthetic EEG samples for C3, Cz, C4 with Mu (10 Hz) + Beta (20 Hz) + ERD modulation
    const eegSamples: EEGSample[] = [];
    const dt = 0.0125; // 80 Hz sample spacing

    // Contralateral ERD modulation per class
    const c3Gain = bestClass === 'right' ? 0.42 : 1.05;
    const c4Gain = bestClass === 'left' ? 0.42 : 1.05;
    const czGain = bestClass === 'feet' ? 0.48 : bestClass === 'tongue' ? 1.15 : 0.95;

    for (let i = 0; i < 4; i++) {
      this.phase += dt;
      const t = this.phase;

      const c3 =
        c3Gain * (18 * Math.sin(2 * Math.PI * 10.2 * t) + 9 * Math.sin(2 * Math.PI * 20.5 * t + 0.7)) +
        5 * Math.sin(2 * Math.PI * 1.8 * t) +
        (Math.random() - 0.5) * 8;

      const cz =
        czGain * (15 * Math.sin(2 * Math.PI * 11.1 * t + 1.4) + 10 * Math.sin(2 * Math.PI * 22.0 * t)) +
        4 * Math.sin(2 * Math.PI * 2.3 * t + 0.5) +
        (Math.random() - 0.5) * 7;

      const c4 =
        c4Gain * (18 * Math.sin(2 * Math.PI * 9.8 * t + 2.1) + 9 * Math.sin(2 * Math.PI * 19.6 * t + 1.1)) +
        5 * Math.sin(2 * Math.PI * 1.5 * t + 1.2) +
        (Math.random() - 0.5) * 8;

      eegSamples.push({ C3: c3, Cz: cz, C4: c4 });
    }

    this.onPacket({
      subject: this.subject,
      prediction: bestClass,
      groundTruth: gt,
      probabilities: { ...this.smoothedProbs },
      eegSamples,
      timestamp: Date.now(),
      isWindowPrediction: this.tickCount % 4 === 0,
    });
  }
}
