'use client';

import React, { useMemo, useState } from 'react';
import {
  Gavel,
  Eye,
  History,
  Briefcase,
  Trophy,
  Clock,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { useGameStore } from '@/src/engine/gameStore';
import { ItemVisual } from './ItemVisual';

type BoardTab = 'live' | 'clues' | 'history' | 'inventory' | 'leaderboard';

export function WoodenAuctionBoard() {
  const [activeTab, setActiveTab] = useState<BoardTab>('live');
  const [collapsed, setCollapsed] = useState(false);

  const phase = useGameStore((s) => s.phase);
  const currentRound = useGameStore((s) => s.currentRound);
  const config = useGameStore((s) => s.config);
  const items = useGameStore((s) => s.items);
  const players = useGameStore((s) => s.players);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const currentBid = useGameStore((s) => s.currentBid);
  const highestBidderId = useGameStore((s) => s.highestBidderId);
  const bidHistory = useGameStore((s) => s.bidHistory);
  const timeLeft = useGameStore((s) => s.timeLeft);

  const currentItem = items[currentRound - 1] ?? items[0];
  const localPlayer = players.find((p) => p.id === localPlayerId) ?? players[0];
  const highestBidder = players.find((p) => p.id === highestBidderId) ?? null;

  const leaderboard = useMemo(() => {
    return [...players]
      .map((p) => {
        // Profit/loss is settled directly into cash upon reveal
        const netWorth = p.cash;
        return { ...p, netWorth };
      })
      .sort((a, b) => b.netWorth - a.netWorth);
  }, [players]);

  const tabs: Array<{ id: BoardTab; label: string; icon: React.ReactNode }> = [
    { id: 'live', label: 'Live', icon: <Gavel className="h-3.5 w-3.5" /> },
    { id: 'clues', label: 'Clues', icon: <Eye className="h-3.5 w-3.5" /> },
    { id: 'history', label: 'Bids', icon: <History className="h-3.5 w-3.5" /> },
    { id: 'inventory', label: 'Vault', icon: <Briefcase className="h-3.5 w-3.5" /> },
    { id: 'leaderboard', label: 'Ranks', icon: <Trophy className="h-3.5 w-3.5" /> },
  ];

  if (phase === 'LOBBY') return null;

  return (
    <aside
      className="pointer-events-auto fixed right-3 top-3 z-20 w-[310px] max-w-[calc(100vw-24px)] font-sans sm:right-5 sm:top-4 sm:w-[348px]"
      aria-label="Interactive Auction Board"
    >
      <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#120b08]/88 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-tight text-white/95">
              Auction Board
            </span>
            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
              {currentRound}/{config.totalRounds}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-md p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand Auction Board' : 'Collapse Auction Board'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>

        {!collapsed && (
          <>
            {/* Clean Modern Tabs */}
            <div className="grid grid-cols-5 border-b border-white/10 bg-white/[0.02]">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium tracking-wide transition-colors ${
                      active ? 'text-amber-300' : 'text-white/45 hover:text-white/80'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-amber-400" />}
                  </button>
                );
              })}
            </div>

            {/* Scannable Tab Content */}
            <div className="max-h-[260px] overflow-y-auto p-3.5 text-white">
              {activeTab === 'live' && (
                <div className="space-y-3">
                  {/* Visual Item Header */}
                  <div className="flex items-center gap-3">
                    <ItemVisual
                      category={currentItem.category}
                      accentColor={currentItem.accentColor}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold tracking-tight text-white">
                        {currentItem.name}
                      </h3>
                      <div className="mt-0.5 truncate text-[11px] text-white/50">
                        {currentItem.era}
                      </div>
                      <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/70 tabular-nums">
                        Est. ${currentItem.estimatedMin.toLocaleString()}–$
                        {currentItem.estimatedMax.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Bid & Countdown */}
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5">
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                        {highestBidder ? 'Current Bid' : 'Opening Bid'}
                      </div>
                      <div className="font-mono text-xl font-bold tracking-tight text-amber-300 tabular-nums">
                        ${currentBid.toLocaleString()}
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-sm font-bold tabular-nums ${
                        timeLeft <= 5 && (phase === 'BIDDING' || phase === 'GOING_ONCE')
                          ? 'bg-rose-500/20 text-rose-300 animate-pulse'
                          : 'bg-white/5 text-white/90'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {timeLeft}s
                    </div>
                  </div>

                  {/* Leader Line */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/50">Leader</span>
                    <span className="font-medium text-amber-200">
                      {highestBidder ? highestBidder.name : 'Open Lot'}
                    </span>
                  </div>
                </div>
              )}

              {activeTab === 'clues' && (
                <div className="space-y-2">
                  {localPlayer.privateClues.length === 0 ? (
                    <p className="py-4 text-center text-xs text-white/45">No clues yet.</p>
                  ) : (
                    localPlayer.privateClues.map((clue) => (
                      <div
                        key={clue.id}
                        className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
                          <span className="text-amber-300/90">{clue.hintType}</span>
                          <span
                            className={
                              clue.reliability === 'high'
                                ? 'text-emerald-400'
                                : clue.reliability === 'medium'
                                  ? 'text-amber-300'
                                  : 'text-white/45'
                            }
                          >
                            {clue.reliability}
                          </span>
                        </div>
                        <p className="leading-snug text-white/85">{clue.text}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'history' && (
                <div className="space-y-1.5">
                  {bidHistory.length === 0 ? (
                    <div className="py-6 text-center text-xs text-white/45">No bids yet.</div>
                  ) : (
                    bidHistory.map((bid, idx) => (
                      <div
                        key={bid.id}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                          idx === 0
                            ? 'border border-amber-400/35 bg-amber-500/10 text-white'
                            : 'bg-white/[0.03] text-white/75'
                        }`}
                      >
                        <span className="truncate font-medium">{bid.playerName}</span>
                        <span className="font-mono font-semibold text-amber-300 tabular-nums">
                          ${bid.amount.toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'inventory' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs">
                    <span className="text-white/55">Balance</span>
                    <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      ${localPlayer.cash.toLocaleString()}
                    </span>
                  </div>

                  {localPlayer.inventory.length === 0 ? (
                    <div className="py-5 text-center text-xs text-white/45">No lots won yet.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {localPlayer.inventory.map((entry) => (
                        <div
                          key={`${entry.round}-${entry.item.id}`}
                          className="flex items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-2 text-xs"
                        >
                          <span className="truncate pr-2 font-medium text-white/90">
                            {entry.item.name}
                          </span>
                          <span
                            className={`shrink-0 font-mono font-semibold tabular-nums ${
                              entry.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {entry.profit >= 0 ? '+' : '-'}${Math.abs(entry.profit).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'leaderboard' && (
                <div className="space-y-1.5">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                        entry.id === localPlayerId
                          ? 'border border-amber-400/35 bg-amber-500/10 text-white'
                          : 'bg-white/[0.03] text-white/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-mono text-[11px] font-bold text-white/45 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="truncate font-medium">
                          {entry.name}
                          {entry.isHuman ? ' (You)' : ''}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-amber-300 tabular-nums">
                        ${entry.netWorth.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
