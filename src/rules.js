// Dice, combat, taming, progression and permadeath. No DOM or Canvas code.
// Every function that rolls takes `rng`, a function returning a number in [0, 1).

export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rollDie = (rng, sides) => 1 + Math.floor(rng() * sides);

export function parseDice(expr) {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(expr);
  if (!m) throw new Error(`Invalid dice expression: ${expr}`);
  return { count: Number(m[1]), sides: Number(m[2]), bonus: Number(m[3] ?? 0) };
}

export function rollDice(rng, expr, diceMultiplier = 1) {
  const { count, sides, bonus } = parseDice(expr);
  let total = bonus;
  for (let i = 0; i < count * diceMultiplier; i++) total += rollDie(rng, sides);
  return Math.max(0, total);
}

export const modifier = (stat) => Math.floor((stat - 10) / 2);

export function resolveAttack(rng, { atkBonus, damage, ac, diceMultiplier = 1 }) {
  const roll = rollDie(rng, 20);
  const total = roll + atkBonus;
  const crit = roll === 20;
  const fumble = roll === 1;
  const hit = crit || (!fumble && total >= ac);
  const dealt = hit ? rollDice(rng, damage, diceMultiplier * (crit ? 2 : 1)) : 0;
  return { roll, total, ac, crit, fumble, hit, damage: dealt };
}

// The formula is a string in config.json; only these known ones are accepted.
const CAPACITY_FORMULAS = {
  '1 + floor(level / 2)': (level) => 1 + Math.floor(level / 2),
  level: (level) => level,
};

export function maxTamed(level, formula) {
  const fn = CAPACITY_FORMULAS[formula];
  if (!fn) throw new Error(`Unknown taming capacity formula: ${formula}`);
  return fn(level);
}

export function tameBonus({ hp, maxHp, status = null, itemBonus = 0 }) {
  const ratio = hp / maxHp;
  const hpBonus = ratio <= 0.25 ? 6 : ratio <= 0.5 ? 3 : 0;
  const statusBonus = status === 'stunned' || status === 'asleep' ? 5 : 0;
  return hpBonus + statusBonus + itemBonus;
}

// --- Hero -------------------------------------------------------------------

export function createHero(cls) {
  return {
    classId: cls.id,
    level: 1,
    xp: 0,
    hp: cls.stats.hp,
    resource: cls.resource?.max ?? 0,
    gold: cls.startingGold,
    items: { ...cls.startingItems },
    beasts: [],
    activeUid: null,
    nextUid: 1,
    bestiary: {},
  };
}

// Counts how often each monster was seen, defeated or tamed. A monster is known once seen.
export function recordBestiary(hero, monsterId, field) {
  hero.bestiary[monsterId] ??= { seen: 0, defeated: 0, tamed: 0 };
  hero.bestiary[monsterId][field] += 1;
}

export function heroStats(hero, cls, config) {
  const p = config.progression;
  return {
    maxHp: cls.stats.hp + p.hpPerLevel * (hero.level - 1),
    ac: cls.stats.ac,
    atkBonus: cls.combat.atkBonus + Math.floor(hero.level / p.levelsPerAttackBonus),
    damage: cls.combat.damage,
    maxResource: cls.resource?.max ?? 0,
    xpToNext: p.xpPerLevel * hero.level,
    maxTamed: maxTamed(hero.level, config.tamingCapacityFormula),
    fleeBonus: modifier(cls.stats.str),
  };
}

export function grantXp(hero, cls, config, amount) {
  hero.xp += amount;
  let gained = 0;
  while (hero.xp >= config.progression.xpPerLevel * hero.level) {
    hero.xp -= config.progression.xpPerLevel * hero.level;
    hero.level += 1;
    hero.hp += config.progression.hpPerLevel;
    gained += 1;
  }
  return gained;
}

export function longRest(hero, cls, config, monsters) {
  const s = heroStats(hero, cls, config);
  hero.hp = s.maxHp;
  hero.resource = s.maxResource;
  for (const b of hero.beasts) b.hp = monsters[b.monsterId].stats.hp;
}

export function applyDefeat(hero, cls, config, monsters) {
  const goldLost = Math.floor(hero.gold / 2);
  hero.gold -= goldLost;
  longRest(hero, cls, config, monsters);
  return goldLost;
}

export const activeBeast = (hero) =>
  hero.beasts.find((b) => b.uid === hero.activeUid && b.hp > 0) ?? null;

export function buyItem(hero, item) {
  if (hero.gold < item.price) return false;
  hero.gold -= item.price;
  hero.items[item.id] = (hero.items[item.id] ?? 0) + 1;
  return true;
}

function spendItem(hero, item) {
  if (!item.consumable) return;
  hero.items[item.id] -= 1;
  if (hero.items[item.id] <= 0) delete hero.items[item.id];
}

// Heals the hero or the active beast. Returns null, spending nothing, when no HP is missing.
export function useHealingItem(rng, { hero, cls, config, monsters }, item, target) {
  const beast = target === 'companion' ? activeBeast(hero) : null;
  if (target === 'companion' && !beast) return null;
  const body = beast ?? hero;
  const maxHp = beast ? monsters[beast.monsterId].stats.hp : heroStats(hero, cls, config).maxHp;
  if (body.hp >= maxHp || !hero.items[item.id]) return null;
  const before = body.hp;
  body.hp = Math.min(maxHp, body.hp + rollDice(rng, item.effect.amount));
  spendItem(hero, item);
  return { amount: body.hp - before, hp: body.hp };
}

// --- Encounters ---------------------------------------------------------------

export function rollEncounter(rng, chance, table) {
  if (!table?.length || rng() >= chance) return null;
  let pick = rng() * table.reduce((sum, e) => sum + e.weight, 0);
  for (const e of table) {
    pick -= e.weight;
    if (pick < 0) return e.monsterId;
  }
  return table[table.length - 1].monsterId;
}

// --- Battle -------------------------------------------------------------------

// `world` is { hero, cls, config, monsters, items }, the last two indexed by id.
export function createBattle(world, monsterId) {
  const monster = world.monsters[monsterId];
  recordBestiary(world.hero, monsterId, 'seen');
  return {
    ...world,
    monster,
    enemy: { hp: monster.stats.hp, maxHp: monster.stats.hp, status: null },
    guard: 0,
    outcome: null,
  };
}

// Reason a pact cannot be attempted, or null. A blocked pact costs neither the rune nor the turn.
export function tameBlock(battle) {
  const { hero, cls, config, monster } = battle;
  if (!monster.taming?.tameable) return 'impossible';
  if (!cls.tameableTypes.includes(monster.type)) return 'wrong_class';
  if (hero.beasts.length >= maxTamed(hero.level, config.tamingCapacityFormula)) return 'full';
  return null;
}

// Resolves one full round: hero, then companion, then enemy. Returns the events in order.
// An action that cannot be performed returns a single `blocked` event and uses no turn.
export function takeTurn(battle, action, rng) {
  if (battle.outcome) throw new Error('The battle is already over');
  const events = [];
  const blocked = heroAction(battle, action, rng, events);
  if (blocked) return [{ type: 'blocked', ...blocked }];
  if (!battle.outcome) companionAction(battle, rng, events);
  if (!battle.outcome) enemyAction(battle, rng, events);
  return events;
}

function heroAction(battle, action, rng, events) {
  const { hero, cls, config, items } = battle;
  const stats = heroStats(hero, cls, config);
  switch (action.type) {
    case 'attack':
      battle.guard = 0;
      heroStrike(battle, stats, 1, null, rng, events);
      return null;
    case 'skill': {
      const skill = cls.skills.find((s) => s.id === action.id);
      if (hero.resource < skill.cost) return { reason: 'resource' };
      hero.resource -= skill.cost;
      battle.guard = 0;
      if (skill.effect.type === 'attack') {
        heroStrike(battle, stats, skill.effect.diceMultiplier, skill, rng, events);
      } else if (skill.effect.type === 'guard') {
        battle.guard = skill.effect.acBonus;
        events.push({ type: 'guard', bonus: battle.guard });
      } else {
        throw new Error(`Unknown skill effect: ${skill.effect.type}`);
      }
      return null;
    }
    case 'item': {
      const item = items[action.id];
      if (!hero.items[action.id]) return { reason: 'no_item' };
      if (item.effect.type === 'attempt_tame') return attemptTame(battle, item, rng, events);
      if (item.effect.type !== 'heal') throw new Error(`Unknown item effect: ${item.effect.type}`);
      const healed = useHealingItem(rng, battle, item, action.target);
      if (!healed) return { reason: 'full_hp', target: action.target };
      battle.guard = 0;
      events.push({ type: 'heal', target: action.target, ...healed });
      return null;
    }
    case 'flee': {
      battle.guard = 0;
      const roll = rollDie(rng, 20);
      const total = roll + stats.fleeBonus;
      const success = total >= config.fleeDC;
      events.push({ type: 'flee', roll, total, dc: config.fleeDC, success });
      if (success) battle.outcome = 'fled';
      return null;
    }
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

function heroStrike(battle, stats, diceMultiplier, skill, rng, events) {
  const result = resolveAttack(rng, { ...stats, ac: battle.monster.stats.ac, diceMultiplier });
  hitEnemy(battle, 'hero', result, rng, events, skill?.id ?? null);
}

function hitEnemy(battle, who, result, rng, events, skillId = null) {
  const { enemy } = battle;
  enemy.hp = Math.max(0, enemy.hp - result.damage);
  events.push({ type: 'attack', who, target: 'enemy', skillId, ...result, hp: enemy.hp });
  if (enemy.hp === 0) win(battle, rng, events);
}

function win(battle, rng, events) {
  const { hero, cls, config, monster } = battle;
  battle.outcome = 'won';
  recordBestiary(hero, monster.id, 'defeated');
  const { xp, gold, lootTable = [] } = monster.rewards;
  hero.gold += gold;
  const loot = lootTable.filter((l) => rng() < l.chance).map((l) => l.itemId);
  for (const id of loot) hero.items[id] = (hero.items[id] ?? 0) + 1;
  events.push({ type: 'victory', xp, gold, loot });
  if (grantXp(hero, cls, config, xp)) {
    const s = heroStats(hero, cls, config);
    events.push({ type: 'level_up', level: hero.level, maxHp: s.maxHp, maxTamed: s.maxTamed, hp: hero.hp });
  }
}

function attemptTame(battle, item, rng, events) {
  const reason = tameBlock(battle);
  if (reason) return { reason };
  const { hero, enemy, monster } = battle;
  battle.guard = 0;
  spendItem(hero, item);
  const roll = rollDie(rng, 20);
  const total = roll + tameBonus({ ...enemy, itemBonus: item.effect.bonus });
  const success = total >= monster.taming.recruitDC;
  const event = { type: 'tame', roll, total, dc: monster.taming.recruitDC, success };
  if (success) {
    const beast = { uid: hero.nextUid++, monsterId: monster.id, hp: enemy.hp };
    hero.beasts.push(beast);
    event.stored = activeBeast(hero) !== null;
    if (!event.stored) hero.activeUid = beast.uid;
    battle.outcome = 'tamed';
    recordBestiary(hero, monster.id, 'tamed');
  }
  events.push(event);
  return null;
}

function companionAction(battle, rng, events) {
  const beast = activeBeast(battle.hero);
  if (!beast) return;
  const { combat } = battle.monsters[beast.monsterId];
  const result = resolveAttack(rng, { ...combat, ac: battle.monster.stats.ac });
  hitEnemy(battle, 'companion', result, rng, events);
}

function enemyAction(battle, rng, events) {
  const { hero, cls, config, monster, monsters } = battle;
  const beast = activeBeast(hero);
  const target = beast && rng() < 0.5 ? 'companion' : 'hero';
  const ac = target === 'hero' ? cls.stats.ac + battle.guard : monsters[beast.monsterId].stats.ac;
  const result = resolveAttack(rng, { ...monster.combat, ac });
  const body = target === 'hero' ? hero : beast;
  body.hp = Math.max(0, body.hp - result.damage);
  events.push({ type: 'attack', who: 'enemy', target, skillId: null, ...result, hp: body.hp });
  if (body.hp > 0) return;
  if (target === 'hero') {
    battle.outcome = 'lost';
    events.push({ type: 'hero_down' });
  } else {
    if (config.permadeathEnabled) hero.beasts = hero.beasts.filter((b) => b.uid !== beast.uid);
    hero.activeUid = null;
    events.push({ type: 'companion_down', monsterId: beast.monsterId, permanent: config.permadeathEnabled });
  }
}
