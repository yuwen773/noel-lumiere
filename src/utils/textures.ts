import * as THREE from 'three';
import { WishCard } from '../types';

function drawXuanPaperGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fiberColor: string,
  fleckCount: number,
  seed: number,
) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  ctx.save();
  ctx.strokeStyle = fiberColor;
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 220; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 10 + rand() * 30;
    const angle = (rand() - 0.5) * 0.6;
    ctx.globalAlpha = 0.06 + rand() * 0.07;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  for (let i = 0; i < fleckCount; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const w = 1.8 + rand() * 4.5;
    const h = 1.4 + rand() * 3.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = '#C9A86A';
    ctx.globalAlpha = 0.18 + rand() * 0.3;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCinnabarSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  text: string,
  inverted = false,
) {
  ctx.save();
  const half = size / 2;
  const chars = Array.from((text || '金榜').trim()).slice(0, 2);

  if (inverted) {
    ctx.fillStyle = '#B03A2E';
    ctx.fillRect(cx - half, cy - half, size, size);
    ctx.strokeStyle = '#C9A86A';
    ctx.lineWidth = Math.max(1.8, size * 0.06);
    ctx.strokeRect(cx - half + 1.5, cy - half + 1.5, size - 3, size - 3);
    ctx.fillStyle = '#EAE4D7';
  } else {
    ctx.fillStyle = '#B03A2E';
    ctx.fillRect(cx - half, cy - half, size, size);
    ctx.strokeStyle = 'rgba(235, 229, 216, 0.38)';
    ctx.lineWidth = Math.max(1.2, size * 0.04);
    ctx.strokeRect(cx - half + 3, cy - half + 3, size - 6, size - 6);
    ctx.fillStyle = '#EAE4D7';
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = chars.length === 1 ? size * 0.64 : size * 0.44;
  ctx.font = `400 ${fontSize}px "Ma Shan Zheng", "Noto Serif SC", serif`;

  if (chars.length === 1) {
    ctx.fillText(chars[0], cx, cy + 1);
  } else {
    ctx.fillText(chars[0], cx, cy - size * 0.21);
    ctx.fillText(chars[1], cx, cy + size * 0.22);
  }

  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(232, 224, 206, 0.14)';
  for (let i = 0; i < 12; i++) {
    const rx = cx - half + ((i * 19) % size);
    const ry = cy - half + ((i * 29) % size);
    ctx.fillRect(rx, ry, 2, 1.5);
  }
  ctx.restore();
}

/**
 * Rich Oriental Daiqing Ink-Wash Sky Backdrop (#12211F -> #0A1512)
 * with authentic layered watercolor ink blooms, misty jade horizon glow,
 * and distant shadowy ink-pine washes — never flat deep green-black!
 */
export function createDaiqingInkSkyTexture(topHex = '#12211F', bottomHex = '#0A1512'): THREE.CanvasTexture {
  const width = 1536;
  const height = 768;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base Daiqing gradient (#12211F -> #0A1512 with luminous jade-slate mid-band)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#0F1D1B');
  bgGrad.addColorStop(0.24, topHex);
  bgGrad.addColorStop(0.5, '#1A312D');
  bgGrad.addColorStop(0.72, '#11211E');
  bgGrad.addColorStop(1, bottomHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  let s = 2027;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Broad translucent watercolor mist washes (水墨晕染云气)
  for (let i = 0; i < 72; i++) {
    const cx = rand() * width;
    const cy = height * (0.18 + rand() * 0.58);
    const rx = 95 + rand() * 240;
    const ry = rx * (0.45 + rand() * 0.45);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
    if (i % 3 !== 0) {
      // Soft misty celadon-ink cloud
      g.addColorStop(0, 'rgba(56, 94, 88, 0.24)');
      g.addColorStop(0.45, 'rgba(34, 62, 57, 0.12)');
      g.addColorStop(1, 'rgba(18, 33, 31, 0)');
    } else {
      // Deep sumi-ink mountain/pine wash bloom on flanks
      g.addColorStop(0, 'rgba(5, 11, 9, 0.48)');
      g.addColorStop(0.5, 'rgba(8, 16, 14, 0.22)');
      g.addColorStop(1, 'rgba(10, 21, 18, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Luminous pale Daiqing-jade mist horizon band behind tree lower-mid
  const horizonBand = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.72);
  horizonBand.addColorStop(0, 'rgba(52, 88, 82, 0)');
  horizonBand.addColorStop(0.45, 'rgba(58, 96, 90, 0.22)');
  horizonBand.addColorStop(0.75, 'rgba(42, 74, 68, 0.14)');
  horizonBand.addColorStop(1, 'rgba(10, 21, 18, 0)');
  ctx.fillStyle = horizonBand;
  ctx.fillRect(0, height * 0.42, width, height * 0.3);

  // Subtle wet-ink splatter / Xuan paper ambient speckles
  ctx.save();
  for (let i = 0; i < 320; i++) {
    const sx = rand() * width;
    const sy = rand() * height;
    const sr = 0.8 + rand() * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 210, 205, 0.08)' : 'rgba(6, 12, 10, 0.24)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Soft volumetric ink-mist wisp texture for drifting ground-level winter mist around the tree base.
 */
export function createGroundMistTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Multi-lobe organic cloud wisp (not a uniform circle!)
  const lobes = [
    { x: half, y: half, r: 210, a: 0.32 },
    { x: half - 90, y: half + 22, r: 155, a: 0.24 },
    { x: half + 95, y: half - 18, r: 165, a: 0.24 },
    { x: half + 20, y: half + 48, r: 130, a: 0.18 },
  ];

  lobes.forEach((l) => {
    const g = ctx.createRadialGradient(l.x, l.y, l.r * 0.05, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(116, 158, 152, ${l.a})`);
    g.addColorStop(0.45, `rgba(54, 88, 82, ${l.a * 0.5})`);
    g.addColorStop(1, 'rgba(18, 33, 31, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Centerpiece Imperial Scroll ("金榜题名") texture — crisp bold brush calligraphy,
 * antique gold-Xuan surface capped below 0.85 luminance so it NEVER blooms.
 */
export function createImperialScrollTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const width = 640;
  const height = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#152521';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(201, 168, 106, 0.12)';
  ctx.lineWidth = 1;
  for (let y = 6; y < height; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const marginX = 36;
  const topY = 104;
  const bottomY = height - 104;
  const innerW = width - marginX * 2;
  const innerH = bottomY - topY;

  const paperGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
  paperGrad.addColorStop(0, '#CBB88A');
  paperGrad.addColorStop(0.18, '#D7C79E');
  paperGrad.addColorStop(0.5, '#DECFA9');
  paperGrad.addColorStop(0.84, '#CEBC90');
  paperGrad.addColorStop(1, '#BEA978');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(marginX, topY, innerW, innerH);

  drawXuanPaperGrain(ctx, width, height, '#6B5E46', 84, 2026);

  ctx.strokeStyle = '#9E7E43';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(marginX + 4, topY + 4, innerW - 8, innerH - 8);
  ctx.strokeStyle = 'rgba(130, 102, 52, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(marginX + 18, topY + 18, innerW - 36, innerH - 36);

  const chars = ['金', '榜', '题', '名'];
  const startCharY = topY + 215;
  const charStepY = 248;
  const centerX = width * 0.51;

  chars.forEach((ch, idx) => {
    const cy = startCharY + idx * charStepY;
    ctx.save();
    const tilt = idx % 2 === 0 ? -0.02 : 0.018;
    const xOffset = idx === 1 ? -4 : idx === 2 ? 4 : 0;
    ctx.translate(centerX + xOffset, cy);
    ctx.rotate(tilt);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 232px "Ma Shan Zheng", "Noto Serif SC", serif';

    ctx.save();
    ctx.fillStyle = 'rgba(18, 22, 20, 0.22)';
    ctx.shadowColor = 'rgba(15, 20, 18, 0.35)';
    ctx.shadowBlur = 6;
    ctx.fillText(ch, 2, 2);
    ctx.restore();

    ctx.fillStyle = '#121715';
    ctx.fillText(ch, 0, 0);
    ctx.fillStyle = 'rgba(18, 23, 21, 0.85)';
    ctx.fillText(ch, 1.5, 0.8);

    ctx.strokeStyle = 'rgba(222, 207, 169, 0.16)';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < 4; s++) {
      const sy = -50 + s * 32 + (idx * 9) % 13;
      ctx.beginPath();
      ctx.moveTo(-64 + s * 10, sy);
      ctx.lineTo(58 - s * 8, sy + 14);
      ctx.stroke();
    }
    ctx.restore();
  });

  drawCinnabarSeal(ctx, marginX + 94, bottomY - 98, 92, '折桂', false);

  ctx.fillStyle = '#B03A2E';
  ctx.fillRect(marginX + innerW / 2 - 54, topY - 26, 108, 7);
  ctx.fillRect(marginX + innerW / 2 - 54, bottomY + 19, 108, 7);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * High-resolution Vertical Xuan-Paper Wish Slip Texture (+20% enlarged razor-sharp typography,
 * clean vertical layout with thin gold-foil border & bottom cinnabar seal, never blurry or blooming).
 */
export function createWishSlipTexture(wish: WishCard, maxAnisotropy = 8): THREE.CanvasTexture {
  const width = 512;
  const height = 1160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palette =
    wish.style === 'gold_fleck_cyan'
      ? {
          bgTop: '#1A2F2A',
          bgBottom: '#12221E',
          text: '#E4DEC8',
          subText: 'rgba(228, 222, 200, 0.74)',
          fiber: '#C9A86A',
          border: '#C9A86A',
          invertedSeal: false,
          flecks: 48,
        }
      : wish.style === 'cinnabar_slip'
        ? {
            bgTop: '#5C221C',
            bgBottom: '#431814',
            text: '#E8E1D3',
            subText: 'rgba(232, 225, 211, 0.76)',
            fiber: '#C9A86A',
            border: '#C9A86A',
            invertedSeal: true,
            flecks: 42,
          }
        : {
            bgTop: '#DFD8C8',
            bgBottom: '#D2C9B6',
            text: '#141C19',
            subText: 'rgba(20, 28, 25, 0.72)',
            fiber: '#7E7462',
            border: '#B89758',
            invertedSeal: false,
            flecks: 36,
          };

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  let hash = 131;
  for (let i = 0; i < wish.id.length; i++) {
    hash = (hash * 31 + wish.id.charCodeAt(i)) % 100000;
  }
  drawXuanPaperGrain(ctx, width, height, palette.fiber, palette.flecks, hash + 7);

  // Delicate gold-foil thin border
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  ctx.strokeStyle = 'rgba(201, 168, 106, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Top hanging dot eyelet
  ctx.beginPath();
  ctx.arc(width / 2, 64, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1815';
  ctx.fill();
  ctx.strokeStyle = '#C9A86A';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Top Brush Calligraphy Header (+20% enlarged: 82px Ma Shan Zheng)
  const headerWord = (wish.sealText || '嘉愿').slice(0, 2);
  ctx.save();
  ctx.fillStyle = wish.style === 'xuan_cinnabar' ? '#121916' : '#EDE6D8';
  ctx.font = '400 84px "Ma Shan Zheng", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerWord, width / 2, 158);
  ctx.restore();

  // Thin horizontal gold divider
  ctx.strokeStyle = 'rgba(201, 168, 106, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(86, 218);
  ctx.lineTo(width - 86, 218);
  ctx.stroke();

  // Crisp enlarged vertical columns (+20% larger: 60px font, clean 2-column max so every glyph is super sharp!)
  const cleanMsg = wish.message.replace(/\s+/g, '');
  const chars = Array.from(cleanMsg).slice(0, 18); // Crisp readable 2-col display on 3D slip; full text in detail view
  const maxPerCol = 9;
  const cols: string[][] = [];
  for (let i = 0; i < chars.length; i += maxPerCol) {
    cols.push(chars.slice(i, i + maxPerCol));
  }

  const colCount = Math.max(1, cols.length);
  const colSpacing = colCount === 1 ? 0 : 128;
  const startRightX = width / 2 + ((colCount - 1) * colSpacing) / 2;
  const startY = 288;
  const charStep = 76;

  ctx.save();
  ctx.fillStyle = palette.text;
  ctx.font = '600 60px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  cols.forEach((colChars, cIdx) => {
    const x = startRightX - cIdx * colSpacing;
    if (colCount > 1 && cIdx === 0) {
      ctx.strokeStyle = 'rgba(201, 168, 106, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(width / 2, 248);
      ctx.lineTo(width / 2, 938);
      ctx.stroke();
    }
    colChars.forEach((ch, rIdx) => {
      ctx.fillText(ch, x, startY + rIdx * charStep);
    });
  });
  ctx.restore();

  // Bottom signature (left) + prominent Cinnabar Red Seal (right, #B03A2E)
  const authorStr = (wish.author || '佚名').trim().slice(0, 4);
  ctx.save();
  ctx.fillStyle = palette.subText;
  ctx.font = '500 34px "Noto Serif SC", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(authorStr, 62, height - 108);
  ctx.restore();

  drawCinnabarSeal(ctx, width - 106, height - 110, 82, wish.sealText || '嘉愿', palette.invertedSeal);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSnowflakeTexture(softBokeh = false): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  if (softBokeh) {
    const grad = ctx.createRadialGradient(half, half, 4, half, half, half * 0.92);
    grad.addColorStop(0, 'rgba(205, 222, 220, 0.62)');
    grad.addColorStop(0.45, 'rgba(195, 214, 212, 0.32)');
    grad.addColorStop(0.8, 'rgba(182, 204, 202, 0.08)');
    grad.addColorStop(1, 'rgba(182, 204, 202, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else {
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half * 0.85);
    grad.addColorStop(0, 'rgba(212, 226, 224, 0.85)');
    grad.addColorStop(0.32, 'rgba(198, 216, 214, 0.44)');
    grad.addColorStop(0.7, 'rgba(180, 200, 198, 0.10)');
    grad.addColorStop(1, 'rgba(180, 200, 198, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Dense, feathery Oriental ink-pine needle cluster texture (translucent yet rich so foliage never looks bald!).
 */
export function createPineNeedleTuftTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Lush translucent core so layered clusters block see-through holes while staying airy at edges
  const core = ctx.createRadialGradient(half, half, 2, half, half, half * 0.8);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  core.addColorStop(0.42, 'rgba(242, 250, 248, 0.56)');
  core.addColorStop(0.75, 'rgba(230, 244, 240, 0.16)');
  core.addColorStop(1, 'rgba(230, 244, 240, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Fine radiating ink-pine needles
  ctx.save();
  ctx.translate(half, half);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  const needles = 18;
  for (let i = 0; i < needles; i++) {
    const a = (i / needles) * Math.PI * 2 + (i % 2) * 0.11;
    const len = 30 + (i % 3) * 11;
    ctx.lineWidth = i % 2 === 0 ? 3.2 : 2.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 252, 242, 1)');
  grad.addColorStop(0.28, 'rgba(245, 232, 200, 0.65)');
  grad.addColorStop(0.65, 'rgba(201, 168, 106, 0.12)');
  grad.addColorStop(1, 'rgba(201, 168, 106, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
