import {
  AuctionItem,
  BidRecord,
  CharacterArchetype,
  GamePhase,
  Player,
  RoundResult,
} from '@/src/types/game';
import { BOT_ROSTER, selectRoundItems } from '@/src/engine/auctionCatalog';
import { evaluateBotDecision } from '@/src/engine/botAI';

const STARTING_CASH = 10_000;
const TOTAL_ROUNDS = 10;
const ROUND_DURATION_SEC = 20;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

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

export interface ServerPlayer extends Player {
  isHost: boolean;
  isReady: boolean;
  isBot?: boolean;
  avatarUrl?: string | null;
  discordUserId?: string | null;
  lastSeenAt: number;
}

export interface VercelRoom {
  code: string;
  isDiscordActivity: boolean;
  fillWithBots: boolean;
  phase: GamePhase;
  currentRound: number;
  totalRounds: number;
  roundDurationSec: number;
  items: AuctionItem[];
  players: ServerPlayer[];
  currentBid: number;
  highestBidderId: string | null;
  bidHistory: BidRecord[];
  roundHistory: RoundResult[];
  timeLeft: number;
  maxTime: number;
  gavelSwingCount: number;
  auctioneerMessage: string;
  lastTickAt: number;
  updatedAt: number;
}

// Persist across hot reloads & warm serverless invocations
const globalStore = globalThis as unknown as {
  __bidWarsVercelRooms?: Map<string, VercelRoom>;
};
if (!globalStore.__bidWarsVercelRooms) {
  globalStore.__bidWarsVercelRooms = new Map<string, VercelRoom>();
}
const rooms = globalStore.__bidWarsVercelRooms;

// Optional Upstash / Vercel KV REST persistence (works with zero config if unset)
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export async function loadRoom(rawCode: string): Promise<VercelRoom | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;

  if (KV_URL && KV_TOKEN) {
    try {
      const res = await fetch(`${KV_URL}/get/bidwars:room:${encodeURIComponent(code)}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | null };
        if (json.result) {
          const parsed = JSON.parse(json.result) as VercelRoom;
          rooms.set(code, parsed);
          return parsed;
        }
      }
    } catch {
      // Fallback to in-memory map
    }
  }

  return rooms.get(code) ?? null;
}

export async function saveRoom(room: VercelRoom): Promise<void> {
  room.updatedAt = Date.now();
  rooms.set(room.code, room);

  // Clean up expired rooms
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [k, r] of rooms.entries()) {
    if (r.updatedAt < cutoff) rooms.delete(k);
  }

  if (KV_URL && KV_TOKEN) {
    try {
      await fetch(`${KV_URL}/set/bidwars:room:${encodeURIComponent(room.code)}?EX=7200`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${KV_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(room),
      });
    } catch {
      // Non-fatal fallback
    }
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function assignPrivateClues(players: ServerPlayer[], item: AuctionItem): ServerPlayer[] {
  const pool = [...item.cluePool].sort(() => Math.random() - 0.5);
  return players.map((p, idx) => {
    const clueA = pool[idx % pool.length];
    const clueB = pool[(idx + 2) % pool.length];
    return {
      ...p,
      hasPassed: false,
      privateClues: clueA.id === clueB.id ? [clueA] : [clueA, clueB],
    };
  });
}

export function createVercelRoom(
  host: { playerId: string; name: string; avatarUrl?: string | null; discordUserId?: string | null },
  options: { roomCode?: string; isDiscordActivity?: boolean } = {}
): VercelRoom {
  const code = (options.roomCode || generateRoomCode()).trim().toUpperCase();
  const now = Date.now();
  const room: VercelRoom = {
    code,
    isDiscordActivity: Boolean(options.isDiscordActivity),
    fillWithBots: false,
    phase: 'LOBBY',
    currentRound: 1,
    totalRounds: TOTAL_ROUNDS,
    roundDurationSec: ROUND_DURATION_SEC,
    items: selectRoundItems(TOTAL_ROUNDS),
    players: [
      {
        id: host.playerId,
        name: host.name || 'Host',
        avatarUrl: host.avatarUrl ?? null,
        discordUserId: host.discordUserId ?? null,
        isHuman: true,
        isHost: true,
        isReady: true,
        isConnected: true,
        isBot: false,
        archetype: ARCHETYPES[0],
        seatIndex: 0,
        cash: STARTING_CASH,
        hasPassed: false,
        inventory: [],
        privateClues: [],
        lastBidAt: 0,
        lastSeenAt: now,
      },
    ],
    currentBid: 0,
    highestBidderId: null,
    bidHistory: [],
    roundHistory: [],
    timeLeft: ROUND_DURATION_SEC,
    maxTime: ROUND_DURATION_SEC,
    gavelSwingCount: 0,
    auctioneerMessage: 'Waiting for bidders in the Grand Salon...',
    lastTickAt: now,
    updatedAt: now,
  };
  rooms.set(code, room);
  return room;
}

export function migrateHostIfNeeded(room: VercelRoom): void {
  const hasConnectedHost = room.players.some((p) => p.isHost && p.isConnected);
  if (hasConnectedHost) return;
  for (const p of room.players) p.isHost = false;
  const nextHost =
    room.players.find((p) => p.isHuman && p.isConnected) || room.players.find((p) => p.isHuman);
  if (nextHost) {
    nextHost.isHost = true;
    nextHost.isReady = true;
  }
}

export function handlePlaceBid(room: VercelRoom, playerId: string, amount: number): boolean {
  if (room.phase !== 'BIDDING' && room.phase !== 'GOING_ONCE') return false;
  const player = room.players.find((p) => p.id === playerId);
  if (!player || player.hasPassed) return false;
  if (room.highestBidderId === playerId) return false;

  const currentItem = room.items[room.currentRound - 1];
  const minRequired =
    room.highestBidderId === null ? currentItem.startingBid : room.currentBid + 50;

  if (amount < minRequired || amount > player.cash) return false;

  const now = Date.now();
  player.lastBidAt = now;
  room.phase = 'BIDDING';
  room.currentBid = amount;
  room.highestBidderId = player.id;
  room.timeLeft = Math.max(room.timeLeft, 6);
  room.auctioneerMessage = `$${amount.toLocaleString()} from ${player.name}! Do I hear more?`;
  room.bidHistory = [
    {
      id: `bid-${now}-${Math.random().toString(36).slice(2, 6)}`,
      round: room.currentRound,
      playerId: player.id,
      playerName: player.name,
      amount,
      timestamp: now,
    },
    ...room.bidHistory,
  ];
  return true;
}

export function handlePassRound(room: VercelRoom, playerId: string): void {
  if (room.phase !== 'BIDDING' && room.phase !== 'GOING_ONCE') return;
  if (room.highestBidderId === playerId) return;

  const player = room.players.find((p) => p.id === playerId);
  if (!player || player.hasPassed) return;
  player.hasPassed = true;

  const activeBidders = room.players.filter(
    (p) => !p.hasPassed && p.id !== room.highestBidderId
  );

  if (activeBidders.length === 0 && room.highestBidderId) {
    room.phase = 'GOING_ONCE';
    room.timeLeft = 2;
    room.gavelSwingCount += 1;
    room.auctioneerMessage = 'All others pass! Going once, going twice...';
  } else if (room.players.every((p) => p.hasPassed) && !room.highestBidderId) {
    room.phase = 'SOLD';
    room.timeLeft = 2;
    room.gavelSwingCount += 1;
    room.auctioneerMessage = 'No takers! Passing this lot.';
  }
}

function advanceRoomPhase(room: VercelRoom): void {
  const currentItem = room.items[room.currentRound - 1];

  if (room.phase === 'INTRO') {
    room.phase = 'BIDDING';
    room.timeLeft = room.roundDurationSec;
    room.gavelSwingCount += 1;
    room.auctioneerMessage = `Bidding is OPEN for ${currentItem.name} at $${currentItem.startingBid.toLocaleString()}!`;
    return;
  }

  if (room.phase === 'BIDDING' || room.phase === 'GOING_ONCE') {
    const winner = room.players.find((p) => p.id === room.highestBidderId) ?? null;
    room.phase = 'SOLD';
    room.timeLeft = 3;
    room.gavelSwingCount += 2;
    room.auctioneerMessage = winner
      ? `SOLD to ${winner.name} for $${room.currentBid.toLocaleString()}!`
      : `Lot #${room.currentRound} goes UNSOLD.`;
    return;
  }

  if (room.phase === 'SOLD') {
    const winner = room.players.find((p) => p.id === room.highestBidderId) ?? null;
    const paidPrice = winner ? room.currentBid : 0;
    const profit = winner ? currentItem.actualValue - paidPrice : 0;

    const roundResult: RoundResult = {
      round: room.currentRound,
      item: currentItem,
      winnerId: winner?.id ?? null,
      winnerName: winner?.name ?? null,
      winningBid: paidPrice,
      actualValue: currentItem.actualValue,
      profit,
    };

    if (winner) {
      winner.cash = winner.cash - paidPrice + currentItem.actualValue;
      winner.inventory = [
        ...winner.inventory,
        {
          round: room.currentRound,
          item: currentItem,
          paidPrice,
          actualValue: currentItem.actualValue,
          profit,
        },
      ];
    }

    room.roundHistory = [...room.roundHistory, roundResult];
    room.phase = 'REVEAL';
    room.timeLeft = 5;
    room.auctioneerMessage = `True Appraisal: $${currentItem.actualValue.toLocaleString()} (${currentItem.authenticity.toUpperCase()})`;
    return;
  }

  if (room.phase === 'REVEAL') {
    if (room.currentRound >= room.totalRounds) {
      room.phase = 'GAME_OVER';
      room.timeLeft = 0;
      room.auctioneerMessage = 'The Grand Auction has concluded! Behold the final standings.';
      return;
    }

    room.currentRound += 1;
    const nextItem = room.items[room.currentRound - 1];
    room.players = assignPrivateClues(room.players, nextItem);
    room.phase = 'INTRO';
    room.currentBid = nextItem.startingBid;
    room.highestBidderId = null;
    room.bidHistory = [];
    room.timeLeft = 8;
    room.auctioneerMessage = `Presenting Lot #${room.currentRound}: ${nextItem.name} — Opening at $${nextItem.startingBid.toLocaleString()}!`;
  }
}

/**
 * Advances the room's clock deterministically based on elapsed wall-clock seconds.
 * Eliminates the need for a background setInterval process on serverless hosts like Vercel.
 */
export function syncRoomClock(room: VercelRoom): boolean {
  const now = Date.now();
  let changed = false;

  // Mark stale players disconnected & migrate host even while in LOBBY
  for (const p of room.players) {
    if (p.isHuman && p.isConnected && now - p.lastSeenAt > 15_000) {
      p.isConnected = false;
      changed = true;
    }
  }
  if (changed) {
    migrateHostIfNeeded(room);
  }

  if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') {
    room.lastTickAt = now;
    return changed;
  }

  const elapsedSec = Math.min(10, Math.floor((now - room.lastTickAt) / 1000));
  if (elapsedSec < 1) return changed;

  for (let step = 0; step < elapsedSec; step++) {
    const currentPhase = room.phase as GamePhase;
    if (currentPhase === 'LOBBY' || currentPhase === 'GAME_OVER') break;

    if (room.timeLeft <= 1) {
      advanceRoomPhase(room);
    } else {
      room.timeLeft -= 1;

      if (room.phase === 'BIDDING' || room.phase === 'GOING_ONCE') {
        if (room.timeLeft === 3 && room.phase === 'BIDDING') {
          room.phase = 'GOING_ONCE';
          room.gavelSwingCount += 1;
          room.auctioneerMessage = room.highestBidderId
            ? `Going once at $${room.currentBid.toLocaleString()}...`
            : 'Final call for an opening bid!';
        }

        const currentItem = room.items[room.currentRound - 1];
        const bots = room.players.filter((p) => !p.isHuman && !p.hasPassed);
        for (const bot of bots) {
          const decision = evaluateBotDecision(
            bot,
            currentItem,
            room.currentBid,
            room.highestBidderId,
            room.timeLeft,
            room.currentRound,
            room.totalRounds
          );
          if (decision.action === 'bid') {
            handlePlaceBid(room, bot.id, decision.amount);
            break;
          } else if (decision.action === 'pass') {
            handlePassRound(room, bot.id);
          }
        }
      }
    }
  }

  room.lastTickAt += elapsedSec * 1000;
  // Mark stale players disconnected if unseen for > 15s
  for (const p of room.players) {
    if (p.isHuman && now - p.lastSeenAt > 15_000) {
      p.isConnected = false;
    }
  }
  return true;
}

export function startVercelRoomGame(room: VercelRoom): { ok: boolean; error?: string } {
  if (room.phase !== 'LOBBY') return { ok: false, error: 'Match already started.' };

  if (room.fillWithBots) {
    const targetCount = Math.max(4, room.players.length);
    let botIdx = 0;
    while (room.players.length < targetCount && room.players.length < 8) {
      const template = BOT_ROSTER[botIdx % BOT_ROSTER.length];
      const seatIndex = room.players.length;
      room.players.push({
        id: `bot-${seatIndex}`,
        name: template.name,
        avatarUrl: null,
        discordUserId: null,
        isHuman: false,
        isHost: false,
        isReady: true,
        isConnected: true,
        isBot: true,
        archetype: template.archetype,
        personality: template.personality,
        seatIndex,
        cash: STARTING_CASH,
        hasPassed: false,
        inventory: [],
        privateClues: [],
        lastBidAt: 0,
        lastSeenAt: Date.now(),
      });
      botIdx++;
    }
  }

  if (room.players.length < 2) {
    return { ok: false, error: 'Need at least 2 bidders (or enable Fill with Bots).' };
  }

  room.items = selectRoundItems(TOTAL_ROUNDS);
  const firstItem = room.items[0];
  room.players = assignPrivateClues(room.players, firstItem);
  room.currentRound = 1;
  room.phase = 'INTRO';
  room.currentBid = firstItem.startingBid;
  room.highestBidderId = null;
  room.bidHistory = [];
  room.roundHistory = [];
  room.timeLeft = 8;
  room.lastTickAt = Date.now();
  room.auctioneerMessage = `Presenting Lot #1: ${firstItem.name} — Opening at $${firstItem.startingBid.toLocaleString()}!`;

  return { ok: true };
}

export function projectStateForPlayer(room: VercelRoom, targetPlayerId: string) {
  const revealCurrent = room.phase === 'REVEAL' || room.phase === 'GAME_OVER';

  const sanitizedItems = room.items.map((item, idx) => {
    const isPast = idx + 1 < room.currentRound;
    const isCurrentRevealed = idx + 1 === room.currentRound && revealCurrent;
    const canSeeSecret = isPast || isCurrentRevealed;

    return {
      id: item.id,
      name: item.name,
      era: item.era,
      description: item.description,
      category: item.category,
      startingBid: item.startingBid,
      estimatedMin: item.estimatedMin,
      estimatedMax: item.estimatedMax,
      accentColor: item.accentColor,
      actualValue: canSeeSecret ? item.actualValue : 0,
      authenticity: canSeeSecret ? item.authenticity : ('genuine' as const),
      revealNote: canSeeSecret ? item.revealNote : '',
      cluePool: [],
    };
  });

  const sanitizedPlayers = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    isHuman: p.isHuman,
    isHost: p.isHost,
    isReady: p.isReady,
    isConnected: p.isConnected,
    isBot: p.isBot,
    avatarUrl: p.avatarUrl,
    discordUserId: p.discordUserId,
    archetype: p.archetype,
    seatIndex: p.seatIndex,
    cash: p.cash,
    hasPassed: p.hasPassed,
    inventory: p.inventory,
    privateClues: p.id === targetPlayerId ? p.privateClues : [],
    lastBidAt: p.lastBidAt,
  }));

  return {
    phase: room.phase,
    roomCode: room.code,
    fillWithBots: room.fillWithBots,
    currentRound: room.currentRound,
    items: sanitizedItems,
    players: sanitizedPlayers,
    currentBid: room.currentBid,
    highestBidderId: room.highestBidderId,
    bidHistory: room.bidHistory,
    roundHistory: room.roundHistory,
    timeLeft: room.timeLeft,
    maxTime: room.maxTime,
    gavelSwingCount: room.gavelSwingCount,
    auctioneerMessage: room.auctioneerMessage,
  };
}
