'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/src/engine/gameStore';
import { transport } from '@/src/lib/networkTransport';
import { GameMode, JoinRoomPayload } from '@/src/types/game';
import { DiscordContextInfo } from '@/src/lib/discord';

// ─── Icons ────────────────────────────────────────────────────────────────────

function IconCopy({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconCheck({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconCrown({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M2 20h20v-2H2v2zm0-4l4-8 6 4 6-7 4 11H2z" />
    </svg>
  );
}

function IconWifi({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01" />
    </svg>
  );
}

function IconBot({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <circle cx="8.5" cy="16.5" r="1.5" fill="currentColor" />
      <circle cx="15.5" cy="16.5" r="1.5" fill="currentColor" />
      <path d="M12 7V4M8 7h8M9 11V9a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

function IconArrowLeft({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M19 12H5M12 5l-7 7 7 7" />
    </svg>
  );
}

// ─── Mode cards ───────────────────────────────────────────────────────────────

type Screen = 'mode' | 'online' | 'discord';

interface ModeCardProps {
  title: string;
  description: string;
  badge?: string;
  onClick: () => void;
  disabled?: boolean;
}

function ModeCard({ title, description, badge, onClick, disabled }: ModeCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={[
        'relative flex flex-col gap-3 rounded-2xl border p-6 text-left transition-all duration-200',
        disabled
          ? 'border-amber-900/20 bg-amber-950/10 opacity-40 cursor-not-allowed'
          : 'border-amber-700/30 bg-amber-950/40 hover:border-amber-500/60 hover:bg-amber-900/30 cursor-pointer active:scale-[0.98]',
      ].join(' ')}
    >
      {badge && (
        <span className="absolute top-3 right-3 rounded-full bg-amber-600/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-100">
          {badge}
        </span>
      )}
      <h3 className="text-lg font-bold text-amber-200">{title}</h3>
      <p className="text-sm text-amber-400/70 leading-relaxed">{description}</p>
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface MultiplayerLobbyProps {
  discordInfo: DiscordContextInfo;
  discordReady?: boolean;
  onPractice: () => void;
}

export function MultiplayerLobby({
  discordInfo,
  discordReady = true,
  onPractice,
}: MultiplayerLobbyProps) {
  const [screen, setScreen] = useState<Screen>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('frame_id')) {
      return 'discord';
    }
    return 'mode';
  });
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'inroom' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoJoinedDiscordRef = useRef(false);

  // ── Read lobby state directly from the game store (populated by game:state events) ──
  const players = useGameStore((s) => s.players);
  const onlineRoomCode = useGameStore((s) => s.onlineRoomCode);
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);
  const onlinePlayerId = useGameStore((s) => s.onlinePlayerId);
  const fillWithBots = useGameStore(
    (s) => (s as unknown as { fillWithBots?: boolean }).fillWithBots ?? false
  );

  const enterMultiplayerLobby = useGameStore((s) => s.enterMultiplayerLobby);
  const exitMultiplayer = useGameStore((s) => s.exitMultiplayer);
  const setHumanName = useGameStore((s) => s.setHumanName);
  const config = useGameStore((s) => s.config);

  const configuredSocketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  // Use Socket.io only if explicitly configured for a non-localhost server, or locally if set.
  // On Vercel / Discord Activities without an external Socket server, use built-in /api/multiplayer!
  const useExternalSocket = Boolean(
    discordInfo.isEmbedded
      ? process.env.NEXT_PUBLIC_DISCORD_SOCKET_PATH
      : configuredSocketUrl && (isLocalHost || !configuredSocketUrl.includes('localhost'))
  );

  const socketUrl = !useExternalSocket
    ? 'vercel'
    : discordInfo.isEmbedded && typeof window !== 'undefined'
      ? window.location.origin
      : (configuredSocketUrl ?? 'http://localhost:4000');

  const socketPath = discordInfo.isEmbedded
    ? (process.env.NEXT_PUBLIC_DISCORD_SOCKET_PATH ?? '/.proxy/socket/socket.io')
    : '/socket.io';

  // Once we have a roomCode in the store, show the room UI
  const inRoom = isMultiplayer && !!onlineRoomCode;

  // Load saved nickname from localStorage once
  useEffect(() => {
    if (typeof window === 'undefined' || discordInfo.isEmbedded) return;
    const saved = window.localStorage.getItem('bidwars_player_name');
    if (saved && !config.humanName) {
      setHumanName(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to server events — error and disconnect only.
  // game:state → applyServerState is handled by BidWarsGame (always-on subscription).
  useEffect(() => {
    const unsubErr = transport.onError((msg) => {
      setStatus('error');
      setErrorMsg(msg || 'Connection issue. Please try again.');
    });
    const unsubDisconnect = transport.onDisconnect(() => {
      setStatus('error');
      setErrorMsg('Connection lost. Click Retry or Leave to reconnect.');
    });
    return () => {
      unsubErr();
      unsubDisconnect();
    };
  }, []);

  // Auto-join the shared Voice Channel Activity lobby only AFTER Discord SDK auth completes
  useEffect(() => {
    if (!discordReady) return;
    const roomKey = discordInfo.instanceId || discordInfo.channelId;
    if (
      discordInfo.isEmbedded &&
      roomKey &&
      !autoJoinedDiscordRef.current &&
      !inRoom
    ) {
      autoJoinedDiscordRef.current = true;
      setScreen('discord');
      void handleDiscordJoin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discordReady, discordInfo.isEmbedded, discordInfo.instanceId, discordInfo.channelId, discordInfo.username, inRoom]);

  // ── Helpers ────────────────────────────────────────────────────────────

  const ensureConnected = useCallback(async () => {
    if (!transport.isConnected) {
      try {
        await transport.connect(socketUrl, socketPath);
      } catch {
        // Automatic fallback to built-in Vercel /api/multiplayer if Socket.io server isn't running
        await transport.connect('vercel');
      }
    }
  }, [socketUrl, socketPath]);

  const buildPayload = (mode: GameMode): JoinRoomPayload => ({
    name: discordInfo.isEmbedded
      ? (discordInfo.username || 'Discord Bidder')
      : (config.humanName?.trim() || 'Player'),
    avatarUrl: discordInfo.avatarUrl ?? undefined,
    discordUserId:
      discordInfo.userId !== 'local-human' ? discordInfo.userId : undefined,
    isDiscordActivity: mode === 'discord',
    instanceId: discordInfo.instanceId ?? undefined,
  });

  // ── Room actions ───────────────────────────────────────────────────────

  const handleCreateRoom = async () => {
    setStatus('connecting');
    setErrorMsg('');
    try {
      await ensureConnected();
      const result = await transport.createRoom(buildPayload('online'));
      enterMultiplayerLobby(result.roomCode, result.playerId, 'online');
      setStatus('inroom');
    } catch (e) {
      setStatus('error');
      setErrorMsg((e as Error).message || 'Failed to create room. Is the server running?');
    }
  };

  const handleJoinRoom = async () => {
    const code = roomCodeInput.trim().toUpperCase();
    if (!code || code.length < 4) {
      setErrorMsg('Enter a valid room code');
      return;
    }
    setStatus('connecting');
    setErrorMsg('');
    try {
      await ensureConnected();
      const result = await transport.joinRoom(code, buildPayload('online'));
      enterMultiplayerLobby(result.roomCode, result.playerId, 'online');
      setStatus('inroom');
    } catch (e) {
      setStatus('error');
      setErrorMsg((e as Error).message || 'Room not found or full.');
    }
  };

  const handleDiscordJoin = async () => {
    setStatus('connecting');
    setErrorMsg('');
    try {
      await ensureConnected();
      // Derive a short, consistent room code from the instanceId so the server
      // stores a readable key (e.g. "DC-A3F7B2") rather than the full long compound id.
      const rawId = discordInfo.instanceId || discordInfo.channelId || 'discord-lobby';
      // Take the last 6 alphanumeric characters of the id as the room suffix
      const shortSuffix = rawId.replace(/[^A-Z0-9a-z]/g, '').slice(-6).toUpperCase().padStart(6, '0');
      const discordRoomCode = `DC${shortSuffix}`;
      const result = await transport.joinRoom(discordRoomCode, buildPayload('discord'));
      enterMultiplayerLobby(result.roomCode, result.playerId, 'discord');
      setStatus('inroom');
    } catch (e) {
      setStatus('error');
      setErrorMsg((e as Error).message || 'Discord Activity join failed. Retry in a moment.');
    }
  };

  const handleReady = () => {
    const next = !isReady;
    setIsReady(next);
    transport.setReady(next);
  };

  const handleStartGame = () => {
    transport.startGame();
  };

  const handleToggleBots = () => {
    transport.toggleBots(!fillWithBots);
  };

  const handleCopyCode = () => {
    if (onlineRoomCode) {
      navigator.clipboard.writeText(onlineRoomCode).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const handleBack = () => {
    exitMultiplayer();
    autoJoinedDiscordRef.current = false;
    setStatus('idle');
    setErrorMsg('');
    setIsReady(false);
    setScreen('mode');
  };

  // ── Derived lobby data ─────────────────────────────────────────────────
  // The game:state from the server populates store.players — use those as lobby players.
  const me = players.find((p) => p.id === onlinePlayerId);
  const isHost = !!(me as unknown as { isHost?: boolean })?.isHost;
  const readyCount = players.filter(
    (p) => !!(p as unknown as { isReady?: boolean; isBot?: boolean }).isReady
      && !(p as unknown as { isBot?: boolean }).isBot
  ).length;
  const humanCount = players.filter(
    (p) => !(p as unknown as { isBot?: boolean }).isBot
  ).length;
  const canStart = isHost && humanCount >= 2 && readyCount >= humanCount;

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0603]/90 backdrop-blur-xl">
      <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-amber-600/60 to-transparent" />
      <div className="absolute bottom-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-amber-900/40 to-transparent" />

      <div className="relative w-full max-w-2xl mx-2 sm:mx-4 max-h-[94dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-amber-800/40 bg-gradient-to-b from-[#1a0d06] to-[#120906] p-4 sm:p-8 shadow-2xl shadow-black/60">

        {/* Header */}
        <div className="mb-5 sm:mb-8 text-center">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.4em] text-amber-600/70">
            Grand Auction Hall
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-amber-100">Bid Wars</h1>
        </div>

        {/* ── Mode selection ── */}
        {!inRoom && screen === 'mode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-amber-600/80 mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                value={config.humanName}
                onChange={(e) => {
                  const val = e.target.value;
                  setHumanName(val);
                  if (typeof window !== 'undefined') {
                    window.localStorage.setItem('bidwars_player_name', val);
                  }
                }}
                placeholder="Enter your name..."
                maxLength={24}
                className="w-full rounded-xl border border-amber-800/50 bg-[#0d0603] px-4 py-2.5 text-sm font-semibold text-amber-100 placeholder-amber-800/60 focus:border-amber-500/60 focus:outline-none"
              />
            </div>

            <h2 className="text-xs font-bold uppercase tracking-widest text-amber-600/80 pt-1">
              Select Game Mode
            </h2>
            <ModeCard
              title="Practice Mode"
              description="Play against 4 AI opponents. Perfect your bidding strategy offline."
              badge="Offline"
              onClick={onPractice}
            />
            <ModeCard
              title="Online Multiplayer"
              description="Create a private room and share the room code. Up to 8 players."
              onClick={() => setScreen('online')}
            />
            <ModeCard
              title="Discord Activity"
              description="Launch from Discord. All Activity participants auto-join the same lobby."
              badge="Discord"
              onClick={() => setScreen('discord')}
            />
          </div>
        )}

        {/* ── Online: create/join ── */}
        {!inRoom && screen === 'online' && (
          <div className="space-y-6">
            <button
              onClick={() => { setScreen('mode'); setStatus('idle'); setErrorMsg(''); }}
              className="flex items-center gap-2 text-sm text-amber-500/70 hover:text-amber-400 transition-colors"
            >
              <IconArrowLeft className="w-4 h-4" /> Back
            </button>
            <h2 className="text-xs font-bold uppercase tracking-widest text-amber-600/80">
              Online Multiplayer
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={handleCreateRoom}
                disabled={status === 'connecting'}
                className="rounded-xl border border-amber-700/40 bg-amber-900/30 px-6 py-4 text-sm font-bold text-amber-200 hover:bg-amber-800/40 hover:border-amber-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {status === 'connecting' ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
                    Connecting...
                  </span>
                ) : 'Create Room'}
              </button>
              <div className="flex flex-col gap-2">
                <input
                  ref={inputRef}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleJoinRoom()}
                  placeholder="ROOM CODE"
                  maxLength={6}
                  className="rounded-xl border border-amber-800/50 bg-[#0d0603] px-4 py-3 text-sm font-mono font-bold uppercase tracking-widest text-amber-200 placeholder-amber-800/60 focus:border-amber-600/60 focus:outline-none"
                />
                <button
                  onClick={handleJoinRoom}
                  disabled={status === 'connecting'}
                  className="rounded-xl border border-amber-600/40 bg-amber-700/30 px-6 py-3 text-sm font-bold text-amber-200 hover:bg-amber-700/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Join Room
                </button>
              </div>
            </div>
            {errorMsg && (
              <p className="rounded-xl border border-red-900/50 bg-red-950/30 p-3 text-sm text-red-400">
                {errorMsg}
              </p>
            )}
          </div>
        )}

        {/* ── Discord screen ── */}
        {!inRoom && screen === 'discord' && (
          <div className="space-y-6">
            {!discordInfo.isEmbedded && (
              <button
                onClick={() => { setScreen('mode'); setStatus('idle'); setErrorMsg(''); }}
                className="flex items-center gap-2 text-sm text-amber-500/70 hover:text-amber-400 transition-colors"
              >
                <IconArrowLeft className="w-4 h-4" /> Back
              </button>
            )}
            <div className="text-center space-y-4">
              <div className="text-4xl">🎮</div>
              <h2 className="text-xl font-bold text-amber-200">Discord Activity</h2>
              <p className="text-sm text-amber-400/70">
                {!discordReady
                  ? 'Authenticating with Discord...'
                  : discordInfo.isEmbedded
                    ? `Joining voice channel lobby as ${discordInfo.username}...`
                    : 'You are in a regular browser. Launch Bid Wars from a Discord Voice Channel to auto-join friends, or use Online Multiplayer with a Room Code.'}
              </p>
              {(!discordReady || status === 'connecting') && (
                <div className="flex justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
                </div>
              )}
              {discordReady && discordInfo.isEmbedded && status === 'error' && (
                <button
                  onClick={handleDiscordJoin}
                  className="rounded-xl border border-indigo-700/50 bg-indigo-900/30 px-8 py-3 text-sm font-bold text-indigo-200 hover:bg-indigo-800/40 transition-all"
                >
                  Retry Joining Lobby
                </button>
              )}
              {discordReady && !discordInfo.isEmbedded && (
                <button
                  onClick={() => setScreen('online')}
                  className="rounded-xl border border-amber-700/50 bg-amber-900/30 px-8 py-3 text-sm font-bold text-amber-200 hover:bg-amber-800/40 transition-all"
                >
                  Use Online Multiplayer Instead
                </button>
              )}
            </div>
            {errorMsg && (
              <p className="rounded-xl border border-red-900/50 bg-red-950/30 p-3 text-sm text-red-400">
                {errorMsg}
              </p>
            )}
          </div>
        )}

        {/* ── Active room lobby (driven by store data from game:state) ── */}
        {inRoom && (
          <div className="space-y-6">
            {/* Room code bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-800/40 bg-amber-950/30 px-4 sm:px-5 py-3">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-widest text-amber-600/70">
                  {discordInfo.isEmbedded ? 'Voice Channel Lobby' : 'Room Code'}
                </div>
                <div className="text-lg sm:text-2xl font-mono font-bold tracking-[0.18em] sm:tracking-[0.3em] text-amber-200 truncate">
                  {onlineRoomCode}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-700/40 bg-amber-900/30 px-3 py-2 text-xs font-bold text-amber-300 hover:border-amber-500/50 hover:bg-amber-800/40 transition-all"
                >
                  {copied
                    ? <IconCheck className="w-3.5 h-3.5 text-green-400" />
                    : <IconCopy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <button onClick={handleBack} className="text-xs text-amber-700/60 hover:text-amber-500 transition-colors">
                  Leave
                </button>
              </div>
            </div>

            {/* Players list */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-widest text-amber-600/70">
                  Players — {players.length}/8
                </div>
                {isHost && (
                  <button
                    onClick={handleToggleBots}
                    className={[
                      'flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border transition-all',
                      fillWithBots
                        ? 'border-amber-500/50 bg-amber-700/30 text-amber-300'
                        : 'border-amber-900/40 bg-transparent text-amber-700/60 hover:text-amber-500',
                    ].join(' ')}
                  >
                    <IconBot className="w-3.5 h-3.5" />
                    {fillWithBots ? 'Bots ON' : 'Fill with Bots'}
                  </button>
                )}
              </div>

              <ul className="space-y-2">
                {players.map((p) => {
                  const pp = p as unknown as {
                    isHost?: boolean; isReady?: boolean; isBot?: boolean; avatarUrl?: string;
                  };
                  const isMe = p.id === onlinePlayerId;
                  return (
                    <li
                      key={p.id}
                      className={[
                        'flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors',
                        isMe
                          ? 'border-amber-600/50 bg-amber-900/30'
                          : 'border-amber-900/30 bg-amber-950/20',
                      ].join(' ')}
                    >
                      {/* Avatar */}
                      {pp.avatarUrl ? (
                        <img src={pp.avatarUrl} alt={p.name}
                          className="w-10 h-10 rounded-full object-cover border-2 border-amber-700/50" />
                      ) : (
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-amber-100 bg-amber-900/60 border-2 border-amber-700/50">
                          {pp.isBot ? <IconBot className="w-5 h-5" /> : p.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {pp.isHost && <IconCrown className="w-3.5 h-3.5 flex-shrink-0 text-amber-400" />}
                          <span className="truncate text-sm font-semibold text-amber-100">{p.name}</span>
                          {isMe && <span className="text-[10px] text-amber-600/70">(you)</span>}
                          {pp.isBot && (
                            <span className="rounded-full border border-amber-900/50 bg-amber-950/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700">
                              AI
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {p.isConnected
                          ? <IconWifi className="w-4 h-4 text-green-500/70" />
                          : <div className="w-2 h-2 rounded-full bg-red-600/70" />}
                        {pp.isReady || pp.isBot ? (
                          <span className="flex items-center gap-1 rounded-full bg-green-900/40 border border-green-700/40 px-2.5 py-0.5 text-[11px] font-bold text-green-400">
                            <IconCheck className="w-3 h-3" /> Ready
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-950/50 border border-amber-800/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                            Waiting
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Action bar */}
            <div className="flex gap-4">
              {!isHost && (
                <button
                  onClick={handleReady}
                  className={[
                    'flex-1 rounded-xl border py-3 text-sm font-bold transition-all',
                    isReady
                      ? 'border-green-700/60 bg-green-900/30 text-green-300 hover:bg-green-900/40'
                      : 'border-amber-700/50 bg-amber-900/30 text-amber-200 hover:bg-amber-800/40',
                  ].join(' ')}
                >
                  {isReady ? '✓ Ready!' : 'Set Ready'}
                </button>
              )}
              {isHost && (
                <button
                  onClick={handleStartGame}
                  disabled={!canStart}
                  className="flex-1 rounded-xl border border-amber-500/60 bg-gradient-to-b from-amber-700/60 to-amber-900/60 py-3 text-sm font-bold text-amber-100 hover:from-amber-600/60 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
                >
                  {canStart ? '🔨 Start Auction' : `Waiting (${readyCount}/${humanCount} ready)`}
                </button>
              )}
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-red-900/50 bg-red-950/30 p-3 text-sm text-red-400">
                {errorMsg}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
