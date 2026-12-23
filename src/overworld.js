import { t } from './i18n.js';
import { TILE, WIDTH, HEIGHT } from './renderer.js';
import { DialogScene, ListScene, yesNo } from './ui.js';
import { BattleScene } from './battle.js';
import { BestiaryScene } from './bestiary.js';
import { openOptions } from './options.js';
import { SheetScene } from './sheet.js';
import { applyDefeat, buyItem, heroStats, longRest, rollEncounter } from './rules.js';

const STEP_TIME = 0.17;
const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class OverworldScene {
  constructor(game) {
    this.opaque = true;
    this.game = game;
    this.progress = null;
    this.stepCount = 0;
    this.transition = null;
    this.banner = 0;
    this.enterMap();
  }

  get music() {
    return this.map.music;
  }

  enterMap() {
    this.map = this.game.maps[this.game.position.mapId];
    this.npcs = this.game.npcs.filter((n) => n.position.mapId === this.map.id);
    this.banner = 1.8;
  }

  update(dt) {
    this.banner = Math.max(0, this.banner - dt);
    if (this.transition) {
      this.transition.time += dt;
      if (this.transition.time >= this.transition.length) {
        const { done } = this.transition;
        this.transition = null;
        done();
      }
      return;
    }
    if (this.progress !== null) {
      this.progress += dt / STEP_TIME;
      if (this.progress < 1) return;
      this.progress = null;
      if (this.arrive()) return;
    }
    const { input } = this.game;
    if (input.pressed === 'a') this.interact();
    else if (input.pressed === 'b') this.openMenu();
    else if (input.direction) this.walk(input.direction);
  }

  walk(direction) {
    const { position } = this.game;
    position.facing = direction;
    const [dx, dy] = DELTA[direction];
    if (!this.game.isWalkable(position.mapId, position.x + dx, position.y + dy)) return;
    position.x += dx;
    position.y += dy;
    this.progress = 0;
    this.stepCount += 1;
  }

  // Runs when a step ends. Returns true when something took over from walking.
  arrive() {
    const { position, rng, config, maps } = this.game;
    const exit = this.map.exits.find((e) => e.x === position.x && e.y === position.y);
    if (exit) {
      this.fade(() => {
        Object.assign(position, exit.to);
        this.enterMap();
      });
      return true;
    }
    if (!maps.tiles[this.map.rows[position.y][position.x]].encounter) return false;
    const monsterId = rollEncounter(rng, config.encounterChance, this.map.encounters);
    if (!monsterId) return false;
    this.game.audio.play('encounter');
    this.transition = {
      kind: 'encounter', time: 0, length: 0.7,
      done: () => this.game.push(new BattleScene(this.game, monsterId, (outcome) => this.endBattle(outcome), this.map.battleBackgroundId)),
    };
    return true;
  }

  fade(done) {
    this.transition = { kind: 'fade', time: 0, length: 0.25, done };
  }

  endBattle(outcome) {
    const { game } = this;
    game.pop();
    if (outcome !== 'lost') return;
    const { hero, cls, config, monsters } = game.world;
    const gold = applyDefeat(hero, cls, config, monsters);
    Object.assign(game.position, config.respawn);
    this.enterMap();
    game.push(new DialogScene(game, { pages: [t('ui.msg.defeat', { gold })] }));
  }

  // --- People ---

  interact() {
    const { game } = this;
    const [dx, dy] = DELTA[game.position.facing];
    const npc = this.npcs.find((n) => n.position.x === game.position.x + dx && n.position.y === game.position.y + dy);
    if (!npc) return;
    const roles = { innkeeper: () => this.inn(npc), merchant: () => this.shop(npc), sanctuary: () => this.sanctuary(npc) };
    if (roles[npc.role]) roles[npc.role]();
    else this.speak(npc, 'greeting');
  }

  speak(npc, line, onDone) {
    this.game.push(new DialogScene(this.game, { name: t(npc.nameKey), pages: [t(npc.dialogKeys[line])], onDone }));
  }

  inn(npc) {
    const { game } = this;
    const bye = () => this.speak(npc, 'farewell');
    game.push(new DialogScene(game, {
      name: t(npc.nameKey),
      pages: [t(npc.dialogKeys.greeting), t('ui.msg.rest_ask')],
      choices: yesNo(() => {
        const { hero, cls, config, monsters } = game.world;
        longRest(hero, cls, config, monsters);
        game.audio.play('heal');
        game.push(new DialogScene(game, { pages: [t('ui.msg.rested')], onDone: bye }));
      }, bye),
    }));
  }

  shop(npc) {
    const { game } = this;
    const { hero, items } = game.world;
    this.speak(npc, 'greeting', () => {
      const list = new ListScene(game, {
        title: t('ui.msg.shop_title'),
        note: () => t('ui.stat.gold', { n: hero.gold }),
        entries: () => npc.shopInventory.map(({ itemId }) => {
          const item = items[itemId];
          return {
            label: t(item.nameKey),
            right: t('ui.stat.gold_short', { n: item.price }),
            desc: `${t(item.descKey)} ${t('ui.msg.owned', { n: hero.items[itemId] ?? 0 })}`,
            action: () => {
              const bought = buyItem(hero, item);
              if (!bought) game.audio.play('error');
              game.push(new DialogScene(game, {
                pages: [bought ? t('ui.msg.bought', { item: t(item.nameKey) }) : t('ui.msg.no_gold')],
              }));
            },
          };
        }),
        onCancel: () => {
          game.pop();
          this.speak(npc, 'farewell');
        },
      });
      game.push(list);
    });
  }

  sanctuary(npc) {
    const { game } = this;
    const { hero, monsters } = game.world;
    if (!hero.beasts.length) {
      this.speak(npc, 'empty');
      return;
    }
    const leave = () => {
      game.pop();
      this.speak(npc, 'farewell');
    };
    this.speak(npc, 'greeting', () => {
      game.push(new ListScene(game, {
        title: t('ui.msg.sanctuary_title'),
        note: () => this.creatureCount(),
        entries: () => [
          ...hero.beasts.map((b) => ({
            label: t(monsters[b.monsterId].nameKey),
            right: t('ui.stat.hp', { hp: b.hp, max: monsters[b.monsterId].stats.hp }),
            desc: t(b.hp > 0 ? 'ui.msg.sanctuary_desc' : 'ui.msg.sanctuary_down'),
            disabled: b.hp === 0,
            action: () => {
              hero.activeUid = b.uid;
              leave();
            },
          })),
          {
            label: t('ui.msg.sanctuary_alone'),
            desc: t('ui.msg.sanctuary_alone_desc'),
            action: () => {
              hero.activeUid = null;
              leave();
            },
          },
        ],
        onCancel: leave,
      }));
    });
  }

  creatureCount() {
    const { hero, cls, config } = this.game.world;
    return t('ui.stat.creatures', { n: hero.beasts.length, max: heroStats(hero, cls, config).maxTamed });
  }

  // --- Pause menu ---

  openMenu() {
    const { game } = this;
    game.audio.play('confirm');
    const close = () => game.pop();
    game.push(new ListScene(game, {
      title: t('ui.menu.pause'),
      note: () => t('ui.stat.gold', { n: game.hero.gold }),
      entries: () => [
        { label: t('ui.menu.character'), desc: t('ui.menu.character_desc'), action: () => game.push(new SheetScene(game)) },
        { label: t('ui.menu.bestiary'), desc: t('ui.menu.bestiary_desc'), action: () => game.push(new BestiaryScene(game)) },
        {
          label: t('ui.menu.save'),
          desc: t('ui.menu.save_desc'),
          action: () => game.push(new DialogScene(game, { pages: [t(game.save() ? 'ui.msg.saved' : 'ui.msg.save_failed')] })),
        },
        { label: t('ui.menu.options'), desc: t('ui.menu.options_desc'), action: () => openOptions(game) },
        { label: t('ui.menu.close'), desc: t('ui.menu.close_desc'), action: close },
      ],
      onCancel: close,
    }));
  }

  // --- Drawing ---

  draw(r) {
    const { position, maps, time, world } = this.game;
    const [dx, dy] = DELTA[position.facing];
    const behind = this.progress === null ? 0 : 1 - this.progress;
    const px = Math.round((position.x - dx * behind) * TILE);
    const py = Math.round((position.y - dy * behind) * TILE);
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    const camX = clamp(px - 72, this.map.rows[0].length * TILE - WIDTH);
    const camY = clamp(py - 64, this.map.rows.length * TILE - HEIGHT);

    for (let y = Math.floor(camY / TILE); y * TILE < camY + HEIGHT + TILE && y < this.map.rows.length; y++) {
      for (let x = Math.floor(camX / TILE); x * TILE < camX + WIDTH; x++) {
        const tile = maps.tiles[this.map.rows[y][x]];
        const id = tile.sprites[Math.floor(time * 1.5) % tile.sprites.length];
        // Tiles taller than 16 px, such as trees, rise over the row above.
        r.sprite(id, x * TILE - camX, (y + 1) * TILE - r.size(id).height - camY);
        if (tile.edge) this.drawEdges(r, tile, x, y, x * TILE - camX, y * TILE - camY);
      }
    }
    const people = this.npcs.map((n) => ({ sprite: n.spriteId, x: n.position.x * TILE, y: n.position.y * TILE }));
    const frame = this.progress !== null && this.progress < 0.6 ? 1 + (this.stepCount % 2) : 0;
    people.push({ sprite: `${world.cls.spriteId}_${position.facing}_${frame}`, x: px, y: py });
    people.sort((a, b) => a.y - b.y);
    for (const p of people) {
      const x = p.x - camX;
      const y = p.y - camY;
      r.rect(x + 3, y + 13, 10, 2, 'rgba(24, 48, 40, 0.3)');
      r.sprite(p.sprite, x, y + TILE - 1 - r.size(p.sprite).height);
    }

    // Tall grass covers the hero's feet.
    const tile = maps.tiles[this.map.rows[position.y][position.x]];
    if (tile.encounter && this.progress === null) {
      r.crop(tile.sprites[0], 0, 10, TILE, 6, px - camX, py - camY + 10);
    }

    if (this.banner > 0) {
      const y = Math.round(Math.min(0, (this.banner - 0.25) * 72));
      r.box(0, y, 78, 18);
      r.text(t(this.map.nameKey), 39, y + 6, { align: 'center' });
    }
    this.drawTransition(r);
  }

  // Border lines, outermost first, on every side that touches a different kind of tile.
  drawEdges(r, tile, x, y, left, top) {
    const { tiles } = this.game.maps;
    const differs = (dx, dy) => {
      const char = this.map.rows[y + dy]?.[x + dx];
      return char !== undefined && tiles[char] !== tile;
    };
    const [up, down, west, east] = [differs(0, -1), differs(0, 1), differs(-1, 0), differs(1, 0)];
    tile.edge.forEach((color, i) => {
      if (up) r.rect(left, top + i, TILE, 1, color);
      if (down) r.rect(left, top + TILE - 1 - i, TILE, 1, color);
      if (west) r.rect(left + i, top, 1, TILE, color);
      if (east) r.rect(left + TILE - 1 - i, top, 1, TILE, color);
    });
    if (!tile.corner) return;
    for (const [open, cx, cy] of [[up && west, 0, 0], [up && east, 14, 0], [down && west, 0, 14], [down && east, 14, 14]]) {
      if (open) r.rect(left + cx, top + cy, 2, 2, tile.corner);
    }
  }

  drawTransition(r) {
    if (!this.transition) return;
    const { kind, time, length } = this.transition;
    const amount = time / length;
    if (kind === 'fade') {
      const w = Math.ceil((amount * WIDTH) / 2);
      r.rect(0, 0, w, HEIGHT, 0);
      r.rect(WIDTH - w, 0, w, HEIGHT, 0);
      return;
    }
    if (amount < 0.45) {
      if (Math.floor(amount * 13) % 2) r.clear(0);
      return;
    }
    const w = Math.ceil(((amount - 0.45) / 0.55) * WIDTH);
    for (let i = 0; i < 9; i++) r.rect(i % 2 ? WIDTH - w : 0, i * TILE, w, TILE, 0);
  }
}
