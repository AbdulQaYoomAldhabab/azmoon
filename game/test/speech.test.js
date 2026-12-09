import { describe, it, expect } from 'vitest';
import { say } from '../src/logic/speech.js';

class FakeUtterance { constructor(text) { this.text = text; } }
const synthWith = (voices, speak) => {
  const calls = [];
  return { calls, getVoices: () => voices, cancel() {}, speak: speak ?? ((u) => calls.push(u)) };
};

describe('say', () => {
  it('does nothing without speech support', () => { expect(say('hi', 'en', null, FakeUtterance)).toBe(false); });
  it('does nothing when no voice is installed', () => {
    expect(say('hi', 'en', synthWith([]), FakeUtterance)).toBe(false);
  });
  it('does nothing when no voice matches the language', () => {
    const s = synthWith([{ lang: 'en-US', name: 'Sam' }]);
    expect(say('مرحبا', 'ar', s, FakeUtterance)).toBe(false);
    expect(s.calls).toHaveLength(0);
  });
  it('speaks with a voice of the right language', () => {
    const s = synthWith([{ lang: 'en-US', name: 'Sam' }, { lang: 'ar_SA', name: 'Majed' }]);
    expect(say('مسكته!', 'ar', s, FakeUtterance)).toBe(true);
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0].voice.name).toBe('Majed');
    expect(s.calls[0].lang).toBe('ar_SA');
    expect(s.calls[0].text).toBe('مسكته!');
  });
  it('survives a speech engine that throws', () => {
    const s = synthWith([{ lang: 'en-GB', name: 'Kate' }], () => { throw new Error('boom'); });
    expect(say('hi', 'en', s, FakeUtterance)).toBe(false);
  });
  it('survives getVoices throwing', () => {
    expect(say('hi', 'en', { getVoices() { throw new Error('x'); }, speak() {} }, FakeUtterance)).toBe(false);
  });
});
