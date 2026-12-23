import { glyph, textWidth, wrapText, LINE_HEIGHT } from './font.js';

export const WIDTH = 160;
export const HEIGHT = 144;
export const TILE = 16;
export const COLORS = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'];

export class Renderer {
  constructor(canvas, sprites) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.sprites = {};
    for (const [id, rows] of Object.entries(sprites)) this.sprites[id] = bake(rows);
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
    this.clear(3);
  }

  clear(color) {
    this.rect(0, 0, WIDTH, HEIGHT, color);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = COLORS[color];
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

  size(id) {
    return this.sprites[id];
  }

  text(text, x, y, { color = 0, align = 'left', scale = 1 } = {}) {
    const width = textWidth(text) * scale;
    let cx = Math.round(align === 'center' ? x - width / 2 : align === 'right' ? x - width : x);
    this.ctx.fillStyle = COLORS[color];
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
    this.rect(x, y, w, h, 0);
    this.rect(x + 1, y + 1, w - 2, h - 2, 3);
    this.rect(x + 2, y + 2, w - 4, h - 4, 1);
    this.rect(x + 3, y + 3, w - 6, h - 6, 3);
  }

  bar(x, y, w, value, max) {
    const inner = w - 2;
    const fill = value <= 0 ? 0 : Math.max(1, Math.round((inner * value) / max));
    this.rect(x, y, w, 5, 0);
    this.rect(x + 1, y + 1, inner, 3, 3);
    this.rect(x + 1, y + 1, fill, 3, value / max <= 0.25 ? 0 : 1);
  }

  cursor(x, y) {
    for (let i = 0; i < 4; i++) this.rect(x + i, y + i, 1, 7 - i * 2, 0);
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
        this.rect(cx + x, cy + y, 1, 1, inside(cx + x, cy + y, 1.6) ? (highlight ? 0 : 3) : 0);
      }
    }
    if (!spin) {
      const ink = highlight ? 3 : 1;
      for (let i = 0; i < 3; i++) {
        this.rect(cx - 10 + i, cy - 8 + i, 1, 1, ink);
        this.rect(cx + 10 - i, cy - 8 + i, 1, 1, ink);
        this.rect(cx, cy + 8 + i, 1, 1, ink);
      }
    }
    this.text(String(value), cx + 1, cy - 3, { align: 'center', color: highlight ? 3 : 0 });
  }

  // Tap target, valid until the next frame. Only the scene that owns input registers these.
  hit(x, y, w, h, action) {
    this.hits.push({ x, y, w, h, action });
  }

  hitAt(x, y) {
    return this.hits.findLast((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
  }
}

function bake(rows) {
  const image = document.createElement('canvas');
  image.width = rows[0].length;
  image.height = rows.length;
  const ctx = image.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = COLORS[c];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return image;
}
