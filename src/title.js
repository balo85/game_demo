import { t } from './i18n.js';
import { TILE, WIDTH, HEIGHT } from './renderer.js';
import { DialogScene, Menu } from './ui.js';
import { OverworldScene } from './overworld.js';

export class TitleScene {
  constructor(game) {
    this.opaque = true;
    this.game = game;
    const { status, data } = game.loadSave();
    this.notice = status === 'corrupt' || status === 'newer' ? t(`ui.title.save_${status}`)
      : status === 'restored' ? t('ui.title.save_restored') : '';
    const entries = [{ label: t('ui.title.new'), action: () => this.start() }];
    if (data) {
      entries.unshift({
        label: t('ui.title.continue'),
        action: () => {
          game.restore(data);
          game.replace(new OverworldScene(game));
        },
      });
    }
    this.menu = new Menu(entries);
  }

  start() {
    const { game } = this;
    game.newGame();
    game.replace(new OverworldScene(game));
    game.push(new DialogScene(game, { pages: ['ui.intro.1', 'ui.intro.2', 'ui.intro.3'].map((k) => t(k)) }));
  }

  update() {
    this.menu.update(this.game);
  }

  draw(r, active) {
    const { time } = this.game;
    for (let x = 0; x < WIDTH; x += TILE) {
      r.sprite('tile_tall_grass', x, 76);
    }
    r.sprite('spr_wolf', 112, 46);
    r.sprite('hero_back', 10, 50);
    r.die(80, 66, 20, { highlight: Math.floor(time * 2) % 4 === 0 });
    r.text(t('ui.title'), WIDTH / 2, 9, { align: 'center', scale: 2 });
    r.text(t('ui.title.subtitle'), WIDTH / 2, 29, { align: 'center', color: 1 });
    r.box(0, 92, WIDTH, HEIGHT - 92);
    if (this.notice) r.paragraph(this.notice, 8, 98, WIDTH - 16);
    this.menu.draw(this.game, r, { x: 44, y: this.notice ? 119 : 100, columnWidth: 84, rowHeight: this.notice ? 11 : 13, active });
    if (!this.notice) r.text(t('ui.title.controls'), WIDTH / 2, 130, { align: 'center', color: 1 });
  }
}
