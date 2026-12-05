import { DATA_MODE } from './api';

export interface WsStreamMessage {
  type: 'telemetry_event' | 'incident_update' | 'playbook_executed' | 'heartbeat';
  payload: unknown;
  timestamp: string;
}

type MessageHandler = (message: WsStreamMessage) => void;
type StatusHandler = (status: 'connected' | 'reconnecting' | 'disconnected' | 'simulated') => void;

const WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) ?? 'ws://localhost:8000/ws/stream';

export class TriageWebSocketClient {
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private manuallyClosed = false;
  private onMessage: MessageHandler;
  private onStatus: StatusHandler;

  constructor(onMessage: MessageHandler, onStatus: StatusHandler) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  connect(): void {
    this.manuallyClosed = false;
    if (DATA_MODE === 'mock') {
      this.onStatus('simulated');
      return;
    }

    try {
      this.socket = new WebSocket(WS_URL);
      this.socket.onopen = () => {
        this.reconnectAttempt = 0;
        this.onStatus('connected');
      };

      this.socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as WsStreamMessage;
          this.onMessage(parsed);
        } catch {
          // Ignore malformed stream frame
        }
      };

      this.socket.onclose = () => {
        this.socket = null;
        if (!this.manuallyClosed) {
          this.scheduleReconnect();
        } else {
          this.onStatus('disconnected');
        }
      };

      this.socket.onerror = () => {
        this.socket?.close();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    this.onStatus('reconnecting');
    const delay = Math.min(15_000, 1000 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  disconnect(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
    this.onStatus('disconnected');
  }
}
