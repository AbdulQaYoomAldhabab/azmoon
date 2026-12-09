// Real art, loaded under the same texture keys the code-drawn stand-ins use. Anything that
// fails to load is simply left out, and the stand-in for that key is drawn instead.
import { OBSTACLES, applyArtManifest } from './obstacles.js';

const LAYERS = { 'bg-sky': 'jpg', 'bg-hills-far': 'png', 'bg-hills-near': 'png', 'bg-fence': 'png', 'bg-ground': 'png' };
// prop name in props.json → texture key and height on screen (game px)
const PROPS = { 'end-tree': ['prop-end', 420], bird: ['prop-bird', 80], ball: ['prop-ball', 60], sneeze: ['prop-sneeze', 120] };

export function preloadArt(scene) {
  for (const [key, ext] of Object.entries(LAYERS)) scene.load.image(key, `art/${key}.${ext}`);
  for (const sheet of ['obstacles', 'props']) {
    scene.load.image(`${sheet}-sheet`, `art/${sheet}.png`);
    scene.load.json(`${sheet}-manifest`, `art/${sheet}.json`);
  }
}

/** Cuts one item out of a sheet into its own texture, drawn at its size on screen. */
function cut(scene, sheetKey, frame, key, w, h) {
  if (scene.textures.exists(key) || w < 1 || h < 1) return;
  const src = scene.textures.get(sheetKey).getSourceImage();
  const tex = scene.textures.createCanvas(key, w, h);
  tex.context.drawImage(src, frame.x, frame.y, frame.w, frame.h, 0, 0, w, h);
  tex.refresh();
}

const usable = (e) => e?.frame?.w > 0 && e?.frame?.h > 0;

export function buildArtTextures(scene) {
  const obstacles = scene.cache.json.get('obstacles-manifest');
  if (obstacles && typeof obstacles === 'object' && scene.textures.exists('obstacles-sheet')) {
    applyArtManifest(obstacles);
    for (const [type, def] of Object.entries(OBSTACLES)) {
      if (usable(obstacles[type])) cut(scene, 'obstacles-sheet', obstacles[type].frame, `ob-${type}`, def.w, def.h);
    }
  }
  const props = scene.cache.json.get('props-manifest');
  if (props && typeof props === 'object' && scene.textures.exists('props-sheet')) {
    for (const [name, [key, height]] of Object.entries(PROPS)) {
      const e = props[name];
      if (usable(e)) cut(scene, 'props-sheet', e.frame, key, Math.round((height * e.frame.w) / e.frame.h), height);
    }
  }
}
