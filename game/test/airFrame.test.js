import { describe, it, expect } from 'vitest';
import { airFrame, JUMP_FRAMES } from '../src/logic/airFrame.js';

describe('airFrame', () => {
  it('shows take-off while rising fast', () => { expect(airFrame(-980)).toBe(JUMP_FRAMES.takeoff); });
  it('shows the tuck near the top', () => {
    expect(airFrame(-200)).toBe(JUMP_FRAMES.tuck);
    expect(airFrame(0)).toBe(JUMP_FRAMES.tuck);
    expect(airFrame(200)).toBe(JUMP_FRAMES.tuck);
  });
  it('shows the descent while falling', () => { expect(airFrame(700)).toBe(JUMP_FRAMES.descent); });
  it('never shows a ground pose in the air', () => {
    for (let vy = -1200; vy <= 1200; vy += 50) expect([1, 2, 3]).toContain(airFrame(vy));
  });
});
