import {
  ARMOR_SLOTS,
  ARMOR_MATERIALS,
  TRIM_MATERIALS,
  TRIM_PATTERNS,
  POSES,
  ENVIRONMENTS,
} from '../data/minecraftData.js';

const MAT_TO_CODE = {
  leather: 'l',
  chainmail: 'c',
  iron: 'i',
  copper: 'k',
  gold: 'g',
  diamond: 'd',
  netherite: 'n',
  turtle: 't',
};
const CODE_TO_MAT = Object.fromEntries(Object.entries(MAT_TO_CODE).map(([k, v]) => [v, k]));

const PATTERN_IDS = TRIM_PATTERNS.map((p) => p.id);
const MINERAL_IDS = TRIM_MATERIALS.map((m) => m.id);
const ENV_IDS = Object.keys(ENVIRONMENTS);
const POSE_IDS = Object.keys(POSES);

const CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';

export function encodeDesign(state) {
  const slotTokens = ARMOR_SLOTS.map(({ id }) => {
    const piece = state.equipped[id];
    if (!piece || !MAT_TO_CODE[piece.material]) return '_';

    let tok = MAT_TO_CODE[piece.material];
    if (piece.trim) {
      const pIdx = PATTERN_IDS.indexOf(piece.trim.pattern);
      const mIdx = MINERAL_IDS.indexOf(piece.trim.material);
      if (pIdx >= 0 && mIdx >= 0) {
        tok += CHARS[pIdx] + CHARS[mIdx];
      }
    }
    if (piece.material === 'leather' && piece.dye) {
      const hex = piece.dye.replace('#', '').toLowerCase();
      if (/^[0-9a-f]{6}$/.test(hex)) {
        tok += '~' + hex;
      }
    }
    return tok;
  });

  const eIdx = Math.max(0, ENV_IDS.indexOf(state.environment));
  const gBit = state.glint ? '1' : '0';
  const poIdx = Math.max(0, POSE_IDS.indexOf(state.pose));

  return `MCZ-${slotTokens.join('.')}-${eIdx}${gBit}${poIdx}`;
}

export function decodeDesign(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') {
    throw new Error('Lütfen bir tasarım kodu yapıştırın.');
  }

  let str = rawInput.trim();
  // Also allow pasting a full share URL containing ?kod=MCZ-...
  const urlMatch = str.match(/MCZ-[A-Za-z0-9._~-]+/);
  if (urlMatch) {
    str = urlMatch[0];
  }

  if (!str.startsWith('MCZ-')) {
    throw new Error('Geçersiz kod! "MCZ-" ile başlayan bir tasarım kodu girin.');
  }

  const parts = str.slice(4).split('-');
  if (parts.length < 2) {
    throw new Error('Tasarım kodu eksik veya bozuk.');
  }

  const slotTokens = parts[0].split('.');
  if (slotTokens.length !== 4) {
    throw new Error('Tasarım kodunda 4 zırh yuvası bulunamadı.');
  }

  const equipped = {
    helmet: null,
    chestplate: null,
    leggings: null,
    boots: null,
  };

  ARMOR_SLOTS.forEach(({ id }, idx) => {
    const tok = slotTokens[idx];
    if (!tok || tok === '_') return;

    const [mainPart, dyeHex] = tok.split('~');
    const matChar = mainPart[0];
    const material = CODE_TO_MAT[matChar];
    if (!material || !ARMOR_MATERIALS[material]?.slots.includes(id)) return;

    let trim = null;
    if (mainPart.length >= 3) {
      const pIdx = CHARS.indexOf(mainPart[1]);
      const mIdx = CHARS.indexOf(mainPart[2]);
      if (pIdx >= 0 && pIdx < PATTERN_IDS.length && mIdx >= 0 && mIdx < MINERAL_IDS.length) {
        trim = { pattern: PATTERN_IDS[pIdx], material: MINERAL_IDS[mIdx] };
      }
    }

    const dye =
      material === 'leather' && dyeHex && /^[0-9a-f]{6}$/i.test(dyeHex)
        ? `#${dyeHex.toLowerCase()}`
        : material === 'leather'
        ? ARMOR_MATERIALS.leather.base
        : null;

    equipped[id] = { material, dye, trim };
  });

  const meta = parts[1] || '000';
  const eIdx = parseInt(meta[0], 10);
  const environment = ENV_IDS[eIdx] || 'village';
  const glint = meta[1] === '1';
  const poIdx = parseInt(meta[2], 10);
  const pose = POSE_IDS[poIdx] || 'classic';

  return { equipped, environment, glint, pose };
}
