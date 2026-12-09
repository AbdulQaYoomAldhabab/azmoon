// Writes src/levels/level01..10.json. Deterministic, so levels can be regenerated after tuning.
// Usage: node scripts/make-levels.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'levels');
const UNLOCK = ['rockSmall', 'puddle', 'ball', 'pot', 'hose', 'rockBig', 'cat', 'hedge'];
const INTROS = ['bird', 'ball', 'sneeze'];
let seed = 20261209;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

fs.mkdirSync(out, { recursive: true });
for (let i = 0; i < 10; i++) {
  const speed = Math.round(300 + (120 * i) / 9);            // 300 → 420 px/s
  const length = Math.round((speed * (49 + i * 0.5)) / 100) * 100; // 49–53.5 s
  const count = Math.round((length / 10000) * (5 + i * 0.65)); // density 5 → ~10.9 per 10 000 px
  const types = UNLOCK.slice(0, Math.min(UNLOCK.length, 3 + i));
  const from = 1900, to = length - 1100;
  const slot = (to - from) / count;
  const obstacles = [];
  for (let k = 0; k < count; k++) {
    const jitter = (rnd() - 0.5) * slot * 0.45;
    let x = Math.round((from + slot * (k + 0.5) + jitter) / 10) * 10;
    // keep a fair run-up after the previous obstacle: 1.6 s of running at this level's speed
    if (obstacles.length) x = Math.max(x, obstacles[obstacles.length - 1].x + Math.round(speed * 1.6 / 10) * 10);
    // newer obstacle types show up a bit more often so each level feels different
    const t = rnd() < 0.35 ? types[types.length - 1] : types[Math.floor(rnd() * types.length)];
    obstacles.push({ type: t, x });
  }
  const level = { id: i + 1, speed, length, intro: INTROS[i % 3], obstacles };
  fs.writeFileSync(path.join(out, `level${String(i + 1).padStart(2, '0')}.json`), JSON.stringify(level, null, 1) + '\n');
  console.log(level.id, speed, length, count, (length / speed).toFixed(1) + 's');
}
