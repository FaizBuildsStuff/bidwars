'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Billboard } from '@react-three/drei';
import { CharacterArchetype, GamePhase, Player } from '@/src/types/game';
import { useGameStore } from '@/src/engine/gameStore';
import { getHallTextureAtlas } from './proceduralTextures';

// Shared sculpted geometries created once for 60 FPS across all characters
let sharedGeos: {
  torso: THREE.LatheGeometry;
  topHat: THREE.LatheGeometry;
  bowlerHat: THREE.LatheGeometry;
  mustacheCurve: THREE.TubeGeometry;
} | null = null;

function getSharedCharacterGeos() {
  if (sharedGeos) return sharedGeos;

  // Chunky, rounded stylized torso profile
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.35, 0.14),
    new THREE.Vector2(0.33, 0.36),
    new THREE.Vector2(0.28, 0.52),
    new THREE.Vector2(0.16, 0.59),
    new THREE.Vector2(0.0, 0.6),
  ];
  const torso = new THREE.LatheGeometry(torsoPts, 24);

  // Curved top hat profile
  const topHatPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.02),
    new THREE.Vector2(0.34, 0.05),
    new THREE.Vector2(0.21, 0.06),
    new THREE.Vector2(0.24, 0.44),
    new THREE.Vector2(0.0, 0.44),
  ];
  const topHat = new THREE.LatheGeometry(topHatPts, 24);

  // Bowler hat profile
  const bowlerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.22, 0.06),
    new THREE.Vector2(0.22, 0.18),
    new THREE.Vector2(0.15, 0.27),
    new THREE.Vector2(0.0, 0.29),
  ];
  const bowlerHat = new THREE.LatheGeometry(bowlerPts, 24);

  // Curled handlebar mustache curve
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.015, -0.02),
    new THREE.Vector3(-0.07, -0.015, 0.015),
    new THREE.Vector3(0.0, 0.0, 0.02),
    new THREE.Vector3(0.07, -0.015, 0.015),
    new THREE.Vector3(0.14, 0.015, -0.02),
  ]);
  const mustacheCurve = new THREE.TubeGeometry(curve, 16, 0.026, 8, false);

  sharedGeos = { torso, topHat, bowlerHat, mustacheCurve };
  return sharedGeos;
}

function Nameplate3D({
  label,
  isHighestBidder,
  hasPassed,
}: {
  label: string;
  isHighestBidder: boolean;
  hasPassed: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 96);

    const bg = isHighestBidder
      ? 'rgba(120, 53, 15, 0.94)'
      : hasPassed
        ? 'rgba(28, 25, 23, 0.72)'
        : 'rgba(32, 18, 12, 0.88)';
    const border = isHighestBidder
      ? 'rgba(252, 211, 77, 0.95)'
      : hasPassed
        ? 'rgba(120, 113, 108, 0.45)'
        : 'rgba(194, 130, 56, 0.72)';
    const textCol = isHighestBidder ? '#fef3c7' : hasPassed ? '#a8a29e' : '#f9ebd2';

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.roundRect(16, 16, 480, 64, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 49, 440);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [label, isHighestBidder, hasPassed]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <Billboard position={[0, 2.26, 0]} follow>
      <mesh>
        <planeGeometry args={[1.55, 0.29]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

function SculptedHand({ skinColor }: { skinColor: string }) {
  return (
    <group>
      {/* Palm */}
      <mesh>
        <sphereGeometry args={[0.078, 12, 10]} />
        <meshStandardMaterial color={skinColor} roughness={0.52} />
      </mesh>
      {/* Thumb */}
      <mesh position={[-0.055, 0.015, 0.035]} rotation={[0.4, 0, 0.5]}>
        <capsuleGeometry args={[0.022, 0.04, 4, 8]} />
        <meshStandardMaterial color={skinColor} roughness={0.52} />
      </mesh>
      {/* Curled fingers */}
      {[-0.03, 0.0, 0.03].map((x, idx) => (
        <mesh key={idx} position={[x, -0.02, 0.062]} rotation={[0.85, 0, 0]}>
          <capsuleGeometry args={[0.019, 0.04, 4, 8]} />
          <meshStandardMaterial color={skinColor} roughness={0.52} />
        </mesh>
      ))}
    </group>
  );
}

interface BidderCharacterProps {
  player: Player;
  position: [number, number, number];
  rotationY: number;
  isHighestBidder: boolean;
  phase: GamePhase;
}

export const BidderCharacter = React.memo(function BidderCharacter({
  player,
  position,
  rotationY,
  isHighestBidder,
  phase,
}: BidderCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef(0);

  const atlas = useMemo(() => getHallTextureAtlas(), []);
  const geos = useMemo(() => getSharedCharacterGeos(), []);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const isLocalPlayer = player.id === localPlayerId;

  const skinColor = useMemo(() => {
    switch (player.archetype) {
      case 'keffiyeh':
        return '#d49a73';
      case 'crimson':
        return '#eab696';
      case 'lady':
        return '#f2c6ac';
      default:
        return '#e7b18e';
    }
  }, [player.archetype]);

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;
    const bidElapsed = (Date.now() - player.lastBidAt) / 1000;
    const isBiddingNow = bidElapsed < 1.35;

    if (rootRef.current) {
      const breathe = Math.sin(t * 1.9 + player.seatIndex) * 0.014;
      const lean = isBiddingNow ? 0.14 : player.hasPassed ? -0.07 : 0;
      rootRef.current.position.y = position[1] + breathe;
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, lean, 0.12);
    }

    if (headRef.current) {
      const lookYaw = Math.sin(t * 0.68 + player.seatIndex * 1.7) * 0.16;
      const lookPitch = isHighestBidder ? -0.06 : Math.sin(t * 0.9 + player.seatIndex) * 0.04;
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, lookYaw, 0.08);
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, lookPitch, 0.08);
    }

    // Natural periodic blinking
    const blinkCycle = (t + player.seatIndex * 1.37) % 4.2;
    const blinkScale = blinkCycle > 4.02 ? 1.0 : 0.18;
    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.scale.y = blinkScale;
      rightLidRef.current.scale.y = blinkScale;
    }

    if (rightArmRef.current) {
      const targetRaise = isBiddingNow
        ? -1.42
        : isHighestBidder && phase === 'BIDDING'
          ? -0.52
          : 0.06;
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        targetRaise,
        0.18
      );
    }
  });

  return (
    <group ref={rootRef} position={position} rotation={[0, rotationY, 0]}>
      {/* Sculpted Torso & Outfit */}
      <CharacterOutfit
        archetype={player.archetype}
        torsoGeo={geos.torso}
        dragonTex={atlas.dragon}
        keffiyehTex={atlas.keffiyeh}
      />

      {/* Left Arm & Sculpted Hand */}
      <group position={[-0.36, 1.06, 0.08]} rotation={[0.45, 0, 0.18]}>
        <mesh position={[0, -0.17, 0]}>
          <capsuleGeometry args={[0.09, 0.22, 6, 12]} />
          <meshStandardMaterial color={getSleeveColor(player.archetype)} roughness={0.65} />
        </mesh>
        <group position={[0, -0.35, 0.04]}>
          <SculptedHand skinColor={skinColor} />
        </group>
      </group>

      {/* Right Arm (Animated Bidding Arm) */}
      <group ref={rightArmRef} position={[0.36, 1.08, 0.08]} rotation={[0.06, 0, -0.18]}>
        <mesh position={[0, -0.17, 0]}>
          <capsuleGeometry args={[0.09, 0.22, 6, 12]} />
          <meshStandardMaterial color={getSleeveColor(player.archetype)} roughness={0.65} />
        </mesh>
        <group position={[0, -0.35, 0.04]}>
          <SculptedHand skinColor={skinColor} />
        </group>
      </group>

      {/* Sculpted Head, Blinking Eyes & Facial Details */}
      <group ref={headRef} position={[0, 1.46, 0.02]}>
        <mesh>
          <sphereGeometry args={[0.275, 22, 20]} />
          <meshStandardMaterial color={skinColor} roughness={0.5} />
        </mesh>

        {/* Ears */}
        {[-0.265, 0.265].map((x, idx) => (
          <mesh key={idx} position={[x, -0.02, -0.02]}>
            <sphereGeometry args={[0.065, 10, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.52} />
          </mesh>
        ))}

        {/* Expressive Eyes with Glossy Iris + Blinking Eyelids */}
        {[-0.098, 0.098].map((x, idx) => (
          <group key={idx} position={[x, 0.04, 0.235]}>
            <mesh>
              <sphereGeometry args={[0.056, 14, 14]} />
              <meshStandardMaterial color="#f9f8f6" roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.04]}>
              <sphereGeometry args={[0.028, 12, 12]} />
              <meshStandardMaterial color="#1a1412" roughness={0.15} />
            </mesh>
            {/* Blinking Upper Eyelid */}
            <mesh
              ref={idx === 0 ? leftLidRef : rightLidRef}
              position={[0, 0.028, 0.012]}
            >
              <sphereGeometry args={[0.059, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color={skinColor} roughness={0.52} />
            </mesh>
          </group>
        ))}

        {/* Rounded Nose */}
        <mesh position={[0, -0.02, 0.275]}>
          <sphereGeometry args={[0.054, 12, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.48} />
        </mesh>

        {/* Archetype Hair / Hats / Mustaches */}
        <CharacterHeadgear
          archetype={player.archetype}
          keffiyehTex={atlas.keffiyeh}
          geos={geos}
        />
      </group>

      <Nameplate3D
        label={`${player.name}${isLocalPlayer ? ' (You)' : ''}${
          isHighestBidder ? ' • Leading' : player.hasPassed ? ' • Passed' : ''
        }`}
        isHighestBidder={isHighestBidder}
        hasPassed={player.hasPassed}
      />
    </group>
  );
});

interface AuctioneerCharacterProps {
  phase: GamePhase;
  gavelSwingCount: number;
}

export const AuctioneerCharacter = React.memo(function AuctioneerCharacter({
  phase,
  gavelSwingCount,
}: AuctioneerCharacterProps) {
  const headRef = useRef<THREE.Group>(null);
  const gavelArmRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const lastSwingRef = useRef(0);
  const swingAnimRef = useRef(0);
  const elapsedRef = useRef(0);

  const geos = useMemo(() => getSharedCharacterGeos(), []);

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;

    if (gavelSwingCount !== lastSwingRef.current) {
      lastSwingRef.current = gavelSwingCount;
      swingAnimRef.current = 1.0;
    }
    if (swingAnimRef.current > 0) {
      swingAnimRef.current = Math.max(0, swingAnimRef.current - delta * 0.95);
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.55) * 0.22;
      headRef.current.rotation.x = 0.14 + Math.sin(t * 1.1) * 0.04;
    }

    const blinkCycle = t % 3.8;
    const blinkScale = blinkCycle > 3.64 ? 1.0 : 0.18;
    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.scale.y = blinkScale;
      rightLidRef.current.scale.y = blinkScale;
    }

    if (gavelArmRef.current) {
      // Resting pose: arm held forward above the desk top so gavel is clearly visible
      let targetRotX = -0.88;
      if (phase === 'GOING_ONCE') {
        // Raised high in anticipation
        targetRotX = -1.78 + Math.sin(t * 9) * 0.16;
      } else if (swingAnimRef.current > 0) {
        // Crisp 2-strike gavel slam down onto the sounding block
        const strike = Math.abs(Math.sin(swingAnimRef.current * Math.PI * 2));
        targetRotX = -0.72 - strike * 1.25;
      } else if (phase === 'SOLD') {
        targetRotX = -0.75;
      }
      gavelArmRef.current.rotation.x = THREE.MathUtils.lerp(
        gavelArmRef.current.rotation.x,
        targetRotX,
        0.32
      );
    }
  });

  return (
    <group position={[0, 0.92, -8.25]} rotation={[0, 0, 0]}>
      {/* Lathed Olive-Green Jacket Torso */}
      <mesh geometry={geos.torso} position={[0, 0.66, 0]}>
        <meshStandardMaterial color="#3c5222" roughness={0.68} />
      </mesh>
      {/* Flush-fitted Shirt Collar & Tie */}
      <mesh position={[0, 1.15, 0.24]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.14, 0.2, 0.04]} />
        <meshStandardMaterial color="#e8dec9" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.09, 0.265]}>
        <boxGeometry args={[0.045, 0.2, 0.02]} />
        <meshStandardMaterial color="#8c321b" roughness={0.55} />
      </mesh>

      {/* Left Arm */}
      <group position={[-0.36, 1.12, 0.1]} rotation={[0.55, 0, 0.15]}>
        <mesh position={[0, -0.17, 0]}>
          <capsuleGeometry args={[0.09, 0.22, 6, 12]} />
          <meshStandardMaterial color="#3c5222" roughness={0.68} />
        </mesh>
        <group position={[0, -0.35, 0.04]}>
          <SculptedHand skinColor="#e6af8c" />
        </group>
      </group>

      {/* Right Gavel Arm (raised above desk so gavel strikes are clearly visible) */}
      <group ref={gavelArmRef} position={[0.34, 1.24, 0.14]} rotation={[-0.88, 0, -0.1]}>
        <mesh position={[0, -0.17, 0]}>
          <capsuleGeometry args={[0.09, 0.22, 6, 12]} />
          <meshStandardMaterial color="#3c5222" roughness={0.68} />
        </mesh>
        <group position={[0, -0.35, 0.04]}>
          <SculptedHand skinColor="#e6af8c" />
        </group>
        {/* Wooden Gavel */}
        <group position={[0, -0.36, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.025, 0.028, 0.42, 10]} />
            <meshStandardMaterial color="#6e3f1d" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.068, 0.068, 0.22, 14]} />
            <meshStandardMaterial color="#3d1e0c" roughness={0.38} />
          </mesh>
        </group>
      </group>

      {/* Head */}
      <group ref={headRef} position={[0, 1.5, 0.02]}>
        <mesh>
          <sphereGeometry args={[0.27, 22, 20]} />
          <meshStandardMaterial color="#e6af8c" roughness={0.5} />
        </mesh>
        {[-0.095, 0.095].map((x, idx) => (
          <group key={idx} position={[x, 0.04, 0.23]}>
            <mesh>
              <sphereGeometry args={[0.052, 12, 12]} />
              <meshStandardMaterial color="#f8f8f8" roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.038]}>
              <sphereGeometry args={[0.025, 10, 10]} />
              <meshStandardMaterial color="#181414" roughness={0.18} />
            </mesh>
            <mesh ref={idx === 0 ? leftLidRef : rightLidRef} position={[0, 0.025, 0.01]}>
              <sphereGeometry args={[0.055, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color="#e6af8c" roughness={0.5} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.02, 0.27]}>
          <sphereGeometry args={[0.052, 12, 12]} />
          <meshStandardMaterial color="#e6af8c" roughness={0.48} />
        </mesh>
        {/* Curled Handlebar Mustache */}
        <mesh geometry={geos.mustacheCurve} position={[0, -0.068, 0.25]}>
          <meshStandardMaterial color="#59351e" roughness={0.72} />
        </mesh>
        {/* Lathed Bowler Hat */}
        <group position={[0, 0.15, 0]} rotation={[-0.08, 0, 0]}>
          <mesh geometry={geos.bowlerHat}>
            <meshStandardMaterial color="#573a24" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.224, 0.224, 0.045, 24]} />
            <meshStandardMaterial color="#2a1b10" roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
});

function getSleeveColor(archetype: CharacterArchetype): string {
  switch (archetype) {
    case 'tophat':
      return '#2c3138';
    case 'crimson':
      return '#9b2416';
    case 'keffiyeh':
      return '#4a473f';
    case 'suspenders':
      return '#d9c6b0';
    case 'lady':
      return '#22594a';
    case 'banker':
      return '#222c42';
    case 'detective':
      return '#a88f68';
    case 'baron':
      return '#661c29';
  }
}

function CharacterOutfit({
  archetype,
  torsoGeo,
  dragonTex,
  keffiyehTex,
}: {
  archetype: CharacterArchetype;
  torsoGeo: THREE.BufferGeometry;
  dragonTex: THREE.CanvasTexture;
  keffiyehTex: THREE.CanvasTexture;
}) {
  if (archetype === 'crimson') {
    return (
      <group>
        <mesh geometry={torsoGeo} position={[0, 0.64, 0]}>
          <meshStandardMaterial map={dragonTex} roughness={0.52} />
        </mesh>
        <mesh position={[0, 1.23, 0]}>
          <cylinderGeometry args={[0.17, 0.19, 0.09, 18]} />
          <meshStandardMaterial color="#871c10" roughness={0.52} />
        </mesh>
      </group>
    );
  }

  if (archetype === 'keffiyeh') {
    return (
      <group>
        <mesh geometry={torsoGeo} position={[0, 0.64, 0]}>
          <meshStandardMaterial color="#4a473f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.15, -0.02]}>
          <coneGeometry args={[0.31, 0.34, 20]} />
          <meshStandardMaterial map={keffiyehTex} roughness={0.78} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh geometry={torsoGeo} position={[0, 0.64, 0]}>
        <meshStandardMaterial color={getSleeveColor(archetype)} roughness={0.66} />
      </mesh>

      {archetype === 'tophat' && (
        <>
          <mesh position={[0, 1.04, 0.21]}>
            <boxGeometry args={[0.2, 0.3, 0.12]} />
            <meshStandardMaterial color="#6e4324" roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.06, 0.28]}>
            <boxGeometry args={[0.05, 0.24, 0.03]} />
            <meshStandardMaterial color="#b32b1c" roughness={0.48} />
          </mesh>
        </>
      )}

      {archetype === 'suspenders' && (
        <>
          {[-0.12, 0.12].map((x, idx) => (
            <mesh key={idx} position={[x, 1.0, 0]}>
              <boxGeometry args={[0.06, 0.44, 0.5]} />
              <meshStandardMaterial color="#6e472b" roughness={0.6} />
            </mesh>
          ))}
        </>
      )}

      {archetype === 'lady' && (
        <mesh position={[0, 1.2, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.028, 10, 20]} />
          <meshStandardMaterial color="#f5f0e6" roughness={0.22} metalness={0.1} />
        </mesh>
      )}
    </group>
  );
}

function CharacterHeadgear({
  archetype,
  keffiyehTex,
  geos,
}: {
  archetype: CharacterArchetype;
  keffiyehTex: THREE.CanvasTexture;
  geos: ReturnType<typeof getSharedCharacterGeos>;
}) {
  switch (archetype) {
    case 'tophat':
      return (
        <group>
          <mesh geometry={geos.mustacheCurve} position={[0, -0.065, 0.25]}>
            <meshStandardMaterial color="#4a2915" roughness={0.72} />
          </mesh>
          <group position={[0, 0.18, 0]} rotation={[-0.06, 0, 0]}>
            <mesh geometry={geos.topHat}>
              <meshStandardMaterial color="#222121" roughness={0.56} />
            </mesh>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.218, 0.218, 0.055, 24]} />
              <meshStandardMaterial color="#662717" roughness={0.45} />
            </mesh>
          </group>
        </group>
      );

    case 'crimson':
      return (
        <group>
          {[-0.1, 0.1].map((x, idx) => (
            <mesh
              key={idx}
              position={[x, 0.12, 0.24]}
              rotation={[0, 0, idx === 0 ? 0.18 : -0.18]}
            >
              <capsuleGeometry args={[0.022, 0.07, 6, 8]} />
              <meshStandardMaterial color="#f0ece6" roughness={0.7} />
            </mesh>
          ))}
          {[-0.25, 0.25].map((x, idx) => (
            <mesh key={idx} position={[x, 0.04, -0.05]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color="#ece8e1" roughness={0.75} />
            </mesh>
          ))}
        </group>
      );

    case 'keffiyeh':
      return (
        <group>
          <mesh position={[0, 0.08, -0.02]}>
            <sphereGeometry args={[0.305, 20, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial map={keffiyehTex} roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.25, 0.034, 10, 24]} />
            <meshStandardMaterial color="#241e1c" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.23, 0.032, 10, 24]} />
            <meshStandardMaterial color="#241e1c" roughness={0.62} />
          </mesh>
        </group>
      );

    case 'suspenders':
      return (
        <group>
          <mesh position={[0, 0.13, -0.02]}>
            <sphereGeometry args={[0.295, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#754c29" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.24, 0.11]} rotation={[0.3, 0, 0]}>
            <capsuleGeometry args={[0.11, 0.22, 6, 12]} />
            <meshStandardMaterial color="#754c29" roughness={0.62} />
          </mesh>
          <mesh geometry={geos.mustacheCurve} position={[0, -0.065, 0.25]} scale={[0.85, 0.85, 0.85]}>
            <meshStandardMaterial color="#5c391c" roughness={0.72} />
          </mesh>
        </group>
      );

    case 'lady':
      return (
        <group>
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.295, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color="#22594a" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.31, 0.33, 0.06, 20]} />
            <meshStandardMaterial color="#c9a14a" roughness={0.42} metalness={0.35} />
          </mesh>
        </group>
      );

    case 'detective':
      return (
        <group>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.34, 0.34, 0.035, 22]} />
            <meshStandardMaterial color="#3d352e" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.2, 0.23, 0.19, 18]} />
            <meshStandardMaterial color="#473e36" roughness={0.68} />
          </mesh>
        </group>
      );

    default:
      return (
        <group>
          <mesh position={[0, 0.12, -0.03]}>
            <sphereGeometry args={[0.29, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial
              color={archetype === 'baron' ? '#d9d4cc' : '#57524c'}
              roughness={0.68}
            />
          </mesh>
        </group>
      );
  }
}
