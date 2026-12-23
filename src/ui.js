import { t } from './i18n.js';
import { wrapText, textWidth, LINE_HEIGHT } from './font.js';
import { WIDTH, HEIGHT } from './renderer.js';

// Cursor over a grid of entries. Entries are { label, right?, desc?, disabled?, action }.
export class Menu {
  constructor(entries, { columns = 1, onCancel = null } = {}) {
    this.entries = entries;
    this.columns = columns;
    this.onCancel = onCancel;
    this.index = 0;
  }

  get current() {
    return this.entries[this.index];
  }

  update(game) {
    const { pressed } = game.input;
    const step = { up: -this.columns, down: this.columns, left: -1, right: 1 }[pressed];
    if (step && !(this.columns === 1 && Math.abs(step) === 1 && (pressed === 'left' || pressed === 'right'))) {
      const next = this.index + step;
      const sameRow = Math.floor(next / this.columns) === Math.floor(this.index / this.columns);
      if (next >= 0 && next < this.entries.length && (Math.abs(step) === this.columns || sameRow)) {
        this.index = next;
        game.audio.play('move');
      }
    } else if (pressed === 'a') {
      this.choose(game, this.index);
    } else if (pressed === 'b' && this.onCancel) {
      game.audio.play('cancel');
      this.onCancel();
    }
  }

  choose(game, index) {
    this.index = index;
    const entry = this.entries[index];
    game.audio.play(entry.disabled ? 'error' : 'confirm');
    if (!entry.disabled) entry.action();
  }

  // With more rows than `maxRows`, the visible window follows the cursor.
  draw(game, r, { x, y, columnWidth, rowHeight = 11, maxRows = Infinity, active = true }) {
    const firstRow = Math.max(0, Math.floor(this.index / this.columns) - maxRows + 1);
    this.entries.forEach((entry, i) => {
      const row = Math.floor(i / this.columns) - firstRow;
      if (row < 0 || row >= maxRows) return;
      const ex = x + (i % this.columns) * columnWidth;
      const ey = y + row * rowHeight;
      if (active && i === this.index) r.cursor(ex, ey);
      const color = entry.disabled ? '#8890a0' : 0;
      r.text(entry.label, ex + 7, ey, { color });
      if (entry.right) r.text(entry.right, ex + columnWidth - 2, ey, { align: 'right', color });
      if (active) r.hit(ex, ey - 2, columnWidth, rowHeight, () => this.choose(game, i));
    });
  }
}

// Full-screen list with a title, an optional right-hand note and a description of the selection.
export class ListScene {
  constructor(game, { title, note = () => '', entries, onCancel }) {
    this.opaque = true;
    this.game = game;
    this.title = title;
    this.note = note;
    this.buildEntries = entries;
    this.onCancel = onCancel;
    this.refresh();
  }

  refresh() {
    const index = this.menu?.index ?? 0;
    this.menu = new Menu(this.buildEntries(), { onCancel: this.onCancel });
    this.menu.index = Math.min(index, this.menu.entries.length - 1);
  }

  resume() {
    this.refresh();
  }

  update() {
    this.menu.update(this.game);
  }

  draw(r, active) {
    r.box(0, 0, WIDTH, HEIGHT);
    r.text(this.title, 8, 7);
    r.text(this.note(), WIDTH - 8, 7, { align: 'right' });
    r.rect(6, 17, WIDTH - 12, 1, 1);
    this.menu.draw(this.game, r, { x: 8, y: 23, columnWidth: WIDTH - 16, rowHeight: 13, maxRows: 6, active });
    r.rect(6, 107, WIDTH - 12, 1, 1);
    r.paragraph(this.menu.current.desc ?? '', 8, 112, WIDTH - 16);
  }
}

// Text box over the scene below. `choices` turns the last page into a question.
export class DialogScene {
  constructor(game, { name = null, pages, choices = null, onDone = () => {} }) {
    this.game = game;
    this.name = name;
    this.onDone = onDone;
    this.pages = pages.flatMap((text) => {
      const lines = wrapText(text, WIDTH - 20);
      const chunks = [];
      for (let i = 0; i < lines.length; i += 3) chunks.push(lines.slice(i, i + 3));
      return chunks;
    });
    this.page = 0;
    this.shown = 0;
    this.menu = choices && new Menu(choices.map((c) => ({
      label: c.label,
      action: () => this.close(c.action),
    })), { onCancel: () => this.close(choices.at(-1).action) });
  }

  get length() {
    return this.pages[this.page].join('').length;
  }

  get asking() {
    return this.menu && this.page === this.pages.length - 1 && this.shown >= this.length;
  }

  close(then) {
    this.game.pop();
    then?.();
  }

  update(dt) {
    if (this.asking) {
      this.menu.update(this.game);
      return;
    }
    this.shown += dt * 70;
    const { pressed } = this.game.input;
    if (pressed !== 'a' && pressed !== 'b') return;
    if (this.shown < this.length) {
      this.shown = this.length;
    } else if (this.page < this.pages.length - 1) {
      this.page += 1;
      this.shown = 0;
      this.game.audio.play('move');
    } else if (!this.menu) {
      this.close(this.onDone);
    }
  }

  draw(r, active) {
    const top = HEIGHT - 44;
    r.box(0, top, WIDTH, 44);
    if (this.name) {
      r.box(4, top - 14, textWidth(this.name) + 12, 16);
      r.text(this.name, 10, top - 10);
    }
    let left = Math.floor(this.shown);
    this.pages[this.page].forEach((line, i) => {
      if (left > 0) r.text(line.slice(0, left), 9, top + 8 + i * LINE_HEIGHT);
      left -= line.length;
    });
    if (this.asking) {
      r.box(WIDTH - 44, top - 32, 44, 33);
      this.menu.draw(this.game, r, { x: WIDTH - 37, y: top - 25, columnWidth: 32, rowHeight: 12, active });
    } else if (this.shown >= this.length && Math.floor(this.game.time * 3) % 2) {
      r.rect(WIDTH - 12, HEIGHT - 10, 5, 1, 0);
      r.rect(WIDTH - 11, HEIGHT - 9, 3, 1, 0);
      r.rect(WIDTH - 10, HEIGHT - 8, 1, 1, 0);
    }
  }
}

export const yesNo = (onYes, onNo) => [
  { label: t('ui.menu.yes'), action: onYes },
  { label: t('ui.menu.no'), action: onNo },
];
