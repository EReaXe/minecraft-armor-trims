/**
 * Crisp Pixel-Art Minecraft Biome Backdrops (320x180 logical pixel grid, rendered nearest-neighbor)
 * Works for BOTH the live 3D studio stage (with subtle lightweight ambient animation)
 * AND high-res 16:9 / 9:16 Showcase Card PNG exports!
 */

const LOGICAL_W = 320;
const LOGICAL_H = 180;

// Deterministic PRNG so every biome's stars, mountains, vines, and buildings stay crisp & consistent
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const staticLayerCache = new Map();

function drawCachedLayer(ctx, key, drawFn) {
  let layer = staticLayerCache.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = LOGICAL_W;
    layer.height = LOGICAL_H;
    const lCtx = layer.getContext('2d');
    lCtx.imageSmoothingEnabled = false;
    drawFn(lCtx);
    staticLayerCache.set(key, layer);
  }
  ctx.drawImage(layer, 0, 0);
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawMountainRange(ctx, rand, baseY, minH, maxH, step, color) {
  ctx.fillStyle = color;
  let curH = minH + rand() * (maxH - minH);
  for (let x = 0; x < LOGICAL_W; x += step) {
    const targetH = minH + rand() * (maxH - minH);
    const steps = Math.max(2, Math.floor(step / 2));
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const h = Math.round(curH + (targetH - curH) * t);
      ctx.fillRect(x + i * 2, baseY - h, 2, h + (LOGICAL_H - baseY));
    }
    curH = targetH;
  }
}

function lerpHex(hexA, hexB, t) {
  const c = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * c);
  const g = Math.round(ag + (bg - ag) * c);
  const bl = Math.round(ab + (bb - ab) * c);
  return `rgb(${r},${g},${bl})`;
}

// =========================================================
// 1. VILLAGE — Living Minecraft Day-Night Cycle (Sunrise -> Day -> Sunset -> Night)
// =========================================================
function renderVillage(ctx, time) {
  const rand = mulberry32(104729);

  // Real-time local device clock sync!
  // 00:00 = 0.00 (Midnight), 06:00 = 0.25 (Sunrise), 12:00 = 0.50 (Noon), 18:00 = 0.75 (Sunset)
  const now = new Date();
  const phase = (now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600) / 24;

  // 4 Keyframe Sky Palettes (7 stepped bands from zenith to horizon)
  const PAL = {
    night:   ['#080c18', '#0d1324', '#131b30', '#1d2236', '#2d2834', '#47342b', '#5e3f29'],
    sunrise: ['#1e2647', '#383b66', '#6b4d70', '#ad6568', '#de8657', '#f5ae5b', '#ffd57a'],
    day:     ['#3c82d6', '#4f94e3', '#67a8ed', '#82bcf5', '#9ecefa', '#bae0ff', '#d6eeff'],
    sunset:  ['#1b1d3d', '#3a274d', '#6e3554', '#b0494b', '#e06d3f', '#f59942', '#ffc65c'],
  };

  let palA, palB, blend;
  if (phase < 0.25) {
    palA = PAL.night; palB = PAL.sunrise; blend = phase / 0.25;
  } else if (phase < 0.5) {
    palA = PAL.sunrise; palB = PAL.day; blend = (phase - 0.25) / 0.25;
  } else if (phase < 0.75) {
    palA = PAL.day; palB = PAL.sunset; blend = (phase - 0.5) / 0.25;
  } else {
    palA = PAL.sunset; palB = PAL.night; blend = (phase - 0.75) / 0.25;
  }

  // Smooth daylight factor (0 = full night, 1 = full noon)
  const daylight = Math.max(0, Math.min(1, -Math.cos(phase * Math.PI * 2) * 0.5 + 0.5));
  const nightness = 1 - daylight;

  const bandYs = [
    [0, 34], [34, 34], [68, 28], [96, 18], [114, 14], [128, 12], [140, 14],
  ];
  bandYs.forEach(([y, h], idx) => {
    px(ctx, 0, y, LOGICAL_W, h, lerpHex(palA[idx], palB[idx], blend));
  });

  // Twinkling square pixel stars (fade out naturally at sunrise, return at dusk)
  const starVis = Math.max(0, Math.min(1, (nightness - 0.35) / 0.45));
  for (let i = 0; i < 95; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const sy = Math.floor(rand() * 112);
    const sp = rand() * Math.PI * 2;
    const sz = rand() > 0.85 ? 2 : 1;
    if (starVis > 0.02) {
      const bright = (0.45 + 0.55 * Math.sin(time * 1.4 + sp)) * starVis;
      ctx.fillStyle = `rgba(235, 242, 255, ${bright.toFixed(2)})`;
      ctx.fillRect(sx, sy, sz, sz);
    }
  }

  // Blocky Minecraft Sun arcing across the sky during Day (phase 0.20..0.80)
  if (phase > 0.18 && phase < 0.82) {
    const sunT = (phase - 0.18) / 0.64; // 0 = east horizon, 0.5 = zenith, 1 = west horizon
    const sunX = Math.round(24 + sunT * (LOGICAL_W - 66));
    const sunY = Math.round(126 - Math.sin(sunT * Math.PI) * 108);
    px(ctx, sunX - 10, sunY - 10, 38, 38, 'rgba(255, 232, 130, 0.12)');
    px(ctx, sunX - 4, sunY - 4, 26, 26, 'rgba(255, 240, 165, 0.24)');
    px(ctx, sunX, sunY, 18, 18, '#ffe261');
    px(ctx, sunX + 2, sunY + 2, 14, 14, '#fff8c4');
  }

  // Iconic Blocky Minecraft Moon arcing across the sky during Night (phase 0.72..1.0 or 0.0..0.28)
  if (phase < 0.30 || phase > 0.70) {
    const moonT = phase >= 0.70 ? (phase - 0.70) / 0.60 : (phase + 0.30) / 0.60;
    const mx = Math.round(30 + moonT * (LOGICAL_W - 78));
    const my = Math.round(122 - Math.sin(moonT * Math.PI) * 102);
    px(ctx, mx - 12, my - 12, 42, 42, 'rgba(205, 224, 255, 0.06)');
    px(ctx, mx - 6, my - 6, 30, 30, 'rgba(215, 232, 255, 0.12)');
    px(ctx, mx - 2, my - 2, 22, 22, 'rgba(230, 242, 255, 0.22)');
    px(ctx, mx, my, 18, 18, '#e8effa');
    px(ctx, mx + 2, my + 2, 14, 14, '#f6f9ff');
    px(ctx, mx + 3, my + 4, 4, 3, '#c8d4e8');
    px(ctx, mx + 10, my + 3, 3, 4, '#cfdbee');
    px(ctx, mx + 6, my + 10, 5, 4, '#bcc9df');
    px(ctx, mx + 12, my + 11, 3, 3, '#cfdbee');
  }

  // Slow-drifting Minecraft blocky clouds (brighter white by day, soft translucent at night)
  const cloudDrift = (time * 1.6) % (LOGICAL_W + 60);
  const cloudAlpha = (0.12 + daylight * 0.42).toFixed(2);
  const clouds = [
    { x: 40, y: 18, w: 38, h: 6 },
    { x: 145, y: 32, w: 46, h: 7 },
    { x: 270, y: 42, w: 34, h: 5 },
    { x: 95, y: 58, w: 28, h: 5 },
  ];
  clouds.forEach((c) => {
    const cx = Math.floor(((c.x + cloudDrift) % (LOGICAL_W + 60)) - 40);
    px(ctx, cx, c.y, c.w, c.h, `rgba(240, 246, 255, ${cloudAlpha})`);
    px(ctx, cx + 4, c.y - 2, c.w - 10, 2, `rgba(255, 255, 255, ${(Number(cloudAlpha) * 0.75).toFixed(2)})`);
  });

  // Far & mid voxel mountains (tinted naturally with time of day)
  drawMountainRange(ctx, rand, 146, 12, 46, 18, lerpHex('#121828', '#3c6380', daylight * 0.85));
  drawMountainRange(ctx, rand, 152, 6, 26, 14, lerpHex('#0c111c', '#2a4d52', daylight * 0.85));

  // Silhouetted Pixel Trees on hills
  const treeLeaf = lerpHex('#0d1917', '#26612b', daylight * 0.85);
  const treeLeafHi = lerpHex('#132420', '#337a36', daylight * 0.85);
  const treeXs = [18, 34, 46, 62, 74, 248, 266, 282, 298];
  treeXs.forEach((tx, idx) => {
    const ty = 136 + (idx % 3) * 3;
    px(ctx, tx + 2, ty + 5, 2, 10, lerpHex('#141118', '#422c1b', daylight * 0.8));
    px(ctx, tx, ty, 6, 6, treeLeaf);
    px(ctx, tx + 1, ty - 2, 4, 2, treeLeafHi);
  });

  // Cozy Minecraft Village Houses along the horizon
  const houseWall = lerpHex('#141117', '#5e4633', daylight * 0.78);
  const houseRoof = lerpHex('#1b161d', '#3d2a1d', daylight * 0.78);
  const windowLit = Math.max(0, Math.min(1, (nightness - 0.22) / 0.35));
  const houses = [
    { x: 92, w: 18, h: 15, roof: 5, wins: [[3, 5], [11, 5]] },
    { x: 114, w: 14, h: 12, roof: 4, wins: [[4, 4]] },
    { x: 132, w: 22, h: 18, roof: 6, wins: [[4, 5], [10, 5], [16, 5], [10, 11]] },
    { x: 158, w: 15, h: 24, roof: 5, wins: [[5, 4], [5, 11]] },
    { x: 178, w: 20, h: 15, roof: 5, wins: [[4, 5], [12, 5]] },
    { x: 204, w: 16, h: 13, roof: 4, wins: [[5, 4], [10, 4]] },
  ];
  const groundY = 152;
  houses.forEach((h) => {
    const hy = groundY - h.h;
    px(ctx, h.x, hy, h.w, h.h, houseWall);
    for (let r = 0; r < h.roof; r++) {
      px(ctx, h.x - 1 + r, hy - r - 1, h.w + 2 - r * 2, 1, houseRoof);
    }
    h.wins.forEach(([wx, wy], idx) => {
      if (windowLit > 0.15) {
        const flicker = 0.85 + 0.15 * Math.sin(time * 3.2 + h.x + idx);
        px(ctx, h.x + wx - 1, hy + wy - 1, 5, 5, `rgba(255, 178, 66, ${(0.18 * flicker * windowLit).toFixed(2)})`);
        px(ctx, h.x + wx, hy + wy, 3, 3, lerpHex('#4a5f75', '#ffcf5c', windowLit));
        px(ctx, h.x + wx, hy + wy, 1, 1, lerpHex('#7898b5', '#fff1b8', windowLit));
      } else {
        px(ctx, h.x + wx, hy + wy, 3, 3, '#4a6480');
        px(ctx, h.x + wx, hy + wy, 1, 1, '#8cb8de');
      }
    });
  });

  // Grass tufts, poppies, dandelions & warm torch posts
  const grassA = lerpHex('#1c3b20', '#3d8236', daylight * 0.85);
  const grassB = lerpHex('#244727', '#4da342', daylight * 0.85);
  for (let x = 0; x < LOGICAL_W; x += 2) {
    px(ctx, x, groundY, 2, 3, (x / 2) % 2 === 0 ? grassA : grassB);
    if (rand() > 0.65) {
      px(ctx, x, groundY - 2, 1, 2, grassB);
    }
    if (rand() > 0.94) {
      px(ctx, x, groundY - 3, 2, 2, rand() > 0.4 ? '#d13636' : '#f2cf3d');
      px(ctx, x, groundY - 1, 1, 1, grassA);
    }
  }
  [84, 154, 228].forEach((tx) => {
    const f = 0.78 + 0.22 * Math.sin(time * 5 + tx);
    if (windowLit > 0.15) {
      px(ctx, tx - 5, groundY - 10, 11, 11, `rgba(255, 165, 54, ${(0.2 * f * windowLit).toFixed(2)})`);
    }
    px(ctx, tx, groundY - 5, 1, 5, '#593b25');
    px(ctx, tx, groundY - 6, 1, 2, '#ffcf4d');
  });

  // Textured Minecraft dirt + stone ground strip
  for (let y = groundY + 3; y < LOGICAL_H; y += 2) {
    for (let x = 0; x < LOGICAL_W; x += 2) {
      const r = rand();
      const baseCol =
        y > groundY + 14 && r > 0.75
          ? '#32323a'
          : r > 0.72
            ? '#3b281c'
            : r > 0.35
              ? '#2e1f16'
              : '#241811';
      px(ctx, x, y, 2, 2, daylight > 0.2 ? lerpHex(baseCol, '#59402e', daylight * 0.45) : baseCol);
    }
  }
}

// =========================================================
// 1B. SNOWY PEAKS — Arctic Aurora, Snowcapped Mountains, Igloo & Snowfall
// =========================================================
function renderSnowyPeaks(ctx, time) {
  const rand = mulberry32(77331);

  // Crisp arctic night-twilight sky bands
  const skyBands = [
    [0, 32, '#081326'],
    [32, 34, '#0e1f3a'],
    [66, 32, '#163054'],
    [98, 28, '#20426e'],
    [126, 26, '#2d5785'],
  ];
  skyBands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Subtle shimmering pixel Aurora Borealis ribbon
  for (let x = 0; x < LOGICAL_W; x += 4) {
    const wave = Math.round(Math.sin(time * 0.45 + x * 0.03) * 7);
    const ay = 26 + wave;
    px(ctx, x, ay, 4, 8, 'rgba(92, 240, 210, 0.10)');
    px(ctx, x, ay + 2, 4, 4, 'rgba(130, 255, 224, 0.14)');
  }

  // Twinkling stars
  for (let i = 0; i < 65; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const sy = Math.floor(rand() * 88);
    const bright = 0.4 + 0.55 * Math.sin(time * 1.2 + i);
    ctx.fillStyle = `rgba(232, 246, 255, ${bright.toFixed(2)})`;
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Organic, Asymmetric Minecraft Alpine Mountain Ridges (2 depth layers, zero triangle symmetry!)
  const groundY = 152;
  // Layer 1: Distant misty blue-slate peaks
  drawMountainRange(ctx, rand, groundY, 26, 78, 12, '#162945');

  // Layer 2: Closer rugged snow-capped alpine range with natural crags & uneven snowline
  const ridgePoints = [
    [0, 48], [18, 66], [34, 58], [56, 84], [74, 72], [92, 42],
    [116, 56], [134, 46], [156, 30], [182, 44], [204, 68],
    [222, 54], [244, 78], [268, 62], [286, 88], [306, 70], [320, 56],
  ];
  for (let s = 0; s < ridgePoints.length - 1; s++) {
    const [x0, h0] = ridgePoints[s];
    const [x1, h1] = ridgePoints[s + 1];
    const span = x1 - x0;
    const isSunlitSlope = h1 > h0; // Left-facing slopes catch moon/aurora light!
    for (let x = x0; x < x1; x += 2) {
      const t = (x - x0) / span;
      const jitter = Math.round((rand() - 0.5) * 4);
      const colH = Math.max(18, Math.round(h0 + (h1 - h0) * t + jitter));
      const topY = groundY - colH;
      // Rocky slate base
      px(ctx, x, topY, 2, colH, isSunlitSlope ? '#2a4669' : '#1b304d');
      // Natural jagged snowcap (thicker on higher peaks & sunlit ridges)
      const snowDepth = Math.max(4, Math.round(colH * (0.28 + rand() * 0.14)));
      px(ctx, x, topY, 2, snowDepth, isSunlitSlope ? '#eef7ff' : '#c6e0f7');
      // Crisp rocky cliff shadow speckles below snowline
      if (colH > 46 && rand() > 0.55) {
        px(ctx, x, topY + snowDepth + 4, 2, 4, '#14243b');
      }
    }
  }

  // Frosted Minecraft Spruce Pine Trees with twinkling Christmas ornaments & golden star toppers!
  const ornamentColors = ['#ff3b4e', '#ffd447', '#3ee8ff', '#ff70d9', '#6eff7a'];
  [22, 38, 66, 244, 266, 294].forEach((tx, idx) => {
    const ty = 132 + (idx % 2) * 4;
    px(ctx, tx + 3, ty + 12, 2, 8, '#2b2019');
    px(ctx, tx, ty + 8, 8, 4, '#18382c');
    px(ctx, tx + 1, ty + 4, 6, 4, '#1d4536');
    px(ctx, tx + 2, ty, 4, 4, '#245442');
    // Snow dusted on pine branches
    px(ctx, tx + 2, ty, 4, 1, '#e8f5ff');
    px(ctx, tx + 1, ty + 4, 6, 1, '#d4ecff');
    px(ctx, tx, ty + 8, 8, 1, '#c4e3fa');
    // Glowing golden star topper on the taller trees
    const starGlow = Math.sin(time * 2.4 + idx) > -0.2;
    px(ctx, tx + 3, ty - 2, 2, 2, starGlow ? '#ffe866' : '#f5b942');
    // Twinkling pixel Christmas ornaments (red, gold, cyan, pink, green)
    const phase = Math.floor(time * 1.8 + idx);
    const c1 = ornamentColors[(phase + idx) % ornamentColors.length];
    const c2 = ornamentColors[(phase + idx + 2) % ornamentColors.length];
    const c3 = ornamentColors[(phase + idx + 4) % ornamentColors.length];
    px(ctx, tx + 2, ty + 2, 1, 1, c1);
    px(ctx, tx + 5, ty + 6, 1, 1, c2);
    px(ctx, tx + 2, ty + 6, 1, 1, c3);
    px(ctx, tx + 1, ty + 10, 1, 1, c2);
    px(ctx, tx + 6, ty + 10, 1, 1, c1);
    px(ctx, tx + 4, ty + 10, 1, 1, '#fff6c2');
  });

  // Tiny cozy Snow Igloo with glowing warm lantern window
  const ix = 94;
  const iy = groundY - 12;
  px(ctx, ix + 3, iy, 16, 4, '#eef7ff');
  px(ctx, ix, iy + 4, 22, 8, '#d9eefc');
  px(ctx, ix + 8, iy + 6, 5, 6, '#30435c'); // Entrance
  px(ctx, ix + 9, iy + 7, 3, 3, '#ffcf5c'); // Warm torchlight inside

  // Gently falling pixel snowflakes
  for (let i = 0; i < 48; i++) {
    const baseX = Math.floor(rand() * LOGICAL_W);
    const sx = Math.floor((baseX + Math.sin(time * 0.8 + i) * 4 + LOGICAL_W) % LOGICAL_W);
    const sy = Math.floor(((rand() * 155) + time * (4 + rand() * 4)) % 156);
    const sz = i % 5 === 0 ? 2 : 1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(195, 232, 255, 0.65)';
    ctx.fillRect(sx, sy, sz, sz);
  }

  // Snow & Packed Ice Ground Strip (cached once — zero per-frame pixel loops!)
  drawCachedLayer(ctx, 'snow_ground', (gCtx) => {
    const gRand = mulberry32(77339);
    for (let y = groundY; y < LOGICAL_H; y += 2) {
      for (let x = 0; x < LOGICAL_W; x += 2) {
        const r = gRand();
        const col =
          y < groundY + 5
            ? (r > 0.35 ? '#e8f5ff' : '#cfe7fa')
            : y < groundY + 12
              ? (r > 0.5 ? '#8fc3e8' : '#74aed9')
              : r > 0.5
                ? '#3d5d80'
                : '#2b4461';
        px(gCtx, x, y, 2, 2, col);
      }
    }
  });
}

// =========================================================
// 1C. OCEAN — Underwater Ocean Monument, Coral Reef, Kelp & Bubbles
// =========================================================
function renderOcean(ctx, time) {
  const rand = mulberry32(88421);

  // Underwater depth gradient bands
  const bands = [
    [0, 28, '#0f4e6e'],
    [28, 34, '#0b3c57'],
    [62, 36, '#082e45'],
    [98, 34, '#062236'],
    [132, 24, '#051a2b'],
  ];
  bands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Soft diagonal underwater sunbeams from surface
  [44, 128, 224].forEach((bx, idx) => {
    const sway = Math.round(Math.sin(time * 0.4 + idx) * 4);
    for (let y = 0; y < 130; y += 4) {
      const rx = bx + sway + Math.round(y * 0.22);
      px(ctx, rx, y, 16, 4, 'rgba(130, 238, 255, 0.045)');
      px(ctx, rx + 4, y, 8, 4, 'rgba(170, 248, 255, 0.04)');
    }
  });

  // Distant Ocean Monument (Prismarine Temple + glowing Sea Lanterns)
  const mx = 178;
  const groundY = 152;
  // Stepped Prismarine pyramid
  px(ctx, mx, groundY - 22, 86, 22, '#1e5457');
  px(ctx, mx + 10, groundY - 36, 66, 14, '#246366');
  px(ctx, mx + 22, groundY - 48, 42, 12, '#2c7575');
  px(ctx, mx + 34, groundY - 56, 18, 8, '#368785');
  // Entrance archway + Sea Lantern lights
  px(ctx, mx + 38, groundY - 16, 10, 16, '#09222b');
  [
    [mx + 6, groundY - 16],
    [mx + 76, groundY - 16],
    [mx + 18, groundY - 30],
    [mx + 64, groundY - 30],
    [mx + 41, groundY - 42],
  ].forEach(([lx, ly]) => {
    px(ctx, lx - 1, ly - 1, 6, 6, 'rgba(140, 255, 245, 0.22)');
    px(ctx, lx, ly, 4, 4, '#9efcf4');
    px(ctx, lx + 1, ly + 1, 2, 2, '#e8ffff');
  });

  // Swaying underwater Kelp stalks
  [18, 30, 48, 88, 276, 294, 308].forEach((kx, idx) => {
    const kh = 34 + (idx % 3) * 18;
    for (let y = 0; y < kh; y += 4) {
      const sway = Math.round(Math.sin(time * 1.1 + y * 0.09 + idx) * 1.5);
      px(ctx, kx + sway, groundY - y - 4, 3, 4, y % 8 === 0 ? '#2b8042' : '#1f6333');
    }
  });

  // Cute Tropical Fish swimming across the reef
  [
    { baseX: 70, y: 78, speed: 5, col: '#ff8c38', fin: '#ffffff' },
    { baseX: 210, y: 64, speed: -4, col: '#ffe04d', fin: '#48e8dc' },
    { baseX: 130, y: 98, speed: 3.5, col: '#ff66a3', fin: '#ffe8f0' },
  ].forEach((f) => {
    const fx = Math.floor(((f.baseX + time * f.speed) % LOGICAL_W + LOGICAL_W) % LOGICAL_W);
    const dir = f.speed >= 0 ? 1 : -1;
    px(ctx, fx, f.y, 5, 3, f.col);
    px(ctx, dir > 0 ? fx - 2 : fx + 5, f.y, 2, 3, f.fin);
    px(ctx, dir > 0 ? fx + 3 : fx + 1, f.y + 1, 1, 1, '#0b1824');
  });

  // Rising Bubble Columns
  for (let i = 0; i < 36; i++) {
    const bx = Math.floor(rand() * LOGICAL_W);
    const by = Math.floor(150 - (((rand() * 145) + time * (5 + rand() * 5)) % 148));
    const sz = i % 4 === 0 ? 2 : 1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 248, 255, 0.55)' : 'rgba(110, 224, 245, 0.38)';
    ctx.fillRect(bx, by, sz, sz);
  }

  // Colorful Coral Reef clusters along the sandy ocean floor
  [
    { x: 56, c1: '#e84a8a', c2: '#ff85b8' },
    { x: 112, c1: '#e6b82e', c2: '#ffe66d' },
    { x: 146, c1: '#9c4ce8', c2: '#d494ff' },
    { x: 254, c1: '#e8564a', c2: '#ff9085' },
  ].forEach((c) => {
    px(ctx, c.x, groundY - 6, 8, 6, c.c1);
    px(ctx, c.x + 1, groundY - 9, 2, 3, c.c2);
    px(ctx, c.x + 5, groundY - 8, 2, 2, c.c2);
  });

  // Sandy & Prismarine Ocean Floor (cached once!)
  drawCachedLayer(ctx, 'ocean_ground', (gCtx) => {
    const gRand = mulberry32(88429);
    for (let y = groundY; y < LOGICAL_H; y += 2) {
      for (let x = 0; x < LOGICAL_W; x += 2) {
        const r = gRand();
        const col =
          y < groundY + 6
            ? (r > 0.45 ? '#b8a874' : '#9c8d5e')
            : r > 0.55
              ? '#526b6e'
              : '#334d52';
        px(gCtx, x, y, 2, 2, col);
      }
    }
  });
}

// =========================================================
// 2. LUSH CAVES — Glow Berries, Moss Arches & Floating Spores
// =========================================================
function renderLushCaves(ctx, time) {
  const rand = mulberry32(42191);

  // Warm emerald-teal cavern atmosphere
  const bands = [
    [0, 32, '#071412'],
    [32, 36, '#0b1e1a'],
    [68, 38, '#102923'],
    [106, 36, '#15342b'],
    [142, 38, '#0e241f'],
  ];
  bands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Far cavern silhouettes
  drawMountainRange(ctx, rand, 150, 14, 42, 16, '#0c201b');

  // Ceiling moss & deepslate stalactite arch
  for (let x = 0; x < LOGICAL_W; x += 4) {
    const edgeFactor = Math.pow(Math.abs(x - LOGICAL_W / 2) / (LOGICAL_W / 2), 1.6);
    const ceilH = Math.round(10 + edgeFactor * 44 + rand() * 8);
    px(ctx, x, 0, 4, ceilH, '#16241f');
    px(ctx, x, ceilH - 3, 4, 3, '#2d5c2e');
    px(ctx, x, ceilH, 4, 2, '#3d7a36');
  }

  // Hanging Cave Vines with glowing amber Glow Berries
  const vines = [
    { x: 24, len: 58, berries: [22, 42, 54] },
    { x: 52, len: 42, berries: [18, 36] },
    { x: 86, len: 30, berries: [24] },
    { x: 122, len: 24, berries: [16] },
    { x: 196, len: 26, berries: [20] },
    { x: 234, len: 46, berries: [20, 38] },
    { x: 268, len: 64, berries: [24, 44, 58] },
    { x: 298, len: 50, berries: [28, 46] },
  ];
  vines.forEach((v) => {
    const sway = Math.round(Math.sin(time * 1.1 + v.x * 0.1) * 1);
    for (let y = 12; y < v.len + 12; y += 2) {
      const sx = v.x + (y > 32 ? sway : 0);
      px(ctx, sx, y, 2, 2, y % 4 === 0 ? '#3b7d34' : '#2a5e27');
    }
    v.berries.forEach((by) => {
      const bx = v.x + (by > 20 ? sway : 0);
      const pulse = 0.82 + 0.18 * Math.sin(time * 2.0 + bx + by);
      // Warm golden-amber Glow Berry aura + cute plump Minecraft berry cluster!
      px(ctx, bx - 9, by + 3, 20, 20, `rgba(255, 185, 58, ${(0.11 * pulse).toFixed(2)})`);
      px(ctx, bx - 5, by + 7, 12, 12, `rgba(255, 212, 92, ${(0.25 * pulse).toFixed(2)})`);
      // Vine leaf bud above berry
      px(ctx, bx - 2, by + 9, 6, 2, '#4ba340');
      // Plump twin Glow Berries (rich orange-gold + bright creamy-yellow core!)
      px(ctx, bx - 2, by + 11, 4, 4, '#f29524');
      px(ctx, bx - 1, by + 11, 3, 3, '#ffd24d');
      px(ctx, bx, by + 12, 1, 1, '#fff9cc');
      px(ctx, bx + 2, by + 13, 3, 3, '#f29524');
      px(ctx, bx + 2, by + 13, 2, 2, '#ffe066');
      px(ctx, bx + 3, by + 14, 1, 1, '#fff9cc');
    });
  });

  // Pink Spore Blossoms on ceiling
  [70, 250].forEach((bx) => {
    px(ctx, bx - 3, 18, 8, 3, '#3c8036');
    px(ctx, bx - 2, 21, 6, 3, '#d95b96');
    px(ctx, bx - 1, 22, 4, 2, '#ff9ec9');
  });

  // Floating Spore Particles
  for (let i = 0; i < 42; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const baseY = Math.floor(rand() * 140) + 14;
    const sy = Math.floor(((baseY + time * (3 + rand() * 3)) % 145) + 10);
    const alpha = 0.35 + 0.45 * Math.sin(time * 2 + i);
    ctx.fillStyle = i % 4 === 0
      ? `rgba(255, 224, 128, ${alpha.toFixed(2)})`
      : `rgba(130, 245, 160, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Terraced Moss Ground & Turquoise Clay Pools (cached once!)
  const groundY = 152;
  drawCachedLayer(ctx, 'lush_ground', (gCtx) => {
    const gRand = mulberry32(42199);
    for (let x = 0; x < LOGICAL_W; x += 2) {
      const isPool = (x > 96 && x < 146) || (x > 184 && x < 228);
      if (isPool) {
        px(gCtx, x, groundY + 1, 2, 4, (x / 2) % 3 === 0 ? '#4ecdc4' : '#2d9399');
        px(gCtx, x, groundY + 5, 2, 23, '#576870');
      } else {
        px(gCtx, x, groundY, 2, 4, (x / 2) % 2 === 0 ? '#4c8f38' : '#3a752c');
        if (gRand() > 0.91) {
          px(gCtx, x - 1, groundY - 3, 4, 3, '#3a752c');
          px(gCtx, x, groundY - 2, 2, 1, '#e868b0');
        }
        for (let y = groundY + 4; y < LOGICAL_H; y += 2) {
          const r = gRand();
          px(gCtx, x, y, 2, 2, r > 0.65 ? '#26382b' : r > 0.3 ? '#1c2b22' : '#142019');
        }
      }
    }
  });

  // Authentic Minecraft Side-Profile Axolotl (flat salamander head, side-flared gills, long flat tail)
  // + 1 Adult Pink Lucy Axolotl & 1 tiny Baby Axolotl swimming together!
  const drawAxolotl = (ax, ay, dir, isBaby, bodyCol, bellyCol, gillCol, tailCol) => {
    const bob = Math.round(Math.sin(time * 1.4 + ax * 0.12) * 1);
    const wag = Math.round(Math.sin(time * 2.6 + ax * 0.2) * 1);
    const y = ay + bob;

    if (isBaby) {
      // Clear, unmistakable cute Baby Minecraft Axolotl (big blocky head, bright side gills, compact body & wagging tail)
      const hx = dir > 0 ? ax + 4 : ax - 4;
      // Wagging tail
      px(ctx, dir > 0 ? ax - 4 : ax + 5, y + 1 + wag, 4, 2, tailCol);
      px(ctx, dir > 0 ? ax - 3 : ax + 5, y + wag, 3, 1, gillCol);
      // Compact baby body + pale belly + tiny legs
      px(ctx, ax, y + 1, 5, 2, bodyCol);
      px(ctx, ax + 1, y + 2, 3, 1, bellyCol);
      px(ctx, ax + 1, y + 3, 1, 1, gillCol);
      px(ctx, ax + 3, y + 3, 1, 1, gillCol);
      // Proportionally big flat baby head + bright horizontal side gills + dark eye
      px(ctx, hx, y, 5, 3, bodyCol);
      px(ctx, hx + 1, y + 2, 3, 1, bellyCol);
      const gx = dir > 0 ? hx - 2 : hx + 5;
      px(ctx, gx, y, 2, 1, gillCol);
      px(ctx, gx, y + 2, 2, 1, gillCol);
      px(ctx, dir > 0 ? gx - 1 : gx + 1, y + 1, 2, 1, gillCol);
      px(ctx, dir > 0 ? hx + 3 : hx + 1, y + 1, 1, 1, '#1c1024'); // Eye
      return;
    }

    // Adult Minecraft Axolotl (long low-slung flat salamander silhouette)
    if (dir > 0) {
      // Long flat swimming tail + thin dorsal ridge
      px(ctx, ax - 8, y + 1 + wag, 4, 2, tailCol);
      px(ctx, ax - 4, y + 1, 4, 2, tailCol);
      px(ctx, ax - 6, y + wag, 5, 1, gillCol);
    } else {
      px(ctx, ax + 12, y + 1 + wag, 4, 2, tailCol);
      px(ctx, ax + 8, y + 1, 4, 2, tailCol);
      px(ctx, ax + 9, y + wag, 5, 1, gillCol);
    }

    // Long flat body + pale belly + tiny legs
    px(ctx, ax, y + 1, 8, 3, bodyCol);
    px(ctx, ax + 1, y + 3, 6, 1, bellyCol);
    const leg = Math.sin(time * 2.2 + ax) > 0 ? 1 : 0;
    px(ctx, ax + 1, y + 4, 2, 1, gillCol);
    px(ctx, ax + 5 + leg, y + 4, 2, 1, gillCol);

    // Flat wide Minecraft Axolotl head (NO upward ears — gills flare horizontally behind head!)
    const hx = dir > 0 ? ax + 7 : ax - 5;
    px(ctx, hx, y, 6, 4, bodyCol);
    px(ctx, hx + 1, y + 3, 4, 1, bellyCol);
    // Horizontal side-flared feathery gills behind the cheek
    const gx = dir > 0 ? hx - 2 : hx + 6;
    px(ctx, gx, y, 2, 1, gillCol);
    px(ctx, gx, y + 2, 2, 1, gillCol);
    px(ctx, dir > 0 ? gx - 1 : gx + 2, y + 1, 2, 1, gillCol);
    // Iconic wide-set black eye near snout
    px(ctx, dir > 0 ? hx + 4 : hx + 1, y + 1, 1, 1, '#1c1024');
  };

  // Adult Pink Lucy Axolotl swimming in the left clay pool
  const pinkX = 118 + Math.round(Math.sin(time * 0.32) * 10);
  const pinkDir = Math.cos(time * 0.32) >= 0 ? 1 : -1;
  drawAxolotl(pinkX, groundY - 3, pinkDir, false, '#f9b8d4', '#ffe3f0', '#e85d9c', '#f59dc4');

  // Tiny Baby Golden Axolotl swimming separately in the right clay pool!
  const babyX = 204 + Math.round(Math.sin(time * 0.38 + 2.1) * 10);
  const babyDir = Math.cos(time * 0.38 + 2.1) >= 0 ? 1 : -1;
  drawAxolotl(babyX, groundY - 2, babyDir, true, '#ffe066', '#fff3b8', '#f59e1d', '#ffd147');
}

// =========================================================
// 3. DEEP DARK — Ancient City Portal, Sculk Veins & Soul Lanterns
// =========================================================
function renderDeepDark(ctx, time) {
  const rand = mulberry32(90013);

  // Abyssal deepslate cave sky
  const bands = [
    [0, 45, '#04070e'],
    [45, 45, '#070e18'],
    [90, 45, '#0a1624'],
    [135, 45, '#06101a'],
  ];
  bands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Distant Ancient City Reinforced Deepslate Portal Silhouette (centered behind stand)
  const portalX = 112;
  const portalY = 58;
  const portalW = 96;
  const portalH = 74;
  // Faint sculk aura inside portal
  px(ctx, portalX + 10, portalY + 10, portalW - 20, portalH - 14, 'rgba(18, 178, 186, 0.08)');
  px(ctx, portalX + 20, portalY + 18, portalW - 40, portalH - 30, 'rgba(41, 242, 230, 0.09)');
  // Reinforced deepslate frame
  px(ctx, portalX, portalY, portalW, 10, '#131924');
  px(ctx, portalX, portalY, 10, portalH, '#131924');
  px(ctx, portalX + portalW - 10, portalY, 10, portalH, '#131924');
  // Warden-head frame pixel accents
  px(ctx, portalX + 4, portalY + 2, portalW - 8, 2, '#1f2b3b');

  // Towering ruined Ancient City pillars left & right
  const pillars = [
    { x: 14, w: 22, y: 12 },
    { x: 54, w: 16, y: 38 },
    { x: 250, w: 16, y: 34 },
    { x: 282, w: 24, y: 10 },
  ];
  pillars.forEach((p) => {
    px(ctx, p.x, p.y, p.w, LOGICAL_H - p.y, '#0e131c');
    px(ctx, p.x + 2, p.y + 4, 2, LOGICAL_H - p.y, '#171f2e');
    // Chiseled deepslate bands
    for (let y = p.y + 12; y < 148; y += 16) {
      px(ctx, p.x, y, p.w, 2, '#1c2638');
    }
  });

  // Hanging Soul Lanterns (iconic cyan glow)
  [44, 86, 234, 274].forEach((lx, idx) => {
    const ly = 44 + (idx % 2) * 18;
    const pulse = 0.82 + 0.18 * Math.sin(time * 2.0 + lx);
    px(ctx, lx, 0, 1, ly, '#2a3342');
    px(ctx, lx - 8, ly - 4, 17, 17, `rgba(41, 242, 230, ${(0.12 * pulse).toFixed(2)})`);
    px(ctx, lx - 4, ly, 9, 9, `rgba(74, 252, 242, ${(0.28 * pulse).toFixed(2)})`);
    px(ctx, lx - 2, ly + 1, 5, 6, '#1a2230');
    px(ctx, lx - 1, ly + 2, 3, 4, '#56f7f0');
    px(ctx, lx, ly + 3, 1, 2, '#d6ffff');
  });

  // Bioluminescent drifting sculk spores
  for (let i = 0; i < 36; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const sy = Math.floor(rand() * 142) + 8;
    const pulse = 0.25 + 0.65 * Math.abs(Math.sin(time * 1.6 + i * 0.9));
    ctx.fillStyle = `rgba(38, 224, 218, ${pulse.toFixed(2)})`;
    ctx.fillRect(sx, sy, rand() > 0.75 ? 2 : 1, rand() > 0.75 ? 2 : 1);
  }

  // Deep Dark Sculk + Deepslate Floor with pulsing cyan veins
  const groundY = 152;
  for (let y = groundY; y < LOGICAL_H; y += 2) {
    for (let x = 0; x < LOGICAL_W; x += 2) {
      const r = rand();
      let col = r > 0.6 ? '#141a24' : '#0d121a';
      if (y <= groundY + 6 && r > 0.74) {
        col = '#06333d';
      }
      if (r > 0.94) {
        const glow = 0.55 + 0.45 * Math.sin(time * 2.4 + x * 0.2);
        col = glow > 0.75 ? '#36f5eb' : '#12a8ad';
      }
      px(ctx, x, y, 2, 2, col);
    }
  }
}

// =========================================================
// 4. NETHER — Fortress Arches, Basalt Spires & Lava Lake
// =========================================================
function renderNether(ctx, time) {
  const rand = mulberry32(66613);

  const bands = [
    [0, 34, '#180507'],
    [34, 34, '#2a090b'],
    [68, 34, '#42100e'],
    [102, 28, '#5e1a10'],
    [130, 22, '#852812'],
  ];
  bands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Jagged Basalt & Netherrack silhouettes
  drawMountainRange(ctx, rand, 148, 14, 48, 16, '#240b0e');

  // Nether Fortress Bridge & Pillars
  const bridgeY = 112;
  px(ctx, 0, bridgeY, LOGICAL_W, 8, '#1f0b10');
  for (let x = 0; x < LOGICAL_W; x += 8) {
    px(ctx, x, bridgeY - 3, 4, 3, '#2b1016'); // crenellations
  }
  [36, 98, 218, 276].forEach((pxX) => {
    px(ctx, pxX, bridgeY + 8, 12, 46, '#1a090d');
    px(ctx, pxX + 2, bridgeY + 10, 2, 42, '#2d1118');
  });

  // Rising glowing ember sparks (gentle slow drift)
  for (let i = 0; i < 40; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const sy = Math.floor(150 - (((rand() * 140) + time * (2 + rand() * 3)) % 145));
    const col = i % 3 === 0 ? '#ffe066' : i % 2 === 0 ? '#ff8c2b' : '#ff4522';
    px(ctx, sx, sy, 2, 2, col);
  }

  // Molten Lava Lake along the bottom (slow thick viscous flow)
  const lavaY = 152;
  for (let y = lavaY; y < LOGICAL_H; y += 2) {
    for (let x = 0; x < LOGICAL_W; x += 4) {
      const wave = Math.sin(time * 0.35 + x * 0.08 + y * 0.3);
      const col =
        wave > 0.65
          ? '#ffe066'
          : wave > 0.2
            ? '#ff8c1a'
            : wave > -0.35
              ? '#d94414'
              : '#9e230d';
      px(ctx, x, y, 4, 2, col);
    }
  }
}

// =========================================================
// 5. END — Obsidian Pillars, End Crystals & Void Sky
// =========================================================
function renderEnd(ctx, time) {
  const rand = mulberry32(314159);

  const bands = [
    [0, 44, '#07040f'],
    [44, 44, '#0e071c'],
    [88, 42, '#170b2b'],
    [130, 26, '#21103b'],
  ];
  bands.forEach(([y, h, c]) => px(ctx, 0, y, LOGICAL_W, h, c));

  // Void stars
  for (let i = 0; i < 70; i++) {
    const sx = Math.floor(rand() * LOGICAL_W);
    const sy = Math.floor(rand() * 124);
    const alpha = 0.28 + 0.52 * Math.sin(time * 1.3 + i);
    ctx.fillStyle = i % 3 === 0
      ? `rgba(216, 155, 255, ${alpha.toFixed(2)})`
      : `rgba(180, 240, 255, ${(alpha * 0.7).toFixed(2)})`;
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Compact, well-proportioned distant Minecraft End City + Floating End Ship
  // Floating End Stone island base (right-background horizon)
  px(ctx, 198, 118, 56, 4, '#d9d3a3');
  px(ctx, 204, 122, 44, 4, '#bfb888');
  px(ctx, 212, 126, 28, 3, '#968f66');

  // 1. Base Entrance Chamber
  px(ctx, 216, 104, 20, 14, '#cfc99b');
  px(ctx, 216, 104, 3, 14, '#9c6ba8');
  px(ctx, 233, 104, 3, 14, '#9c6ba8');
  px(ctx, 216, 102, 20, 2, '#b885c7');
  px(ctx, 223, 110, 6, 8, '#1f0e2b');
  px(ctx, 221, 110, 2, 3, '#fff8d6');
  px(ctx, 229, 110, 2, 3, '#fff8d6');

  // 2. Narrow Middle Shaft
  px(ctx, 221, 86, 10, 16, '#cfc99b');
  px(ctx, 221, 86, 2, 16, '#9c6ba8');
  px(ctx, 229, 86, 2, 16, '#9c6ba8');
  px(ctx, 223, 92, 6, 2, '#875794');
  px(ctx, 225, 95, 2, 3, '#fff5bd');

  // 3. Stepped Upper "Fat Tower" Overhang Chamber + Pagoda Roof
  px(ctx, 214, 72, 24, 14, '#cfc99b');
  px(ctx, 214, 72, 3, 14, '#9c6ba8');
  px(ctx, 235, 72, 3, 14, '#9c6ba8');
  px(ctx, 214, 84, 24, 2, '#875794');
  px(ctx, 212, 70, 28, 2, '#b885c7');
  px(ctx, 216, 66, 20, 4, '#9c6ba8');
  px(ctx, 220, 63, 12, 3, '#b885c7');
  px(ctx, 225, 59, 2, 4, '#fff8d6'); // Top End Rod spire
  // Windows & Magenta Banners
  px(ctx, 220, 76, 3, 4, '#2b143b');
  px(ctx, 221, 77, 1, 2, '#fff5bd');
  px(ctx, 229, 76, 3, 4, '#2b143b');
  px(ctx, 230, 77, 1, 2, '#fff5bd');
  px(ctx, 215, 73, 2, 6, '#d93bc6');
  px(ctx, 235, 73, 2, 6, '#d93bc6');

  // 4. Purpur Bridge + Left Watchtower
  px(ctx, 204, 92, 17, 3, '#9c6ba8');
  px(ctx, 204, 91, 17, 1, '#cfc99b');
  px(ctx, 198, 79, 10, 17, '#cfc99b');
  px(ctx, 198, 79, 2, 17, '#9c6ba8');
  px(ctx, 206, 79, 2, 17, '#9c6ba8');
  px(ctx, 197, 77, 12, 2, '#b885c7');
  px(ctx, 200, 74, 6, 3, '#875794');
  px(ctx, 202, 83, 2, 3, '#fff5bd');

  // 5. Compact Floating End Ship hovering nearby
  const shipBob = Math.round(Math.sin(time * 1.1) * 1);
  const sy = 68 + shipBob;
  px(ctx, 146, sy + 6, 24, 4, '#875794');
  px(ctx, 148, sy + 5, 20, 1, '#cfc99b');
  px(ctx, 150, sy + 10, 16, 2, '#633c6e');
  px(ctx, 142, sy + 5, 4, 3, '#1c1824'); // Dragon head prow
  px(ctx, 143, sy + 6, 1, 1, '#e84aff'); // Glowing dragon eye
  px(ctx, 164, sy + 2, 7, 4, '#9c6ba8'); // Stern cabin
  px(ctx, 166, sy + 3, 3, 2, '#fff5bd');
  px(ctx, 156, sy - 6, 2, 11, '#cfc99b'); // Mast
  px(ctx, 151, sy - 4, 12, 5, '#b885c7'); // Purpur sail
  px(ctx, 153, sy - 3, 8, 3, '#d6a0e6');

  // Iconic Obsidian Pillars + pulsing Magenta End Crystals
  const pillars = [
    { x: 26, w: 14, h: 74 },
    { x: 64, w: 16, h: 96 },
    { x: 256, w: 16, h: 88 },
    { x: 288, w: 12, h: 66 },
  ];
  const groundY = 152;
  pillars.forEach((p, idx) => {
    const py = groundY - p.h;
    px(ctx, p.x, py, p.w, p.h, '#0e0917');
    px(ctx, p.x + 2, py + 2, 2, p.h - 2, '#1c122e');
    // End Crystal bobbing above pillar
    const bob = Math.round(Math.sin(time * 2.5 + idx) * 2);
    const cx = p.x + Math.floor(p.w / 2);
    const cy = py - 8 + bob;
    px(ctx, cx - 7, cy - 7, 15, 15, 'rgba(220, 74, 255, 0.16)');
    px(ctx, cx - 3, cy - 3, 7, 7, '#d957ff');
    px(ctx, cx - 1, cy - 1, 3, 3, '#ffd4ff');
  });

  // End Stone terrain floor (cached once!)
  drawCachedLayer(ctx, 'end_ground', (gCtx) => {
    const gRand = mulberry32(314169);
    for (let y = groundY; y < LOGICAL_H; y += 2) {
      for (let x = 0; x < LOGICAL_W; x += 2) {
        const r = gRand();
        const col =
          y < groundY + 4
            ? (r > 0.5 ? '#c7c191' : '#b3ad7f')
            : r > 0.65
              ? '#8c8660'
              : r > 0.3
                ? '#6e694a'
                : '#4a4632';
        px(gCtx, x, y, 2, 2, col);
      }
    }
  });
}

/**
 * Draws the requested Minecraft pixel-art biome onto any target 2D canvas context
 * (scaled cleanly with nearest-neighbor crisp pixels to fill `width x height`).
 */
export function drawBiomeBackdrop(targetCtx, envId, width, height, time = 0) {
  if (!drawBiomeBackdrop._offscreen) {
    const off = document.createElement('canvas');
    off.width = LOGICAL_W;
    off.height = LOGICAL_H;
    drawBiomeBackdrop._offscreen = off;
    drawBiomeBackdrop._offCtx = off.getContext('2d');
  }
  const off = drawBiomeBackdrop._offscreen;
  const oCtx = drawBiomeBackdrop._offCtx;
  oCtx.imageSmoothingEnabled = false;

  if (envId === 'snow') {
    renderSnowyPeaks(oCtx, time);
  } else if (envId === 'ocean') {
    renderOcean(oCtx, time);
  } else if (envId === 'lush') {
    renderLushCaves(oCtx, time);
  } else if (envId === 'deepdark') {
    renderDeepDark(oCtx, time);
  } else if (envId === 'nether') {
    renderNether(oCtx, time);
  } else if (envId === 'end') {
    renderEnd(oCtx, time);
  } else {
    renderVillage(oCtx, time);
  }

  targetCtx.save();
  targetCtx.imageSmoothingEnabled = false;
  // Cover-fit preserving crisp aspect ratio so pixel blocks always stay square!
  const scale = Math.max(width / LOGICAL_W, height / LOGICAL_H);
  const drawW = Math.ceil(LOGICAL_W * scale);
  const drawH = Math.ceil(LOGICAL_H * scale);
  const dx = Math.round((width - drawW) / 2);
  const dy = Math.round(height - drawH); // Anchor ground strip cleanly to the bottom!
  targetCtx.drawImage(off, 0, 0, LOGICAL_W, LOGICAL_H, dx, dy, drawW, drawH);
  targetCtx.restore();
}
