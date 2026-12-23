let strings = {};
let fallback = {};

// Keys mix nesting and dots ("ui" holds "menu.attack"), so each level tries the longest match first.
export function lookup(tree, key) {
  if (typeof tree !== 'object' || tree === null) return undefined;
  if (key in tree) return tree[key];
  for (let i = key.lastIndexOf('.'); i > 0; i = key.lastIndexOf('.', i - 1)) {
    const found = lookup(tree[key.slice(0, i)], key.slice(i + 1));
    if (found !== undefined) return found;
  }
  return undefined;
}

export function setStrings(current, defaults = current) {
  strings = current;
  fallback = defaults;
}

export function t(key, params = {}) {
  const text = lookup(strings, key) ?? lookup(fallback, key);
  if (typeof text !== 'string') {
    console.error(`Missing translation: ${key}`);
    return key;
  }
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in params ? String(params[name]) : all));
}
