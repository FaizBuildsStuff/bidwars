'use client';

import React, { useMemo, useState } from 'react';
import {
  Camera,
  Volume2,
  VolumeX,
  Gavel,
  Sparkles,
  Trophy,
  Users,
  RotateCcw,
} from 'lucide-react';
import { useGameStore } from '@/src/engine/gameStore';
import { CameraPreset } from '@/src/types/game';
import { DiscordContextInfo } from '@/src/lib/discord';

export function GameHUD({ discordInfo }: { discordInfo: DiscordContextInfo }) {
  const phase = useGameStore((s) => s.phase);
  const config = useGameStore((s) => s.config);
  const currentRound = useGameStore((s) => s.currentRound);
  const items = useGameStore((s) => s.items);
  const players = useGameStore((s) => s.players);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const currentBid = useGameStore((s) => s.currentBid);
  const highestBidderId = useGameStore((s) => s.highestBidderId);
  const roundHistory = useGameStore((s) => s.roundHistory);
  const auctioneerMessage = useGameStore((s) => s.auctioneerMessage);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const soundEnabled = useGameStore((s) => s.soundEnabled);

  const startGame = useGameStore((s) => s.startGame);
  const placeBid = useGameStore((s) => s.placeBid);
  const passRound = useGameStore((s) => s.passRound);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const resetToLobby = useGameStore((s) => s.resetToLobby);

  const [playerCount, setPlayerCount] = useState(config.playerCount);
  const [humanName, setHumanName] = useState(discordInfo.username || 'Challenger');

  const currentItem = items[currentRound - 1] ?? items[0];
  const localPlayer = players.find((p) => p.id === localPlayerId) ?? players[0];
  const latestResult = roundHistory[roundHistory.length - 1];

  const isBiddingOpen = phase === 'BIDDING' || phase === 'GOING_ONCE';
  const isLeading = highestBidderId === localPlayer.id;
  const minBid = highestBidderId === null ? currentItem.startingBid : currentBid + 100;

  const finalStandings = useMemo(() => {
    return [...players]
      .map((p) => {
        const itemsValue = p.inventory.reduce((acc, i) => acc + i.actualValue, 0);
        const totalPaid = p.inventory.reduce((acc, i) => acc + i.paidPrice, 0);
        const netWorth = p.cash;
        const netProfit = netWorth - 10_000;
        return { ...p, itemsValue, totalPaid, netWorth, netProfit };
      })
      .sort((a, b) => b.netWorth - a.netWorth);
  }, [players]);

  const cameraButtons: Array<{ id: CameraPreset; label: string }> = [
    { id: 'overview', label: 'Hall' },
    { id: 'pedestal', label: 'Item' },
    { id: 'auctioneer', label: 'Desk' },
    { id: 'free', label: 'Orbit' },
  ];

  return (
    <>
      {/* Top-Left Auctioneer Callout & Camera Controls */}
      {phase !== 'LOBBY' && (
        <div className="pointer-events-none fixed left-3 top-3 z-20 flex max-w-[calc(100vw-24px)] flex-col gap-2 font-sans sm:left-5 sm:top-4 sm:max-w-[440px]">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#120906]/88 px-3.5 py-2 shadow-lg backdrop-blur-xl">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
              <Gavel className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300/90">
                Auctioneer • Round {currentRound}/{config.totalRounds}
              </div>
              <div className="truncate text-xs font-medium text-white/95 sm:text-sm">
                {auctioneerMessage}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#120906]/85 p-1 backdrop-blur-xl">
              <Camera className="ml-1.5 h-3.5 w-3.5 text-amber-300/80" />
              {cameraButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setCameraPreset(btn.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    cameraPreset === btn.id
                      ? 'bg-amber-500/25 text-amber-200'
                      : 'text-white/55 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleSound}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#120906]/85 text-amber-200 backdrop-blur-xl hover:bg-white/10"
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          {/* Left-Side Modern Wallet & Spend Card */}
          {localPlayer && (
            <div className="pointer-events-auto grid grid-cols-3 gap-2 rounded-xl border border-white/15 bg-[#120906]/88 px-3.5 py-2.5 shadow-lg backdrop-blur-xl">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                  Wallet
                </div>
                <div className="text-xs font-bold text-amber-300 sm:text-sm">
                  ${localPlayer.cash.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                  Spent
                </div>
                <div className="text-xs font-bold text-white/90 sm:text-sm">
                  ${localPlayer.inventory.reduce((s, i) => s + i.paidPrice, 0).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                  Won ({localPlayer.inventory.length})
                </div>
                {(() => {
                  const net = localPlayer.inventory.reduce((s, i) => s + i.profit, 0);
                  return (
                    <div
                      className={`text-xs font-bold sm:text-sm ${
                        net > 0 ? 'text-emerald-400' : net < 0 ? 'text-rose-400' : 'text-white/75'
                      }`}
                    >
                      {net >= 0 ? `+$${net.toLocaleString()}` : `-$${Math.abs(net).toLocaleString()}`}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cinematic Lot Showcase Hype Banner during INTRO */}
      {phase === 'INTRO' && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center px-4 font-sans">
          <div className="rounded-xl border border-amber-400/35 bg-[#120906]/90 px-6 py-3.5 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300">
              Lot #{currentRound} Showcase
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight text-white">
              {currentItem.name}
            </div>
            <div className="mt-0.5 text-xs text-white/60">
              {currentItem.era} · Opening Bid{' '}
              <span className="font-mono font-semibold text-amber-300">
                ${currentItem.startingBid.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Animated Actual-Value Reveal Banner */}
      {phase === 'REVEAL' && latestResult && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center px-4">
          <div className="pointer-events-auto w-full max-w-md rounded-xl border-4 border-[#593318] bg-[#1c100a]/95 p-4 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)] ring-1 ring-amber-400/40">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/70 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Appraisal Reveal • {latestResult.item.authenticity}
            </div>
            <h3 className="mt-2 font-sans text-lg font-bold tracking-tight text-amber-50">
              {latestResult.item.name}
            </h3>
            <div className="mt-2 font-mono text-2xl font-extrabold text-amber-300">
              True Value: ${latestResult.actualValue.toLocaleString()}
            </div>
            {latestResult.winnerName ? (
              <div className="mt-1.5 text-sm font-semibold">
                <span className="text-amber-200/80">
                  {latestResult.winnerName} paid ${latestResult.winningBid.toLocaleString()} •{' '}
                </span>
                <span
                  className={latestResult.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}
                >
                  {latestResult.profit >= 0 ? 'PROFIT +' : 'LOSS -'}$
                  {Math.abs(latestResult.profit).toLocaleString()}
                </span>
              </div>
            ) : (
              <div className="mt-1.5 text-sm text-stone-400">Item went unsold</div>
            )}
            <p className="mt-2 text-xs text-amber-100/75">{latestResult.item.revealNote}</p>
          </div>
        </div>
      )}

      {/* Bottom-Center Modern Bidding Console */}
      {phase !== 'LOBBY' && phase !== 'GAME_OVER' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3 font-sans sm:bottom-5">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#120906]/88 px-4 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
            {/* Player Cash Pill */}
            <div className="mr-1.5 border-r border-white/10 pr-3.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                Cash
              </div>
              <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                ${localPlayer.cash.toLocaleString()}
              </div>
            </div>

            {isBiddingOpen ? (
              localPlayer.hasPassed ? (
                <div className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/45">
                  Passed
                </div>
              ) : isLeading ? (
                <div className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-amber-300">
                  <Gavel className="h-4 w-4" />
                  <span>Leading at ${currentBid.toLocaleString()}</span>
                </div>
              ) : (
                <>
                  {[
                    {
                      label: highestBidderId === null ? `Bid $${minBid.toLocaleString()}` : '+$100',
                      amount: highestBidderId === null ? currentItem.startingBid : currentBid + 100,
                    },
                    {
                      label: '+$250',
                      amount: (highestBidderId === null ? currentItem.startingBid : currentBid) + 250,
                    },
                    {
                      label: '+$500',
                      amount: (highestBidderId === null ? currentItem.startingBid : currentBid) + 500,
                    },
                    {
                      label: '+$1,000',
                      amount: (highestBidderId === null ? currentItem.startingBid : currentBid) + 1000,
                    },
                  ].map((opt) => {
                    const affordable = opt.amount <= localPlayer.cash;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={!affordable}
                        onClick={() => placeBid(localPlayer.id, opt.amount)}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/20 px-3.5 py-2 font-mono text-xs font-semibold text-amber-200 tabular-nums transition hover:bg-amber-500/35 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        {opt.label}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => passRound(localPlayer.id)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/15 hover:text-white active:scale-95"
                  >
                    Pass
                  </button>
                </>
              )
            ) : (
              <div className="px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-white/60">
                {phase === 'INTRO' && 'Presenting Lot...'}
                {phase === 'SOLD' && 'Hammer Down!'}
                {phase === 'REVEAL' && 'Settling Profit...'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modern Indie Game Title Screen (Left-Anchored over Live 3D Hall) */}
      {phase === 'LOBBY' && (
        <div className="fixed inset-0 z-40 flex items-center bg-gradient-to-r from-[#110805]/95 via-[#110805]/65 to-transparent px-6 py-8 sm:px-14">
          <div className="w-full max-w-sm">
            {/* Subtle Edition & Mode Tagline */}
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-400/85">
              <span>Grand Auction House</span>
              <span className="h-1 w-1 rounded-full bg-amber-500/60" />
              <span className="text-amber-200/70">
                {discordInfo.isEmbedded ? 'Discord Activity' : 'Local Table'}
              </span>
            </div>

            {/* Game Title */}
            <h1 className="mt-3 font-sans text-5xl font-extrabold tracking-tight text-[#f6ead4] sm:text-6xl">
              BID WARS
            </h1>
            <div className="mt-4 h-px w-20 bg-amber-500/65" />

            <p className="mt-4 text-xs leading-relaxed tracking-wide text-[#d8c6ae]/80">
              10 Lots &nbsp;·&nbsp; $10,000 Starting Bankroll &nbsp;·&nbsp; Private Dossiers
            </p>

            {/* Minimalist Controls */}
            <div className="mt-8 space-y-6">
              <div>
                <label
                  htmlFor="bidder-name"
                  className="block text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/80"
                >
                  Bidder Alias
                </label>
                <input
                  id="bidder-name"
                  type="text"
                  maxLength={20}
                  value={humanName}
                  onChange={(e) => setHumanName(e.target.value)}
                  className="mt-1.5 w-full border-b border-amber-500/35 bg-transparent py-2 text-base font-medium tracking-wide text-[#f6ead4] placeholder-[#8c735b] outline-none transition-colors focus:border-amber-400"
                  placeholder="Enter your name"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/80">
                  <span>Seats at Table</span>
                  <span className="font-mono text-amber-200">{playerCount} Bidders</span>
                </div>
                <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                  {[2, 3, 4, 5, 6, 7, 8].map((count) => {
                    const selected = playerCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setPlayerCount(count)}
                        className={`py-2 font-mono text-xs font-bold transition-all ${
                          selected
                            ? 'border border-amber-300 bg-amber-500/90 text-[#160b06] shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                            : 'border border-amber-800/50 bg-[#1a0e09]/80 text-amber-200/75 hover:border-amber-600/70 hover:text-amber-100'
                        }`}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                startGame({
                  playerCount,
                  humanName: humanName.trim() || 'Challenger',
                  totalRounds: 10,
                  roundDurationSec: 20,
                  mode: 'local',
                })
              }
              className="mt-8 flex w-full items-center justify-center gap-2.5 border border-amber-300/70 bg-[#c98b36] py-3.5 text-xs font-extrabold uppercase tracking-[0.24em] text-[#140a05] shadow-[0_10px_30px_rgba(0,0,0,0.6)] transition hover:bg-[#dba04b] active:scale-[0.99]"
            >
              Take Your Seat
            </button>
          </div>
        </div>
      )}

      {/* Final Net-Worth Leaderboard Modal */}
      {phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border-[5px] border-[#593318] bg-[#1e120b]/95 p-6 text-amber-50 shadow-[0_25px_60px_rgba(0,0,0,0.85)] ring-1 ring-amber-400/30">
            <div className="flex items-center justify-center gap-2.5 text-center">
              <Trophy className="h-6 w-6 text-amber-400" />
              <h2 className="text-xl font-extrabold uppercase tracking-wider text-amber-100">
                Final Net-Worth Standings
              </h2>
            </div>

            <div className="mt-4 max-h-[320px] space-y-2 overflow-y-auto pr-1">
              {finalStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                    idx === 0
                      ? 'border-amber-400/70 bg-amber-950/70'
                      : p.isHuman
                        ? 'border-amber-700/60 bg-[#2b1a10]'
                        : 'border-amber-900/40 bg-[#170e09]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-800/70 font-mono text-xs font-bold text-amber-200">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-amber-100">
                        {p.name}
                        {p.isHuman ? ' (You)' : ''}
                      </div>
                      <div className="text-[11px] text-amber-200/65">
                        Cash ${p.cash.toLocaleString()} • {p.inventory.length} lots ($
                        {p.itemsValue.toLocaleString()})
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-sm font-extrabold text-amber-300">
                      ${p.netWorth.toLocaleString()}
                    </div>
                    <div
                      className={`text-[11px] font-semibold ${
                        p.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {p.netProfit >= 0 ? '+' : '-'}${Math.abs(p.netProfit).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={resetToLobby}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-700 py-3 text-sm font-bold uppercase tracking-wider text-amber-50 transition hover:bg-amber-600"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        </div>
      )}
    </>
  );
}
