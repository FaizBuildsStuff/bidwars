'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getHallTextureAtlas, HallTextureAtlas } from './proceduralTextures';

interface AuctionHallProps {
  seatCount: number;
  tableRadius?: number;
}

/**
 * High-Roller VIP Luxury Salon matching the reference image:
 * - Emerald-teal baize felt circular table with cream padded leather armrest rail & chip stacks
 * - Curved mahogany & cream-leather VIP salon chairs with brass feet
 * - Coffered ceiling with warm indirect cove lighting & cascading crystal sunburst chandeliers
 * - Crimson velvet recessed wall panel with pearl/silver sculpture, alabaster marble walls,
 *   draped brocade curtains with coral trim, and hammered gold folding screen
 */
export const AuctionHall = React.memo(function AuctionHall({
  seatCount,
  tableRadius = 3.58,
}: AuctionHallProps) {
  const atlas = useMemo(() => getHallTextureAtlas(), []);

  // Sleek mahogany & brass central display pedestal
  const pedestalGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.46, 0.07),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.36, 0.56),
      new THREE.Vector2(0.28, 0.62),
      new THREE.Vector2(0.46, 0.72),
      new THREE.Vector2(0.46, 0.8),
      new THREE.Vector2(0.4, 0.84),
      new THREE.Vector2(0.0, 0.84),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  // Curved arched mahogany crest for the VIP salon chairs
  const chairBackArchGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.46, 0);
    shape.lineTo(-0.46, 0.72);
    shape.quadraticCurveTo(0, 1.02, 0.46, 0.72);
    shape.lineTo(0.46, 0);
    shape.lineTo(0.38, 0);
    shape.lineTo(0.38, 0.68);
    shape.quadraticCurveTo(0, 0.92, -0.38, 0.68);
    shape.lineTo(-0.38, 0);
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
  }, []);

  // Matching arched cream leather backrest cushion (no z-fighting or protruding corners)
  const chairCushionArchGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.37, 0.02);
    shape.lineTo(-0.37, 0.67);
    shape.quadraticCurveTo(0, 0.9, 0.37, 0.67);
    shape.lineTo(0.37, 0.02);
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
  }, []);

  const seatAngles = useMemo(() => {
    const angles: number[] = [];
    const startAngle = Math.PI * 0.62;
    const span = Math.PI * 1.32;
    const step = seatCount > 1 ? span / (seatCount - 1) : 0;
    for (let i = 0; i < seatCount; i++) {
      angles.push(startAngle + i * step);
    }
    return angles;
  }, [seatCount]);

  return (
    <group>
      {/* VIP Damask Carpet Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[24, 48]} />
        <meshStandardMaterial map={atlas.vipCarpet} roughness={0.88} metalness={0.04} />
      </mesh>

      {/* Soft Baked Contact Shadow under Central VIP Table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[10.8, 10.8]} />
        <meshBasicMaterial
          map={atlas.contactShadow}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>

      {/* ================= COFFERED CEILING & COVE LIGHTING ================= */}
      <group position={[0, 7.8, 0]}>
        {/* Main Ceiling Slab */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.45, 0]}>
          <planeGeometry args={[26, 26]} />
          <meshStandardMaterial color="#e8d6be" roughness={0.75} />
        </mesh>
        {/* Warm Glowing Cove Trim Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
          <ringGeometry args={[7.4, 7.8, 4]} />
          <meshStandardMaterial
            color="#ffdfaa"
            emissive="#ffcf82"
            emissiveIntensity={1.6}
            roughness={0.3}
          />
        </mesh>
        {/* Decorative Ceiling Medallions */}
        {[-3.4, 0, 3.4].map((x, idx) => (
          <mesh key={idx} rotation={[Math.PI / 2, 0, 0]} position={[x, 0.42, -2.2]}>
            <ringGeometry args={[0.35, 0.62, 16]} />
            <meshStandardMaterial color="#d9c2a3" roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Cascading Crystal & Gold Sunburst Chandeliers */}
      <CrystalChandelier position={[-2.6, 6.95, -1.6]} />
      <CrystalChandelier position={[4.5, 6.95, -5.8]} scale={0.85} />

      {/* ================= SPACIOUS 4-WALLED VIP SALON ================= */}
      {/* Back Wall (Champagne Marble Panels) */}
      <group position={[0, 0, -9.8]}>
        <mesh position={[0, 4.1, 0]}>
          <boxGeometry args={[26, 8.2, 0.35]} />
          <meshStandardMaterial map={atlas.marbleWall} roughness={0.55} />
        </mesh>
        {/* Baseboard Trim */}
        <mesh position={[0, 0.4, 0.2]}>
          <boxGeometry args={[26, 0.8, 0.08]} />
          <meshStandardMaterial color="#e6d6c1" roughness={0.5} />
        </mesh>
        {/* Gold Molding Frames */}
        {[-5.5, -2.2, 2.2, 5.5].map((x, idx) => (
          <mesh key={idx} position={[x, 3.8, 0.2]}>
            <boxGeometry args={[2.3, 5.0, 0.06]} />
            <meshStandardMaterial color="#d8c09d" roughness={0.42} metalness={0.22} />
          </mesh>
        ))}
      </group>

      {/* Front Wall (keeps zoom-out completely inside the salon) */}
      <group position={[0, 0, 11.2]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 4.1, 0]}>
          <boxGeometry args={[26, 8.2, 0.35]} />
          <meshStandardMaterial map={atlas.marbleWall} roughness={0.55} />
        </mesh>
      </group>

      {/* Left Wall: Crimson Velvet Recessed Panel & Silver/Pearl Sconce */}
      <group position={[-11.2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 4.1, 0]}>
          <boxGeometry args={[24, 8.2, 0.35]} />
          <meshStandardMaterial map={atlas.marbleWall} roughness={0.55} />
        </mesh>
        {/* Cream/Gold Outer Frame */}
        <mesh position={[1.4, 3.6, 0.22]}>
          <boxGeometry args={[4.2, 4.6, 0.14]} />
          <meshStandardMaterial color="#e8d8c3" roughness={0.48} />
        </mesh>
        {/* Deep Crimson Recessed Velvet Panel */}
        <mesh position={[1.4, 3.6, 0.31]}>
          <boxGeometry args={[3.5, 4.0, 0.06]} />
          <meshStandardMaterial color="#8f111b" roughness={0.85} />
        </mesh>
        {/* Ornamental Silver & Pearl Wall Sculpture */}
        <group position={[1.4, 3.7, 0.42]}>
          <mesh position={[0, 0.55, 0]}>
            <sphereGeometry args={[0.16, 14, 14]} />
            <meshStandardMaterial color="#e5e0d8" metalness={0.75} roughness={0.22} />
          </mesh>
          {[-0.48, 0, 0.48].map((x, idx) => (
            <mesh key={idx} position={[x, -0.35 - (idx === 1 ? 0.12 : 0), 0]} scale={[1, 1.45, 0.7]}>
              <sphereGeometry args={[0.18, 14, 14]} />
              <meshStandardMaterial color="#d6cfc4" metalness={0.65} roughness={0.25} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Right Wall */}
      <group position={[11.2, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 4.1, 0]}>
          <boxGeometry args={[24, 8.2, 0.35]} />
          <meshStandardMaterial map={atlas.marbleWall} roughness={0.55} />
        </mesh>
      </group>

      {/* Hammered Gold-Leaf 3-Panel Folding Screen (Back-Right) */}
      <group position={[7.4, 0, -7.8]} rotation={[0, -0.55, 0]}>
        {[-0.95, 0, 0.95].map((x, idx) => (
          <mesh
            key={idx}
            position={[x, 2.75, idx === 1 ? 0.14 : 0]}
            rotation={[0, idx === 0 ? 0.25 : idx === 2 ? -0.25 : 0, 0]}
          >
            <boxGeometry args={[0.92, 5.5, 0.08]} />
            <meshStandardMaterial
              color={idx === 1 ? '#e8d7be' : '#d49d4b'}
              metalness={idx === 1 ? 0.25 : 0.72}
              roughness={idx === 1 ? 0.45 : 0.32}
            />
          </mesh>
        ))}
      </group>

      {/* Draped Silk Curtains along the Back Wall (clear of the Auctioneer Dais) */}
      <DrapedCurtain position={[-7.2, 0, -9.2]} atlas={atlas} />
      <DrapedCurtain position={[-3.8, 0, -9.2]} atlas={atlas} mirror />
      <DrapedCurtain position={[4.2, 0, -9.2]} atlas={atlas} />

      {/* ================= ELEVATED AUCTIONEER DAIS & DESK (SPACIOUS WALKWAY) ================= */}
      <group position={[0, 0, -7.8]}>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[5.2, 0.44, 2.45]} />
          <meshStandardMaterial
            map={atlas.darkWood.map}
            normalMap={atlas.darkWood.normalMap}
            roughness={0.55}
          />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[4.4, 0.3, 1.95]} />
          <meshStandardMaterial
            map={atlas.warmWood.map}
            normalMap={atlas.warmWood.normalMap}
            roughness={0.52}
          />
        </mesh>
        <mesh position={[0, 1.18, 0.15]}>
          <boxGeometry args={[3.4, 0.95, 1.15]} />
          <meshStandardMaterial
            map={atlas.darkWood.map}
            normalMap={atlas.darkWood.normalMap}
            roughness={0.5}
          />
        </mesh>
        {/* Cream Leather Desk Trim */}
        <mesh position={[0, 1.72, 0.15]}>
          <boxGeometry args={[3.68, 0.14, 1.36]} />
          <meshStandardMaterial
            map={atlas.creamLeather.map}
            normalMap={atlas.creamLeather.normalMap}
            roughness={0.52}
          />
        </mesh>
        {/* Ledger Papers & Gavel Block */}
        <mesh position={[-0.6, 1.8, 0.2]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <planeGeometry args={[0.42, 0.52]} />
          <meshStandardMaterial map={atlas.parchment} roughness={0.85} />
        </mesh>
        <mesh position={[0.05, 1.82, 0.35]}>
          <cylinderGeometry args={[0.16, 0.18, 0.06, 20]} />
          <meshStandardMaterial color="#2b170b" roughness={0.35} />
        </mesh>
      </group>

      {/* ================= MAIN VIP CIRCULAR TABLE (EMERALD FELT + CREAM RAIL) ================= */}
      <group position={[0, 0, 0]}>
        {/* Dark Mahogany Table Pedestal Base */}
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[1.9, 2.3, 0.88, 36]} />
          <meshStandardMaterial
            map={atlas.darkWood.map}
            normalMap={atlas.darkWood.normalMap}
            roughness={0.52}
          />
        </mesh>
        {/* Brushed Brass Base Ring */}
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[2.35, 2.4, 0.12, 36]} />
          <meshStandardMaterial color="#cfa048" metalness={0.82} roughness={0.26} />
        </mesh>

        {/* Emerald-Teal Baize Felt Tabletop */}
        <mesh position={[0, 0.96, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[4.05, 64]} />
          <meshStandardMaterial map={atlas.vipFelt} roughness={0.86} metalness={0.02} />
        </mesh>

        {/* Dark Mahogany Outer Apron */}
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[4.22, 4.12, 0.34, 64, 1, true]} />
          <meshStandardMaterial
            map={atlas.darkWood.map}
            normalMap={atlas.darkWood.normalMap}
            roughness={0.48}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Thick Cream Padded Leather Armrest Rail */}
        <mesh position={[0, 0.99, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[4.14, 0.18, 16, 64]} />
          <meshStandardMaterial
            map={atlas.creamLeather.map}
            normalMap={atlas.creamLeather.normalMap}
            roughness={0.48}
          />
        </mesh>

        {/* Central Display Pedestal */}
        <group position={[0, 0.96, 0]}>
          <mesh geometry={pedestalGeo}>
            <meshStandardMaterial
              map={atlas.darkWood.map}
              normalMap={atlas.darkWood.normalMap}
              roughness={0.42}
              metalness={0.18}
            />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.38, 0.4, 0.03, 28]} />
            <meshStandardMaterial color="#1a1210" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.45, 0.02, 10, 32]} />
            <meshStandardMaterial color="#d4a448" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>

        {/* Seat Props (Clue Papers, Auction Chip Stacks, Brass Cup) & VIP Salon Chairs */}
        {seatAngles.map((angle, i) => {
          const px = Math.cos(angle) * tableRadius;
          const pz = Math.sin(angle) * tableRadius;
          const cx = Math.cos(angle) * 4.92;
          const cz = Math.sin(angle) * 4.92;

          return (
            <React.Fragment key={i}>
              <group position={[px, 0.965, pz]} rotation={[0, -angle + Math.PI / 2, 0]}>
                {/* Clue Parchment */}
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0.12]}>
                  <planeGeometry args={[0.36, 0.46]} />
                  <meshStandardMaterial map={atlas.parchment} roughness={0.86} />
                </mesh>
                {/* Stacked Auction Chips */}
                <ChipStack position={[0.32, 0, -0.06]} color="#d97706" height={7} />
                <ChipStack position={[0.44, 0, 0.02]} color="#dc2626" height={5} />
                <ChipStack position={[0.36, 0, 0.09]} color="#f5f0e6" height={6} />
                {/* Brass Cup */}
                <mesh position={[-0.32, 0.045, 0.05]}>
                  <cylinderGeometry args={[0.046, 0.036, 0.09, 14]} />
                  <meshStandardMaterial color="#cfa048" metalness={0.82} roughness={0.24} />
                </mesh>
              </group>

              <VIPSalonChair
                position={[cx, 0, cz]}
                rotation={[0, -angle - Math.PI / 2, 0]}
                atlas={atlas}
                archGeo={chairBackArchGeo}
                cushionArchGeo={chairCushionArchGeo}
              />
            </React.Fragment>
          );
        })}
      </group>
    </group>
  );
});

function ChipStack({
  position,
  color,
  height,
}: {
  position: [number, number, number];
  color: string;
  height: number;
}) {
  const h = height * 0.016;
  return (
    <mesh position={[position[0], h / 2, position[2]]}>
      <cylinderGeometry args={[0.046, 0.046, h, 14]} />
      <meshStandardMaterial color={color} roughness={0.38} metalness={0.12} />
    </mesh>
  );
}

function CrystalChandelier({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      {/* Golden Sunburst Crown */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.85, 0.45, 0.35, 12]} />
        <meshStandardMaterial
          color="#e5b352"
          emissive="#ffbe55"
          emissiveIntensity={0.65}
          metalness={0.75}
          roughness={0.22}
        />
      </mesh>
      {/* Cascading Crystal Tiers */}
      {[0.1, -0.35, -0.8, -1.25].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]}>
          <cylinderGeometry args={[0.52 - idx * 0.1, 0.42 - idx * 0.09, 0.36, 14]} />
          <meshStandardMaterial
            color="#fff2d6"
            emissive="#ffd68a"
            emissiveIntensity={0.95}
            roughness={0.12}
            metalness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

function DrapedCurtain({
  position,
  atlas,
  mirror = false,
}: {
  position: [number, number, number];
  atlas: HallTextureAtlas;
  mirror?: boolean;
}) {
  return (
    <group position={position} scale={[mirror ? -1 : 1, 1, 1]}>
      <mesh position={[0, 3.4, 0]}>
        <cylinderGeometry args={[0.55, 0.72, 6.8, 12, 1, true, 0, Math.PI]} />
        <meshStandardMaterial
          map={atlas.brocadeCurtain}
          roughness={0.78}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Coral-Red Tie-back Ribbon */}
      <mesh position={[0.15, 2.4, 0.32]} rotation={[0.2, 0, -0.3]}>
        <torusGeometry args={[0.42, 0.055, 8, 18]} />
        <meshStandardMaterial color="#b8382c" roughness={0.65} />
      </mesh>
    </group>
  );
}

function VIPSalonChair({
  position,
  rotation,
  atlas,
  archGeo,
  cushionArchGeo,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  atlas: HallTextureAtlas;
  archGeo: THREE.BufferGeometry;
  cushionArchGeo: THREE.BufferGeometry;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Soft Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <planeGeometry args={[1.35, 1.35]} />
        <meshBasicMaterial
          map={atlas.contactShadow}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* Four Tapered Mahogany Legs with Brass Feet */}
      {[
        [-0.34, -0.34],
        [0.34, -0.34],
        [-0.34, 0.32],
        [0.34, 0.32],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.04, 0.028, 0.56, 10]} />
            <meshStandardMaterial
              map={atlas.darkWood.map}
              normalMap={atlas.darkWood.normalMap}
              roughness={0.45}
            />
          </mesh>
          {/* Brass Foot Ferrule */}
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.03, 0.026, 0.08, 10]} />
            <meshStandardMaterial color="#d4a448" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}

      {/* Mahogany Seat Frame */}
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[0.88, 0.09, 0.82]} />
        <meshStandardMaterial
          map={atlas.darkWood.map}
          normalMap={atlas.darkWood.normalMap}
          roughness={0.46}
        />
      </mesh>

      {/* Cream Leather Seat Cushion */}
      <mesh position={[0, 0.63, 0.02]}>
        <boxGeometry args={[0.78, 0.09, 0.72]} />
        <meshStandardMaterial
          map={atlas.creamLeather.map}
          normalMap={atlas.creamLeather.normalMap}
          roughness={0.52}
        />
      </mesh>

      {/* Curved Mahogany Backrest Arch */}
      <mesh geometry={archGeo} position={[0, 0.6, -0.42]}>
        <meshStandardMaterial
          map={atlas.darkWood.map}
          normalMap={atlas.darkWood.normalMap}
          roughness={0.44}
        />
      </mesh>

      {/* Matching Arched Cream Leather Cushion (cleanly nested inside mahogany frame) */}
      <mesh geometry={cushionArchGeo} position={[0, 0.6, -0.37]}>
        <meshStandardMaterial
          map={atlas.creamLeather.map}
          normalMap={atlas.creamLeather.normalMap}
          roughness={0.52}
        />
      </mesh>
    </group>
  );
}
