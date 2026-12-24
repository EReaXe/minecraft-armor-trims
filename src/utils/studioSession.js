import { encodeDesign, decodeDesign } from './designCodec.js';

const KEY = 'trimforge.studio.v1';

function texturePNG(source) {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function readTexture(data) {
  if (typeof data !== 'string' || !data.startsWith('data:image/png;base64,')) return null;
  const image = new Image();
  image.src = data;
  await image.decode();
  return image;
}

export function saveSession(state, skin, code) {
  const draft = {
    code, design: encodeDesign(state),
    currentBuildLabel: state.currentBuildLabel,
    activeDye: state.activeDye, activeMineral: state.activeMineral,
    activeTrimPattern: state.activeTrimPattern, trimDropMode: state.trimDropMode,
    trimSearchQuery: state.trimSearchQuery, cmdVersion: state.cmdVersion,
    autoRotate: state.autoRotate, modelMode: state.modelMode,
    backAccessory: state.backAccessory, elytraEnabled: state.elytraEnabled,
    mainhandWeapon: state.mainhandWeapon, offhandShield: state.offhandShield,
    skinPreset: state.skinPreset, skinDisplayName: state.skinDisplayName,
    skinSlim: state.skinSlim, skinOverlay: state.skinOverlay,
  };
  try {
    // Keep uploaded files and profile textures local, including offline reloads.
    if (state.skinPreset === 'custom') draft.skin = texturePNG(skin);
    draft.capes = state.playerCapes?.map(({ image, ...cape }) => ({
      ...cape, png: texturePNG(image),
    }));
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Quota limits or an unreadable texture should not cost the armor design.
    delete draft.skin;
    delete draft.capes;
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* Storage disabled */ }
  }
}

export function readSession(code, navigationType) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEY));
    if (!draft || draft.code !== code || (code && navigationType !== 'reload')) return null;
    return { ...draft, ...decodeDesign(draft.design) };
  } catch {
    return null;
  }
}
