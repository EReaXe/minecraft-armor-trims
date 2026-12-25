import {
  CONTACT_INFO,
  ARMOR_SLOTS,
  ARMOR_MATERIALS,
  TRIM_MATERIALS,
  TRIM_PATTERNS,
  LEATHER_DYES,
  POSES,
  ENVIRONMENTS,
  BACK_ACCESSORIES,
  MAINHAND_WEAPONS,
  OFFHAND_SHIELDS,
  PRESETS,
} from './data/minecraftData.js';
import {
  getArmorIcon,
  getMineralIcon,
  getTrimTemplateIcon,
} from './textures/pixelArtGenerator.js';
import {
  getVanillaArmorIconUrl,
  getVanillaMineralIconUrl,
  getVanillaTrimIconUrl,
  getTintedLeatherIconDataUrl,
  getTrimmedArmorIconDataUrl,
} from './textures/mcAssetsApi.js';
import { ArmorStandScene } from './scene/ArmorStandScene.js';
import { capeName } from './data/capeNames.js';
import { loadPlayerCapes, loadCapeHistory } from './textures/playerCapes.js';
import {
  createDefaultSkinCanvas,
  fetchVanillaDefaultSkin,
  detectSlimSkin,
  fetchSkinByUsername,
  loadSkinFromFile,
} from './textures/skinLoader.js';
import { encodeDesign, decodeDesign } from './utils/designCodec.js';
import { saveSession, readSession, readTexture } from './utils/studioSession.js';
import { generateShowcaseCardPng } from './utils/showcaseCard.js';
import { drawBiomeBackdrop } from './textures/biomeBackdrop.js';
import { TRANSLATIONS, detectInitialLang, saveLang } from './i18n/translations.js';
import { soundEngine } from './audio/soundEffects.js';

// =========================================================
// APPLICATION STATE
// =========================================================
const state = {
  equipped: {
    helmet: null,     // { material, dye?, trim?: { pattern, material } }
    chestplate: null,
    leggings: null,
    boots: null,
  },
  activeMineral: 'amethyst',
  activeTrimPattern: 'silence',
  activeDye: LEATHER_DYES[0].hex,
  trimDropMode: 'single', // 'single' | 'all'
  environment: 'village',
  pose: 'classic',
  glint: false,
  autoRotate: false,
  modelMode: 'stand', // 'stand' | 'player'
  skinSlim: false,
  skinOverlay: true,
  skinPreset: 'steve', // 'steve' | 'alex' | 'custom'
  skinDisplayName: 'Steve',
  currentBuildLabel: '',
  backAccessory: 'none',
  playerCapes: null,
  elytraEnabled: false,
  mainhandWeapon: 'none',
  offhandShield: 'none',
  trimSearchQuery: '',
  cmdVersion: '1.21.5+',
  lang: detectInitialLang(),
  focusMode: false,
};

function localized(tr, en) {
  return state.lang === 'en' ? en : tr;
}

function itemName(item) {
  return localized(item.name, item.en);
}

function t(key) {
  return TRANSLATIONS[state.lang]?.[key] ?? TRANSLATIONS.tr[key] ?? key;
}

// Undo / Redo History Stack (Ctrl+Z / Ctrl+Y)
const undoStack = [];
const redoStack = [];
const MAX_HISTORY = 35;
let isRestoringHistory = false;

function captureSnapshot() {
  return JSON.stringify({
    equipped: state.equipped,
    currentBuildLabel: state.currentBuildLabel,
    environment: state.environment,
    pose: state.pose,
    glint: state.glint,
    activeDye: state.activeDye,
    backAccessory: state.backAccessory,
    elytraEnabled: state.elytraEnabled,
    mainhandWeapon: state.mainhandWeapon,
    offhandShield: state.offhandShield,
  });
}

function pushUndoSnapshot() {
  if (isRestoringHistory) return;
  const snap = captureSnapshot();
  if (undoStack.length > 0 && undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack.length = 0;
  updateUndoButtonState();
}

function updateUndoButtonState() {
  const btn = document.getElementById('btn-undo');
  if (btn) btn.disabled = undoStack.length === 0;
}

function restoreSnapshot(snap) {
  isRestoringHistory = true;
  try {
    state.currentBuildLabel = snap.currentBuildLabel;
    ARMOR_SLOTS.forEach(({ id }) => {
      const piece = snap.equipped?.[id] || null;
      state.equipped[id] = piece;
      scene.setArmorSlot(id, piece, false);
    });
    if (snap.activeDye) {
      state.activeDye = snap.activeDye;
      const foundDye = LEATHER_DYES.find((d) => d.hex.toLowerCase() === snap.activeDye.toLowerCase());
      activeDyeNameEl.textContent = foundDye ? itemName(foundDye) : localized('Özel', 'Custom');
      renderLeatherDyes();
    }
    if (snap.environment) setEnvironment(snap.environment);
    if (snap.pose) {
      state.pose = snap.pose;
      poseSelectEl.value = snap.pose;
      scene.setPose(snap.pose);
    }
    setGlint(!!snap.glint);
    setAccessories(
      snap.backAccessory || 'none',
      snap.mainhandWeapon || 'none',
      snap.offhandShield || 'none',
      !!snap.elytraEnabled
    );
    refreshUI();
  } finally {
    isRestoringHistory = false;
    updateUndoButtonState();
  }
}

function performUndo() {
  if (undoStack.length === 0) return;
  redoStack.push(captureSnapshot());
  const prev = undoStack.pop();
  restoreSnapshot(JSON.parse(prev));
  soundEngine.playUnequip();
  showToast(localized('Geri alındı (Ctrl+Z)', 'Undone (Ctrl+Z)'), '#9b99b2');
}

function performRedo() {
  if (redoStack.length === 0) return;
  undoStack.push(captureSnapshot());
  const next = redoStack.pop();
  restoreSnapshot(JSON.parse(next));
  soundEngine.playClick();
  showToast(localized('İleri alındı (Ctrl+Y)', 'Redone (Ctrl+Y)'), '#3ee3dc');
}

// Drag controller state
const drag = {
  active: false,
  started: false,
  payload: null, // { type: 'armor'|'trim'|'mineral', ... }
  startX: 0,
  startY: 0,
  sourceEl: null,
  hoveredSlot: null,
  hoveredHudSlot: null,
};

const appShell = document.getElementById('app');
const canvasContainer = document.getElementById('canvas-container');
const scene = new ArmorStandScene(canvasContainer);

// DOM References
const armorInventoryEl = document.getElementById('armor-inventory-list');
const armorPointsEl = document.getElementById('armor-points-val');
const leatherDyeGridEl = document.getElementById('leather-dye-grid');
const activeDyeNameEl = document.getElementById('active-dye-name');
const equippedSlotsEl = document.getElementById('equipped-slots');
const mineralGridEl = document.getElementById('mineral-grid');
const activeMineralLabelEl = document.getElementById('active-mineral-label');
const trimGridEl = document.getElementById('trim-grid');
const presetsGridEl = document.getElementById('presets-grid');
const envSwitcherEl = document.getElementById('env-switcher');
const poseSelectEl = document.getElementById('pose-select');
const dropBannerEl = document.getElementById('drop-banner');
const toastAreaEl = document.getElementById('toast-area');

const dragGhostEl = document.getElementById('drag-ghost');
const dragGhostImg = document.getElementById('drag-ghost-img');
const dragGhostSub = document.getElementById('drag-ghost-sub');
const dragGhostLabel = document.getElementById('drag-ghost-label');
const mcTooltipEl = document.getElementById('mc-tooltip');

function showTrimTooltip(pat, clientX, clientY) {
  if (drag.started) {
    mcTooltipEl.classList.add('hidden');
    return;
  }
  const titleText = itemName(pat);
  mcTooltipEl.innerHTML = `
    <div class="mc-tt-title rarity-${pat.rarity || 'common'}">${titleText}</div>
    <div class="mc-tt-sub">📍 ${state.lang === 'en' ? pat.originEn : pat.origin}</div>
    <div class="mc-tt-loc"><strong>${t('ttWhere')}</strong> ${localized(pat.where, pat.whereEn)}</div>
    <div class="mc-tt-dupe">${t('ttDupe')} ${localized(pat.dupe, pat.dupeEn)}</div>
  `;
  mcTooltipEl.classList.remove('hidden');

  const pad = 14;
  const rect = mcTooltipEl.getBoundingClientRect();
  let left = clientX - rect.width - pad;
  if (left < 10) left = clientX + pad;
  let top = clientY - rect.height / 2;
  if (top < 10) top = 10;
  if (top + rect.height > window.innerHeight - 10) {
    top = window.innerHeight - rect.height - 10;
  }
  mcTooltipEl.style.left = `${left}px`;
  mcTooltipEl.style.top = `${top}px`;
}

function hideTrimTooltip() {
  mcTooltipEl.classList.add('hidden');
}

// =========================================================
// HELPERS & TOAST
// =========================================================
function getMineral(id) {
  return TRIM_MATERIALS.find((m) => m.id === id) || TRIM_MATERIALS[0];
}

function getPattern(id) {
  return TRIM_PATTERNS.find((p) => p.id === id) || TRIM_PATTERNS[0];
}

function getSlotMeta(id) {
  return ARMOR_SLOTS.find((s) => s.id === id);
}

function showToast(msg, accent = '#54d94b', title = null) {
  const el = document.createElement('div');
  el.className = 'toast mc-advancement-toast';
  el.style.setProperty('--toast-accent', accent);
  const label = title || (state.lang === 'en' ? 'TrimForge Update' : 'TrimForge Bildirimi');
  el.innerHTML = `
    <span class="toast-icon-box"><span class="toast-icon-dot" style="background:${accent}"></span></span>
    <span class="toast-text-col">
      <span class="toast-title">${label}</span>
      <span class="toast-msg"></span>
    </span>
  `;
  el.querySelector('.toast-msg').textContent = msg;
  toastAreaEl.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(14px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

// =========================================================
// CORE EQUIP / TRIM OPERATIONS
// =========================================================
function equipArmorPiece(slot, materialId, options = {}) {
  const { preserveTrim = true, silent = false, dye = null, skipUndo = false } = options;
  const mat = ARMOR_MATERIALS[materialId];
  if (!mat || !mat.slots.includes(slot)) return;
  if (!skipUndo) pushUndoSnapshot();

  const existingTrim = preserveTrim && state.equipped[slot]?.trim ? { ...state.equipped[slot].trim } : null;
  const piece = {
    material: materialId,
    dye: materialId === 'leather' ? (dye || state.activeDye) : null,
    trim: existingTrim,
  };

  state.equipped[slot] = piece;
  scene.setArmorSlot(slot, piece, true);
  scene.spawnSlotBurst(slot, piece.dye || mat.light);

  if (!silent) {
    soundEngine.playEquip(materialId);
    showToast(localized(`${mat.name} ${getSlotMeta(slot).name} kuşanıldı!`, `Equipped ${mat.en} ${getSlotMeta(slot).en}!`), piece.dye || mat.light);
  }
  refreshUI();
}

function toggleArmorPiece(slot, materialId, options = {}) {
  const cur = state.equipped[slot];
  if (cur && cur.material === materialId) {
    unequipSlot(slot);
    showToast(`${ARMOR_MATERIALS[materialId].name} ${getSlotMeta(slot).name} çıkarıldı.`, '#9b99b2');
    return;
  }
  equipArmorPiece(slot, materialId, options);
}

function equipFullSet(materialId) {
  const mat = ARMOR_MATERIALS[materialId];
  if (!mat) return;
  const allEquipped = mat.slots.every((slot) => state.equipped[slot]?.material === materialId);
  if (allEquipped) {
    pushUndoSnapshot();
    mat.slots.forEach((slot) => {
      state.equipped[slot] = null;
      scene.setArmorSlot(slot, null, false);
    });
    soundEngine.playUnequip();
    showToast(`${mat.name} seti çıkarıldı.`, '#9b99b2');
    refreshUI();
    return;
  }
  pushUndoSnapshot();
  mat.slots.forEach((slot) => {
    equipArmorPiece(slot, materialId, { preserveTrim: true, silent: true, skipUndo: true });
  });
  soundEngine.playEquip(materialId);
  showToast(localized(`${mat.name} tam zırh seti kuşanıldı!`, `Equipped the full ${mat.en} set!`), mat.light);
}

function unequipSlot(slot) {
  if (!state.equipped[slot]) return;
  pushUndoSnapshot();
  state.equipped[slot] = null;
  scene.setArmorSlot(slot, null, false);
  soundEngine.playUnequip();
  refreshUI();
}

function applyTrimToSlot(slot, patternId, mineralId, silent = false) {
  const piece = state.equipped[slot];
  if (!piece) {
    if (!silent) {
      showToast(localized(`Önce ${getSlotMeta(slot).name} yuvasına bir zırh yerleştir!`, `Equip armor in the ${getSlotMeta(slot).en} slot first.`), '#f5b942');
    }
    return false;
  }
  if (!silent) pushUndoSnapshot();

  piece.trim = { pattern: patternId, material: mineralId };
  scene.setArmorSlot(slot, piece, true);
  const mineral = getMineral(mineralId);
  scene.spawnSlotBurst(slot, mineral.uiColor);

  if (!silent) {
    soundEngine.playTrimApply();
    showToast(
      localized(`${getSlotMeta(slot).name}: ${getPattern(patternId).name} (${mineral.name}) uygulandı!`, `Applied ${getPattern(patternId).en} (${mineral.en}) to ${getSlotMeta(slot).en}.`),
      mineral.uiColor
    );
  }
  refreshUI();
  return true;
}

function applyTrimToAllEquipped(patternId, mineralId) {
  const equippedSlots = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]);
  if (equippedSlots.length === 0) {
    showToast(localized('Süsleme uygulamak için önce en az bir zırh kuşan!', 'Equip armor before applying a trim.'), '#f5b942');
    return;
  }
  pushUndoSnapshot();
  equippedSlots.forEach((slot) => applyTrimToSlot(slot, patternId, mineralId, true));
  const mineral = getMineral(mineralId);
  soundEngine.playTrimApply();
  showToast(
    localized(`Tüm sete "${getPattern(patternId).name}" (${mineral.name}) işlendi!`, `Applied ${getPattern(patternId).en} (${mineral.en}) to the whole set!`),
    mineral.uiColor
  );
}

function recolorTrimOnSlot(slot, mineralId) {
  const piece = state.equipped[slot];
  if (!piece) {
    showToast(localized(`Önce ${getSlotMeta(slot).name} yuvasına zırh koy!`, `Equip armor in the ${getSlotMeta(slot).en} slot first.`), '#f5b942');
    return;
  }
  const patternToUse = piece.trim ? piece.trim.pattern : state.activeTrimPattern;
  applyTrimToSlot(slot, patternToUse, mineralId);
}

function removeTrimFromSlot(slot) {
  const piece = state.equipped[slot];
  if (!piece || !piece.trim) return;
  pushUndoSnapshot();
  piece.trim = null;
  scene.setArmorSlot(slot, piece, true);
  soundEngine.playUnequip();
  showToast(localized(`${getSlotMeta(slot).name} süslemesi kaldırıldı.`, `Removed trim from ${getSlotMeta(slot).en}.`), '#9b99b2');
  refreshUI();
}

function applyPreset(preset) {
  pushUndoSnapshot();
  state.currentBuildLabel = itemName(preset);
  let presetDye = null;
  ARMOR_SLOTS.forEach(({ id }) => {
    const cfg = preset.armor[id];
    if (cfg) {
      if (cfg.material === 'leather' && cfg.dye && !presetDye) {
        presetDye = cfg.dye;
      }
      state.equipped[id] = {
        material: cfg.material,
        dye: cfg.dye || null,
        trim: cfg.trim ? { ...cfg.trim } : null,
      };
      scene.setArmorSlot(id, state.equipped[id], true);
      scene.spawnSlotBurst(id, cfg.trim ? getMineral(cfg.trim.material).uiColor : '#8cfcf2');
    } else {
      state.equipped[id] = null;
      scene.setArmorSlot(id, null, false);
    }
  });

  if (presetDye) {
    state.activeDye = presetDye;
    const foundDye = LEATHER_DYES.find((d) => d.hex.toLowerCase() === presetDye.toLowerCase());
    activeDyeNameEl.textContent = foundDye ? itemName(foundDye) : localized('Özel', 'Custom');
    renderLeatherDyes();
  }

  if (preset.env) setEnvironment(preset.env);
  if (preset.pose) {
    state.pose = preset.pose;
    poseSelectEl.value = preset.pose;
    scene.setPose(preset.pose);
  }
  setGlint(!!preset.glint);
  soundEngine.playTrimApply();
  showToast(localized(`"${itemName(preset)}" efsane seti yüklendi!`, `Loaded preset “${preset.en}”.`), '#f5b942');
  refreshUI();
}

function randomizeDesign() {
  pushUndoSnapshot();
  state.currentBuildLabel = '';
  const mats = ['netherite', 'diamond', 'gold', 'iron', 'copper', 'chainmail', 'leather'];
  const baseMat = mats[Math.floor(Math.random() * mats.length)];
  const pattern = TRIM_PATTERNS[Math.floor(Math.random() * TRIM_PATTERNS.length)];
  const mineral = TRIM_MATERIALS[Math.floor(Math.random() * TRIM_MATERIALS.length)];
  const secondMineral =
    Math.random() > 0.55
      ? TRIM_MATERIALS[Math.floor(Math.random() * TRIM_MATERIALS.length)]
      : mineral;
  const dye = LEATHER_DYES[Math.floor(Math.random() * LEATHER_DYES.length)].hex;

  state.activeMineral = mineral.id;
  state.activeTrimPattern = pattern.id;

  ARMOR_SLOTS.forEach(({ id }, idx) => {
    const chosenMin = idx % 2 === 0 ? mineral.id : secondMineral.id;
    state.equipped[id] = {
      material: baseMat,
      dye: baseMat === 'leather' ? dye : null,
      trim: { pattern: pattern.id, material: chosenMin },
    };
    scene.setArmorSlot(id, state.equipped[id], true);
    scene.spawnSlotBurst(id, getMineral(chosenMin).uiColor);
  });

  soundEngine.playTrimApply();
  showToast(
    localized(`Rastgele: ${ARMOR_MATERIALS[baseMat].name} + ${pattern.name} (${mineral.name})`, `Random: ${ARMOR_MATERIALS[baseMat].en} + ${pattern.en} (${mineral.en})`),
    mineral.uiColor
  );
  renderMinerals();
  renderTrims();
  refreshUI();
}

function clearAllArmor() {
  pushUndoSnapshot();
  state.currentBuildLabel = '';
  ARMOR_SLOTS.forEach(({ id }) => {
    state.equipped[id] = null;
    scene.setArmorSlot(id, null, false);
  });
  setAccessories('none', 'none', 'none', false);
  soundEngine.playUnequip();
  showToast(localized('Zırh standı temizlendi.', 'Armor stand cleared.'), '#9b99b2');
  refreshUI();
}

const LEGACY_ENV_MAP = { forge: 'deepdark', overworld: 'lush' };

// Dual-buffer 320x180 GPU-scaled Pixel-Art Biome Backdrop (32x lighter + 650ms soft crossfade!)
const biomeCanvasA = document.getElementById('biome-backdrop-a');
const biomeCanvasB = document.getElementById('biome-backdrop-b');
const biomeCtxA = biomeCanvasA ? biomeCanvasA.getContext('2d') : null;
const biomeCtxB = biomeCanvasB ? biomeCanvasB.getContext('2d') : null;
let activeBiomeSlot = 'a';
let biomeBackdropTime = 0;

function drawActiveBiomeFrame(envId = state.environment) {
  const ctx = activeBiomeSlot === 'a' ? biomeCtxA : biomeCtxB;
  if (!ctx) return;
  drawBiomeBackdrop(ctx, envId, 320, 180, biomeBackdropTime);
}

function setEnvironment(envId) {
  const resolved = ENVIRONMENTS[envId] ? envId : (LEGACY_ENV_MAP[envId] || 'village');
  const changed = state.environment !== resolved;
  state.environment = resolved;
  appShell.className = `studio-shell env-${resolved}${state.focusMode ? ' focus-mode' : ''}`;
  scene.setEnvironment(resolved);
  envSwitcherEl.querySelectorAll('.env-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.env === resolved);
  });

  if (biomeCanvasA && biomeCanvasB) {
    if (changed) {
      // Crossfade: draw new biome onto inactive buffer, then swap opacity smoothly over 650ms!
      activeBiomeSlot = activeBiomeSlot === 'a' ? 'b' : 'a';
      drawActiveBiomeFrame(resolved);
      biomeCanvasA.classList.toggle('active', activeBiomeSlot === 'a');
      biomeCanvasB.classList.toggle('active', activeBiomeSlot === 'b');
    } else {
      drawActiveBiomeFrame(resolved);
    }
  }
}

if (biomeCanvasA && biomeCtxA) {
  drawActiveBiomeFrame(state.environment);
  // Mobile Lite Mode: keep biome backdrop crisp & static (0 CPU redraws/sec on phones); PC runs smooth 20 FPS
  if (window.innerWidth > 900) {
    let lastBiomeTick = 0;
    const tickBiomeBackdrop = (now) => {
      requestAnimationFrame(tickBiomeBackdrop);
      if (document.hidden || drag.active) return;
      if (now - lastBiomeTick < 85) return; // Smooth ~12 FPS with cached static ground layers (ultra-low CPU!)
      const dtSec = lastBiomeTick ? Math.min((now - lastBiomeTick) / 1000, 0.1) : 0.05;
      lastBiomeTick = now;
      biomeBackdropTime += dtSec;
      drawActiveBiomeFrame(state.environment);
    };
    requestAnimationFrame(tickBiomeBackdrop);
  }
}

function setGlint(enabled) {
  state.glint = enabled;
  scene.setGlint(enabled);
  document.getElementById('btn-glint').classList.toggle('active', enabled);
  equippedSlotsEl.classList.toggle('glint-on', enabled);
}

// =========================================================
// RENDER UI COMPONENTS
// =========================================================
function renderArmorInventory() {
  armorInventoryEl.innerHTML = '';
  const orderedTiers = ['netherite', 'diamond', 'gold', 'iron', 'copper', 'chainmail', 'leather', 'turtle'];

  orderedTiers.forEach((matId) => {
    const mat = ARMOR_MATERIALS[matId];
    const card = document.createElement('div');
    card.className = 'armor-tier-card';

    const header = document.createElement('div');
    header.className = 'tier-header';
    const dotColor = matId === 'leather' ? state.activeDye : mat.base;
    const matLabel = state.lang === 'en' ? mat.en : mat.name;
    const newBadge = mat.isNew ? `<span class="tier-new-badge">${t('newBadge')}</span>` : '';
    header.innerHTML = `
      <span class="tier-name">
        <span class="tier-dot" style="background:${dotColor}"></span>
        ${matLabel}
        ${newBadge}
      </span>
    `;

    if (mat.slots.length > 1) {
      const fullBtn = document.createElement('button');
      fullBtn.className = 'full-set-btn';
      fullBtn.textContent = t('fullSet');
      fullBtn.addEventListener('click', () => equipFullSet(matId));
      header.appendChild(fullBtn);
    }

    card.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'tier-slots';

    ARMOR_SLOTS.forEach((slotObj) => {
      if (!mat.slots.includes(slotObj.id)) return;
      const slotEl = document.createElement('div');
      slotEl.className = 'mc-slot';
      const isEquipped = state.equipped[slotObj.id]?.material === matId;
      if (isEquipped) slotEl.classList.add('equipped-indicator');

      const dye = matId === 'leather' ? state.activeDye : null;
      const fallbackUrl = getArmorIcon(slotObj.id, matId, dye);
      const initialUrl = matId === 'leather' ? fallbackUrl : getVanillaArmorIconUrl(slotObj.id, matId);

      const slotName = t('slotNames')[slotObj.id] || slotObj.name;
      const slotShort = t('slotShort')[slotObj.id] || slotObj.short;
      slotEl.title = `${matLabel} ${slotName}`;
      const img = document.createElement('img');
      img.src = initialUrl;
      img.alt = `${matLabel} ${slotName}`;
      img.onerror = () => { img.src = fallbackUrl; };

      const tag = document.createElement('span');
      tag.className = 'slot-tag';
      tag.textContent = slotShort;
      slotEl.appendChild(img);
      slotEl.appendChild(tag);

      const payload = {
        type: 'armor',
        slot: slotObj.id,
        material: matId,
        dye,
        icon: initialUrl,
        label: `${matLabel} ${slotName}`,
      };

      if (matId === 'leather') {
        getTintedLeatherIconDataUrl(slotObj.id, dye)
          .then((tintedUrl) => {
            img.src = tintedUrl;
            payload.icon = tintedUrl;
          })
          .catch(() => {});
      }

      attachDraggable(slotEl, payload);

      grid.appendChild(slotEl);
    });

    card.appendChild(grid);
    armorInventoryEl.appendChild(card);
  });
}

function renderLeatherDyes() {
  leatherDyeGridEl.innerHTML = '';
  LEATHER_DYES.forEach((d) => {
    const sw = document.createElement('button');
    sw.className = 'dye-swatch' + (state.activeDye === d.hex ? ' active' : '');
    sw.style.background = d.hex;
    sw.title = `${t('leatherDye')}: ${itemName(d)}`;
    sw.addEventListener('click', () => {
      state.activeDye = d.hex;
      activeDyeNameEl.textContent = itemName(d);
      soundEngine.playDye();
      // Also update any currently equipped leather pieces
      let updated = false;
      ARMOR_SLOTS.forEach(({ id }) => {
        if (state.equipped[id]?.material === 'leather') {
          state.equipped[id].dye = d.hex;
          scene.setArmorSlot(id, state.equipped[id], true);
          updated = true;
        }
      });
      if (updated) showToast(localized(`Deri zırhlar ${d.name} rengine boyandı!`, `Leather armor dyed ${d.en}.`), d.hex);
      renderLeatherDyes();
      renderArmorInventory();
      renderEquippedHUD();
    });
    leatherDyeGridEl.appendChild(sw);
  });
}

function renderEquippedHUD() {
  equippedSlotsEl.innerHTML = '';
  let totalPoints = 0;

  ARMOR_SLOTS.forEach((slotObj) => {
    const piece = state.equipped[slotObj.id];
    const el = document.createElement('div');
    el.className = 'hud-slot' + (piece ? ' filled' : '');
    el.dataset.hudSlot = slotObj.id;

    if (piece) {
      const mat = ARMOR_MATERIALS[piece.material];
      totalPoints += mat.armorPoints[slotObj.id] || 0;
      const fallbackUrl = getArmorIcon(slotObj.id, piece.material, piece.dye);
      const iconUrl =
        piece.material === 'leather' ? fallbackUrl : getVanillaArmorIconUrl(slotObj.id, piece.material);
      const trimInfo = piece.trim
        ? ` • ${localized('Süsleme','Trim')}: ${itemName(getPattern(piece.trim.pattern))} (${itemName(getMineral(piece.trim.material))})`
        : '';
      el.title = `${itemName(mat)} ${itemName(slotObj)}${trimInfo}`;

      const hudImg = document.createElement('img');
      hudImg.className = 'hud-item-icon';
      hudImg.src = iconUrl;
      hudImg.alt = itemName(slotObj);
      el.style.setProperty('--hud-icon-mask', `url("${iconUrl}")`);
      hudImg.onerror = () => {
        hudImg.src = fallbackUrl;
        el.style.setProperty('--hud-icon-mask', `url("${fallbackUrl}")`);
      };
      el.appendChild(hudImg);

      // Pixel-masked animated Minecraft Enchantment Glint overlay (visible only when ✦ Büyü is active)
      const glintLayer = document.createElement('span');
      glintLayer.className = 'hud-item-glint';
      el.appendChild(glintLayer);

      if (piece.material === 'leather' || piece.trim) {
        getTrimmedArmorIconDataUrl(
          slotObj.id,
          piece.material,
          piece.trim?.material || null,
          piece.dye,
          piece.trim?.pattern || null
        )
          .then((trimmedUrl) => {
            hudImg.src = trimmedUrl;
            el.style.setProperty('--hud-icon-mask', `url("${trimmedUrl}")`);
          })
          .catch(() => {});
      }

      if (piece.trim) {
        const clearTrimBtn = document.createElement('button');
        clearTrimBtn.className = 'hud-clear-trim-btn';
        clearTrimBtn.textContent = '✦';
        clearTrimBtn.title = localized('Süslemeyi kaldır', 'Remove trim');
        clearTrimBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          removeTrimFromSlot(slotObj.id);
        });
        el.appendChild(clearTrimBtn);
      }

      el.addEventListener('click', () => {
        applyTrimToSlot(slotObj.id, state.activeTrimPattern, state.activeMineral);
      });

      const removeBtn = document.createElement('button');
      removeBtn.className = 'hud-remove-btn';
      removeBtn.textContent = '×';
      removeBtn.title = localized('Zırhı çıkar', 'Unequip');
      removeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        unequipSlot(slotObj.id);
      });
      el.appendChild(removeBtn);
    } else {
      const slotName = t('slotNames')[slotObj.id] || slotObj.name;
      const slotShort = t('slotShort')[slotObj.id] || slotObj.short;
      el.title = slotName;
      el.innerHTML = `<span class="hud-empty-label">${slotShort}</span>`;
    }

    equippedSlotsEl.appendChild(el);
  });

  armorPointsEl.textContent = totalPoints;
}

// Live Hover Preview for Trim Patterns & Minerals (desktop mouse only, zero state mutation)
let hoverPreviewTimer = null;
let hoverPreviewActive = false;
let lastHoverKey = '';

function scheduleHoverTrimPreview(patternId, mineralId) {
  if (drag.active) return;
  const equippedSlots = ARMOR_SLOTS.filter((s) => !!state.equipped[s.id]);
  if (equippedSlots.length === 0) return;
  const key = `${patternId || ''}|${mineralId || ''}`;
  if (hoverPreviewActive && lastHoverKey === key) return;
  clearTimeout(hoverPreviewTimer);
  hoverPreviewTimer = setTimeout(() => {
    if (drag.active) return;
    lastHoverKey = key;
    hoverPreviewActive = true;
    equippedSlots.forEach(({ id }) => {
      const piece = state.equipped[id];
      if (!piece) return;
      const nextPat = patternId || piece.trim?.pattern || state.activeTrimPattern;
      const nextMin = mineralId || piece.trim?.material || state.activeMineral;
      if (piece.trim?.pattern === nextPat && piece.trim?.material === nextMin) return;
      scene.setArmorSlot(id, { ...piece, trim: { pattern: nextPat, material: nextMin } }, false);
    });
  }, 150);
}

function clearHoverTrimPreview() {
  clearTimeout(hoverPreviewTimer);
  lastHoverKey = '';
  if (!hoverPreviewActive) return;
  hoverPreviewActive = false;
  ARMOR_SLOTS.forEach(({ id }) => {
    scene.setArmorSlot(id, state.equipped[id], false);
  });
}

function renderMinerals() {
  mineralGridEl.innerHTML = '';
  const activeMin = getMineral(state.activeMineral);
  activeMineralLabelEl.textContent = state.lang === 'en' ? activeMin.en : activeMin.name;
  activeMineralLabelEl.style.color = activeMin.uiColor;

  TRIM_MATERIALS.forEach((m) => {
    const btn = document.createElement('div');
    btn.className = 'mineral-btn' + (state.activeMineral === m.id ? ' active' : '');
    btn.style.setProperty('--mineral-glow', m.uiColor);
    const fallbackUrl = getMineralIcon(m.id);
    const iconUrl = getVanillaMineralIconUrl(m.id);
    btn.title = `${itemName(m)} — ${t('mineralHint')}`;

    const img = document.createElement('img');
    img.src = iconUrl;
    img.alt = itemName(m);
    img.onerror = () => { img.src = fallbackUrl; };
    btn.appendChild(img);

    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') scheduleHoverTrimPreview(null, m.id);
    });
    btn.addEventListener('pointerleave', clearHoverTrimPreview);
    btn.addEventListener('pointerdown', clearHoverTrimPreview);

    attachDraggable(btn, {
      type: 'mineral',
      mineral: m.id,
      icon: iconUrl,
      label: `${itemName(m)}`,
    });

    mineralGridEl.appendChild(btn);
  });
}

function renderTrims() {
  const originQuery = state.trimSearchQuery.trim().toLowerCase();
  trimGridEl.innerHTML = '';
  const activeMin = getMineral(state.activeMineral);
  const mineralIcon = getVanillaMineralIconUrl(state.activeMineral);
  const query = state.trimSearchQuery.trim();
  const trQuery = query.toLocaleLowerCase('tr');
  const enQuery = query.toLowerCase();

  const filtered = TRIM_PATTERNS.filter((pat) => {
    if (!query || pat.originEn.toLowerCase().includes(originQuery)) return true;
    return (
      pat.name.toLocaleLowerCase('tr').includes(trQuery) ||
      pat.en.toLowerCase().includes(enQuery) ||
      pat.origin.toLocaleLowerCase('tr').includes(trQuery)
    );
  });

  if (filtered.length === 0) {
    trimGridEl.innerHTML = `<div class="trim-empty-msg">${t('trimNotFound')}</div>`;
    return;
  }

  filtered.forEach((pat) => {
    const card = document.createElement('div');
    card.className = 'trim-card' + (state.activeTrimPattern === pat.id ? ' active' : '');
    const fallbackUrl = getTrimTemplateIcon(pat.id, activeMin.uiColor);
    const iconUrl = getVanillaTrimIconUrl(pat.id);
    const patLabel = state.lang === 'en' ? pat.en : pat.name;
    const minLabel = state.lang === 'en' ? activeMin.en : activeMin.name;

    const img = document.createElement('img');
    img.src = iconUrl;
    img.alt = patLabel;
    img.onerror = () => { img.src = fallbackUrl; };
    card.appendChild(img);

    const nameEl = document.createElement('span');
    nameEl.className = 'trim-card-name';
    nameEl.textContent = patLabel;
    const origEl = document.createElement('span');
    origEl.className = 'trim-card-origin';
    origEl.textContent = state.lang === 'en' ? pat.originEn : pat.origin;
    card.appendChild(nameEl);
    card.appendChild(origEl);

    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') {
        showTrimTooltip(pat, e.clientX, e.clientY);
        scheduleHoverTrimPreview(pat.id, state.activeMineral);
      }
    });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') showTrimTooltip(pat, e.clientX, e.clientY);
    });
    card.addEventListener('pointerleave', () => {
      hideTrimTooltip();
      clearHoverTrimPreview();
    });
    card.addEventListener('pointerdown', () => {
      hideTrimTooltip();
      clearHoverTrimPreview();
    });

    attachDraggable(card, {
      type: 'trim',
      pattern: pat.id,
      mineral: state.activeMineral,
      icon: iconUrl,
      subIcon: mineralIcon,
      label: `${patLabel} (${minLabel})`,
    });

    trimGridEl.appendChild(card);
  });
}

function renderPresets() {
  presetsGridEl.innerHTML = '';
  const countEl = document.getElementById('presets-count');
  if (countEl) countEl.textContent = `${PRESETS.length} Set`;
  PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.className = 'preset-btn';
    btn.innerHTML = `
      <span class="preset-title">${itemName(preset)}</span>
      <span class="preset-sub">${localized(preset.desc, preset.descEn)}</span>
    `;
    btn.addEventListener('click', () => applyPreset(preset));
    presetsGridEl.appendChild(btn);
  });
}

function renderTopControls() {
  envSwitcherEl.innerHTML = '';
  Object.values(ENVIRONMENTS).forEach((env) => {
    const btn = document.createElement('button');
    btn.className = 'env-pill' + (state.environment === env.id ? ' active' : '');
    btn.dataset.env = env.id;
    btn.textContent = env.name.split(' ')[0];
    btn.title = t('sceneLabel') + ' · ' + env.name;
    btn.addEventListener('click', () => {
      if (state.environment === env.id) return;
      pushUndoSnapshot();
      soundEngine.playBiome(env.id);
      setEnvironment(env.id);
    });
    envSwitcherEl.appendChild(btn);
  });

  poseSelectEl.innerHTML = '';
  Object.values(POSES).forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `Poz: ${p.name}`;
    poseSelectEl.appendChild(opt);
  });
  poseSelectEl.value = state.pose;
  poseSelectEl.addEventListener('change', (e) => {
    if (state.pose === e.target.value) return;
    pushUndoSnapshot();
    state.pose = e.target.value;
    scene.setPose(state.pose);
    soundEngine.playClick();
  });

  syncEnvSwitcherPlacement();
}

// Keep #env-switcher directly visible in the topbar on PC (> 900px),
// and tucked inside the "Araçlar" dropdown menu on mobile (<= 900px).
function syncEnvSwitcherPlacement() {
  const topbarControls = document.querySelector('.topbar-controls');
  const extraTools = document.getElementById('topbar-extra-tools');
  const sceneHeading = extraTools?.querySelector('.tool-heading[data-i18n="sceneLabel"]');
  if (!topbarControls || !extraTools || !envSwitcherEl) return;

  if (window.innerWidth > 900) {
    if (envSwitcherEl.parentElement !== topbarControls) {
      topbarControls.insertBefore(envSwitcherEl, poseSelectEl);
    }
    if (sceneHeading) sceneHeading.style.display = 'none';
  } else {
    if (envSwitcherEl.parentElement !== extraTools) {
      if (sceneHeading) sceneHeading.after(envSwitcherEl);
      else extraTools.prepend(envSwitcherEl);
    }
    if (sceneHeading) sceneHeading.style.display = '';
  }
}
window.addEventListener('resize', syncEnvSwitcherPlacement);

function updateContextualControls() {
  const dyeSectionEl = document.querySelector('.dye-section');
  const hasLeather = ARMOR_SLOTS.some((s) => state.equipped[s.id]?.material === 'leather');
  if (dyeSectionEl) dyeSectionEl.classList.toggle('hidden', !hasLeather);

  const hasAnyArmor = ARMOR_SLOTS.some((s) => !!state.equipped[s.id]);
  const hasAnyAcc =
    state.backAccessory !== 'none' ||
    state.elytraEnabled ||
    state.mainhandWeapon !== 'none' ||
    state.offhandShield !== 'none';

  const applyAllBtn = document.getElementById('btn-apply-trim-all');
  if (applyAllBtn) applyAllBtn.disabled = !hasAnyArmor;

  const clearBtn = document.getElementById('btn-clear-all');
  if (clearBtn) clearBtn.classList.toggle('hidden', !hasAnyArmor && !hasAnyAcc);
}

function refreshUI() {
  renderArmorInventory();
  renderEquippedHUD();
  updateContextualControls();
}

// =========================================================
// POINTER-BASED DRAG & DROP TO 3D ARMOR STAND & HUD SLOTS
// =========================================================
function attachDraggable(el, payload) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // On touch devices, keep native 60fps momentum scrolling silky-smooth:
    // tapping equips/selects immediately, swiping scrolls without triggering 3D drag/raycast!
    if (e.pointerType === 'touch') {
      drag.active = false;
      drag.started = false;
      el.dataset.touchStartX = String(e.clientX);
      el.dataset.touchStartY = String(e.clientY);
      return;
    }
    e.preventDefault();
    drag.active = true;
    drag.started = false;
    drag.payload = payload;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.sourceEl = el;
    drag.hoveredSlot = null;
    drag.hoveredHudSlot = null;
  });

  el.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const sx = Number(el.dataset.touchStartX || 0);
    const sy = Number(el.dataset.touchStartY || 0);
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) return; // user scrolled, ignore tap
    if (payload.type === 'armor') {
      toggleArmorPiece(payload.slot, payload.material, { dye: payload.dye });
    } else if (payload.type === 'mineral') {
      state.activeMineral = payload.mineral;
      soundEngine.playMineralSelect(payload.mineral);
      renderMinerals();
      renderTrims();
      if (state.trimDropMode === 'all') {
        const trimmed = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]?.trim);
        if (trimmed.length > 0) {
          trimmed.forEach((slot) => applyTrimToSlot(slot, state.equipped[slot].trim.pattern, payload.mineral, true));
          soundEngine.playTrimApply();
          showToast(localized(`Tüm süslemeler ${getMineral(payload.mineral).name} rengine çevrildi!`, `All trims now use ${getMineral(payload.mineral).en}.`), getMineral(payload.mineral).uiColor);
        }
      }
    } else if (payload.type === 'trim') {
      state.activeTrimPattern = payload.pattern;
      soundEngine.playTrimSelect(payload.pattern);
      renderTrims();
      const eq = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]);
      if (eq.length > 0 && state.trimDropMode === 'all') {
        applyTrimToAllEquipped(payload.pattern, state.activeMineral);
      } else if (eq.length === 1) {
        applyTrimToSlot(eq[0], payload.pattern, state.activeMineral);
      } else {
        showToast(
          localized(`"${getPattern(payload.pattern).name}" seçildi — uygulamak için soldaki zırh parçasına tıkla!`, `${getPattern(payload.pattern).en} selected. Choose an equipped piece to apply it.`),
          getMineral(state.activeMineral).uiColor
        );
      }
    }
  });
}

function updateDragVisuals(clientX, clientY) {
  dragGhostEl.style.left = `${clientX}px`;
  dragGhostEl.style.top = `${clientY}px`;

  // Check if hovering over one of the 4 vertical HUD slots
  let hudSlot = null;
  document.querySelectorAll('.hud-slot').forEach((el) => {
    const r = el.getBoundingClientRect();
    const inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    el.classList.toggle('drop-hover', inside);
    if (inside) hudSlot = el.dataset.hudSlot;
  });
  drag.hoveredHudSlot = hudSlot;

  // Raycast against 3D Armor Stand
  const hit = scene.raycastArmorSlot(clientX, clientY);
  const p = drag.payload;

  if (p.type === 'armor') {
    const highlightColor = p.dye || ARMOR_MATERIALS[p.material].light;
    if (hudSlot === p.slot || hit.insideViewport) {
      scene.setHighlightSlot(p.slot, highlightColor);
      drag.hoveredSlot = p.slot;
      dropBannerEl.textContent = localized(`Standın ${getSlotMeta(p.slot).name} kısmına "${p.label}" bırak`, `Drop ${p.label} on the ${getSlotMeta(p.slot).en} slot`);
      dropBannerEl.style.borderColor = highlightColor;
      dropBannerEl.classList.remove('hidden');
    } else {
      scene.setHighlightSlot(null);
      drag.hoveredSlot = null;
      dropBannerEl.classList.add('hidden');
    }
    return;
  }

  if (p.type === 'trim' || p.type === 'mineral') {
    const minColor = getMineral(p.mineral).uiColor;
    const targetSlot = hudSlot || hit.slot;
    drag.hoveredSlot = targetSlot;

    if (targetSlot) {
      scene.setHighlightSlot(targetSlot, minColor);
      const hasArmor = !!state.equipped[targetSlot];
      if (!hasArmor) {
        dropBannerEl.textContent = localized(`⚠ ${getSlotMeta(targetSlot).name} yuvasında henüz zırh yok!`, `⚠ Empty slot: ${getSlotMeta(targetSlot).en}`);
        dropBannerEl.style.borderColor = '#f5b942';
      } else if (p.type === 'trim') {
        const scopeTxt =
          state.trimDropMode === 'all'
            ? localized('TÜM SETE', 'Full set')
            : localized(`${getSlotMeta(targetSlot).name} üzerine`, `${getSlotMeta(targetSlot).en}`);
        dropBannerEl.textContent = localized(`✦ ${scopeTxt} "${getPattern(p.pattern).name}" (${getMineral(p.mineral).name}) uygula`, `✦ ${scopeTxt}: apply ${getPattern(p.pattern).en} (${getMineral(p.mineral).en})`);
        dropBannerEl.style.borderColor = minColor;
      } else {
        dropBannerEl.textContent = localized(`◆ ${getSlotMeta(targetSlot).name} süslemesini ${getMineral(p.mineral).name} rengine boya`, `◆ Recolor ${getSlotMeta(targetSlot).en} trim with ${getMineral(p.mineral).en}`);
        dropBannerEl.style.borderColor = minColor;
      }
      dropBannerEl.classList.remove('hidden');
    } else if (hit.insideViewport) {
      scene.setHighlightSlot(null);
      dropBannerEl.textContent =
        p.type === 'trim'
          ? localized(`Zırhın istediğin parçasına (Miğfer / Göğüslük / Pantolon / Bot) bırak`, `Drop on a helmet, chestplate, leggings or boots`)
          : localized(`Rengini değiştirmek istediğin zırh parçasının üstüne bırak`, `Drop on the armor piece to recolor`);
      dropBannerEl.style.borderColor = minColor;
      dropBannerEl.classList.remove('hidden');
    } else {
      scene.setHighlightSlot(null);
      dropBannerEl.classList.add('hidden');
    }
  }
}

window.addEventListener('pointermove', (e) => {
  if (!drag.active) return;

  if (!drag.started) {
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist < 6) return;
    drag.started = true;
    scene.controls.enabled = false;

    dragGhostImg.src = drag.payload.icon;
    dragGhostLabel.textContent = drag.payload.label;
    if (drag.payload.subIcon) {
      dragGhostSub.src = drag.payload.subIcon;
      dragGhostSub.classList.remove('hidden');
    } else {
      dragGhostSub.classList.add('hidden');
    }
    dragGhostEl.classList.remove('hidden');
  }

  updateDragVisuals(e.clientX, e.clientY);
});

window.addEventListener('pointerup', (e) => {
  if (!drag.active) return;
  const wasDragging = drag.started;
  const p = drag.payload;
  const targetSlot = drag.hoveredHudSlot || drag.hoveredSlot;

  // Cleanup visuals
  drag.active = false;
  drag.started = false;
  drag.payload = null;
  scene.controls.enabled = true;
  scene.setHighlightSlot(null);
  dragGhostEl.classList.add('hidden');
  dropBannerEl.classList.add('hidden');
  document.querySelectorAll('.hud-slot.drop-hover').forEach((el) => el.classList.remove('drop-hover'));

  if (!wasDragging) {
    // User clicked without dragging: smart quick-action!
    if (p.type === 'armor') {
      toggleArmorPiece(p.slot, p.material, { dye: p.dye });
    } else if (p.type === 'mineral') {
      state.activeMineral = p.mineral;
      soundEngine.playMineralSelect(p.mineral);
      renderMinerals();
      renderTrims();
      if (state.trimDropMode === 'all') {
        const trimmed = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]?.trim);
        if (trimmed.length > 0) {
          trimmed.forEach((slot) => applyTrimToSlot(slot, state.equipped[slot].trim.pattern, p.mineral, true));
          soundEngine.playTrimApply();
          showToast(localized(`Tüm süslemeler ${getMineral(p.mineral).name} rengine çevrildi!`, `All trims now use ${getMineral(p.mineral).en}.`), getMineral(p.mineral).uiColor);
        }
      }
    } else if (p.type === 'trim') {
      state.activeTrimPattern = p.pattern;
      soundEngine.playTrimSelect(p.pattern);
      renderTrims();
      const eq = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]);
      if (eq.length > 0 && state.trimDropMode === 'all') {
        applyTrimToAllEquipped(p.pattern, state.activeMineral);
      } else if (eq.length === 1) {
        applyTrimToSlot(eq[0], p.pattern, state.activeMineral);
      } else {
        showToast(
          localized(`"${getPattern(p.pattern).name}" seçildi — zırha sürükle veya soldaki parçaya tıkla!`, `${getPattern(p.pattern).en} selected. Choose an equipped piece to apply it.`),
          getMineral(state.activeMineral).uiColor
        );
      }
    }
    return;
  }

  // Handle Drop!
  const hit = scene.raycastArmorSlot(e.clientX, e.clientY);
  if (p.type === 'armor') {
    if (hit.insideViewport || targetSlot === p.slot) {
      equipArmorPiece(p.slot, p.material, { dye: p.dye });
    }
  } else if (p.type === 'trim') {
    state.activeTrimPattern = p.pattern;
    renderTrims();
    if (state.trimDropMode === 'all' && (hit.insideViewport || targetSlot)) {
      applyTrimToAllEquipped(p.pattern, p.mineral);
    } else if (targetSlot) {
      applyTrimToSlot(targetSlot, p.pattern, p.mineral);
    } else if (hit.insideViewport) {
      // Dropped on viewport near stand: if only 1 piece equipped, apply there, else tell user
      const eq = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]);
      if (eq.length === 1) {
        applyTrimToSlot(eq[0], p.pattern, p.mineral);
      } else if (eq.length > 1) {
        applyTrimToAllEquipped(p.pattern, p.mineral);
      } else {
        showToast(localized('Önce zırh standına bir zırh yerleştir!', 'Equip an armor piece first.'), '#f5b942');
      }
    }
  } else if (p.type === 'mineral') {
    state.activeMineral = p.mineral;
    renderMinerals();
    renderTrims();
    if (targetSlot) {
      recolorTrimOnSlot(targetSlot, p.mineral);
    } else if (hit.insideViewport) {
      // Recolor all trimmed pieces on stand
      const trimmed = ARMOR_SLOTS.map((s) => s.id).filter((id) => !!state.equipped[id]?.trim);
      if (trimmed.length > 0) {
        trimmed.forEach((slot) => applyTrimToSlot(slot, state.equipped[slot].trim.pattern, p.mineral, true));
        soundEngine.playTrimApply();
        showToast(localized(`Tüm süslemeler ${getMineral(p.mineral).name} rengine çevrildi!`, `All trims now use ${getMineral(p.mineral).en}.`), getMineral(p.mineral).uiColor);
      }
    }
  }
});

// =========================================================
// MINECRAFT 1.21.5+ (2026) & 1.21-1.21.4 COMMAND + SURVIVAL COST
// =========================================================
function buildItemNbt(slot, piece, isModern) {
  if (!piece) return '{}';
  const slotToMcItem = (s, mat) => {
    if (mat === 'turtle') return 'minecraft:turtle_helmet';
    const prefix = mat === 'gold' ? 'golden' : mat;
    return `minecraft:${prefix}_${s}`;
  };
  const comps = [];
  if (piece.trim) {
    comps.push(
      `"minecraft:trim":{pattern:"minecraft:${piece.trim.pattern}",material:"minecraft:${piece.trim.material}"}`
    );
  }
  if (piece.material === 'leather' && piece.dye) {
    const dec = parseInt(piece.dye.replace('#', ''), 16);
    comps.push(
      isModern ? `"minecraft:dyed_color":${dec}` : `"minecraft:dyed_color":{rgb:${dec}}`
    );
  }
  if (state.glint) {
    comps.push(`"minecraft:enchantment_glint_override":true`);
  }
  const compStr = comps.length > 0 ? `,components:{${comps.join(',')}}` : '';
  return `{id:"${slotToMcItem(slot, piece.material)}",count:1${compStr}}`;
}

function generateMinecraftCommand() {
  const isModern = state.cmdVersion === '1.21.5+';
  const nbtParts = ['ShowArms:1b'];

  const weaponNbt =
    state.mainhandWeapon !== 'none' ? `{id:"minecraft:${state.mainhandWeapon}",count:1}` : null;
  const shieldNbt =
    state.offhandShield !== 'none' ? `{id:"minecraft:shield",count:1}` : null;
  const elytraNbt =
    state.elytraEnabled && !state.equipped.chestplate
      ? `{id:"minecraft:elytra",count:1${state.glint ? ',components:{"minecraft:enchantment_glint_override":true}' : ''}}`
      : null;

  if (isModern) {
    // Minecraft 1.21.5+ / 1.21.9 Copper Age `equipment:{...}` format
    const eqEntries = [];
    if (state.equipped.boots) eqEntries.push(`feet:${buildItemNbt('boots', state.equipped.boots, true)}`);
    if (state.equipped.leggings) eqEntries.push(`legs:${buildItemNbt('leggings', state.equipped.leggings, true)}`);
    if (state.equipped.chestplate) {
      eqEntries.push(`chest:${buildItemNbt('chestplate', state.equipped.chestplate, true)}`);
    } else if (elytraNbt) {
      eqEntries.push(`chest:${elytraNbt}`);
    }
    if (state.equipped.helmet) eqEntries.push(`head:${buildItemNbt('helmet', state.equipped.helmet, true)}`);
    if (weaponNbt) eqEntries.push(`mainhand:${weaponNbt}`);
    if (shieldNbt) eqEntries.push(`offhand:${shieldNbt}`);
    if (eqEntries.length > 0) nbtParts.push(`equipment:{${eqEntries.join(',')}}`);
  } else {
    // Classic 1.21 - 1.21.4 `ArmorItems` + `HandItems` format
    const order = ['boots', 'leggings', 'chestplate', 'helmet'];
    const items = order.map((slot) => {
      if (slot === 'chestplate' && !state.equipped.chestplate && elytraNbt) return elytraNbt;
      return buildItemNbt(slot, state.equipped[slot], false);
    });
    nbtParts.push(`ArmorItems:[${items.join(',')}]`);
    if (weaponNbt || shieldNbt) {
      nbtParts.push(`HandItems:[${weaponNbt || '{}'},${shieldNbt || '{}'}]`);
    }
  }

  if (state.pose && state.pose !== 'classic' && POSES[state.pose]) {
    const p = POSES[state.pose];
    const deg = (arr) =>
      `[${arr.map((r) => `${Math.round((r * 180) / Math.PI)}f`).join(',')}]`;
    nbtParts.push(
      `Pose:{Head:${deg(p.head)},Body:${deg(p.body)},LeftArm:${deg(p.leftArm)},RightArm:${deg(p.rightArm)},LeftLeg:${deg(p.leftLeg)},RightLeg:${deg(p.rightLeg)}}`
    );
  }

  return `/summon minecraft:armor_stand ~ ~ ~ {${nbtParts.join(',')}}`;
}

function renderSurvivalCost() {
  const costListEl = document.getElementById('survival-cost-list');
  if (!costListEl) return;

  const slotIngotCost = { helmet: 5, chestplate: 8, leggings: 7, boots: 4 };
  const baseCounts = {};
  const trimMineralCounts = {};
  const trimPatternCounts = {};
  let netheritePieces = 0;
  let totalPieces = 0;

  ARMOR_SLOTS.forEach(({ id }) => {
    const piece = state.equipped[id];
    if (!piece) return;
    totalPieces++;
    const qty = slotIngotCost[id];

    if (piece.material === 'netherite') {
      baseCounts[localized('Elmas (Taban)', 'Diamond (base)')] = (baseCounts[localized('Elmas (Taban)', 'Diamond (base)')] || 0) + qty;
      netheritePieces++;
    } else if (piece.material === 'chainmail') {
      baseCounts[localized('Zincir parça (ticaret veya ganimet)', 'Chainmail piece (trade or loot)')] = (baseCounts[localized('Zincir parça (ticaret veya ganimet)', 'Chainmail piece (trade or loot)')] || 0) + 1;
    } else if (piece.material === 'turtle') {
      baseCounts[localized('Kaplumbağa Pulu', 'Turtle Scute')] = (baseCounts[localized('Kaplumbağa Pulu', 'Turtle Scute')] || 0) + 5;
    } else {
      const labelMap = {
        leather: localized('Deri', 'Leather'),
        copper: localized('Bakır Külçesi', 'Copper Ingot'),
        iron: localized('Demir Külçesi', 'Iron Ingot'),
        gold: localized('Altın Külçesi', 'Gold Ingot'),
        diamond: localized('Elmas', 'Diamond'),
      };
      const lbl = labelMap[piece.material] || piece.material;
      baseCounts[lbl] = (baseCounts[lbl] || 0) + qty;
    }

    if (piece.trim) {
      const minName = itemName(getMineral(piece.trim.material));
      trimMineralCounts[minName] = (trimMineralCounts[minName] || 0) + 1;
      const patName = itemName(getPattern(piece.trim.pattern));
      trimPatternCounts[patName] = (trimPatternCounts[patName] || 0) + 1;
    }
  });

  if (totalPieces === 0 && state.mainhandWeapon === 'none' && state.offhandShield === 'none' && state.backAccessory === 'none' && !state.elytraEnabled) {
    costListEl.innerHTML = `<span class="cost-chip">${localized("Henüz zırh veya aksesuar kuşanılmadı.", "No armor or gear equipped.")}</span>`;
    return;
  }

  const chips = [];
  Object.entries(baseCounts).forEach(([k, v]) => {
    chips.push(`<span class="cost-chip">${v}× ${k}</span>`);
  });

  if (netheritePieces > 0) {
    chips.push(`<span class="cost-chip gold">${netheritePieces}× ${localized('Netherit Külçesi', 'Netherite Ingot')}</span>`);
    const nethDupes = Math.max(0, netheritePieces - 1) * 7;
    chips.push(
      `<span class="cost-chip gold">1× ${localized('Netherit Şablonu', 'Netherite Upgrade Template')}${nethDupes > 0 ? ` (+${nethDupes} ${localized('Elmas çoğaltma', 'diamonds for duplication')})` : ''}</span>`
    );
  }

  Object.entries(trimMineralCounts).forEach(([k, v]) => {
    chips.push(`<span class="cost-chip highlight">${v}× ${k} ${localized('(Süsleme)', '(Trim)')}</span>`);
  });

  let dupeDiamonds = 0;
  Object.entries(trimPatternCounts).forEach(([k, v]) => {
    if (v > 1) dupeDiamonds += (v - 1) * 7;
    chips.push(`<span class="cost-chip highlight">1× ${k} ${localized('Şablonu', 'Template')}${v > 1 ? ` (×${v})` : ''}</span>`);
  });

  if (dupeDiamonds > 0) {
    chips.push(`<span class="cost-chip gold">💎 +${dupeDiamonds} ${localized('Elmas (Şablon Çoğaltma)', 'Diamonds (template duplication)')}</span>`);
  }

  if (state.elytraEnabled) {
    chips.push(`<span class="cost-chip">1× ${localized('Elitra (End Gemisi)', 'Elytra (End Ship)')}</span>`);
  }
  if (state.mainhandWeapon !== 'none') {
    const w = MAINHAND_WEAPONS.find((m) => m.id === state.mainhandWeapon);
    if (w) chips.push(`<span class="cost-chip">1× ${itemName(w)}</span>`);
  }
  if (state.offhandShield !== 'none') {
    chips.push(`<span class="cost-chip">1× ${localized('Kalkan (6 Tahta + 1 Demir)', 'Shield (6 planks + 1 iron ingot)')}</span>`);
  }

  costListEl.innerHTML = chips.join('');
}

// =========================================================
// BIND BUTTONS & MODAL
// =========================================================
document.getElementById('btn-autorotate').addEventListener('click', (e) => {
  state.autoRotate = !state.autoRotate;
  scene.setAutoRotate(state.autoRotate);
  e.currentTarget.classList.toggle('active', state.autoRotate);
  soundEngine.playClick();
});

document.getElementById('btn-glint').addEventListener('click', () => {
  pushUndoSnapshot();
  setGlint(!state.glint);
  if (state.glint) soundEngine.playEnchant();
  else soundEngine.playClick();
});

// Fullscreen 3D Focus Mode (collapses left Inventory & right Smithing panels)
const btnFocusMode = document.getElementById('btn-focus-mode');
function setFocusMode(enabled) {
  state.focusMode = !!enabled;
  appShell.classList.toggle('focus-mode', state.focusMode);
  if (btnFocusMode) {
    btnFocusMode.classList.toggle('active', state.focusMode);
    btnFocusMode.innerHTML = state.focusMode ? '<span>✕</span>' : '<span>⛶</span>';
  }
}
if (btnFocusMode) {
  btnFocusMode.addEventListener('click', () => {
    setFocusMode(!state.focusMode);
    soundEngine.playClick();
  });
}

// PNG Export Popover (Transparent Thumbnail PNG vs Studio Background PNG)
const pngPopoverEl = document.getElementById('png-popover');
document.getElementById('btn-screenshot').addEventListener('click', (e) => {
  e.stopPropagation();
  pngPopoverEl.classList.toggle('hidden');
  soundEngine.playClick();
});
document.addEventListener('click', (e) => {
  if (!pngPopoverEl.contains(e.target) && e.target.id !== 'btn-screenshot') {
    pngPopoverEl.classList.add('hidden');
  }
});

async function downloadPng(mode) {
  pngPopoverEl.classList.add('hidden');
  soundEngine.playClick();
  let dataUrl;
  let suffix = 'card';
  if (mode === 'transparent') {
    dataUrl = scene.captureScreenshot({ transparent: true, envId: state.environment });
    suffix = 'transparent';
  } else {
    const isPortrait = mode === 'portrait';
    suffix = isPortrait ? 'story-9x16' : 'card-16x9';
    showToast(
      state.lang === 'en'
        ? (isPortrait ? 'Rendering Story Card (9:16)...' : 'Rendering Showcase Card (16:9)...')
        : (isPortrait ? 'Dikey Vitrin Kartı (9:16) hazırlanıyor...' : 'Yatay Vitrin Kartı (16:9) hazırlanıyor...'),
      '#b366eb'
    );
    dataUrl = await generateShowcaseCardPng(scene, state, {
      orientation: isPortrait ? 'portrait' : 'landscape',
    });
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `trimforge3d-${suffix}-${Date.now()}.png`;
  a.click();
  showToast(
    mode === 'transparent'
      ? (state.lang === 'en' ? 'Transparent PNG downloaded!' : 'Şeffaf PNG indirildi!')
      : mode === 'portrait'
        ? (state.lang === 'en' ? 'Vertical Story Card (9:16) downloaded!' : 'Dikey Vitrin Kartı (9:16) indirildi!')
        : (state.lang === 'en' ? 'Showcase Card (16:9) downloaded!' : 'Yatay Vitrin Kartı (16:9) indirildi!'),
    '#3ee3dc'
  );
}

document.getElementById('btn-png-transparent').addEventListener('click', () => downloadPng('transparent'));
document.getElementById('btn-png-studio').addEventListener('click', () => downloadPng('landscape'));
const btnPngStory = document.getElementById('btn-png-story');
if (btnPngStory) {
  btnPngStory.addEventListener('click', () => downloadPng('portrait'));
}

// One-click Smooth Camera Angle Presets (Front / Side / Back)
document.querySelectorAll('#cam-presets .cam-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene.setCameraPreset(btn.dataset.cam);
    soundEngine.playClick();
  });
});

// TR / EN Language Switcher
const btnLang = document.getElementById('btn-lang');

function applyLanguageUI() {
  const dict = TRANSLATIONS[state.lang];
  document.documentElement.lang = state.lang;
  for (const attr of ['title', 'aria-label', 'alt']) {
    document.querySelectorAll(`[data-en-${attr}]`).forEach((el) => {
      const original = 'data-tr-' + attr;
      if (!el.hasAttribute(original)) el.setAttribute(original, el.getAttribute(attr));
      el.setAttribute(attr, el.getAttribute('data-' + state.lang + '-' + attr));
    });
  }
  toastAreaEl.replaceChildren();
  mcTooltipEl.classList.add('hidden');
  if (btnLang) btnLang.textContent = state.lang.toUpperCase();
  document.getElementById('btn-mobile-more').setAttribute('aria-label', dict.toolsLabel);
  document.getElementById('btn-help').setAttribute('aria-label', dict.guideLabel);

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });

  // Update key static UI labels cleanly
  const setTxt = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.textContent = val;
  };
  const setHtml = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.innerHTML = val;
  };
  const setPh = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.placeholder = val;
  };

  setTxt('.brand-text', dict.brandTitle);
  setTxt('#tut-brand-title', dict.brandTitle);
  document.title =
    state.lang === 'en'
      ? 'TrimForge 3D | Minecraft Armor Stand & Trim Studio'
      : 'TrimForge 3D | Minecraft 3D Zırh & Süsleme Stüdyosu';
  setTxt('.panel-left .mc-badge', dict.invBadge);
  setTxt('.panel-left h2', dict.invTitle);
  setHtml('.panel-hint', dict.invHint);
  setTxt('.dye-section .section-mini-header span:first-child', dict.leatherDye);
  setTxt('.panel-right .mc-badge', dict.smithBadge);
  setTxt('.panel-right h2', dict.smithTitle);
  setTxt('#btn-apply-trim-all', dict.applyAllBtn);
  setTxt('#btn-randomize', dict.randomizeBtn);
  setTxt('#btn-clear-all', dict.clearBtn);
  setTxt('#btn-feedback', `💬 ${dict.feedbackBtn}`);
  setTxt('#btn-accessories', `⚔ ${dict.accessoriesBtn}`);
  setTxt('#btn-glint', `✦ ${dict.glintBtn}`);
  setTxt('#btn-fetch-skin', dict.skinFetch);
  setTxt('.skin-upload-btn', dict.skinUpload);
  setTxt('#btn-skin-overlay', dict.skinLayer);
  setTxt('#btn-copy-command', dict.cmdCopy);
  setTxt('#btn-copy-design-code', dict.codeCopy);
  setTxt('#btn-copy-share-link', dict.codeLink);
  setTxt('#btn-load-design-code', dict.codeLoad);
  setTxt('#command-modal h3', dict.cmdTitle);
  setTxt('.cmd-ver-label', dict.cmdVerLabel);
  setTxt('.survival-cost-box .section-mini-header span', dict.cmdSurvivalTitle);
  setTxt('#code-modal h3', dict.codeTitle);
  setTxt('#feedback-modal h3', dict.feedbackTitle);
  setTxt('#splash-label', dict.splashText);

  setPh('#skin-username-input', dict.skinPlaceholder);
  setPh('#trim-search-input', dict.trimSearchPlaceholder);
  setPh('#save-slot-name', dict.saveNamePlaceholder);
  setPh('#design-code-input', dict.codePlaceholder);

  // Mobile tab labels
  const mobBtns = document.querySelectorAll('#mobile-tab-bar .mobile-tab-btn');
  if (mobBtns.length === 3) {
    mobBtns[0].textContent = dict.mobArmor;
    mobBtns[1].textContent = dict.mobTrims;
    mobBtns[2].textContent = `${dict.mobPresets} (${PRESETS.length})`;
  }

  // Stand / Skin toggle
  const modelBtns = document.querySelectorAll('#model-mode-switcher button');
  if (modelBtns.length === 2) {
    modelBtns[0].textContent = dict.standMode;
    modelBtns[1].textContent = dict.skinMode;
  }

  // Trim drop mode toggle
  const dropBtns = document.querySelectorAll('#trim-drop-mode button');
  if (dropBtns.length === 2) {
    dropBtns[0].textContent = dict.modeSingle;
    dropBtns[1].textContent = dict.modeAll;
  }

  // Presets / Saved tabs
  const ptabBtns = document.querySelectorAll('#presets-tab-toggle button');
  if (ptabBtns.length === 2) {
    ptabBtns[0].textContent = `${dict.tabPresets} (${PRESETS.length})`;
  }

  // Re-render dynamic lists so env/pose/elytra labels sync
  envSwitcherEl.querySelectorAll('.env-pill').forEach((b) => {
    b.textContent = dict.envNames[b.dataset.env] || b.textContent;
    b.title = dict.sceneLabel + ' · ' + b.textContent;
  });
  Array.from(poseSelectEl.options).forEach((opt) => {
    opt.textContent = `${dict.posePrefix}: ${dict.poseNames[opt.value] || opt.value}`;
  });
  updateElytraLabel();
  populateAccessorySelects();
  selBackAcc.value = state.backAccessory;
  selMainhand.value = state.mainhandWeapon;
  selOffhand.value = state.offhandShield;
  syncSkinChips();
  renderPresets();
  renderLeatherDyes();
  const dye = LEATHER_DYES.find(d => d.hex.toLowerCase() === state.activeDye?.toLowerCase());
  activeDyeNameEl.textContent = dye ? itemName(dye) : localized('Özel', 'Custom');
  renderMinerals();
  renderTrims();
  renderSavedSlots();
  refreshUI();
}

if (btnLang) {
  btnLang.addEventListener('click', () => {
    const preset = PRESETS.find(p => itemName(p) === state.currentBuildLabel);
    state.lang = state.lang === 'tr' ? 'en' : 'tr';
    if (preset) state.currentBuildLabel = itemName(preset);
    saveLang(state.lang);
    applyLanguageUI();
    soundEngine.playClick();
    showToast(state.lang === 'en' ? 'Language switched to English' : 'Dil Türkçe olarak değiştirildi', '#3ee3dc');
  });
}

document.getElementById('btn-randomize').addEventListener('click', randomizeDesign);
document.getElementById('btn-clear-all').addEventListener('click', clearAllArmor);
document.getElementById('btn-apply-trim-all').addEventListener('click', () => {
  applyTrimToAllEquipped(state.activeTrimPattern, state.activeMineral);
});

// Trim Drop Mode toggle (Single piece vs Whole set)
document.querySelectorAll('#trim-drop-mode button').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.trimDropMode = btn.dataset.mode;
    document.querySelectorAll('#trim-drop-mode button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    soundEngine.playClick();
  });
});

// Command Modal & Survival Calculator
const modalEl = document.getElementById('command-modal');
const cmdOutputEl = document.getElementById('command-output');

function refreshCommandModal() {
  cmdOutputEl.textContent = generateMinecraftCommand();
  renderSurvivalCost();
}

document.getElementById('btn-command').addEventListener('click', () => {
  refreshCommandModal();
  modalEl.classList.remove('hidden');
  soundEngine.playClick();
});
document.querySelectorAll('#cmd-version-toggle button').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.cmdVersion = btn.dataset.ver;
    document.querySelectorAll('#cmd-version-toggle button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    refreshCommandModal();
    soundEngine.playClick();
  });
});

// =========================================================
// ACCESSORIES (ELYTRA, CAPES, WEAPONS, SHIELDS), UNDO & SEARCH
// =========================================================
const accessoryPanelEl = document.getElementById('accessory-panel');
const btnAccessories = document.getElementById('btn-accessories');
const selBackAcc = document.getElementById('sel-back-acc');
const btnElytraToggle = document.getElementById('btn-elytra-toggle');
const selMainhand = document.getElementById('sel-mainhand');
const selOffhand = document.getElementById('sel-offhand');

let skinRequest = 0;
let capeStatus = 'featured';

function capeChoices() {
  return state.playerCapes ? [BACK_ACCESSORIES[0], ...state.playerCapes] : BACK_ACCESSORIES;
}

function renderCapes() {
  const history = document.createElement('optgroup');
  history.label = localized('Geçmişte görülenler', 'Previously seen');
  selBackAcc.replaceChildren();
  for (const cape of capeChoices()) {
    const parent = cape.historical ? history : selBackAcc;
    parent.append(new Option(itemName(cape), cape.id));
  }
  if (history.childElementCount) selBackAcc.append(history);
  selBackAcc.value = state.backAccessory;
  const status = {
    featured: localized('Öne çıkan pelerinler', 'Featured capes'),
    loading: localized('Pelerinler aranıyor…', 'Looking up capes…'),
    empty: localized('Görünür pelerin bulunamadı.', 'No public cape found.'),
    partial: localized('Bazı pelerin bilgileri alınamadı.', 'Some cape data could not be loaded.'),
    ready: localized('Profilde görünen pelerinler', 'Public profile capes'),
  };
  document.getElementById('cape-status').textContent = status[capeStatus];
}

function updateElytraLabel() {
  const custom = state.playerCapes?.find(c => c.id === state.backAccessory);
  const useCape = custom ? custom.hasWings : state.backAccessory !== 'none';
  btnElytraToggle.textContent = state.elytraEnabled
    ? t(useCape ? 'elytraOnCape' : 'elytraOnPlain') : t('elytraOff');
}

function setCapeList(capes, status) {
  state.playerCapes = capes;
  capeStatus = status;
  renderCapes();
  const next = capes?.[0]?.id || 'none';
  setAccessories(next, state.mainhandWeapon, state.offhandShield, next === 'none' && state.elytraEnabled);
}

function beginSkinChange() {
  btnFetchSkin.disabled = false;
  btnFetchSkin.textContent = t('skinFetch');
  if (capeStatus === 'loading') {
    capeStatus = 'partial';
    renderCapes();
  }
  return ++skinRequest;
}

async function equipProfileCapes(name, profile, request) {
  setCapeList([], 'loading');
  const { capes, incomplete } = await loadPlayerCapes(name, profile);
  if (request !== skinRequest) return;
  for (const cape of capes) {
    Object.assign(cape, capeName(cape));
  }
  setCapeList(capes, incomplete ? 'partial' : capes.length ? 'ready' : 'empty');
  if (capes.length) {
    showToast(localized(`${capes[0].name} takıldı.`, `Equipped ${capes[0].en}.`), '#3ee3dc');
  }
  if (!profile?.raw_id) return;
  const past = await loadCapeHistory(profile.raw_id, capes).catch(() => ({ capes: [], incomplete: true }));
  if (request !== skinRequest) return;
  for (const cape of past.capes) Object.assign(cape, capeName(cape));
  state.playerCapes = [...capes, ...past.capes];
  capeStatus = incomplete || past.incomplete ? 'partial' : state.playerCapes.length ? 'ready' : 'empty';
  renderCapes();
}

function populateAccessorySelects() {
  renderCapes();
  selMainhand.innerHTML = MAINHAND_WEAPONS.map((w) => `<option value="${w.id}">${itemName(w)}</option>`).join('');
  selOffhand.innerHTML = OFFHAND_SHIELDS.map((s) => `<option value="${s.id}">${itemName(s)}</option>`).join('');
}

function setAccessories(capeId, weaponId, shieldId, elytraEnabled = state.elytraEnabled) {
  if (!capeChoices().some(c => c.id === capeId)) capeId = 'none';
  state.backAccessory = capeId;
  state.elytraEnabled = !!elytraEnabled;
  state.mainhandWeapon = weaponId;
  state.offhandShield = shieldId;
  selBackAcc.value = capeId;
  selMainhand.value = weaponId;
  selOffhand.value = shieldId;
  btnElytraToggle.classList.toggle('active', state.elytraEnabled);
  updateElytraLabel();
  scene.setBackAccessory(capeId, state.elytraEnabled, state.playerCapes?.find(c => c.id === capeId));
  scene.setMainhandWeapon(weaponId);
  scene.setOffhandShield(shieldId);
  const anyAcc = capeId !== 'none' || state.elytraEnabled || weaponId !== 'none' || shieldId !== 'none';
  btnAccessories.classList.toggle('active', anyAcc);
  updateContextualControls();
}

btnAccessories.addEventListener('click', () => {
  const willOpen = accessoryPanelEl.classList.contains('hidden');
  accessoryPanelEl.classList.toggle('hidden');
  if (willOpen && state.modelMode === 'player') {
    skinPanelBodyEl.classList.add('collapsed');
    document.getElementById('btn-toggle-skin-body').textContent = '▸';
  }
  soundEngine.playClick();
});
document.getElementById('btn-close-acc').addEventListener('click', () => {
  accessoryPanelEl.classList.add('hidden');
  soundEngine.playClick();
});

selBackAcc.addEventListener('change', (e) => {
  pushUndoSnapshot();
  setAccessories(e.target.value, state.mainhandWeapon, state.offhandShield, state.elytraEnabled);
  soundEngine.playEquip('leather');
});
btnElytraToggle.addEventListener('click', () => {
  pushUndoSnapshot();
  setAccessories(state.backAccessory, state.mainhandWeapon, state.offhandShield, !state.elytraEnabled);
  soundEngine.playEquip('leather');
});
selMainhand.addEventListener('change', (e) => {
  pushUndoSnapshot();
  setAccessories(state.backAccessory, e.target.value, state.offhandShield, state.elytraEnabled);
  const w = e.target.value;
  if (w.startsWith('copper')) soundEngine.playEquip('copper');
  else if (w.startsWith('diamond')) soundEngine.playEquip('diamond');
  else if (w.startsWith('golden')) soundEngine.playEquip('gold');
  else if (w.startsWith('netherite')) soundEngine.playEquip('netherite');
  else soundEngine.playEquip('iron');
});
selOffhand.addEventListener('change', (e) => {
  pushUndoSnapshot();
  setAccessories(state.backAccessory, state.mainhandWeapon, e.target.value, state.elytraEnabled);
  soundEngine.playEquip('iron');
});

// Undo / Redo button + Ctrl+Z / Ctrl+Y shortcuts
document.getElementById('btn-undo').addEventListener('click', performUndo);
window.addEventListener('keydown', (e) => {
  const dialog = document.querySelector('.modal-backdrop:not(.hidden)');
  if (dialog) {
    // The tutorial handles Escape and slide navigation separately.
    if (e.key === 'Escape' && dialog.id !== 'tutorial-modal') {
      dialog.classList.add('hidden');
    }
    return;
  }
  if (e.key === 'Escape' && topbarExtraTools.classList.contains('open')) {
    setToolsOpen(false);
    mobileMoreBtn.focus();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) performRedo();
    else performUndo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    performRedo();
  } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f') {
    setFocusMode(!state.focusMode);
    soundEngine.playClick();
  } else if (e.key === 'Escape' && state.focusMode) {
    setFocusMode(false);
    soundEngine.playClick();
  }
});

// Shared tools panel and mobile search
const mobileMoreBtn = document.getElementById('btn-mobile-more');
const topbarExtraTools = document.getElementById('topbar-extra-tools');
const compactToolbar = window.matchMedia('(max-width: 580px), (max-width: 900px) and (max-height: 540px), (min-width: 901px) and (max-width: 1100px)');
function positionSceneControls() {
  const glint = document.getElementById('btn-glint');
  const feedback = document.getElementById('btn-feedback');
  if (compactToolbar.matches) {
    topbarExtraTools.prepend(poseSelectEl, glint);
    topbarExtraTools.append(feedback);
  } else {
    document.getElementById('btn-focus-mode').before(poseSelectEl, glint);
    document.querySelector('.bottom-left-group').append(feedback);
  }
}
compactToolbar.addEventListener('change', positionSceneControls);
positionSceneControls();

function setToolsOpen(open) {
  topbarExtraTools.classList.toggle('open', open);
  mobileMoreBtn.classList.toggle('active', open);
  mobileMoreBtn.setAttribute('aria-expanded', String(open));
  if (!open) pngPopoverEl.classList.add('hidden');
}

mobileMoreBtn.addEventListener('click', () => {
  setToolsOpen(!topbarExtraTools.classList.contains('open'));
  soundEngine.playClick();
});
document.addEventListener('click', (e) => {
  if (mobileMoreBtn.contains(e.target)) return;
  if (!topbarExtraTools.contains(e.target) ||
      e.target.closest('#btn-share-code, #btn-command, #btn-help, #btn-feedback, .png-opt-btn')) {
    setToolsOpen(false);
  }
});

const mobileSearchBtn = document.getElementById('btn-mobile-search');
const trimSearchRow = document.querySelector('.trim-search-row');
const trimSearchInput = document.getElementById('trim-search-input');
if (mobileSearchBtn && trimSearchRow) {
  mobileSearchBtn.addEventListener('click', () => {
    const opened = trimSearchRow.classList.toggle('open');
    mobileSearchBtn.classList.toggle('active', opened);
    if (opened) {
      trimSearchInput.focus();
    } else if (trimSearchInput.value) {
      trimSearchInput.value = '';
      trimSearchInput.dispatchEvent(new Event('input'));
    }
    soundEngine.playClick();
  });
}

// Live Trim Search Filter
document.getElementById('trim-search-input').addEventListener('input', (e) => {
  state.trimSearchQuery = e.target.value;
  renderTrims();
});
document.getElementById('btn-close-modal').addEventListener('click', () => {
  modalEl.classList.add('hidden');
});
modalEl.addEventListener('click', (e) => {
  if (e.target === modalEl) modalEl.classList.add('hidden');
});
document.getElementById('btn-copy-command').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cmdOutputEl.textContent);
    showToast(localized('Komut panoya kopyalandı!', 'Command copied!'), '#3ee3dc');
    soundEngine.playClick();
  } catch {
    showToast(localized('Kopyalamak için metni seçip Ctrl+C yapabilirsin.', 'Select the text and press Ctrl+C to copy.'), '#f5b942');
  }
});

// =========================================================
// MODEL MODE SWITCHER (ARMOR STAND vs PLAYER SKIN)
// =========================================================
const skinPanelEl = document.getElementById('skin-panel');
const skinPanelBodyEl = document.getElementById('skin-panel-body');
const skinUsernameInput = document.getElementById('skin-username-input');
const btnFetchSkin = document.getElementById('btn-fetch-skin');
const skinFileInput = document.getElementById('skin-file-input');
const btnSkinSteve = document.getElementById('btn-skin-steve');
const btnSkinAlex = document.getElementById('btn-skin-alex');
const btnSkinSlim = document.getElementById('btn-skin-slim');
const btnSkinOverlay = document.getElementById('btn-skin-overlay');

function syncSkinChips() {
  btnSkinSteve.classList.toggle('active', state.skinPreset === 'steve');
  btnSkinAlex.classList.toggle('active', state.skinPreset === 'alex');
  btnSkinSlim.classList.toggle('active', state.skinSlim);
  btnSkinSlim.textContent = t(state.skinSlim ? 'skinArm3' : 'skinArm4');
  btnSkinOverlay.classList.toggle('active', state.skinOverlay);
}

function setModelMode(mode) {
  state.modelMode = mode;
  scene.setModelMode(mode);
  document.querySelectorAll('#model-mode-switcher button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.model === mode);
  });
  skinPanelEl.classList.toggle('hidden', mode !== 'player');
  soundEngine.playClick();
}

document.querySelectorAll('#model-mode-switcher button').forEach((btn) => {
  btn.addEventListener('click', () => setModelMode(btn.dataset.model));
});

document.getElementById('btn-toggle-skin-body').addEventListener('click', (e) => {
  const collapsed = skinPanelBodyEl.classList.toggle('collapsed');
  e.currentTarget.textContent = collapsed ? '▸' : '▾';
});

btnSkinSteve.addEventListener('click', async () => {
  const request = beginSkinChange();
  if (state.playerCapes) setCapeList(null, 'featured');
  state.skinPreset = 'steve';
  state.skinDisplayName = 'Steve';
  state.skinSlim = false;
  syncSkinChips();
  soundEngine.playClick();
  const img = await fetchVanillaDefaultSkin('steve');
  if (request !== skinRequest) return;
  if (state.skinPreset === 'steve') {
    scene.setPlayerSkin(img, { slim: false });
  }
  showToast(localized('Steve görünümü yüklendi!', 'Steve skin loaded!'), '#3ee3dc');
});

btnSkinAlex.addEventListener('click', async () => {
  const request = beginSkinChange();
  if (state.playerCapes) setCapeList(null, 'featured');
  state.skinPreset = 'alex';
  state.skinDisplayName = 'Alex';
  state.skinSlim = true;
  syncSkinChips();
  soundEngine.playClick();
  const img = await fetchVanillaDefaultSkin('alex');
  if (request !== skinRequest) return;
  if (state.skinPreset === 'alex') {
    scene.setPlayerSkin(img, { slim: true });
  }
  showToast(localized('Alex görünümü yüklendi (ince kol)!', 'Alex skin loaded (slim arms)!'), '#3ee3dc');
});

btnSkinSlim.addEventListener('click', () => {
  state.skinSlim = !state.skinSlim;
  scene.setPlayerSkin(null, { slim: state.skinSlim });
  syncSkinChips();
  soundEngine.playClick();
});

btnSkinOverlay.addEventListener('click', () => {
  state.skinOverlay = !state.skinOverlay;
  scene.setSkinOverlayVisible(state.skinOverlay);
  syncSkinChips();
  soundEngine.playClick();
});

async function handleUsernameFetch() {
  const name = skinUsernameInput.value.trim();
  if (!/^[a-zA-Z0-9_]{1,16}$/.test(name)) {
    showToast(localized('Geçerli bir Minecraft kullanıcı adı gir.', 'Enter a valid Minecraft username.'), '#f5b942');
    return;
  }
  const request = beginSkinChange();
  btnFetchSkin.disabled = true;
  btnFetchSkin.textContent = '...';
  try {
    const { img, profile } = await fetchSkinByUsername(name);
    if (request !== skinRequest) return;
    const slim = detectSlimSkin(img);
    state.skinPreset = 'custom';
    state.skinDisplayName = name;
    state.skinSlim = slim;
    scene.setPlayerSkin(img, { slim, showOverlay: state.skinOverlay });
    if (state.modelMode !== 'player') setModelMode('player');
    syncSkinChips();
    soundEngine.playTrimApply();
    showToast(localized(`“${name}” görünümü yüklendi.`, `Loaded skin “${name}”.`), '#3ee3dc');
    void equipProfileCapes(name, profile, request);
  } catch (err) {
    if (request !== skinRequest) return;
    showToast(localized('Görünüm alınamadı. PNG yüklemeyi dene.', 'Could not fetch skin. Try uploading a PNG.'), '#e84a5f');
  } finally {
    if (request === skinRequest) {
      btnFetchSkin.disabled = false;
      btnFetchSkin.textContent = t('skinFetch');
    }
  }
}

btnFetchSkin.addEventListener('click', handleUsernameFetch);
skinUsernameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleUsernameFetch();
});

skinFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const request = beginSkinChange();
  try {
    const img = await loadSkinFromFile(file);
    if (request !== skinRequest) return;
    if (state.playerCapes) setCapeList(null, 'featured');
    const slim = detectSlimSkin(img);
    state.skinPreset = 'custom';
    state.skinDisplayName = file.name.replace(/\.[^.]+$/, '');
    state.skinSlim = slim;
    scene.setPlayerSkin(img, { slim, showOverlay: state.skinOverlay });
    if (state.modelMode !== 'player') setModelMode('player');
    syncSkinChips();
    soundEngine.playTrimApply();
    showToast(localized(`“${file.name}” görünümü yüklendi.`, `Loaded skin “${file.name}”.`), '#3ee3dc');
  } catch (err) {
    showToast(localized('PNG dosyası okunamadı.', 'Could not read PNG file.'), '#e84a5f');
  } finally {
    skinFileInput.value = '';
  }
});

// =========================================================
// MOBILE TAB SWITCHER (<= 900px)
// =========================================================
document.querySelectorAll('#mobile-tab-bar .mobile-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.mobileTab;
    appShell.dataset.mobileTab = tab;
    document.querySelectorAll('#mobile-tab-bar .mobile-tab-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    soundEngine.playClick();
  });
});

// =========================================================
// FIRST-VISIT INTERACTIVE TUTORIAL MODAL
// =========================================================
const TUTORIAL_STORAGE_KEY = 'mc_armor_studio_tutorial_v1';
const tutorialModalEl = document.getElementById('tutorial-modal');
const tutorialSlides = Array.from(document.querySelectorAll('#tutorial-slides .tutorial-slide'));
const tutorialDots = Array.from(document.querySelectorAll('#tutorial-dots .tut-dot'));
const btnTutPrev = document.getElementById('btn-tut-prev');
const btnTutNext = document.getElementById('btn-tut-next');
const btnTutSkip = document.getElementById('btn-tut-skip');
let tutorialStep = 0;

function renderTutorialStep(step) {
  tutorialStep = Math.max(0, Math.min(tutorialSlides.length - 1, step));
  tutorialSlides.forEach((s, i) => s.classList.toggle('active', i === tutorialStep));
  tutorialDots.forEach((d, i) => d.classList.toggle('active', i === tutorialStep));

  const isFirst = tutorialStep === 0;
  const isLast = tutorialStep === tutorialSlides.length - 1;
  btnTutPrev.classList.toggle('hidden', isFirst);
  btnTutSkip.classList.toggle('hidden', isLast);
  btnTutNext.textContent = t(isLast ? 'tutStart' : 'tutNext');
}

function openTutorial(startStep = 0) {
  renderTutorialStep(startStep);
  tutorialModalEl.classList.remove('hidden');
}

function closeTutorial() {
  tutorialModalEl.classList.add('hidden');
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, 'seen');
  } catch {
    // ignore storage restrictions
  }
}

document.getElementById('btn-help').addEventListener('click', () => {
  soundEngine.playClick();
  openTutorial(0);
});
document.getElementById('btn-close-tutorial').addEventListener('click', () => {
  soundEngine.playClick();
  closeTutorial();
});
btnTutSkip.addEventListener('click', () => {
  soundEngine.playClick();
  closeTutorial();
});
btnTutPrev.addEventListener('click', () => {
  soundEngine.playClick();
  renderTutorialStep(tutorialStep - 1);
});
btnTutNext.addEventListener('click', () => {
  soundEngine.playClick();
  if (tutorialStep >= tutorialSlides.length - 1) {
    closeTutorial();
  } else {
    renderTutorialStep(tutorialStep + 1);
  }
});
tutorialDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    soundEngine.playClick();
    renderTutorialStep(Number(dot.dataset.goto) || 0);
  });
});
tutorialModalEl.addEventListener('click', (e) => {
  if (e.target === tutorialModalEl) closeTutorial();
});
window.addEventListener('keydown', (e) => {
  if (tutorialModalEl.classList.contains('hidden')) return;
  if (e.key === 'Escape') closeTutorial();
  else if (e.key === 'ArrowRight') renderTutorialStep(tutorialStep + 1);
  else if (e.key === 'ArrowLeft') renderTutorialStep(tutorialStep - 1);
});

// =========================================================
// SAVED SLOTS (8 LOCALSTORAGE SLOTS) & DESIGN CODE MODAL
// =========================================================
const SAVED_SLOTS_KEY = 'mc_armor_saved_slots_v1';
const MAX_SAVE_SLOTS = 8;
const savedSlotsWrapEl = document.getElementById('saved-slots-wrap');
const savedSlotsGridEl = document.getElementById('saved-slots-grid');
const saveSlotNameInput = document.getElementById('save-slot-name');
const tabSavedBtn = document.getElementById('tab-saved-btn');

function loadSavedSlots() {
  try {
    const raw = localStorage.getItem(SAVED_SLOTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const arr = Array.from({ length: MAX_SAVE_SLOTS }, (_, i) => parsed[i] || null);
    return arr;
  } catch {
    return Array(MAX_SAVE_SLOTS).fill(null);
  }
}

function persistSavedSlots(slots) {
  try {
    localStorage.setItem(SAVED_SLOTS_KEY, JSON.stringify(slots));
    return true;
  } catch {
    showToast(t('storageError'), '#e84a5f');
    return false;
  }
}

function summarizeDesign(equipped) {
  const eq = ARMOR_SLOTS.map((s) => equipped[s.id]).filter(Boolean);
  if (eq.length === 0) return localized('Boş Stant', 'Empty stand');
  const matName = itemName(ARMOR_MATERIALS[eq[0].material]);
  const trimPiece = eq.find((p) => p.trim);
  if (trimPiece) {
    return `${matName} • ${itemName(getPattern(trimPiece.trim.pattern))}`;
  }
  return `${matName} (${eq.length} ${localized("parça", eq.length === 1 ? "piece" : "pieces")})`;
}

function applyDecodedDesign(decoded, label = 'Tasarım', recordHistory = true) {
  if (recordHistory) pushUndoSnapshot();
  state.currentBuildLabel = label !== localized('Kod Tasarımı', 'Imported design') && label !== localized('Paylaşılan Tasarım', 'Shared design') ? label : '';
  let firstDye = null;
  ARMOR_SLOTS.forEach(({ id }) => {
    const piece = decoded.equipped[id] || null;
    if (piece?.material === 'leather' && piece.dye && !firstDye) {
      firstDye = piece.dye;
    }
    state.equipped[id] = piece ? { ...piece, trim: piece.trim ? { ...piece.trim } : null } : null;
    scene.setArmorSlot(id, state.equipped[id], true);
    if (piece) {
      scene.spawnSlotBurst(id, piece.trim ? getMineral(piece.trim.material).uiColor : '#8cfcf2');
    }
  });

  if (firstDye) {
    state.activeDye = firstDye;
    const foundDye = LEATHER_DYES.find((d) => d.hex.toLowerCase() === firstDye.toLowerCase());
    activeDyeNameEl.textContent = foundDye ? itemName(foundDye) : localized('Özel', 'Custom');
    renderLeatherDyes();
  }

  if (decoded.environment) setEnvironment(decoded.environment);
  if (decoded.pose) {
    state.pose = decoded.pose;
    poseSelectEl.value = decoded.pose;
    scene.setPose(decoded.pose);
  }
  setGlint(!!decoded.glint);
  soundEngine.playTrimApply();
  showToast(localized(`"${label}" yüklendi!`, `Loaded “${label}”.`), '#3ee3dc');
  refreshUI();
}

function renderSavedSlots() {
  const slots = loadSavedSlots();
  const usedCount = slots.filter(Boolean).length;
  if (tabSavedBtn) tabSavedBtn.textContent = `${t('tabSaved')} (${usedCount}/${MAX_SAVE_SLOTS})`;

  savedSlotsGridEl.innerHTML = '';
  slots.forEach((slotData, idx) => {
    const card = document.createElement('div');
    card.className = 'saved-slot-card' + (slotData ? ' filled' : '');

    if (slotData) {
      const title = document.createElement('span');
      title.className = 'preset-title';
      const displayName = slotData.autoName ? localized(`Setim #${idx + 1}`, `My set #${idx + 1}`) : slotData.name;
      title.textContent = displayName;
      const summary = document.createElement('span');
      summary.className = 'preset-sub';
      try {
        summary.textContent = summarizeDesign(decodeDesign(slotData.code).equipped);
      } catch {
        summary.textContent = localized('Kayıt okunamadı.', 'Unreadable save.');
      }
      card.append(title, summary);
      card.addEventListener('click', () => {
        try {
          const decoded = decodeDesign(slotData.code);
          applyDecodedDesign(decoded, displayName);
        } catch {
          showToast(localized('Kayıt okunamadı.', 'Could not read the saved build.'), '#e84a5f');
        }
      });

      const actions = document.createElement('div');
      actions.className = 'saved-slot-actions';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'slot-mini-btn';
      copyBtn.textContent = '📋';
      copyBtn.title = localized('Tasarım kodunu kopyala', 'Copy design code');
      copyBtn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        try {
          await navigator.clipboard.writeText(slotData.code);
          showToast(localized(`"${displayName}" kodu kopyalandı!`, `Copied code for “${displayName}”.`), '#3ee3dc');
        } catch {
          showToast(slotData.code, '#3ee3dc');
        }
        soundEngine.playClick();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'slot-mini-btn del';
      delBtn.textContent = '×';
      delBtn.title = localized('Kaydı sil', 'Delete save');
      delBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const next = loadSavedSlots();
        next[idx] = null;
        if (!persistSavedSlots(next)) return;
        soundEngine.playUnequip();
        renderSavedSlots();
      });

      actions.appendChild(copyBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
    } else {
      card.innerHTML = `
        <span class="preset-title">${t('emptySlotTitle')} #${idx + 1}</span>
        <span class="preset-sub">${t('emptySlotSub')}</span>
      `;
      card.addEventListener('click', () => {
        const hasAnyArmor = ARMOR_SLOTS.some((s) => !!state.equipped[s.id]);
        if (!hasAnyArmor) {
          showToast(localized('Kaydetmek için önce en az bir zırh kuşan!', 'Equip armor before saving.'), '#f5b942');
          return;
        }
        const customName = saveSlotNameInput.value.trim();
        const name = customName || localized(`Setim #${idx + 1}`, `My set #${idx + 1}`);
        const code = encodeDesign(state);
        const next = loadSavedSlots();
        next[idx] = { name, autoName: !customName, summary: summarizeDesign(state.equipped), code };
        if (!persistSavedSlots(next)) return;
        saveSlotNameInput.value = '';
        soundEngine.playTrimApply();
        showToast(localized(`“${name}” ${idx + 1}. yuvaya kaydedildi.`, `Saved “${name}” in slot #${idx + 1}.`), '#3ee3dc');
        renderSavedSlots();
      });
    }

    savedSlotsGridEl.appendChild(card);
  });
}

// Toggle between Hazır (16) and Benim (0/8)
document.querySelectorAll('#presets-tab-toggle button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.ptab;
    document.querySelectorAll('#presets-tab-toggle button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    presetsGridEl.classList.toggle('hidden', mode !== 'presets');
    savedSlotsWrapEl.classList.toggle('hidden', mode !== 'saved');
    soundEngine.playClick();
  });
});

// Design Code Share & Load Modal
const codeModalEl = document.getElementById('code-modal');
const designCodeOutputEl = document.getElementById('design-code-output');
const designCodeInputEl = document.getElementById('design-code-input');

function openCodeModal() {
  designCodeOutputEl.textContent = encodeDesign(state);
  designCodeInputEl.value = '';
  codeModalEl.classList.remove('hidden');
  soundEngine.playClick();
}

document.getElementById('btn-share-code').addEventListener('click', openCodeModal);
document.getElementById('btn-close-code-modal').addEventListener('click', () => {
  codeModalEl.classList.add('hidden');
});
codeModalEl.addEventListener('click', (e) => {
  if (e.target === codeModalEl) codeModalEl.classList.add('hidden');
});

document.getElementById('btn-copy-design-code').addEventListener('click', async () => {
  const code = designCodeOutputEl.textContent;
  try {
    await navigator.clipboard.writeText(code);
    showToast(localized('Tasarım kodu panoya kopyalandı!', 'Design code copied!'), '#3ee3dc');
    soundEngine.playClick();
  } catch {
    showToast(localized('Kodu seçip Ctrl+C ile kopyalayabilirsin.', 'Select the code and press Ctrl+C to copy.'), '#f5b942');
  }
});

document.getElementById('btn-copy-share-link').addEventListener('click', async () => {
  const code = designCodeOutputEl.textContent;
  const shareUrl = `${window.location.origin}${window.location.pathname}?kod=${encodeURIComponent(code)}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast(localized('Paylaşım bağlantısı kopyalandı!', 'Share link copied!'), '#b366eb');
    soundEngine.playClick();
  } catch {
    showToast(localized('Bağlantı kopyalanamadı.', 'Could not copy link.'), '#f5b942');
  }
});

function handleImportDesignCode() {
  const raw = designCodeInputEl.value.trim();
  try {
    const decoded = decodeDesign(raw);
    applyDecodedDesign(decoded, localized('Kod Tasarımı', 'Imported design'));
    codeModalEl.classList.add('hidden');
  } catch (err) {
    showToast(localized(err.message || 'Geçersiz tasarım kodu!', 'Invalid design code. Check the MCZ code or link.'), '#e84a5f');
  }
}

document.getElementById('btn-load-design-code').addEventListener('click', handleImportDesignCode);
designCodeInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleImportDesignCode();
});

// =========================================================
// FEEDBACK & CONTACT MODAL
// =========================================================
const feedbackModalEl = document.getElementById('feedback-modal');
document.getElementById('contact-discord-val').textContent = CONTACT_INFO.discord;
document.getElementById('contact-email-val').textContent = CONTACT_INFO.email;
document.getElementById('btn-mailto-email').href = `mailto:${CONTACT_INFO.email}?subject=Minecraft%20Zirh%20Atolyesi%20Geri%20Bildirim`;

document.getElementById('btn-feedback').addEventListener('click', () => {
  feedbackModalEl.classList.remove('hidden');
  soundEngine.playClick();
});
document.getElementById('btn-close-feedback').addEventListener('click', () => {
  feedbackModalEl.classList.add('hidden');
  soundEngine.playClick();
});
feedbackModalEl.addEventListener('click', (e) => {
  if (e.target === feedbackModalEl) feedbackModalEl.classList.add('hidden');
});
document.getElementById('btn-copy-discord').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(CONTACT_INFO.discord);
    showToast(localized('Discord adı kopyalandı!', 'Discord username copied!'), '#b366eb');
  } catch {
    showToast(CONTACT_INFO.discord, '#b366eb');
  }
  soundEngine.playClick();
});
document.getElementById('btn-copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(CONTACT_INFO.email);
    showToast(localized('E-posta adresi kopyalandı!', 'Email address copied!'), '#3ee3dc');
  } catch {
    showToast(CONTACT_INFO.email, '#3ee3dc');
  }
  soundEngine.playClick();
});

// =========================================================
// INITIALIZE STUDIO
// =========================================================
updateUndoButtonState();
renderTopControls();
setEnvironment(state.environment);
applyLanguageUI();

// Smoothly dismiss opening splash screen
const splashEl = document.getElementById('studio-splash');
if (splashEl) {
  requestAnimationFrame(() => {
    setTimeout(() => splashEl.classList.add('fade-out'), 220);
  });
}

async function restoreStudio(draft) {
  const request = skinRequest;
  if (TRIM_MATERIALS.some(m => m.id === draft.activeMineral)) state.activeMineral = draft.activeMineral;
  if (TRIM_PATTERNS.some(p => p.id === draft.activeTrimPattern)) state.activeTrimPattern = draft.activeTrimPattern;
  state.trimSearchQuery = typeof draft.trimSearchQuery === 'string' ? draft.trimSearchQuery : '';
  document.getElementById('trim-search-input').value = state.trimSearchQuery;
  state.trimDropMode = draft.trimDropMode === 'all' ? 'all' : 'single';
  state.cmdVersion = draft.cmdVersion === '1.21.4' ? '1.21.4' : '1.21.5+';
  document.querySelectorAll('#trim-drop-mode button').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.mode === state.trimDropMode));
  document.querySelectorAll('#cmd-version-toggle button').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.ver === state.cmdVersion));
  state.autoRotate = !!draft.autoRotate;
  scene.setAutoRotate(state.autoRotate);
  document.getElementById('btn-autorotate').classList.toggle('active', state.autoRotate);
  renderMinerals();
  renderTrims();
  restoreSnapshot(draft);

  const skin = draft.skinPreset === 'alex' ? await fetchVanillaDefaultSkin('alex')
    : await readTexture(draft.skin).catch(() => null);
  const capes = await Promise.all((draft.capes ?? []).map(async ({ png, ...cape }) => ({
    ...cape, image: await readTexture(png).catch(() => null),
  })));
  if (request !== skinRequest) return;
  if (skin) {
    state.skinPreset = draft.skinPreset;
    state.skinDisplayName = draft.skinDisplayName;
  }
  state.skinSlim = !!draft.skinSlim;
  state.skinOverlay = !!draft.skinOverlay;
  scene.setPlayerSkin(skin, { slim: state.skinSlim, showOverlay: state.skinOverlay });
  syncSkinChips();
  if (draft.modelMode === 'player') setModelMode('player');
  if (skin && draft.capes) {
    skinUsernameInput.value = state.skinDisplayName;
    state.playerCapes = capes.filter(c => c.image);
    capeStatus = state.playerCapes.length ? 'ready' : 'empty';
    renderCapes();
    setAccessories(draft.backAccessory, state.mainhandWeapon, state.offhandShield, state.elytraEnabled);
  }
}

const urlKod = new URLSearchParams(window.location.search).get('kod');
const draft = readSession(urlKod, performance.getEntriesByType('navigation')[0]?.type);
if (draft) {
  restoreStudio(draft).catch(() => {
    showToast(localized('Oturum tam yüklenemedi.', 'Could not fully restore session.'), '#f5b942');
  });
} else if (urlKod) {
  try {
    const decoded = decodeDesign(urlKod);
    applyDecodedDesign(decoded, localized('Paylaşılan Tasarım', 'Shared design'), false);
  } catch {
    showToast(localized('URL içindeki tasarım kodu geçersiz.', 'Invalid design code in the URL.'), '#e84a5f');
  }
}

// Show welcome tutorial automatically on first visit (unless opened via a direct share link)
try {
  if (!urlKod && !localStorage.getItem(TUTORIAL_STORAGE_KEY)) {
    openTutorial(0);
  }
} catch {
  if (!urlKod) openTutorial(0);
}

function persistStudio() {
  saveSession(state, scene.currentSkinSource, urlKod);
}
window.addEventListener('pagehide', persistStudio);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persistStudio();
});
