import { t } from './i18n.js';
import { Menu } from './ui.js';
import { WIDTH, HEIGHT } from './renderer.js';

const TABS = ['habitat', 'society', 'curiosity'];
// Left edge and width of each tab.
const TAB_AT = [[2, 47], [50, 49], [100, 58]];
const HEADER = '#c83838';

const knownMonsters = (game) => Object.values(game.monsters).filter((m) => game.hero.bestiary[m.id]);
const numberOf = (game, monster) => Object.keys(game.monsters).indexOf(monster.id) + 1;

function drawPicture(r, monster, x, y, w, h, known) {
  const { width, height } = r.size(monster.spriteId);
  const px = x + Math.round((w - width) / 2);
  const py = y + h - height - 4;
  r.rect(x - 1, y - 1, w + 2, h + 2, 0);
  r.crop(monster.habitatId, 60, 22, w, h, x, y);
  r.rect(px + 5, py + height - 2, width - 10, 3, 'rgba(24, 48, 40, 0.3)');
  if (known) r.sprite(monster.spriteId, px, py);
  else r.silhouette(monster.spriteId, px, py, '#303040');
}

export class BestiaryScene {
  constructor(game) {
    this.opaque = true;
    this.game = game;
    this.monsters = Object.values(game.monsters);
    this.menu = new Menu(this.monsters.map((m, i) => ({
      label: t('ui.stat.number', { n: i + 1, name: t(game.hero.bestiary[m.id] ? m.nameKey : 'ui.stat.unknown') }),
      disabled: !game.hero.bestiary[m.id],
      action: () => game.push(new MonsterScene(game, m.id)),
    })), { onCancel: () => game.pop() });
  }

  update() {
    this.menu.update(this.game);
  }

  draw(r, active) {
    const monster = this.monsters[this.menu.index];
    const entry = this.game.hero.bestiary[monster.id];
    r.clear('#f8e8d0');
    r.rect(0, 0, WIDTH, 15, HEADER);
    r.rect(0, 15, WIDTH, 1, 0);
    r.text(t('ui.menu.bestiary'), 6, 4, { color: 3 });
    r.text(t('ui.stat.found', { n: knownMonsters(this.game).length, max: this.monsters.length }), WIDTH - 6, 4, { align: 'right', color: 3 });
    r.box(2, 19, 84, 122);
    this.menu.draw(this.game, r, { x: 7, y: 26, columnWidth: 76, rowHeight: 14, maxRows: 8, active });
    drawPicture(r, monster, 92, 21, 64, 54, Boolean(entry));
    if (!entry) {
      r.paragraph(t('ui.bestiary.unknown_desc'), 92, 82, 66);
      return;
    }
    r.text(t(`type.${monster.type}`), 92, 82, { color: 1 });
    r.text(t('ui.stat.seen', { n: entry.seen }), 92, 95);
    r.text(t('ui.stat.defeated', { n: entry.defeated }), 92, 106);
    r.text(t('ui.stat.tamed', { n: entry.tamed }), 92, 117);
  }
}

// One creature: picture, numbers and three pages of lore. Up and down move between known creatures.
export class MonsterScene {
  constructor(game, monsterId) {
    this.opaque = true;
    this.game = game;
    this.known = knownMonsters(game);
    this.index = this.known.findIndex((m) => m.id === monsterId);
    this.tab = 0;
  }

  update() {
    const { pressed } = this.game.input;
    if (pressed === 'b') {
      this.game.audio.play('cancel');
      this.game.pop();
    } else if (pressed === 'left' || pressed === 'right' || pressed === 'a') {
      this.openTab((this.tab + (pressed === 'left' ? TABS.length - 1 : 1)) % TABS.length);
    } else if ((pressed === 'up' || pressed === 'down') && this.known.length > 1) {
      this.index = (this.index + (pressed === 'up' ? this.known.length - 1 : 1)) % this.known.length;
      this.game.audio.play('move');
    }
  }

  openTab(index) {
    this.tab = index;
    this.game.audio.play('move');
  }

  draw(r, active) {
    const monster = this.known[this.index];
    const entry = this.game.hero.bestiary[monster.id];
    const { hp, ac } = monster.stats;
    r.rect(0, 0, WIDTH, HEIGHT - 10, '#f8e8d0');
    r.rect(0, 0, WIDTH, 15, HEADER);
    r.rect(0, 15, WIDTH, 1, 0);
    r.text(t('ui.stat.number', { n: numberOf(this.game, monster), name: t(monster.nameKey) }), 6, 4, { color: 3 });
    r.text(t(`type.${monster.type}`), WIDTH - 6, 4, { align: 'right', color: 3 });
    drawPicture(r, monster, 4, 20, 70, 48, true);
    const lines = [
      `${t('ui.stat.hp_max', { n: hp })}  ${t('ui.stat.ac', { n: ac })}`,
      t('ui.stat.attack_full', { bonus: monster.combat.atkBonus, damage: monster.combat.damage }),
      monster.taming?.tameable ? t('ui.stat.tame_dc', { n: monster.taming.recruitDC }) : t('ui.stat.unknown'),
      `${t('ui.stat.seen', { n: entry.seen })}`,
      `${t('ui.stat.defeated', { n: entry.defeated })}  ${t('ui.stat.tamed', { n: entry.tamed })}`,
    ];
    lines.forEach((line, i) => r.text(line, 79, 20 + i * 10));
    r.box(0, 84, WIDTH, HEIGHT - 84);
    TABS.forEach((tab, i) => {
      const [x, w] = TAB_AT[i];
      const selected = i === this.tab;
      r.rect(x, 72, w, 13, 0);
      r.rect(x + 1, 73, w - 2, selected ? 13 : 11, selected ? 3 : '#d8b878');
      r.text(t(`ui.bestiary.${tab}`), x + w / 2, 75, { align: 'center', color: selected ? HEADER : 0 });
      if (active) r.hit(x, 70, w, 16, () => this.openTab(i));
    });
    r.paragraph(t(monster[`${TABS[this.tab]}Key`]), 7, 90, WIDTH - 14);
  }
}
