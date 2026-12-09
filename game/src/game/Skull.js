// His runaway skull, rolling ahead of the body.
import { GAME } from '../config.js';
import { AZ_SCALE, azFrame, azSpriteScale } from './az.js';
import { PLAYER_X } from './Player.js';

const CENTER_Y = 300 / 416;        // skull centre inside a head-roll cell
const RADIUS = 74 * AZ_SCALE;      // skull radius in game px
export const SKULL_GAP = { base: 420, perTrip: 120, max: 700 };

export function skullGap(trips) { return Math.min(SKULL_GAP.max, SKULL_GAP.base + SKULL_GAP.perTrip * trips); }

export default class Skull {
  constructor(scene) {
    this.scene = scene;
    this.rollY = GAME.groundY - RADIUS + 4;
    this.sprite = scene.add.sprite(0, 0, 'az', azFrame('head-roll', 0)).setOrigin(0.5, CENTER_Y)
      .setScale(azSpriteScale()).setDepth(9.5).setVisible(false);
    this.shadow = scene.add.image(0, GAME.groundY + 4, 'shadow').setScale(0.55).setDepth(9).setVisible(false);
    this.gap = SKULL_GAP.base;
    this.mode = 'hidden'; // hidden | fly | roll | fixed
    this.worldX = 0;
    this.bounce = 0;
  }

  /** Flies off his neck from (x, y) and lands rolling ahead of him. */
  popFrom(x, y) {
    this.mode = 'fly';
    this.sprite.setPosition(x, y).setVisible(true).play('head-roll');
    this.shadow.setVisible(true).setX(x);
    const tx = PLAYER_X + this.gap;
    this.scene.tweens.add({ targets: this.sprite, x: tx, duration: 650, ease: 'Sine.easeOut' });
    this.scene.tweens.add({
      targets: this.sprite, y: this.rollY, duration: 650, ease: 'Bounce.easeOut',
      onComplete: () => { if (this.mode === 'fly') this.mode = 'roll'; },
    });
  }

  /** While rolling: stay ahead of the body, further ahead after each trip. */
  update(dtMs, trips, distance) {
    if (this.mode === 'roll') {
      this.gap += (skullGap(trips) - this.gap) * Math.min(1, dtMs / 400);
      this.bounce += dtMs / 140;
      this.sprite.x = PLAYER_X + this.gap;
      this.sprite.y = this.rollY - Math.abs(Math.sin(this.bounce)) * 10;
    } else if (this.mode === 'fixed') {
      this.sprite.x = PLAYER_X + (this.worldX - distance);
    }
    this.shadow.x = this.sprite.x;
  }

  /** Rolls on to a fixed spot in the level (the tree) and stops there. */
  stopAt(worldX, distance, onStop) {
    this.scene.tweens.killTweensOf(this.sprite);
    this.worldX = distance + (this.sprite.x - PLAYER_X);
    this.mode = 'fixed';
    this.sprite.y = this.rollY;
    this.scene.tweens.add({
      targets: this, worldX, duration: 700, ease: 'Quad.easeOut',
      onComplete: () => { this.sprite.anims.stop(); this.sprite.setFrame(azFrame('head-roll', 0)); onStop?.(); },
    });
  }

  /** Hops up into his hands and disappears (the catch animation draws it from there). */
  hopTo(x, y, onDone) {
    this.mode = 'held';
    this.shadow.setVisible(false);
    this.scene.tweens.add({
      targets: this.sprite, x, y, duration: 200, ease: 'Quad.easeOut',
      onComplete: () => { this.sprite.setVisible(false); onDone?.(); },
    });
  }
}
