import { describe, it, expect } from 'vitest';
import { GAME, AZMOON, PHYSICS, TRIP } from '../src/config.js';

describe('config', () => {
  it('ground line is inside the screen', () => { expect(GAME.groundY).toBeLessThan(GAME.height); });
  it('a trip costs 1.5 seconds', () => { expect(TRIP.penaltyMs).toBe(1500); });
  it('jump buffer is 120 ms', () => { expect(PHYSICS.bufferMs).toBe(120); });
  it('uses the sprite sheet baseline', () => { expect(AZMOON.baselineY).toBe(406); });
});
