import {
  MI_CLASSES,
  type EEGSample,
  type MIClass,
  type MIProbabilities,
  type ServerMessage,
} from '../types/bci';

const FS = 250;
const CHUNK = 25;
const TRIAL_CHUNKS = 50; // 5 s per synthetic trial
const FIRST_WINDOW = 25; // first decision 2.5 s after the synthetic cue
const N_WINDOWS = 6;

/**
 * Synthetic signal for trying the interface without a backend. It carries no
 * ground truth, so no accuracy can ever be shown for it.
 */
export class MockBCIStream {
  private timer: number | null = null;
  private tick = 0;
  private trial = 0;
  private t = 0;
  private target: MIClass = 'left';
  private topProb = 0.6;

  constructor(private readonly emit: (message: ServerMessage) => void) {}

  public start(): void {
    this.stop();
    this.timer = window.setInterval(() => this.step(), (1000 * CHUNK) / FS);
  }

  public stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private step(): void {
    const pos = this.tick % TRIAL_CHUNKS;
    this.tick += 1;
    if (pos === 0) {
      this.trial += 1;
      this.target = MI_CLASSES[Math.floor(Math.random() * 4)];
      this.topProb = 0.35 + Math.random() * 0.6;
      this.emit({ type: 'cue', trial: this.trial });
    }
    const samples = Array.from({ length: CHUNK }, () => this.sample(pos >= 5));
    this.emit({ type: 'eeg', fs: FS, samples });

    const index = pos - FIRST_WINDOW;
    if (index >= 0 && index < N_WINDOWS) {
      const rest = (1 - this.topProb) / 3;
      const probabilities: MIProbabilities = { left: rest, right: rest, feet: rest, tongue: rest };
      probabilities[this.target] = this.topProb;
      this.emit({
        type: 'window',
        trial: this.trial,
        index,
        prediction: this.target,
        confidence: this.topProb,
        probabilities,
        final: index === N_WINDOWS - 1,
        truth: null,
      });
    }
  }

  private sample(imagining: boolean): EEGSample {
    this.t += 1 / FS;
    const wave = (mu: number, beta: number, phase: number, cls: MIClass) => {
      const gain = imagining && this.target === cls ? 0.4 : 1;
      return (
        gain *
          (9 * Math.sin(2 * Math.PI * mu * this.t + phase) +
            4 * Math.sin(2 * Math.PI * beta * this.t)) +
        (Math.random() - 0.5) * 6
      );
    };
    return {
      C3: wave(10, 20, 0, 'right'),
      Cz: wave(11, 22, 1.4, 'feet'),
      C4: wave(10, 20, 2.1, 'left'),
    };
  }
}
