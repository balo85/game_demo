import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as rules from '../src/rules.js';

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
const byId = (list) => Object.fromEntries(list.map((e) => [e.id, e]));
const config = json('config.json');
const cls = json('data/classes.json')[0];
const monsters = byId(json('data/monsters.json'));
const items = byId(json('data/items.json'));

// Random source that yields the given die faces in order: d(20, 15) is a 15 on a d20.
const d = (sides, face) => (face - 0.5) / sides;
const script = (...values) => () => {
  assert.ok(values.length, 'more rolls than expected');
  return values.shift();
};
const world = (changes = {}, options = {}) => ({
  hero: { ...rules.createHero(cls), ...changes }, cls, config, monsters, items, ...options,
});
const withBeast = (hp = 12) => ({ beasts: [{ uid: 1, monsterId: 'wolf', hp }], activeUid: 1, nextUid: 2 });
const types = (events) => events.map((e) => e.type);

test('dice expressions', () => {
  assert.deepEqual(rules.parseDice('2d4+2'), { count: 2, sides: 4, bonus: 2 });
  assert.equal(rules.rollDice(script(d(4, 1), d(4, 4)), '2d4+2'), 7);
  assert.throws(() => rules.parseDice('d6'));
});

test('attack hits when the total meets the AC', () => {
  const attack = { atkBonus: 4, damage: '1d8+2', ac: 14 };
  assert.equal(rules.resolveAttack(script(d(20, 10), d(8, 5)), attack).damage, 7);
  assert.equal(rules.resolveAttack(script(d(20, 9)), attack).hit, false);
});

test('natural 20 always hits and doubles the dice only; natural 1 always misses', () => {
  const crit = rules.resolveAttack(script(d(20, 20), d(8, 3), d(8, 4)), { atkBonus: 0, damage: '1d8+2', ac: 99 });
  assert.deepEqual([crit.crit, crit.damage], [true, 9]);
  assert.equal(rules.resolveAttack(script(d(20, 1)), { atkBonus: 50, damage: '1d8', ac: 5 }).hit, false);
});

test('taming capacity follows the configured formula', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => rules.maxTamed(l, config.tamingCapacityFormula)), [1, 2, 2, 3, 3]);
  assert.equal(rules.maxTamed(4, 'level'), 4);
  assert.throws(() => rules.maxTamed(1, 'alert(1)'));
});

test('taming bonus from HP and status', () => {
  assert.equal(rules.tameBonus({ hp: 7, maxHp: 12 }), 0);
  assert.equal(rules.tameBonus({ hp: 6, maxHp: 12 }), 3);
  assert.equal(rules.tameBonus({ hp: 3, maxHp: 12 }), 6);
  assert.equal(rules.tameBonus({ hp: 3, maxHp: 12, status: 'asleep' }), 11);
});

test('a successful pact adds the wounded beast, spends the rune and ends the battle', () => {
  const battle = rules.createBattle(world(), 'wolf');
  battle.enemy.hp = 3;
  const [event] = rules.takeTurn(battle, { type: 'item', id: 'binding_rune' }, script(d(20, 7)));
  assert.deepEqual([event.total, event.success, event.stored], [13, true, false]);
  assert.deepEqual(battle.hero.beasts, [{ uid: 1, monsterId: 'wolf', hp: 3 }]);
  assert.equal(battle.hero.activeUid, 1);
  assert.equal(battle.hero.items.binding_rune, 1);
  assert.equal(battle.outcome, 'tamed');
});

test('a failed pact spends the rune and the enemy still acts', () => {
  const battle = rules.createBattle(world(), 'wolf');
  const events = rules.takeTurn(battle, { type: 'item', id: 'binding_rune' }, script(d(20, 12), d(20, 2)));
  assert.deepEqual(types(events), ['tame', 'attack']);
  assert.equal(battle.hero.items.binding_rune, 1);
});

test('a pact is blocked, free of charge, at full capacity or for another class', () => {
  const full = rules.createBattle(world(withBeast()), 'boar');
  assert.deepEqual(rules.takeTurn(full, { type: 'item', id: 'binding_rune' }, script()), [{ type: 'blocked', reason: 'full' }]);
  assert.equal(full.hero.items.binding_rune, 2);
  const undead = { ...monsters.wolf, type: 'undead' };
  const wrong = rules.createBattle(world({}, { monsters: { undead } }), 'undead');
  assert.equal(rules.takeTurn(wrong, { type: 'item', id: 'binding_rune' }, script())[0].reason, 'wrong_class');
});

test('power strike doubles the dice, costs stamina and stops at zero', () => {
  const battle = rules.createBattle(world({ resource: 1 }), 'boar');
  const strike = { type: 'skill', id: 'power_strike' };
  const [event] = rules.takeTurn(battle, strike, script(d(20, 10), d(8, 3), d(8, 4), d(20, 2)));
  assert.equal(event.damage, 9);
  assert.equal(battle.hero.resource, 0);
  assert.equal(rules.takeTurn(battle, strike, script())[0].reason, 'resource');
});

test('guard gives +2 AC against the next enemy attack only', () => {
  const battle = rules.createBattle(world(), 'wolf');
  // 11 + 4 = 15 hits AC 15 but misses AC 17.
  assert.equal(rules.takeTurn(battle, { type: 'skill', id: 'guard' }, script(d(20, 11))).at(-1).hit, false);
  assert.equal(rules.takeTurn(battle, { type: 'attack' }, script(d(20, 2), d(20, 11), d(6, 1))).at(-1).hit, true);
});

test('the companion attacks after the hero and can be the target', () => {
  const battle = rules.createBattle(world(withBeast()), 'boar');
  const events = rules.takeTurn(battle, { type: 'attack' }, script(d(20, 2), d(20, 2), 0.1, d(20, 2)));
  assert.deepEqual(events.map((e) => [e.who, e.target]), [['hero', 'enemy'], ['companion', 'enemy'], ['enemy', 'companion']]);
});

test('a companion at 0 HP is removed for good and frees its slot', () => {
  const battle = rules.createBattle(world(withBeast(1)), 'boar');
  const events = rules.takeTurn(battle, { type: 'attack' }, script(d(20, 2), d(20, 2), 0.1, d(20, 15), d(8, 1)));
  assert.equal(events.at(-1).type, 'companion_down');
  assert.deepEqual([battle.hero.beasts, battle.hero.activeUid], [[], null]);
  assert.equal(rules.tameBlock(battle), null);
});

test('with permadeath off the companion stays at 0 HP until a rest', () => {
  const w = world(withBeast(1), { config: { ...config, permadeathEnabled: false } });
  rules.takeTurn(rules.createBattle(w, 'boar'), { type: 'attack' }, script(d(20, 2), d(20, 2), 0.1, d(20, 15), d(8, 1)));
  assert.equal(w.hero.beasts[0].hp, 0);
  rules.longRest(w.hero, cls, w.config, monsters);
  assert.equal(w.hero.beasts[0].hp, 12);
});

test('victory grants XP, gold and loot, and levels up', () => {
  const battle = rules.createBattle(world({ xp: 40, hp: 10 }), 'wolf');
  battle.enemy.hp = 1;
  const events = rules.takeTurn(battle, { type: 'attack' }, script(d(20, 15), d(8, 1), 0.1));
  assert.deepEqual(types(events), ['attack', 'victory', 'level_up']);
  const { hero } = battle;
  assert.deepEqual([hero.level, hero.xp, hero.hp, hero.gold, hero.items.potion_minor], [2, 5, 15, 26, 3]);
  const stats = rules.heroStats(hero, cls, config);
  assert.deepEqual([stats.maxHp, stats.atkBonus, stats.maxTamed, stats.xpToNext], [25, 5, 2, 100]);
});

test('fleeing rolls against DC 10 and a failure loses the turn', () => {
  const battle = rules.createBattle(world(), 'wolf');
  assert.deepEqual(types(rules.takeTurn(battle, { type: 'flee' }, script(d(20, 7), d(20, 2)))), ['flee', 'attack']);
  assert.equal(rules.takeTurn(battle, { type: 'flee' }, script(d(20, 8)))[0].success, true);
  assert.equal(battle.outcome, 'fled');
  assert.throws(() => rules.takeTurn(battle, { type: 'attack' }, script()));
});

test('defeat ends the battle; waking up costs half the gold and restores HP', () => {
  const w = world({ hp: 1, gold: 21, resource: 0 });
  const battle = rules.createBattle(w, 'wolf');
  assert.equal(rules.takeTurn(battle, { type: 'attack' }, script(d(20, 2), d(20, 15), d(6, 1))).at(-1).type, 'hero_down');
  assert.equal(battle.outcome, 'lost');
  assert.equal(rules.applyDefeat(w.hero, cls, config, monsters), 10);
  assert.deepEqual([w.hero.gold, w.hero.hp, w.hero.resource], [11, 20, 3]);
});

test('potions heal up to the maximum and are kept when not needed', () => {
  const w = world({ hp: 19, ...withBeast(5) });
  assert.deepEqual(rules.useHealingItem(script(d(4, 4), d(4, 4)), w, items.potion_minor, 'hero'), { amount: 1, hp: 20 });
  assert.equal(rules.useHealingItem(script(), w, items.potion_minor, 'hero'), null);
  assert.equal(rules.useHealingItem(script(d(4, 1), d(4, 1)), w, items.potion_minor, 'companion').hp, 9);
  assert.deepEqual(w.hero.items, { binding_rune: 2 });
});

test('encounters respect the chance and the weights', () => {
  const table = [{ monsterId: 'wolf', weight: 3 }, { monsterId: 'boar', weight: 2 }];
  assert.equal(rules.rollEncounter(script(0.15), 0.15, table), null);
  assert.equal(rules.rollEncounter(script(0.14, 0.59), 0.15, table), 'wolf');
  assert.equal(rules.rollEncounter(script(0.14, 0.61), 0.15, table), 'boar');
});

test('the bestiary counts creatures seen, defeated and tamed', () => {
  const w = world();
  rules.createBattle(w, 'boar');
  const won = rules.createBattle(w, 'wolf');
  won.enemy.hp = 1;
  rules.takeTurn(won, { type: 'attack' }, script(d(20, 15), d(8, 1), 0.9));
  rules.takeTurn(rules.createBattle(w, 'wolf'), { type: 'item', id: 'binding_rune' }, script(d(20, 19)));
  assert.deepEqual(w.hero.bestiary, {
    boar: { seen: 1, defeated: 0, tamed: 0 },
    wolf: { seen: 2, defeated: 1, tamed: 1 },
  });
});
