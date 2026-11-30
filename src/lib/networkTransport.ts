'use client';

/**
 * networkTransport.ts
 * Dual-backend transport for Bid Wars multiplayer:
 *  - Socket.io mode when a dedicated Node.js socket server URL is provided
 *  - Built-in Vercel HTTP polling mode (/api/multiplayer) when hosted purely on Vercel
 */

import { io, Socket } from 'socket.io-client';
import type { GameState, JoinRoomPayload, MultiplayerRoomState } from '@/src/types/game';

export type TransportState = 'idle' | 'connecting' | 'connected' | 'error';
export type TransportMode = 'socket' | 'http';

type StateUpdateCallback = (state: GameState) => void;
type RoomUpdateCallback = (room: MultiplayerRoomState) => void;
type ErrorCallback = (message: string) => void;
type ConnectCallback = () => void;
type DisconnectCallback = (reason: string) => void;

class NetworkTransport {
  private socket: Socket | null = null;
  private mode: TransportMode = 'http';
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private _state: TransportState = 'idle';
  private _playerId: string | null = null;
  private _roomCode: string | null = null;

  private onStateUpdateCb: StateUpdateCallback | null = null;
  private onRoomUpdateCb: RoomUpdateCallback | null = null;
  private onErrorCb: ErrorCallback | null = null;
  private onConnectCb: ConnectCallback | null = null;
  private onDisconnectCb: DisconnectCallback | null = null;

  get transportState(): TransportState { return this._state; }
  get playerId(): string | null { return this._playerId; }
  get roomCode(): string | null { return this._roomCode; }
  get isConnected(): boolean { return this._state === 'connected'; }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  connect(socketUrl: string, path = '/socket.io'): Promise<void> {
    if (this._state === 'connected') return Promise.resolve();

    // Built-in Vercel /api/multiplayer mode (zero external Node.js server required)
    if (!socketUrl || socketUrl === 'vercel') {
      this.mode = 'http';
      this._state = 'connected';
      this.onConnectCb?.();
      return Promise.resolve();
    }

    this.mode = 'socket';
    if (this.socket?.connected) return Promise.resolve();

    return new Promise((resolve, reject) => {
      this._state = 'connecting';

      this.socket = io(socketUrl, {
        path,
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10_000,
      });

      this.socket.once('connect', () => {
        this._state = 'connected';
        this._playerId = this.socket!.id ?? null;
        this.attachListeners();
        this.onConnectCb?.();
        resolve();
      });

      this.socket.once('connect_error', (err) => {
        this._state = 'error';
        reject(err);
      });
    });
  }

  disconnect(): void {
    this.stopPolling();
    this.socket?.disconnect();
    this.socket = null;
    this._state = 'idle';
    this._playerId = null;
    this._roomCode = null;
  }

  // ── Room actions ──────────────────────────────────────────────────────────

  async createRoom(payload: JoinRoomPayload): Promise<{ roomCode: string; playerId: string }> {
    if (this.mode === 'http') {
      const res = await this.httpAction('create', payload);
      this._roomCode = res.roomCode;
      this._playerId = res.playerId;
      this.startPolling();
      return { roomCode: res.roomCode, playerId: res.playerId };
    }
    return this.emit('room:create', payload);
  }

  async joinRoom(roomCode: string, payload: JoinRoomPayload): Promise<{ roomCode: string; playerId: string }> {
    if (this.mode === 'http') {
      const res = await this.httpAction('join', { roomCode, ...payload });
      this._roomCode = res.roomCode;
      this._playerId = res.playerId;
      this.startPolling();
      return { roomCode: res.roomCode, playerId: res.playerId };
    }
    return this.emit('room:join', { roomCode, ...payload });
  }

  leaveRoom(): void {
    if (this.mode === 'http') {
      this.stopPolling();
      if (this._roomCode && this._playerId) {
        void this.httpAction('leave', {
          roomCode: this._roomCode,
          playerId: this._playerId,
        }).catch(() => {});
      }
      this._roomCode = null;
      return;
    }
    this.socket?.emit('room:leave');
    this._roomCode = null;
  }

  setReady(ready: boolean): void {
    if (this.mode === 'http') {
      void this.httpAction('ready', { ready }).catch((e) =>
        this.onErrorCb?.((e as Error).message)
      );
      return;
    }
    this.socket?.emit('room:ready', { ready });
  }

  startGame(): void {
    if (this.mode === 'http') {
      void this.httpAction('start').catch((e) =>
        this.onErrorCb?.((e as Error).message)
      );
      return;
    }
    this.socket?.emit('room:start');
  }

  toggleBots(enabled: boolean): void {
    if (this.mode === 'http') {
      void this.httpAction('toggleBots', { enabled }).catch((e) =>
        this.onErrorCb?.((e as Error).message)
      );
      return;
    }
    this.socket?.emit('room:toggleBots', { enabled });
  }

  // ── Game actions ──────────────────────────────────────────────────────────

  placeBid(amount: number): void {
    if (this.mode === 'http') {
      void this.httpAction('bid', { amount }).catch((e) =>
        this.onErrorCb?.((e as Error).message)
      );
      return;
    }
    this.socket?.emit('game:bid', { amount });
  }

  passRound(): void {
    if (this.mode === 'http') {
      void this.httpAction('pass').catch((e) =>
        this.onErrorCb?.((e as Error).message)
      );
      return;
    }
    this.socket?.emit('game:pass');
  }

  // ── Subscriptions ─────────────────────────────────────────────────────────

  onStateUpdate(cb: StateUpdateCallback): () => void {
    this.onStateUpdateCb = cb;
    return () => { this.onStateUpdateCb = null; };
  }

  onRoomUpdate(cb: RoomUpdateCallback): () => void {
    this.onRoomUpdateCb = cb;
    return () => { this.onRoomUpdateCb = null; };
  }

  onError(cb: ErrorCallback): () => void {
    this.onErrorCb = cb;
    return () => { this.onErrorCb = null; };
  }

  onConnect(cb: ConnectCallback): () => void {
    this.onConnectCb = cb;
    return () => { this.onConnectCb = null; };
  }

  onDisconnect(cb: DisconnectCallback): () => void {
    this.onDisconnectCb = cb;
    return () => { this.onDisconnectCb = null; };
  }

  // ── HTTP Polling helpers (Vercel mode) ────────────────────────────────────

  private async httpAction(
    action: string,
    extra: Record<string, unknown> | JoinRoomPayload = {}
  ): Promise<{ roomCode: string; playerId: string; state?: GameState }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    let res: Response;
    try {
      res = await fetch('/api/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action,
          roomCode: this._roomCode ?? undefined,
          playerId: this._playerId ?? undefined,
          ...extra,
        }),
      });
    } finally {
      clearTimeout(timer);
    }

    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      roomCode?: string;
      playerId?: string;
      state?: GameState;
    };

    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }

    if (data.state) {
      this.onStateUpdateCb?.(data.state);
    }

    return {
      roomCode: data.roomCode || this._roomCode || '',
      playerId: data.playerId || this._playerId || '',
      state: data.state,
    };
  }

  private startPolling(): void {
    this.stopPolling();
    let consecutive404s = 0;
    this.pollTimer = setInterval(async () => {
      if (!this._roomCode || !this._playerId) return;
      try {
        const res = await fetch(
          `/api/multiplayer?roomCode=${encodeURIComponent(this._roomCode)}&playerId=${encodeURIComponent(this._playerId)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (res.status === 404) {
          consecutive404s += 1;
          if (consecutive404s >= 3) {
            this.stopPolling();
            this.onErrorCb?.(
              'Room state was lost on serverless instance switch. Connect free Upstash Redis in Vercel Storage for persistent rooms.'
            );
          }
          return;
        }
        consecutive404s = 0;
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; state?: GameState };
        if (data.ok && data.state) {
          this.onStateUpdateCb?.(data.state);
        }
      } catch {
        // Ignore transient network hiccups during polling
      }
    }, 900);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  // ── Socket.io helpers ─────────────────────────────────────────────────────

  private attachListeners(): void {
    if (!this.socket) return;

    this.socket.on('game:state', (state: GameState) => {
      this.onStateUpdateCb?.(state);
    });

    this.socket.on('room:state', (room: MultiplayerRoomState) => {
      this._roomCode = room.roomCode;
      this.onRoomUpdateCb?.(room);
    });

    this.socket.on('error', (msg: string) => {
      this.onErrorCb?.(msg);
    });

    this.socket.on('disconnect', (reason: string) => {
      this._state = 'idle';
      this.onDisconnectCb?.(reason);
    });

    this.socket.on('reconnect', () => {
      this._state = 'connected';
      this._playerId = this.socket!.id ?? null;
      this.onConnectCb?.();
    });
  }

  private emit<T>(event: string, payload?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Socket not connected'));
        return;
      }
      // Server acks return { ok, ...data } or { ok: false, error }
      this.socket.emit(event, payload, (response: Record<string, unknown>) => {
        if (!response || response.ok === false) {
          reject(new Error((response?.error as string) || 'Server error'));
        } else {
          resolve(response as T);
        }
      });
    });
  }
}

/** Singleton transport — import this everywhere in the client */
export const transport = new NetworkTransport();
