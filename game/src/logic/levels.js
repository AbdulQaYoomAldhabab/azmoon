import { OBSTACLES } from '../game/obstacles.js';
import l01 from '../levels/level01.json';
import l02 from '../levels/level02.json';
import l03 from '../levels/level03.json';
import l04 from '../levels/level04.json';
import l05 from '../levels/level05.json';
import l06 from '../levels/level06.json';
import l07 from '../levels/level07.json';
import l08 from '../levels/level08.json';
import l09 from '../levels/level09.json';
import l10 from '../levels/level10.json';

export const LEVELS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10];

const START_CLEAR = 1500; // no obstacles while the intro plays out
const END_CLEAR = 800;    // nothing near the finish
const INTROS = ['bird', 'ball', 'sneeze'];

export function levelDurationSec(level) { return level.length / level.speed; }

/** Height of a plain tap jump, in px. */
export function maxJumpHeight(physics) { return (physics.jumpVelocity ** 2) / (2 * physics.gravity); }

/** Ground covered during one tap jump, plus a margin to land and react. */
export function minGap(speed, physics) {
  const airtime = (2 * Math.abs(physics.jumpVelocity)) / physics.gravity;
  return speed * airtime * 1.15;
}

/** Returns a list of problems; an empty list means the level can be played fairly. */
export function validateLevel(level, physics, catalog = OBSTACLES) {
  const problems = [];
  if (!(level.speed > 0) || !(level.length > 0)) problems.push('speed and length must be positive');
  if (!INTROS.includes(level.intro)) problems.push(`unknown intro "${level.intro}"`);
  const gap = minGap(level.speed, physics);
  const jump = maxJumpHeight(physics);
  let prev = null;
  for (const o of level.obstacles ?? []) {
    const def = catalog[o.type];
    if (!def) { problems.push(`unknown obstacle type "${o.type}"`); continue; }
    if (o.x < START_CLEAR) problems.push(`${o.type} at ${o.x} is too close to the start`);
    if (o.x > level.length - END_CLEAR) problems.push(`${o.type} at ${o.x} is too close to the finish`);
    if (def.hit.y + def.hit.h > jump - 20) problems.push(`${o.type} is too tall to jump`);
    if (prev) {
      if (o.x <= prev.x) problems.push(`obstacles out of order at ${o.x}`);
      const need = gap + (def.w + catalog[prev.type].w) / 2;
      if (o.x - prev.x < need) problems.push(`${o.type} at ${o.x} is too close to the one before`);
    }
    prev = o;
  }
  return problems;
}
