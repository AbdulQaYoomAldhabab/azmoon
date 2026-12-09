// Shared UI pieces: icon textures drawn in code, big round buttons, text style, and settings.
import { loadProgress, setSetting } from '../logic/progress.js';
import { pickDefaultLang } from '../logic/i18n.js';
import { safePlay } from '../logic/safeSound.js';

export const INK = 0x5a4632;
export const CREAM = 0xfff6e6;
export const ORANGE = 0xf2a33a;
export const TEAL = 0x1fa99a;
export const FONT = '"Baloo Bhaijaan 2", ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Segoe UI", Tahoma, sans-serif';

export function textStyle(size, color = '#5a4632') {
  return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color };
}

/** Adds text; Arabic is laid out right-to-left. */
export function addText(scene, x, y, str, size, lang, color) {
  const style = textStyle(size, color);
  if (lang === 'ar') style.rtl = true;
  return scene.add.text(x, y, str, style).setOrigin(0.5).setPadding(8, 12, 8, 12);
}

function starPoints(cx, cy, outer, inner) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer, a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

const ICONS = {
  play: (g, s) => { g.fillTriangle(s * 0.38, s * 0.28, s * 0.38, s * 0.72, s * 0.74, s * 0.5); },
  pause: (g, s) => { g.fillRoundedRect(s * 0.3, s * 0.28, s * 0.14, s * 0.44, 5); g.fillRoundedRect(s * 0.56, s * 0.28, s * 0.14, s * 0.44, 5); },
  next: (g, s) => { g.fillTriangle(s * 0.3, s * 0.28, s * 0.3, s * 0.72, s * 0.62, s * 0.5); g.fillRoundedRect(s * 0.64, s * 0.28, s * 0.1, s * 0.44, 4); },
  replay: (g, s) => {
    g.lineStyle(s * 0.09, 0xffffff); g.beginPath(); g.arc(s / 2, s / 2, s * 0.22, -Math.PI * 0.35, Math.PI * 1.25); g.strokePath();
    g.fillTriangle(s * 0.5, s * 0.16, s * 0.5, s * 0.42, s * 0.7, s * 0.27);
  },
  levels: (g, s) => { for (const x of [0.3, 0.54]) for (const y of [0.3, 0.54]) g.fillRoundedRect(s * x, s * y, s * 0.17, s * 0.17, 4); },
  back: (g, s) => { g.fillTriangle(s * 0.66, s * 0.28, s * 0.66, s * 0.72, s * 0.3, s * 0.5); },
  soundOn: (g, s) => {
    g.fillRect(s * 0.26, s * 0.42, s * 0.12, s * 0.16); g.fillTriangle(s * 0.36, s * 0.5, s * 0.54, s * 0.28, s * 0.54, s * 0.72);
    g.lineStyle(s * 0.06, 0xffffff); g.beginPath(); g.arc(s * 0.56, s * 0.5, s * 0.14, -0.9, 0.9); g.strokePath();
    g.beginPath(); g.arc(s * 0.56, s * 0.5, s * 0.24, -0.9, 0.9); g.strokePath();
  },
  soundOff: (g, s) => {
    g.fillRect(s * 0.26, s * 0.42, s * 0.12, s * 0.16); g.fillTriangle(s * 0.36, s * 0.5, s * 0.54, s * 0.28, s * 0.54, s * 0.72);
    g.lineStyle(s * 0.07, 0xffffff); g.lineBetween(s * 0.62, s * 0.4, s * 0.78, s * 0.6); g.lineBetween(s * 0.78, s * 0.4, s * 0.62, s * 0.6);
  },
};

export function makeUiTextures(scene) {
  const S = 128;
  for (const [name, draw] of Object.entries(ICONS)) {
    if (scene.textures.exists(`ui-${name}`)) continue;
    const g = scene.make.graphics({ add: false });
    g.fillStyle(0xffffff);
    draw(g, S);
    g.generateTexture(`ui-${name}`, S, S);
    g.destroy();
  }
  for (const [key, fill, line] of [['ui-star', 0xffc93c, 0xd98e00], ['ui-star-empty', 0xe9dcc6, 0xcdbb9c]]) {
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({ add: false });
    g.fillStyle(fill); g.lineStyle(6, line);
    const pts = starPoints(64, 66, 56, 26);
    g.fillPoints(pts, true); g.strokePoints(pts, true);
    g.generateTexture(key, 128, 128);
    g.destroy();
  }
  if (!scene.textures.exists('ui-lock')) {
    const g = scene.make.graphics({ add: false });
    g.lineStyle(12, 0xb9a88a); g.beginPath(); g.arc(64, 54, 24, Math.PI, 0); g.strokePath();
    g.fillStyle(0xb9a88a); g.fillRoundedRect(28, 54, 72, 56, 12);
    g.generateTexture('ui-lock', 128, 128);
    g.destroy();
  }
}

/** A big round button with an icon. Returns a container; `onTap` fires on release. */
export function makeButton(scene, x, y, icon, onTap, { size = 110, color = ORANGE } = {}) {
  const shadow = scene.add.circle(0, 6, size / 2, 0x000000, 0.15);
  const disc = scene.add.circle(0, 0, size / 2, color).setStrokeStyle(5, 0xffffff);
  const img = scene.add.image(0, 0, `ui-${icon}`).setDisplaySize(size * 0.92, size * 0.92);
  const c = scene.add.container(x, y, [shadow, disc, img]);
  c.icon = img;
  disc.setInteractive({ useHandCursor: true });
  disc.on('pointerdown', () => c.setScale(0.93));
  disc.on('pointerout', () => c.setScale(1));
  disc.on('pointerup', () => { c.setScale(1); onTap(); });
  return c;
}

/** Row of 3 stars; returns the images so they can be animated. */
export function makeStars(scene, x, y, count, size = 48, gap = 8) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    out.push(scene.add.image(x + (i - 1) * (size + gap), y, i < count ? 'ui-star' : 'ui-star-empty').setDisplaySize(size, size));
  }
  return out;
}

// ───────── settings and progress, shared through the game registry ─────────

export function getProgress(scene) {
  let p = scene.registry.get('progress');
  if (!p) { p = loadProgress(); scene.registry.set('progress', p); }
  return p;
}

export function setProgress(scene, p) { scene.registry.set('progress', p); return p; }

export function getLang(scene) {
  return getProgress(scene).lang ?? pickDefaultLang(globalThis.navigator?.languages);
}

export function changeSetting(scene, key, value) {
  return setProgress(scene, setSetting(getProgress(scene), key, value));
}

export function soundOn(scene) { return getProgress(scene).sound; }

export function applySound(scene) { scene.sound.mute = !soundOn(scene); }

/** Plays a sound effect if sound is on and the file loaded; never throws. */
export function playSfx(scene, key, volume = 1) {
  return soundOn(scene) && safePlay(scene.sound, scene.cache.audio, key, { volume });
}
