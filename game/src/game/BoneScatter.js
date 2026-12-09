// Azmoon's headless body bursting into its separate bones and pulling itself back together.
// The skull is never part of it: during a chase his head is rolling far ahead.
import { AZMOON } from '../config.js';
import { AZ_SCALE, azFrame, azSpriteScale, getManifest } from './az.js';

/** The bone layers used for a trip, bottom to top: everything except the skull. */
export function scatterPieces(stackOrder) { return stackOrder.filter((name) => name !== 'skull'); }

const rnd = (a, b) => a + Math.random() * (b - a);

export default class BoneScatter {
  constructor(scene) {
    this.scene = scene;
    this.pieces = [];
  }

  /** Bones fly apart from a body standing at (x, groundY), pile up, then fly home. */
  play(x, groundY, totalMs, onDone) {
    this.clear();
    const m = getManifest();
    const names = [...m.rows.layers0.pieces, ...m.rows.layers1.pieces];
    const bodyW = AZMOON.cellW * AZ_SCALE * 0.5;
    scatterPieces(m.bones.stack_order).forEach((name, i) => {
      const idx = names.indexOf(name);
      const [px, py] = m.bones.pivots[name];
      const home = { x: x + (px - AZMOON.centerX) * AZ_SCALE, y: groundY - (AZMOON.baselineY - py) * AZ_SCALE };
      const img = this.scene.add.image(home.x, home.y, 'az', azFrame(idx < 8 ? 'layers0' : 'layers1', idx % 8))
        .setOrigin(px / AZMOON.cellW, py / AZMOON.cellH).setScale(azSpriteScale()).setDepth(10 + i * 0.01);
      const pile = { x: home.x + rnd(-bodyW * 0.85, bodyW * 0.85), y: groundY - rnd(4, 18) };
      const pop = { x: (home.x + pile.x) / 2, y: Math.min(home.y, pile.y) - rnd(30, 110) };
      const spin = rnd(-200, 200);
      this.scene.tweens.chain({
        targets: img,
        tweens: [
          { x: pop.x, y: pop.y, angle: spin * 0.4, duration: totalMs * 0.12, ease: 'Quad.easeOut' },
          { x: pile.x, y: pile.y, angle: spin, duration: totalMs * 0.18, ease: 'Quad.easeIn' },
          { y: pile.y - 8, duration: totalMs * 0.04, yoyo: true, ease: 'Quad.easeOut' },
          { x: home.x, y: home.y, angle: 0, delay: totalMs * 0.22 + i * 6, duration: totalMs * 0.3, ease: 'Back.easeOut' },
        ],
      });
      this.pieces.push(img);
    });
    this.timer = this.scene.time.delayedCall(totalMs, () => { this.clear(); onDone?.(); });
  }

  clear() {
    this.timer?.remove();
    this.timer = null;
    for (const p of this.pieces) { this.scene.tweens.killTweensOf(p); p.destroy(); }
    this.pieces = [];
  }
}
