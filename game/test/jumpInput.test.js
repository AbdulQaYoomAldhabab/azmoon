import { describe, it, expect } from 'vitest';
import { JumpController } from '../src/logic/jumpInput.js';

const make = () => new JumpController({ bufferMs: 120, holdBoostMs: 220 });

describe('JumpController', () => {
  it('press on ground jumps once', () => {
    const j = make();
    j.press(0);
    expect(j.update(0, true).jump).toBe(true);
    expect(j.update(16, true).jump).toBe(false);
  });
  it('held through landing does not re-jump', () => {
    const j = make();
    j.press(0); j.update(0, true);
    j.update(250, false);
    j.land(500);
    expect(j.update(500, true).jump).toBe(false);
    expect(j.update(900, true).jump).toBe(false);
  });
  it('a press just before landing is buffered', () => {
    const j = make();
    j.press(0); j.update(0, true); j.release(50);
    j.press(400); expect(j.update(400, false).jump).toBe(false);
    j.land(480);
    expect(j.update(480, true).jump).toBe(true);
  });
  it('a stale buffered press is ignored', () => {
    const j = make();
    j.press(0); j.update(0, true); j.release(50);
    j.press(300); j.release(320);
    j.land(480);
    expect(j.update(480, true).jump).toBe(false);
  });
  it('presses in the air never double jump', () => {
    const j = make();
    j.press(0); j.update(0, true); j.release(40);
    j.press(100); expect(j.update(100, false).jump).toBe(false);
    j.release(120);
    j.press(200); expect(j.update(200, false).jump).toBe(false);
  });
  it('boosts only while held inside the window', () => {
    const j = make();
    j.press(0); j.update(0, true);
    expect(j.update(100, false).boosting).toBe(true);
    expect(j.update(250, false).boosting).toBe(false);
    const k = make();
    k.press(0); k.update(0, true); k.release(60);
    expect(k.update(80, false).boosting).toBe(false);
  });
});
