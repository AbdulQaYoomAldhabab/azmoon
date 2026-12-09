import { describe, it, expect } from 'vitest';
import { loadProgress, saveLevelResult, setSetting, isUnlocked } from '../src/logic/progress.js';

const DEFAULTS = { stars: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], lang: null, sound: true };
const mem = (initial) => {
  const m = new Map(initial ? [['azmoon-chase-v1', initial]] : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
};
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

describe('progress', () => {
  it('falls back to defaults when storage throws', () => { expect(loadProgress(broken)).toEqual(DEFAULTS); });
  it('falls back to defaults on junk JSON', () => { expect(loadProgress(mem('{not json'))).toEqual(DEFAULTS); });
  it('falls back to defaults on a non-object value', () => { expect(loadProgress(mem('42'))).toEqual(DEFAULTS); });
  it('pads a short stars list to 10', () => {
    const p = loadProgress(mem(JSON.stringify({ stars: [3], lang: 'ar', sound: false })));
    expect(p).toEqual({ stars: [3, 0, 0, 0, 0, 0, 0, 0, 0, 0], lang: 'ar', sound: false });
  });
  it('clamps silly star values', () => {
    const p = loadProgress(mem(JSON.stringify({ stars: [9, -2, 'x'] })));
    expect(p.stars.slice(0, 3)).toEqual([3, 0, 0]);
  });
  it('still returns updated progress when saving throws', () => {
    expect(saveLevelResult(loadProgress(broken), 0, 2, broken).stars[0]).toBe(2);
  });
  it('keeps the best stars for a level', () => {
    const s = mem();
    let p = saveLevelResult(loadProgress(s), 2, 3, s);
    p = saveLevelResult(p, 2, 1, s);
    expect(p.stars[2]).toBe(3);
    expect(loadProgress(s).stars[2]).toBe(3);
  });
  it('saves settings', () => {
    const s = mem();
    setSetting(setSetting(loadProgress(s), 'lang', 'ar', s), 'sound', false, s);
    expect(loadProgress(s)).toMatchObject({ lang: 'ar', sound: false });
  });
  it('unlocks level 1 always and the next level after any finish', () => {
    const s = mem();
    const p = loadProgress(s);
    expect(isUnlocked(p, 0)).toBe(true);
    expect(isUnlocked(p, 1)).toBe(false);
    expect(isUnlocked(saveLevelResult(p, 0, 1, s), 1)).toBe(true);
  });
});
