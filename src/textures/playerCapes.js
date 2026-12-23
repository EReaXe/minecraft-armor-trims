// Only public, currently exposed textures are available without a Minecraft login.
export async function loadPlayerCapes(username, profile) {
  const name = profile?.username || username;
  const results = await Promise.allSettled([
    profile ? loadMojangCape(profile.cape_texture) : lookupCape(name, 'minecraft'),
    lookupCape(name, 'optifine', profile?.raw_id),
  ]);
  return {
    capes: results.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []),
    incomplete: results.some(result => result.status === 'rejected'),
  };
}

async function loadMojangCape(url) {
  if (!url) return null;
  if (!/^https:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]+$/i.test(url)) {
    throw new Error('Unexpected Minecraft texture URL');
  }
  return makeCape('minecraft', url);
}

async function lookupCape(name, type, uuid) {
  const response = await fetch(`https://api.capes.dev/load/${encodeURIComponent(name)}/${type}`, {
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error('Cape lookup failed');
  const data = await response.json();
  if (data.type !== type || (uuid ? data.player !== uuid : data.playerName?.toLowerCase() !== name.toLowerCase())) {
    throw new Error('Cape profile mismatch');
  }
  if (data.exists === false) return null;
  if (!data.exists || !/^https:\/\/api\.capes\.dev\/img\/[a-f0-9]+$/i.test(data.imageUrl)) {
    throw new Error('Unexpected cape image');
  }
  return makeCape(type, data.imageUrl);
}

// History is observational. Never treat an old texture as currently equipped.
export async function loadCapeHistory(uuid, active) {
  const response = await fetch(`https://api.capes.dev/history/${encodeURIComponent(uuid)}/minecraft?limit=500`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Cape history unavailable');
  const { history } = await response.json();
  const urls = new Set();
  for (const entry of history) {
    if (entry.player === uuid && entry.type === 'minecraft' && entry.exists &&
        /^https:\/\/api\.capes\.dev\/img\/[a-f0-9]+$/i.test(entry.imageUrl)) {
      urls.add(entry.imageUrl);
    }
  }
  const seen = new Set(active.map(c => c.textureId));
  const capes = [];
  const candidates = [...urls].slice(0, 24);
  let incomplete = urls.size > candidates.length;
  for (let i = 0; i < candidates.length; i += 4) {
    const batch = await Promise.allSettled(candidates.slice(i, i + 4).map(url => makeCape('minecraft', url)));
    for (const result of batch) {
      if (result.status === 'rejected') {
        incomplete = true;
      } else if (!seen.has(result.value.textureId)) {
        seen.add(result.value.textureId);
        capes.push({ ...result.value, historical: true });
      }
    }
  }
  return { capes, incomplete };
}

async function makeCape(type, url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Cape texture unavailable');
  const blob = await response.blob();
  let textureId = url.split('/').pop();
  if (type === 'minecraft' && url.startsWith('https://api.capes.dev/') && globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    textureId = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  const image = await createImageBitmap(blob);
  try {
    // OptiFine omits the unused padding from the 64 × 32 Minecraft sheet.
    const scale = Math.ceil(Math.max(image.width / 64, image.height / 32));
    if (scale > 32 || image.width < 22 * scale || image.height < 17 * scale) {
      throw new Error('Unsupported cape dimensions');
    }
    const canvas = document.createElement('canvas');
    canvas.width = 64 * scale;
    canvas.height = 32 * scale;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const wing = ctx.getImageData(36 * scale, 2 * scale, 10 * scale, 20 * scale);
    const hasWings = wing.data.some((v, i) => i % 4 === 3 && v > 0);
    return { id: url, textureId, type, image: canvas, hasWings };
  } finally {
    image.close();
  }
}
