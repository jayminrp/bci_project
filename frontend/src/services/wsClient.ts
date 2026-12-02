import type {
  BCIPacket,
  ConnectionStatus,
  EEGSample,
  MIClass,
  MIProbabilities,
  SubjectId,
} from '../types/bci';

export type PacketListener = (packet: BCIPacket) => void;
export type StatusListener = (status: ConnectionStatus) => void;

const CLASS_BY_INDEX: MIClass[] = ['left', 'right', 'feet', 'tongue'];

function normalizeClass(raw: unknown): MIClass | null {
  if (typeof raw === 'number' && raw >= 0 && raw < 4) {
    return CLASS_BY_INDEX[raw];
  }
  if (typeof raw !== 'string') return null;
  const val = raw.trim().toLowerCase();
  if (val === 'left' || val === 'left_hand' || val === 'lh' || val === '0') {
    return 'left';
  }
  if (val === 'right' || val === 'right_hand' || val === 'rh' || val === '1') {
    return 'right';
  }
  if (val === 'feet' || val === 'foot' || val === 'both_feet' || val === '2') {
    return 'feet';
  }
  if (val === 'tongue' || val === 'up' || val === '3') {
    return 'tongue';
  }
  return null;
}

function normalizeProbabilities(
  raw: unknown,
  fallbackPred: MIClass
): MIProbabilities {
  if (Array.isArray(raw) && raw.length >= 4) {
    return {
      left: Number(raw[0]) || 0,
      right: Number(raw[1]) || 0,
      feet: Number(raw[2]) || 0,
      tongue: Number(raw[3]) || 0,
    };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return {
      left: Number(obj.left ?? obj.left_hand ?? 0) || 0,
      right: Number(obj.right ?? obj.right_hand ?? 0) || 0,
      tongue: Number(obj.tongue ?? 0) || 0,
      feet: Number(obj.feet ?? obj.both_feet ?? 0) || 0,
    };
  }
  return {
    left: fallbackPred === 'left' ? 0.75 : 0.08,
    right: fallbackPred === 'right' ? 0.75 : 0.08,
    tongue: fallbackPred === 'tongue' ? 0.75 : 0.08,
    feet: fallbackPred === 'feet' ? 0.75 : 0.09,
  };
}

function normalizeEEGSamples(raw: unknown): EEGSample[] {
  if (!raw || typeof raw !== 'object') return [];
  const obj = raw as Record<string, unknown>;
  const c3 = obj.C3 ?? obj.c3;
  const cz = obj.Cz ?? obj.cz ?? obj.CZ;
  const c4 = obj.C4 ?? obj.c4;

  if (Array.isArray(c3) && Array.isArray(cz) && Array.isArray(c4)) {
    const len = Math.min(c3.length, cz.length, c4.length);
    const out: EEGSample[] = [];
    for (let i = 0; i < len; i++) {
      out.push({
        C3: Number(c3[i]) || 0,
        Cz: Number(cz[i]) || 0,
        C4: Number(c4[i]) || 0,
      });
    }
    return out;
  }

  if (
    typeof c3 === 'number' ||
    typeof cz === 'number' ||
    typeof c4 === 'number'
  ) {
    return [
      {
        C3: Number(c3) || 0,
        Cz: Number(cz) || 0,
        C4: Number(c4) || 0,
      },
    ];
  }

  return [];
}

function normalizeSubject(raw: unknown): SubjectId | undefined {
  if (typeof raw !== 'string') return undefined;
  const upper = raw.trim().toUpperCase();
  if (/^A0[1-9]$/.test(upper)) {
    return upper as SubjectId;
  }
  return undefined;
}

export class BCIWebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private active = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private packetListeners = new Set<PacketListener>();
  private statusListeners = new Set<StatusListener>();
  private currentStatus: ConnectionStatus = 'MOCK MODE';

  constructor(defaultUrl?: string) {
    const envUrl =
      typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_WS_URL;
    this.url = defaultUrl || envUrl || 'ws://localhost:8000/ws';
  }

  public getUrl(): string {
    return this.url;
  }

  public setUrl(url: string): void {
    const trimmed = url.trim();
    if (!trimmed || trimmed === this.url) return;
    this.url = trimmed;
    if (this.active) {
      this.disconnect();
      this.connect();
    }
  }

  public getStatus(): ConnectionStatus {
    return this.currentStatus;
  }

  public onPacket(listener: PacketListener): () => void {
    this.packetListeners.add(listener);
    return () => this.packetListeners.delete(listener);
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.currentStatus);
    return () => this.statusListeners.delete(listener);
  }

  private emitStatus(status: ConnectionStatus): void {
    this.currentStatus = status;
    this.statusListeners.forEach((cb) => cb(status));
  }

  public connect(): void {
    this.active = true;
    this.clearTimers();
    this.openSocket();
  }

  public disconnect(mockMode = false): void {
    this.active = false;
    this.reconnectAttempts = 0;
    this.clearTimers();
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      try {
        this.ws.close(1000, 'Client disconnect');
      } catch {
        // Ignore close error on closed socket
      }
      this.ws = null;
    }
    this.emitStatus(mockMode ? 'MOCK MODE' : 'RECONNECTING');
  }

  public sendSubjectSelect(subject: SubjectId): void {
    this.send({
      type: 'select_subject',
      subject,
      timestamp: Date.now(),
    });
  }

  public send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private openSocket(): void {
    if (!this.active) return;

    this.emitStatus('RECONNECTING');

    try {
      const socket = new WebSocket(this.url);
      this.ws = socket;

      socket.onopen = () => {
        if (!this.active || this.ws !== socket) return;
        this.reconnectAttempts = 0;
        this.emitStatus('CONNECTED');
        this.startHeartbeat();
      };

      socket.onmessage = (event: MessageEvent) => {
        if (!this.active || typeof event.data !== 'string') return;
        this.handleMessage(event.data);
      };

      socket.onerror = () => {
        // Handled by onclose
      };

      socket.onclose = () => {
        this.stopHeartbeat();
        if (this.ws === socket) {
          this.ws = null;
        }
        if (this.active) {
          this.emitStatus('RECONNECTING');
          this.scheduleReconnect();
        }
      };
    } catch {
      this.emitStatus('RECONNECTING');
      this.scheduleReconnect();
    }
  }

  private handleMessage(rawText: string): void {
    try {
      const data = JSON.parse(rawText) as Record<string, unknown>;
      if (data.type === 'pong' || data.type === 'heartbeat') {
        return;
      }

      const prediction =
        normalizeClass(data.prediction ?? data.pred ?? data.class) ?? 'left';
      const groundTruth = normalizeClass(
        data.ground_truth ?? data.groundTruth ?? data.label ?? data.true_label
      );
      const probabilities = normalizeProbabilities(
        data.probabilities ?? data.probs ?? data.scores,
        prediction
      );
      const eegSamples = normalizeEEGSamples(
        data.eeg ?? data.channels ?? data.samples ?? data
      );

      const packet: BCIPacket = {
        subject: normalizeSubject(data.subject),
        prediction,
        groundTruth,
        probabilities,
        eegSamples,
        timestamp: Number(data.timestamp) || Date.now(),
      };

      this.packetListeners.forEach((cb) => cb(packet));
    } catch {
      // Ignore malformed JSON frames
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      this.send({ type: 'ping', timestamp: Date.now() });
    }, 15000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (!this.active || this.reconnectTimer !== null) return;
    const baseDelay = Math.min(10000, 600 * Math.pow(1.6, this.reconnectAttempts));
    const jitter = Math.random() * 350;
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, baseDelay + jitter);
  }

  private clearTimers(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const wsClient = new BCIWebSocketClient();
