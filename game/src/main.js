import Phaser from 'phaser';
import { GAME, PHYSICS } from './config.js';
import BootScene from './scenes/BootScene.js';
import ChaseScene from './scenes/ChaseScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#f6efe2',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: GAME.width, height: GAME.height },
  physics: { default: 'arcade', arcade: { gravity: { y: PHYSICS.gravity }, debug: false } },
  scene: [BootScene, ChaseScene],
});
if (import.meta.env.DEV) window.__game = game;
