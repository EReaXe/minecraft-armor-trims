import * as THREE from 'three';
import { ARMOR_MATERIALS, TRIM_MATERIALS } from '../data/minecraftData.js';

// Official 2026 Minecraft Java Vanilla Assets (misode/mcmeta `assets` branch)
export const MC_ASSETS_BASE =
  'https://raw.githubusercontent.com/misode/mcmeta/assets/assets/minecraft/textures';

const imageCache = new Map();
const imagePromises = new Map();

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

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function loadImage(url) {
  if (imageCache.has(url)) return Promise.resolve(imageCache.get(url));
  if (imagePromises.has(url)) return imagePromises.get(url);

  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(url, img);
      imagePromises.delete(url);
      resolve(img);
    };
    img.onerror = () => {
      imagePromises.delete(url);
      reject(new Error(`Failed to load ${url}`));
    };
    img.src = url;
  });

  imagePromises.set(url, p);
  return p;
}

// =========================================================
// OFFICIAL 2026 VANILLA ITEM ICON URLS
// =========================================================
export function getVanillaArmorIconUrl(slot, materialId) {
  if (materialId === 'turtle') return `${MC_ASSETS_BASE}/item/turtle_helmet.png`;
  const prefix = materialId === 'gold' ? 'golden' : materialId;
  return `${MC_ASSETS_BASE}/item/${prefix}_${slot}.png`;
}

export function getVanillaMineralIconUrl(trimMaterialId) {
  const tm = TRIM_MATERIALS.find((t) => t.id === trimMaterialId);
  const item = tm ? tm.item : 'amethyst_shard';
  return `${MC_ASSETS_BASE}/item/${item}.png`;
}

export function getVanillaTrimIconUrl(patternId) {
  return `${MC_ASSETS_BASE}/item/${patternId}_armor_trim_smithing_template.png`;
}

// Dyed leather item icon tinted live on a 16x16 canvas using vanilla leather_helmet.png + leather_helmet_overlay.png
export async function getTintedLeatherIconDataUrl(slot, dyeHex) {
  const baseUrl = `${MC_ASSETS_BASE}/item/leather_${slot}.png`;
  const overlayUrl = `${MC_ASSETS_BASE}/item/leather_${slot}_overlay.png`;
  const [baseImg, overlayImg] = await Promise.all([
    loadImage(baseUrl),
    loadImage(overlayUrl).catch(() => null),
  ]);

  const { canvas, ctx } = makeCanvas(16, 16);
  ctx.drawImage(baseImg, 0, 0, 16, 16);

  if (dyeHex) {
    const { r: dr, g: dg, b: db } = hexToRgb(dyeHex);
    const imgData = ctx.getImageData(0, 0, 16, 16);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.round((d[i] * dr) / 255);
      d[i + 1] = Math.round((d[i + 1] * dg) / 255);
      d[i + 2] = Math.round((d[i + 2] * db) / 255);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (overlayImg) {
    ctx.drawImage(overlayImg, 0, 0, 16, 16);
  }
  return canvas.toDataURL();
}

const trimmedIconCache = new Map();

/**
 * Composites the official 16x16 vanilla armor item icon (including dyed leather)
 * with the EXACT pattern-specific official Mojang trim texture projected onto
 * the 16x16 armor silhouette and recolored to the chosen mineral palette.
 */
export async function getTrimmedArmorIconDataUrl(
  slot,
  materialId,
  trimMaterialId,
  dyeHex = null,
  trimPatternId = null
) {
  const cacheKey = `${slot}|${materialId}|${trimPatternId || ''}|${trimMaterialId || ''}|${dyeHex || ''}`;
  if (trimmedIconCache.has(cacheKey)) {
    return trimmedIconCache.get(cacheKey);
  }

  const { canvas, ctx } = makeCanvas(16, 16);

  if (materialId === 'leather') {
    const tintedUrl = await getTintedLeatherIconDataUrl(slot, dyeHex);
    const tintedImg = await loadImage(tintedUrl);
    ctx.drawImage(tintedImg, 0, 0, 16, 16);
  } else {
    const baseImg = await loadImage(getVanillaArmorIconUrl(slot, materialId));
    ctx.drawImage(baseImg, 0, 0, 16, 16);
  }

  if (trimMaterialId) {
    const baseData = ctx.getImageData(0, 0, 16, 16).data;
    const { canvas: tCanvas, ctx: tCtx } = makeCanvas(16, 16);
    let drewPattern = false;

    if (trimPatternId) {
      const isLeggings = slot === 'leggings';
      const trimFolder = isLeggings ? 'humanoid_leggings' : 'humanoid';
      const entityTrimUrl = `${MC_ASSETS_BASE}/trims/entity/${trimFolder}/${trimPatternId}.png`;
      const entityTrimImg = await loadImage(entityTrimUrl).catch(() => null);

      if (entityTrimImg) {
        // Project the pattern's real Mojang front-armor pixels onto the 16x16 item silhouette
        if (slot === 'helmet') {
          // Helmet front face (8,8,8,8) -> item icon helmet area (4,4,8,8)
          tCtx.drawImage(entityTrimImg, 8, 8, 8, 8, 4, 4, 8, 8);
        } else if (slot === 'chestplate') {
          // Torso front (20,20,8,12) -> center (4,2,8,12); sleeves (44,20,4,12) -> shoulders
          tCtx.drawImage(entityTrimImg, 20, 20, 8, 12, 4, 2, 8, 12);
          tCtx.drawImage(entityTrimImg, 44, 20, 4, 8, 1, 2, 3, 6);
          tCtx.drawImage(entityTrimImg, 44, 20, 4, 8, 12, 2, 3, 6);
        } else if (slot === 'leggings') {
          // Waistband (20,24,8,4) + left/right legs (4,20,4,12)
          tCtx.drawImage(entityTrimImg, 20, 24, 8, 4, 4, 2, 8, 4);
          tCtx.drawImage(entityTrimImg, 4, 20, 4, 12, 4, 3, 4, 11);
          tCtx.drawImage(entityTrimImg, 4, 20, 4, 12, 8, 3, 4, 11);
        } else if (slot === 'boots') {
          // Left & right boots front (4,24,4,8) -> item boots (3,5,4,8) & (9,5,4,8)
          tCtx.drawImage(entityTrimImg, 4, 24, 4, 8, 3, 5, 4, 8);
          tCtx.drawImage(entityTrimImg, 4, 24, 4, 8, 9, 5, 4, 8);
        }
        drewPattern = true;
      }
    }

    if (!drewPattern) {
      const trimItemUrl = `${MC_ASSETS_BASE}/trims/items/${slot}_trim.png`;
      const trimImg = await loadImage(trimItemUrl).catch(() => null);
      if (trimImg) {
        tCtx.drawImage(trimImg, 0, 0, 16, 16);
        drewPattern = true;
      }
    }

    if (drewPattern) {
      const tData = tCtx.getImageData(0, 0, 16, 16);
      const td = tData.data;
      const { hi, mid, lo } = getTrimColorStops(trimMaterialId, materialId);

      for (let i = 0; i < td.length; i += 4) {
        // Clip strictly to the base armor item's opaque pixels so trim never bleeds outside the icon!
        if (td[i + 3] < 20 || baseData[i + 3] < 40) {
          td[i + 3] = 0;
          continue;
        }
        const lum = (td[i] + td[i + 1] + td[i + 2]) / (3 * 255);
        if (lum >= 0.5) {
          const t = (lum - 0.5) * 2;
          td[i] = lerpChannel(mid.r, hi.r, t);
          td[i + 1] = lerpChannel(mid.g, hi.g, t);
          td[i + 2] = lerpChannel(mid.b, hi.b, t);
        } else {
          const t = lum * 2;
          td[i] = lerpChannel(lo.r, mid.r, t);
          td[i + 1] = lerpChannel(lo.g, mid.g, t);
          td[i + 2] = lerpChannel(lo.b, mid.b, t);
        }
      }
      tCtx.putImageData(tData, 0, 0);
      ctx.drawImage(tCanvas, 0, 0, 16, 16);
    }
  }

  const dataUrl = canvas.toDataURL();
  trimmedIconCache.set(cacheKey, dataUrl);
  return dataUrl;
}

// =========================================================
// OFFICIAL 2026 VANILLA 64x32 HUMANOID ARMOR + TRIM COMPOSITOR
// =========================================================
function getEquipmentFileKey(materialId) {
  return materialId === 'turtle' ? 'turtle_scute' : materialId;
}

function getTrimColorStops(trimMaterialId, armorMaterialId) {
  const tm = TRIM_MATERIALS.find((t) => t.id === trimMaterialId) || TRIM_MATERIALS[0];
  const same = trimMaterialId === armorMaterialId;
  const [hi, mid, lo] = same ? tm.darkerPalette : tm.palette;
  return { hi: hexToRgb(hi), mid: hexToRgb(mid), lo: hexToRgb(lo) };
}

function lerpChannel(a, b, t) {
  return Math.round(a + (b - a) * t);
}

const compositedSheetCache = new Map();
const MAX_SHEET_CACHE = 48;

/**
 * Composites the official 64x32 vanilla armor layer + optional leather dye + optional official 64x32 trim overlay.
 * Cached (LRU, max 48) so hover previews and repeated trims are instant with zero CPU pixel-loop lag.
 */
async function buildCompositedArmorSheet(materialId, isLeggings, options = {}) {
  const { trim = null, dye = null } = options;
  const cacheKey = `${materialId}|${isLeggings ? 'L' : 'H'}|${trim?.pattern || ''}|${trim?.material || ''}|${dye || ''}`;
  if (compositedSheetCache.has(cacheKey)) {
    return compositedSheetCache.get(cacheKey);
  }
  const folder = isLeggings ? 'humanoid_leggings' : 'humanoid';
  const fileKey = getEquipmentFileKey(materialId);
  const baseUrl = `${MC_ASSETS_BASE}/entity/equipment/${folder}/${fileKey}.png`;

  const baseImg = await loadImage(baseUrl);
  const { canvas, ctx } = makeCanvas(64, 32);
  ctx.drawImage(baseImg, 0, 0, 64, 32);

  // Authentic Minecraft leather dyeing + leather_overlay stitching
  if (materialId === 'leather') {
    const dyeColor = dye || ARMOR_MATERIALS.leather.base;
    const { r: dr, g: dg, b: db } = hexToRgb(dyeColor);
    const imgData = ctx.getImageData(0, 0, 64, 32);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.round((d[i] * dr) / 255);
      d[i + 1] = Math.round((d[i + 1] * dg) / 255);
      d[i + 2] = Math.round((d[i + 2] * db) / 255);
    }
    ctx.putImageData(imgData, 0, 0);

    const overlayUrl = `${MC_ASSETS_BASE}/entity/equipment/${folder}/leather_overlay.png`;
    const overlayImg = await loadImage(overlayUrl).catch(() => null);
    if (overlayImg) {
      ctx.drawImage(overlayImg, 0, 0, 64, 32);
    }
  }

  // Official 2026 Vanilla Armor Trim Overlay recolored with mineral palette!
  if (trim) {
    const trimFolder = isLeggings ? 'humanoid_leggings' : 'humanoid';
    const trimUrl = `${MC_ASSETS_BASE}/trims/entity/${trimFolder}/${trim.pattern}.png`;
    const trimImg = await loadImage(trimUrl).catch(() => null);

    if (trimImg) {
      const { canvas: tCanvas, ctx: tCtx } = makeCanvas(64, 32);
      tCtx.drawImage(trimImg, 0, 0, 64, 32);
      const tData = tCtx.getImageData(0, 0, 64, 32);
      const td = tData.data;
      const { hi, mid, lo } = getTrimColorStops(trim.material, materialId);

      for (let i = 0; i < td.length; i += 4) {
        if (td[i + 3] < 10) continue;
        // Official vanilla trim PNGs are grayscale luminance maps (~0.25..1.0)
        const lum = (td[i] * 0.299 + td[i + 1] * 0.587 + td[i + 2] * 0.114) / 255;
        const norm = Math.max(0, Math.min(1, (lum - 0.22) / 0.72));
        if (norm >= 0.5) {
          const t = (norm - 0.5) * 2;
          td[i] = lerpChannel(mid.r, hi.r, t);
          td[i + 1] = lerpChannel(mid.g, hi.g, t);
          td[i + 2] = lerpChannel(mid.b, hi.b, t);
        } else {
          const t = norm * 2;
          td[i] = lerpChannel(lo.r, mid.r, t);
          td[i + 1] = lerpChannel(lo.g, mid.g, t);
          td[i + 2] = lerpChannel(lo.b, mid.b, t);
        }
      }
      tCtx.putImageData(tData, 0, 0);
      ctx.drawImage(tCanvas, 0, 0);
    }
  }

  if (compositedSheetCache.size >= MAX_SHEET_CACHE) {
    const oldestKey = compositedSheetCache.keys().next().value;
    compositedSheetCache.delete(oldestKey);
  }
  compositedSheetCache.set(cacheKey, canvas);
  return canvas;
}

/**
 * Slices a standard Minecraft humanoid armor box (u, v, W, H, D) into 6 BoxGeometry materials.
 * BoxGeometry face order: [+X char-left, -X char-right, +Y top, -Y bottom, +Z front, -Z back]
 */
function sliceArmorBox(sheetCanvas, u, v, w, h, d, matConfig, options = {}) {
  const { mirrorX = false, overlayU = null } = options;

  const faces = [
    { sx: u + d + w, sy: v + d, sw: d, sh: h },           // +X (char left)
    { sx: u, sy: v + d, sw: d, sh: h },                   // -X (char right)
    { sx: u + d, sy: v, sw: w, sh: d },                   // +Y (top)
    { sx: u + d + w, sy: v, sw: w, sh: d },               // -Y (bottom)
    { sx: u + d, sy: v + d, sw: w, sh: h },               // +Z (front)
    { sx: u + d + w + d, sy: v + d, sw: w, sh: h },       // -Z (back)
  ];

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
    ctx.drawImage(sheetCanvas, f.sx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh);

    // Optional helmet 2nd-layer overlay (at u=32 in 64x32 sheet)
    if (overlayU !== null) {
      const dx = overlayU - u;
      ctx.drawImage(sheetCanvas, f.sx + dx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh);
    }

    // Check if face is completely empty/transparent
    const pixels = ctx.getImageData(0, 0, f.sw, f.sh).data;
    let hasOpaque = false;
    let hasTransparent = false;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > 10) hasOpaque = true;
      else hasTransparent = true;
    }

    if (!hasOpaque) {
      return new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
    }

    const tex = toNearestTexture(canvas);
    return new THREE.MeshStandardMaterial({
      map: tex,
      metalness: matConfig.metalness,
      roughness: matConfig.roughness,
      transparent: hasTransparent,
      alphaTest: hasTransparent ? 0.1 : 0,
      side: THREE.DoubleSide,
    });
  });
}

/**
 * Loads official 2026 vanilla armor materials for a given slot (`helmet`, `chestplate`, `leggings`, `boots`).
 */
export async function loadVanillaArmorSlotMaterials(slot, materialId, options = {}) {
  const baseConfig = ARMOR_MATERIALS[materialId] || ARMOR_MATERIALS.iron;
  // Enhance PBR specular sheen subtly when a metallic/crystalline trim is applied
  const hasTrim = !!options.trim;
  const matConfig = hasTrim
    ? {
        ...baseConfig,
        roughness: Math.max(0.18, baseConfig.roughness - 0.1),
        metalness: Math.min(0.85, baseConfig.metalness + 0.12),
      }
    : baseConfig;
  const isLeggings = slot === 'leggings';
  const sheet = await buildCompositedArmorSheet(materialId, isLeggings, options);

  if (slot === 'helmet') {
    return {
      helmet: sliceArmorBox(sheet, 0, 0, 8, 8, 8, matConfig, { overlayU: 32 }),
    };
  }
  if (slot === 'chestplate') {
    return {
      torso: sliceArmorBox(sheet, 16, 16, 8, 12, 4, matConfig),
      rightArm: sliceArmorBox(sheet, 40, 16, 4, 12, 4, matConfig),
      leftArm: sliceArmorBox(sheet, 40, 16, 4, 12, 4, matConfig, { mirrorX: true }),
    };
  }
  if (slot === 'leggings') {
    return {
      waist: sliceArmorBox(sheet, 16, 16, 8, 12, 4, matConfig),
      rightLeg: sliceArmorBox(sheet, 0, 16, 4, 12, 4, matConfig),
      leftLeg: sliceArmorBox(sheet, 0, 16, 4, 12, 4, matConfig, { mirrorX: true }),
    };
  }
  // boots
  return {
    rightBoot: sliceArmorBox(sheet, 0, 16, 4, 12, 4, matConfig),
    leftBoot: sliceArmorBox(sheet, 0, 16, 4, 12, 4, matConfig, { mirrorX: true }),
  };
}
