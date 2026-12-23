import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { hasGlyph, wrapText } from '../src/font.js';
import { lookup } from '../src/i18n.js';
import { createValidator, load, save } from '../src/storage.js';
import { createHero } from '../src/rules.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const json = (path) => JSON.parse(read(path));
const it = json('locales/it.json');
const en = json('locales/en.json');
const data = Object.fromEntries(['classes', 'monsters', 'items', 'npcs', 'maps', 'sprites'].map((n) => [n, json(`data/${n}.json`)]));
const byId = (list) => Object.fromEntries(list.map((e) => [e.id, e]));
const flatten = (tree, prefix = '') => Object.entries(tree).flatMap(([k, v]) =>
  typeof v === 'string' ? [[prefix + k, v]] : flatten(v, `${prefix}${k}.`));

test('both locales have the same keys and placeholders', () => {
  const shape = (tree) => flatten(tree).map(([k, v]) => `${k} ${(v.match(/\{\w+\}/g) ?? []).sort().join()}`).sort();
  assert.deepEqual(shape(it), shape(en));
});

test('the font covers every character in the locales', () => {
  for (const tree of [it, en]) {
    for (const [key, text] of flatten(tree)) {
      if (key.startsWith('ui.aria.')) continue;
      for (const c of text.replace(/\{\w+\}/g, '')) assert.ok(hasGlyph(c), `${key}: ${c}`);
    }
  }
});

test('battle messages and descriptions fit two lines with the longest values', () => {
  const long = { who: 'Guerriero', target: 'Cinghiale alleato', monster: 'Cinghiale', skill: 'Colpo Potente',
    item: 'Runa del Patto', name: 'Vigore', type: 'Elementale', total: 28, ac: 17, dc: 15, damage: 34, bonus: 11, n: 12, max: 10, xp: 25, gold: 10, level: 10, hp: 65 };
  for (const [key, text] of [...flatten(it), ...flatten(en)]) {
    if (!/^(ui\.msg|skill\.|item\.)/.test(key)) continue;
    const lines = wrapText(text.replace(/\{(\w+)\}/g, (all, k) => long[k] ?? all), 146);
    assert.ok(lines.length <= 2, `${key}: ${lines.join(' | ')}`);
  }
});

test('translation keys used in code and data exist', () => {
  const keys = new Set();
  for (const file of readdirSync(new URL('src/', root))) {
    for (const [, key] of read(`src/${file}`).matchAll(/'(ui\.[\w.]*\w)'/g)) keys.add(key);
  }
  for (const [, key] of read('index.html').matchAll(/data-aria="([^"]+)"/g)) keys.add(key);
  JSON.stringify([data.classes, data.monsters, data.items, data.npcs, data.maps], (k, v) => {
    if (k.endsWith('Key')) keys.add(v);
    if (k === 'dialogKeys') Object.values(v).forEach((key) => keys.add(key));
    return v;
  });
  for (const key of keys) assert.equal(typeof lookup(it, key), 'string', key);
});

test('maps are rectangular, closed and reference existing data', () => {
  const maps = byId(data.maps.maps);
  const monsters = byId(data.monsters);
  for (const tile of Object.values(data.maps.tiles)) tile.sprites.forEach((s) => assert.ok(data.sprites[s], s));
  for (const map of data.maps.maps) {
    const width = map.rows[0].length;
    map.rows.forEach((row, y) => {
      assert.equal(row.length, width, `${map.id} row ${y}`);
      [...row].forEach((c, x) => {
        assert.ok(data.maps.tiles[c], `${map.id} ${x},${y}: ${c}`);
        const edge = x === 0 || y === 0 || x === width - 1 || y === map.rows.length - 1;
        const exit = map.exits.some((e) => e.x === x && e.y === y);
        if (edge && !exit) assert.ok(data.maps.tiles[c].solid, `${map.id} open edge at ${x},${y}`);
      });
    });
    for (const { to } of map.exits) assert.ok(!data.maps.tiles[maps[to.mapId].rows[to.y][to.x]].solid);
    for (const e of map.encounters ?? []) assert.ok(monsters[e.monsterId]);
  }
  for (const n of data.npcs) {
    assert.ok(data.sprites[n.spriteId]);
    assert.ok(!data.maps.tiles[maps[n.position.mapId].rows[n.position.y][n.position.x]].solid, n.id);
  }
});

const memory = (seed = {}) => {
  const values = new Map(Object.entries(seed));
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), values };
};
const valid = createValidator({
  classes: byId(data.classes), monsters: byId(data.monsters), items: byId(data.items), maps: byId(data.maps.maps),
  isWalkable: () => true,
});
const state = (gold) => ({
  hero: { ...createHero(data.classes[0]), gold }, position: { mapId: 'village_hub', x: 8, y: 8, facing: 'down' },
});

test('save round trip, backup and refusal of newer or broken saves', () => {
  const store = memory();
  assert.equal(load(store, valid).status, 'empty');
  assert.ok(save(store, state(5)));
  assert.ok(save(store, state(9)));
  assert.deepEqual(load(store, valid).data.hero, state(9).hero);
  const [key] = store.values.keys();
  store.setItem(key, '{"version":1,"he');
  assert.deepEqual([load(store, valid).status, load(store, valid).data.hero.gold], ['restored', 5]);
  store.setItem(key, '{"version":99}');
  assert.equal(load(store, valid).status, 'newer');
  assert.equal(load(memory({ [key]: JSON.stringify({ version: 1, ...state(-3) }) }), valid).status, 'corrupt');
  assert.equal(save({ getItem: () => null, setItem: () => { throw new Error('quota'); } }, state(1)), false);
});
