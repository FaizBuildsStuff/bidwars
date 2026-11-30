import { NextRequest, NextResponse } from 'next/server';
import {
  createVercelRoom,
  handlePassRound,
  handlePlaceBid,
  loadRoom,
  migrateHostIfNeeded,
  projectStateForPlayer,
  saveRoom,
  startVercelRoomGame,
  syncRoomClock,
} from '@/src/lib/vercelRoomEngine';
import { CharacterArchetype } from '@/src/types/game';

const ARCHETYPES: CharacterArchetype[] = [
  'tophat',
  'crimson',
  'keffiyeh',
  'suspenders',
  'lady',
  'banker',
  'detective',
  'baron',
];

function noCacheJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}

export async function GET(req: NextRequest) {
  const roomCode = req.nextUrl.searchParams.get('roomCode') || '';
  const playerId = req.nextUrl.searchParams.get('playerId') || '';

  const room = await loadRoom(roomCode);
  if (!room) {
    return noCacheJson({ ok: false, error: 'Room not found.' }, 404);
  }

  const player = room.players.find((p) => p.id === playerId);
  if (player) {
    player.lastSeenAt = Date.now();
    player.isConnected = true;
  }

  const changed = syncRoomClock(room);
  if (changed || player) {
    await saveRoom(room);
  }

  return noCacheJson({
    ok: true,
    state: projectStateForPlayer(room, playerId),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action: 'create' | 'join' | 'ready' | 'toggleBots' | 'start' | 'bid' | 'pass' | 'leave';
      roomCode?: string;
      playerId?: string;
      name?: string;
      avatarUrl?: string;
      discordUserId?: string;
      isDiscordActivity?: boolean;
      amount?: number;
    };

    const action = body.action;
    const playerId =
      body.playerId ||
      (body.discordUserId ? `discord-${body.discordUserId}` : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);

    if (action === 'create') {
      const room = createVercelRoom({
        playerId,
        name: body.name || 'Host',
        avatarUrl: body.avatarUrl ?? null,
        discordUserId: body.discordUserId ?? null,
      });
      await saveRoom(room);
      return noCacheJson({
        ok: true,
        roomCode: room.code,
        playerId,
        state: projectStateForPlayer(room, playerId),
      });
    }

    const rawCode = String(body.roomCode || '').trim().toUpperCase();
    let room = await loadRoom(rawCode);

    if (action === 'join') {
      // Auto-create Discord Activity room if first player arrives
      if (!room && body.isDiscordActivity && rawCode) {
        room = createVercelRoom(
          {
            playerId,
            name: body.name || 'Discord Bidder',
            avatarUrl: body.avatarUrl ?? null,
            discordUserId: body.discordUserId ?? null,
          },
          { roomCode: rawCode, isDiscordActivity: true }
        );
        await saveRoom(room);
        return noCacheJson({
          ok: true,
          roomCode: room.code,
          playerId,
          state: projectStateForPlayer(room, playerId),
        });
      }

      if (!room) {
        return noCacheJson({ ok: false, error: 'Room not found.' }, 404);
      }

      const existing = room.players.find((p) => p.id === playerId);
      if (existing) {
        existing.isConnected = true;
        existing.lastSeenAt = Date.now();
        if (body.name) existing.name = body.name;
        if (body.avatarUrl) existing.avatarUrl = body.avatarUrl;
        migrateHostIfNeeded(room);
        await saveRoom(room);
        return noCacheJson({
          ok: true,
          roomCode: room.code,
          playerId,
          state: projectStateForPlayer(room, playerId),
        });
      }

      if (room.phase !== 'LOBBY') {
        return noCacheJson({ ok: false, error: 'Match already in progress.' }, 400);
      }
      if (room.players.length >= 8) {
        return noCacheJson({ ok: false, error: 'Room is full (max 8 players).' }, 400);
      }

      const seatIndex = room.players.length;
      room.players.push({
        id: playerId,
        name: body.name || `Bidder ${seatIndex + 1}`,
        avatarUrl: body.avatarUrl ?? null,
        discordUserId: body.discordUserId ?? null,
        isHuman: true,
        isHost: false,
        isReady: false,
        isConnected: true,
        isBot: false,
        archetype: ARCHETYPES[seatIndex % ARCHETYPES.length],
        seatIndex,
        cash: 10_000,
        hasPassed: false,
        inventory: [],
        privateClues: [],
        lastBidAt: 0,
        lastSeenAt: Date.now(),
      });

      syncRoomClock(room);
      migrateHostIfNeeded(room);
      await saveRoom(room);
      return noCacheJson({
        ok: true,
        roomCode: room.code,
        playerId,
        state: projectStateForPlayer(room, playerId),
      });
    }

    if (!room) {
      return noCacheJson({ ok: false, error: 'Room not found.' }, 404);
    }

    syncRoomClock(room);

    const player = room.players.find((p) => p.id === playerId);
    if (player) {
      player.lastSeenAt = Date.now();
      player.isConnected = true;
    }

    if (action === 'ready') {
      if (player) player.isReady = !player.isReady;
    } else if (action === 'toggleBots') {
      if (player?.isHost && room.phase === 'LOBBY') {
        room.fillWithBots = !room.fillWithBots;
      }
    } else if (action === 'start') {
      if (!player?.isHost) {
        return noCacheJson({ ok: false, error: 'Only the host can start.' }, 403);
      }
      const res = startVercelRoomGame(room);
      if (!res.ok) {
        return noCacheJson({ ok: false, error: res.error }, 400);
      }
    } else if (action === 'bid') {
      handlePlaceBid(room, playerId, Number(body.amount));
    } else if (action === 'pass') {
      handlePassRound(room, playerId);
    } else if (action === 'leave') {
      if (room.phase === 'LOBBY') {
        room.players = room.players.filter((p) => p.id !== playerId);
        room.players.forEach((p, idx) => {
          p.seatIndex = idx;
        });
      } else if (player) {
        player.isConnected = false;
      }
      migrateHostIfNeeded(room);
    }

    await saveRoom(room);
    return noCacheJson({
      ok: true,
      roomCode: room.code,
      playerId,
      state: projectStateForPlayer(room, playerId),
    });
  } catch (err) {
    console.error('[api/multiplayer] error:', err);
    return noCacheJson({ ok: false, error: 'Internal server error' }, 500);
  }
}
