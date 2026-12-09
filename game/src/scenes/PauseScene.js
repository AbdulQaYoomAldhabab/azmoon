import Phaser from 'phaser';
import { GAME } from '../config.js';
import { TEAL, INK, makeButton, changeSetting, soundOn, applySound } from '../game/ui.js';

/** Shown over a paused chase. The game only resumes when the play button is tapped. */
export default class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  create() {
    this.add.rectangle(0, 0, GAME.width, GAME.height, 0x2c2456, 0.55).setOrigin(0).setInteractive();
    const cy = GAME.height / 2;
    makeButton(this, GAME.width / 2, cy, 'play', () => this.resumeGame(), { size: 190 });
    makeButton(this, GAME.width / 2 - 220, cy + 20, 'levels', () => this.leave(), { size: 110, color: TEAL });
    const sound = makeButton(this, GAME.width / 2 + 220, cy + 20, soundOn(this) ? 'soundOn' : 'soundOff', () => {
      changeSetting(this, 'sound', !soundOn(this));
      applySound(this);
      sound.icon.setTexture(soundOn(this) ? 'ui-soundOn' : 'ui-soundOff');
    }, { size: 110, color: INK });
    for (const code of ['ESC', 'P']) this.input.keyboard.addKey(code).on('down', () => this.resumeGame());
  }

  resumeGame() {
    this.scene.stop();
    this.scene.get('Chase').resumeGame();
  }

  leave() {
    this.scene.stop('Chase');
    this.scene.start('LevelSelect');
  }
}
