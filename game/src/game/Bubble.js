// A speech bubble for Azmoon's short lines.
import { GAME } from '../config.js';
import { addText } from './ui.js';

export default class Bubble {
  constructor(scene) { this.scene = scene; this.current = null; }

  show(text, lang, anchorX, anchorY, ms = 1800) {
    this.current?.destroy();
    const s = this.scene;
    const label = addText(s, 0, 0, text, 34, lang);
    const w = label.width + 36, h = label.height + 14;
    const g = s.add.graphics();
    g.fillStyle(0xffffff, 0.96); g.lineStyle(4, 0x5a4632);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.fillTriangle(-34, h / 2 - 2, -8, h / 2 - 2, -40, h / 2 + 22);
    const x = Math.min(GAME.width - w / 2 - 16, Math.max(w / 2 + 16, anchorX));
    const y = Math.max(h / 2 + 110, anchorY);
    const c = s.add.container(x, y, [g, label]).setDepth(40).setScale(0.6).setAlpha(0);
    s.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 160, ease: 'Back.easeOut' });
    s.time.delayedCall(ms, () => {
      if (!c.active) return;
      s.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() });
    });
    this.current = c;
    return c;
  }
}
