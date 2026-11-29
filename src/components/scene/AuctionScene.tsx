'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useGameStore } from '@/src/engine/gameStore';
import { AuctionHall } from './AuctionHall';
import { AuctioneerCharacter, BidderCharacter } from './StylizedCharacters';
import { MysteryItem3D } from './MysteryItem3D';
import { CameraPreset, GamePhase } from '@/src/types/game';

/**
 * Smoothly animates camera & OrbitControls target on preset/phase changes,
 * while always allowing the user to freely drag-orbit and zoom around the table.
 */
function CameraRig({
  preset,
  phase,
  highestBidderSeat,
  totalSeats,
}: {
  preset: CameraPreset;
  phase: GamePhase;
  highestBidderSeat: number | null;
  totalSeats: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(true);
  const desiredPos = useRef(new THREE.Vector3(-5.35, 4.65, 6.45));
  const desiredTarget = useRef(new THREE.Vector3(0.15, 1.28, -0.6));

  useEffect(() => {
    if (preset === 'free') {
      animatingRef.current = false;
      return;
    }

    if (preset === 'pedestal' || phase === 'REVEAL' || phase === 'INTRO') {
      desiredPos.current.set(-2.0, 2.9, 2.95);
      desiredTarget.current.set(0, 1.92, 0);
    } else if (preset === 'auctioneer' || phase === 'SOLD') {
      desiredPos.current.set(-0.4, 3.2, -2.5);
      desiredTarget.current.set(0, 2.1, -7.8);
    } else if (
      (phase === 'BIDDING' || phase === 'GOING_ONCE') &&
      highestBidderSeat !== null
    ) {
      // Dynamic camera tracking: focus on the player who just placed the highest bid
      const startAngle = Math.PI * 0.62;
      const span = Math.PI * 1.32;
      const step = totalSeats > 1 ? span / (totalSeats - 1) : 0;
      const angle = startAngle + highestBidderSeat * step;

      const bx = Math.cos(angle) * 4.72;
      const bz = Math.sin(angle) * 4.72;

      // Position camera across the center pedestal looking directly at the active bidder
      desiredPos.current.set(-Math.cos(angle) * 2.5, 3.25, -Math.sin(angle) * 2.5);
      desiredTarget.current.set(bx * 0.72, 1.55, bz * 0.72);
    } else {
      // Overview: frames all seated bidders (including "You"), table, & spacious salon
      desiredPos.current.set(-5.35, 4.65, 6.45);
      desiredTarget.current.set(0.15, 1.28, -0.6);
    }
    animatingRef.current = true;
  }, [preset, phase, highestBidderSeat, totalSeats]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;

    const step = 1 - Math.exp(-delta * 2.4);
    camera.position.lerp(desiredPos.current, step);
    controlsRef.current.target.lerp(desiredTarget.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.04 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.04
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={3.2}
      maxDistance={8.8}
      maxPolarAngle={Math.PI / 2.25}
      minPolarAngle={0.25}
      onStart={() => {
        // Immediately yield to user drag/zoom
        animatingRef.current = false;
      }}
    />
  );
}

export function AuctionScene() {
  const players = useGameStore((s) => s.players);
  const phase = useGameStore((s) => s.phase);
  const currentRound = useGameStore((s) => s.currentRound);
  const items = useGameStore((s) => s.items);
  const highestBidderId = useGameStore((s) => s.highestBidderId);
  const gavelSwingCount = useGameStore((s) => s.gavelSwingCount);
  const cameraPreset = useGameStore((s) => s.cameraPreset);

  const currentItem = items[currentRound - 1] ?? items[0];
  const highestBidderSeat = useMemo(() => {
    if (!highestBidderId) return null;
    const found = players.find((p) => p.id === highestBidderId);
    return found ? found.seatIndex : null;
  }, [players, highestBidderId]);

  // Match the exact seat angles used in AuctionHall; keep back arc open for Auctioneer Desk
  const seatPositions = useMemo(() => {
    const count = players.length;
    const startAngle = Math.PI * 0.62;
    const span = Math.PI * 1.32;
    const step = count > 1 ? span / (count - 1) : 0;
    const radius = 4.72;

    return players.map((_, i) => {
      const angle = startAngle + i * step;
      return {
        pos: [Math.cos(angle) * radius, 0.14, Math.sin(angle) * radius] as [number, number, number],
        rotY: -angle - Math.PI / 2,
      };
    });
  }, [players]);

  return (
    <div className="relative h-full w-full select-none">
      <Canvas
        dpr={[1, 1.25]}
        camera={{ position: [-5.35, 4.65, 6.45], fov: 43, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
      >
        <color attach="background" args={['#241610']} />
        <fog attach="fog" args={['#2b1a12', 14, 28]} />

        {/* Procedural Studio Warm Champagne IBL Environment */}
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#ffe4b8"
            position={[0, 7, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[11, 11, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#ffc48c"
            position={[-6, 3.5, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[6, 4, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.8}
            color="#7dd3fc"
            position={[0, 3, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[2, 2, 1]}
          />
        </Environment>

        {/* Warm VIP Salon Lighting */}
        <ambientLight intensity={0.68} color="#ffe3bf" />
        <hemisphereLight args={['#ffe8c8', '#3d2214', 0.58]} />
        <directionalLight position={[-3.5, 8.5, 4.5]} intensity={1.75} color="#fff0d6" />
        <pointLight position={[-2.2, 5.2, -1.2]} intensity={3.2} distance={12} color="#ffd99c" />

        <CameraRig
          preset={cameraPreset}
          phase={phase}
          highestBidderSeat={highestBidderSeat}
          totalSeats={players.length}
        />

        {/* 3D Auction Room & Props */}
        <AuctionHall seatCount={players.length} />

        {/* Auctioneer behind elevated desk */}
        <AuctioneerCharacter phase={phase} gavelSwingCount={gavelSwingCount} />

        {/* Seated 3D Bidders around the circular table */}
        {players.map((player, idx) => (
          <BidderCharacter
            key={player.id}
            player={player}
            position={seatPositions[idx].pos}
            rotationY={seatPositions[idx].rotY}
            isHighestBidder={player.id === highestBidderId}
            phase={phase}
          />
        ))}

        {/* Animated Mystery Item on Central Pedestal */}
        {currentItem && <MysteryItem3D item={currentItem} phase={phase} />}
      </Canvas>
    </div>
  );
}
