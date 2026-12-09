import Phaser from 'phaser';
import { GAME } from '../config.js';
import { LEVELS } from '../logic/levels.js';
import { t } from '../logic/i18n.js';
import Backdrop from '../game/Backdrop.js';
import { makeAz } from '../game/az.js';
import { INK, TEAL, addText, makeButton, getLang } from '../game/ui.js';

export default class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }

  init(data) { this.levelIndex = data?.levelIndex ?? 0; this.stars = data?.stars ?? 1; }

  create() {
    const lang = getLang(this);
    new Backdrop(this);
    this.add.rectangle(0, 0, GAME.width, GAME.height, 0xffffff, 0.3).setOrigin(0).setDepth(5);
    makeAz(this, 300, GAME.groundY, this.stars === 3 ? 'dance' : 'laugh').setDepth(10);
    this.add.image(300, GAME.groundY + 4, 'shadow').setDepth(9);

    const cx = 800;
    for (let i = 0; i < 3; i++) {
      const got = i < this.stars;
      const star = this.add.image(cx + (i - 1) * 170, 200 - (i === 1 ? 30 : 0), got ? 'ui-star' : 'ui-star-empty')
        .setDisplaySize(150, 150).setDepth(10);
      if (!got) continue;
      const full = star.scale;
      star.setScale(0).setAngle(-90);
      this.tweens.add({ targets: star, scale: full, angle: 0, delay: 250 + i * 280, duration: 380, ease: 'Back.easeOut',
        onStart: () => this.sound.play('sparkle', { volume: 0.6 }) });
    }
    this.time.delayedCall(250 + this.stars * 280, () => this.sound.play('tada'));

    const hasNext = this.levelIndex + 1 < LEVELS.length;
    const goNext = () => this.scene.start('Chase', { levelIndex: this.levelIndex + 1 });
    const replay = () => this.scene.start('Chase', { levelIndex: this.levelIndex });
    const levels = () => this.scene.start('LevelSelect');
    const y = 440;
    makeButton(this, cx - 210, y + 10, 'levels', levels, { size: 110, color: TEAL }).setDepth(10);
    makeButton(this, cx + 210, y + 10, 'replay', replay, { size: 110, color: INK }).setDepth(10);
    if (hasNext) {
      makeButton(this, cx, y, 'next', goNext, { size: 180 }).setDepth(10);
      addText(this, cx, y + 130, t(lang, 'next'), 42, lang).setDepth(10).setStroke('#ffffff', 8);
    } else {
      makeButton(this, cx, y, 'levels', levels, { size: 180 }).setDepth(10);
    }
    for (const code of ['SPACE', 'ENTER']) this.input.keyboard.addKey(code).on('down', hasNext ? goNext : levels);
  }
}
