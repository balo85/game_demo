import { Audio } from './audio.js';
import { setStrings, t } from './i18n.js';
import { Input } from './input.js';
import { Renderer } from './renderer.js';
import { createHero, createRng } from './rules.js';
import { createValidator, load, save } from './storage.js';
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

  frame(dt) {
    this.time += dt;
    this.input.poll();
    const { tap } = this.input;
    const target = tap && this.renderer.hitAt(tap.x, tap.y);
    if (target) target.action();
    else {
      if (tap && !this.renderer.hits.length) this.input.pressed ??= 'a';
      this.scene.update(dt);
    }
    this.draw();
  }

  draw() {
    this.renderer.begin();
    const from = Math.max(0, this.scenes.findLastIndex((s) => s.opaque));
    this.scenes.slice(from).forEach((s) => s.draw(this.renderer, s === this.scene));
  }
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const config = await fetchJson('config.json');
  const language = config.defaultLanguage;
  const [strings, classes, monsters, items, npcs, maps, sprites] = await Promise.all([
    fetchJson(`locales/${language}.json`),
    ...['classes', 'monsters', 'items', 'npcs', 'maps', 'sprites'].map((name) => fetchJson(`data/${name}.json`)),
  ]);
  setStrings(strings);
  document.documentElement.lang = language;
  document.title = t('ui.title');
  for (const element of document.querySelectorAll('[data-aria]')) {
    element.setAttribute('aria-label', t(element.dataset.aria));
  }

  const canvas = document.querySelector('canvas');
  const audio = new Audio();
  const renderer = new Renderer(canvas, sprites);
  const input = new Input({ canvas, pad: document.querySelector('#controls'), onGesture: () => audio.unlock() });
  // ?seed=N makes every roll repeatable, ?debug exposes the game object for playtests.
  const seed = params.has('seed') ? Number(params.get('seed')) : crypto.getRandomValues(new Uint32Array(1))[0];
  const game = new Game({ config, classes, monsters, items, npcs, maps, renderer, input, audio, rng: createRng(seed) });
  if (params.has('debug')) window.game = game;

  new ResizeObserver(() => renderer.fit()).observe(canvas.parentElement);
  renderer.fit();
  game.push(new TitleScene(game));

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
