// On-screen display during a chase: stars, how close he is to the end, level number, pause.
import { GAME } from '../config.js';
import { azFrame } from './az.js';
import { INK, ORANGE, makeButton, makeStars, textStyle } from './ui.js';

const BAR = { x: 300, y: 58, w: 560, h: 20 };

export default class Hud {
  constructor(scene) {
    this.scene = scene;
    const d = 50;
    this.stars = makeStars(scene, 120, 58, 3, 54, 6);
    this.stars.forEach((s) => s.setDepth(d));
    scene.add.rectangle(BAR.x, BAR.y, BAR.w, BAR.h, 0xffffff, 0.75).setOrigin(0, 0.5).setStrokeStyle(4, 0xffffff).setDepth(d);
    this.fill = scene.add.rectangle(BAR.x, BAR.y, 0, BAR.h, ORANGE).setOrigin(0, 0.5).setDepth(d);
    scene.add.image(BAR.x + BAR.w + 26, BAR.y - 4, 'prop-end').setDisplaySize(30, 56).setDepth(d);
    this.marker = scene.add.image(BAR.x, BAR.y, 'az', azFrame('head-roll', 0)).setOrigin(0.5, 300 / 416).setScale(0.2).setDepth(d + 1);
    this.level = scene.add.text(GAME.width - 190, 58, '', textStyle(44)).setOrigin(0.5).setDepth(d).setStroke('#ffffff', 8);
    this.pauseBtn = makeButton(scene, GAME.width - 84, 64, 'pause', () => this.pauseCb?.(), { size: 92, color: INK }).setDepth(d);
  }

  setStars(n) { this.stars.forEach((s, i) => s.setTexture(i < n ? 'ui-star' : 'ui-star-empty')); }

  setProgress(p) {
    const k = Math.min(1, Math.max(0, p));
    this.fill.width = BAR.w * k;
    this.marker.x = BAR.x + BAR.w * k;
  }

  setLevel(n) { this.level.setText(String(n)); }

  onPause(cb) { this.pauseCb = cb; }
}
