require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const { BOT_ROSTER, ARCHETYPES, selectRoundItems, evaluateBotDecision } = require('./catalog');

const PORT = Number(process.env.SOCKET_PORT || process.env.PORT || 4000);
const STARTING_CASH = 10_000;
const TOTAL_ROUNDS = 10;
const ROUND_DURATION_SEC = 20;

const app = express();
app.use(cors());
app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function assignPrivateClues(players, item) {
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

function createRoom(roomCode, hostPlayer, options = {}) {
  const room = {
    code: roomCode,
    isDiscordActivity: Boolean(options.isDiscordActivity),
    fillWithBots: Boolean(options.fillWithBots),
    phase: 'LOBBY',
    currentRound: 1,
    totalRounds: TOTAL_ROUNDS,
    roundDurationSec: ROUND_DURATION_SEC,
    items: selectRoundItems(TOTAL_ROUNDS),
    players: [
      {
        id: hostPlayer.playerId,
        socketId: hostPlayer.socketId,
        name: hostPlayer.name || 'Host',
        avatarUrl: hostPlayer.avatarUrl || null,
        discordUserId: hostPlayer.discordUserId || null,
        isHuman: true,
        isHost: true,
        isReady: true,
        isConnected: true,
        archetype: ARCHETYPES[0],
        seatIndex: 0,
        cash: STARTING_CASH,
        hasPassed: false,
        inventory: [],
        privateClues: [],
        lastBidAt: 0,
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
    timerHandle: null,
  };
  rooms.set(roomCode, room);
  return room;
}

/**
 * Strips hidden server-side values (`actualValue`, `revealNote`, `authenticity`, `cluePool`)
 * and other players' `privateClues` before sending state to a specific player socket.
 */
function projectStateForPlayer(room, targetPlayerId) {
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
      authenticity: canSeeSecret ? item.authenticity : 'genuine',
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

function broadcastRoom(room) {
  for (const player of room.players) {
    if (player.isHuman && player.isConnected && player.socketId) {
      io.to(player.socketId).emit('game:state', projectStateForPlayer(room, player.id));
    }
  }
}

function migrateHostIfNeeded(room) {
  const hasConnectedHost = room.players.some((p) => p.isHost && p.isConnected);
  if (hasConnectedHost) return;

  for (const p of room.players) {
    p.isHost = false;
  }
  const nextHost = room.players.find((p) => p.isHuman && p.isConnected) || room.players.find((p) => p.isHuman);
  if (nextHost) {
    nextHost.isHost = true;
    nextHost.isReady = true;
  }
}

function handlePlaceBid(room, playerId, amount) {
  if (room.phase !== 'BIDDING' && room.phase !== 'GOING_ONCE') return false;
  const player = room.players.find((p) => p.id === playerId);
  if (!player || player.hasPassed || room.highestBidderId === playerId) return false;

  const currentItem = room.items[room.currentRound - 1];
  const minRequired =
    room.highestBidderId === null ? currentItem.startingBid : room.currentBid + 50;

  if (typeof amount !== 'number' || !Number.isFinite(amount)) return false;
  if (amount < minRequired || amount > player.cash) return false;

  room.phase = 'BIDDING';
  room.currentBid = Math.round(amount);
  room.highestBidderId = player.id;
  room.timeLeft = Math.max(room.timeLeft, 6);
  room.auctioneerMessage = `$${room.currentBid.toLocaleString()} from ${player.name}! Do I hear more?`;
  player.lastBidAt = Date.now();
  room.bidHistory = [
    {
      id: `bid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      round: room.currentRound,
      playerId: player.id,
      playerName: player.name,
      amount: room.currentBid,
      timestamp: Date.now(),
    },
    ...room.bidHistory,
  ];

  broadcastRoom(room);
  return true;
}

function handlePassRound(room, playerId) {
  if (room.phase !== 'BIDDING' && room.phase !== 'GOING_ONCE') return;
  if (room.highestBidderId === playerId) return;

  const target = room.players.find((p) => p.id === playerId);
  if (!target || target.hasPassed) return;
  target.hasPassed = true;

  const activeBidders = room.players.filter((p) => !p.hasPassed && p.id !== room.highestBidderId);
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

  broadcastRoom(room);
}

function advanceRoomPhase(room) {
  const currentItem = room.items[room.currentRound - 1];

  if (room.phase === 'INTRO') {
    room.phase = 'BIDDING';
    room.timeLeft = room.roundDurationSec;
    room.gavelSwingCount += 1;
    room.auctioneerMessage = `Bidding is OPEN for ${currentItem.name} at $${currentItem.startingBid.toLocaleString()}!`;
    broadcastRoom(room);
    return;
  }

  if (room.phase === 'BIDDING' || room.phase === 'GOING_ONCE') {
    const winner = room.players.find((p) => p.id === room.highestBidderId) || null;
    room.phase = 'SOLD';
    room.timeLeft = 3;
    room.gavelSwingCount += 2;
    room.auctioneerMessage = winner
      ? `SOLD to ${winner.name} for $${room.currentBid.toLocaleString()}!`
      : `Lot #${room.currentRound} goes UNSOLD.`;
    broadcastRoom(room);
    return;
  }

  if (room.phase === 'SOLD') {
    const winner = room.players.find((p) => p.id === room.highestBidderId) || null;
    const paidPrice = winner ? room.currentBid : 0;
    const profit = winner ? currentItem.actualValue - paidPrice : 0;

    if (winner) {
      winner.cash = winner.cash - paidPrice + currentItem.actualValue;
      winner.inventory.push({
        round: room.currentRound,
        item: currentItem,
        paidPrice,
        actualValue: currentItem.actualValue,
        profit,
      });
    }

    room.roundHistory.push({
      round: room.currentRound,
      item: currentItem,
      winnerId: winner ? winner.id : null,
      winnerName: winner ? winner.name : null,
      winningBid: paidPrice,
      actualValue: currentItem.actualValue,
      profit,
    });

    room.phase = 'REVEAL';
    room.timeLeft = 5;
    room.auctioneerMessage = `True Appraisal: $${currentItem.actualValue.toLocaleString()} (${currentItem.authenticity.toUpperCase()})`;
    broadcastRoom(room);
    return;
  }

  if (room.phase === 'REVEAL') {
    if (room.currentRound >= room.totalRounds) {
      room.phase = 'GAME_OVER';
      room.timeLeft = 0;
      room.auctioneerMessage = 'The Grand Auction has concluded! Behold the final standings.';
      if (room.timerHandle) {
        clearInterval(room.timerHandle);
        room.timerHandle = null;
      }
      broadcastRoom(room);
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
    broadcastRoom(room);
  }
}

function startRoomTimer(room) {
  if (room.timerHandle) clearInterval(room.timerHandle);
  room.timerHandle = setInterval(() => {
    if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') return;

    if (room.timeLeft <= 1) {
      advanceRoomPhase(room);
      return;
    }

    room.timeLeft -= 1;

    if (room.phase === 'BIDDING' || room.phase === 'GOING_ONCE') {
      if (room.timeLeft === 3 && room.phase === 'BIDDING') {
        room.phase = 'GOING_ONCE';
        room.gavelSwingCount += 1;
        room.auctioneerMessage = room.highestBidderId
          ? `Going once at $${room.currentBid.toLocaleString()}...`
          : 'Final call for an opening bid!';
      }

      // Run AI bots only if host explicitly enabled fillWithBots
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

    broadcastRoom(room);
  }, 1000);
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload = {}, ack) => {
    const code = generateRoomCode();
    const playerId = payload.playerId || `p-${socket.id}`;
    const room = createRoom(code, {
      playerId,
      socketId: socket.id,
      name: payload.name || 'Host',
      avatarUrl: payload.avatarUrl || null,
      discordUserId: payload.discordUserId || null,
    });
    socket.data.roomCode = code;
    socket.data.playerId = playerId;
    socket.join(code);
    broadcastRoom(room);
    if (typeof ack === 'function') ack({ ok: true, roomCode: code, playerId });
  });

  socket.on('room:join', (payload = {}, ack) => {
    const rawCode = String(payload.roomCode || '').trim().toUpperCase();
    const playerId = payload.playerId || `p-${socket.id}`;
    let room = rooms.get(rawCode);

    // Discord Activity auto-creates its shared instance room if first to arrive
    if (!room && payload.isDiscordActivity && rawCode) {
      room = createRoom(
        rawCode,
        {
          playerId,
          socketId: socket.id,
          name: payload.name || 'Discord Bidder',
          avatarUrl: payload.avatarUrl || null,
          discordUserId: payload.discordUserId || null,
        },
        { isDiscordActivity: true }
      );
      socket.data.roomCode = rawCode;
      socket.data.playerId = playerId;
      socket.join(rawCode);
      broadcastRoom(room);
      if (typeof ack === 'function') ack({ ok: true, roomCode: rawCode, playerId });
      return;
    }

    if (!room) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Room not found.' });
      return;
    }

    // Reconnection check
    const existing = room.players.find((p) => p.id === playerId);
    if (existing) {
      existing.socketId = socket.id;
      existing.isConnected = true;
      if (payload.name) existing.name = payload.name;
      if (payload.avatarUrl) existing.avatarUrl = payload.avatarUrl;
      socket.data.roomCode = rawCode;
      socket.data.playerId = playerId;
      socket.join(rawCode);
      migrateHostIfNeeded(room);
      broadcastRoom(room);
      if (typeof ack === 'function') ack({ ok: true, roomCode: rawCode, playerId });
      return;
    }

    if (room.phase !== 'LOBBY') {
      if (typeof ack === 'function') ack({ ok: false, error: 'Auction already in progress.' });
      return;
    }

    if (room.players.length >= 8) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Room is full (8/8 bidders).' });
      return;
    }

    const seatIndex = room.players.length;
    room.players.push({
      id: playerId,
      socketId: socket.id,
      name: payload.name || `Bidder ${seatIndex + 1}`,
      avatarUrl: payload.avatarUrl || null,
      discordUserId: payload.discordUserId || null,
      isHuman: true,
      isHost: false,
      isReady: false,
      isConnected: true,
      archetype: ARCHETYPES[seatIndex % ARCHETYPES.length],
      seatIndex,
      cash: STARTING_CASH,
      hasPassed: false,
      inventory: [],
      privateClues: [],
      lastBidAt: 0,
    });

    socket.data.roomCode = rawCode;
    socket.data.playerId = playerId;
    socket.join(rawCode);
    broadcastRoom(room);
    if (typeof ack === 'function') ack({ ok: true, roomCode: rawCode, playerId });
  });

  socket.on('room:ready', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== 'LOBBY') return;
    const player = room.players.find((p) => p.id === socket.data.playerId);
    if (!player) return;
    player.isReady = !player.isReady;
    broadcastRoom(room);
  });

  socket.on('room:toggleBots', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== 'LOBBY') return;
    const player = room.players.find((p) => p.id === socket.data.playerId);
    if (!player || !player.isHost) return;
    room.fillWithBots = !room.fillWithBots;
    broadcastRoom(room);
  });

  socket.on('room:start', (_payload, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== 'LOBBY') return;
    const host = room.players.find((p) => p.id === socket.data.playerId);
    if (!host || !host.isHost) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Only the host can start.' });
      return;
    }

    // Do NOT spawn AI bots in online mode unless explicitly enabled by host
    if (room.fillWithBots) {
      const targetCount = Math.max(4, room.players.length);
      let botIdx = 0;
      while (room.players.length < targetCount && room.players.length < 8) {
        const template = BOT_ROSTER[botIdx % BOT_ROSTER.length];
        const seatIndex = room.players.length;
        room.players.push({
          id: `bot-${seatIndex}`,
          socketId: null,
          name: template.name,
          avatarUrl: null,
          discordUserId: null,
          isHuman: false,
          isHost: false,
          isReady: true,
          isConnected: true,
          archetype: template.archetype,
          personality: template.personality,
          seatIndex,
          cash: STARTING_CASH,
          hasPassed: false,
          inventory: [],
          privateClues: [],
          lastBidAt: 0,
        });
        botIdx++;
      }
    }

    if (room.players.length < 2) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: 'Need at least 2 bidders (or enable AI fill).' });
      }
      return;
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
    room.auctioneerMessage = `Presenting Lot #1: ${firstItem.name} — Opening at $${firstItem.startingBid.toLocaleString()}!`;

    startRoomTimer(room);
    broadcastRoom(room);
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('game:bid', ({ amount } = {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    handlePlaceBid(room, socket.data.playerId, Number(amount));
  });

  socket.on('game:pass', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    handlePassRound(room, socket.data.playerId);
  });

  const handleDisconnectOrLeave = (removeCompletely) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;

    if (removeCompletely || room.phase === 'LOBBY') {
      room.players = room.players.filter((p) => p.id !== socket.data.playerId);
      room.players.forEach((p, idx) => {
        p.seatIndex = idx;
      });
    } else {
      const p = room.players.find((pl) => pl.id === socket.data.playerId);
      if (p) p.isConnected = false;
    }

    const anyHumansLeft = room.players.some((p) => p.isHuman && p.isConnected);
    if (!anyHumansLeft) {
      if (room.timerHandle) clearInterval(room.timerHandle);
      rooms.delete(room.code);
      return;
    }

    migrateHostIfNeeded(room);
    broadcastRoom(room);
  };

  socket.on('room:leave', () => {
    socket.leave(socket.data.roomCode);
    handleDisconnectOrLeave(true);
    socket.data.roomCode = null;
  });

  socket.on('disconnect', () => {
    handleDisconnectOrLeave(false);
  });
});

server.listen(PORT, () => {
  console.log(`[Bid Wars Socket Server] listening on http://localhost:${PORT}`);
});
