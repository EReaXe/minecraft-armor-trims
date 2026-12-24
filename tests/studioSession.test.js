import test from 'node:test';
import assert from 'node:assert/strict';
import { readSession, saveSession } from '../src/utils/studioSession.js';

const design = {
  equipped: { helmet: { material: 'leather', dye: '#abcdef', trim: { pattern: 'silence', material: 'amethyst' } } },
  pose: 'classic', environment: 'village', glint: true, modelMode: 'player',
  backAccessory: 'migrator', trimSearchQuery: 'antik', trimDropMode: 'all',
};

function mockTab(t) {
  let value = null;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: () => value, setItem: (_, data) => { value = data; },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
  });
}

test('Reload restores dyed and trimmed armor, tools and accessories', t => {
  mockTab(t);
  saveSession(design, null, null);
  const draft = readSession(null, 'reload');
  assert.deepEqual(draft.equipped.helmet, design.equipped.helmet);
  for (const key of ['glint', 'modelMode', 'backAccessory', 'trimSearchQuery', 'trimDropMode']) {
    assert.equal(draft[key], design[key]);
  }
});

test('A new share link wins, but refreshing it keeps subsequent edits', t => {
  mockTab(t);
  saveSession(design, null, 'A');
  assert.equal(readSession('A', 'navigate'), null);
  assert.equal(readSession('B', 'reload'), null);
  assert.equal(readSession('A', 'reload').glint, true);
});

test('Invalid storage and unreadable textures do not block design recovery', t => {
  mockTab(t);
  sessionStorage.setItem('', '{');
  assert.equal(readSession(null, 'reload'), null);
  saveSession({ ...design, skinPreset: 'custom' }, null, null);
  assert.deepEqual(readSession(null, 'reload').equipped.helmet, design.equipped.helmet);
});
