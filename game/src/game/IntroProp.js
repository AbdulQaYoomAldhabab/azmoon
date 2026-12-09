// The silly thing that knocks his head off at the start of a level.
import { GAME } from '../config.js';

export default class IntroProp {
  constructor(scene, kind) {
    this.scene = scene;
    this.kind = kind;
  }

  play(targetX, targetY, onHit) {
    const s = this.scene;
    if (this.kind === 'sneeze') {
      const puff = s.add.image(targetX + 30, targetY + 20, 'prop-sneeze').setDepth(11).setScale(0.2).setAlpha(0.95);
      s.tweens.add({ targets: puff, scale: 1.2, alpha: 0, duration: 500, ease: 'Quad.easeOut', onComplete: () => puff.destroy() });
      s.time.delayedCall(120, onHit);
      return;
    }
    const fromBird = this.kind === 'bird';
    const img = s.add.image(fromBird ? GAME.width + 80 : -80, fromBird ? 120 : targetY - 220, fromBird ? 'prop-bird' : 'prop-ball').setDepth(11);
    if (!fromBird) s.tweens.add({ targets: img, angle: 540, duration: 1400 });
    s.tweens.add({
      targets: img, x: targetX, y: targetY, duration: 700, ease: fromBird ? 'Sine.easeInOut' : 'Quad.easeIn',
      onComplete: () => {
        onHit();
        s.tweens.add({
          targets: img, x: fromBird ? -120 : GAME.width + 120, y: fromBird ? 60 : targetY - 260, duration: 900,
          ease: 'Quad.easeOut', onComplete: () => img.destroy(),
        });
      },
    });
  }
}
