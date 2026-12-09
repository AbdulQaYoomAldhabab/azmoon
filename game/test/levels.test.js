import { describe, it, expect } from 'vitest';
import { PHYSICS } from '../src/config.js';
import { OBSTACLES } from '../src/game/obstacles.js';
import { LEVELS, validateLevel, levelDurationSec, minGap, maxJumpHeight } from '../src/logic/levels.js';

const density = (l) => l.obstacles.length / l.length;
const base = () => ({ id: 99, speed: 300, length: 15000, intro: 'bird', obstacles: [{ type: 'rockSmall', x: 2000 }, { type: 'puddle', x: 4000 }] });

describe('levels', () => {
  it('there are 10 levels with ids 1..10', () => {
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
  it('every shipped level is valid', () => {
    for (const l of LEVELS) expect(validateLevel(l, PHYSICS), `level ${l.id}`).toEqual([]);
  });
  it('each level lasts 45–60 seconds', () => {
    for (const l of LEVELS) {
      expect(levelDurationSec(l)).toBeGreaterThanOrEqual(45);
      expect(levelDurationSec(l)).toBeLessThanOrEqual(60);
    }
  });
  it('difficulty ramps: speed and obstacle density never go down', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].speed).toBeGreaterThanOrEqual(LEVELS[i - 1].speed);
      expect(density(LEVELS[i])).toBeGreaterThanOrEqual(density(LEVELS[i - 1]));
    }
  });
  it('level 1 is gentle', () => {
    expect(LEVELS[0].obstacles.length).toBeLessThanOrEqual(8);
    for (const o of LEVELS[0].obstacles) expect(['rockSmall', 'puddle', 'ball']).toContain(o.type);
  });
  it('intros are bird, ball or sneeze', () => {
    for (const l of LEVELS) expect(['bird', 'ball', 'sneeze']).toContain(l.intro);
  });
  it('a tap jump clears the tallest obstacle', () => {
    const tallest = Math.max(...Object.values(OBSTACLES).map((o) => o.hit.y + o.hit.h));
    expect(maxJumpHeight(PHYSICS)).toBeGreaterThan(tallest + 20);
  });
  it('accepts a good level', () => { expect(validateLevel(base(), PHYSICS)).toEqual([]); });
  it('rejects an obstacle near the finish', () => {
    const l = base(); l.obstacles.push({ type: 'ball', x: 14900 });
    expect(validateLevel(l, PHYSICS)).not.toEqual([]);
  });
  it('rejects obstacles too close together', () => {
    const l = base(); l.obstacles[1].x = 2050;
    expect(validateLevel(l, PHYSICS)).not.toEqual([]);
  });
  it('rejects an unknown obstacle type', () => {
    const l = base(); l.obstacles[0].type = 'dragon';
    expect(validateLevel(l, PHYSICS)).not.toEqual([]);
  });
  it('rejects an obstacle right at the start', () => {
    const l = base(); l.obstacles[0].x = 600;
    expect(validateLevel(l, PHYSICS)).not.toEqual([]);
  });
  it('minGap grows with speed', () => { expect(minGap(420, PHYSICS)).toBeGreaterThan(minGap(300, PHYSICS)); });
});
