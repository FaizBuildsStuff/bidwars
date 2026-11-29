'use client';

/**
 * networkTransport.ts
 * Socket.io client wrapper for Bid Wars multiplayer.
 * Runs only in the browser. All game logic remains server-authoritative
 * when in multiplayer mode.
 */

import { io, Socket } from 'socket.io-client';
import type { GameState, JoinRoomPayload, MultiplayerRoomState } from '@/src/types/game';

export type TransportState = 'idle' | 'connecting' | 'connected' | 'error';

type StateUpdateCallback = (state: GameState) => void;
type RoomUpdateCallback = (room: MultiplayerRoomState) => void;
type ErrorCallback = (message: string) => void;
type ConnectCallback = () => void;
type DisconnectCallback = (reason: string) => void;

class NetworkTransport {
  private socket: Socket | null = null;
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
    this.socket?.disconnect();
    this.socket = null;
    this._state = 'idle';
    this._playerId = null;
    this._roomCode = null;
  }

  // ── Room actions ──────────────────────────────────────────────────────────

  createRoom(payload: JoinRoomPayload): Promise<{ roomCode: string; playerId: string }> {
    return this.emit('room:create', payload);
  }

  joinRoom(roomCode: string, payload: JoinRoomPayload): Promise<{ roomCode: string; playerId: string }> {
    return this.emit('room:join', { roomCode, ...payload });
  }

  leaveRoom(): void {
    this.socket?.emit('room:leave');
    this._roomCode = null;
  }

  setReady(ready: boolean): void {
    this.socket?.emit('room:ready', { ready });
  }

  startGame(): void {
    this.socket?.emit('room:start');
  }

  toggleBots(enabled: boolean): void {
    this.socket?.emit('room:toggleBots', { enabled });
  }

  // ── Game actions ──────────────────────────────────────────────────────────

  placeBid(amount: number): void {
    this.socket?.emit('game:bid', { amount });
  }

  passRound(): void {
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

  // ── Private helpers ───────────────────────────────────────────────────────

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
