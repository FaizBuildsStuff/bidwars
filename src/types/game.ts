export type GamePhase =
  | 'LOBBY'
  | 'INTRO'
  | 'BIDDING'
  | 'GOING_ONCE'
  | 'SOLD'
  | 'REVEAL'
  | 'GAME_OVER';

export type ItemCategory =
  | 'diamond'
  | 'vase'
  | 'egg'
  | 'compass'
  | 'scarab'
  | 'violin'
  | 'helmet'
  | 'astrolabe'
  | 'crown'
  | 'watch'
  | 'goblet'
  | 'idol';

export type Authenticity = 'genuine' | 'restored' | 'replica';

export type CharacterArchetype =
  | 'tophat'
  | 'crimson'
  | 'keffiyeh'
  | 'suspenders'
  | 'lady'
  | 'banker'
  | 'detective'
  | 'baron';

export type BotPersonality = 'analytical' | 'aggressive' | 'cautious' | 'bluffer';

export type CameraPreset = 'overview' | 'pedestal' | 'auctioneer' | 'free';

export interface Clue {
  id: string;
  text: string;
  reliability: 'high' | 'medium' | 'speculative';
  /** Approximate hint range or modifier implied by this clue */
  hintType: 'authenticity' | 'valuation' | 'provenance';
}

export interface AuctionItem {
  id: string;
  name: string;
  era: string;
  description: string;
  category: ItemCategory;
  startingBid: number;
  estimatedMin: number;
  estimatedMax: number;
  actualValue: number;
  authenticity: Authenticity;
  revealNote: string;
  accentColor: string;
  /** Pool of distinct clues distributed to different players */
  cluePool: Clue[];
}

export interface PurchasedItem {
  round: number;
  item: AuctionItem;
  paidPrice: number;
  actualValue: number;
  profit: number;
}

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  isConnected: boolean;
  archetype: CharacterArchetype;
  personality?: BotPersonality;
  seatIndex: number;
  cash: number;
  hasPassed: boolean;
  inventory: PurchasedItem[];
  /** Private clues assigned to this player for the current round */
  privateClues: Clue[];
  /** Timestamp of last bid animation trigger */
  lastBidAt: number;
}

export interface BidRecord {
  id: string;
  round: number;
  playerId: string;
  playerName: string;
  amount: number;
  timestamp: number;
}

export interface RoundResult {
  round: number;
  item: AuctionItem;
  winnerId: string | null;
  winnerName: string | null;
  winningBid: number;
  actualValue: number;
  profit: number;
}

export interface RoomConfig {
  playerCount: number; // 2 to 8
  humanName: string;
  roundDurationSec: number;
  totalRounds: number;
  mode: 'local' | 'multiplayer';
  roomCode?: string;
}

export interface GameState {
  phase: GamePhase;
  config: RoomConfig;
  currentRound: number; // 1-based (1..10)
  items: AuctionItem[];
  players: Player[];
  localPlayerId: string;
  currentBid: number;
  highestBidderId: string | null;
  bidHistory: BidRecord[];
  roundHistory: RoundResult[];
  timeLeft: number;
  maxTime: number;
  gavelSwingCount: number;
  auctioneerMessage: string;
  cameraPreset: CameraPreset;
  soundEnabled: boolean;
}

/**
 * Authoritative transport interface so local AI simulation and
 * Socket.io multiplayer can share the exact same UI & state contract.
 */
export type NetworkEvent =
  | { type: 'START_GAME'; config: RoomConfig }
  | { type: 'PLACE_BID'; playerId: string; amount: number }
  | { type: 'PASS_ROUND'; playerId: string }
  | { type: 'NEXT_ROUND' }
  | { type: 'RESET_GAME' };

// ─── Multiplayer ─────────────────────────────────────────────────────────────

export type GameMode = 'practice' | 'online' | 'discord';

/** A player slot as represented in the lobby (before the game starts) */
export interface LobbyPlayer {
  id: string;
  name: string;
  avatarUrl?: string;
  discordUserId?: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  archetype: CharacterArchetype;
  seatIndex: number;
  isBot: boolean;
}

/** Full multiplayer room state broadcast from the server */
export interface MultiplayerRoomState {
  roomCode: string;
  hostId: string;
  phase: GamePhase;
  lobbyPlayers: LobbyPlayer[];
  botsEnabled: boolean;
  maxPlayers: number;
  /** Partial GameState fields — present during active game phases */
  gameSnapshot?: Partial<GameState>;
}

/** Payload sent when creating/joining a room */
export interface JoinRoomPayload {
  name: string;
  avatarUrl?: string;
  discordUserId?: string;
  archetype?: CharacterArchetype;
  isDiscordActivity?: boolean;
  instanceId?: string;
}
