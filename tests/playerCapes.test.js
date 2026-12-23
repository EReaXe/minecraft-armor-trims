import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlayerCapes, loadCapeHistory } from '../src/textures/playerCapes.js';
import { capeName } from '../src/data/capeNames.js';

const profile = { username: 'Player', raw_id: 'abc' };
const empty = { type: 'optifine', player: 'abc', exists: false };

test('A profile without capes is a successful lookup', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(empty));
  assert.deepEqual(await loadPlayerCapes('Player', profile), { capes: [], incomplete: false });
});

test('Reject another player’s cape before fetching its image', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    ...empty, player: 'def', exists: true, imageUrl: 'https://api.capes.dev/img/abc',
  }));
  assert.deepEqual(await loadPlayerCapes('Player', profile), { capes: [], incomplete: true });
  assert.equal(fetch.mock.callCount(), 1);
});

function mockCanvas(t) {
  const ctx = { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.createImageBitmap = async () => ({ width: 46, height: 22, close() {} });
  t.after(() => {
    delete globalThis.document;
    delete globalThis.createImageBitmap;
  });
}

test('Name a Mojang Studios cape in both languages', () => {
  const textureId = '9e507afc56359978a3eb3e32367042b853cddd0995d17d0da995662913fb00f7';
  assert.deepEqual(capeName({ textureId }), { name: 'Mojang Studios Pelerini', en: 'Mojang Studios Cape' });
});

test('History excludes duplicates, active textures and other profiles', async t => {
  mockCanvas(t);
  const entry = { type: 'minecraft', player: 'abc', exists: true, imageUrl: 'https://api.capes.dev/img/a' };
  const active = { ...entry, imageUrl: 'https://api.capes.dev/img/b' };
  const other = { ...entry, player: 'def', imageUrl: 'https://api.capes.dev/img/c' };
  const fetch = t.mock.method(globalThis, 'fetch', async url => url.includes('/history/')
    ? Response.json({ history: [entry, entry, active, other] })
    : new Response(url.endsWith('/b') ? '' : 'past'));
  const textureId = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  const result = await loadCapeHistory('abc', [{ textureId }]);
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(result.capes.map(c => [c.id, c.historical]), [[entry.imageUrl, true]]);
});

test('Keep the OptiFine cape when Minecraft fails and pad its texture', async t => {
  mockCanvas(t);
  const url = 'https://api.capes.dev/img/abc';
  t.mock.method(globalThis, 'fetch', async path => {
    if (path === url) return new Response();
    if (path.endsWith('/optifine')) return Response.json({ ...empty, exists: true, imageUrl: url });
    return new Response(null, { status: 503 });
  });
  const result = await loadPlayerCapes('Player', {
    ...profile, cape_texture: 'https://textures.minecraft.net/texture/def',
  });
  assert.equal(result.incomplete, true);
  assert.deepEqual(result.capes.map(c => c.type), ['optifine']);
  const { image, hasWings } = result.capes[0];
  assert.deepEqual([image.width, image.height, hasWings], [64, 32, false]);
});
