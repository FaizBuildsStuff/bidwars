'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AuctionItem, GamePhase, ItemCategory } from '@/src/types/game';

interface MysteryItem3DProps {
  item: AuctionItem;
  phase: GamePhase;
}

/**
 * Museum-grade bespoke 3D auction items on the central display pedestal.
 * Every category has its own multi-part sculpted Lathe/Extrude/Tube geometry.
 */
export const MysteryItem3D = React.memo(function MysteryItem3D({
  item,
  phase,
}: MysteryItem3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const carrierRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);
  const introProgressRef = useRef(0);
  const pedestalBaseY = 2.16;

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;

    // Smooth ~5.5s intro showcase & carrier delivery
    if (phase === 'INTRO') {
      introProgressRef.current = Math.min(1, introProgressRef.current + delta * 0.18);
    } else {
      introProgressRef.current = 0;
    }

    const p = introProgressRef.current;
    // Phase A (0..0.45): carrier walks along open walkway to table edge
    // Phase B (0.45..0.85): item arcs from carrier's tray onto center pedestal
    const walkT = Math.min(1, p / 0.45);
    const walkEase = 1 - Math.pow(1 - walkT, 3);
    const deliverT = Math.max(0, Math.min(1, (p - 0.45) / 0.4));
    const deliverEase = 1 - Math.pow(1 - deliverT, 3);

    const carrierX = THREE.MathUtils.lerp(-3.4, 0, walkEase);
    const carrierZ = THREE.MathUtils.lerp(-5.6, -4.85, walkEase);

    if (carrierRef.current) {
      if (phase === 'INTRO') {
        carrierRef.current.visible = true;
        carrierRef.current.position.x = carrierX;
        carrierRef.current.position.z = carrierZ;
        carrierRef.current.position.y = 0.02 + Math.abs(Math.sin(t * 7)) * (walkT < 0.98 ? 0.04 : 0);
      } else {
        carrierRef.current.visible = false;
      }
    }

    if (groupRef.current) {
      const rotSpeed = phase === 'REVEAL' ? 1.1 : phase === 'INTRO' ? 0.75 : 0.5;
      groupRef.current.rotation.y = t * rotSpeed;

      // Item starts right on the carrier's tray (carrierZ + 0.45, y = 1.62) and arcs to center pedestal (0, 2.16, 0)
      const trayX = carrierX;
      const trayZ = carrierZ + 0.45;
      const trayY = 1.66;

      const targetX = phase === 'INTRO' ? THREE.MathUtils.lerp(trayX, 0, deliverEase) : 0;
      const targetZ = phase === 'INTRO' ? THREE.MathUtils.lerp(trayZ, 0, deliverEase) : 0;
      const arcLift = phase === 'INTRO' ? Math.sin(deliverT * Math.PI) * 1.1 : 0;
      const targetY =
        phase === 'INTRO'
          ? THREE.MathUtils.lerp(trayY, pedestalBaseY + 0.06, deliverEase) + arcLift
          : phase === 'REVEAL'
            ? pedestalBaseY + 0.22 + Math.sin(t * 2.8) * 0.04
            : pedestalBaseY + 0.06 + Math.sin(t * 2.0) * 0.03;

      groupRef.current.position.set(targetX, targetY, targetZ);

      const targetScale = phase === 'REVEAL' ? 1.18 : phase === 'INTRO' ? 1.05 : 1.0;
      groupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.08)
      );
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 0.35;
    }
  });

  return (
    <group>
      {/* Focused Showcase Light */}
      <pointLight
        position={[0, 2.55, 0]}
        color={item.accentColor}
        intensity={phase === 'REVEAL' ? 4.2 : phase === 'INTRO' ? 3.5 : 2.4}
        distance={3.8}
      />

      {/* Salon Attendant / Carrier standing on the open floor behind the table */}
      <group ref={carrierRef} position={[-3.4, 0.02, -5.6]} rotation={[0, 0, 0]} visible={false}>
        {/* Livery Coat */}
        <mesh position={[0, 1.05, 0]}>
          <capsuleGeometry args={[0.26, 0.45, 8, 14]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.62} />
        </mesh>
        {/* Gold Shoulder Epaulettes */}
        <mesh position={[0, 1.32, 0]}>
          <boxGeometry args={[0.58, 0.06, 0.22]} />
          <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.62, 0]}>
          <sphereGeometry args={[0.22, 16, 14]} />
          <meshStandardMaterial color="#e7b18e" roughness={0.5} />
        </mesh>
        {/* Pillbox Bellhop Hat */}
        <mesh position={[0, 1.82, 0]}>
          <cylinderGeometry args={[0.14, 0.15, 0.11, 16]} />
          <meshStandardMaterial color="#991b1b" roughness={0.55} />
        </mesh>
        {/* Golden Presentation Tray held forward */}
        <mesh position={[0, 1.36, 0.45]}>
          <cylinderGeometry args={[0.28, 0.24, 0.04, 18]} />
          <meshStandardMaterial color="#d4a038" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>

      {/* Subtle Rotating Brass Showcase Halo on Pedestal */}
      <mesh ref={ringRef} position={[0, 1.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.31, 0.008, 8, 36]} />
        <meshStandardMaterial
          color={item.accentColor}
          emissive={item.accentColor}
          emissiveIntensity={0.65}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>

      <group ref={groupRef} position={[0, pedestalBaseY, 0]}>
        <BespokeItemModel category={item.category} accentColor={item.accentColor} />
      </group>
    </group>
  );
});

function BespokeItemModel({
  category,
  accentColor,
}: {
  category: ItemCategory;
  accentColor: string;
}) {
  const geos = useMemo(() => {
    // Vase Lathe profile
    const vasePts = [
      new THREE.Vector2(0.0, -0.24),
      new THREE.Vector2(0.11, -0.24),
      new THREE.Vector2(0.1, -0.18),
      new THREE.Vector2(0.2, -0.02),
      new THREE.Vector2(0.19, 0.08),
      new THREE.Vector2(0.09, 0.17),
      new THREE.Vector2(0.085, 0.24),
      new THREE.Vector2(0.135, 0.3),
      new THREE.Vector2(0.115, 0.31),
      new THREE.Vector2(0.0, 0.25),
    ];
    const vase = new THREE.LatheGeometry(vasePts, 28);

    // Goblet Lathe profile
    const gobletPts = [
      new THREE.Vector2(0.0, -0.24),
      new THREE.Vector2(0.16, -0.24),
      new THREE.Vector2(0.14, -0.2),
      new THREE.Vector2(0.05, -0.15),
      new THREE.Vector2(0.035, -0.05),
      new THREE.Vector2(0.06, -0.01),
      new THREE.Vector2(0.04, 0.04),
      new THREE.Vector2(0.18, 0.16),
      new THREE.Vector2(0.19, 0.26),
      new THREE.Vector2(0.17, 0.26),
      new THREE.Vector2(0.0, 0.08),
    ];
    const goblet = new THREE.LatheGeometry(gobletPts, 28);

    // Violin figure-8 Extrude profile
    const vShape = new THREE.Shape();
    vShape.moveTo(0, -0.22);
    vShape.bezierCurveTo(0.16, -0.22, 0.18, -0.08, 0.08, -0.02);
    vShape.bezierCurveTo(0.05, 0.01, 0.05, 0.05, 0.09, 0.08);
    vShape.bezierCurveTo(0.14, 0.12, 0.13, 0.22, 0, 0.22);
    vShape.bezierCurveTo(-0.13, 0.22, -0.14, 0.12, -0.09, 0.08);
    vShape.bezierCurveTo(-0.05, 0.05, -0.05, 0.01, -0.08, -0.02);
    vShape.bezierCurveTo(-0.18, -0.08, -0.16, -0.22, 0, -0.22);
    const violinBody = new THREE.ExtrudeGeometry(vShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    violinBody.center();

    // Egyptian Winged Scarab Wing
    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0.04);
    wShape.quadraticCurveTo(0.22, 0.14, 0.36, 0.02);
    wShape.quadraticCurveTo(0.24, -0.07, 0, -0.04);
    wShape.closePath();
    const scarabWing = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
    });

    // Helmet Crest Plume
    const cShape = new THREE.Shape();
    cShape.absarc(0, 0, 0.27, -0.3, Math.PI + 0.3, false);
    cShape.absarc(0, 0, 0.19, Math.PI + 0.3, -0.3, true);
    const helmetCrest = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    helmetCrest.center();

    // Goblet S-Handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.16, 0.22, 0),
      new THREE.Vector3(0.27, 0.25, 0),
      new THREE.Vector3(0.25, 0.1, 0),
      new THREE.Vector3(0.12, 0.06, 0),
    ]);
    const gobletHandle = new THREE.TubeGeometry(handleCurve, 14, 0.015, 8, false);

    return { vase, goblet, violinBody, scarabWing, helmetCrest, gobletHandle };
  }, []);

  switch (category) {
    case 'diamond':
      return (
        <group>
          {/* Multi-faceted Brilliant Cut Diamond */}
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.14, 0.24, 0.08, 12]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#0ea5e9"
              emissiveIntensity={0.65}
              roughness={0.08}
              metalness={0.45}
            />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.022, 12]} />
            <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} roughness={0.08} metalness={0.5} />
          </mesh>
          <mesh position={[0, -0.07, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.24, 0.24, 12]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.55}
              roughness={0.08}
              metalness={0.45}
            />
          </mesh>
          {/* 4-Prong Platinum Ring Setting */}
          <mesh position={[0, -0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.11, 0.018, 10, 24]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.16, -0.05, Math.sin(a) * 0.16]}
                rotation={[Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]}
              >
                <cylinderGeometry args={[0.012, 0.015, 0.26, 8]} />
                <meshStandardMaterial color="#f1f5f9" metalness={0.92} roughness={0.18} />
              </mesh>
            );
          })}
        </group>
      );

    case 'vase':
      return (
        <group>
          <mesh geometry={geos.vase}>
            <meshStandardMaterial color="#f4f1ea" roughness={0.16} metalness={0.08} />
          </mesh>
          {/* Cobalt Blue Imperial Bands */}
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.205, 0.202, 0.12, 28, 1, true]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.2} metalness={0.12} />
          </mesh>
          <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.125, 0.012, 8, 28]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.11, 0.012, 8, 28]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      );

    case 'egg':
      return (
        <group>
          {/* Guilloché Gold Egg */}
          <mesh position={[0, 0.05, 0]} scale={[1, 1.32, 1]}>
            <sphereGeometry args={[0.175, 24, 24]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.18} />
          </mesh>
          {/* Ruby Enamel Equatorial Band + Jewels */}
          <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.176, 0.018, 10, 28]} />
            <meshStandardMaterial color="#b91c1c" metalness={0.45} roughness={0.2} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.18, 0.05, Math.sin(a) * 0.18]}>
                <octahedronGeometry args={[0.022]} />
                <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.4} roughness={0.1} />
              </mesh>
            );
          })}
          {/* Crown Finial */}
          <mesh position={[0, 0.3, 0]}>
            <octahedronGeometry args={[0.04]} />
            <meshStandardMaterial color="#fde047" metalness={0.9} roughness={0.15} />
          </mesh>
          {/* Ornate Tripod Base */}
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.07, 18]} />
            <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      );

    case 'compass':
      return (
        <group rotation={[0.38, 0, 0]}>
          {/* Mahogany Presentation Box Base */}
          <mesh position={[0, -0.04, 0]}>
            <boxGeometry args={[0.42, 0.09, 0.42]} />
            <meshStandardMaterial color="#4a2511" roughness={0.45} />
          </mesh>
          {/* Outer Brass Gimbal Ring */}
          <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.016, 10, 28]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Compass Housing & Dial */}
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.145, 0.145, 0.04, 24]} />
            <meshStandardMaterial color="#d4a038" metalness={0.85} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.052, 0]}>
            <cylinderGeometry args={[0.125, 0.125, 0.008, 24]} />
            <meshStandardMaterial color="#faf5e8" roughness={0.4} />
          </mesh>
          {/* Red/Steel Compass Needle */}
          <mesh position={[0, 0.062, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.018, 0.09, 4]} />
            <meshStandardMaterial color="#dc2626" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.062, 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.018, 0.09, 4]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      );

    case 'scarab':
      return (
        <group rotation={[0.35, 0, 0]}>
          {/* Carved Lapis Lazuli Scarab Body */}
          <mesh scale={[1.1, 0.65, 1.45]}>
            <sphereGeometry args={[0.12, 18, 16]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.25} roughness={0.28} />
          </mesh>
          {/* Gold Wing Bezel */}
          <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.15, 0.016, 8, 24]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.18} />
          </mesh>
          {/* Swept Golden Wings */}
          <mesh geometry={geos.scarabWing} position={[0.12, 0.02, 0]}>
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh geometry={geos.scarabWing} position={[-0.12, 0.02, 0]} scale={[-1, 1, 1]}>
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Gold Sun Disc */}
          <mesh position={[0, 0.03, -0.21]}>
            <sphereGeometry args={[0.045, 14, 14]} />
            <meshStandardMaterial color="#fde047" metalness={0.9} roughness={0.16} />
          </mesh>
        </group>
      );

    case 'violin':
      return (
        <group rotation={[0.2, 0, -0.22]}>
          {/* Flame-Maple Sculpted Body */}
          <mesh geometry={geos.violinBody}>
            <meshStandardMaterial color="#9a3412" roughness={0.25} metalness={0.12} />
          </mesh>
          {/* Ebony Fingerboard & Neck */}
          <mesh position={[0, 0.28, 0.032]}>
            <boxGeometry args={[0.036, 0.28, 0.022]} />
            <meshStandardMaterial color="#1c1917" roughness={0.4} />
          </mesh>
          {/* Scroll Pegbox */}
          <mesh position={[0, 0.43, 0.028]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.025, 0.012, 8, 16]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.3} />
          </mesh>
          {/* Ebony Tailpiece & Maple Bridge */}
          <mesh position={[0, -0.14, 0.036]}>
            <boxGeometry args={[0.034, 0.11, 0.014]} />
            <meshStandardMaterial color="#1c1917" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.03, 0.04]}>
            <boxGeometry args={[0.045, 0.012, 0.018]} />
            <meshStandardMaterial color="#fde68a" roughness={0.5} />
          </mesh>
          {/* Gold Strings */}
          {[-0.01, -0.003, 0.003, 0.01].map((x, idx) => (
            <mesh key={idx} position={[x, 0.09, 0.046]}>
              <cylinderGeometry args={[0.0015, 0.0015, 0.44, 4]} />
              <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
        </group>
      );

    case 'helmet':
      return (
        <group>
          {/* Steel Galea Dome */}
          <mesh position={[0, -0.02, 0]}>
            <sphereGeometry args={[0.21, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* Bronze Brow Trim */}
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.212, 0.016, 8, 24]} />
            <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Hinged Cheek Guards */}
          {[-0.17, 0.17].map((x, idx) => (
            <mesh key={idx} position={[x, -0.13, 0.06]} rotation={[0, 0, idx === 0 ? 0.15 : -0.15]}>
              <boxGeometry args={[0.028, 0.15, 0.12]} />
              <meshStandardMaterial color="#b45309" metalness={0.8} roughness={0.28} />
            </mesh>
          ))}
          {/* Crimson Horsehair Crest */}
          <mesh geometry={geos.helmetCrest} position={[0, 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial color="#b91c1c" roughness={0.78} />
          </mesh>
        </group>
      );

    case 'astrolabe':
      return (
        <group>
          {/* Brass Mater Rim */}
          <mesh>
            <torusGeometry args={[0.21, 0.024, 12, 32]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Tympan Plate */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.015, 28]} />
            <meshStandardMaterial color="#b45309" metalness={0.78} roughness={0.28} />
          </mesh>
          {/* Pierced Rete Ring */}
          <mesh position={[0, 0, 0.016]} rotation={[0, 0, 0.4]}>
            <torusGeometry args={[0.13, 0.014, 10, 24]} />
            <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.18} />
          </mesh>
          {/* Sighting Rule */}
          <mesh position={[0, 0, 0.024]} rotation={[0, 0, -0.55]}>
            <boxGeometry args={[0.38, 0.024, 0.012]} />
            <meshStandardMaterial color="#fef08a" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Throne & Suspension Ring */}
          <mesh position={[0, 0.25, 0]}>
            <torusGeometry args={[0.042, 0.01, 8, 18]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );

    case 'crown':
      return (
        <group>
          {/* Crimson Velvet Cap */}
          <mesh position={[0, 0.02, 0]}>
            <sphereGeometry args={[0.19, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color="#881337" roughness={0.82} />
          </mesh>
          {/* 18k Gold Circlet */}
          <mesh position={[0, -0.05, 0]}>
            <cylinderGeometry args={[0.215, 0.195, 0.13, 24, 1, true]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.18} side={THREE.DoubleSide} />
          </mesh>
          {/* 8 Fleur-de-lis Spires + Pearls */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <group key={i} position={[Math.cos(a) * 0.21, 0.06, Math.sin(a) * 0.21]}>
                <mesh>
                  <coneGeometry args={[0.036, 0.12, 6]} />
                  <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.18} />
                </mesh>
                <mesh position={[0, 0.07, 0]}>
                  <sphereGeometry args={[0.018, 10, 10]} />
                  <meshStandardMaterial color="#faf5e8" roughness={0.2} />
                </mesh>
              </group>
            );
          })}
          {/* Center Emerald */}
          <mesh position={[0, -0.04, 0.21]}>
            <octahedronGeometry args={[0.042]} />
            <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.45} roughness={0.1} />
          </mesh>
        </group>
      );

    case 'watch':
      return (
        <group>
          {/* Gold Case */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.055, 28]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.16} />
          </mesh>
          {/* Enamel Dial */}
          <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.008, 28]} />
            <meshStandardMaterial color="#faf5e8" roughness={0.32} />
          </mesh>
          {/* Blued Steel Hands */}
          <mesh position={[0, 0.045, 0.038]}>
            <boxGeometry args={[0.01, 0.1, 0.006]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0.035, 0, 0.038]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.008, 0.08, 0.006]} />
            <meshStandardMaterial color="#1e3a8a" metalness={0.7} roughness={0.25} />
          </mesh>
          {/* Winding Crown & Bow */}
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.04, 14]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.265, 0]}>
            <torusGeometry args={[0.042, 0.011, 8, 18]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );

    case 'goblet':
      return (
        <group>
          <mesh geometry={geos.goblet}>
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh geometry={geos.gobletHandle}>
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh geometry={geos.gobletHandle} scale={[-1, 1, 1]}>
            <meshStandardMaterial color="#f59e0b" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Ruby Stem Accents */}
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.062, -0.01, Math.sin(a) * 0.062]}>
                <sphereGeometry args={[0.016, 8, 8]} />
                <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.4} roughness={0.15} />
              </mesh>
            );
          })}
        </group>
      );

    case 'idol':
    default:
      return (
        <group>
          {/* Rosewood Plinth */}
          <mesh position={[0, -0.21, 0]}>
            <boxGeometry args={[0.28, 0.07, 0.24]} />
            <meshStandardMaterial color="#3b1c0e" roughness={0.45} />
          </mesh>
          {/* Nephrite Jade Seated Guardian */}
          <mesh position={[0, -0.04, 0]}>
            <capsuleGeometry args={[0.11, 0.16, 8, 16]} />
            <meshStandardMaterial color="#10b981" emissive={accentColor} emissiveIntensity={0.18} roughness={0.22} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.095, 16, 14]} />
            <meshStandardMaterial color="#34d399" roughness={0.2} metalness={0.15} />
          </mesh>
          {/* Gold Headdress Crown */}
          <mesh position={[0, 0.24, 0]}>
            <coneGeometry args={[0.075, 0.09, 6]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Gold Chest Medallion */}
          <mesh position={[0, 0.01, 0.11]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.012, 16]} />
            <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      );
  }
}
