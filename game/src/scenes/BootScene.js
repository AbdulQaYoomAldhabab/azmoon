import Phaser from 'phaser';
import { GAME, SFX } from '../config.js';
import { setManifest, createAnims } from '../game/az.js';
import { makeStandins } from '../game/standins.js';
import { makeUiTextures } from '../game/ui.js';

export default class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = this.add.rectangle(GAME.width / 2 - 200, GAME.height / 2, 0, 18, 0xf2a33a).setOrigin(0, 0.5);
    this.add.rectangle(GAME.width / 2, GAME.height / 2, 404, 22).setStrokeStyle(3, 0x5a4632);
    this.load.on('progress', (p) => { bar.width = 400 * p; });
    this.load.json('az-manifest', 'art/azmoon-game.json');
    this.load.once('filecomplete-json-az-manifest', (_k, _t, m) => {
      this.load.spritesheet('az', 'art/azmoon-game.png', { frameWidth: m.cell_width, frameHeight: m.cell_height });
    });
    for (const s of SFX) this.load.audio(s, `shared/sfx/${s}.wav`);
  }

  create() {
    setManifest(this.cache.json.get('az-manifest'));
    createAnims(this);
    makeStandins(this);
    makeUiTextures(this);
    this.scene.start('Title');
  }
}
