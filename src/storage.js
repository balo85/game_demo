export const SAVE_VERSION = 2;
const KEY = 'd20-taming.save';
const SETTINGS_KEY = 'd20-taming.settings';
const BACKUP_KEY = `${KEY}.bak`;

// Each entry turns a save of that version into the next one.
const MIGRATIONS = {
  1: ({ hero, ...rest }) => {
    const bestiary = {};
    for (const { monsterId } of hero.beasts) {
      bestiary[monsterId] ??= { seen: 0, defeated: 0, tamed: 0 };
      bestiary[monsterId].seen += 1;
      bestiary[monsterId].tamed += 1;
    }
    return { ...rest, hero: { ...hero, bestiary } };
  },
};

export const SPEEDS = [0.5, 1, 2];
const DEFAULT_SETTINGS = { speed: 1, music: true, sound: true };

export function loadSettings(store) {
  try {
    const saved = JSON.parse(store.getItem(SETTINGS_KEY)) ?? {};
    return {
      speed: SPEEDS.includes(saved.speed) ? saved.speed : DEFAULT_SETTINGS.speed,
      music: saved.music ?? DEFAULT_SETTINGS.music,
      sound: saved.sound ?? DEFAULT_SETTINGS.sound,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(store, settings) {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Settings still apply for this session when storage is blocked.
  }
}

export function save(store, state) {
  try {
    const previous = store.getItem(KEY);
    if (previous && parse(previous).status !== 'corrupt') store.setItem(BACKUP_KEY, previous);
    store.setItem(KEY, JSON.stringify({ version: SAVE_VERSION, ...state }));
    return true;
  } catch {
    return false;
  }
}

function parse(raw) {
  try {
    let data = JSON.parse(raw);
    if (!Number.isInteger(data?.version)) return { status: 'corrupt' };
    if (data.version > SAVE_VERSION) return { status: 'newer' };
    while (data.version < SAVE_VERSION) {
      const version = data.version + 1;
      data = { ...MIGRATIONS[data.version](data), version };
    }
    return { status: 'ok', data };
  } catch {
    return { status: 'corrupt' };
  }
}

// Status: ok, restored (main save unusable, backup loaded), empty, corrupt or newer.
export function load(store, isValid) {
  const read = (key) => {
    const raw = store.getItem(key);
    if (raw === null) return { status: 'empty' };
    const result = parse(raw);
    return result.status === 'ok' && !isValid(result.data) ? { status: 'corrupt' } : result;
  };
  try {
    const main = read(KEY);
    if (main.status !== 'corrupt') return main;
    const backup = read(BACKUP_KEY);
    return backup.status === 'ok' ? { status: 'restored', data: backup.data } : main;
  } catch {
    return { status: 'empty' };
  }
}

const count = (n) => Number.isInteger(n) && n >= 0;

export function createValidator({ classes, monsters, items, maps, isWalkable }) {
  return ({ hero, position }) => {
    try {
      return (
        hero.classId in classes &&
        count(hero.level) && hero.level >= 1 &&
        count(hero.hp) && hero.hp >= 1 &&
        [hero.xp, hero.resource, hero.gold, hero.nextUid].every(count) &&
        Object.entries(hero.items).every(([id, n]) => id in items && count(n)) &&
        hero.beasts.every((b) => count(b.uid) && b.monsterId in monsters && count(b.hp)) &&
        (hero.activeUid === null || hero.beasts.some((b) => b.uid === hero.activeUid)) &&
        Object.entries(hero.bestiary).every(([id, e]) => (
          id in monsters && [e.seen, e.defeated, e.tamed].every(count)
        )) &&
        position.mapId in maps &&
        ['up', 'down', 'left', 'right'].includes(position.facing) &&
        isWalkable(position.mapId, position.x, position.y)
      );
    } catch {
      return false;
    }
  };
}
