// Helpers for Azmoon's packed sprite sheet (texture key 'az', built by tools/pack_game_sheet.py).
import { AZMOON } from '../config.js';

export const AZ_SCALE = AZMOON.displayHeight / AZMOON.standingHeight; // source px → game px
export const AZ_ORIGIN = { x: AZMOON.centerX / AZMOON.cellW, y: AZMOON.baselineY / AZMOON.cellH };

let manifest = null;
export function setManifest(m) { manifest = m; }
export function getManifest() { return manifest; }

/** Frame index of frame i in an animation row. */
export function azFrame(key, i = 0) { return manifest.rows[key].row * manifest.columns + i; }

/** Scale to apply to a sprite using the packed sheet so he stands displayHeight tall. */
export function azSpriteScale() { return AZ_SCALE / manifest.scale; }

export function createAnims(scene) {
  for (const [key, r] of Object.entries(manifest.rows)) {
    if (!r.fps || scene.anims.exists(key)) continue;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers('az', { start: azFrame(key, 0), end: azFrame(key, r.frames - 1) }),
      frameRate: r.fps,
      repeat: r.loop ? -1 : 0,
    });
  }
}

/** A sprite of Azmoon standing with his soles at (x, y). */
export function makeAz(scene, x, y, anim) {
  const s = scene.add.sprite(x, y, 'az', azFrame(anim, 0)).setOrigin(AZ_ORIGIN.x, AZ_ORIGIN.y).setScale(azSpriteScale());
  s.play(anim);
  return s;
}
