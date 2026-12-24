import {
  ARMOR_SLOTS,
  ARMOR_MATERIALS,
  TRIM_MATERIALS,
  TRIM_PATTERNS,
  BACK_ACCESSORIES,
  MAINHAND_WEAPONS,
  OFFHAND_SHIELDS,
  ENVIRONMENTS,
  LEATHER_DYES,
} from '../data/minecraftData.js';
import {
  getVanillaArmorIconUrl,
  getTintedLeatherIconDataUrl,
  getTrimmedArmorIconDataUrl,
} from '../textures/mcAssetsApi.js';
import { getArmorIcon } from '../textures/pixelArtGenerator.js';
import { encodeDesign } from './designCodec.js';
import { drawBiomeBackdrop } from '../textures/biomeBackdrop.js';
import { TRANSLATIONS } from '../i18n/translations.js';

function loadImg(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawPixelIconWithOptionalGlint(ctx, iconImg, dx, dy, size, glint) {
  if (!glint) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(iconImg, dx, dy, size, size);
    return;
  }
  const tmp = document.createElement('canvas');
  tmp.width = size;
  tmp.height = size;
  const tCtx = tmp.getContext('2d');
  tCtx.imageSmoothingEnabled = false;
  tCtx.drawImage(iconImg, 0, 0, size, size);
  // Mask diagonal purple Minecraft enchantment sheen strictly to armor icon pixels
  tCtx.globalCompositeOperation = 'source-atop';
  const g = tCtx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, 'rgba(130, 56, 255, 0.08)');
  g.addColorStop(0.38, 'rgba(185, 102, 255, 0.28)');
  g.addColorStop(0.54, 'rgba(225, 165, 255, 0.38)');
  g.addColorStop(0.75, 'rgba(145, 68, 255, 0.16)');
  g.addColorStop(1, 'rgba(110, 42, 230, 0.06)');
  tCtx.fillStyle = g;
  tCtx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, dx, dy, size, size);
}

const BIOME_CARD_THEMES = {
  village: { bg: 'rgba(10, 14, 26, 0.90)', border: 'rgba(255, 208, 112, 0.42)', topA: '#1d2742', topB: '#ffcf5c', botA: '#244727', botB: '#d13636', botC: '#f2cf3d' },
  snow:    { bg: 'rgba(9, 20, 38, 0.90)',  border: 'rgba(154, 224, 255, 0.45)', topA: '#d9eefc', topB: '#8fd4fa', botA: '#cce7fa', botB: '#e8f6ff', botC: '#245442' },
  ocean:   { bg: 'rgba(6, 24, 38, 0.90)',  border: 'rgba(72, 232, 220, 0.45)',  topA: '#2589a8', topB: '#9efcf4', botA: '#9c8d5e', botB: '#e84a8a', botC: '#2b8042' },
  lush:    { bg: 'rgba(8, 22, 18, 0.90)',  border: 'rgba(110, 235, 145, 0.45)', topA: '#2e662b', topB: '#ffbf47', botA: '#2e662b', botB: '#e868b0', botC: '#4ecdc4' },
  deepdark:{ bg: 'rgba(5, 10, 18, 0.92)',  border: 'rgba(41, 242, 230, 0.45)',  topA: '#072b33', topB: '#29f2e6', botA: '#072b33', botB: '#29f2e6', botC: '#0c4f5c' },
  nether:  { bg: 'rgba(24, 8, 10, 0.90)',  border: 'rgba(255, 118, 56, 0.45)',  topA: '#47120e', topB: '#ff8c1a', botA: '#b82e12', botB: '#ff8c1a', botC: '#ffe066' },
  end:     { bg: 'rgba(12, 7, 24, 0.90)',  border: 'rgba(195, 108, 255, 0.45)', topA: '#3d1f54', topB: '#d957ff', botA: '#6e694a', botB: '#b3ad7f', botC: '#d957ff' },
};

function drawBiomeSpecPanel(ctx, envId, x, y, w, h, fallbackAccent) {
  const th = BIOME_CARD_THEMES[envId] || BIOME_CARD_THEMES.village;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = th.bg;
  ctx.fill();

  // Clip crisp pixel-art top & bottom biome decorations cleanly inside the rounded spec card!
  ctx.clip();
  const s = 4; // 4px crisp Minecraft block scale

  // Top edge decoration
  ctx.fillStyle = th.topA;
  ctx.fillRect(x, y, w, 6);
  for (let pxX = x + 12; pxX < x + w - 12; pxX += 48) {
    if (envId === 'lush') {
      ctx.fillStyle = '#367330';
      ctx.fillRect(pxX, y + 6, s, s * 3);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX - 2, y + 6 + s * 3, s * 2, s * 2);
      ctx.fillStyle = '#fff9cc';
      ctx.fillRect(pxX, y + 8 + s * 3, s, s);
    } else if (envId === 'snow') {
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX, y + 6, s * 2, s * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pxX + 2, y + 6 + s * 2, s, s * 2);
    } else if (envId === 'nether') {
      ctx.fillStyle = '#b82e12';
      ctx.fillRect(pxX, y + 6, s * 2, s * 2);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX + 2, y + 6 + s * 2, s, s);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(pxX + 2, y + 6 + s * 3, s, s);
    } else if (envId === 'deepdark') {
      ctx.fillStyle = '#093c47';
      ctx.fillRect(pxX - 4, y + 6, s * 3, s);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX, y + 6 + s, s, s * 2);
    } else if (envId === 'end') {
      ctx.fillStyle = '#784699';
      ctx.fillRect(pxX, y + 6, s * 2, s * 2);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX + 2, y + 6 + s * 2, s, s * 2);
    } else if (envId === 'ocean') {
      ctx.fillStyle = '#48c9e0';
      ctx.fillRect(pxX, y + 6, s * 4, s);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX + 10, y + 12, s, s);
    } else {
      // Village lantern
      ctx.fillStyle = '#4a3a2c';
      ctx.fillRect(pxX + 2, y + 6, s, s);
      ctx.fillStyle = th.topB;
      ctx.fillRect(pxX, y + 6 + s, s * 2, s * 2);
    }
  }

  // Bottom edge decoration
  ctx.fillStyle = th.botA;
  ctx.fillRect(x, y + h - 8, w, 8);
  for (let pxX = x + 16; pxX < x + w - 16; pxX += 56) {
    ctx.fillStyle = th.botB;
    ctx.fillRect(pxX, y + h - 14, s * 3, s * 2);
    ctx.fillStyle = th.botC;
    ctx.fillRect(pxX + 22, y + h - 16, s * 2, s * 2);
  }
  ctx.restore();

  // Crisp outer themed border
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.strokeStyle = th.border || `${fallbackAccent}55`;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatDate(lang) {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return lang === 'en' ? `${yyyy}-${mm}-${dd}` : `${dd}.${mm}.${yyyy}`;
}

/**
 * Generates a crisp, editorial-grade Showcase Card PNG in either:
 * - Landscape 1600x900 (16:9 desktop/thumbnail)
 * - Portrait 900x1600 (9:16 Instagram Story / Shorts / Reels)
 */
export async function generateShowcaseCardPng(scene, state, options = {}) {
  const { orientation = 'landscape' } = options;
  try {
    await document.fonts.ready;
  } catch {
    // proceed with fallback if needed
  }

  if (orientation === 'portrait') {
    return generatePortraitStoryCardPng(scene, state);
  }

  const W = 1600;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const lang = state.lang === 'en' ? 'en' : 'tr';
  const dict = TRANSLATIONS[lang];
  const env = ENVIRONMENTS[state.environment] || ENVIRONMENTS.village;

  // Determine card accent color from the first equipped trim mineral (or cyan fallback)
  let accentColor = '#3ee3dc';
  for (const s of ARMOR_SLOTS) {
    const p = state.equipped[s.id];
    if (p?.trim) {
      const m = TRIM_MATERIALS.find((tm) => tm.id === p.trim.material);
      if (m) {
        accentColor = m.uiColor;
        break;
      }
    }
  }

  // 1. Crisp Pixel-Art Minecraft Biome Backdrop + subtle vignette
  drawBiomeBackdrop(ctx, state.environment, W, H, 1.2);
  const bgVig = ctx.createLinearGradient(0, 0, W, 0);
  bgVig.addColorStop(0, 'rgba(7, 6, 12, 0.22)');
  bgVig.addColorStop(0.55, 'rgba(7, 6, 12, 0.35)');
  bgVig.addColorStop(1, 'rgba(7, 6, 12, 0.72)');
  ctx.fillStyle = bgVig;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient rim glow behind the 3D subject (brighter so dark armor/End scenes pop clearly!)
  const glowGrad = ctx.createRadialGradient(456, 435, 40, 456, 435, 410);
  glowGrad.addColorStop(0, `${accentColor}42`);
  glowGrad.addColorStop(0.6, `${accentColor}16`);
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, 920, H);

  // Ultra-faint architectural pixel grid for tactile depth
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 40; gy < H; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Outer sleek frame
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 18);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. Capture, auto-crop tight alpha bounds, and draw big & centered on the Left Stage
  const raw3dUrl = scene.captureScreenshot({ transparent: true, envId: state.environment, forCard: true });
  const renderImg = await loadImg(raw3dUrl);
  if (renderImg) {
    // Measure exact non-transparent pixel bounds so every pose & zoom fills the card heroically!
    const tmp = document.createElement('canvas');
    tmp.width = renderImg.width;
    tmp.height = renderImg.height;
    const tCtx = tmp.getContext('2d');
    tCtx.drawImage(renderImg, 0, 0);
    const pxData = tCtx.getImageData(0, 0, tmp.width, tmp.height).data;

    let minX = tmp.width;
    let minY = tmp.height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < tmp.height; y += 2) {
      for (let x = 0; x < tmp.width; x += 2) {
        if (pxData[(y * tmp.width + x) * 4 + 3] > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const pad = 12;
    const sx = minX < maxX ? Math.max(0, minX - pad) : 0;
    const sy = minY < maxY ? Math.max(0, minY - pad) : 0;
    const sw = minX < maxX ? Math.min(tmp.width - sx, maxX - minX + pad * 2) : tmp.width;
    const sh = minY < maxY ? Math.min(tmp.height - sy, maxY - minY + pad * 2) : tmp.height;

    const stageX = 48;
    const stageY = 42;
    const stageW = 810;
    const stageH = 770;
    const scale = Math.min(stageW / sw, stageH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = stageX + (stageW - dw) / 2;
    const dy = stageY + (stageH - dh) / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(renderImg, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  // Left-stage subtle bottom pill (Environment • Pose • Glint)
  const envLabel = dict.envNames[state.environment] || env.name;
  const poseLabel = dict.poseNames[state.pose] || state.pose;
  const stageMeta = [
    envLabel.toUpperCase(),
    poseLabel.toUpperCase(),
    state.glint ? (lang === 'en' ? '✦ ENCHANTED' : '✦ BÜYÜLÜ') : null,
  ]
    .filter(Boolean)
    .join('  •  ');

  ctx.font = '14px "Minecraft", monospace';
  const metaW = ctx.measureText(stageMeta).width + 32;
  drawRoundedRect(ctx, 54, H - 86, metaW, 38, 8);
  ctx.fillStyle = 'rgba(14, 13, 22, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#cfcde3';
  ctx.textBaseline = 'middle';
  ctx.fillText(stageMeta, 70, H - 67);

  // 3. Right Editorial Spec Sheet Panel (biome-themed glass + pixel top/bottom decor!)
  const panelX = 904;
  const panelY = 44;
  const panelW = 652;
  const panelH = 812;

  drawBiomeSpecPanel(ctx, state.environment, panelX, panelY, panelW, panelH, accentColor);

  const innerX = panelX + 34;
  const innerW = panelW - 68;
  let cursorY = panelY + 36;

  // Brand Header Row
  // Brand Cube
  const cubeGrad = ctx.createLinearGradient(innerX, cursorY, innerX + 20, cursorY + 20);
  cubeGrad.addColorStop(0, '#3ee3dc');
  cubeGrad.addColorStop(1, '#b366eb');
  ctx.fillStyle = cubeGrad;
  ctx.fillRect(innerX, cursorY + 2, 18, 18);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(innerX, cursorY + 2, 18, 18);

  ctx.font = '15px "Minecraft", monospace';
  ctx.fillStyle = '#8cfcf2';
  ctx.textBaseline = 'top';
  const brandLine = 'TRIMFORGE 3D';
  ctx.fillText(brandLine, innerX + 28, cursorY + 3);

  // Total Armor Defense Badge (Top-Right)
  let totalArmor = 0;
  ARMOR_SLOTS.forEach(({ id }) => {
    const p = state.equipped[id];
    if (p) totalArmor += ARMOR_MATERIALS[p.material]?.armorPoints[id] || 0;
  });
  const defText = `🛡 ${totalArmor} / 20`;
  ctx.font = '15px "Minecraft", monospace';
  const defW = ctx.measureText(defText).width + 24;
  drawRoundedRect(ctx, innerX + innerW - defW, cursorY - 4, defW, 32, 7);
  ctx.fillStyle = '#12111c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 227, 220, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#3ee3dc';
  ctx.textBaseline = 'middle';
  ctx.fillText(defText, innerX + innerW - defW + 12, cursorY + 12);

  cursorY += 42;

  // Subject Title (Skin Name / Build Title / Armor Stand)
  let subjectTitle = lang === 'en' ? 'Armor Stand' : 'Zırh Standı';
  let subjectTag = lang === 'en' ? 'ARMOR STAND BUILD' : 'ZIRH STANDI TASARIMI';

  if (state.modelMode === 'player') {
    subjectTitle = state.skinDisplayName || (state.skinPreset === 'alex' ? 'Alex' : 'Steve');
    subjectTag = lang === 'en' ? 'PLAYER SKIN' : 'OYUNCU GÖRÜNÜMÜ';
  } else if (state.currentBuildLabel) {
    subjectTitle = state.currentBuildLabel;
  }

  ctx.font = '28px "Minecraft", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.fillText(subjectTitle.slice(0, 22), innerX, cursorY);

  cursorY += 36;
  ctx.font = '12px "Minecraft", monospace';
  ctx.fillStyle = '#9b99b2';
  ctx.fillText(subjectTag, innerX, cursorY);

  cursorY += 28;

  // Clean horizontal divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(innerX, cursorY, innerW, 1.5);
  cursorY += 22;

  // 4. Equipped Armor Rows (Clean, Breathing, Pixel-Crisp Icons)
  const equippedRows = ARMOR_SLOTS.filter(({ id }) => !!state.equipped[id]);

  if (equippedRows.length === 0) {
    drawRoundedRect(ctx, innerX, cursorY, innerW, 92, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fill();
    ctx.font = '15px "Minecraft", monospace';
    ctx.fillStyle = '#8b88a8';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      lang === 'en' ? 'No armor pieces equipped' : 'Henüz zırh parçası kuşanılmadı',
      innerX + 24,
      cursorY + 46
    );
    cursorY += 110;
  } else {
    for (const slotObj of equippedRows) {
      const piece = state.equipped[slotObj.id];
      const mat = ARMOR_MATERIALS[piece.material];
      const rowH = 92;

      drawRoundedRect(ctx, innerX, cursorY, innerW, rowH, 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Left Minecraft-style beveled icon box
      const boxX = innerX + 14;
      const boxY = cursorY + 14;
      const boxS = 64;
      drawRoundedRect(ctx, boxX, boxY, boxS, boxS, 6);
      ctx.fillStyle = '#181724';
      ctx.fill();
      ctx.strokeStyle = '#34334d';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Load crisp 16x16 vanilla armor icon with live pattern-unique trim overlay (and leather dye if applicable)
      let iconUrl;
      if (piece.material === 'leather' || piece.trim) {
        iconUrl = await getTrimmedArmorIconDataUrl(
          slotObj.id,
          piece.material,
          piece.trim?.material || null,
          piece.dye,
          piece.trim?.pattern || null
        ).catch(() => getArmorIcon(slotObj.id, piece.material, piece.dye));
      } else {
        iconUrl = getVanillaArmorIconUrl(slotObj.id, piece.material);
      }
      const iconImg = (await loadImg(iconUrl)) || (await loadImg(getArmorIcon(slotObj.id, piece.material, piece.dye)));
      if (iconImg) {
        drawPixelIconWithOptionalGlint(ctx, iconImg, boxX + 10, boxY + 10, 44, state.glint);
      }

      // Text details
      const textX = boxX + boxS + 18;
      const matName = lang === 'en' ? mat.en : mat.name;
      const slotName = dict.slotNames[slotObj.id] || slotObj.name;

      ctx.font = '18px "Minecraft", monospace';
      ctx.fillStyle = '#f4f3fa';
      ctx.textBaseline = 'top';
      ctx.fillText(`${matName} ${slotName}`, textX, cursorY + 19);

      // Trim / Dye badge line
      if (piece.trim) {
        const pat = TRIM_PATTERNS.find((p) => p.id === piece.trim.pattern);
        const min = TRIM_MATERIALS.find((m) => m.id === piece.trim.material);
        const patName = pat ? (lang === 'en' ? pat.en : pat.name) : piece.trim.pattern;
        const minName = min ? (lang === 'en' ? min.en : min.name) : piece.trim.material;
        const minColor = min ? min.uiColor : '#3ee3dc';

        // Colored mineral dot
        ctx.fillStyle = minColor;
        ctx.fillRect(textX, cursorY + 54, 12, 12);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(textX, cursorY + 54, 12, 12);

        ctx.font = '14px "Minecraft", monospace';
        ctx.fillStyle = minColor;
        ctx.fillText(`${patName}  •  ${minName}`, textX + 20, cursorY + 52);
      } else if (piece.material === 'leather' && piece.dye) {
        const foundDye = LEATHER_DYES.find((d) => d.hex.toLowerCase() === piece.dye.toLowerCase());
        ctx.fillStyle = piece.dye;
        ctx.fillRect(textX, cursorY + 54, 12, 12);
        ctx.font = '13px "Minecraft", monospace';
        ctx.fillStyle = '#cfcde3';
        ctx.fillText(
          `${lang === 'en' ? 'Dyed' : 'Boya'}: ${foundDye ? (lang === 'en' ? foundDye.en : foundDye.name) : piece.dye}`,
          textX + 20,
          cursorY + 52
        );
      } else {
        ctx.font = '13px "Minecraft", monospace';
        ctx.fillStyle = '#7b7896';
        ctx.fillText(lang === 'en' ? 'Untrimmed' : 'Süslemesiz', textX, cursorY + 52);
      }

      cursorY += rowH + 12;
    }
  }

  // 5. Optional Compact Accessories Line (Only if any equipped)
  const accTags = [];
  if (state.elytraEnabled) {
    const capeObj = (state.playerCapes ?? BACK_ACCESSORIES).find((c) => c.id === state.backAccessory);
    accTags.push(
      state.backAccessory !== 'none' && capeObj
        ? `${lang === 'en' ? 'Elytra' : 'Elitra'} (${(lang === 'en' ? capeObj.en : capeObj.name).replace(/ (Pelerini|Cape)$/, '')})`
        : (lang === 'en' ? 'Elytra' : 'Elitra')
    );
  } else if (state.backAccessory !== 'none') {
    const capeObj = (state.playerCapes ?? BACK_ACCESSORIES).find((c) => c.id === state.backAccessory);
    if (capeObj) accTags.push((lang === 'en' ? capeObj.en : capeObj.name));
  }
  if (state.mainhandWeapon !== 'none') {
    const wObj = MAINHAND_WEAPONS.find((w) => w.id === state.mainhandWeapon);
    if (wObj) accTags.push((lang === 'en' ? wObj.en : wObj.name).replace(/ \((Yeni|New)\)$/, ''));
  }
  if (state.offhandShield !== 'none') {
    const sObj = OFFHAND_SHIELDS.find((s) => s.id === state.offhandShield);
    if (sObj) accTags.push((lang === 'en' ? sObj.en : sObj.name));
  }

  if (accTags.length > 0) {
    cursorY += 4;
    ctx.font = '12.5px "Minecraft", monospace';
    let chipX = innerX;
    accTags.forEach((tag) => {
      const tw = ctx.measureText(tag).width + 20;
      if (chipX + tw > innerX + innerW) return;
      drawRoundedRect(ctx, chipX, cursorY, tw, 30, 6);
      ctx.fillStyle = 'rgba(179, 102, 235, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(179, 102, 235, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#e4c4ff';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, chipX + 10, cursorY + 15);
      chipX += tw + 8;
    });
  }

  // 6. Clean Footer Strip (Design Code + Date + Site URL)
  const footerY = panelY + panelH - 86;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(innerX, footerY, innerW, 1.5);

  const code = encodeDesign(state);
  drawRoundedRect(ctx, innerX, footerY + 16, innerW, 44, 8);
  ctx.fillStyle = '#0d0c15';
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 227, 220, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '14px "Minecraft", monospace';
  ctx.fillStyle = '#8cfcf2';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, innerX + 16, footerY + 38);

  const dateStr = formatDate(lang);
  ctx.font = '13px "Minecraft", monospace';
  ctx.fillStyle = '#9b99b2';
  const dateW = ctx.measureText(dateStr).width;
  ctx.fillText(dateStr, innerX + innerW - dateW - 16, footerY + 38);

  // Subtle bottom watermark below card
  ctx.font = '11px "Minecraft", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.textBaseline = 'bottom';
  const wm = 'lurall.github.io/minecraft-armor-trims';
  const wmW = ctx.measureText(wm).width;
  ctx.fillText(wm, panelX + panelW - wmW - 6, H - 28);

  return canvas.toDataURL('image/png');
}

/**
 * Generates a 900x1600 (9:16) Vertical Story Showcase Card PNG tailored for Instagram Stories & Shorts.
 */
async function generatePortraitStoryCardPng(scene, state) {
  const W = 900;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const lang = state.lang === 'en' ? 'en' : 'tr';
  const dict = TRANSLATIONS[lang];
  const env = ENVIRONMENTS[state.environment] || ENVIRONMENTS.village;

  let accentColor = '#3ee3dc';
  for (const s of ARMOR_SLOTS) {
    const p = state.equipped[s.id];
    if (p?.trim) {
      const m = TRIM_MATERIALS.find((tm) => tm.id === p.trim.material);
      if (m) {
        accentColor = m.uiColor;
        break;
      }
    }
  }

  // 1. Crisp Pixel-Art Minecraft Biome Backdrop + vertical editorial vignette
  drawBiomeBackdrop(ctx, state.environment, W, H, 1.2);
  const bgVig = ctx.createLinearGradient(0, 0, 0, H);
  bgVig.addColorStop(0, 'rgba(7, 6, 12, 0.25)');
  bgVig.addColorStop(0.5, 'rgba(7, 6, 12, 0.22)');
  bgVig.addColorStop(1, 'rgba(7, 6, 12, 0.78)');
  ctx.fillStyle = bgVig;
  ctx.fillRect(0, 0, W, H);

  const glowGrad = ctx.createRadialGradient(W * 0.5, 470, 40, W * 0.5, 470, 400);
  glowGrad.addColorStop(0, `${accentColor}42`);
  glowGrad.addColorStop(0.6, `${accentColor}16`);
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, 940);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 40; gy < H; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 20);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. Top Brand & Defense Bar
  const topY = 48;
  const cubeGrad = ctx.createLinearGradient(44, topY, 66, topY + 22);
  cubeGrad.addColorStop(0, '#3ee3dc');
  cubeGrad.addColorStop(1, '#b366eb');
  ctx.fillStyle = cubeGrad;
  ctx.fillRect(44, topY + 3, 20, 20);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(44, topY + 3, 20, 20);

  ctx.font = '18px "Minecraft", monospace';
  ctx.fillStyle = '#8cfcf2';
  ctx.textBaseline = 'top';
  ctx.fillText('TRIMFORGE 3D', 76, topY + 4);

  let totalArmor = 0;
  ARMOR_SLOTS.forEach(({ id }) => {
    const p = state.equipped[id];
    if (p) totalArmor += ARMOR_MATERIALS[p.material]?.armorPoints[id] || 0;
  });
  const defText = `🛡 ${totalArmor} / 20`;
  ctx.font = '16px "Minecraft", monospace';
  const defW = ctx.measureText(defText).width + 26;
  drawRoundedRect(ctx, W - 44 - defW, topY - 4, defW, 34, 8);
  ctx.fillStyle = 'rgba(18, 17, 28, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 227, 220, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#3ee3dc';
  ctx.textBaseline = 'middle';
  ctx.fillText(defText, W - 44 - defW + 13, topY + 13);

  // 3. Large Centered 3D Subject (auto-fitted from alpha bounding box!)
  const renderDataUrl = scene.captureScreenshot({ transparent: true, envId: state.environment, forCard: true });
  const renderImg = await loadImg(renderDataUrl);
  if (renderImg) {
    const tmp = document.createElement('canvas');
    tmp.width = renderImg.width;
    tmp.height = renderImg.height;
    const tCtx = tmp.getContext('2d');
    tCtx.drawImage(renderImg, 0, 0);
    const pixels = tCtx.getImageData(0, 0, tmp.width, tmp.height).data;

    let minX = tmp.width;
    let minY = tmp.height;
    let maxX = 0;
    let maxY = 0;
    for (let py = 0; py < tmp.height; py += 2) {
      for (let px = 0; px < tmp.width; px += 2) {
        if (pixels[(py * tmp.width + px) * 4 + 3] > 18) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }

    const pad = 14;
    const hasBounds = maxX > minX && maxY > minY;
    const sx = hasBounds ? Math.max(0, minX - pad) : 0;
    const sy = hasBounds ? Math.max(0, minY - pad) : 0;
    const sw = hasBounds ? Math.min(tmp.width - sx, maxX - minX + pad * 2) : tmp.width;
    const sh = hasBounds ? Math.min(tmp.height - sy, maxY - minY + pad * 2) : tmp.height;

    const maxDrawW = 780;
    const maxDrawH = 690;
    const scale = Math.min(maxDrawW / sw, maxDrawH / sh);
    const drawW = Math.round(sw * scale);
    const drawH = Math.round(sh * scale);
    const drawX = Math.round((W - drawW) / 2);
    const drawY = Math.round(115 + (maxDrawH - drawH) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.drawImage(renderImg, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // Stage Meta Pill centered below hero
  const envLabel = dict.envNames[state.environment] || env.name;
  const poseLabel = dict.poseNames[state.pose] || state.pose;
  const stageMeta = `${envLabel.toUpperCase()}  •  ${poseLabel.toUpperCase()}${
    state.glint ? (lang === 'en' ? '  •  ✦ ENCHANTED' : '  •  ✦ BÜYÜLÜ') : ''
  }`;
  ctx.font = '14px "Minecraft", monospace';
  const metaW = ctx.measureText(stageMeta).width + 34;
  drawRoundedRect(ctx, Math.round((W - metaW) / 2), 826, metaW, 38, 8);
  ctx.fillStyle = 'rgba(14, 13, 22, 0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#cfcde3';
  ctx.textBaseline = 'middle';
  ctx.fillText(stageMeta, Math.round((W - metaW) / 2) + 17, 845);

  // 4. Bottom Editorial Spec Card (biome-themed glass + pixel top/bottom decor!)
  const panelX = 42;
  const panelY = 886;
  const panelW = W - 84;
  const panelH = 650;

  drawBiomeSpecPanel(ctx, state.environment, panelX, panelY, panelW, panelH, accentColor);

  const innerX = panelX + 28;
  const innerW = panelW - 56;
  let cursorY = panelY + 28;

  let subjectTitle = lang === 'en' ? 'Armor Stand' : 'Zırh Standı';
  let subjectTag = lang === 'en' ? 'ARMOR STAND BUILD' : 'ZIRH STANDI TASARIMI';
  if (state.modelMode === 'player') {
    subjectTitle = state.skinDisplayName || (state.skinPreset === 'alex' ? 'Alex' : 'Steve');
    subjectTag = lang === 'en' ? 'PLAYER SKIN' : 'OYUNCU GÖRÜNÜMÜ';
  } else if (state.currentBuildLabel) {
    subjectTitle = state.currentBuildLabel;
  }

  ctx.font = '28px "Minecraft", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.fillText(subjectTitle, innerX, cursorY);
  cursorY += 36;

  ctx.font = '12px "Minecraft", monospace';
  ctx.fillStyle = '#9b99b2';
  ctx.fillText(subjectTag, innerX, cursorY);
  cursorY += 24;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(innerX, cursorY, innerW, 1.5);
  cursorY += 20;

  // 5. 2x2 Compact Armor Grid with Pattern-Unique Trimmed Icons
  const equippedRows = ARMOR_SLOTS.filter(({ id }) => !!state.equipped[id]);
  if (equippedRows.length === 0) {
    drawRoundedRect(ctx, innerX, cursorY, innerW, 92, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fill();
    ctx.font = '15px "Minecraft", monospace';
    ctx.fillStyle = '#8b88a8';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      lang === 'en' ? 'No armor pieces equipped' : 'Henüz zırh parçası kuşanılmadı',
      innerX + 24,
      cursorY + 46
    );
    cursorY += 110;
  } else {
    const colGap = 14;
    const rowGap = 14;
    const cardW = Math.floor((innerW - colGap) / 2);
    const cardH = 112;

    for (let idx = 0; idx < equippedRows.length; idx++) {
      const slotObj = equippedRows[idx];
      const piece = state.equipped[slotObj.id];
      const mat = ARMOR_MATERIALS[piece.material];
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = innerX + col * (cardW + colGap);
      const cy = cursorY + row * (cardH + rowGap);

      drawRoundedRect(ctx, cx, cy, cardW, cardH, 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const boxX = cx + 14;
      const boxY = cy + 20;
      const boxS = 72;
      drawRoundedRect(ctx, boxX, boxY, boxS, boxS, 7);
      ctx.fillStyle = '#181724';
      ctx.fill();
      ctx.strokeStyle = '#34334d';
      ctx.lineWidth = 2;
      ctx.stroke();

      let iconUrl;
      if (piece.material === 'leather' || piece.trim) {
        iconUrl = await getTrimmedArmorIconDataUrl(
          slotObj.id,
          piece.material,
          piece.trim?.material || null,
          piece.dye,
          piece.trim?.pattern || null
        ).catch(() => getArmorIcon(slotObj.id, piece.material, piece.dye));
      } else {
        iconUrl = getVanillaArmorIconUrl(slotObj.id, piece.material);
      }
      const iconImg = (await loadImg(iconUrl)) || (await loadImg(getArmorIcon(slotObj.id, piece.material, piece.dye)));
      if (iconImg) {
        drawPixelIconWithOptionalGlint(ctx, iconImg, boxX + 12, boxY + 12, 48, state.glint);
      }

      const tx = boxX + boxS + 14;
      const matName = lang === 'en' ? mat.en : mat.name;
      const slotName = dict.slotNames[slotObj.id] || slotObj.name;
      ctx.font = '15px "Minecraft", monospace';
      ctx.fillStyle = '#f4f3fa';
      ctx.textBaseline = 'top';
      ctx.fillText(matName, tx, cy + 22);
      ctx.font = '13px "Minecraft", monospace';
      ctx.fillStyle = '#b4b1cc';
      ctx.fillText(slotName, tx, cy + 43);

      if (piece.trim) {
        const pat = TRIM_PATTERNS.find((p) => p.id === piece.trim.pattern);
        const min = TRIM_MATERIALS.find((m) => m.id === piece.trim.material);
        const patName = pat ? (lang === 'en' ? pat.en : pat.name) : piece.trim.pattern;
        const minName = min ? (lang === 'en' ? min.en : min.name) : piece.trim.material;
        const minColor = min ? min.uiColor : '#3ee3dc';

        ctx.fillStyle = minColor;
        ctx.fillRect(tx, cy + 72, 10, 10);
        ctx.font = '12.5px "Minecraft", monospace';
        ctx.fillStyle = minColor;
        ctx.fillText(`${patName} • ${minName}`, tx + 16, cy + 70);
      } else if (piece.material === 'leather' && piece.dye) {
        const dyeObj = LEATHER_DYES.find((d) => d.hex.toLowerCase() === piece.dye.toLowerCase());
        ctx.fillStyle = piece.dye;
        ctx.fillRect(tx, cy + 72, 10, 10);
        ctx.font = '12.5px "Minecraft", monospace';
        ctx.fillStyle = '#d4d1e8';
        ctx.fillText(dyeObj ? (lang === 'en' ? dyeObj.en : dyeObj.name) : piece.dye, tx + 16, cy + 70);
      } else {
        ctx.font = '12px "Minecraft", monospace';
        ctx.fillStyle = '#73708c';
        ctx.fillText(lang === 'en' ? 'No Trim' : 'Süslemesiz', tx, cy + 70);
      }
    }
    const rowCount = Math.ceil(equippedRows.length / 2);
    cursorY += rowCount * (cardH + rowGap) + 6;
  }

  // 6. Accessories Chips
  const accTags = [];
  if (state.elytraEnabled) {
    const capeObj = (state.playerCapes ?? BACK_ACCESSORIES).find((c) => c.id === state.backAccessory);
    accTags.push(
      state.backAccessory !== 'none' && capeObj
        ? `${lang === 'en' ? 'Elytra' : 'Elitra'} (${(lang === 'en' ? capeObj.en : capeObj.name).replace(/ (Pelerini|Cape)$/, '')})`
        : (lang === 'en' ? 'Elytra' : 'Elitra')
    );
  } else if (state.backAccessory !== 'none') {
    const capeObj = (state.playerCapes ?? BACK_ACCESSORIES).find((c) => c.id === state.backAccessory);
    if (capeObj) accTags.push((lang === 'en' ? capeObj.en : capeObj.name));
  }
  if (state.mainhandWeapon !== 'none') {
    const wObj = MAINHAND_WEAPONS.find((w) => w.id === state.mainhandWeapon);
    if (wObj) accTags.push((lang === 'en' ? wObj.en : wObj.name).replace(/ \((Yeni|New)\)$/, ''));
  }
  if (state.offhandShield !== 'none') {
    const sObj = OFFHAND_SHIELDS.find((s) => s.id === state.offhandShield);
    if (sObj) accTags.push((lang === 'en' ? sObj.en : sObj.name));
  }

  if (accTags.length > 0) {
    ctx.font = '13px "Minecraft", monospace';
    let chipX = innerX;
    accTags.forEach((tag) => {
      const tw = ctx.measureText(tag).width + 22;
      if (chipX + tw > innerX + innerW) return;
      drawRoundedRect(ctx, chipX, cursorY, tw, 32, 6);
      ctx.fillStyle = 'rgba(179, 102, 235, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(179, 102, 235, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#e4c4ff';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, chipX + 11, cursorY + 16);
      chipX += tw + 10;
    });
  }

  // 7. Footer Strip (Code + Date)
  const footerY = panelY + panelH - 84;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(innerX, footerY, innerW, 1.5);

  const code = encodeDesign(state);
  drawRoundedRect(ctx, innerX, footerY + 16, innerW, 44, 8);
  ctx.fillStyle = '#0d0c15';
  ctx.fill();
  ctx.strokeStyle = 'rgba(62, 227, 220, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = '15px "Minecraft", monospace';
  ctx.fillStyle = '#8cfcf2';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, innerX + 16, footerY + 38);

  const dateStr = formatDate(lang);
  ctx.font = '14px "Minecraft", monospace';
  ctx.fillStyle = '#9b99b2';
  const dateW = ctx.measureText(dateStr).width;
  ctx.fillText(dateStr, innerX + innerW - dateW - 16, footerY + 38);

  // Subtle bottom watermark
  ctx.font = '12px "Minecraft", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.textBaseline = 'top';
  const wm = 'lurall.github.io/minecraft-armor-trims';
  const wmW = ctx.measureText(wm).width;
  ctx.fillText(wm, Math.round((W - wmW) / 2), panelY + panelH + 14);

  return canvas.toDataURL('image/png');
}
