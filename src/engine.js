import { Audio } from './audio.js';
import { setStrings, t } from './i18n.js';
import { Input } from './input.js';
import { textWidth } from './font.js';
import { Renderer, WIDTH } from './renderer.js';
import { createHero, createRng } from './rules.js';
import { createValidator, load, loadSettings, save, saveSettings, SPEEDS } from './storage.js';
import { TitleScene } from './title.js';

const byId = (list) => Object.fromEntries(list.map((entry) => [entry.id, entry]));

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

class Game {
  constructor({ config, classes, monsters, items, npcs, maps, renderer, input, audio, rng }) {
    Object.assign(this, { config, npcs, renderer, input, audio, rng });
    this.classes = byId(classes);
    this.monsters = byId(monsters);
    this.items = byId(items);
    this.maps = { ...byId(maps.maps), tiles: maps.tiles };
    this.scenes = [];
    this.time = 0;
    this.toast = null;
    this.settings = loadSettings(localStorage);
    this.applySettings();
    this.hero = null;
    this.position = null;
    this.isValidSave = createValidator({
      classes: this.classes,
      monsters: this.monsters,
      items: this.items,
      maps: byId(maps.maps),
      isWalkable: (...args) => this.isWalkable(...args),
    });
  }

  applySettings() {
    this.audio.enabled = this.settings.sound;
    this.audio.setMusicEnabled(this.settings.music);
  }

  changeSetting(name, value) {
    this.settings[name] = value;
    this.applySettings();
    saveSettings(localStorage, this.settings);
  }

  cycleSpeed() {
    this.changeSetting('speed', SPEEDS[(SPEEDS.indexOf(this.settings.speed) + 1) % SPEEDS.length]);
  }

  get speedLabel() {
    return t('ui.menu.speed_value', { n: this.settings.speed });
  }

  // What the rules need: the hero plus the data that describes them.
  get world() {
    return {
      hero: this.hero,
      cls: this.classes[this.hero.classId],
      config: this.config,
      monsters: this.monsters,
      items: this.items,
    };
  }

  get scene() {
    return this.scenes.at(-1);
  }

  push(scene) {
    this.scenes.push(scene);
  }

  pop() {
    this.scenes.pop();
    this.scene?.resume?.();
  }

  replace(scene) {
    this.scenes = [scene];
  }

  isWalkable(mapId, x, y) {
    const tile = this.maps.tiles[this.maps[mapId].rows[y]?.[x]];
    return Boolean(tile) && !tile.solid
      && !this.npcs.some((n) => n.position.mapId === mapId && n.position.x === x && n.position.y === y);
  }

  newGame() {
    const { classId, ...position } = this.config.newGame;
    this.hero = createHero(this.classes[classId]);
    this.position = position;
  }

  save() {
    return save(localStorage, { hero: this.hero, position: this.position });
  }

  loadSave() {
    return load(localStorage, this.isValidSave);
  }

  restore({ hero, position }) {
    this.hero = hero;
    this.position = position;
  }

  frame(realDt) {
    const dt = realDt * this.settings.speed;
    this.time += dt;
    this.input.poll();
    if (this.toast && (this.toast.time -= realDt) <= 0) this.toast = null;
    if (this.input.pressed === 'speed') {
      this.cycleSpeed();
      this.scene.refresh?.();
      this.toast = { text: `${t('ui.menu.speed')} ${this.speedLabel}`, time: 1.2 };
    }
    const { tap } = this.input;
    const target = tap && this.renderer.hitAt(tap.x, tap.y);
    if (target) target.action();
    else {
      if (tap && !this.renderer.hits.length) this.input.pressed ??= 'a';
      this.scene.update(dt);
    }
    this.audio.playMusic(this.scenes.findLast((s) => s.music)?.music ?? null);
    this.draw();
  }

  draw() {
    this.renderer.begin();
    const from = Math.max(0, this.scenes.findLastIndex((s) => s.opaque));
    this.scenes.slice(from).forEach((s) => s.draw(this.renderer, s === this.scene));
    if (!this.toast) return;
    const width = textWidth(this.toast.text) + 14;
    this.renderer.box(WIDTH - width, 0, width, 18);
    this.renderer.text(this.toast.text, WIDTH - 7, 6, { align: 'right' });
  }
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const config = await fetchJson('config.json');
  const language = config.defaultLanguage;
  const [strings, classes, monsters, items, npcs, maps, sprites, music] = await Promise.all([
    fetchJson(`locales/${language}.json`),
    ...['classes', 'monsters', 'items', 'npcs', 'maps', 'sprites', 'music'].map((name) => fetchJson(`data/${name}.json`)),
  ]);
  setStrings(strings);
  document.documentElement.lang = language;
  document.title = t('ui.title');
  for (const element of document.querySelectorAll('[data-aria]')) {
    element.setAttribute('aria-label', t(element.dataset.aria));
  }

  const canvas = document.querySelector('canvas');
  const audio = new Audio(music);
  const renderer = new Renderer(canvas, sprites);
  const input = new Input({ canvas, pad: document.querySelector('#controls'), onGesture: () => audio.unlock() });
  // ?seed=N makes every roll repeatable, ?debug exposes the game object for playtests.
  const seed = params.has('seed') ? Number(params.get('seed')) : crypto.getRandomValues(new Uint32Array(1))[0];
  const game = new Game({ config, classes, monsters, items, npcs, maps, renderer, input, audio, rng: createRng(seed) });
  if (params.has('debug')) window.game = game;

  new ResizeObserver(() => renderer.fit()).observe(canvas.parentElement);
  renderer.fit();
  game.push(new TitleScene(game));

  document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
