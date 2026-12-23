import { t } from './i18n.js';
import { DialogScene, ListScene } from './ui.js';
import { WIDTH, HEIGHT } from './renderer.js';
import { MonsterScene } from './bestiary.js';
import { activeBeast, heroStats, modifier, useHealingItem } from './rules.js';

const SLOT = 18;
const BAG_SLOTS = 8;
const FRAME = '#384060';
const PANEL = '#20243c';
const TRIM = '#7888b8';
const GOLD = '#f8d048';
const LIGHT = '#f8f8f8';
const MUTED = '#a8b8e0';
const EQUIPMENT_AT = { weapon: [75, 20], armor: [75, 43], shield: [138, 20] };
const SKILLS_AT = [[75, 66], [138, 66]];
const COMPANION_AT = [138, 43];

// Character sheet: numbers on the left, equipment around the hero, the bag below.
export class SheetScene {
  constructor(game) {
    this.opaque = true;
    this.game = game;
    this.index = 0;
    this.bagOffset = 0;
    this.refresh();
  }

  resume() {
    this.refresh();
  }

  refresh() {
    const { game } = this;
    const { hero, cls, config, monsters, items } = game.world;
    const stats = heroStats(hero, cls, config);
    this.stats = stats;
    const beast = activeBeast(hero);
    const monster = beast && monsters[beast.monsterId];

    const equipment = cls.equipment.map((e) => ({
      at: EQUIPMENT_AT[e.slot], icon: e.iconId, name: t(e.nameKey),
      desc: t(e.descKey, { bonus: stats.atkBonus, damage: stats.damage, ac: stats.ac }),
    }));
    const companion = beast ? {
      at: COMPANION_AT, icon: monster.iconId, name: t(monster.nameKey),
      desc: t('ui.sheet.companion_desc', { hp: beast.hp, max: monster.stats.hp, n: hero.beasts.length, cap: stats.maxTamed }),
      action: () => game.push(new MonsterScene(game, monster.id)),
    } : {
      at: COMPANION_AT, icon: 'ico_paw', faded: true,
      name: t('ui.sheet.companion_none'), desc: t('ui.sheet.companion_none_desc'),
    };
    const skills = cls.skills.slice(0, SKILLS_AT.length).map((s, i) => ({
      at: SKILLS_AT[i], icon: s.iconId, name: t(s.nameKey), desc: t(s.descKey),
    }));

    const owned = Object.entries(hero.items);
    this.bagOffset = Math.max(0, Math.min(this.bagOffset, owned.length - BAG_SLOTS));
    const bag = Array.from({ length: BAG_SLOTS }, (_, i) => {
      const at = [4 + i * 19, 91];
      const entry = owned[i + this.bagOffset];
      if (!entry) return { at, bag: i, name: t('ui.sheet.empty'), desc: t('ui.sheet.empty_desc') };
      const [id, n] = entry;
      const item = items[id];
      return {
        at, bag: i, icon: item.spriteId, count: n,
        name: `${t(item.nameKey)} ${t('ui.stat.count', { n })}`, desc: t(item.descKey),
        action: item.usableIn.includes('field') ? () => this.useItem(item) : null,
      };
    });
    this.ownedCount = owned.length;
    this.slots = [...equipment, companion, ...skills, ...bag];
  }

  update() {
    const { input, audio } = this.game;
    const { pressed } = input;
    if (pressed === 'b') {
      audio.play('cancel');
      this.game.pop();
    } else if (pressed === 'a') {
      this.activate(this.index);
    } else if (['up', 'down', 'left', 'right'].includes(pressed)) {
      this.move(pressed);
    }
  }

  activate(index) {
    const { action } = this.slots[index];
    this.index = index;
    this.game.audio.play(action ? 'confirm' : 'move');
    action?.();
  }

  // Moves to the closest slot in that direction, preferring full bag slots when moving vertically. The ends of the bag scroll when it holds more.
  move(direction) {
    const current = this.slots[this.index];
    const scroll = direction === 'right' && current.bag === BAG_SLOTS - 1 ? 1 : direction === 'left' && current.bag === 0 ? -1 : 0;
    const offset = this.bagOffset + scroll;
    if (scroll && offset >= 0 && offset <= this.ownedCount - BAG_SLOTS) {
      this.bagOffset = offset;
      this.refresh();
      this.game.audio.play('move');
      return;
    }
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
    let best = null;
    this.slots.forEach((slot, i) => {
      const x = slot.at[0] - current.at[0];
      const y = slot.at[1] - current.at[1];
      const along = x * dx + y * dy;
      const across = Math.abs(x * dy) + Math.abs(y * dx);
      if (along <= 0 || (dx && across > SLOT)) return;
      const emptyBag = dy && slot.bag !== undefined && !slot.icon;
      const distance = along + across * 2 + (emptyBag ? 1000 : 0);
      if (!best || distance < best.distance) best = { i, distance };
    });
    if (!best) return;
    this.index = best.i;
    this.game.audio.play('move');
  }

  useItem(item) {
    const { game } = this;
    const { world } = game;
    const beast = activeBeast(world.hero);
    const heroName = t(world.cls.nameKey);
    const use = (target, name) => {
      const healed = useHealingItem(game.rng, world, item, target);
      if (healed) game.audio.play('heal');
      const text = healed ? t('ui.msg.heal', { target: name, n: healed.amount }) : t('ui.msg.heal_full', { target: name });
      game.push(new DialogScene(game, { pages: [text] }));
    };
    if (!beast) {
      use('hero', heroName);
      return;
    }
    const monster = world.monsters[beast.monsterId];
    const target = (id, name, hp, max) => ({
      label: name,
      right: t('ui.stat.hp', { hp, max }),
      desc: t(item.descKey),
      action: () => {
        game.pop();
        use(id, name);
      },
    });
    game.push(new ListScene(game, {
      title: t('ui.menu.target'),
      entries: () => [
        target('hero', heroName, world.hero.hp, this.stats.maxHp),
        target('companion', t(monster.nameKey), beast.hp, monster.stats.hp),
      ],
      onCancel: () => game.pop(),
    }));
  }

  // --- Drawing ---

  draw(r, active) {
    const { hero, cls } = this.game.world;
    r.clear(FRAME);
    r.text(`${t(cls.nameKey)} ${t('ui.stat.level', { n: hero.level })}`, 5, 4, { color: GOLD });
    r.text(String(hero.gold), WIDTH - 5, 4, { align: 'right', color: LIGHT });
    r.sprite('ico_coin', WIDTH - 40, 3);
    this.drawStats(r, hero, cls);

    this.panel(r, 72, 16, 86, 72);
    for (const [w, h, color] of [[42, 60, '#2c3458'], [32, 50, '#384474']]) {
      r.rect(115 - w / 2, 53 - h / 2, w, h, color);
    }
    r.rect(101, 82, 29, 3, 'rgba(0, 0, 0, 0.35)');
    r.sprite(cls.portraitId, 92, 85 - r.size(cls.portraitId).height);

    this.slots.forEach((slot, i) => this.drawSlot(r, slot, i, active));
    const { name, desc } = this.slots[this.index];
    r.box(0, 111, WIDTH, HEIGHT - 111);
    r.text(name, 6, 114, { color: '#c83838' });
    r.paragraph(desc, 6, 123, WIDTH - 12);
  }

  panel(r, x, y, w, h) {
    r.rect(x, y, w, h, '#181820');
    r.rect(x + 1, y + 1, w - 2, h - 2, TRIM);
    r.rect(x + 2, y + 2, w - 4, h - 4, PANEL);
  }

  drawStats(r, hero, cls) {
    const { stats } = this;
    const base = cls.stats;
    this.panel(r, 2, 16, 69, 72);
    r.text(t('ui.stat.hp', { hp: hero.hp, max: stats.maxHp }), 6, 19, { color: LIGHT });
    r.bar(6, 28, 61, hero.hp, stats.maxHp);
    if (cls.resource) {
      r.text(t(cls.resource.nameKey), 6, 35, { color: LIGHT });
      for (let i = 0; i < stats.maxResource; i++) {
        r.rect(67 - (stats.maxResource - i) * 8, 36, 7, 6, '#181820');
        r.rect(68 - (stats.maxResource - i) * 8, 37, 5, 4, i < hero.resource ? '#f0a030' : '#585870');
      }
    }
    r.text(t('ui.stat.xp', { xp: hero.xp, next: stats.xpToNext }), 6, 44, { color: LIGHT });
    r.bar(6, 53, 61, hero.xp, stats.xpToNext, '#58a0f0');
    r.text(t('ui.stat.ac', { n: stats.ac }), 6, 59, { color: GOLD });
    r.text(t('ui.stat.attack_short', { bonus: stats.atkBonus }), 67, 59, { align: 'right', color: GOLD });
    ['str', 'int', 'wis', 'con'].forEach((id, i) => {
      const x = 6 + (i % 2) * 32;
      const y = 68 + Math.floor(i / 2) * 9;
      const bonus = modifier(base[id]);
      r.text(t(`ui.stat.${id}`), x, y, { color: MUTED });
      r.text(`${bonus < 0 ? '' : '+'}${bonus}`, x + 29, y, { align: 'right', color: LIGHT });
    });
  }

  drawSlot(r, slot, index, active) {
    const [x, y] = slot.at;
    const selected = index === this.index;
    r.rect(x - 1, y - 1, SLOT + 1, SLOT + 1, selected ? GOLD : '#181820');
    r.rect(x, y, SLOT - 1, SLOT - 1, selected ? '#506098' : '#303858');
    r.rect(x, y, SLOT - 1, 1, selected ? '#7888c0' : '#181c30');
    if (slot.faded) r.silhouette(slot.icon, x, y, '#485078');
    else if (slot.icon) r.sprite(slot.icon, x, y);
    if (slot.count) r.outlined(String(slot.count), x + 17, y + 10, LIGHT, { align: 'right' });
    if (active) {
      r.hit(x - 1, y - 1, SLOT + 1, SLOT + 1, () => {
        if (selected) this.activate(index);
        else {
          this.index = index;
          this.game.audio.play('move');
        }
      });
    }
  }
}
