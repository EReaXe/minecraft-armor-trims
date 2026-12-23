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

async function makeCape(type, url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error('Cape texture unavailable');
  const image = await createImageBitmap(await response.blob());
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
    return { id: url, type, image: canvas, hasWings };
  } finally {
    image.close();
  }
}
