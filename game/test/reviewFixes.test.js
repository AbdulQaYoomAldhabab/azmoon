import { describe, it, expect } from 'vitest';
import { JumpController } from '../src/logic/jumpInput.js';
import { safePlay } from '../src/logic/safeSound.js';
import { isUsableSheet } from '../src/logic/artManifest.js';

const make = () => new JumpController({ bufferMs: 120, holdBoostMs: 220 });

describe('several fingers', () => {
  it('a finger resting on the screen does not block later taps', () => {
    const j = make();
    j.press(0, 'thumb'); expect(j.update(0, true).jump).toBe(true);
    j.land(700); j.update(700, true);
    j.press(1000, 'tap'); expect(j.update(1000, true).jump).toBe(true);
  });
  it('overlapping taps from two thumbs each count', () => {
    const j = make();
    j.press(0, 'a'); expect(j.update(0, true).jump).toBe(true);
    j.press(700, 'b');            // second thumb down before the first lifts, just before landing
    j.release(720, 'a');
    j.land(750);
    expect(j.update(750, true).jump).toBe(true);
  });
  it('the same finger or key repeating is still one press', () => {
    const j = make();
    j.press(0, 'key'); j.update(0, true);
    j.land(700);
    j.press(710, 'key');
    expect(j.update(710, true).jump).toBe(false);
  });
  it('the boost ends when the finger that jumped lifts, not another one', () => {
    const j = make();
    j.press(0, 'rest'); j.update(0, true); j.land(700); j.update(700, true);
    j.press(1000, 'tap'); j.update(1000, true);
    expect(j.update(1100, false).boosting).toBe(true);
    j.release(1110, 'tap');
    expect(j.update(1120, false).boosting).toBe(false);
  });
  it('releaseAll forgets every finger', () => {
    const j = make();
    j.press(0, 'a'); j.press(0, 'b'); j.update(0, true); j.releaseAll();
    j.land(700);
    j.press(800, 'a'); expect(j.update(800, true).jump).toBe(true);
  });
});

describe('landing buffer with frame slack', () => {
  it('a press stamped one frame early still gets the full 120 ms', () => {
    const j = make();
    j.press(0, 'a'); j.update(0, true); j.release(50, 'a');
    j.press(366, 'a');                     // really pressed at ~382, stamped with the previous frame
    expect(j.update(500, true, 17).jump).toBe(true);
  });
  it('without slack the same press is too old', () => {
    const j = make();
    j.press(366, 'a');
    expect(j.update(500, true).jump).toBe(false);
  });
});

describe('safePlay', () => {
  const sound = () => { const calls = []; return { calls, play: (k, c) => { calls.push([k, c]); return true; } }; };
  it('plays a loaded sound', () => {
    const s = sound();
    expect(safePlay(s, { exists: () => true }, 'boing', { volume: 0.5 })).toBe(true);
    expect(s.calls).toEqual([['boing', { volume: 0.5 }]]);
  });
  it('skips a sound that never loaded', () => {
    const s = sound();
    expect(safePlay(s, { exists: () => false }, 'boing')).toBe(false);
    expect(s.calls).toHaveLength(0);
  });
  it('survives a sound engine that throws', () => {
    expect(safePlay({ play() { throw new Error('x'); } }, { exists: () => true }, 'boing')).toBe(false);
  });
});

describe('isUsableSheet', () => {
  const m = { cell_width: 288, cell_height: 312, columns: 8, scale: 0.75, rows: { idle: { row: 0, frames: 8, fps: 8, loop: true } } };
  it('accepts the packed sheet manifest', () => { expect(isUsableSheet(m)).toBe(true); });
  it('rejects a missing or broken one', () => {
    expect(isUsableSheet(undefined)).toBe(false);
    expect(isUsableSheet('<!doctype html>')).toBe(false);
    expect(isUsableSheet({ ...m, rows: {} })).toBe(false);
    expect(isUsableSheet({ ...m, cell_width: 0 })).toBe(false);
  });
});
