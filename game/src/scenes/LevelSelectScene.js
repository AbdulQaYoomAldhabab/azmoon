import Phaser from 'phaser';
import { GAME } from '../config.js';
import { LEVELS } from '../logic/levels.js';
import { isUnlocked } from '../logic/progress.js';
import { t } from '../logic/i18n.js';
import Backdrop from '../game/Backdrop.js';
import { INK, CREAM, ORANGE, addText, makeButton, makeStars, getLang, getProgress, textStyle } from '../game/ui.js';

const TILE = { w: 190, h: 190, gapX: 34, gapY: 40 };

export default class LevelSelectScene extends Phaser.Scene {
  constructor() { super('LevelSelect'); }

  create() {
    const lang = getLang(this);
    const progress = getProgress(this);
    new Backdrop(this);
    this.add.rectangle(0, 0, GAME.width, GAME.height, 0xffffff, 0.35).setOrigin(0).setDepth(5);
    addText(this, GAME.width / 2, 78, t(lang, 'levels'), 58, lang).setDepth(10).setStroke('#ffffff', 10);
    makeButton(this, 84, 78, 'back', () => this.scene.start('Title'), { size: 92, color: INK }).setDepth(10);

    const cols = 5;
    const totalW = cols * TILE.w + (cols - 1) * TILE.gapX;
    const x0 = (GAME.width - totalW) / 2 + TILE.w / 2;
    const y0 = 270;
    LEVELS.forEach((level, i) => {
      const x = x0 + (i % cols) * (TILE.w + TILE.gapX);
      const y = y0 + Math.floor(i / cols) * (TILE.h + TILE.gapY);
      const open = isUnlocked(progress, i);
      const g = this.add.graphics().setDepth(10);
      g.fillStyle(0x000000, 0.12); g.fillRoundedRect(x - TILE.w / 2, y - TILE.h / 2 + 8, TILE.w, TILE.h, 30);
      g.fillStyle(open ? CREAM : 0xe6dccb); g.lineStyle(6, open ? ORANGE : 0xcdbb9c);
      g.fillRoundedRect(x - TILE.w / 2, y - TILE.h / 2, TILE.w, TILE.h, 30);
      g.strokeRoundedRect(x - TILE.w / 2, y - TILE.h / 2, TILE.w, TILE.h, 30);
      if (!open) { this.add.image(x, y, 'ui-lock').setDisplaySize(96, 96).setDepth(11); return; }
      this.add.text(x, y - 28, String(level.id), textStyle(84)).setOrigin(0.5).setDepth(11);
      makeStars(this, x, y + 56, progress.stars[i], 42, 4).forEach((s) => s.setDepth(11));
      const zone = this.add.zone(x, y, TILE.w, TILE.h).setInteractive({ useHandCursor: true }).setDepth(12);
      zone.on('pointerup', () => this.scene.start('Chase', { levelIndex: i }));
    });
  }
}
