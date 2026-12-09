import { GAME, PHYSICS } from '../config.js';
import { makeAz, azFrame } from './az.js';

export const PLAYER_X = 320;
// Forgiving trip box around his legs and ribs, relative to his feet.
const HIT = { halfW: 26, h: 130 };

export default class Player {
  constructor(scene) {
    this.scene = scene;
    this.shadow = scene.add.image(PLAYER_X, GAME.groundY + 4, 'shadow').setDepth(9);
    this.sprite = makeAz(scene, PLAYER_X, GAME.groundY, 'headless-run').setDepth(10);
    this.alt = 0; // height above the ground, px
    this.vy = 0;
    this.mode = 'run';
  }

  get grounded() { return this.alt <= 0; }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    const s = this.sprite;
    s.setVisible(mode !== 'hidden');
    this.shadow.setVisible(mode !== 'hidden');
    if (mode === 'run') s.play('headless-run');
    else if (mode === 'run-headed') s.play('run-headed');
    else if (mode === 'air') this.playAir();
    else if (mode === 'pop') s.play('head-pop');
    else if (mode === 'catch') s.play('head-catch');
    else if (mode === 'wave') s.play('wave');
  }

  playAir() {
    const s = this.sprite;
    if (this.scene.anims.exists('headless-jump')) s.play('headless-jump');
    else { s.anims.stop(); s.setFrame(azFrame('headless-run', 2)); }
  }

  jump() {
    this.vy = PHYSICS.jumpVelocity;
    this.alt = 0.01;
    this.setMode('air');
  }

  /** Returns true on the frame he lands. */
  step(dtMs, boosting) {
    if (this.grounded) return false;
    const dt = dtMs / 1000;
    const g = PHYSICS.gravity * (boosting && this.vy < 0 ? PHYSICS.holdGravityFactor : 1);
    this.vy += g * dt;
    this.alt -= this.vy * dt;
    let landed = false;
    if (this.alt <= 0) { this.alt = 0; this.vy = 0; landed = true; this.setMode('run'); }
    this.sprite.y = GAME.groundY - this.alt;
    this.shadow.setScale(Math.max(0.5, 1 - this.alt / 500));
    return landed;
  }

  /** Stops any jump and puts him back on the ground. */
  ground() { this.alt = 0; this.vy = 0; this.sprite.y = GAME.groundY; this.shadow.setScale(1); }

  hitBox() {
    return { left: PLAYER_X - HIT.halfW, right: PLAYER_X + HIT.halfW, bottom: this.alt, top: this.alt + HIT.h };
  }
}
