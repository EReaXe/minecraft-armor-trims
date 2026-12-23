import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlayerCapes } from '../src/textures/playerCapes.js';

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

test('Keep the OptiFine cape when Minecraft fails and pad its texture', async t => {
  const url = 'https://api.capes.dev/img/abc';
  t.mock.method(globalThis, 'fetch', async path => {
    if (path === url) return new Response();
    if (path.endsWith('/optifine')) return Response.json({ ...empty, exists: true, imageUrl: url });
    return new Response(null, { status: 503 });
  });
  const ctx = { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.createImageBitmap = async () => ({ width: 46, height: 22, close() {} });
  t.after(() => {
    delete globalThis.document;
    delete globalThis.createImageBitmap;
  });
  const result = await loadPlayerCapes('Player', {
    ...profile, cape_texture: 'https://textures.minecraft.net/texture/def',
  });
  assert.equal(result.incomplete, true);
  assert.deepEqual(result.capes.map(c => c.type), ['optifine']);
  const { image, hasWings } = result.capes[0];
  assert.deepEqual([image.width, image.height, hasWings], [64, 32, false]);
});
