// Saved progress. Every storage access is guarded: private browsing, full or missing storage
// must never stop the game.
const KEY = 'azmoon-chase-v1';
const LEVEL_COUNT = 10;

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function clean(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.stars) ? src.stars : [];
  const stars = Array.from({ length: LEVEL_COUNT }, (_, i) => {
    const n = Math.floor(Number(list[i]));
    return Number.isFinite(n) ? Math.min(3, Math.max(0, n)) : 0;
  });
  return {
    stars,
    lang: src.lang === 'ar' || src.lang === 'en' ? src.lang : null,
    sound: typeof src.sound === 'boolean' ? src.sound : true,
  };
}

function write(progress, storage) {
  try { storage?.setItem(KEY, JSON.stringify(progress)); } catch { /* keep playing without saving */ }
  return progress;
}

export function loadProgress(storage = defaultStorage()) {
  try { return clean(JSON.parse(storage?.getItem(KEY) ?? 'null')); } catch { return clean(null); }
}

export function saveLevelResult(progress, index, stars, storage = defaultStorage()) {
  const next = { ...progress, stars: progress.stars.slice() };
  next.stars[index] = Math.max(next.stars[index] || 0, stars);
  return write(next, storage);
}

export function setSetting(progress, key, value, storage = defaultStorage()) {
  return write({ ...progress, [key]: value }, storage);
}

export function isUnlocked(progress, index) {
  return index === 0 || progress.stars[index - 1] > 0;
}
