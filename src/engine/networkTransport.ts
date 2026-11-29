'use client';

import { io, Socket } from 'socket.io-client';
import { NetworkEvent, GameState } from '@/src/types/game';

/**
 * Authoritative Socket.io multiplayer transport adapter.
 * When `NEXT_PUBLIC_SOCKET_URL` is configured, rooms sync through the server;
 * otherwise the game runs in local authoritative mode with simulated opponents.
 */
export class MultiplayerTransport {
  private socket: Socket | null = null;

  public connect(
    serverUrl: string,
    roomCode: string,
    onStateSync: (state: Partial<GameState>) => void
  ) {
    if (this.socket) {
      this.socket.disconnect();
    }
    this.socket = io(serverUrl, {
      query: { roomCode },
      transports: ['websocket'],
    });

    this.socket.on('game:state', (serverState: Partial<GameState>) => {
      onStateSync(serverState);
    });
  }

  public emitEvent(event: NetworkEvent) {
    if (this.socket?.connected) {
      this.socket.emit('game:event', event);
    }
  }

  public disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const multiplayerTransport = new MultiplayerTransport();
