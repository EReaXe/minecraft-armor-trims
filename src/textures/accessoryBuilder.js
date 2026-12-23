import * as THREE from 'three';
import { MC_ASSETS_BASE } from './mcAssetsApi.js';

const PX = 1 / 16;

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

function px(ctx, x, y, col, w = 1, h = 1) {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

// =========================================================
// 1. EXTRUDED 3D VOXEL WEAPON FROM OFFICIAL 2026 16x16 PNG
// =========================================================
const weaponCanvasCache = new Map();

// =========================================================
// 1B. AUTHENTIC 3D MINECRAFT TRIDENT (HELD VERTICALLY BY SHAFT)
// =========================================================
function createTridentPoleMaterial() {
  const { canvas, ctx } = makeCanvas(4, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 4; x++) {
      let col = '#409e93';
      if (y % 4 === 0) col = '#2a706b';
      else if (x === 0 || x === 3) col = '#32827a';
      else if (y % 4 === 2) col = '#6ad4c5';
      px(ctx, x, y, col);
    }
  }
  return new THREE.MeshStandardMaterial({
    map: toNearestTexture(canvas),
    roughness: 0.32,
    metalness: 0.28,
  });
}

function createTridentProngMaterial() {
  const { canvas, ctx } = makeCanvas(4, 8);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      let col = '#6ed9cb';
      if (y < 2) col = '#c2fff5';
      else if (y < 4) col = '#8ef2e3';
      else if (x === 0 || x === 3) col = '#3b968c';
      px(ctx, x, y, col);
    }
  }
  return new THREE.MeshStandardMaterial({
    map: toNearestTexture(canvas),
    roughness: 0.24,
    metalness: 0.35,
  });
}

function build3DTridentGroup() {
  const group = new THREE.Group();
  const poleMat = createTridentPoleMaterial();
  const prongMat = createTridentProngMaterial();
  const bandMat = new THREE.MeshStandardMaterial({
    color: '#205754',
    roughness: 0.38,
    metalness: 0.4,
  });

  // Long prismarine shaft gripped cleanly in the fist (shorter tail behind hand, long spear forward!)
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.05 * PX, 21 * PX, 1.05 * PX), poleMat);
  shaft.position.set(0, 4.5 * PX, 0);
  shaft.castShadow = true;
  group.add(shaft);

  // Decorative collar ring just below the fork
  const collar = new THREE.Mesh(new THREE.BoxGeometry(2.1 * PX, 1.5 * PX, 1.5 * PX), bandMat);
  collar.position.set(0, 13.6 * PX, 0);
  collar.castShadow = true;
  group.add(collar);

  // Fork crossbar
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(5.0 * PX, 1.7 * PX, 1.25 * PX), poleMat);
  crossbar.position.set(0, 15.1 * PX, 0);
  crossbar.castShadow = true;
  group.add(crossbar);

  // Center prong (tallest, sharp glowing tip)
  const midProng = new THREE.Mesh(new THREE.BoxGeometry(1.1 * PX, 5.6 * PX, 1.1 * PX), prongMat);
  midProng.position.set(0, 18.6 * PX, 0);
  midProng.castShadow = true;
  group.add(midProng);

  // Left & Right outer prongs
  const sideGeo = new THREE.BoxGeometry(1.0 * PX, 4.4 * PX, 1.0 * PX);
  const leftProng = new THREE.Mesh(sideGeo, prongMat);
  leftProng.position.set(1.95 * PX, 17.9 * PX, 0);
  leftProng.castShadow = true;
  group.add(leftProng);

  const rightProng = new THREE.Mesh(sideGeo, prongMat);
  rightProng.position.set(-1.95 * PX, 17.9 * PX, 0);
  rightProng.castShadow = true;
  group.add(rightProng);

  // Authentic Minecraft 3rd-person Trident grip: angled cleanly forward-upward out of the fist
  group.rotation.set(0.96, 0, 0);
  group.position.set(0, -0.2 * PX, 0.4 * PX);
  return group;
}

export async function buildExtrudedWeaponGroup(weaponId) {
  if (weaponId === 'trident') {
    return build3DTridentGroup();
  }
  const url = `${MC_ASSETS_BASE}/item/${weaponId}.png`;
  let imgData = weaponCanvasCache.get(url);

  if (!imgData) {
    const img = await loadImage(url);
    const { canvas, ctx } = makeCanvas(16, 16);
    ctx.drawImage(img, 0, 0, 16, 16);
    imgData = ctx.getImageData(0, 0, 16, 16);
    weaponCanvasCache.set(url, imgData);
  }

  const group = new THREE.Group();
  const data = imgData.data;
  const voxelSize = 0.85 * PX; // Authentic Minecraft held-item scale (~13.6 MC pixels)
  const sharedGeo = new THREE.BoxGeometry(voxelSize, voxelSize, voxelSize);
  const matPool = new Map();

  // Tune grip pixel & tilt per weapon type so axes, maces, and swords all sit authentically in the fist!
  const isAxe = weaponId.includes('axe');
  const isMace = weaponId === 'mace';
  const gripX = isAxe ? 4 : 3;
  const gripY = isAxe ? 12 : 13;

  const bladeHolder = new THREE.Group();
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4;
      if (data[i + 3] < 40) continue;
      const hex =
        '#' +
        data[i].toString(16).padStart(2, '0') +
        data[i + 1].toString(16).padStart(2, '0') +
        data[i + 2].toString(16).padStart(2, '0');

      let mat = matPool.get(hex);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.38,
          metalness: 0.25,
        });
        matPool.set(hex, mat);
      }

      const cube = new THREE.Mesh(sharedGeo, mat);
      // For axes, reflect pixels across the handle diagonal (x + y = 15) so the curved cutting blade faces FORWARD (+Z)!
      const pxX = isAxe ? 15 - y : x;
      const pxY = isAxe ? 15 - x : y;
      // Place in YZ plane so the weapon points forward (+Z) & upward (+Y) out of the fist!
      cube.position.set(0, (gripY - pxY) * voxelSize, (pxX - gripX) * voxelSize);
      cube.castShadow = true;
      bladeHolder.add(cube);
    }
  }

  // Authentic Minecraft handheld angles:
  // - Axe: blade faces forward (+Z), handle rises cleanly upright-forward
  // - Swords & Mace: blade/head points forward-upward out of the hand
  bladeHolder.rotation.x = isAxe ? -0.28 : isMace ? 0.12 : 0.25;
  group.add(bladeHolder);
  return group;
}

// =========================================================
// 2. 3D MINECRAFT SHIELD WITH THEMED BANNER PATTERNS
// =========================================================
function createShieldFrontCanvas(style) {
  const { canvas, ctx } = makeCanvas(12, 22);
  // Base oak wood planks
  for (let y = 0; y < 22; y++) {
    for (let x = 0; x < 12; x++) {
      const plank = x % 3 === 0 ? '#9c7d4e' : x % 3 === 1 ? '#b2905c' : '#8a6c40';
      px(ctx, x, y, plank);
    }
  }

  // Paint banner design inside border (x: 1..10, y: 1..20)
  if (style === 'royal') {
    px(ctx, 1, 1, '#223880', 10, 20);
    // Golden cross & crown crest
    px(ctx, 5, 3, '#f5cc38', 2, 16);
    px(ctx, 2, 8, '#f5cc38', 8, 2);
    px(ctx, 4, 7, '#fff280', 4, 4);
    px(ctx, 5, 8, '#223880', 2, 2);
  } else if (style === 'nether') {
    px(ctx, 1, 1, '#26141a', 10, 20);
    // Fiery Nether crimson/gold flames
    px(ctx, 1, 14, '#b8251e', 10, 7);
    px(ctx, 2, 12, '#eb5317', 8, 4);
    px(ctx, 4, 9, '#ffaa22', 4, 5);
    px(ctx, 5, 5, '#fff080', 2, 5);
    px(ctx, 2, 2, '#f5cc38', 8, 1);
  } else if (style === 'ender') {
    px(ctx, 1, 1, '#140c24', 10, 20);
    // Glowing Eye of Ender diamond
    px(ctx, 5, 6, '#a254db', 2, 10);
    px(ctx, 3, 8, '#a254db', 6, 6);
    px(ctx, 2, 10, '#dca3ff', 8, 2);
    px(ctx, 4, 9, '#3ee3dc', 4, 4);
    px(ctx, 5, 10, '#10141c', 2, 2);
  } else {
    // Classic iron-rimmed wooden shield with central iron boss
    px(ctx, 5, 9, '#c6cdd6', 2, 4);
    px(ctx, 4, 10, '#9ba3ad', 4, 2);
  }

  // Heavy iron rim & corner rivets
  const rim = style === 'royal' ? '#e5b935' : style === 'nether' ? '#4a3d46' : '#8a919b';
  const rimHi = style === 'royal' ? '#fff08a' : style === 'nether' ? '#70606b' : '#cfd6de';
  px(ctx, 0, 0, rim, 12, 1);
  px(ctx, 0, 21, rim, 12, 1);
  px(ctx, 0, 0, rim, 1, 22);
  px(ctx, 11, 0, rim, 1, 22);
  // Rivets
  px(ctx, 1, 1, rimHi);
  px(ctx, 10, 1, rimHi);
  px(ctx, 1, 20, rimHi);
  px(ctx, 10, 20, rimHi);
  px(ctx, 1, 10, rimHi);
  px(ctx, 10, 10, rimHi);

  return canvas;
}

const OFFICIAL_SHIELD_URL =
  'https://assets.mcasset.cloud/1.21.4/assets/minecraft/textures/entity/shield_base_nopattern.png';

function sliceVanillaShieldPlate(shieldImg, bannerStyle = 'classic') {
  const { canvas: sheet, ctx: sCtx } = makeCanvas(64, 64);
  sCtx.drawImage(shieldImg, 0, 0, 64, 64);

  // Official Minecraft ShieldModel UV: plate (12 x 22 x 1) at (0, 0)
  const faceSpecs = [
    { name: 'left', sx: 13, sy: 1, sw: 1, sh: 22 },     // +X
    { name: 'right', sx: 0, sy: 1, sw: 1, sh: 22 },     // -X
    { name: 'top', sx: 1, sy: 0, sw: 12, sh: 1 },       // +Y
    { name: 'bottom', sx: 13, sy: 0, sw: 12, sh: 1 },   // -Y
    { name: 'front', sx: 1, sy: 1, sw: 12, sh: 22 },    // +Z (official front!)
    { name: 'back', sx: 14, sy: 1, sw: 12, sh: 22 },    // -Z (official back!)
  ];

  return faceSpecs.map((f) => {
    const { canvas, ctx } = makeCanvas(f.sw, f.sh);
    ctx.drawImage(sheet, f.sx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh);

    // For themed banner shields (royal/nether/ender), paint banner inside the official iron border (1..10, 1..20)
    if (f.name === 'front' && bannerStyle !== 'classic') {
      const customFront = createShieldFrontCanvas(bannerStyle);
      ctx.drawImage(customFront, 1, 1, 10, 20, 1, 1, 10, 20);
    }

    const tex = toNearestTexture(canvas);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.62,
      metalness: 0.18,
    });
  });
}

function sliceVanillaShieldHandle(shieldImg) {
  const { canvas: sheet, ctx: sCtx } = makeCanvas(64, 64);
  sCtx.drawImage(shieldImg, 0, 0, 64, 64);
  // Official handle (2 x 6 x 6) at u=26, v=0
  const { canvas, ctx } = makeCanvas(6, 6);
  ctx.drawImage(sheet, 26, 6, 6, 6, 0, 0, 6, 6);
  const tex = toNearestTexture(canvas);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.05 });
}

export async function buildShieldGroup(style = 'classic') {
  const group = new THREE.Group();
  const scale = 0.62;
  const plateGeo = new THREE.BoxGeometry(12 * scale * PX, 22 * scale * PX, 1.2 * scale * PX);
  const handleGeo = new THREE.BoxGeometry(2 * scale * PX, 6 * scale * PX, 3.6 * scale * PX);

  let plateMats;
  let handleMat;

  try {
    const shieldImg = await loadImage(OFFICIAL_SHIELD_URL);
    plateMats = sliceVanillaShieldPlate(shieldImg, style);
    handleMat = sliceVanillaShieldHandle(shieldImg);
  } catch {
    const frontTex = toNearestTexture(createShieldFrontCanvas(style));
    const backCanvas = makeCanvas(12, 22);
    for (let y = 0; y < 22; y++) {
      for (let x = 0; x < 12; x++) {
        px(backCanvas.ctx, x, y, (x + y) % 2 === 0 ? '#7d5e35' : '#6e512c');
      }
    }
    const backTex = toNearestTexture(backCanvas.canvas);
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#6b727d', roughness: 0.45, metalness: 0.3 });
    const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.55, metalness: 0.22 });
    handleMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.8, metalness: 0.05 });
    plateMats = [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, handleMat];
  }

  const plate = new THREE.Mesh(plateGeo, plateMats);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.position.set(0, 0, -2.0 * scale * PX);
  group.add(handle);

  return group;
}

// =========================================================
// 3. 3D ELYTRA & ICONIC MINECRAFT CAPES
// =========================================================
function createCapeCanvas(capeId) {
  const { canvas, ctx } = makeCanvas(10, 16);

  if (capeId === 'creeper') {
    px(ctx, 0, 0, '#9e1c20', 10, 16);
    px(ctx, 1, 1, '#c4272c', 8, 14);
    // Iconic Creeper face in black
    px(ctx, 2, 4, '#141418', 2, 2);
    px(ctx, 6, 4, '#141418', 2, 2);
    px(ctx, 4, 6, '#141418', 2, 3);
    px(ctx, 3, 7, '#141418', 4, 4);
    px(ctx, 3, 11, '#141418', 1, 2);
    px(ctx, 6, 11, '#141418', 1, 2);
  } else if (capeId === 'pan') {
    // Pancape (golden pancake stack + syrup drip)
    px(ctx, 0, 0, '#362642', 10, 16);
    px(ctx, 1, 1, '#4c355c', 8, 14);
    px(ctx, 2, 4, '#f0b840', 6, 2);
    px(ctx, 2, 7, '#e0a230', 6, 2);
    px(ctx, 2, 10, '#cf8d24', 6, 2);
    px(ctx, 4, 3, '#fff099', 2, 1); // butter pat
    px(ctx, 3, 6, '#873d14', 1, 5); // syrup drip
    px(ctx, 6, 5, '#873d14', 1, 4);
  } else if (capeId === 'cherry') {
    // Cherry Blossom Cape
    px(ctx, 0, 0, '#d67fa4', 10, 16);
    px(ctx, 1, 1, '#f0a8c5', 8, 14);
    px(ctx, 2, 3, '#ffd9e8', 3, 3);
    px(ctx, 6, 5, '#ffd9e8', 2, 2);
    px(ctx, 3, 9, '#ffd9e8', 4, 3);
    px(ctx, 4, 10, '#e36b9b', 2, 1);
    px(ctx, 0, 14, '#8c4b68', 10, 2);
  } else if (capeId === 'migrator') {
    // Migrator Cape (classic crimson + gold stripe)
    px(ctx, 0, 0, '#78141a', 10, 16);
    px(ctx, 1, 1, '#a81e26', 8, 14);
    px(ctx, 0, 2, '#f2c230', 10, 2);
    px(ctx, 0, 12, '#f2c230', 10, 2);
    px(ctx, 4, 5, '#f2c230', 2, 6);
    px(ctx, 3, 6, '#fff08a', 4, 2);
  } else if (capeId === 'enderman') {
    // Enderman Void Cape
    px(ctx, 0, 0, '#140f1c', 10, 16);
    px(ctx, 1, 1, '#1f172b', 8, 14);
    // Glowing purple eyes
    px(ctx, 1, 6, '#d88aff', 3, 1);
    px(ctx, 2, 6, '#ffffff', 1, 1);
    px(ctx, 6, 6, '#d88aff', 3, 1);
    px(ctx, 7, 6, '#ffffff', 1, 1);
    // End particles
    px(ctx, 2, 11, '#a254db');
    px(ctx, 7, 13, '#d88aff');
    px(ctx, 5, 3, '#a254db');
  } else {
    // Warden / Deep Dark Sculk Cape
    px(ctx, 0, 0, '#0b1821', 10, 16);
    px(ctx, 1, 1, '#102430', 8, 14);
    px(ctx, 2, 3, '#17a8a8', 6, 1);
    px(ctx, 3, 5, '#3ee3dc', 4, 2);
    px(ctx, 2, 8, '#17a8a8', 6, 1);
    px(ctx, 4, 10, '#8cfcf2', 2, 2);
    px(ctx, 1, 13, '#17a8a8', 8, 1);
  }

  return canvas;
}

function sliceElytraWingMaterials(elytraImg, mirrorX = false) {
  // Normalize any 64x32 (or Hi-Res 128x64) cape/elytra sheet to 64x32
  const { canvas: sheet, ctx: sCtx } = makeCanvas(64, 32);
  sCtx.drawImage(elytraImg, 0, 0, 64, 32);

  // Official Minecraft elytra/cape 64x32 PNGs store the curved wing texture at (36..45, 2..21)
  const makeWingFace = (flipH) => {
    const { canvas, ctx } = makeCanvas(10, 20);
    if (flipH) {
      ctx.translate(10, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sheet, 36, 2, 10, 20, 0, 0, 10, 20);
    const tex = toNearestTexture(canvas);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.56,
      metalness: 0.12,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });
  };

  const empty = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const outerBackMat = makeWingFace(mirrorX);
  const innerFrontMat = makeWingFace(!mirrorX);
  return [empty, empty, empty, empty, innerFrontMat, outerBackMat];
}

// Official Mojang 64x32 Cape Textures (textures.minecraft.net) — each also contains its official Elytra wings!
const OFFICIAL_CAPE_URLS = {
  creeper: 'https://textures.minecraft.net/texture/953cac8b779fe41383e675ee2b86071a71658f2180f56fbce8aa315ea70e2ed6',
  creeper15: 'https://textures.minecraft.net/texture/cd9d82ab17fd92022dbd4a86cde4c382a7540e117fae7b9a2853658505a80625',
  migrator: 'https://textures.minecraft.net/texture/2340c0e03dd24a11b15a8b33c2a7e9e32abb2051b2481d0ba7defd635ca7a933',
  cherry: 'https://textures.minecraft.net/texture/afd553b39358a24edfe3b8a9a939fa5fa4faa4d9a9c3d6af8eafb377fa05c2bb',
  pan: 'https://textures.minecraft.net/texture/28de4a81688ad18b49e735a273e086c18f1e3966956123ccb574034c06f5d336',
  vanilla: 'https://textures.minecraft.net/texture/f9a76537647989f9a0b6d001e320dac591c359e9e61a31f4ce11c88f207f0ad4',
  follower: 'https://textures.minecraft.net/texture/569b7f2a1d00d26f30efe3f9ab9ac817b1e6d35f4f3cfb0324ef2d328223d350',
};

function sliceOfficialCapeMaterials(capeImg) {
  const scaleX = capeImg.width / 64;
  const scaleY = capeImg.height / 32;

  const faceSpecs = [
    { sx: 11, sy: 1, sw: 1, sh: 16 },   // +X edge
    { sx: 0, sy: 1, sw: 1, sh: 16 },    // -X edge
    { sx: 1, sy: 0, sw: 10, sh: 1 },    // +Y top
    { sx: 11, sy: 0, sw: 10, sh: 1 },   // -Y bottom
    { sx: 12, sy: 1, sw: 10, sh: 16 },  // +Z inner face
    { sx: 1, sy: 1, sw: 10, sh: 16 },   // -Z outer decorative face
  ];

  return faceSpecs.map((f) => {
    const cw = Math.max(1, Math.round(f.sw * scaleX));
    const ch = Math.max(1, Math.round(f.sh * scaleY));
    const { canvas, ctx } = makeCanvas(cw, ch);
    ctx.drawImage(
      capeImg,
      f.sx * scaleX,
      f.sy * scaleY,
      f.sw * scaleX,
      f.sh * scaleY,
      0,
      0,
      cw,
      ch
    );
    const tex = toNearestTexture(canvas);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.06,
    });
  });
}

export async function buildBackAccessoryGroup(capeId = 'none', elytraEnabled = false) {
  const group = new THREE.Group();

  if (elytraEnabled) {
    // If a cape is also selected, Minecraft automatically applies that cape's built-in Elytra wing texture!
    const capeUrl = capeId && capeId !== 'none' ? OFFICIAL_CAPE_URLS[capeId] : null;
    const defaultElytraUrl = `${MC_ASSETS_BASE}/entity/equipment/wings/elytra.png`;

    let wingImg;
    if (capeUrl) {
      try {
        wingImg = await loadImage(capeUrl);
      } catch {
        wingImg = await loadImage(defaultElytraUrl);
      }
    } else {
      wingImg = await loadImage(defaultElytraUrl);
    }

    const leftMats = sliceElytraWingMaterials(wingImg, true);
    const rightMats = sliceElytraWingMaterials(wingImg, false);

    // Authentic sleek folded Minecraft Elytra wing proportions (10 x 20 x 0.7 MC pixels)
    const wingGeo = new THREE.BoxGeometry(10 * PX, 20 * PX, 0.7 * PX);

    // Left Wing (+X)
    const leftPivot = new THREE.Group();
    leftPivot.position.set(0.25 * PX, 0.2 * PX, 0);
    leftPivot.rotation.set(0.14, -0.04, 0.1);
    const leftWing = new THREE.Mesh(wingGeo, leftMats);
    leftWing.position.set(4.9 * PX, -9.8 * PX, -0.6 * PX);
    leftWing.castShadow = true;
    leftPivot.add(leftWing);
    group.add(leftPivot);

    // Right Wing (-X)
    const rightPivot = new THREE.Group();
    rightPivot.position.set(-0.25 * PX, 0.2 * PX, 0);
    rightPivot.rotation.set(0.14, 0.04, -0.1);
    const rightWing = new THREE.Mesh(wingGeo, rightMats);
    rightWing.position.set(-4.9 * PX, -9.8 * PX, -0.6 * PX);
    rightWing.castShadow = true;
    rightPivot.add(rightWing);
    group.add(rightPivot);

    return group;
  }

  if (!capeId || capeId === 'none') return group;

  // Official Mojang Cape PNG (with procedural fallback if offline)
  const capeGeo = new THREE.BoxGeometry(10 * PX, 16 * PX, 1 * PX);
  let capeMats;
  const officialUrl = OFFICIAL_CAPE_URLS[capeId];
  if (officialUrl) {
    try {
      const capeImg = await loadImage(officialUrl);
      capeMats = sliceOfficialCapeMaterials(capeImg);
    } catch {
      const fallbackTex = toNearestTexture(createCapeCanvas(capeId));
      capeMats = new THREE.MeshStandardMaterial({ map: fallbackTex, roughness: 0.85, metalness: 0.04 });
    }
  } else {
    const fallbackTex = toNearestTexture(createCapeCanvas(capeId));
    capeMats = new THREE.MeshStandardMaterial({ map: fallbackTex, roughness: 0.85, metalness: 0.04 });
  }

  const capeMesh = new THREE.Mesh(capeGeo, capeMats);
  capeMesh.position.set(0, -8 * PX, -0.6 * PX);
  capeMesh.castShadow = true;
  capeMesh.receiveShadow = true;
  group.rotation.x = 0.14;
  group.add(capeMesh);
  return group;
}
