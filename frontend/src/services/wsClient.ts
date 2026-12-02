import type {
  ConnectionStatus,
  DecoderWindow,
  DemoSpeed,
  EEGFrame,
  MIClass,
  ServerMessage,
  StreamState,
  SubjectId,
} from '../types/bci';
import { BACKEND_CLASSES } from '../types/bci';

type MessageListener = (message: ServerMessage) => void;
type StatusListener = (status: ConnectionStatus) => void;

const STREAM_STATES: StreamState[] = ['waiting', 'streaming', 'lost', 'ended'];
const DEFAULT_URL = 'ws://127.0.0.1:8000/ws/ui';

const isNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const classAt = (v: unknown): MIClass | null =>
  isNumber(v) ? (BACKEND_CLASSES[v] ?? null) : null;

function parseWindow(d: Record<string, unknown>): DecoderWindow | null {
  const { trial, window: index, conf, probs, final } = d;
  const prediction = classAt(d.pred);
  if (!isNumber(trial) || !isNumber(index) || !isNumber(conf)) return null;
  if (!prediction || typeof final !== 'boolean') return null;
  if (!Array.isArray(probs) || probs.length !== 4 || !probs.every(isNumber)) return null;
  return {
    type: 'window',
    trial,
    index,
    prediction,
    confidence: conf,
    probabilities: { left: probs[0], right: probs[1], feet: probs[2], tongue: probs[3] },
    final,
    truth: classAt(d.truth),
  };
}

function parseEEG(d: Record<string, unknown>): EEGFrame | null {
  const ch = d.channels as Record<string, unknown> | undefined;
  if (!isNumber(d.fs) || !ch) return null;
  const arrays = [ch.C3, ch.Cz, ch.C4];
  if (!arrays.every((a) => Array.isArray(a) && a.every(isNumber))) return null;
  const [c3, cz, c4] = arrays as number[][];
  if (c3.length !== cz.length || c3.length !== c4.length) return null;
  return {
    type: 'eeg',
    fs: d.fs,
    samples: c3.map((v, i) => ({ C3: v, Cz: cz[i], C4: c4[i] })),
  };
}

/** Returns null for anything unknown or malformed: missing data is never filled in. */
export function parseMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const d = parsed as Record<string, unknown>;
  switch (d.type) {
    case 'window':
      return parseWindow(d);
    case 'eeg':
      return parseEEG(d);
    case 'cue':
      return isNumber(d.trial) ? { type: 'cue', trial: d.trial } : null;
    case 'end':
      return { type: 'end' };
    case 'status': {
      const state = STREAM_STATES.find((s) => s === d.state);
      if (!state) return null;
      const subject = typeof d.subject === 'string' ? d.subject : '';
      return {
        type: 'status',
        state,
        subject: /^A0[1-9]$/.test(subject) ? (subject as SubjectId) : null,
        model: typeof d.model === 'string' ? d.model : null,
        speed: Number(d.speed) > 0 ? Number(d.speed) : 1,
        demo: d.demo === true,
      };
    }
    case 'subject_ack':
      return {
        type: 'subject_ack',
        accepted: d.accepted === true,
        reason: typeof d.reason === 'string' ? d.reason : '',
      };
    case 'demo_error':
      return { type: 'demo_error', detail: typeof d.detail === 'string' ? d.detail : 'unknown error' };
    default:
      return null;
  }
}

export class BCIWebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private active = false;
  private attempts = 0;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private messageListeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();

  constructor() {
    const env = (import.meta as unknown as { env?: Record<string, string> }).env;
    this.url = env?.VITE_WS_URL || DEFAULT_URL;
  }

  public getUrl(): string {
    return this.url;
  }

  public setUrl(url: string): void {
    if (!url || url === this.url) return;
    this.url = url;
    if (this.active) {
      this.disconnect();
      this.connect();
    }
  }

  public onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  public connect(): void {
    this.active = true;
    this.attempts = 0;
    this.clearTimers();
    this.openSocket();
  }

  public disconnect(): void {
    this.active = false;
    this.clearTimers();
    const socket = this.ws;
    this.ws = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close(1000, 'Client disconnect');
    }
  }

  /** Ask the backend to play a recorded session. False if not connected. */
  public playSubject(subject: SubjectId, speed: DemoSpeed): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type: 'select_subject', subject, speed }));
    return true;
  }

  private emitStatus(status: ConnectionStatus): void {
    this.statusListeners.forEach((cb) => cb(status));
  }

  private openSocket(): void {
    if (!this.active) return;
    this.emitStatus('RECONNECTING');
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;
    socket.onopen = () => {
      this.attempts = 0;
      this.emitStatus('CONNECTED');
      this.heartbeatTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send('{"type":"ping"}');
      }, 15000);
    };
    socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      const message = parseMessage(event.data);
      if (message) this.messageListeners.forEach((cb) => cb(message));
    };
    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.clearTimers();
      this.emitStatus('RECONNECTING');
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (!this.active || this.reconnectTimer !== null) return;
    const delay = Math.min(10000, 600 * Math.pow(1.6, this.attempts));
    this.attempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  private clearTimers(): void {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.heartbeatTimer = this.reconnectTimer = null;
  }
}

export const wsClient = new BCIWebSocketClient();
