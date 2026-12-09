// Stand-in art drawn in code, in the "soft clay backyard" palette. Each texture is only
// generated when real art has not already been loaded under the same key.
import { GAME } from '../config.js';
import { OBSTACLES } from './obstacles.js';

export const LAYER_H = { 'bg-hills-far': 320, 'bg-hills-near': 260, 'bg-fence': 140, 'bg-ground': 120 };
const TILE_W = 1024;

function make(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  draw(g, w, h);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Draws a hill that wraps around the tile edges so the layer repeats without a seam. */
function hill(g, cx, w, h, tileW, baseY, color) {
  g.fillStyle(color, 1);
  for (const dx of [-tileW, 0, tileW]) g.fillEllipse(cx + dx, baseY, w, h * 2);
}

const OB_DRAW = {
  rockSmall: (g, w, h) => { g.fillStyle(0x9d958a); g.fillRoundedRect(0, h * 0.15, w, h * 0.85, 18); g.fillStyle(0xd8d2c8); g.fillEllipse(w * 0.38, h * 0.4, w * 0.45, h * 0.35); },
  rockBig: (g, w, h) => { g.fillStyle(0x8f877c); g.fillRoundedRect(0, h * 0.12, w, h * 0.88, 26); g.fillStyle(0xcfc8bd); g.fillEllipse(w * 0.36, h * 0.38, w * 0.45, h * 0.32); },
  puddle: (g, w, h) => { g.fillStyle(0x5fb3e0); g.fillEllipse(w / 2, h / 2, w, h); g.fillStyle(0xb9e3f7); g.fillEllipse(w * 0.4, h * 0.4, w * 0.4, h * 0.35); },
  pot: (g, w, h) => { g.fillStyle(0x4caf50); g.fillCircle(w / 2, h * 0.22, w * 0.3); g.fillStyle(0xe57373); g.fillCircle(w * 0.5, h * 0.16, w * 0.12); g.fillStyle(0xc9713f); g.fillRoundedRect(w * 0.08, h * 0.42, w * 0.84, h * 0.58, 10); g.fillStyle(0xe08a55); g.fillRoundedRect(0, h * 0.4, w, h * 0.16, 8); },
  hose: (g, w, h) => { g.lineStyle(10, 0x2e9e5b); g.strokeEllipse(w * 0.35, h * 0.55, w * 0.6, h * 0.8); g.strokeEllipse(w * 0.65, h * 0.55, w * 0.6, h * 0.8); },
  cat: (g, w, h) => { g.fillStyle(0xf0a04b); g.fillEllipse(w * 0.55, h * 0.65, w * 0.85, h * 0.7); g.fillCircle(w * 0.2, h * 0.55, h * 0.36); g.fillTriangle(w * 0.06, h * 0.32, w * 0.16, h * 0.02, w * 0.24, h * 0.3); g.fillTriangle(w * 0.2, h * 0.3, w * 0.3, h * 0.02, w * 0.36, h * 0.34); g.lineStyle(3, 0x5a4632); g.lineBetween(w * 0.1, h * 0.58, w * 0.18, h * 0.58); g.lineBetween(w * 0.22, h * 0.58, w * 0.3, h * 0.58); },
  ball: (g, w, h) => { g.fillStyle(0xe8505b); g.fillCircle(w / 2, h / 2, w / 2); g.fillStyle(0xffffff); g.fillEllipse(w * 0.36, h * 0.32, w * 0.3, h * 0.2); g.fillStyle(0xffd84d); g.fillRect(w * 0.1, h * 0.46, w * 0.8, h * 0.1); },
  hedge: (g, w, h) => { g.fillStyle(0x3f8f4a); g.fillRoundedRect(0, h * 0.2, w, h * 0.8, 24); g.fillStyle(0x5aaf62); for (let i = 0; i < 5; i++) g.fillCircle(w * (0.12 + i * 0.19), h * 0.28, h * 0.28); },
};

export function makeStandins(scene) {
  make(scene, 'bg-sky', 64, GAME.height, (g, w, h) => {
    // gradients are WebGL-only, so the sky is painted as thin bands
    const top = [0xbf, 0xe6, 0xf7], bottom = [0xee, 0xf8, 0xfc], bands = 36;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const c = top.map((v, j) => Math.round(v + (bottom[j] - v) * k));
      g.fillStyle((c[0] << 16) | (c[1] << 8) | c[2]);
      g.fillRect(0, Math.floor((h * i) / bands), w, Math.ceil(h / bands) + 1);
    }
  });
  make(scene, 'bg-hills-far', TILE_W, LAYER_H['bg-hills-far'], (g, w, h) => {
    hill(g, 180, 620, 230, w, h, 0xb2dd9c); hill(g, 700, 760, 290, w, h, 0xb2dd9c);
  });
  make(scene, 'bg-hills-near', TILE_W, LAYER_H['bg-hills-near'], (g, w, h) => {
    hill(g, 380, 700, 210, w, h, 0x9fd48a); hill(g, 900, 540, 150, w, h, 0x9fd48a);
  });
  make(scene, 'bg-fence', 64, LAYER_H['bg-fence'], (g, w, h) => {
    g.fillStyle(0xe6d3b3); g.fillRect(0, h * 0.3, w, 12); g.fillRect(0, h * 0.7, w, 12);
    g.fillStyle(0xf4e3c8); g.fillRoundedRect(8, 0, 44, h, { tl: 22, tr: 22, bl: 0, br: 0 });
    g.fillStyle(0xfff3dc); g.fillRoundedRect(12, 6, 10, h - 6, 5);
  });
  make(scene, 'bg-ground', 256, LAYER_H['bg-ground'], (g, w, h) => {
    g.fillStyle(0x6fb556); g.fillRect(0, 0, w, h);
    g.fillStyle(0x8ccf6e); g.fillRect(0, 0, w, 26);
    g.fillStyle(0xa8de8c); g.fillRect(0, 0, w, 8);
    g.fillStyle(0x62a84b); for (const [x, y] of [[30, 60], [120, 84], [200, 52], [80, 100]]) g.fillEllipse(x, y, 26, 8);
  });
  for (const [type, def] of Object.entries(OBSTACLES)) make(scene, `ob-${type}`, def.w, def.h, OB_DRAW[type]);
  make(scene, 'prop-end', 220, 420, (g, w, h) => {
    g.fillStyle(0x4f9a52); g.fillCircle(w * 0.5, 120, 110); g.fillCircle(w * 0.25, 170, 80); g.fillCircle(w * 0.75, 170, 80);
    g.fillStyle(0x8a5a3c); g.fillRoundedRect(w * 0.36, 180, w * 0.28, h - 180, 16);
    g.fillStyle(0xa9744f); g.fillRoundedRect(w * 0.4, 190, w * 0.08, h - 200, 8);
  });
  make(scene, 'prop-bird', 90, 70, (g, w, h) => {
    g.fillStyle(0x4aa3df); g.fillEllipse(w * 0.5, h * 0.55, w * 0.7, h * 0.6);
    g.fillStyle(0x2f86c4); g.fillTriangle(w * 0.45, h * 0.5, w * 0.95, h * 0.1, w * 0.7, h * 0.65);
    g.fillStyle(0xf2a33a); g.fillTriangle(0, h * 0.55, w * 0.2, h * 0.42, w * 0.2, h * 0.66);
    g.fillStyle(0x222222); g.fillCircle(w * 0.3, h * 0.45, 4);
  });
  make(scene, 'prop-ball', 56, 56, OB_DRAW.ball);
  make(scene, 'prop-sneeze', 160, 120, (g, w, h) => {
    g.fillStyle(0xffffff, 0.9);
    for (const [x, y, r] of [[50, 60, 38], [90, 48, 44], [120, 70, 34], [80, 82, 30]]) g.fillCircle(x, y, r);
  });
  make(scene, 'shadow', 160, 36, (g, w, h) => { g.fillStyle(0x000000, 0.18); g.fillEllipse(w / 2, h / 2, w, h); });
}
