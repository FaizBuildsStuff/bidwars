'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useGameStore } from '@/src/engine/gameStore';
import { DiscordContextInfo, initDiscordActivity } from '@/src/lib/discord';
import { transport } from '@/src/lib/networkTransport';
import { WoodenAuctionBoard } from './ui/WoodenAuctionBoard';
import { GameHUD } from './ui/GameHUD';
import { MultiplayerLobby } from './ui/MultiplayerLobby';

const AuctionScene = dynamic(
  () => import('./scene/AuctionScene').then((mod) => mod.AuctionScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#23100a] text-amber-200/80">
        <div className="text-sm font-semibold uppercase tracking-[0.2em]">
          Preparing Grand Auction Hall...
        </div>
      </div>
    ),
  }
);

export function BidWarsGame() {
  const phase = useGameStore((s) => s.phase);
  const tickSecond = useGameStore((s) => s.tickSecond);
  const setHumanName = useGameStore((s) => s.setHumanName);
  const isMultiplayer = useGameStore((s) => s.isMultiplayer);
  const applyServerState = useGameStore((s) => s.applyServerState);
  const startGame = useGameStore((s) => s.startGame);

  const [discordInfo, setDiscordInfo] = useState<DiscordContextInfo>({
    isEmbedded: false,
    authenticated: false,
    username: 'Challenger',
    userId: 'local-human',
    avatarUrl: null,
    instanceId: null,
    channelId: null,
    participants: [],
  });

  const [discordReady, setDiscordReady] = useState(false);

  // Track whether the multiplayer lobby is showing (phase=LOBBY and isMultiplayer requested)
  const [showLobby, setShowLobby] = useState(true);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // Initialize Discord Embedded App SDK (graceful fallback in standalone browser)
  useEffect(() => {
    let mounted = true;
    initDiscordActivity().then((info) => {
      if (!mounted) return;
      setDiscordInfo(info);
      setDiscordReady(true);
      if (info.isEmbedded && info.username) {
        setHumanName(info.username);
      }
    });
    return () => { mounted = false; };
  }, [setHumanName]);

  // Always subscribe to server state updates — regardless of lobby visibility.
  // The transport singleton holds only one callback so this single registration
  // is the authoritative sink for all game:state events in multiplayer.
  useEffect(() => {
    const unsubState = transport.onStateUpdate((state) => {
      setNetworkError(null);
      applyServerState(state);
    });
    const unsubErr = transport.onError((msg) => {
      if (msg) setNetworkError(msg);
    });
    return () => {
      unsubState();
      unsubErr();
    };
  }, [applyServerState]);

  // 1-second authoritative game tick (practice mode only — server drives multiplayer)
  useEffect(() => {
    if (phase === 'LOBBY' || phase === 'GAME_OVER') return;
    if (isMultiplayer) return; // server pushes game:state every second
    const timer = setInterval(() => { tickSecond(); }, 1000);
    return () => clearInterval(timer);
  }, [phase, tickSecond, isMultiplayer]);

  // When an online game starts (phase leaves LOBBY), hide the lobby overlay
  useEffect(() => {
    if (phase !== 'LOBBY') setShowLobby(false);
    if (phase === 'LOBBY') setShowLobby(true);
  }, [phase]);

  const handlePractice = () => {
    setShowLobby(false);
    startGame({ mode: 'local' });
  };

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#23100a]">
      {networkError && !showLobby && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-red-700/60 bg-red-950/95 px-4 py-2.5 text-xs font-medium text-red-200 shadow-2xl backdrop-blur">
          <span>{networkError}</span>
          <button
            onClick={() => setNetworkError(null)}
            className="rounded px-2 py-0.5 text-red-300 hover:bg-red-900/60"
          >
            Dismiss
          </button>
        </div>
      )}
      {showLobby && (
        <MultiplayerLobby
          discordInfo={discordInfo}
          discordReady={discordReady}
          onPractice={handlePractice}
        />
      )}
      <AuctionScene />
      <WoodenAuctionBoard />
      <GameHUD discordInfo={discordInfo} />
    </main>
  );
}
