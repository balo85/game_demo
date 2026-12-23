import { t } from './i18n.js';
import { WIDTH, HEIGHT } from './renderer.js';
import { DialogScene, Menu } from './ui.js';
import { openOptions } from './options.js';
import { OverworldScene } from './overworld.js';

export class TitleScene {
  constructor(game) {
    this.opaque = true;
    this.music = 'title';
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
    entries.push({ label: t('ui.menu.options'), action: () => openOptions(game) });
    this.menu = new Menu(entries);
  }

  start() {
    const { game } = this;
    game.newGame();
    game.replace(new OverworldScene(game));
    game.push(new DialogScene(game, { pages: ['ui.intro.1', 'ui.intro.2', 'ui.intro.3'].map((k) => t(k)) }));
  }

  update() {
    if (this.notice) {
      this.game.push(new DialogScene(this.game, { pages: [this.notice] }));
      this.notice = '';
      return;
    }
    this.menu.update(this.game);
  }

  draw(r, active) {
    r.sprite('bg_meadow', 0, 0);
    r.sprite('spr_wolf', 106, 48);
    r.sprite('hero_front', 8, 34);
    r.die(80, 64, 20, { highlight: Math.floor(this.game.time) % 3 === 0 });
    r.outlined(t('ui.title'), WIDTH / 2, 7, '#f8d048', { align: 'center', scale: 2 });
    r.outlined(t('ui.title.subtitle'), WIDTH / 2, 26, 3, { align: 'center' });
    r.box(0, 92, WIDTH, HEIGHT - 92);
    this.menu.draw(this.game, r, { x: 44, y: 98, columnWidth: 84, rowHeight: 11, active });
    r.text(t('ui.title.controls'), WIDTH / 2, 132, { align: 'center', color: 1 });
  }
}
