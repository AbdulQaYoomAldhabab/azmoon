import Phaser from 'phaser';
import { GAME, PHYSICS } from './config.js';
import BootScene from './scenes/BootScene.js';
import ChaseScene from './scenes/ChaseScene.js';
import PauseScene from './scenes/PauseScene.js';
import TitleScene from './scenes/TitleScene.js';
import LevelSelectScene from './scenes/LevelSelectScene.js';
import ResultScene from './scenes/ResultScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#f6efe2',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: GAME.width, height: GAME.height },
  physics: { default: 'arcade', arcade: { gravity: { y: PHYSICS.gravity }, debug: false } },
  scene: [BootScene, TitleScene, LevelSelectScene, ChaseScene, ResultScene, PauseScene],
});
if (import.meta.env.DEV) window.__game = game;

// After a rotation or resize, make sure the canvas refits the screen.
const refit = () => setTimeout(() => game.scale.refresh(), 150);
window.addEventListener('resize', refit);
window.addEventListener('orientationchange', refit);
