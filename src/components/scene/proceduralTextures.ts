'use client';

import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map.
 */
function heightToNormalTexture(heightCanvas: HTMLCanvasElement, strength = 2.0): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export function createWoodPBR(baseHex = '#4a2915', grainHex = '#241106'): PBRTextureSet {
  const [diffCanvas, diffCtx] = makeCanvas(256, 256);
  const [heightCanvas, heightCtx] = makeCanvas(256, 256);
  const [roughCanvas, roughCtx] = makeCanvas(256, 256);

  diffCtx.fillStyle = baseHex;
  diffCtx.fillRect(0, 0, 256, 256);
  heightCtx.fillStyle = '#808080';
  heightCtx.fillRect(0, 0, 256, 256);
  roughCtx.fillStyle = '#8a8a8a';
  roughCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 256;
    const wave = (Math.sin(i * 0.45) * 6);
    const alpha = 0.08 + ((i * 37) % 10) * 0.016;
    const lw = 1 + (i % 3);

    diffCtx.strokeStyle = grainHex;
    diffCtx.globalAlpha = alpha;
    diffCtx.lineWidth = lw;
    diffCtx.beginPath();
    diffCtx.moveTo(0, y);
    diffCtx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    diffCtx.stroke();

    heightCtx.strokeStyle = i % 2 === 0 ? '#606060' : '#9c9c9c';
    heightCtx.globalAlpha = 0.35;
    heightCtx.lineWidth = lw;
    heightCtx.beginPath();
    heightCtx.moveTo(0, y);
    heightCtx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    heightCtx.stroke();

    roughCtx.strokeStyle = i % 2 === 0 ? '#6e6e6e' : '#a8a8a8';
    roughCtx.globalAlpha = 0.3;
    roughCtx.lineWidth = lw;
    roughCtx.beginPath();
    roughCtx.moveTo(0, y);
    roughCtx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    roughCtx.stroke();
  }
  diffCtx.globalAlpha = 1;
  heightCtx.globalAlpha = 1;
  roughCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return {
    map,
    normalMap: heightToNormalTexture(heightCanvas, 1.8),
    roughnessMap,
  };
}

export function createLeatherPBR(baseHex = '#9c4126', darkHex = '#782d18'): PBRTextureSet {
  const [diffCanvas, diffCtx] = makeCanvas(256, 256);
  const [heightCanvas, heightCtx] = makeCanvas(256, 256);

  diffCtx.fillStyle = baseHex;
  diffCtx.fillRect(0, 0, 256, 256);
  heightCtx.fillStyle = '#808080';
  heightCtx.fillRect(0, 0, 256, 256);

  // Deterministic pebbled leather grain
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const r = 2 + (i % 4);
    diffCtx.fillStyle = i % 3 === 0 ? darkHex : '#b05033';
    diffCtx.globalAlpha = 0.14;
    diffCtx.beginPath();
    diffCtx.arc(x, y, r, 0, Math.PI * 2);
    diffCtx.fill();

    heightCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#5e5e5e';
    heightCtx.globalAlpha = 0.35;
    heightCtx.beginPath();
    heightCtx.arc(x, y, r, 0, Math.PI * 2);
    heightCtx.fill();
  }
  diffCtx.globalAlpha = 1;
  heightCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = heightToNormalTexture(heightCanvas, 1.5);
  normalMap.repeat.set(4, 4);

  return { map, normalMap };
}

export function createStonePBR(baseHex = '#b3824c'): PBRTextureSet {
  const [diffCanvas, diffCtx] = makeCanvas(256, 256);
  const [heightCanvas, heightCtx] = makeCanvas(256, 256);

  diffCtx.fillStyle = baseHex;
  diffCtx.fillRect(0, 0, 256, 256);
  heightCtx.fillStyle = '#808080';
  heightCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 380; i++) {
    const x = (i * 89) % 256;
    const y = (i * 53) % 256;
    const r = 3 + (i % 7);
    diffCtx.fillStyle = i % 2 === 0 ? '#9c6e3b' : '#c4945e';
    diffCtx.globalAlpha = 0.12;
    diffCtx.beginPath();
    diffCtx.arc(x, y, r, 0, Math.PI * 2);
    diffCtx.fill();

    heightCtx.fillStyle = i % 2 === 0 ? '#686868' : '#9c9c9c';
    heightCtx.globalAlpha = 0.25;
    heightCtx.beginPath();
    heightCtx.arc(x, y, r, 0, Math.PI * 2);
    heightCtx.fill();
  }

  // Subtle ashlar stone joints
  diffCtx.globalAlpha = 0.22;
  diffCtx.strokeStyle = '#6e4924';
  diffCtx.lineWidth = 2;
  heightCtx.globalAlpha = 0.6;
  heightCtx.strokeStyle = '#383838';
  heightCtx.lineWidth = 3;
  for (let y = 64; y < 256; y += 64) {
    diffCtx.beginPath();
    diffCtx.moveTo(0, y);
    diffCtx.lineTo(256, y);
    diffCtx.stroke();
    heightCtx.beginPath();
    heightCtx.moveTo(0, y);
    heightCtx.lineTo(256, y);
    heightCtx.stroke();
  }
  diffCtx.globalAlpha = 1;
  heightCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  return { map, normalMap: heightToNormalTexture(heightCanvas, 1.4) };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 6, 4, 0.72)');
  grad.addColorStop(0.55, 'rgba(12, 6, 4, 0.32)');
  grad.addColorStop(1, 'rgba(12, 6, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createParchmentTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(160, 200);
  ctx.fillStyle = '#eadec4';
  ctx.fillRect(0, 0, 160, 200);

  // Subtle aged vignette
  const vig = ctx.createRadialGradient(80, 100, 30, 80, 100, 110);
  vig.addColorStop(0, 'rgba(255,250,235,0)');
  vig.addColorStop(1, 'rgba(145,112,72,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 160, 200);

  ctx.strokeStyle = '#3b2c20';
  ctx.lineWidth = 1.8;
  for (let row = 0; row < 10; row++) {
    const y = 24 + row * 15;
    ctx.beginPath();
    ctx.moveTo(18, y);
    for (let x = 22; x < 140; x += 6) {
      ctx.lineTo(x, y + Math.sin(x * 0.65 + row) * 2.1);
    }
    ctx.stroke();
  }

  // Crimson wax seal at bottom right
  ctx.fillStyle = '#8f1d14';
  ctx.beginPath();
  ctx.arc(124, 172, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKeffiyehTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f2ebe3';
  ctx.fillRect(0, 0, 256, 256);

  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const isRed = (x / step + y / step) % 2 === 0;
      if (isRed) {
        ctx.fillStyle = '#c84b31';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x, y, step, step);
      } else if ((x / step) % 2 === 0) {
        ctx.fillStyle = '#d97a63';
        ctx.globalAlpha = 0.4;
        ctx.fillRect(x, y, step, step);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrimsonDragonTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9b2416';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(255,210,160,0.08)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, 'rgba(255,210,160,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Gold embroidered dragon motif
  ctx.strokeStyle = '#e5b84b';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 70);
  ctx.bezierCurveTo(95, 95, 160, 125, 122, 155);
  ctx.bezierCurveTo(95, 175, 150, 195, 132, 220);
  ctx.stroke();

  ctx.fillStyle = '#e5b84b';
  for (let y = 75; y <= 175; y += 24) {
    ctx.fillRect(114, y, 28, 4);
    ctx.beginPath();
    ctx.arc(128, y + 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChessboardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const size = 256 / 8;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#e6d7bd' : '#241811';
      ctx.fillRect(c * size, r * size, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPaintingTexture(variant: 0 | 1 | 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(320, 400);

  if (variant === 0) {
    const bg = ctx.createLinearGradient(0, 0, 0, 400);
    bg.addColorStop(0, '#3e2616');
    bg.addColorStop(1, '#180d07');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 320, 400);

    const glow = ctx.createRadialGradient(160, 185, 12, 160, 185, 150);
    glow.addColorStop(0, 'rgba(255,190,100,0.72)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 320, 400);

    ctx.fillStyle = '#6b3e22';
    ctx.fillRect(65, 240, 190, 90);
    const figures = [
      { x: 96, y: 182, color: '#9c3424' },
      { x: 162, y: 165, color: '#c49654' },
      { x: 222, y: 188, color: '#3b4f61' },
    ];
    figures.forEach((f) => {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 40, 28, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dfb58c';
      ctx.beginPath();
      ctx.arc(f.x, f.y - 8, 16, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (variant === 1) {
    const sky = ctx.createLinearGradient(0, 0, 0, 400);
    sky.addColorStop(0, '#d2b478');
    sky.addColorStop(0.55, '#a17a45');
    sky.addColorStop(1, '#362011');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 400);

    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(24, 24, 52, 300);
    ctx.fillRect(242, 35, 50, 290);
    ctx.fillStyle = '#8b2418';
    ctx.fillRect(114, 52, 46, 120);

    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#a33322' : i % 2 === 0 ? '#2f3d47' : '#785732';
      const x = 44 + i * 17;
      const y = 265 + (i % 3) * 15;
      ctx.fillRect(x, y, 16, 62);
      ctx.fillStyle = '#d9b184';
      ctx.beginPath();
      ctx.arc(x + 8, y - 7, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#24150d';
    ctx.fillRect(0, 0, 320, 400);

    ctx.fillStyle = '#181412';
    ctx.beginPath();
    ctx.ellipse(100, 275, 58, 96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8aa82';
    ctx.beginPath();
    ctx.arc(102, 148, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#99261b';
    ctx.beginPath();
    ctx.ellipse(222, 285, 54, 94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5be99';
    ctx.beginPath();
    ctx.arc(220, 158, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVIPTableFeltTexture(seatCount = 8): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  const cx = 512;
  const cy = 512;

  // Deep emerald-teal baize felt gradient
  const grad = ctx.createRadialGradient(cx, cy, 120, cx, cy, 512);
  grad.addColorStop(0, '#187c82');
  grad.addColorStop(0.65, '#11636a');
  grad.addColorStop(1, '#0b474d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle felt weave noise
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 2400; i++) {
    ctx.globalAlpha = 0.025;
    ctx.fillRect((i * 97) % 1024, (i * 193) % 1024, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Outer & inner crisp gold/cream betting arc lines
  ctx.strokeStyle = 'rgba(243, 227, 190, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 468, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 194, 102, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 330, 0, Math.PI * 2);
  ctx.stroke();

  // Radial seat dividers & numbered bidder stations (kept clear of back Auctioneer arc)
  const count = Math.max(2, seatCount);
  const startAngle = Math.PI * 0.62;
  const span = Math.PI * 1.32;
  const step = count > 1 ? span / (count - 1) : 0;

  for (let i = 0; i < count; i++) {
    const angle = startAngle + i * step;
    const divAngle = angle - step * 0.5;
    ctx.strokeStyle = 'rgba(243, 227, 190, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(divAngle) * 330, cy + Math.sin(divAngle) * 330);
    ctx.lineTo(cx + Math.cos(divAngle) * 468, cy + Math.sin(divAngle) * 468);
    ctx.stroke();

    // Seat oval & number
    const sx = cx + Math.cos(angle) * 405;
    const sy = cy + Math.sin(angle) * 405;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle + Math.PI / 2);

    ctx.strokeStyle = '#e6c16c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f5ebd6';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), 0, 38);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVIPCarpetTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#cbb396';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven damask medallions
  for (let y = 64; y < 512; y += 128) {
    for (let x = 64; x < 512; x += 128) {
      ctx.strokeStyle = 'rgba(92, 46, 28, 0.36)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(122, 42, 32, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        ctx.fillStyle = 'rgba(78, 42, 24, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 8, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrocadeCurtainTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  // Rich champagne-taupe silk drapery with vertical fold shading
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#7c1d22');
  grad.addColorStop(0.08, '#9e7c56');
  grad.addColorStop(0.2, '#694e33');
  grad.addColorStop(0.35, '#bfa078');
  grad.addColorStop(0.5, '#694e33');
  grad.addColorStop(0.65, '#bfa078');
  grad.addColorStop(0.8, '#694e33');
  grad.addColorStop(0.92, '#9e7c56');
  grad.addColorStop(1, '#7c1d22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMarbleWallTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#dec9b0';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(186, 148, 114, 0.22)' : 'rgba(255, 245, 232, 0.28)';
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    const y = (i * 23) % 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + 18, 160, y - 16, 256, y + 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface HallTextureAtlas {
  darkWood: PBRTextureSet;
  warmWood: PBRTextureSet;
  terracottaLeather: PBRTextureSet;
  creamLeather: PBRTextureSet;
  oliveLeather: PBRTextureSet;
  stone: PBRTextureSet;
  contactShadow: THREE.CanvasTexture;
  parchment: THREE.CanvasTexture;
  chess: THREE.CanvasTexture;
  dragon: THREE.CanvasTexture;
  keffiyeh: THREE.CanvasTexture;
  vipFelt: THREE.CanvasTexture;
  vipCarpet: THREE.CanvasTexture;
  brocadeCurtain: THREE.CanvasTexture;
  marbleWall: THREE.CanvasTexture;
  paintings: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];
}

let cachedAtlas: HallTextureAtlas | null = null;

export function getHallTextureAtlas(): HallTextureAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    darkWood: createWoodPBR('#4a2915', '#221006'),
    warmWood: createWoodPBR('#6e3f21', '#3b1e0c'),
    terracottaLeather: createLeatherPBR('#9c4126', '#762c17'),
    creamLeather: createLeatherPBR('#efe3cf', '#d6c5a9'),
    oliveLeather: createLeatherPBR('#616e24', '#465018'),
    stone: createStonePBR('#cbb18e'),
    contactShadow: createContactShadowTexture(),
    parchment: createParchmentTexture(),
    chess: createChessboardTexture(),
    dragon: createCrimsonDragonTexture(),
    keffiyeh: createKeffiyehTexture(),
    vipFelt: createVIPTableFeltTexture(8),
    vipCarpet: createVIPCarpetTexture(),
    brocadeCurtain: createBrocadeCurtainTexture(),
    marbleWall: createMarbleWallTexture(),
    paintings: [
      createPaintingTexture(0),
      createPaintingTexture(1),
      createPaintingTexture(2),
    ],
  };
  return cachedAtlas;
}
