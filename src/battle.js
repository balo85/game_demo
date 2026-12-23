import { t } from './i18n.js';
import { Menu } from './ui.js';
import { WIDTH, HEIGHT } from './renderer.js';
import {
  activeBeast, createBattle, heroStats, modifier, takeTurn, tameBlock, tameBonus,
} from './rules.js';

const ROLL_TIME = 0.55;
const LAND_TIME = 0.35;
const MESSAGE_TIME = 1.5;
const PANEL_TOP = 92;

export class BattleScene {
  constructor(game, monsterId, onEnd, backgroundId) {
    this.opaque = true;
    this.game = game;
    this.music = 'battle';
    this.backgroundId = backgroundId;
    this.onEnd = onEnd;
    this.battle = createBattle(game.world, monsterId);
    const beast = activeBeast(game.hero);
    this.view = {
      enemyHp: this.battle.enemy.hp,
      heroHp: game.hero.hp,
      resource: game.hero.resource,
      companion: beast && { monster: game.world.monsters[beast.monsterId], hp: beast.hp },
      enemyGone: false,
      heroGone: false,
      guard: 0,
      maxHp: this.stats.maxHp,
      level: game.hero.level,
    };
    this.steps = [];
    this.stepTime = 0;
    this.effect = null;
    this.message = '';
    this.enemyName = t(this.battle.monster.nameKey);
    this.heroName = t(game.world.cls.nameKey);
    this.companionName = beast && t('ui.msg.ally', { monster: t(this.view.companion.monster.nameKey) });
    this.say(t('ui.msg.appears', { monster: this.enemyName }));
    if (game.hero.bestiary[monsterId].seen === 1) this.say(t('ui.msg.bestiary_new'));
    this.openMain();
  }

  get stats() {
    const { hero, cls, config } = this.game.world;
    return heroStats(hero, cls, config);
  }

  name(who) {
    return { hero: this.heroName, enemy: this.enemyName, companion: this.companionName }[who];
  }

  // --- Menus ---

  openMain() {
    const { cls } = this.game.world;
    this.prompt = t('ui.msg.prompt');
    this.menu = new Menu([
      { label: t('ui.menu.attack'), action: () => this.act({ type: 'attack' }) },
      { label: t(cls.skillMenuKey), action: () => this.openSkills() },
      { label: t('ui.menu.items'), action: () => this.openItems() },
      { label: t('ui.menu.tame_flee'), action: () => this.openTameFlee() },
    ], { columns: 2 });
  }

  submenu(entries, { prompt = null, columns = 2 } = {}) {
    this.prompt = prompt;
    this.menu = new Menu(entries, { columns, onCancel: () => this.openMain() });
  }

  openSkills() {
    this.submenu(this.game.world.cls.skills.map((s) => ({
      label: t(s.nameKey),
      desc: t(s.descKey),
      action: () => this.act({ type: 'skill', id: s.id }),
    })));
  }

  openItems() {
    const { hero, items } = this.game.world;
    const usable = Object.entries(hero.items).filter(([id]) => items[id].usableIn.includes('battle'));
    if (!usable.length) {
      this.say(t('ui.menu.empty'));
      return;
    }
    this.submenu(usable.map(([id, n]) => ({
      label: t(items[id].nameKey),
      right: t('ui.stat.count', { n }),
      desc: t(items[id].descKey),
      action: () => {
        if (items[id].effect.type === 'heal' && activeBeast(hero)) this.openTargets(id);
        else this.act({ type: 'item', id, target: 'hero' });
      },
    })), { columns: 1 });
  }

  openTargets(id) {
    this.submenu([
      { label: this.heroName, action: () => this.act({ type: 'item', id, target: 'hero' }) },
      {
        label: t(this.view.companion.monster.nameKey),
        action: () => this.act({ type: 'item', id, target: 'companion' }),
      },
    ], { prompt: t('ui.menu.target') });
  }

  openTameFlee() {
    const { hero, items, config } = this.game.world;
    const { enemy, monster } = this.battle;
    const runes = Object.keys(hero.items).filter((id) => items[id].effect.type === 'attempt_tame');
    const rune = items[runes[0]];
    this.submenu([
      {
        label: t('ui.menu.tame'),
        desc: tameBlock(this.battle) ? this.blockText(tameBlock(this.battle)) : t('ui.msg.tame_desc', {
          bonus: tameBonus({ ...enemy, itemBonus: rune?.effect.bonus ?? 0 }),
          dc: monster.taming.recruitDC,
          n: runes.reduce((sum, id) => sum + hero.items[id], 0),
        }),
        action: () => {
          if (rune) this.act({ type: 'item', id: rune.id });
          else this.block('no_item');
        },
      },
      {
        label: t('ui.menu.flee'),
        desc: t('ui.msg.flee_desc', { bonus: modifier(this.game.world.cls.stats.str), dc: config.fleeDC }),
        action: () => this.act({ type: 'flee' }),
      },
    ]);
  }

  blockText(reason, target) {
    const { cls } = this.game.world;
    switch (reason) {
      case 'resource': return t('ui.msg.no_resource', { name: t(cls.resource.nameKey) });
      case 'full_hp': return t('ui.msg.heal_full', { target: this.name(target) });
      case 'full': return t('ui.msg.tame_full', { max: this.stats.maxTamed });
      case 'wrong_class': return t('ui.msg.tame_wrong_class', { type: t(`type.${this.battle.monster.type}`) });
      case 'impossible': return t('ui.msg.tame_impossible');
      default: return t('ui.msg.no_rune');
    }
  }

  block(reason, target) {
    this.game.audio.play('error');
    this.say(this.blockText(reason, target));
  }

  // --- Turn playback ---

  act(action) {
    const events = takeTurn(this.battle, action, this.game.rng);
    if (events[0].type === 'blocked') {
      this.block(events[0].reason, events[0].target);
      return;
    }
    this.view.resource = this.game.hero.resource;
    this.view.guard = this.battle.guard;
    for (const event of events) this.queue(event);
    this.openMain();
  }

  say(text, onStart = null) {
    this.steps.push({ text, time: MESSAGE_TIME, onStart });
  }

  roll(text, event, bonusWin) {
    this.steps.push({ text, time: ROLL_TIME + LAND_TIME, die: event.roll, good: bonusWin, onStart: () => this.game.audio.play('roll') });
  }

  queue(event) {
    const { view, game } = this;
    const { audio } = game;
    switch (event.type) {
      case 'attack': {
        const who = this.name(event.who);
        const target = this.name(event.target);
        const skill = event.skillId && game.world.cls.skills.find((s) => s.id === event.skillId);
        this.roll(skill ? t('ui.msg.uses_skill', { who, skill: t(skill.nameKey) }) : t('ui.msg.attacks', { who, target }), event, event.crit);
        const outcome = event.crit ? 'crit' : event.hit ? 'hit' : event.fumble ? 'fumble' : 'miss';
        this.say(t(`ui.msg.${outcome}`, event), () => {
          audio.play(event.crit ? 'crit' : event.hit ? 'hit' : 'miss');
          if (event.target === 'enemy') view.enemyHp = event.hp;
          else if (event.target === 'hero') view.heroHp = event.hp;
          else view.companion.hp = event.hp;
          if (event.hit) this.effect = { target: event.target, crit: event.crit, time: 0 };
        });
        break;
      }
      case 'guard':
        this.say(t('ui.msg.guard', { who: this.heroName, bonus: event.bonus }), () => audio.play('guard'));
        break;
      case 'heal':
        this.say(t('ui.msg.heal', { target: this.name(event.target), n: event.amount }), () => {
          audio.play('heal');
          if (event.target === 'hero') view.heroHp = event.hp;
          else view.companion.hp = event.hp;
        });
        break;
      case 'tame':
        this.roll(t('ui.msg.tame_try', { who: this.heroName }), event, event.success);
        this.say(t('ui.msg.tame_roll', event), () => audio.play(event.success ? 'confirm' : 'miss'));
        if (event.success) {
          this.say(t('ui.msg.tame_success', { monster: this.enemyName }), () => {
            audio.play('tame');
            view.enemyGone = true;
          });
          if (this.battle.enemy.hp <= this.battle.enemy.maxHp / 2) this.say(t('ui.msg.tame_wounded'));
          if (event.stored) this.say(t('ui.msg.tame_stored', { monster: this.enemyName }));
        } else {
          this.say(t('ui.msg.tame_fail'));
        }
        break;
      case 'flee':
        this.roll(t('ui.msg.flee_try', { who: this.heroName }), event, event.success);
        this.say(t(event.success ? 'ui.msg.flee_success' : 'ui.msg.flee_fail', event), () => audio.play(event.success ? 'confirm' : 'miss'));
        break;
      case 'victory':
        this.say(t('ui.msg.victory', { monster: this.enemyName, ...event }), () => {
          audio.play('victory');
          view.enemyGone = true;
        });
        for (const id of event.loot) this.say(t('ui.msg.loot', { item: t(game.world.items[id].nameKey) }));
        break;
      case 'level_up':
        this.say(t('ui.msg.level_up', { level: event.level, hp: event.maxHp, max: event.maxTamed }), () => {
          audio.play('level');
          view.heroHp = event.hp;
          view.maxHp = event.maxHp;
          view.level = event.level;
        });
        break;
      case 'companion_down':
        this.say(t(event.permanent ? 'ui.msg.monster_died' : 'ui.msg.monster_down', {
          monster: t(game.world.monsters[event.monsterId].nameKey),
        }), () => {
          audio.play('fall');
          view.companion = null;
        });
        break;
      case 'hero_down':
        this.say(t('ui.msg.hero_down', { who: this.heroName }), () => {
          audio.play('fall');
          view.heroGone = true;
        });
        break;
      default:
        throw new Error(`Unknown battle event: ${event.type}`);
    }
  }

  update(dt) {
    if (this.effect && (this.effect.time += dt) > 0.45) this.effect = null;
    const step = this.steps[0];
    if (!step) {
      if (this.battle.outcome) this.onEnd(this.battle.outcome);
      else this.menu.update(this.game);
      return;
    }
    if (!step.started) {
      step.started = true;
      this.stepTime = 0;
      this.message = step.text;
      step.onStart?.();
      return;
    }
    this.stepTime += dt;
    const skip = this.stepTime > 0.12 && ['a', 'b'].includes(this.game.input.pressed);
    if (skip || this.stepTime >= step.time) this.steps.shift();
  }

  // --- Drawing ---

  visible(who) {
    return this.effect?.target !== who || Math.floor(this.effect.time * 18) % 2 === 1;
  }

  draw(r, active) {
    const { view, battle } = this;
    const { cls } = this.game.world;
    if (this.effect?.crit && this.effect.time < 0.07) r.shake(this.effect.time < 0.035 ? 3 : -3, 1);
    r.rect(-4, -4, WIDTH + 8, HEIGHT + 8, 0);
    r.sprite(this.backgroundId, 0, 0);
    r.plate(1, 1, 70, 21);
    r.plate(79, 1, 80, 29);
    if (view.companion) r.plate(79, 30, 80, 20);
    r.text(this.enemyName, 4, 4);
    r.bar(4, 14, 62, view.enemyHp, battle.enemy.maxHp);
    const enemySprite = r.size(battle.monster.spriteId);
    if (!view.enemyGone && this.visible('enemy')) {
      r.sprite(battle.monster.spriteId, 14, 62 - enemySprite.height);
    }

    r.text(this.heroName, 82, 4);
    r.text(t('ui.stat.level', { n: view.level }), 157, 4, { align: 'right' });
    r.bar(82, 14, 40, view.heroHp, view.maxHp);
    r.text(`${view.heroHp}/${view.maxHp}`, 157, 13, { align: 'right' });
    for (let i = 0; i < (cls.resource?.max ?? 0); i++) {
      r.rect(82 + i * 8, 22, 6, 5, 0);
      r.rect(83 + i * 8, 23, 4, 3, i < view.resource ? '#f0a030' : '#a8a090');
    }
    if (view.guard) r.text(`${t('ui.stat.ac', { n: cls.stats.ac + view.guard })}`, 157, 22, { align: 'right' });
    if (view.companion) {
      const { monster, hp } = view.companion;
      r.text(t(monster.nameKey), 82, 33);
      r.bar(82, 42, 40, hp, monster.stats.hp);
      r.text(`${hp}/${monster.stats.hp}`, 157, 41, { align: 'right' });
      if (this.visible('companion')) r.sprite(monster.spriteId, 72, 91 - r.size(monster.spriteId).height, { flip: true });
    }
    if (!view.heroGone && this.visible('hero')) r.sprite(cls.battleSpriteId, 116, PANEL_TOP - r.size(cls.battleSpriteId).height);

    this.drawDie(r);
    r.box(0, PANEL_TOP, WIDTH, HEIGHT - PANEL_TOP);
    const busy = this.steps.length > 0 || battle.outcome;
    const log = busy ? this.message : this.menu.current.desc ?? this.prompt ?? '';
    r.paragraph(log, 7, PANEL_TOP + 6, WIDTH - 14);
    r.rect(5, PANEL_TOP + 26, WIDTH - 10, 1, 1);
    this.menu.draw(this.game, r, {
      x: 6, y: PANEL_TOP + 30, columnWidth: 152 / this.menu.columns - (this.menu.columns === 1 ? 4 : 0), rowHeight: 10, maxRows: 2, active: active && !busy,
    });
  }

  drawDie(r) {
    const step = this.steps[0];
    if (!step?.started || !step.die) return;
    const rolling = this.stepTime < ROLL_TIME;
    const bounce = rolling ? Math.abs(Math.sin(this.stepTime * 11)) * 10 * (1 - this.stepTime / ROLL_TIME) : 0;
    const value = rolling ? 1 + (Math.floor(this.stepTime * 24) * 7) % 20 : step.die;
    r.die(56, Math.round(75 - bounce), value, {
      spin: rolling ? this.stepTime * 9 + 0.01 : 0,
      highlight: !rolling && step.good,
    });
  }
}
