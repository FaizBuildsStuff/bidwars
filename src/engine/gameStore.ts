'use client';

import { create } from 'zustand';
import {
  AuctionItem,
  BidRecord,
  CameraPreset,
  Clue,
  GameMode,
  GameState,
  Player,
  RoomConfig,
  RoundResult,
} from '@/src/types/game';
import { BOT_ROSTER, selectRoundItems } from './auctionCatalog';
import { evaluateBotDecision } from './botAI';
import { soundEngine } from '@/src/lib/sound';

const STARTING_CASH = 10_000;

function assignPrivateClues(players: Player[], item: AuctionItem): Player[] {
  const pool = [...item.cluePool].sort(() => Math.random() - 0.5);
  return players.map((player, idx) => {
    const clueA: Clue = pool[idx % pool.length];
    const clueB: Clue = pool[(idx + 2) % pool.length];
    const uniqueClues = clueA.id === clueB.id ? [clueA] : [clueA, clueB];
    return {
      ...player,
      hasPassed: false,
      privateClues: uniqueClues,
    };
  });
}

function createInitialPlayers(config: RoomConfig): Player[] {
  const count = Math.max(2, Math.min(8, config.playerCount));
  const players: Player[] = [
    {
      id: 'local-human',
      name: config.humanName.trim() || 'You',
      isHuman: true,
      isConnected: true,
      archetype: 'suspenders',
      seatIndex: 0,
      cash: STARTING_CASH,
      hasPassed: false,
      inventory: [],
      privateClues: [],
      lastBidAt: 0,
    },
  ];

  for (let i = 0; i < count - 1; i++) {
    const bot = BOT_ROSTER[i % BOT_ROSTER.length];
    players.push({
      id: `bot-${i + 1}`,
      name: bot.name,
      isHuman: false,
      isConnected: true,
      archetype: bot.archetype,
      personality: bot.personality,
      seatIndex: i + 1,
      cash: STARTING_CASH,
      hasPassed: false,
      inventory: [],
      privateClues: [],
      lastBidAt: 0,
    });
  }

  return players;
}

const DEFAULT_CONFIG: RoomConfig = {
  playerCount: 5,
  humanName: 'Challenger',
  roundDurationSec: 20,
  totalRounds: 10,
  mode: 'local',
};

interface GameStore extends GameState {
  // ── Mode ────────────────────────────────────────────────────────────────
  gameMode: GameMode;
  isMultiplayer: boolean;
  onlineRoomCode: string | null;
  onlinePlayerId: string | null;

  // ── Practice (local) actions ────────────────────────────────────────────
  startGame: (config: Partial<RoomConfig>) => void;
  placeBid: (playerId: string, amount: number) => boolean;
  passRound: (playerId: string) => void;
  tickSecond: () => void;
  advancePhase: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleSound: () => void;
  resetToLobby: () => void;
  setHumanName: (name: string) => void;

  // ── Multiplayer actions ─────────────────────────────────────────────────
  /** Called after successfully joining/creating a multiplayer room */
  enterMultiplayerLobby: (roomCode: string, playerId: string, mode: GameMode) => void;
  /** Authoritative state from server — replaces local game state wholesale */
  applyServerState: (serverState: Partial<GameState>) => void;
  /** Place bid via network transport (multiplayer) */
  placeNetworkBid: (amount: number) => void;
  /** Pass via network transport (multiplayer) */
  passNetworkRound: () => void;
  /** Exit multiplayer back to practice lobby */
  exitMultiplayer: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  phase: 'LOBBY',
  config: DEFAULT_CONFIG,
  currentRound: 1,
  items: selectRoundItems(10),
  players: createInitialPlayers(DEFAULT_CONFIG),
  localPlayerId: 'local-human',
  currentBid: 0,
  highestBidderId: null,
  bidHistory: [],
  roundHistory: [],
  timeLeft: 20,
  maxTime: 20,
  gavelSwingCount: 0,
  auctioneerMessage: 'Welcome to the Grand Auction Hall. Take your seats!',
  cameraPreset: 'overview',
  soundEnabled: true,

  // Multiplayer extra state
  gameMode: 'practice',
  isMultiplayer: false,
  onlineRoomCode: null,
  onlinePlayerId: null,

  setHumanName: (name: string) =>
    set((state) => ({
      config: { ...state.config, humanName: name },
    })),

  startGame: (partialConfig) => {
    const config: RoomConfig = {
      ...get().config,
      ...partialConfig,
      playerCount: Math.max(2, Math.min(8, partialConfig.playerCount ?? get().config.playerCount)),
    };
    const items = selectRoundItems(config.totalRounds);
    const firstItem = items[0];
    const players = assignPrivateClues(createInitialPlayers(config), firstItem);

    soundEngine.playRoundIntro();

    set({
      phase: 'INTRO',
      config,
      currentRound: 1,
      items,
      players,
      localPlayerId: 'local-human',
      currentBid: firstItem.startingBid,
      highestBidderId: null,
      bidHistory: [],
      roundHistory: [],
      timeLeft: 8,
      maxTime: config.roundDurationSec,
      gavelSwingCount: 0,
      auctioneerMessage: `Presenting Lot #1: ${firstItem.name} — Opening at $${firstItem.startingBid.toLocaleString()}!`,
      cameraPreset: 'overview',
    });
  },

  placeBid: (playerId, amount) => {
    const state = get();
    if (state.phase !== 'BIDDING' && state.phase !== 'GOING_ONCE') return false;

    if (state.isMultiplayer) {
      get().placeNetworkBid(amount);
      return true;
    }

    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.hasPassed) return false;
    if (state.highestBidderId === playerId) return false;

    const minRequired =
      state.highestBidderId === null
        ? state.items[state.currentRound - 1].startingBid
        : state.currentBid + 50;

    if (amount < minRequired || amount > player.cash) return false;

    const record: BidRecord = {
      id: `bid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      round: state.currentRound,
      playerId: player.id,
      playerName: player.name,
      amount,
      timestamp: Date.now(),
    };

    soundEngine.playBid(player.isHuman);

    // Extend timer slightly on late bids so players can counter-bid
    const nextTimeLeft = Math.max(state.timeLeft, 6);

    set({
      phase: 'BIDDING',
      currentBid: amount,
      highestBidderId: player.id,
      bidHistory: [record, ...state.bidHistory],
      timeLeft: nextTimeLeft,
      auctioneerMessage: `$${amount.toLocaleString()} from ${player.name}! Do I hear more?`,
      players: state.players.map((p) =>
        p.id === player.id ? { ...p, lastBidAt: Date.now() } : p
      ),
    });
    return true;
  },

  passRound: (playerId) => {
    const state = get();
    if (state.phase !== 'BIDDING' && state.phase !== 'GOING_ONCE') return;
    if (state.highestBidderId === playerId) return; // Current leader cannot pass

    if (state.isMultiplayer) {
      soundEngine.playPass();
      get().passNetworkRound();
      return;
    }

    const target = state.players.find((p) => p.id === playerId);
    if (!target || target.hasPassed) return;

    if (target.isHuman) {
      soundEngine.playPass();
    }

    const updatedPlayers = state.players.map((p) =>
      p.id === playerId ? { ...p, hasPassed: true } : p
    );

    const activeBidders = updatedPlayers.filter(
      (p) => !p.hasPassed && p.id !== state.highestBidderId
    );

    // If everyone else passed and we have a highest bidder, fast-forward to GOING_ONCE
    if (activeBidders.length === 0 && state.highestBidderId) {
      soundEngine.playGavel(false);
      set({
        players: updatedPlayers,
        phase: 'GOING_ONCE',
        timeLeft: 2,
        gavelSwingCount: state.gavelSwingCount + 1,
        auctioneerMessage: 'All others pass! Going once, going twice...',
      });
      return;
    }

    // If everyone passed with NO bids at all, end round unsold
    if (updatedPlayers.every((p) => p.hasPassed) && !state.highestBidderId) {
      soundEngine.playGavel(true);
      set({
        players: updatedPlayers,
        phase: 'SOLD',
        timeLeft: 2,
        gavelSwingCount: state.gavelSwingCount + 1,
        auctioneerMessage: 'No takers! Passing this lot.',
      });
      return;
    }

    set({ players: updatedPlayers });
  },

  tickSecond: () => {
    const state = get();
    if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return;

    const currentItem = state.items[state.currentRound - 1];

    // Handle automated phase transitions
    if (state.timeLeft <= 1) {
      get().advancePhase();
      return;
    }

    const nextTime = state.timeLeft - 1;

    // Countdown audio & auctioneer callouts
    if (state.phase === 'BIDDING' || state.phase === 'GOING_ONCE') {
      if (nextTime <= 5) {
        soundEngine.playTick(nextTime <= 3);
      }

      if (nextTime === 3 && state.phase === 'BIDDING') {
        soundEngine.playGavel(false);
        set({
          phase: 'GOING_ONCE',
          timeLeft: nextTime,
          gavelSwingCount: state.gavelSwingCount + 1,
          auctioneerMessage: state.highestBidderId
            ? `Going once at $${state.currentBid.toLocaleString()}...`
            : 'Final call for an opening bid!',
        });
      } else {
        set({ timeLeft: nextTime });
      }

      // Run simulated bot decisions in local mode
      if (state.config.mode === 'local') {
        const bots = get().players.filter((p) => !p.isHuman && !p.hasPassed);
        for (const bot of bots) {
          const latest = get();
          const decision = evaluateBotDecision(
            bot,
            currentItem,
            latest.currentBid,
            latest.highestBidderId,
            latest.timeLeft,
            latest.currentRound,
            latest.config.totalRounds
          );
          if (decision.action === 'bid') {
            get().placeBid(bot.id, decision.amount);
            break; // One bot bid per tick for natural pacing
          } else if (decision.action === 'pass') {
            get().passRound(bot.id);
          }
        }
      }
      return;
    }

    set({ timeLeft: nextTime });
  },

  advancePhase: () => {
    const state = get();
    const currentItem = state.items[state.currentRound - 1];

    if (state.phase === 'INTRO') {
      soundEngine.playGavel(false);
      set({
        phase: 'BIDDING',
        timeLeft: state.config.roundDurationSec,
        gavelSwingCount: state.gavelSwingCount + 1,
        auctioneerMessage: `Bidding is OPEN for ${currentItem.name} at $${currentItem.startingBid.toLocaleString()}!`,
      });
      return;
    }

    if (state.phase === 'BIDDING' || state.phase === 'GOING_ONCE') {
      soundEngine.playGavel(true);
      const winner = state.players.find((p) => p.id === state.highestBidderId) ?? null;

      set({
        phase: 'SOLD',
        timeLeft: 3,
        gavelSwingCount: state.gavelSwingCount + 2,
        auctioneerMessage: winner
          ? `SOLD to ${winner.name} for $${state.currentBid.toLocaleString()}!`
          : `Lot #${state.currentRound} goes UNSOLD.`,
      });
      return;
    }

    if (state.phase === 'SOLD') {
      const winner = state.players.find((p) => p.id === state.highestBidderId) ?? null;
      const paidPrice = winner ? state.currentBid : 0;
      const profit = winner ? currentItem.actualValue - paidPrice : 0;

      soundEngine.playReveal(profit >= 0);

      const roundResult: RoundResult = {
        round: state.currentRound,
        item: currentItem,
        winnerId: winner?.id ?? null,
        winnerName: winner?.name ?? null,
        winningBid: paidPrice,
        actualValue: currentItem.actualValue,
        profit,
      };

      const updatedPlayers = state.players.map((p) => {
        if (!winner || p.id !== winner.id) return p;
        // Settle the item's true value into cash so profit (actualValue - paidPrice) is added directly to cash
        return {
          ...p,
          cash: p.cash - paidPrice + currentItem.actualValue,
          inventory: [
            ...p.inventory,
            {
              round: state.currentRound,
              item: currentItem,
              paidPrice,
              actualValue: currentItem.actualValue,
              profit,
            },
          ],
        };
      });

      set({
        phase: 'REVEAL',
        timeLeft: 5,
        players: updatedPlayers,
        roundHistory: [...state.roundHistory, roundResult],
        auctioneerMessage: `True Appraisal: $${currentItem.actualValue.toLocaleString()} (${currentItem.authenticity.toUpperCase()})`,
      });
      return;
    }

    if (state.phase === 'REVEAL') {
      if (state.currentRound >= state.config.totalRounds) {
        soundEngine.playGavel(true);
        set({
          phase: 'GAME_OVER',
          timeLeft: 0,
          auctioneerMessage: 'The Grand Auction has concluded! Behold the final standings.',
        });
        return;
      }

      const nextRound = state.currentRound + 1;
      const nextItem = state.items[nextRound - 1];
      const nextPlayers = assignPrivateClues(state.players, nextItem);

      soundEngine.playRoundIntro();

      set({
        phase: 'INTRO',
        currentRound: nextRound,
        players: nextPlayers,
        currentBid: nextItem.startingBid,
        highestBidderId: null,
        bidHistory: [],
        timeLeft: 8,
        auctioneerMessage: `Presenting Lot #${nextRound}: ${nextItem.name} — Opening at $${nextItem.startingBid.toLocaleString()}!`,
      });
    }
  },

  setCameraPreset: (cameraPreset) => set({ cameraPreset }),

  toggleSound: () =>
    set((state) => {
      const next = !state.soundEnabled;
      soundEngine.setEnabled(next);
      return { soundEnabled: next };
    }),

  resetToLobby: () =>
    set((state) => ({
      phase: 'LOBBY',
      currentRound: 1,
      bidHistory: [],
      roundHistory: [],
      highestBidderId: null,
      auctioneerMessage: 'Welcome to the Grand Auction Hall. Take your seats!',
      players: createInitialPlayers(state.config),
    })),

  // ── Multiplayer actions ──────────────────────────────────────────────────

  enterMultiplayerLobby: (roomCode, playerId, mode) => {
    set({
      gameMode: mode,
      isMultiplayer: true,
      onlineRoomCode: roomCode,
      onlinePlayerId: playerId,
      localPlayerId: playerId,
      phase: 'LOBBY',
      bidHistory: [],
      roundHistory: [],
      currentBid: 0,
      highestBidderId: null,
      gavelSwingCount: 0,
      auctioneerMessage: 'Waiting for all players to ready up...',
    });
  },

  applyServerState: (serverState) => {
    const prev = get();

    // Play auction sound effects when transitioning between server-driven states
    if (serverState.phase && serverState.phase !== prev.phase) {
      switch (serverState.phase) {
        case 'INTRO':
          soundEngine.playRoundIntro();
          break;
        case 'BIDDING':
        case 'GOING_ONCE':
          soundEngine.playGavel(false);
          break;
        case 'SOLD':
        case 'GAME_OVER':
          soundEngine.playGavel(true);
          break;
        case 'REVEAL': {
          const latestResult = serverState.roundHistory?.[serverState.roundHistory.length - 1];
          soundEngine.playReveal((latestResult?.profit ?? 0) >= 0);
          break;
        }
      }
    } else if (
      serverState.bidHistory &&
      serverState.bidHistory.length > prev.bidHistory.length
    ) {
      soundEngine.playBid(serverState.highestBidderId === prev.localPlayerId);
    } else if (
      (serverState.phase === 'BIDDING' || serverState.phase === 'GOING_ONCE') &&
      typeof serverState.timeLeft === 'number' &&
      serverState.timeLeft < prev.timeLeft &&
      serverState.timeLeft > 0 &&
      serverState.timeLeft <= 5
    ) {
      soundEngine.playTick(serverState.timeLeft <= 3);
    }

    set((state) => ({ ...state, ...serverState }));
  },

  placeNetworkBid: (amount) => {
    import('@/src/lib/networkTransport').then(({ transport }) => {
      transport.placeBid(amount);
    });
  },

  passNetworkRound: () => {
    import('@/src/lib/networkTransport').then(({ transport }) => {
      transport.passRound();
    });
  },

  exitMultiplayer: () => {
    import('@/src/lib/networkTransport').then(({ transport }) => {
      transport.leaveRoom();
      transport.disconnect();
    });
    set({
      gameMode: 'practice',
      isMultiplayer: false,
      onlineRoomCode: null,
      onlinePlayerId: null,
      localPlayerId: 'local-human',
      phase: 'LOBBY',
      bidHistory: [],
      roundHistory: [],
      currentBid: 0,
      highestBidderId: null,
      auctioneerMessage: 'Welcome to the Grand Auction Hall. Take your seats!',
    });
  },
}));
