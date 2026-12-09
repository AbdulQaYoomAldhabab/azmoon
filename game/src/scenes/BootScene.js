import Phaser from 'phaser';
import { GAME, SFX } from '../config.js';
import { setManifest, createAnims } from '../game/az.js';
import { makeStandins } from '../game/standins.js';
import { makeUiTextures } from '../game/ui.js';
import { preloadArt, buildArtTextures } from '../game/art.js';
import { JUMP_FRAMES } from '../logic/airFrame.js';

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
    this.load.spritesheet('headless-jump', 'art/headless-jump.png', { frameWidth: 384, frameHeight: 416 });
    preloadArt(this);
    for (const s of SFX) this.load.audio(s, `shared/sfx/${s}.wav`);
  }

  create() {
    setManifest(this.cache.json.get('az-manifest'));
    createAnims(this);
    if (this.textures.exists('headless-jump') && !this.anims.exists('headless-land')) {
      this.anims.create({ key: 'headless-land', frameRate: 16, repeat: 0,
        frames: this.anims.generateFrameNumbers('headless-jump', { frames: [JUMP_FRAMES.squash, JUMP_FRAMES.recover] }) });
    }
    buildArtTextures(this);
    makeStandins(this);
    makeUiTextures(this);
    this.scene.start('Title');
  }
}
