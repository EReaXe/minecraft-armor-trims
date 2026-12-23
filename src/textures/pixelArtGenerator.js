import * as THREE from 'three';
import { ARMOR_MATERIALS, TRIM_MATERIALS } from '../data/minecraftData.js';

// Deterministic hash for subtle Minecraft pixel grain
function pixelHash(x, y, seed = 1) {
  let n = Math.imul(x + 37, 374761393) + Math.imul(y + 17, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function shadeHex(hex, factor) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function toNearestTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// =========================================================
// 1. ARMOR STAND WOOD & SMOOTH STONE BASEPLATE TEXTURES
// =========================================================
export function createWoodTextures() {
  const makeSide = (w, h, seed) => {
    const { canvas, ctx } = makeCanvas(w, h);
    const palette = ['#b89d6b', '#a58a58', '#907647', '#c4aa78', '#7d653c'];
    for (let y = 0; y < h; y++) {
      // Horizontal plank grain banding like the classic Armor Stand
      const band = (y % 4 === 0) ? 2 : (y % 4 === 2 ? 3 : 0);
      for (let x = 0; x < w; x++) {
        const r = pixelHash(x, y, seed);
        let idx = band;
        if (r > 0.78) idx = Math.min(4, idx + 1);
        else if (r < 0.18) idx = Math.max(0, idx - 1);
        if (y % 4 === 3 && r > 0.55) idx = 4;
        px(ctx, x, y, palette[idx]);
      }
    }
    return toNearestTexture(canvas);
  };

  return {
    post: makeSide(4, 16, 11),
    bar: makeSide(12, 4, 23),
    cap: makeSide(4, 4, 37),
  };
}

export function createStoneBaseTextures() {
  // Top face: smooth stone slab speckled light grey with crisp light border
  const top = makeCanvas(16, 16);
  const topPalette = ['#bababa', '#c7c7c7', '#adadad', '#9f9f9f', '#d2d2d2'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const border = x === 0 || y === 0 || x === 15 || y === 15;
      const r = pixelHash(x, y, 71);
      if (border) {
        px(top.ctx, x, y, r > 0.5 ? '#c8c8c8' : '#a8a8a8');
      } else {
        const idx = Math.floor(r * topPalette.length);
        px(top.ctx, x, y, topPalette[idx]);
      }
    }
  }

  // Side face: darker beveled smooth stone slab edge
  const side = makeCanvas(16, 3);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 16; x++) {
      const r = pixelHash(x, y, 89);
      let col = '#6e6e6e';
      if (y === 0) col = r > 0.5 ? '#9c9c9c' : '#8a8a8a';
      else if (y === 2) col = r > 0.5 ? '#525252' : '#454545';
      else col = r > 0.65 ? '#7c7c7c' : '#636363';
      if (x === 0 || x === 15) col = '#565656';
      px(side.ctx, x, y, col);
    }
  }

  return {
    top: toNearestTexture(top.canvas),
    side: toNearestTexture(side.canvas),
  };
}

export function createPedestalTexture() {
  // Chiseled deepslate / smithing stone texture for forge pedestal
  const { canvas, ctx } = makeCanvas(16, 16);
  const cols = ['#2c2d34', '#23242b', '#383a44', '#1d1e24', '#454854'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = pixelHash(x, y, 131);
      const isEdge = x === 0 || y === 0 || x === 15 || y === 15;
      const isInnerFrame = x === 3 || y === 3 || x === 12 || y === 12;
      if (isEdge) {
        px(ctx, x, y, '#17181d');
      } else if (isInnerFrame && x >= 3 && x <= 12 && y >= 3 && y <= 12) {
        px(ctx, x, y, '#4a4e5c');
      } else {
        px(ctx, x, y, cols[Math.floor(r * cols.length)]);
      }
    }
  }
  return toNearestTexture(canvas);
}

export function createEnchantGlintTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 128);

  // Soft silky Minecraft enchantment shimmer waves (no harsh zebra stripes)
  ctx.filter = 'blur(6px)';
  const bands = [
    { x: -20, w: 34, color: 'rgba(150, 75, 255, 0.55)' },
    { x: 46, w: 28, color: 'rgba(205, 130, 255, 0.65)' },
    { x: 108, w: 34, color: 'rgba(150, 75, 255, 0.55)' },
  ];
  bands.forEach((b) => {
    const grad = ctx.createLinearGradient(b.x, 0, b.x + b.w, 128);
    grad.addColorStop(0, 'rgba(130, 50, 255, 0)');
    grad.addColorStop(0.5, b.color);
    grad.addColorStop(1, 'rgba(130, 50, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x, 0);
    ctx.lineTo(b.x + b.w, 0);
    ctx.lineTo(b.x + b.w + 48, 128);
    ctx.lineTo(b.x + 48, 128);
    ctx.closePath();
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.7, 0.7);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

// =========================================================
// 2. BASE MATERIAL PALETTE RESOLVER
// =========================================================
function resolveArmorPalette(materialId, dyeHex) {
  const mat = ARMOR_MATERIALS[materialId] || ARMOR_MATERIALS.iron;
  if (mat.dyeable && dyeHex) {
    return {
      base: dyeHex,
      light: shadeHex(dyeHex, 1.24),
      dark: shadeHex(dyeHex, 0.72),
      accent: shadeHex(dyeHex, 0.48),
      isChainmail: false,
      isLeather: true,
      isNetherite: false,
      isTurtle: false,
    };
  }
  return {
    base: mat.base,
    light: mat.light,
    dark: mat.dark,
    accent: mat.accent,
    isChainmail: !!mat.isChainmail,
    isLeather: materialId === 'leather',
    isNetherite: materialId === 'netherite',
    isTurtle: materialId === 'turtle',
  };
}

function resolveTrimColors(trimMaterialId, armorMaterialId) {
  const tm = TRIM_MATERIALS.find((t) => t.id === trimMaterialId) || TRIM_MATERIALS[0];
  // Authentic Minecraft feature: matching material uses darker contrast palette!
  const sameMaterial = trimMaterialId === armorMaterialId;
  return sameMaterial ? tm.darkerPalette : tm.palette;
}

// Paint base armor plate with authentic Minecraft pixel shading
function paintArmorBase(ctx, w, h, pal, seed, options = {}) {
  const { skipRects = [] } = options;
  const isSkipped = (x, y) =>
    skipRects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isSkipped(x, y)) continue;

      if (pal.isChainmail) {
        // Checkerboard chain links with subtle transparency holes
        const link = (x + y) % 2 === 0;
        const r = pixelHash(x, y, seed);
        if (!link && x > 0 && x < w - 1 && y > 0 && y < h - 1 && r > 0.35) {
          continue; // transparent gap in chainmail
        }
        const col = link ? (r > 0.55 ? pal.light : pal.base) : pal.dark;
        px(ctx, x, y, col);
        continue;
      }

      const isBorder = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      const isTopEdge = y === 0 || (y === 1 && x > 0 && x < w - 1);
      const isBottomEdge = y === h - 1;
      const r = pixelHash(x, y, seed);

      let col = pal.base;
      if (isBottomEdge) {
        col = pal.accent;
      } else if (isBorder) {
        col = pal.dark;
      } else if (isTopEdge && r > 0.35) {
        col = pal.light;
      } else {
        // Subtle Minecraft metallic/pixel texture noise
        if (r > 0.8) col = pal.light;
        else if (r < 0.22) col = pal.dark;
      }

      // Leather brown trim/stitching details
      if (pal.isLeather && (y === h - 2 || x === 0 || x === w - 1) && (x + y) % 2 === 0) {
        col = '#57361f';
      }

      // Netherite rugged beveled seam lines
      if (pal.isNetherite && y === Math.floor(h / 2) && x > 1 && x < w - 2) {
        col = pal.accent;
      }

      // Turtle shell hexagonal scute pattern
      if (pal.isTurtle && ((x % 3 === 0 && y % 2 === 0) || (x % 3 === 1 && y % 2 === 1))) {
        col = pal.dark;
      }

      px(ctx, x, y, col);
    }
  }
}

// =========================================================
// 3. 18 DISTINCT PIXEL-ART ARMOR TRIM OVERLAYS
// =========================================================
function drawTrimOnFace(ctx, w, h, part, face, pattern, colors) {
  const [hi, mid, lo] = colors;
  const set = (x, y, c = mid) => {
    if (x >= 0 && x < w && y >= 0 && y < h) px(ctx, x, y, c);
  };
  const sym = (x, y, c = mid) => {
    set(x, y, c);
    set(w - 1 - x, y, c);
  };
  const hline = (y, x0, x1, c = mid) => {
    for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  const vline = (x, y0, y1, c = mid) => {
    for (let y = y0; y <= y1; y++) set(x, y, c);
  };

  // --- HELMET ---
  if (part === 'helmet') {
    if (face === 'front') {
      switch (pattern) {
        case 'silence':
          hline(0, 1, 6, lo);
          hline(1, 0, 7, hi);
          sym(0, 2, mid); sym(1, 2, hi); sym(3, 2, hi);
          sym(0, 3, lo); sym(1, 3, mid); sym(3, 3, mid);
          sym(0, 4, hi); sym(0, 5, mid); sym(0, 6, lo); sym(1, 6, mid);
          break;
        case 'ward':
          sym(1, 0, mid); sym(2, 0, hi);
          hline(1, 1, 6, hi);
          sym(1, 2, lo); sym(2, 2, mid); sym(3, 2, hi);
          sym(0, 4, mid); sym(0, 5, hi); sym(0, 6, lo);
          break;
        case 'eye':
          sym(3, 0, mid); sym(2, 1, mid); sym(3, 1, hi);
          hline(2, 1, 6, lo); sym(3, 2, hi);
          sym(0, 3, mid); sym(0, 4, hi);
          break;
        case 'spire':
          sym(3, 0, hi); sym(2, 1, mid); sym(3, 1, hi);
          sym(1, 2, lo); sym(2, 2, hi); sym(3, 2, mid);
          sym(0, 3, hi); sym(0, 4, mid); sym(0, 5, lo);
          break;
        case 'rib':
          hline(1, 1, 6, hi);
          sym(0, 3, hi); sym(0, 5, hi);
          sym(1, 2, lo); sym(3, 2, mid);
          break;
        case 'snout':
          hline(1, 0, 7, hi);
          hline(2, 0, 7, lo);
          sym(3, 3, hi); sym(3, 4, mid);
          break;
        case 'tide':
          sym(0, 1, mid); sym(1, 1, hi); sym(2, 2, hi); sym(3, 1, hi);
          sym(0, 4, mid); sym(0, 5, hi);
          break;
        case 'coast':
          hline(2, 0, 7, hi);
          hline(1, 1, 6, lo);
          sym(0, 6, mid);
          break;
        case 'dune':
          sym(3, 0, hi); sym(2, 1, hi); sym(3, 1, mid);
          sym(1, 2, mid); sym(2, 2, lo); sym(3, 2, hi);
          break;
        case 'sentry':
          sym(0, 0, hi); sym(0, 1, mid); sym(0, 2, lo);
          hline(2, 2, 5, hi);
          sym(0, 5, mid); sym(0, 6, hi);
          break;
        case 'vex':
          sym(0, 0, hi); sym(1, 1, hi); sym(2, 2, mid); sym(3, 3, hi);
          sym(0, 4, lo); sym(0, 5, mid);
          break;
        case 'wild':
          set(1, 0, mid); set(2, 1, hi); set(3, 1, mid); set(5, 2, hi); set(6, 1, lo);
          set(0, 3, mid); set(7, 4, hi); set(7, 5, mid); set(0, 6, lo);
          break;
        case 'flow':
          hline(1, 0, 2, hi); hline(1, 5, 7, hi);
          sym(2, 2, mid); sym(3, 2, hi);
          sym(0, 4, hi); sym(0, 5, mid);
          break;
        case 'bolt':
          sym(1, 1, hi); sym(2, 1, lo); sym(0, 2, mid);
          sym(0, 5, hi); sym(0, 6, lo);
          hline(0, 2, 5, mid);
          break;
        case 'wayfinder':
          sym(3, 1, hi); sym(2, 2, mid); hline(2, 0, 1, lo); hline(2, 6, 7, lo);
          break;
        case 'raiser':
          hline(0, 0, 7, mid); hline(1, 2, 5, hi); sym(0, 4, hi);
          break;
        case 'shaper':
          sym(0, 1, hi); sym(1, 2, hi); sym(2, 2, mid); sym(0, 5, mid);
          break;
        case 'host':
        default:
          hline(1, 1, 6, mid); sym(3, 2, hi); sym(0, 3, lo); sym(0, 6, hi);
          break;
      }
    } else if (face === 'top') {
      if (pattern === 'silence' || pattern === 'ward' || pattern === 'eye') {
        hline(1, 1, 6, mid); hline(6, 1, 6, mid);
        vline(1, 1, 6, mid); vline(6, 1, 6, mid);
        sym(3, 3, hi); sym(3, 4, hi);
      } else if (pattern === 'spire' || pattern === 'vex' || pattern === 'dune') {
        sym(3, 1, hi); sym(2, 2, mid); sym(3, 3, hi); sym(3, 4, hi); sym(2, 5, mid); sym(3, 6, lo);
      } else {
        hline(1, 2, 5, hi); hline(6, 2, 5, lo);
        sym(1, 3, mid); sym(1, 4, mid);
      }
    } else {
      // sides and back of helmet
      hline(1, 0, 7, mid);
      if (pattern === 'silence' || pattern === 'flow' || pattern === 'tide') {
        hline(2, 1, 6, hi);
        hline(5, 0, 7, lo);
        sym(2, 4, hi); sym(3, 3, mid);
      } else if (pattern === 'rib' || pattern === 'coast') {
        hline(3, 0, 7, hi);
        hline(5, 0, 7, mid);
      } else if (pattern === 'spire' || pattern === 'vex') {
        sym(3, 2, hi); sym(2, 3, mid); sym(1, 4, hi); sym(0, 5, lo);
      } else {
        hline(2, 2, 5, hi);
        hline(6, 1, 6, lo);
      }
    }
    return;
  }

  // --- CHESTPLATE TORSO (8 x 12) ---
  if (part === 'chestplate_torso') {
    if (face === 'front' || face === 'back') {
      switch (pattern) {
        case 'silence':
          // Ornate filigree covering collar, chest rib lattice, and hem
          hline(1, 1, 6, hi);
          sym(0, 1, lo); sym(0, 2, hi); sym(1, 2, mid); sym(2, 2, hi);
          sym(1, 3, lo); sym(2, 3, hi); sym(3, 3, mid);
          sym(0, 4, mid); sym(2, 4, mid); sym(3, 4, hi);
          sym(1, 5, hi); sym(2, 5, lo); sym(3, 5, mid);
          sym(0, 6, hi); sym(1, 6, mid); sym(3, 6, hi);
          sym(1, 7, lo); sym(2, 7, hi); sym(3, 7, mid);
          sym(0, 8, mid); sym(2, 8, hi);
          hline(9, 1, 6, hi);
          hline(10, 0, 7, lo);
          sym(2, 11, hi); sym(3, 11, mid);
          break;
        case 'ward':
          // Warden chest core + rib arches
          hline(1, 1, 6, mid);
          sym(1, 2, hi); sym(2, 2, mid);
          sym(0, 3, lo); sym(1, 3, hi); sym(3, 3, hi);
          sym(1, 4, mid); sym(2, 4, hi);
          sym(2, 5, hi); sym(3, 5, lo);
          sym(1, 6, hi); sym(2, 6, mid); sym(3, 6, hi);
          sym(1, 7, lo); sym(3, 7, mid);
          sym(2, 8, hi);
          hline(10, 1, 6, hi);
          hline(11, 2, 5, lo);
          break;
        case 'eye':
          // Iconic Eye of Ender diamond on chest
          sym(3, 2, mid);
          sym(2, 3, hi); sym(3, 3, lo);
          sym(1, 4, mid); sym(2, 4, hi); sym(3, 4, hi);
          sym(1, 5, mid); sym(2, 5, lo); sym(3, 5, hi);
          sym(2, 6, hi); sym(3, 6, lo);
          sym(3, 7, mid);
          hline(10, 0, 7, mid);
          sym(1, 10, hi); sym(3, 10, hi);
          break;
        case 'spire':
          // Gothic twin spires rising from waist to shoulders
          sym(1, 1, hi); sym(1, 2, mid); sym(1, 3, hi);
          sym(2, 3, lo); sym(2, 4, hi); sym(2, 5, mid);
          sym(1, 5, lo); sym(2, 6, hi); sym(3, 6, mid);
          sym(2, 7, hi); sym(3, 7, hi);
          sym(1, 8, mid); sym(2, 8, lo); sym(3, 8, hi);
          sym(1, 9, hi); sym(2, 9, mid);
          hline(10, 0, 7, hi);
          hline(11, 1, 6, lo);
          break;
        case 'rib':
          // Skeletal ribcage + central sternum/spine
          vline(3, 2, 9, lo); vline(4, 2, 9, lo);
          hline(2, 1, 6, hi);
          hline(4, 1, 6, hi);
          hline(6, 1, 6, hi);
          hline(8, 2, 5, mid);
          hline(10, 1, 6, hi);
          break;
        case 'snout':
          // Heavy Piglin bastion bands + snout center
          hline(1, 0, 7, hi);
          hline(2, 0, 7, lo);
          sym(2, 4, hi); sym(2, 5, mid);
          hline(7, 1, 6, hi);
          hline(8, 1, 6, lo);
          hline(10, 0, 7, hi);
          break;
        case 'tide':
          // Ocean Guardian wave chevron
          sym(0, 1, hi); sym(1, 2, hi); sym(2, 3, mid); sym(3, 4, hi);
          sym(0, 4, mid); sym(1, 5, hi); sym(2, 6, mid); sym(3, 7, hi);
          sym(0, 8, lo); sym(1, 9, hi); sym(2, 10, mid); sym(3, 10, hi);
          break;
        case 'coast':
          // Clean nautical horizontal bands
          hline(1, 0, 7, hi);
          hline(2, 1, 6, lo);
          hline(6, 0, 7, mid);
          hline(9, 0, 7, hi);
          hline(10, 0, 7, lo);
          break;
        case 'dune':
          // Desert temple stepped diamond
          sym(3, 2, hi);
          sym(2, 3, hi); sym(3, 3, mid);
          sym(1, 4, hi); sym(2, 4, lo); sym(3, 4, hi);
          sym(2, 5, hi); sym(3, 5, mid);
          sym(3, 6, hi);
          hline(9, 1, 6, mid);
          sym(3, 10, hi);
          break;
        case 'sentry':
          // Guard border plates & shield bars
          vline(1, 1, 10, hi); vline(6, 1, 10, hi);
          hline(1, 1, 6, mid);
          hline(5, 2, 5, hi);
          hline(10, 1, 6, lo);
          break;
        case 'vex':
          // Swooping angelic/vex wings
          sym(0, 1, hi); sym(1, 2, hi); sym(2, 3, hi); sym(3, 4, mid);
          sym(0, 3, mid); sym(1, 4, hi); sym(2, 5, hi); sym(3, 6, lo);
          sym(1, 6, lo); sym(2, 7, mid); sym(3, 8, hi);
          sym(2, 10, hi); sym(3, 10, mid);
          break;
        case 'wild':
          // Organic creeping vines across chest
          set(0, 1, mid); set(1, 2, hi); set(2, 2, mid); set(2, 3, hi);
          set(3, 4, mid); set(4, 4, hi); set(5, 5, mid); set(6, 6, hi); set(7, 6, lo);
          set(1, 6, hi); set(2, 7, mid); set(3, 8, hi); set(4, 9, mid); set(5, 10, hi);
          set(6, 2, mid); set(5, 3, lo); set(1, 9, hi); set(2, 10, lo);
          break;
        case 'flow':
          // Breeze wind swirls
          hline(2, 1, 5, hi); set(6, 3, mid); set(5, 4, hi); hline(4, 2, 4, mid);
          set(1, 5, hi); set(2, 6, mid); hline(6, 3, 6, hi);
          set(6, 7, lo); set(5, 8, hi); hline(9, 1, 5, mid);
          hline(10, 2, 6, hi);
          break;
        case 'bolt':
          // Industrial bolted brackets + corner rivets
          sym(1, 1, hi); sym(2, 1, lo); sym(1, 2, lo);
          hline(3, 0, 1, hi); hline(3, 6, 7, hi);
          sym(2, 4, hi); sym(3, 5, hi); sym(2, 6, mid);
          sym(1, 9, hi); sym(2, 9, lo);
          hline(10, 0, 7, mid);
          break;
        case 'wayfinder':
          sym(3, 1, hi); sym(2, 2, hi); sym(1, 3, mid);
          hline(5, 2, 5, hi); sym(3, 4, mid); sym(3, 6, mid);
          hline(10, 1, 6, hi);
          break;
        case 'raiser':
          hline(1, 0, 7, hi); hline(3, 1, 6, mid);
          sym(1, 5, hi); sym(1, 6, mid); sym(1, 7, hi);
          hline(9, 0, 7, hi);
          break;
        case 'shaper':
          sym(0, 2, hi); sym(1, 2, mid); sym(1, 3, hi); sym(2, 4, hi);
          sym(3, 5, mid); sym(2, 6, hi); sym(1, 7, mid); sym(0, 8, hi);
          hline(10, 2, 5, hi);
          break;
        case 'host':
        default:
          hline(1, 1, 6, hi);
          sym(2, 3, hi); sym(3, 4, mid); sym(2, 5, hi);
          hline(8, 1, 6, mid);
          hline(10, 0, 7, hi);
          break;
      }
    } else if (face === 'left' || face === 'right') {
      hline(1, 0, 3, hi);
      hline(5, 1, 2, mid);
      hline(9, 0, 3, hi);
      hline(10, 0, 3, lo);
    }
    return;
  }

  // --- CHESTPLATE ARMS / PAULDRONS (4 x 10) ---
  if (part === 'chestplate_arm') {
    if (face === 'top') {
      hline(0, 0, 3, mid); hline(3, 0, 3, mid);
      set(1, 1, hi); set(2, 1, hi); set(1, 2, hi); set(2, 2, hi);
      return;
    }
    switch (pattern) {
      case 'silence':
      case 'ward':
      case 'flow':
        hline(1, 0, 3, hi);
        set(1, 2, mid); set(2, 2, hi);
        hline(4, 0, 3, mid);
        hline(7, 0, 3, hi);
        hline(8, 0, 3, lo);
        break;
      case 'spire':
      case 'vex':
        set(1, 1, hi); set(2, 1, hi);
        set(1, 2, mid); set(2, 2, mid);
        set(1, 3, hi); set(2, 3, hi);
        hline(8, 0, 3, hi);
        break;
      case 'rib':
      case 'coast':
        hline(1, 0, 3, hi);
        hline(3, 0, 3, mid);
        hline(5, 0, 3, hi);
        hline(8, 0, 3, lo);
        break;
      default:
        hline(1, 0, 3, hi);
        hline(2, 1, 2, lo);
        hline(7, 0, 3, hi);
        hline(8, 0, 3, mid);
        break;
    }
    return;
  }

  // --- LEGGINGS WAIST (8 x 3) ---
  if (part === 'leggings_waist') {
    if (face === 'front' || face === 'back') {
      hline(1, 0, 7, mid);
      sym(3, 0, hi); sym(3, 1, hi); sym(3, 2, lo);
      if (pattern === 'silence' || pattern === 'snout' || pattern === 'ward') {
        hline(0, 1, 6, hi);
        hline(2, 0, 7, lo);
      }
    } else {
      hline(1, 0, w - 1, hi);
    }
    return;
  }

  // --- LEGGINGS LEGS (4 x 9) ---
  if (part === 'leggings_leg') {
    switch (pattern) {
      case 'silence':
      case 'ward':
        hline(0, 0, 3, hi);
        set(1, 2, hi); set(2, 2, mid);
        set(1, 3, mid); set(2, 3, hi);
        hline(5, 0, 3, hi);
        set(0, 6, lo); set(3, 6, lo);
        hline(7, 0, 3, hi);
        break;
      case 'spire':
      case 'sentry':
        vline(1, 1, 7, hi); vline(2, 1, 7, mid);
        hline(7, 0, 3, lo);
        break;
      case 'rib':
      case 'coast':
      case 'snout':
        hline(1, 0, 3, hi);
        hline(4, 0, 3, mid);
        hline(7, 0, 3, hi);
        break;
      case 'tide':
      case 'flow':
      case 'vex':
        set(0, 1, hi); set(1, 2, hi); set(2, 3, mid); set(3, 4, hi);
        set(2, 5, hi); set(1, 6, mid); set(0, 7, hi);
        break;
      case 'bolt':
        set(1, 1, hi); set(2, 1, lo);
        set(1, 4, hi); set(2, 4, lo);
        hline(7, 0, 3, hi);
        break;
      default:
        hline(1, 0, 3, mid);
        set(1, 4, hi); set(2, 4, hi);
        hline(7, 0, 3, hi);
        break;
    }
    return;
  }

  // --- BOOTS (4 x 6) ---
  if (part === 'boots') {
    if (face === 'top' || face === 'bottom') return;
    switch (pattern) {
      case 'silence':
      case 'ward':
        hline(0, 0, 3, hi);
        hline(1, 0, 3, lo);
        set(1, 3, hi); set(2, 3, hi);
        hline(4, 0, 3, mid);
        break;
      case 'spire':
      case 'vex':
        set(1, 0, hi); set(2, 0, hi);
        set(1, 1, mid); set(2, 1, mid);
        hline(4, 0, 3, hi);
        break;
      case 'bolt':
      case 'sentry':
        hline(0, 0, 3, mid);
        set(0, 2, hi); set(3, 2, hi);
        hline(4, 0, 3, hi);
        break;
      default:
        hline(0, 0, 3, hi);
        hline(1, 1, 2, lo);
        hline(4, 0, 3, mid);
        break;
    }
  }
}

// =========================================================
// 4. MATERIAL ARRAY BUILDERS FOR 3D BOXES
// BoxGeometry face order: [+X right, -X left, +Y top, -Y bottom, +Z front, -Z back]
// =========================================================
function buildFaceMaterial(canvas, matConfig, transparent = false) {
  const tex = toNearestTexture(canvas);
  return new THREE.MeshStandardMaterial({
    map: tex,
    metalness: matConfig.metalness,
    roughness: matConfig.roughness,
    transparent,
    alphaTest: transparent ? 0.1 : 0,
    side: THREE.DoubleSide,
  });
}

export function createArmorBoxMaterials(part, materialId, options = {}) {
  const { trim = null, dye = null } = options;
  const matConfig = ARMOR_MATERIALS[materialId] || ARMOR_MATERIALS.iron;
  const pal = resolveArmorPalette(materialId, dye);
  const trimColors = trim ? resolveTrimColors(trim.material, materialId) : null;

  const dims = {
    helmet: { x: 8, y: 8, z: 8 },
    chestplate_torso: { x: 8, y: 12, z: 4 },
    chestplate_arm: { x: 4, y: 10, z: 4 },
    leggings_waist: { x: 8, y: 3, z: 4 },
    leggings_leg: { x: 4, y: 9, z: 4 },
    boots: { x: 4, y: 6, z: 4 },
  }[part];

  const faceSpecs = [
    { name: 'right', w: dims.z, h: dims.y, seed: 1 },
    { name: 'left', w: dims.z, h: dims.y, seed: 2 },
    { name: 'top', w: dims.x, h: dims.z, seed: 3 },
    { name: 'bottom', w: dims.x, h: dims.z, seed: 4 },
    { name: 'front', w: dims.x, h: dims.y, seed: 5 },
    { name: 'back', w: dims.x, h: dims.y, seed: 6 },
  ];

  return faceSpecs.map((spec) => {
    const { canvas, ctx } = makeCanvas(spec.w, spec.h);
    let transparent = pal.isChainmail;
    let skipRects = [];

    if (part === 'helmet') {
      if (spec.name === 'bottom') {
        // Hollow bottom so helmet sits cleanly around neck post
        return new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
      }
      if (spec.name === 'front') {
        transparent = true;
        // Authentic Minecraft helmet visor opening
        if (materialId === 'iron' || materialId === 'diamond' || materialId === 'netherite' || materialId === 'gold') {
          // Has nose-guard
          skipRects = [
            { x: 1, y: 4, w: 2, h: 3 },
            { x: 5, y: 4, w: 2, h: 3 },
            { x: 2, y: 6, w: 4, h: 2 },
          ];
        } else {
          // Wider open visor for leather, chainmail, turtle
          skipRects = [{ x: 1, y: 4, w: 6, h: 4 }];
        }
      }
    }

    if (part === 'chestplate_torso' && spec.name === 'top') {
      transparent = true;
      // Neck opening
      skipRects = [{ x: 2, y: 1, w: 4, h: 2 }];
    }

    if ((part === 'chestplate_arm' || part === 'leggings_leg') && spec.name === 'bottom') {
      return new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
    }

    paintArmorBase(ctx, spec.w, spec.h, pal, spec.seed * 19 + materialId.length, { skipRects });

    // Subtle breastplate collar notch on front of chestplate
    if (part === 'chestplate_torso' && spec.name === 'front') {
      ctx.clearRect(2, 0, 4, 1);
      transparent = true;
    }

    // Apply Armor Trim pattern on top!
    if (trim && trimColors) {
      drawTrimOnFace(ctx, spec.w, spec.h, part, spec.name, trim.pattern, trimColors);
      // Re-clear visor & collar so trim never floats across hollow openings
      if (skipRects.length > 0) {
        skipRects.forEach((r) => ctx.clearRect(r.x, r.y, r.w, r.h));
      }
      if (part === 'chestplate_torso' && spec.name === 'front') {
        ctx.clearRect(2, 0, 4, 1);
      }
    }

    return buildFaceMaterial(canvas, matConfig, transparent);
  });
}

// =========================================================
// 5. CRISP 16x16 PIXEL-ART INVENTORY ICONS (DATA URLs)
// =========================================================
const iconCache = new Map();

function renderMatrixIcon(rows, colorMap) {
  const { canvas, ctx } = makeCanvas(16, 16);
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch !== '.' && colorMap[ch]) {
        px(ctx, x, y, colorMap[ch]);
      }
    }
  }
  return canvas.toDataURL();
}

const ARMOR_ICON_SHAPES = {
  helmet: [
    '................',
    '................',
    '....oooooooo....',
    '...oLLLLBBBBoo..',
    '..oLLBBBBBBBDo..',
    '..oLBBBBBBBBDo..',
    '..oLBBDDDDDBDo..',
    '..oLBo....oBDo..',
    '..oLBo....oBDo..',
    '..oLBo....oBDo..',
    '..oDDo....oDDo..',
    '...oo......oo...',
    '................',
    '................',
    '................',
    '................',
  ],
  chestplate: [
    '................',
    '..ooo......ooo..',
    '.oLLBo....oBBLo.',
    '.oLLBBo..oBBBLo.',
    '.oLBBBBooBBBBDo.',
    '.oLBBBBBBBBBBDo.',
    '.oLBBBBBBBBBBDo.',
    '..ooBBBBBBBBoo..',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '...oLDDDDDDDo...',
    '....oooooooo....',
    '................',
    '................',
  ],
  leggings: [
    '................',
    '................',
    '...oooooooooo...',
    '...oLLLLLLLLo...',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '...oLBBooBBDo...',
    '...oLBBo.oBDo...',
    '...oLBBo.oBDo...',
    '...oLBBo.oBDo...',
    '...oLBBo.oBDo...',
    '...oLBBo.oBDo...',
    '...oLDDo.oDDo...',
    '...oooo..oooo...',
    '................',
    '................',
  ],
  boots: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '..oooo....oooo..',
    '..oLLo....oLLo..',
    '..oLBo....oBDo..',
    '..oLBo....oBDo..',
    '.oLLBo....oBBDo.',
    '.oLBBo....oBBDo.',
    '.oDDDo....oDDDo.',
    '.ooooo....ooooo.',
    '................',
    '................',
    '................',
  ],
};

export function getArmorIcon(slot, materialId, dyeHex = null) {
  const key = `armor:${slot}:${materialId}:${dyeHex || ''}`;
  if (iconCache.has(key)) return iconCache.get(key);

  const pal = resolveArmorPalette(materialId, dyeHex);
  const rows = ARMOR_ICON_SHAPES[slot];
  const { canvas, ctx } = makeCanvas(16, 16);

  const map = {
    o: pal.accent,
    L: pal.light,
    B: pal.base,
    D: pal.dark,
  };

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      if (pal.isChainmail && ch === 'B' && (x + y) % 2 === 1) {
        px(ctx, x, y, '#262930');
      } else {
        px(ctx, x, y, map[ch]);
      }
    }
  }

  const url = canvas.toDataURL();
  iconCache.set(key, url);
  return url;
}

const MINERAL_SHAPES = {
  ingot: [
    '................',
    '................',
    '................',
    '......oooo......',
    '....ooLLLLoo....',
    '...oLLBBBBLLo...',
    '..oLBBBBBBBBDo..',
    '..oLBBBBBBBBDo..',
    '..oLBBBBBBBDo...',
    '...oDBBBBBDo....',
    '....oDDDDDo.....',
    '.....ooooo......',
    '................',
    '................',
    '................',
    '................',
  ],
  gem: [
    '................',
    '................',
    '.....oooooo.....',
    '....oLLLLLLo....',
    '...oLLBBBBLLo...',
    '..oLLBBBBBBBDo..',
    '..oLBBBBBBBBDo..',
    '..oLBBBBBBBBDo..',
    '...oDBBBBBBDoo..',
    '....oDBBBBDo....',
    '.....oDBBDo.....',
    '......oDDo......',
    '.......oo.......',
    '................',
    '................',
    '................',
  ],
  dust: [
    '................',
    '................',
    '................',
    '.......oo.......',
    '.....ooLLoo.....',
    '....oLLBBLLo....',
    '...oLLBBBBLLo...',
    '..oLBBBBBBBBDo..',
    '..oLBBBBBBBBDo..',
    '.oLBBBBBBBBBBDo.',
    '..oDDDDDDDDDDo..',
    '...oooooooooo...',
    '................',
    '................',
    '................',
    '................',
  ],
  shard: [
    '................',
    '.........oo.....',
    '........oLLo....',
    '.......oLLBo....',
    '......oLLBBo....',
    '.....oLLBBDo....',
    '....oLLBBBDo....',
    '....oLBBBBDo....',
    '...oLLBBBDo.....',
    '...oLBBBBDo.....',
    '...oDBBBDo......',
    '...oDDDDoo......',
    '....oooo........',
    '................',
    '................',
    '................',
  ],
  emerald: [
    '................',
    '................',
    '.....oooooo.....',
    '....oLLLLLLo....',
    '...oLBBBBBBDo...',
    '...oLBBLLBBDo...',
    '...oLBBLLBBDo...',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '...oLBBBBBBDo...',
    '....oDDDDDDo....',
    '.....oooooo.....',
    '................',
    '................',
    '................',
    '................',
  ],
};

export function getMineralIcon(trimMaterialId) {
  const key = `mineral:${trimMaterialId}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const tm = TRIM_MATERIALS.find((t) => t.id === trimMaterialId) || TRIM_MATERIALS[0];
  const [L, B, D] = tm.palette;
  const o = shadeHex(D, 0.52);

  let shape = MINERAL_SHAPES.ingot;
  if (trimMaterialId === 'diamond' || trimMaterialId === 'lapis') shape = MINERAL_SHAPES.gem;
  else if (trimMaterialId === 'redstone') shape = MINERAL_SHAPES.dust;
  else if (trimMaterialId === 'amethyst' || trimMaterialId === 'quartz') shape = MINERAL_SHAPES.shard;
  else if (trimMaterialId === 'emerald') shape = MINERAL_SHAPES.emerald;

  const url = renderMatrixIcon(shape, { o, L, B, D });
  iconCache.set(key, url);
  return url;
}

// Smithing Template tablet icon with unique carved miniature emblem tinted with active mineral!
export function getTrimTemplateIcon(patternId, accentColor = '#a254db') {
  const key = `trim:${patternId}:${accentColor}`;
  if (iconCache.has(key)) return iconCache.get(key);

  const { canvas, ctx } = makeCanvas(16, 16);
  const hi = shadeHex(accentColor, 1.25);
  const lo = shadeHex(accentColor, 0.62);

  // Stone tablet silhouette
  for (let y = 1; y <= 14; y++) {
    for (let x = 2; x <= 13; x++) {
      const corner = (x === 2 || x === 13) && (y === 1 || y === 14);
      if (corner) continue;
      const border = x === 2 || x === 13 || y === 1 || y === 14;
      const innerBorder = x === 3 || x === 12 || y === 2 || y === 13;
      if (border) {
        px(ctx, x, y, '#262933');
      } else if (innerBorder) {
        px(ctx, x, y, y < 8 ? '#6d7385' : '#4a4f5e');
      } else {
        const n = pixelHash(x, y, patternId.charCodeAt(0) * 13);
        px(ctx, x, y, n > 0.6 ? '#535866' : '#434754');
      }
    }
  }

  // Unique carved glyph inside the 8x10 inner area (x: 4..11, y: 3..12)
  const p = (x, y, c = accentColor) => px(ctx, x, y, c);
  const psym = (x, y, c = accentColor) => {
    p(x, y, c);
    p(15 - x, y, c);
  };

  switch (patternId) {
    case 'silence':
      psym(5, 4, hi); psym(6, 5, accentColor); psym(7, 6, hi);
      psym(5, 7, accentColor); psym(6, 8, hi); psym(7, 9, accentColor);
      psym(5, 10, hi); psym(6, 11, lo);
      break;
    case 'ward':
      psym(5, 4, hi); psym(6, 4, accentColor);
      psym(5, 5, accentColor); psym(7, 6, hi);
      psym(6, 7, hi); psym(7, 8, accentColor);
      psym(5, 10, hi); psym(6, 10, lo);
      break;
    case 'eye':
      psym(7, 5, accentColor); psym(6, 6, hi); psym(5, 7, hi);
      psym(7, 7, '#ffffff'); psym(6, 8, hi); psym(7, 9, accentColor);
      break;
    case 'spire':
      psym(7, 3, hi); psym(6, 5, hi); psym(6, 6, accentColor);
      psym(5, 8, hi); psym(6, 9, accentColor); psym(5, 11, lo);
      break;
    case 'rib':
      for (let y = 4; y <= 10; y += 2) {
        for (let x = 5; x <= 10; x++) p(x, y, y === 6 ? hi : accentColor);
      }
      for (let y = 4; y <= 11; y++) p(7, y, lo);
      break;
    case 'snout':
      for (let x = 4; x <= 11; x++) { p(x, 4, hi); p(x, 10, accentColor); }
      psym(6, 6, hi); psym(6, 7, lo);
      break;
    case 'tide':
      psym(4, 5, hi); psym(5, 6, accentColor); psym(6, 7, hi); psym(7, 8, hi);
      psym(4, 9, accentColor); psym(5, 10, hi);
      break;
    case 'coast':
      for (let x = 4; x <= 11; x++) { p(x, 5, hi); p(x, 8, accentColor); p(x, 11, lo); }
      break;
    case 'dune':
      psym(7, 4, hi); psym(6, 5, hi); psym(5, 6, accentColor);
      psym(6, 7, accentColor); psym(7, 8, hi);
      for (let x = 5; x <= 10; x++) p(x, 11, lo);
      break;
    case 'sentry':
      for (let y = 4; y <= 11; y++) psym(5, y, hi);
      for (let x = 5; x <= 10; x++) { p(x, 4, accentColor); p(x, 7, hi); p(x, 11, lo); }
      break;
    case 'vex':
      psym(4, 4, hi); psym(5, 5, hi); psym(6, 6, accentColor); psym(7, 7, hi);
      psym(5, 8, accentColor); psym(6, 9, hi); psym(7, 10, lo);
      break;
    case 'wild':
      p(5, 4, hi); p(6, 5, accentColor); p(7, 5, hi); p(8, 6, accentColor);
      p(9, 7, hi); p(10, 8, accentColor); p(6, 8, hi); p(7, 9, accentColor); p(8, 10, hi);
      break;
    case 'flow':
      for (let x = 5; x <= 9; x++) p(x, 4, hi);
      p(10, 5, accentColor); p(9, 6, hi);
      for (let x = 6; x <= 8; x++) p(x, 7, accentColor);
      p(5, 8, hi); p(6, 9, accentColor);
      for (let x = 6; x <= 10; x++) p(x, 10, hi);
      break;
    case 'bolt':
      psym(5, 4, hi); psym(6, 4, lo);
      p(8, 6, hi); p(7, 7, hi); p(8, 8, hi); p(7, 9, accentColor);
      psym(5, 11, hi);
      break;
    case 'wayfinder':
      psym(7, 4, hi); psym(6, 6, hi); psym(5, 8, accentColor);
      for (let x = 5; x <= 10; x++) p(x, 10, hi);
      break;
    case 'raiser':
      for (let x = 4; x <= 11; x++) { p(x, 4, hi); p(x, 10, hi); }
      psym(5, 6, accentColor); psym(5, 7, hi); psym(5, 8, accentColor);
      break;
    case 'shaper':
      psym(5, 5, hi); psym(6, 6, hi); psym(7, 7, accentColor);
      psym(6, 8, hi); psym(5, 9, accentColor);
      break;
    case 'host':
    default:
      for (let x = 5; x <= 10; x++) p(x, 4, hi);
      psym(6, 6, hi); psym(7, 7, accentColor); psym(6, 8, hi);
      for (let x = 5; x <= 10; x++) p(x, 10, lo);
      break;
  }

  const url = canvas.toDataURL();
  iconCache.set(key, url);
  return url;
}
