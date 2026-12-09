import { GAME } from '../config.js';

// How fast each layer moves compared with the ground.
const LAYERS = [
  { key: 'bg-sky', factor: 0, bottom: GAME.height, stretch: true },
  { key: 'bg-hills-far', factor: 0.15, bottom: GAME.groundY - 30 },
  { key: 'bg-hills-near', factor: 0.35, bottom: GAME.groundY - 20 },
  { key: 'bg-fence', factor: 0.6, bottom: GAME.groundY - 14 },
  { key: 'bg-ground', factor: 1, bottom: GAME.height },
];

export const GROUND_DEPTH = 4;

export default class Backdrop {
  constructor(scene) {
    this.layers = LAYERS.map((l, i) => {
      const h = scene.textures.get(l.key).getSourceImage().height;
      const t = scene.add.tileSprite(0, l.bottom - (l.stretch ? GAME.height : h), GAME.width, l.stretch ? GAME.height : h, l.key)
        .setOrigin(0, 0).setDepth(i);
      return { t, factor: l.factor };
    });
  }

  scroll(dx) { for (const l of this.layers) l.t.tilePositionX += dx * l.factor; }
}
