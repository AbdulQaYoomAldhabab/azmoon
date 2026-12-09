import { describe, it, expect } from 'vitest';
import { STRINGS, pickDefaultLang, t, randomLine } from '../src/logic/i18n.js';

describe('i18n', () => {
  it('picks Arabic for Arabic devices', () => { expect(pickDefaultLang(['ar-SA', 'en'])).toBe('ar'); });
  it('picks English otherwise', () => {
    expect(pickDefaultLang(['en-US'])).toBe('en');
    expect(pickDefaultLang(['fr-FR', 'ar'])).toBe('en');
    expect(pickDefaultLang([])).toBe('en');
    expect(pickDefaultLang(undefined)).toBe('en');
  });
  it('both languages have the same keys', () => {
    expect(Object.keys(STRINGS.ar).sort()).toEqual(Object.keys(STRINGS.en).sort());
  });
  it('has the menu labels', () => {
    for (const k of ['title', 'play', 'next', 'levels', 'turnDevice']) {
      expect(typeof t('en', k)).toBe('string');
      expect(typeof t('ar', k)).toBe('string');
    }
  });
  it("Azmoon's lines are short and present in both languages", () => {
    for (const lang of ['ar', 'en']) for (const k of ['start', 'catch']) {
      expect(STRINGS[lang][k].length).toBeGreaterThanOrEqual(4);
      for (const line of STRINGS[lang][k]) expect(line.length).toBeLessThanOrEqual(40);
      expect(STRINGS[lang][k]).toContain(randomLine(lang, k));
    }
  });
  it('falls back to English for an unknown language', () => { expect(t('xx', 'play')).toBe(STRINGS.en.play); });
});
