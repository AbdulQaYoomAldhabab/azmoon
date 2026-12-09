import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PHYSICS } from '../src/config.js';
import { OBSTACLES, OBSTACLE_TYPES, sizeFromArt, catalogWithArt } from '../src/game/obstacles.js';
import { LEVELS, validateLevel } from '../src/logic/levels.js';

const entry = (w, h, hit) => ({ frame: { x: 0, y: 0, w, h }, hit: hit ?? { x: w * 0.15, y: h * 0.25, w: w * 0.7, h: h * 0.75 } });

describe('obstacle art sizes', () => {
  it('keeps roughly the designed area and the art aspect', () => {
    const d = sizeFromArt(OBSTACLES.rockSmall, entry(400, 200));
    expect(d.w / d.h).toBeCloseTo(2, 1);
    expect(Math.abs(d.w * d.h - 70 * 50)).toBeLessThan(200);
  });
  it('turns the art hit box into game px measured up from the ground', () => {
    const d = sizeFromArt({ w: 100, h: 100 }, entry(200, 200, { x: 20, y: 100, w: 160, h: 100 }));
    expect(d).toMatchObject({ w: 100, h: 100, hit: { x: 10, y: 0, w: 80, h: 50 } });
  });
  it('never makes an obstacle too tall to jump', () => {
    const d = sizeFromArt(OBSTACLES.pot, entry(100, 900));
    expect(d.h).toBeLessThanOrEqual(110);
    expect(d.w / d.h).toBeCloseTo(100 / 900, 1);
  });
  it('ignores missing or broken entries', () => {
    const c = catalogWithArt({ rockSmall: { frame: { x: 0, y: 0, w: 0, h: 0 } }, nonsense: entry(10, 10) });
    expect(c.rockSmall).toEqual(OBSTACLES.rockSmall);
    expect(Object.keys(c).sort()).toEqual([...OBSTACLE_TYPES].sort());
    expect(catalogWithArt(null)).toEqual(OBSTACLES);
  });
  it('the shipped obstacle sheet, if present, covers every obstacle and keeps all levels fair', () => {
    const path = 'public/art/obstacles.json';
    if (!fs.existsSync(path)) return;
    const m = JSON.parse(fs.readFileSync(path, 'utf8'));
    for (const type of OBSTACLE_TYPES) {
      const e = m[type];
      expect(e, type).toBeTruthy();
      expect(e.hit.x).toBeGreaterThanOrEqual(0);
      expect(e.hit.y).toBeGreaterThanOrEqual(0);
      expect(e.hit.x + e.hit.w).toBeLessThanOrEqual(e.frame.w);
      expect(e.hit.y + e.hit.h).toBeLessThanOrEqual(e.frame.h);
    }
    const catalog = catalogWithArt(m);
    for (const l of LEVELS) expect(validateLevel(l, PHYSICS, catalog), `level ${l.id}`).toEqual([]);
  });
});
