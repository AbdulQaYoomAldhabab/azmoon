import Phaser from 'phaser';
import { GAME } from '../config.js';
import { t } from '../logic/i18n.js';
import Backdrop from '../game/Backdrop.js';
import { makeAz } from '../game/az.js';
import { INK, TEAL, addText, makeButton, getLang, changeSetting, soundOn, applySound, textStyle } from '../game/ui.js';

export default class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const lang = getLang(this);
    applySound(this);
    new Backdrop(this);
    makeAz(this, 330, GAME.groundY, 'dance').setDepth(10);
    this.add.image(330, GAME.groundY + 4, 'shadow').setDepth(9);

    addText(this, 800, 190, t(lang, 'title'), lang === 'ar' ? 76 : 68, lang).setDepth(10).setStroke('#ffffff', 12);
    makeButton(this, 800, 390, 'play', () => this.scene.start('LevelSelect'), { size: 200 }).setDepth(10);
    addText(this, 800, 530, t(lang, 'play'), 46, lang).setDepth(10).setStroke('#ffffff', 8);

    // language: shows the language you would switch to
    const langBtn = this.add.container(GAME.width - 210, 70).setDepth(10);
    const disc = this.add.circle(0, 0, 46, TEAL).setStrokeStyle(5, 0xffffff).setInteractive({ useHandCursor: true });
    const label = this.add.text(0, 0, lang === 'ar' ? 'EN' : 'ع', textStyle(lang === 'ar' ? 34 : 44, '#ffffff')).setOrigin(0.5).setPadding(6, 10, 6, 10);
    langBtn.add([disc, label]);
    disc.on('pointerup', () => { changeSetting(this, 'lang', lang === 'ar' ? 'en' : 'ar'); this.scene.restart(); });

    const sound = makeButton(this, GAME.width - 90, 70, soundOn(this) ? 'soundOn' : 'soundOff', () => {
      changeSetting(this, 'sound', !soundOn(this));
      applySound(this);
      sound.icon.setTexture(soundOn(this) ? 'ui-soundOn' : 'ui-soundOff');
    }, { size: 92, color: INK }).setDepth(10);

    for (const code of ['SPACE', 'ENTER']) this.input.keyboard.addKey(code).on('down', () => this.scene.start('LevelSelect'));
  }
}
