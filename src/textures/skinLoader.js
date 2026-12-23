import * as THREE from 'three';
import { MC_ASSETS_BASE } from './mcAssetsApi.js';

const vanillaDefaultSkinCache = new Map();

/**
 * Fetches the official Mojang 2026 vanilla 64x64 Steve or Alex skin texture
 * from misode/mcmeta (with automatic fallback to procedural canvas if offline).
 */
export async function fetchVanillaDefaultSkin(variant = 'steve') {
  const key = variant === 'alex' ? 'alex' : 'steve';
  if (vanillaDefaultSkinCache.has(key)) {
    return vanillaDefaultSkinCache.get(key);
  }
  const url =
    key === 'alex'
      ? `${MC_ASSETS_BASE}/entity/player/slim/alex.png`
      : `${MC_ASSETS_BASE}/entity/player/wide/steve.png`;
  try {
    const img = await loadImageCORS(url);
    vanillaDefaultSkinCache.set(key, img);
    return img;
  } catch {
    return createDefaultSkinCanvas(key);
  }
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

/**
 * Generates an authentic procedural 64x64 Steve or Alex skin canvas so
 * Player Skin mode works immediately even offline without external network calls.
 */
export function createDefaultSkinCanvas(variant = 'steve') {
  const { canvas, ctx } = makeCanvas(64, 64);
  const fill = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  const isAlex = variant === 'alex';
  const skin = isAlex ? '#f0c4a0' : '#c6906b';
  const skinDark = isAlex ? '#d8a682' : '#ab7553';
  const hair = isAlex ? '#c7662a' : '#3b2416';
  const hairLight = isAlex ? '#de7b3a' : '#4f3220';
  const shirt = isAlex ? '#63943c' : '#18a3a8';
  const shirtDark = isAlex ? '#4c732c' : '#117d82';
  const pants = isAlex ? '#524436' : '#353e8f';
  const pantsDark = isAlex ? '#3d3227' : '#262d6e';
  const shoes = '#4c4c52';
  const eyeColor = isAlex ? '#387d32' : '#4a3da8';

  // --- HEAD (8x8x8 at 0,0) ---
  // Fill entire head UV block with skin base
  fill(0, 0, 32, 16, skin);
  // Top hair (8,0,8,8)
  fill(8, 0, 8, 8, hair);
  fill(9, 1, 6, 5, hairLight);
  // Back hair (24,8,8,8)
  fill(24, 8, 8, 8, hair);
  if (isAlex) fill(24, 12, 8, 4, hairLight);
  // Left & Right side hair (0,8,8,8) & (16,8,8,8)
  fill(0, 8, 8, 3, hair);
  fill(0, 11, 3, 2, hair);
  fill(16, 8, 8, 3, hair);
  fill(21, 11, 3, 2, hair);
  // Front face (8,8,8,8)
  fill(8, 8, 8, 2, hair);
  if (isAlex) {
    fill(8, 10, 2, 1, hair);
    fill(14, 10, 2, 1, hair);
  } else {
    fill(8, 10, 1, 1, hair);
    fill(15, 10, 1, 1, hair);
  }
  // Eyes
  fill(9, 12, 1, 1, '#ffffff');
  fill(10, 12, 1, 1, eyeColor);
  fill(13, 12, 1, 1, eyeColor);
  fill(14, 12, 1, 1, '#ffffff');
  // Nose & mouth
  fill(11, 13, 2, 1, skinDark);
  if (!isAlex) {
    // Classic Steve goatee
    fill(10, 14, 4, 2, '#5e3c28');
    fill(11, 14, 2, 1, '#8c5a3c');
  } else {
    fill(11, 14, 2, 1, '#c98870');
  }

  // --- TORSO (8x12x4 at 16,16) ---
  fill(16, 16, 24, 16, shirt);
  fill(20, 20, 8, 1, shirtDark); // collar shade
  fill(22, 20, 4, 2, skin);      // V-neck
  fill(20, 30, 8, 2, shirtDark); // belt/hem
  fill(32, 30, 8, 2, shirtDark);

  // --- RIGHT ARM (40,16) & LEFT ARM (32,48) ---
  const paintArm = (u, v) => {
    fill(u, v, 16, 16, skin);
    fill(u, v, 16, 8, shirt);
    fill(u + 4, v + 8, 4, 1, shirtDark);
    fill(u + 12, v + 8, 4, 1, shirtDark);
    fill(u, v + 14, 16, 2, skinDark);
  };
  paintArm(40, 16);
  paintArm(32, 48);

  // --- RIGHT LEG (0,16) & LEFT LEG (16,48) ---
  const paintLeg = (u, v) => {
    fill(u, v, 16, 16, pants);
    fill(u, v + 13, 16, 3, shoes);
    fill(u + 4, v + 4, 4, 1, pantsDark);
    fill(u + 4, v + 12, 4, 1, pantsDark);
  };
  paintLeg(0, 16);
  paintLeg(16, 48);

  return canvas;
}

/**
 * Auto-detect whether a 64x64 Minecraft skin is Slim (Alex 3px arms) or Classic (Steve 4px arms).
 */
export function detectSlimSkin(skinSource) {
  if (skinSource.height === 32) return false; // Legacy 64x32 skins are always classic 4px
  const { canvas, ctx } = makeCanvas(64, 64);
  ctx.drawImage(skinSource, 0, 0, 64, 64);
  // Check the rightmost 2 columns of the right arm front/back area (x=54..55, y=20..31)
  const data = ctx.getImageData(54, 20, 2, 12).data;
  let opaqueCount = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 10) opaqueCount++;
  }
  return opaqueCount === 0;
}

/**
 * Slices a Minecraft skin box UV region (u, v, W, H, D) into 6 crisp BoxGeometry materials.
 * BoxGeometry face order: [+X char-left, -X char-right, +Y top, -Y bottom, +Z front, -Z back]
 */
function sliceBoxMaterials(skinCanvas, u, v, w, h, d, options = {}) {
  const { isOverlay = false, mirrorX = false } = options;

  // Standard Minecraft skin box layout
  const faces = [
    // +X (character's left side)
    { sx: u + d + w, sy: v + d, sw: d, sh: h },
    // -X (character's right side)
    { sx: u, sy: v + d, sw: d, sh: h },
    // +Y (top)
    { sx: u + d, sy: v, sw: w, sh: d },
    // -Y (bottom)
    { sx: u + d + w, sy: v, sw: w, sh: d },
    // +Z (front)
    { sx: u + d, sy: v + d, sw: w, sh: h },
    // -Z (back)
    { sx: u + d + w + d, sy: v + d, sw: w, sh: h },
  ];

  // For legacy 64x32 left arm/leg mirroring, swap +X and -X and flip horizontally
  if (mirrorX) {
    const tmp = faces[0];
    faces[0] = faces[1];
    faces[1] = tmp;
  }

  return faces.map((f) => {
    const { canvas, ctx } = makeCanvas(f.sw, f.sh);
    if (mirrorX) {
      ctx.translate(f.sw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(skinCanvas, f.sx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh);

    // Check if overlay face is completely transparent; if so, skip rendering it
    if (isOverlay) {
      const pixels = ctx.getImageData(0, 0, f.sw, f.sh).data;
      let hasPixels = false;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 10) {
          hasPixels = true;
          break;
        }
      }
      if (!hasPixels) {
        return new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
      }
    }

    const tex = toNearestTexture(canvas);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.04,
      transparent: isOverlay,
      alphaTest: isOverlay ? 0.1 : 0,
      side: isOverlay ? THREE.DoubleSide : THREE.FrontSide,
    });
  });
}

/**
 * Normalizes any loaded HTMLImageElement or HTMLCanvasElement into a 64x64 (or 64x32) pixel canvas
 * and builds all base + overlay BoxGeometry material arrays for a 3D Minecraft Player.
 */
export function buildPlayerSkinMaterials(skinSource, slim = false) {
  const isLegacy = skinSource.height === 32 && skinSource.width === 64;
  const { canvas: skinCanvas, ctx } = makeCanvas(64, isLegacy ? 32 : 64);
  ctx.drawImage(skinSource, 0, 0, 64, isLegacy ? 32 : 64);

  const armW = slim ? 3 : 4;

  const base = {
    head: sliceBoxMaterials(skinCanvas, 0, 0, 8, 8, 8),
    body: sliceBoxMaterials(skinCanvas, 16, 16, 8, 12, 4),
    rightArm: sliceBoxMaterials(skinCanvas, 40, 16, armW, 12, 4),
    leftArm: isLegacy
      ? sliceBoxMaterials(skinCanvas, 40, 16, armW, 12, 4, { mirrorX: true })
      : sliceBoxMaterials(skinCanvas, 32, 48, armW, 12, 4),
    rightLeg: sliceBoxMaterials(skinCanvas, 0, 16, 4, 12, 4),
    leftLeg: isLegacy
      ? sliceBoxMaterials(skinCanvas, 0, 16, 4, 12, 4, { mirrorX: true })
      : sliceBoxMaterials(skinCanvas, 16, 48, 4, 12, 4),
  };

  const overlay = {
    head: sliceBoxMaterials(skinCanvas, 32, 0, 8, 8, 8, { isOverlay: true }),
    body: isLegacy ? null : sliceBoxMaterials(skinCanvas, 16, 32, 8, 12, 4, { isOverlay: true }),
    rightArm: isLegacy ? null : sliceBoxMaterials(skinCanvas, 40, 32, armW, 12, 4, { isOverlay: true }),
    leftArm: isLegacy ? null : sliceBoxMaterials(skinCanvas, 48, 48, armW, 12, 4, { isOverlay: true }),
    rightLeg: isLegacy ? null : sliceBoxMaterials(skinCanvas, 0, 32, 4, 12, 4, { isOverlay: true }),
    leftLeg: isLegacy ? null : sliceBoxMaterials(skinCanvas, 0, 48, 4, 12, 4, { isOverlay: true }),
  };

  return { base, overlay, isLegacy };
}

/**
 * Fetches a Minecraft Java player skin by username.
 * 1. Primary: PlayerDB API -> official Mojang `textures.minecraft.net` PNG (never returns fake Steve!)
 * 2. Fallbacks: minotar.net -> mineskin.eu -> mc-heads.net
 */
export async function fetchSkinByUsername(username) {
  const clean = username.trim();
  if (!/^[a-zA-Z0-9_]{1,16}$/.test(clean)) throw new Error('Geçerli bir Minecraft kullanıcı adı girin.');
  let profile = null;

  // 1. Try official Mojang texture via PlayerDB (CORS-enabled JSON -> direct textures.minecraft.net PNG)
  try {
    const res = await fetch(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(clean)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const json = await res.json();
      const player = json?.data?.player;
      if (player?.username?.toLowerCase() === clean.toLowerCase()) profile = player;
      const texUrl = profile?.skin_texture;
      if (texUrl) {
        const img = await loadImageCORS(texUrl);
        if (img.width >= 64 && (img.height === 64 || img.height === 32 || img.width === img.height)) {
          return { img, profile };
        }
      }
    }
  } catch {
    // fall through to mirror endpoints
  }

  // 2. Reliable CORS skin mirrors (minotar & mineskin return real skins instead of fake fallback Steve)
  const urls = [
    `https://minotar.net/skin/${encodeURIComponent(clean)}`,
    `https://mineskin.eu/skin/${encodeURIComponent(clean)}`,
    `https://mc-heads.net/skin/${encodeURIComponent(clean)}`,
  ];

  let lastErr = null;
  for (const url of urls) {
    try {
      const img = await loadImageCORS(url);
      if (img.width >= 64 && (img.height === 64 || img.height === 32 || img.width === img.height)) {
        return { img, profile };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Skin bulunamadı. Kullanıcı adını kontrol edin veya PNG yükleyin.');
}

function loadImageCORS(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Skin indirilemedi: ${url}`));
    img.src = url;
  });
}

export function loadSkinFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Geçersiz görsel dosyası.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}
