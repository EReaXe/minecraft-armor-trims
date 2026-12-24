import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRANSLATIONS } from '../src/i18n/translations.js';
import {
  ARMOR_MATERIALS, ARMOR_SLOTS, BACK_ACCESSORIES, LEATHER_DYES,
  MAINHAND_WEAPONS, OFFHAND_SHIELDS, PRESETS, TRIM_MATERIALS, TRIM_PATTERNS,
} from '../src/data/minecraftData.js';

test('Turkish and English dictionaries have matching keys and nonempty values', () => {
  function check(tr, en, path) {
    assert.deepEqual(Object.keys(tr).sort(), Object.keys(en).sort(), path);
    for (const key of Object.keys(tr)) {
      if (typeof tr[key] === 'object') check(tr[key], en[key], key);
      else assert.ok(tr[key]?.trim() && en[key]?.trim(), key);
    }
  }
  check(TRANSLATIONS.tr, TRANSLATIONS.en, 'UI');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, key] of html.matchAll(/data-i18n="([^"]+)"/g)) {
    assert.ok(TRANSLATIONS.en[key], key);
  }
});

test('Dynamic lists include both languages', () => {
  const items = [
    ...Object.values(ARMOR_MATERIALS), ...ARMOR_SLOTS, ...TRIM_MATERIALS,
    ...TRIM_PATTERNS, ...BACK_ACCESSORIES, ...MAINHAND_WEAPONS,
    ...OFFHAND_SHIELDS, ...LEATHER_DYES, ...PRESETS,
  ];
  for (const item of items) assert.ok(item.name && item.en, item.id || item.name);
  for (const p of PRESETS) assert.ok(p.desc && p.descEn, p.name);
  for (const p of TRIM_PATTERNS) {
    for (const key of ['origin', 'where', 'dupe']) {
      assert.ok(p[key] && p[key + 'En'], p.id + ' ' + key);
    }
  }
});
