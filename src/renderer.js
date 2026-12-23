import { glyph, textWidth, wrapText, LINE_HEIGHT } from './font.js';

export const WIDTH = 160;
export const HEIGHT = 144;
export const TILE = 16;
// Interface colours: ink, accent, soft line, paper. Drawing calls also accept any CSS colour.
export const COLORS = ['#303040', '#4868a0', '#c8d0e0', '#f8f8f8'];
export const BLACK = '#181820';

export class Renderer {
  constructor(canvas, { palette, sprites }) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.sprites = {};
    for (const [id, rows] of Object.entries(sprites)) this.sprites[id] = bake(rows, palette);
    this.hits = [];
  }

  // Integer scale in device pixels, so every logical pixel covers the same number of screen pixels.
  fit() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.max(1, Math.floor(Math.min((box.width * dpr) / WIDTH, (box.height * dpr) / HEIGHT)));
    this.canvas.style.width = `${(WIDTH * scale) / dpr}px`;
    this.canvas.style.height = `${(HEIGHT * scale) / dpr}px`;
  }

  begin() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.hits.length = 0;
    this.clear(BLACK);
  }

  clear(color) {
    this.rect(0, 0, WIDTH, HEIGHT, color);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = COLORS[color] ?? color;
    this.ctx.fillRect(x, y, w, h);
  }

  shake(dx, dy) {
    this.ctx.setTransform(1, 0, 0, 1, dx, dy);
  }

  sprite(id, x, y, { flip = false } = {}) {
    const image = this.sprites[id];
    if (!image) throw new Error(`Unknown sprite: ${id}`);
    if (!flip) {
      this.ctx.drawImage(image, Math.round(x), Math.round(y));
      return;
    }
    this.ctx.save();
    this.ctx.translate(Math.round(x) + image.width, Math.round(y));
    this.ctx.scale(-1, 1);
    this.ctx.drawImage(image, 0, 0);
    this.ctx.restore();
  }

  // The sprite's shape in one flat colour.
  silhouette(id, x, y, color, { flip = false } = {}) {
    const key = `${id} ${color}`;
    if (!this.sprites[key]) {
      const image = copyOf(this.sprites[id]);
      const ctx = image.getContext('2d');
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, image.width, image.height);
      this.sprites[key] = image;
    }
    this.sprite(key, x, y, { flip });
  }

  // Part of a sprite, used for backdrops and overlays.
  crop(id, sx, sy, w, h, x, y) {
    this.ctx.drawImage(this.sprites[id], sx, sy, w, h, x, y, w, h);
  }

  size(id) {
    return this.sprites[id];
  }

  text(text, x, y, { color = 0, align = 'left', scale = 1 } = {}) {
    const width = textWidth(text) * scale;
    let cx = Math.round(align === 'center' ? x - width / 2 : align === 'right' ? x - width : x);
    this.ctx.fillStyle = COLORS[color] ?? color;
    for (const char of text) {
      const columns = glyph(char);
      columns.forEach((bits, i) => {
        for (let row = 0; row < 8; row++) {
          if (bits & (1 << row)) this.ctx.fillRect(cx + i * scale, y + row * scale, scale, scale);
        }
      });
      cx += (columns.length + 1) * scale;
    }
  }

  paragraph(text, x, y, maxWidth, options) {
    wrapText(text, maxWidth).forEach((line, i) => this.text(line, x, y + i * LINE_HEIGHT, options));
  }

  box(x, y, w, h) {
    this.rect(x + 1, y, w - 2, h, 0);
    this.rect(x, y + 1, w, h - 2, 0);
    this.rect(x + 1, y + 1, w - 2, h - 2, '#78a0d8');
    this.rect(x + 2, y + 2, w - 4, h - 4, 3);
  }

  // Small cream plate behind battle names and bars.
  plate(x, y, w, h) {
    this.rect(x + 1, y, w - 2, h, 0);
    this.rect(x, y + 1, w, h - 2, 0);
    this.rect(x + 1, y + 1, w - 2, h - 2, '#f8f0d8');
    this.rect(x + 1, y + h - 2, w - 2, 1, '#d8c8a0');
  }

  outlined(text, x, y, color, options) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1], [0, 2], [1, 2]]) {
      this.text(text, x + dx, y + dy, { ...options, color: 0 });
    }
    this.text(text, x, y, { ...options, color });
  }

  // Health turns yellow at half and red at a quarter unless a colour is given.
  bar(x, y, w, value, max, color = value / max <= 0.25 ? '#e04838' : value / max <= 0.5 ? '#f0b830' : '#48b850') {
    const inner = w - 2;
    const fill = value <= 0 ? 0 : Math.max(1, Math.round((inner * value) / max));
    this.rect(x, y, w, 5, 0);
    this.rect(x + 1, y + 1, inner, 3, '#687080');
    this.rect(x + 1, y + 1, fill, 3, color);
    this.rect(x + 1, y + 1, fill, 1, 'rgba(255, 255, 255, 0.45)');
  }

  cursor(x, y) {
    for (let i = 0; i < 4; i++) this.rect(x + i, y + i, 1, 7 - i * 2, '#e04838');
  }

  // A d20: hexagonal outline with the visible face in the middle.
  die(cx, cy, value, { spin = 0, highlight = false } = {}) {
    const points = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6 + spin;
      points.push([cx + Math.cos(a) * 14, cy + Math.sin(a) * 14]);
    }
    const inside = (x, y, inset) => points.every(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % 6];
      return ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) / 14 >= inset;
    });
    for (let y = -15; y <= 15; y++) {
      for (let x = -15; x <= 15; x++) {
        if (!inside(cx + x, cy + y, 0)) continue;
        this.rect(cx + x, cy + y, 1, 1, inside(cx + x, cy + y, 1.6) ? (highlight ? '#f8d048' : '#d04040') : 0);
      }
    }
    if (!spin) {
      const ink = highlight ? '#b88020' : '#902830';
      for (let i = 0; i < 3; i++) {
        this.rect(cx - 10 + i, cy - 8 + i, 1, 1, ink);
        this.rect(cx + 10 - i, cy - 8 + i, 1, 1, ink);
        this.rect(cx, cy + 8 + i, 1, 1, ink);
      }
    }
    this.text(String(value), cx + 1, cy - 3, { align: 'center', color: highlight ? 0 : 3 });
  }

  // Tap target, valid until the next frame. Only the scene that owns input registers these.
  hit(x, y, w, h, action) {
    this.hits.push({ x, y, w, h, action });
  }

  hitAt(x, y) {
    return this.hits.findLast((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
  }
}

function copyOf(source) {
  const image = document.createElement('canvas');
  image.width = source.width;
  image.height = source.height;
  image.getContext('2d').drawImage(source, 0, 0);
  return image;
}

function bake(rows, palette) {
  const image = document.createElement('canvas');
  image.width = rows[0].length;
  image.height = rows.length;
  const ctx = image.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = palette[c];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return image;
}
