// Azmoon's stage: a transparent, click-through, full-screen canvas.
// Port of Sources/Stage.swift. Coordinates are y-up from the bottom-left of the screen (like AppKit);
// they are flipped only when drawing.
'use strict';

const api = window.azmoon;
const CELL_W = 384, CELL_H = 416, FOOT = 10, CHAR_PX = 396;

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

let settings = { lang: 'ar', size: 220, sfx: true, voice: true, bubbles: true, pitch: 1.3, rate: 0.5, voiceIDs: {} };
let phrases = { ar: {}, en: {} };
let W = innerWidth, H = innerHeight, floorY = 0, dpr = devicePixelRatio || 1;
let w = 0, h = 0;                      // one sprite cell, scaled so the character is `settings.size` tall

function updateSize() {
  h = settings.size * CELL_H / CHAR_PX;
  w = h * CELL_W / CELL_H;
}
updateSize();

// ───────────────────────── frames (decoded per move, dropped afterwards) ─────────────────────────

const BASE = ['idle', 'runRight', 'fall', 'dangle', 'landDizzy', 'wave', 'waiting', 'review'];
const ACT_CLIPS = {
  peekBottom: ['peek'], runAcross: [], sidePeek: [], dropIn: [], dance: ['dance'], spin: ['spin'],
  fallApart: ['collapse', 'pile', 'reassemble'], moonwalk: ['moonwalk'], tip: ['talk'], hopAcross: [],
  closeUp: ['talk'], hangTop: ['hang'], headChase: ['headPop', 'headless', 'headCatch', 'headRoll'],
  laugh: ['laugh'], stretch: ['stretch'], drink: ['drink'], nap: ['sleep'], sneak: ['sneak'], armWave: ['armWave'],
};
const clipCache = new Map();           // name → { promise, data: {img, n} | null }

function loadClip(name) {
  let e = clipCache.get(name);
  if (!e) {
    const img = new Image();
    img.src = `../assets/clips/${name}.png`;
    e = { data: null, promise: null };
    e.promise = img.decode()
      .then(() => { e.data = { img, n: Math.max(1, Math.round(img.naturalWidth / CELL_W)) }; return e.data; })
      .catch(() => null);
    clipCache.set(name, e);
  }
  return e.promise;
}
function clip(name) { const e = clipCache.get(name); if (!e) { loadClip(name); return null; } return e.data; }
function preload(names) { return Promise.all(names.map(loadClip)); }
function purgeFrames() { for (const k of [...clipCache.keys()]) if (!BASE.includes(k)) clipCache.delete(k); bonePieces = null; }
preload(BASE);

// hit-testing mask (union alpha of upright poses, see tools/split_v3.py)
let mask = null, maskW = 0, maskH = 0;
(function loadMask() {
  const img = new Image();
  img.src = '../assets/clips/hitmask.png';
  img.decode().then(() => {
    const c = document.createElement('canvas');
    c.width = maskW = img.naturalWidth; c.height = maskH = img.naturalHeight;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, maskW, maskH).data;
    mask = new Uint8Array(maskW * maskH);
    for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4];
  }).catch(() => {});
})();

// ───────────────────────── timing curves & keyframes ─────────────────────────

function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dx(t); if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break; t -= e / d; }
    t = Math.min(1, Math.max(0, t));
    return sy(t);
  };
}
const easeInOut = bezier(0.42, 0, 0.58, 1);
const easeIn = bezier(0.42, 0, 1, 1);
const easeOut = bezier(0, 0, 0.58, 1);
const linear = (x) => x;

const P = (x, y) => [x, y];
const rnd = (a, b) => (a < b ? a + Math.random() * (b - a) : a);
const now = () => performance.now() / 1000;

/** Keyframes given as [seconds, value]; times are normalised to `dur`. */
function kf(path, frames, dur, ease = easeInOut, discrete = false) {
  return {
    path, discrete, ease: ease || linear,
    times: frames.map((f) => Math.min(1, Math.max(0, f[0] / dur))),
    values: frames.map((f) => f[1]),
  };
}

function sample(a, u) {
  const ts = a.times, vs = a.values, n = ts.length;
  if (n === 1 || u <= ts[0]) return vs[0];
  if (u >= ts[n - 1]) return vs[n - 1];
  let i = 0;
  while (i < n - 2 && ts[i + 1] <= u) i++;
  if (a.discrete) return vs[i];
  const span = ts[i + 1] - ts[i];
  if (span <= 0) return vs[i + 1];
  const f = a.ease((u - ts[i]) / span);
  const v0 = vs[i], v1 = vs[i + 1];
  if (Array.isArray(v0)) return [v0[0] + (v1[0] - v0[0]) * f, v0[1] + (v1[1] - v0[1]) * f];
  return v0 + (v1 - v0) * f;
}

// ───────────────────────── scene ─────────────────────────

let nodes = [];
let actor = null;

function addNode(n) {
  nodes.push(Object.assign({ x: -9999, y: -9999, rot: 0, sx: 1, sy: 1, opacity: 1, flip: 1, groups: {}, segs: null }, n));
  return nodes[nodes.length - 1];
}

/** A sprite figure (anchor at the feet). Not the clickable actor; see makeBones. */
function makeFigure(facingLeft = false) {
  return addNode({ kind: 'fig', w, h, ax: 0.5, ay: FOOT / CELL_H, flip: facingLeft ? -1 : 1, shadow: true });
}
function makeBones(facingLeft = false) { const c = makeFigure(facingLeft); actor = c; return c; }

function group(node, dur, anims, delay = 0, key = 'act') {
  node.groups[key] = { start: now() + delay, dur, anims };
}

/** Plays hand-drawn frames over `dur`, following timed pose segments [[t, pose], …]. */
function limbs(node, segs, dur) { node.segs = segs; node.segStart = now(); node.segDur = dur; }

/** Discrete facing changes over the act: [[t, facesLeft], …]. */
function facing(node, frames, dur) { group(node, dur, [kf('flip', frames.map((f) => [f[0], f[1] ? -1 : 1]), dur, null, true)], 0, 'face'); }

function evaluate(n, t) {
  const p = { x: n.x, y: n.y, rot: n.rot, sx: n.sx, sy: n.sy, opacity: n.opacity, flip: n.flip };
  for (const key in n.groups) {
    const g = n.groups[key];
    const u = Math.min(1, Math.max(0, (t - g.start) / g.dur));
    for (const a of g.anims) {
      const v = sample(a, u);
      switch (a.path) {
        case 'position': p.x = v[0]; p.y = v[1]; break;
        case 'position.x': p.x = v; break;
        case 'position.y': p.y = v; break;
        case 'transform.rotation.z': p.rot = v; break;
        case 'transform.scale': p.sx = p.sy = v; break;
        case 'transform.scale.x': p.sx = v; break;
        case 'transform.scale.y': p.sy = v; break;
        case 'opacity': p.opacity = v; break;
        case 'flip': p.flip = v; break;
      }
    }
  }
  return p;
}

// ───────────────────────── poses → frames ─────────────────────────

function idleFrame() { const c = clip('idle'); return c ? { img: c.img, i: 0 } : null; }

function frame(pose, t) {
  const [name, arg] = Array.isArray(pose) ? pose : [pose];
  const loop = (clipName, fps, order) => {
    const c = clip(clipName); if (!c) return idleFrame();
    const seq = order || [...Array(c.n).keys()];
    return { img: c.img, i: seq[Math.floor(Math.max(0, t) * fps) % seq.length] % c.n };
  };
  const once = (clipName, fps, order) => {
    const c = clip(clipName); if (!c) return idleFrame();
    return { img: c.img, i: order[Math.min(order.length - 1, Math.floor(Math.max(0, t) * fps))] % c.n };
  };
  const r8 = [0, 1, 2, 3, 4, 5, 6, 7];
  switch (name) {
    case 'rest': return idleFrame();
    case 'idle': return loop('idle', 8);
    case 'wave': return t < 0.2 ? once('wave', 10, [0, 1]) : loop('wave', 10, [2, 3, 4, 5]);
    case 'run': return loop('runRight', Math.min(18, Math.max(11, 8 / (2 * arg) * 1.3)));
    case 'walk': return loop('runRight', Math.min(11, Math.max(6, 8 / (2 * arg))));
    case 'dance': return loop('dance', Math.min(16, Math.max(10, 2 / arg * 2)));
    case 'flail': case 'fall': return loop('fall', 12);
    case 'dangle': return loop('dangle', 12);
    case 'dizzy': return once('landDizzy', 9, [0, 1, 2, 3, 4, 5, 6, 5, 6, 7]);
    case 'jump': return once('jump', 12, r8);
    case 'look': return loop('review', 7);
    case 'shrug': return once('waiting', 8, [0, 1, 2, 3, 4, 5]);
    case 'laugh': return loop('laugh', 12);
    case 'moonwalk': return loop('moonwalk', 12);
    case 'peekUp': return t < 0.5 ? once('peek', 10, [0, 1, 2, 3, 4]) : loop('peek', 3, [4, 4, 3, 4, 4, 4]);
    case 'peekDown': return once('peek', 10, [5, 1, 0]);
    case 'talk': return loop('talk', 9, [0, 1, 2, 3, 1, 0, 2, 1, 0, 0]);
    case 'stretch': return once('stretch', 6, [0, 1, 2, 3, 4, 5, 5, 6, 7]);
    case 'drink': return once('drink', 7, r8);
    case 'sleep': return loop('sleep', 5);
    case 'sneak': return loop('sneak', 10);
    case 'twirl': return loop('spin', 14);
    case 'armWave': return once('armWave', 6, [0, 1, 2, 1, 2, 1, 2, 1, 2, 3]);
    case 'headPop': return once('headPop', 12, r8);
    case 'headless': return loop('headless', 14);
    case 'headCatch': return once('headCatch', 10, r8);
    case 'collapse': return once('collapse', 12, r8);
    case 'pile': return loop('pile', 5);
    case 'reassemble': return once('reassemble', 12, r8);
    case 'hang': return loop('hang', 10);
    case 'headRoll': return loop('headRoll', 14);
    case 'skull': { const c = clip('headRoll'); return c ? { img: c.img, i: 0 } : idleFrame(); }
  }
  return idleFrame();
}

function figureFrame(n, t) {
  if (n.piece) return n.piece;
  if (!n.segs) return idleFrame();
  const local = Math.min(n.segDur, Math.max(0, t - n.segStart));
  let idx = 0;
  for (let j = 0; j < n.segs.length; j++) if (n.segs[j][0] <= local) idx = j;
  return frame(n.segs[idx][1], local - n.segs[idx][0]);
}

// ───────────────────────── rendering ─────────────────────────

let looping = false;

function resizeCanvas() {
  W = innerWidth; H = innerHeight; dpr = devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
}
addEventListener('resize', resizeCanvas);
resizeCanvas();

function render() {
  const t = now();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const n of nodes) {
    const p = evaluate(n, t);
    if (p.opacity <= 0.001) continue;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = Math.min(1, p.opacity);
    ctx.translate(p.x, H - p.y);
    ctx.rotate(-p.rot);
    ctx.scale(p.sx * p.flip, p.sy);
    const left = -n.ax * n.w, top = -(1 - n.ay) * n.h;
    if (n.kind === 'fig') {
      const f = figureFrame(n, t);
      if (f) {
        if (n.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 8 * dpr; ctx.shadowOffsetY = 4 * dpr; }
        ctx.drawImage(f.img, f.i * CELL_W, 0, CELL_W, CELL_H, left, top, n.w, n.h);
        ctx.shadowColor = 'transparent';
      }
    } else if (n.img) {
      ctx.drawImage(n.img, left, top, n.w, n.h);
    }
  }
  ctx.globalAlpha = 1;
}

function startLoop() {
  if (looping) return;
  looping = true;
  const step = () => { if (!looping) return; render(); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function clear() {
  nodes = []; actor = null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ───────────────────────── lifecycle ─────────────────────────

let generation = 0, isPlaying = false, afterAct = false;
let pressed = false, pressPoint = { x: 0, y: 0 }, dragging = false, dragLeft = false, dragRot = 0;
let dragVel = { dx: 0, dy: 0 }, lastDrag = { x: 0, y: 0 }, lastDragTime = 0;
let ignoring = true;

function setIgnore(v) { if (ignoring !== v) { ignoring = v; api.setIgnore(v); } }

function stop() {
  generation++;
  isPlaying = false; dragging = false; pressed = false; afterAct = false;
  if (window.speechSynthesis) speechSynthesis.cancel();
  looping = false;
  clear(); purgeFrames();
  setIgnore(true);
}

async function play(act, geo) {
  generation++;
  const gen = generation;
  dragging = false; pressed = false;
  if (geo) floorY = geo.floor;
  resizeCanvas();
  updateSize();
  await preload([...BASE, ...(ACT_CLIPS[act] || [])]);
  if (gen !== generation) return;
  clear();
  afterAct = true;
  isPlaying = true;
  setIgnore(true);
  const fn = ACTS[act] || ACTS.peekBottom;
  const dur = fn();
  finish(dur);
  startLoop();
}

/** Ends the current act/reaction after `dur` unless something newer took over. */
function finish(dur) {
  const gen = generation;
  setTimeout(() => {
    if (gen !== generation || dragging) return;
    isPlaying = false;
    looping = false;
    clear(); purgeFrames();
    setIgnore(true);
    if (afterAct) { afterAct = false; api.actDone(); }
  }, (dur + 0.1) * 1000);
}

// ───────────────────────── sound & voice ─────────────────────────

function sfx(name, at = 0, volume = 1) {
  if (!settings.sfx) return;
  const gen = generation;
  setTimeout(() => {
    if (gen !== generation || !settings.sfx) return;
    const a = new Audio(`../assets/sfx/${name}.wav`);
    a.volume = Math.min(1, volume);
    a.play().catch(() => {});
  }, Math.max(0, at) * 1000);
}

function line(id) {
  const list = ((phrases[settings.lang] || {})[id] || []).filter((p) => (p.text || '').trim());
  return list.length ? list[Math.floor(Math.random() * list.length)] : { text: '💀', speech: '' };
}
const spokenOf = (p) => ((p.speech || '').trim() ? p.speech : p.text);

function say(phrase, at) {
  if (!settings.voice) return;
  const gen = generation;
  setTimeout(() => {
    if (gen !== generation || !settings.voice) return;
    const u = AzSpeech.utterance(spokenOf(phrase), settings);
    if (!u) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }, Math.max(0, at) * 1000);
}

// ───────────────────────── bubbles & particles ─────────────────────────

const UI_FONT = '-apple-system, "Segoe UI", "Segoe UI Emoji", "Apple Color Emoji", Tahoma, Arial, sans-serif';

function offscreen(cw, ch, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(cw * dpr); c.height = Math.ceil(ch * dpr);
  const cx = c.getContext('2d');
  cx.scale(dpr, dpr);
  draw(cx);
  return c;
}

function wrap(cx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(' ');
    let cur = '';
    for (const wd of words) {
      const test = cur ? cur + ' ' + wd : wd;
      if (cx.measureText(test).width > maxW && cur) { out.push(cur); cur = wd; } else cur = test;
    }
    out.push(cur);
  }
  return out;
}

/** Speech bubble whose tail points at `anchor`; also spoken aloud. */
function bubble(phrase, anchor, t0, t1, fontSize = 20, tailLeft = true, speak = true) {
  if (speak) say(phrase, t0);
  if (!settings.bubbles) return;
  const text = phrase.text;
  const rtl = /[؀-ۿ]/.test(text);
  const font = `bold ${fontSize}px ${UI_FONT}`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const lines = wrap(m, text, 300);
  const lh = Math.round(fontSize * 1.3);
  const tw = Math.max(...lines.map((l) => m.measureText(l).width));
  const pad = 16, tail = 14;
  const bw = Math.ceil(tw) + pad * 2, bh = lines.length * lh + pad * 1.4 + tail;
  const img = offscreen(bw, bh, (cx) => {
    const bodyH = bh - tail - 2;
    const tx = tailLeft ? 32 : bw - 32;
    cx.beginPath();
    cx.roundRect(2, 2, bw - 4, bodyH, 18);
    cx.moveTo(tx - 10, bodyH + 1);
    cx.lineTo(tx + (tailLeft ? -14 : 14), bh - 1);
    cx.lineTo(tx + 10, bodyH + 1);
    cx.closePath();
    cx.fillStyle = '#fff'; cx.fill();
    cx.lineWidth = 3; cx.strokeStyle = 'rgb(26,158,143)'; cx.stroke();
    cx.fillStyle = '#fff'; cx.fillRect(tx - 8.5, bodyH - 2, 17, 5);
    cx.font = font; cx.fillStyle = '#1f1f1f'; cx.textAlign = 'center'; cx.textBaseline = 'top';
    cx.direction = rtl ? 'rtl' : 'ltr';
    lines.forEach((l, i) => cx.fillText(l, bw / 2, 2 + pad * 0.7 + i * lh));
  });
  const ax = tailLeft ? 30 / bw : 1 - 30 / bw;
  let px = anchor.x, py = anchor.y;
  const leftEdge = px - ax * bw; if (leftEdge < 8) px += 8 - leftEdge;
  const rightEdge = px + (1 - ax) * bw; if (rightEdge > W - 8) px -= rightEdge - (W - 8);
  py = Math.min(Math.max(py, 8), H - bh - 8);
  const n = addNode({ kind: 'img', img, w: bw, h: bh, ax, ay: 0, x: px, y: py, opacity: 0 });
  const d = t1 + 0.01;
  group(n, d, [
    kf('opacity', [[0, 0], [t0, 0], [t0 + 0.12, 1], [t1 - 0.15, 1], [t1, 0]], d, linear),
    kf('transform.scale', [[0, 0.3], [t0, 0.3], [t0 + 0.18, 1.08], [t0 + 0.3, 1], [t1 - 0.15, 1], [t1, 0.6]], d),
  ]);
}

/** Floating emoji particle. */
function emoji(s, p, start, life = 1.4, rise = 90, size = 30, drift = 0) {
  const font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", ${UI_FONT}`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const bw = Math.ceil(m.measureText(s).width) + 8, bh = Math.ceil(size * 1.3) + 4;
  const img = offscreen(bw, bh, (cx) => { cx.font = font; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(s, bw / 2, bh / 2); });
  const n = addNode({ kind: 'img', img, w: bw, h: bh, ax: 0.5, ay: 0.5, x: p.x, y: p.y, opacity: 0 });
  const d = start + life;
  group(n, d, [
    kf('opacity', [[0, 0], [start, 0], [start + 0.15, 1], [d - 0.35, 1], [d, 0]], d, linear),
    kf('position', [[0, P(p.x, p.y)], [start, P(p.x, p.y)], [d, P(p.x + drift, p.y + rise)]], d, easeOut),
    kf('transform.scale', [[0, 0.4], [start, 0.4], [start + 0.25, 1.1], [d, 0.9]], d),
    kf('transform.rotation.z', [[0, 0], [start, 0], [d, rnd(-0.6, 0.6)]], d),
  ]);
}

function wiggle(base, a, b, amp = 0.08, period = 0.4) {
  const f = [[a, base]];
  let t = a + period / 2, s = 1;
  while (t < b - period / 2) { f.push([t, base + amp * s]); s = -s; t += period / 2; }
  f.push([b, base]);
  return f;
}

/** Body bob + lean for a run between t0 and t1, with footstep sounds. */
function runFrames(t0, t1, dir, p = 0.36, hop = 0.07, steps = true) {
  const ys = [], rs = [];
  let t = t0, up = false;
  while (t < t1) {
    ys.push([t, floorY + (up ? h * hop : 0)]);
    rs.push([t, -dir * (0.1 + (up ? 0.04 : -0.02))]);
    if (!up && steps) sfx('step', t, 0.35);
    up = !up; t += p / 4;
  }
  ys.push([t1, floorY]); rs.push([t1, -dir * 0.1]);
  return { ys, rs };
}

// ───────────────────────── real bones ─────────────────────────

const PIECE_NAMES = ['skull', 'neck-bandana', 'ribcage', 'lower-spine', 'pelvis', 'right-upper-arm', 'right-forearm-hand', 'left-upper-arm',
  'left-forearm-hand', 'right-thigh', 'right-shin-orange-sneaker', 'left-thigh', 'left-shin-teal-sneaker', 'right-shoulder', 'left-shoulder', 'spare-bone'];
const PIECE_ORDER = ['spare-bone', 'right-shin-orange-sneaker', 'left-shin-teal-sneaker', 'right-thigh', 'left-thigh', 'lower-spine', 'pelvis',
  'right-forearm-hand', 'left-forearm-hand', 'right-upper-arm', 'left-upper-arm', 'right-shoulder', 'left-shoulder', 'ribcage', 'neck-bandana', 'skull'];
const PIVOTS = {
  'skull': [197, 148], 'neck-bandana': [193, 175], 'ribcage': [192, 200], 'lower-spine': [192, 230], 'pelvis': [192, 251],
  'right-upper-arm': [160, 175], 'right-forearm-hand': [139, 216], 'left-upper-arm': [225, 177], 'left-forearm-hand': [244, 216],
  'right-thigh': [161, 253], 'right-shin-orange-sneaker': [161, 302], 'left-thigh': [220, 253], 'left-shin-teal-sneaker': [222, 302],
  'right-shoulder': [160, 174], 'left-shoulder': [225, 176], 'spare-bone': [189, 174],
};
let bonePieces = null;
function getBonePieces() {
  if (bonePieces) return bonePieces;
  const a = clip('layers0'), b = clip('layers1');
  if (!a || !b) return [];
  bonePieces = PIECE_ORDER.map((name) => {
    const i = PIECE_NAMES.indexOf(name);
    return { frame: i < 8 ? { img: a.img, i } : { img: b.img, i: i - 8 }, pivot: PIVOTS[name] };
  });
  return bonePieces;
}

/** His real bones (separate layers) fly apart from a standing figure at x, pile up, then fly back. */
function crumble(x, breakT, landT, rebuildT, backT, d) {
  const pieces = getBonePieces();
  if (!pieces.length) return;
  const cellBottom = floorY - h * FOOT / CELL_H;
  pieces.forEach((pc, i) => {
    const ax = pc.pivot[0] / CELL_W, ay = 1 - pc.pivot[1] / CELL_H;
    const home = { x: x + (ax - 0.5) * w, y: cellBottom + ay * h };
    const n = addNode({ kind: 'fig', piece: pc.frame, w, h, ax, ay, x: home.x, y: home.y, opacity: 0 });
    const isSkull = i === pieces.length - 1;
    const pile = { x: home.x + rnd(-w * 0.85, w * 0.85), y: floorY + h * (isSkull ? 0.1 : rnd(0.01, 0.06)) };
    const pop = { x: (home.x + pile.x) / 2, y: Math.max(home.y, pile.y) + h * rnd(0.1, 0.45) };
    const spinA = isSkull ? rnd(-0.5, 0.5) : rnd(-3.5, 3.5);
    const stagger = Math.random() * 0.08 + (1 - ay) * 0.1;
    const fall = breakT + stagger, land = landT + stagger;
    const back0 = rebuildT + i * 0.02;
    group(n, d, [
      kf('opacity', [[0, 0], [breakT, 1], [backT, 0], [d, 0]], d, null, true),
      kf('position', [[0, P(home.x, home.y)], [breakT, P(home.x, home.y)], [fall + (land - fall) * 0.4, P(pop.x, pop.y)],
        [land, P(pile.x, pile.y)], [land + 0.12, P(pile.x, pile.y + h * 0.05)], [land + 0.24, P(pile.x, pile.y)],
        [back0, P(pile.x, pile.y)], [back0 + (backT - back0) * 0.5, P((pile.x + home.x) / 2, Math.max(home.y, pile.y) + h * 0.25)],
        [backT, P(home.x, home.y)], [d, P(home.x, home.y)]], d),
      kf('transform.rotation.z', [[0, 0], [breakT, 0], [land, spinA], [back0, spinA], [backT, 0], [d, 0]], d),
    ]);
  });
  sfx('crumble', breakT);
  sfx('rattle', rebuildT, 0.8);
}

// ───────────────────────── acts ─────────────────────────

const ACTS = {
  peekBottom() {
    const d = 4.4, x = rnd(w, W - w);
    const c = makeBones(Math.random() < 0.5);
    const y0 = h * FOOT / CELL_H;
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, y0], [3.85, y0], [4.25, y0 - h * 0.4], [d, y0 - h * 0.4]], d, easeIn),
      kf('transform.rotation.z', [[0, 0], ...wiggle(0, 0.8, 3.4, 0.04, 0.9), [d, 0]], d),
    ]);
    limbs(c, [[0, 'peekUp'], [3.6, 'peekDown']], d);
    bubble(line('peek'), { x: x + w * 0.3, y: h * 0.64 }, 0.7, 3.4);
    sfx('pop', 0.2);
    return d;
  },

  runAcross() {
    const right = Math.random() < 0.5, dir = right ? 1 : -1;
    const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
    const d = (W + 2 * w) / 820;
    const c = makeBones(!right);
    const f = runFrames(0, d, dir);
    group(c, d, [
      kf('position.x', [[0, x0], [d, x1]], d, linear),
      kf('position.y', f.ys, d, easeOut),
      kf('transform.rotation.z', f.rs, d),
    ]);
    limbs(c, [[0, ['run', 0.36]]], d);
    for (let i = 1; i <= 6; i++) {
      const ti = d * i / 7;
      const px = x0 + (x1 - x0) * (ti / d) - dir * w * 0.35;
      emoji('💨', { x: px, y: floorY + 12 }, ti, 0.7, 18, 26, -dir * 30);
    }
    sfx('whoosh', 0.05, 0.6);
    return d;
  },

  sidePeek() {
    const d = 4.0, fromLeft = Math.random() < 0.5, s = fromLeft ? 1 : -1;
    const y = rnd(H * 0.2, H * 0.55);
    const lean = -s * 0.5;
    const hidden = fromLeft ? -w - h * 0.6 : W + w + h * 0.6;
    const peek = fromLeft ? -w * 0.05 : W + w * 0.05;
    const c = makeBones(!fromLeft);
    group(c, d, [
      kf('position.y', [[0, y], [d, y]], d),
      kf('position.x', [[0, hidden], [0.5, peek + s * 12], [0.65, peek], [3.2, peek], [3.8, hidden], [d, hidden]], d),
      kf('transform.rotation.z', [[0, lean], ...wiggle(lean, 0.7, 3.0, 0.05, 0.7), [d, lean]], d),
    ]);
    limbs(c, [[0, 'idle'], [0.6, 'wave'], [3.1, 'idle']], d);
    const head = { x: peek + s * Math.sin(0.5) * h * 0.85, y: y + Math.cos(0.5) * h * 0.85 };
    bubble(line('sidePeek'), { x: head.x + s * 50, y: head.y + 10 }, 0.8, 3.1, 20, fromLeft);
    sfx('pop', 0.3);
    return d;
  },

  dropIn() {
    const d = 3.6, x = rnd(w, W - w);
    const c = makeBones(Math.random() < 0.5);
    const top = H + 40;
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, top], [0.6, floorY], [0.75, floorY], [0.9, floorY + h * 0.08], [1.0, floorY], [2.6, floorY], [2.75, floorY], [3.3, top + h], [d, top + h]], d, easeIn),
      kf('transform.scale.y', [[0, 1.15], [0.58, 1.15], [0.68, 0.72], [0.82, 1.08], [1.0, 1.0], [2.55, 1.0], [2.7, 0.8], [2.85, 1.15], [d, 1.1]], d),
      kf('transform.scale.x', [[0, 0.9], [0.58, 0.9], [0.68, 1.2], [0.82, 0.95], [1.0, 1.0], [2.55, 1.0], [2.7, 1.12], [2.85, 0.9], [d, 0.9]], d),
      kf('transform.rotation.z', [[0, 0], ...wiggle(0, 1.05, 2.5, 0.05, 0.8), [d, 0]], d),
    ]);
    limbs(c, [[0, 'flail'], [0.7, 'idle'], [1.0, 'wave'], [2.6, 'idle'], [2.8, 'flail']], d);
    bubble(line('drop'), { x: x + w * 0.3, y: floorY + h + 4 }, 1.0, 2.6);
    emoji('💥', { x: x - w * 0.4, y: floorY + 10 }, 0.6, 0.6, 20, 34);
    sfx('slide', 0, 0.7); sfx('boing', 0.6); sfx('slideup', 2.75, 0.7);
    return d;
  },

  dance() {
    const d = 5.4, x = W / 2 + rnd(-W * 0.25, W * 0.25);
    const c = makeBones();
    const hid = floorY - h - 30, beat = 0.3;
    const ys = [[0, hid], [0.5, floorY]], rs = [[0, 0], [0.6, 0]];
    let t = 0.6, k = 0;
    while (t < 4.5) {
      ys.push([t + beat / 2, floorY + h * 0.08]); ys.push([t + beat, floorY]);
      rs.push([t + beat, (k % 2 === 0 ? 1 : -1) * 0.18]);
      if (k % 2 === 0) sfx('step', t + beat, 0.4);
      t += beat; k++;
    }
    ys.push([4.7, floorY], [5.2, hid], [d, hid]);
    rs.push([4.6, 0], [d, 0]);
    group(c, d, [kf('position.x', [[0, x], [d, x]], d), kf('position.y', ys, d), kf('transform.rotation.z', rs, d)]);
    limbs(c, [[0, 'idle'], [0.6, ['dance', beat]], [4.6, 'wave']], d);
    const flips = [[0, false]];
    let ft = 0.6, left = false;
    while (ft < 4.6) { left = !left; flips.push([ft, left]); ft += beat * 4; }
    flips.push([4.6, false]);
    facing(c, flips, d);
    for (let i = 0; i < 9; i++) {
      emoji(['🎵', '🎶', '✨'][i % 3], { x: x + rnd(-w, w), y: floorY + h * rnd(0.5, 1.0) }, 0.7 + i * 0.42, 1.3, 80, 30, rnd(-30, 30));
    }
    sfx('rattle', 0.6, 0.6); sfx('rattle', 2.4, 0.6); sfx('tada', 4.4);
    say(line('dance'), 0.5);
    return d;
  },

  spin() {
    const d = 3.9, x = rnd(w * 1.2, W - w * 1.2);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const c = makeBones(dir > 0);
    const hid = floorY - h - 30;
    const peak = Math.min(floorY + h * 1.1, H - h - 20);
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, hid], [0.5, floorY], [0.85, floorY], [1.25, peak], [1.65, floorY], [3.3, floorY], [3.8, hid], [d, hid]], d),
      kf('transform.scale.y', [[0, 1], [0.6, 1], [0.82, 0.75], [0.95, 1.12], [1.6, 1], [1.7, 0.78], [1.88, 1.05], [2.0, 1], [d, 1]], d),
      kf('transform.scale.x', [[0, 1], [0.6, 1], [0.82, 1.15], [0.95, 0.92], [1.6, 1], [1.7, 1.15], [1.88, 0.97], [2.0, 1], [d, 1]], d),
    ]);
    limbs(c, [[0, 'idle'], [0.8, 'twirl'], [1.72, 'rest'], [1.8, 'wave'], [3.2, 'idle']], d);
    bubble(line('spin'), { x: x + w * 0.3, y: floorY + h + 4 }, 1.9, 3.2);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 2 * Math.PI;
      emoji('✨', { x: x + Math.cos(a) * w * 0.7, y: floorY + h * 0.5 + Math.sin(a) * h * 0.5 }, 1.65, 0.9, 30, 24);
    }
    sfx('boing', 0.85); sfx('whoosh', 0.95, 0.7); sfx('tada', 1.65); sfx('sparkle', 1.7);
    return d;
  },

  fallApart() {
    const d = 6.0, x = rnd(w * 1.5, W - w * 1.5);
    const c = makeBones();
    const hid = floorY - h - 30;
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, hid], [0.5, floorY], [5.45, floorY], [5.9, hid], [d, hid]], d),
      kf('transform.rotation.z', [[0, 0], ...wiggle(0, 0.55, 1.3, 0.04), [1.4, 0], [4.4, 0], ...wiggle(0, 4.45, 5.3, 0.05), [d, 0]], d),
    ]);
    limbs(c, [[0, 'idle'], [0.5, 'wave'], [1.4, 'collapse'], [2.1, 'pile'], [3.7, 'reassemble'], [4.4, 'wave'], [5.3, 'idle']], d);
    bubble(line('oops'), { x: x + w * 0.3, y: floorY + h + 4 }, 0.6, 1.4);
    bubble(line('back'), { x: x + w * 0.3, y: floorY + h + 4 }, 4.45, 5.35);
    emoji('🦴', { x: x + w * 0.6, y: floorY + 30 }, 2.2, 1.0, 50, 30);
    sfx('crumble', 1.5); sfx('rattle', 3.7, 0.8); sfx('tada', 4.4);
    return d;
  },

  moonwalk() {
    const right = Math.random() < 0.5;
    const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
    const d = (W + 2 * w) / 380;
    const c = makeBones(!right); // drawn facing left while sliding right
    const dir = right ? 1 : -1;
    const sy = [], ys = [];
    let t = 0, k = 0;
    while (t < d) {
      sy.push([t, k % 2 === 0 ? 1 : 0.96]); ys.push([t, floorY + (k % 2 === 0 ? 0 : 3)]);
      if (k % 2 === 0) sfx('step', t, 0.25);
      t += 0.35; k++;
    }
    sy.push([d, 1]); ys.push([d, floorY]);
    group(c, d, [
      kf('position.x', [[0, x0], [d, x1]], d, linear),
      kf('position.y', ys, d), kf('transform.scale.y', sy, d),
      kf('transform.rotation.z', [[0, dir * 0.06], [d, dir * 0.06]], d),
    ]);
    limbs(c, [[0, 'moonwalk']], d);
    for (let i = 0; i < 5; i++) {
      const ti = d * (i + 0.5) / 5;
      emoji(['🎵', '🎶'][i % 2], { x: x0 + (x1 - x0) * (ti / d), y: floorY + h }, ti, 1.2, 60, 26);
    }
    say(line('moonwalk'), 0.6);
    return d;
  },

  tip() {
    const d = 5.6, onRight = Math.random() < 0.5;
    const x = onRight ? W - w * 0.9 : w * 0.9;
    const c = makeBones(onRight);
    const hid = -h - 30, up = -h * 0.1;
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, hid], [0.5, up + h * 0.05], [0.7, up], [4.9, up], [5.5, hid], [d, hid]], d),
      kf('transform.rotation.z', [[0, 0], ...wiggle(0, 0.8, 1.8, 0.05, 0.8), [d, 0]], d),
    ]);
    limbs(c, [[0, 'flail'], [0.6, 'wave'], [1.4, 'talk'], [4.8, 'idle']], d);
    bubble(line('tip'), { x: x + (onRight ? -w * 0.25 : w * 0.25), y: up + h + 6 }, 0.8, 4.8, 21, !onRight);
    sfx('pop', 0.3);
    return d;
  },

  hopAcross() {
    const d = 3.8, right = Math.random() < 0.5;
    const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
    const hops = 4;
    const c = makeBones(!right);
    const peak = Math.min(h * 1.3, H - floorY - h - 10);
    const hopT = d / hops;
    const pos = [];
    for (let i = 1; i <= hops; i++) {
      const a = x0 + (x1 - x0) * (i - 1) / hops, b = x0 + (x1 - x0) * i / hops;
      const cx = (a + b) / 2, cy = floorY + peak * 2;
      for (let s = 0; s <= 12; s++) {
        if (i > 1 && s === 0) continue;
        const u = s / 12;
        const x = (1 - u) * (1 - u) * a + 2 * (1 - u) * u * cx + u * u * b;
        const y = (1 - u) * (1 - u) * floorY + 2 * (1 - u) * u * cy + u * u * floorY;
        pos.push([hopT * (i - 1 + u), P(x, y)]);
      }
    }
    const dir = right ? -1 : 1;
    const sy = [[0, 1]], sx = [[0, 1]], rz = [[0, 0]];
    for (let i = 1; i < hops; i++) {
      const lt = hopT * i;
      sy.push([lt - 0.12, 1.1], [lt, 0.75], [lt + 0.12, 1.08]);
      sx.push([lt - 0.12, 0.93], [lt, 1.2], [lt + 0.12, 0.95]);
      rz.push([lt - 0.25, dir * 0.2], [lt, 0], [lt + 0.2, dir * -0.12]);
      sfx('boing', lt, 0.7);
    }
    sy.push([d, 1]); sx.push([d, 1]); rz.push([d, 0]);
    group(c, d, [kf('position', pos, d, linear), kf('transform.scale.y', sy, d), kf('transform.scale.x', sx, d), kf('transform.rotation.z', rz, d)]);
    limbs(c, [[0, ['run', hopT]]], d);
    for (let i = 1; i < hops; i++) emoji('💫', { x: x0 + (x1 - x0) * i / hops, y: floorY + 8 }, hopT * i, 0.6, 25, 24);
    sfx('boing', 0, 0.7);
    say(line('hop'), 0.3);
    return d;
  },

  closeUp() {
    const d = 3.8, x = W / 2, y = H / 2 - h * 0.7;
    const c = makeBones(Math.random() < 0.5);
    group(c, d, [
      kf('position', [[0, P(x, y)], [d, P(x, y)]], d),
      kf('transform.scale', [[0, 0.05], [0.5, 1.6], [0.65, 1.45], [0.8, 1.5], [3.0, 1.5], [3.6, 0.01], [d, 0.01]], d),
      kf('opacity', [[0, 0], [0.25, 1], [3.4, 1], [3.6, 0], [d, 0]], d, linear),
      kf('transform.rotation.z', [[0, -0.6], [0.5, 0], ...wiggle(0, 0.8, 2.9, 0.04, 0.9), [3.6, 3.0], [d, 3.0]], d),
    ]);
    limbs(c, [[0, 'flail'], [0.6, 'wave'], [1.3, 'talk'], [3.0, 'flail']], d);
    bubble(line('closeUp'), { x: x + w * 0.45, y: y + h * 1.5 + 6 }, 0.8, 3.0, 24);
    sfx('pop', 0.1); sfx('whoosh', 3.0, 0.6);
    return d;
  },

  hangTop() {
    const d = 4.4, x = rnd(w * 1.2, W - w * 1.2);
    const c = makeBones(Math.random() < 0.5);
    c.ay = 1 - FOOT / CELL_H;           // drawn upside down, feet at the top
    const hid = H + h + 30, down = H + h * 0.02;
    group(c, d, [
      kf('position.x', [[0, x], [d, x]], d),
      kf('position.y', [[0, hid], [0.55, down - h * 0.08], [0.75, down + h * 0.02], [0.9, down], [3.7, down], [4.3, hid], [d, hid]], d),
      kf('transform.rotation.z', [[0, 0], ...wiggle(0, 0.9, 3.6, 0.12, 1.1), [d, 0]], d),
    ]);
    limbs(c, [[0, 'hang']], d);
    bubble(line('hang'), { x: x + w * 0.55, y: down - h * 0.8 }, 1.0, 3.5);
    sfx('slide', 0, 0.6); sfx('slideup', 3.65, 0.6);
    return d;
  },

  /** Runs, his skull pops off and rolls away, he chases it headless, catches it and puts it back. */
  headChase() {
    const right = Math.random() < 0.5, dir = right ? 1 : -1;
    const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
    const v = 560;
    const xa = right ? W * 0.22 : W * 0.78;
    const ta = Math.abs(xa - x0) / v;
    const tp = ta + 0.68;
    const xb = xa + dir * w * 0.25;
    const sk = makeFigure(!right);
    sk.ay = 1 - 300 / CELL_H;            // spin around the skull's centre
    sk.shadow = false;
    const rollR = h * 73 / CELL_H;
    const skullFloor = floorY + rollR;
    const t0 = ta + 0.42, tl = t0 + 0.45;
    const s0 = { x: xa + dir * w * 0.5, y: floorY + h * 0.85 };
    const sl = { x: xa + dir * w * 1.35, y: skullFloor };
    const xs = right ? W * 0.72 : W * 0.28;
    const tr = tl + 0.25 + Math.abs(xs - sl.x) / 620;
    const xc = xs - dir * w * 0.02;
    const tc = Math.max(tp + Math.abs(xc - xb) / 470, tr + 0.35);
    const catchEnd = tc + 1.7;
    const d = catchEnd + Math.abs(x1 - xc) / v;
    const turns = Math.abs(xs - sl.x) / rollR * 0.6;
    sk.opacity = 0;
    group(sk, d, [
      kf('opacity', [[0, 0], [t0, 1], [tc, 0], [d, 0]], d, null, true),
      kf('position', [[0, P(s0.x, s0.y)], [t0, P(s0.x, s0.y)], [t0 + 0.22, P((s0.x + sl.x) / 2, s0.y + h * 0.3)], [tl, P(sl.x, sl.y)],
        [tl + 0.12, P(sl.x + dir * w * 0.15, sl.y + h * 0.12)], [tl + 0.25, P(sl.x + dir * w * 0.3, sl.y)],
        [tr, P(xs, skullFloor)], [tr + 0.12, P(xs + dir * 6, skullFloor + 6)], [tr + 0.22, P(xs, skullFloor)], [d, P(xs, skullFloor)]], d),
      kf('transform.rotation.z', [[0, 0], [t0, 0], [tr, -dir * turns], [tr + 0.22, -dir * (turns + 0.15)], [d, -dir * (turns + 0.15)]], d),
    ]);
    limbs(sk, [[0, 'headRoll'], [tr, 'skull']], d);
    const c = makeBones(!right);
    const fIn = runFrames(0, ta, dir, 0.34);
    const fChase = runFrames(tp, tc, dir, 0.34);
    const fOut = runFrames(catchEnd, d, dir, 0.34);
    group(c, d, [
      kf('position.x', [[0, x0], [ta, xa], [tp, xb], [tc, xc], [catchEnd, xc], [d, x1]], d, linear),
      kf('position.y', [...fIn.ys, [tp - 0.01, floorY], ...fChase.ys, [catchEnd - 0.01, floorY], ...fOut.ys], d, easeOut),
      kf('transform.rotation.z', [...fIn.rs, [ta + 0.1, 0], [tp - 0.01, 0], ...fChase.rs, [tc + 0.1, 0], [catchEnd - 0.01, 0], ...fOut.rs], d),
    ]);
    limbs(c, [[0, ['run', 0.34]], [ta, 'headPop'], [tp, 'headless'], [tc, 'headCatch'], [tc + 0.85, 'wave'], [catchEnd, ['run', 0.34]]], d);
    say(line('headPop'), ta + 0.35);
    emoji('😱', { x: xa, y: floorY + h * 1.05 }, ta + 0.3, 1.0, 40, 34);
    bubble(line('headCatch'), { x: xc + w * 0.3, y: floorY + h + 4 }, tc + 0.7, catchEnd);
    sfx('pop', ta + 0.35); sfx('boing', tl, 0.7); sfx('rattle', tl + 0.1, 0.5); sfx('thud', tr, 0.5); sfx('tada', tc + 0.6);
    return d;
  },

  laugh() {
    return visit(3.0, [[0, 'laugh']], 'laugh', [0.2, 2.8], (x, a) => {
      sfx('giggle', a + 0.2); sfx('giggle', a + 1.5, 0.8);
      for (let i = 0; i < 4; i++) emoji(['😂', '🤣'][i % 2], { x: x + rnd(-w * 0.6, w * 0.6), y: floorY + h * rnd(0.6, 1.0) }, a + 0.3 + i * 0.6, 1.1, 50, 28);
    });
  },
  stretch() {
    return visit(2.7, [[0, 'stretch'], [1.6, 'idle']], 'stretch', [0.3, 2.6], (x, a) => {
      sfx('sparkle', a + 0.6, 0.6);
      emoji('✨', { x, y: floorY + h * 1.05 }, a + 0.6, 1.0, 30, 26);
    });
  },
  drink() {
    return visit(2.3, [[0, 'drink'], [1.25, 'idle']], 'drink', [0.1, 2.2], (x, a) => {
      for (let i = 0; i < 3; i++) emoji('💧', { x: x + rnd(-w * 0.2, w * 0.2), y: floorY + h * 0.55 }, a + 0.6 + i * 0.15, 0.7, -40, 20);
      sfx('pop', a + 0.6, 0.5);
    });
  },
  armWave() {
    return visit(2.5, [[0, 'armWave'], [1.7, 'wave']], 'armWave', [0.2, 2.4], (x, a) => { sfx('rattle', a + 0.1, 0.6); sfx('rattle', a + 1.5, 0.6); });
  },
  nap() {
    return visit(4.2, [[0, 'sleep'], [3.5, 'shrug']], 'nap', [0.3, 2.4], (x, a) => {
      for (let i = 0; i < 5; i++) emoji('💤', { x: x + w * 0.25, y: floorY + h * 0.8 }, a + 0.4 + i * 0.6, 1.2, 60, 24, 30);
      sfx('boing', a + 3.5, 0.7);
    });
  },

  sneak() {
    const right = Math.random() < 0.5;
    const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
    const d = (W + 2 * w) / 300;
    const c = makeBones(!right);
    const ys = [];
    let t = 0, k = 0;
    while (t < d) { ys.push([t, floorY + (k % 2 === 0 ? 0 : 4)]); t += 0.4; k++; }
    ys.push([d, floorY]);
    group(c, d, [kf('position.x', [[0, x0], [d, x1]], d, linear), kf('position.y', ys, d)]);
    limbs(c, [[0, 'sneak']], d);
    for (let i = 0; i < 3; i++) {
      const ti = d * (i + 0.6) / 3.5;
      emoji('🤫', { x: x0 + (x1 - x0) * (ti / d), y: floorY + h }, ti, 1.0, 30, 26);
    }
    say(line('sneak'), 0.8);
    return d;
  },
};

/** Walks in from an edge, does a stand-up performance (`segs` over `length` s), walks off the other side. */
function visit(length, segs, lineId, b, extras) {
  const right = Math.random() < 0.5, dir = right ? 1 : -1;
  const x0 = right ? -w : W + w, x1 = right ? W + w : -w;
  const spot = right ? rnd(W * 0.3, W * 0.55) : rnd(W * 0.45, W * 0.7);
  const v = 430;
  const a = Math.abs(spot - x0) / v, e = a + length, d = e + Math.abs(x1 - spot) / v;
  const c = makeBones(!right);
  const fIn = runFrames(0, a, dir, 0.48, 0.04);
  const fOut = runFrames(e, d, dir, 0.48, 0.04);
  group(c, d, [
    kf('position.x', [[0, x0], [a, spot], [e, spot], [d, x1]], d, linear),
    kf('position.y', [...fIn.ys, [e - 0.01, floorY], ...fOut.ys], d, easeOut),
    kf('transform.rotation.z', [...fIn.rs, [a + 0.12, 0], [e - 0.01, 0], ...fOut.rs], d),
  ]);
  limbs(c, [[0, ['walk', 0.48]], ...segs.map((s) => [a + s[0], s[1]]), [e, ['walk', 0.48]]], d);
  if (lineId) bubble(line(lineId), { x: spot + w * 0.3, y: floorY + h + 4 }, a + b[0], a + b[1]);
  if (extras) extras(spot, a);
  return d;
}

// ───────────────────────── interaction (click = poke, drag = pick him up) ─────────────────────────

/** World point of a local point (y-up, relative to the node's bottom-left). */
function toWorld(n, p, lx, ly) {
  const rx = (lx - n.ax * n.w) * p.sx, ry = (ly - n.ay * n.h) * p.sy;
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  return { x: p.x + rx * c - ry * s, y: p.y + rx * s + ry * c };
}

/** True when `pt` is over an opaque bit of the skeleton (with a little slack). */
function hit(pt) {
  const a = actor;
  if (!a || !mask) return false;
  const p = evaluate(a, now());
  if (p.opacity <= 0.5) return false;
  const dx = pt.x - p.x, dy = pt.y - p.y;
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  let lx = (dx * c + dy * s) / (p.sx * p.flip || 1), ly = (-dx * s + dy * c) / (p.sy || 1);
  lx += a.ax * a.w; ly += a.ay * a.h;
  if (lx < -12 || ly < -12 || lx > a.w + 12 || ly > a.h + 12) return false;
  const slack = 10 * maskW / a.w;
  const px = lx / a.w * maskW, py = (1 - ly / a.h) * maskH;
  for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ix = Math.floor(px + ox * slack), iy = Math.floor(py + oy * slack);
    if (ix >= 0 && iy >= 0 && ix < maskW && iy < maskH && mask[iy * maskW + ix] > 40) return true;
  }
  return false;
}

/** Stops whatever he's doing and returns where his feet are right now. */
function freeze() {
  const a = actor;
  if (!a) return null;
  const p = evaluate(a, now());
  const feet = toWorld(a, p, a.w / 2, 0);
  generation++;
  if (window.speechSynthesis) speechSynthesis.cancel();
  clear();
  return { pos: feet, rot: p.rot, left: p.flip < 0 };
}

/** Click: he reacts (giggle or a flip), then runs off the nearest edge. */
function poke() {
  const st = freeze();
  if (!st) return;
  const spot = { x: Math.min(Math.max(st.pos.x, w * 0.7), W - w * 0.7), y: Math.min(Math.max(st.pos.y, floorY), H - h - 20) };
  const c = makeBones(st.left);
  const dir = spot.x < W / 2 ? -1 : 1;
  const exitX = dir < 0 ? -w : W + w;
  const land = 0.3, r0 = land + 0.05;
  const flip = Math.random() < 1 / 3;
  const r1 = r0 + (flip ? 1.6 : 1.5);
  const runD = Math.abs(exitX - spot.x) / 950;
  const d = r1 + 0.2 + runD;
  let ys = [[0, st.pos.y], [land, spot.y]];
  let rs = [[0, st.rot], [land, 0]];
  const sy = [[0, 1], [land, 1]];
  if (flip) {
    const top = Math.min(spot.y + h * 0.9, H - h - 10);
    ys.push([r0 + 0.1, spot.y], [r0 + 0.45, top], [r0 + 0.8, spot.y], [r1 + 0.2, spot.y]);
    rs.push([r0 + 0.1, 0], [r0 + 0.8, -dir * 2 * Math.PI], [r1 + 0.2, -dir * 2 * Math.PI]);
    sy.push([r0 + 0.05, 0.8], [r0 + 0.15, 1.1], [r0 + 0.8, 1], [r0 + 0.88, 0.8], [r0 + 1.0, 1]);
    limbs(c, [[0, 'flail'], [r0 + 0.9, 'wave'], [r1 + 0.2, ['run', 0.34]]], d);
    bubble(line('pokeFlip'), { x: spot.x + w * 0.3, y: spot.y + h + 4 }, r0 + 0.85, r1 + 0.1);
    sfx('boing', r0 + 0.1); sfx('whoosh', r0 + 0.2, 0.7); sfx('tada', r0 + 0.8);
  } else {
    ys.push([r1 + 0.2, spot.y]);
    rs.push(...wiggle(0, r0, r1, 0.09, 0.16));
    let k = 0, t = r0;
    while (t < r1) { sy.push([t, k % 2 === 0 ? 0.93 : 1.03]); t += 0.08; k++; }
    limbs(c, [[0, 'flail'], [r0, 'shrug'], [r0 + 1.0, 'look'], [r1, ['run', 0.34]]], d);
    bubble(line('poke'), { x: spot.x + w * 0.3, y: spot.y + h + 4 }, r0, r1 + 0.1);
    sfx('giggle', r0 + 0.45);
    emoji(['😂', '💥', '❗️'][Math.floor(Math.random() * 3)], { x: spot.x - w * 0.5, y: spot.y + h * 0.8 }, r0, 0.9, 40, 30);
  }
  const rf = runFrames(r1 + 0.2, d, dir, 0.34);
  ys = ys.concat(rf.ys); rs = rs.concat(rf.rs);
  sy.push([d, 1]);
  group(c, d, [
    kf('position.x', [[0, st.pos.x], [land, spot.x], [r1 + 0.2, spot.x], [d, exitX]], d, linear),
    kf('position.y', ys, d, easeOut),
    kf('transform.rotation.z', rs, d),
    kf('transform.scale.y', sy, d),
  ]);
  facing(c, [[0, st.left], [r1 + 0.2, dir < 0]], d);
  sfx('rattle', 0, 0.6);
  finish(d);
}

/** Drag start: pick him up by the skull; he dangles and complains. */
function startGrab(pt) {
  const st = freeze();
  if (!st) return;
  dragging = true;
  dragLeft = st.left; dragRot = 0; dragVel = { dx: 0, dy: 0 };
  lastDrag = pt; lastDragTime = now();
  const c = makeBones(st.left);
  c.ay = 0.9;                            // held by the top of the skull
  c.x = pt.x; c.y = pt.y;
  limbs(c, [[0, 'flail'], [0.6, 'dangle']], 120);
  loadClip('layers0'); loadClip('layers1'); // ready in case he gets thrown from high up
  setIgnore(false);
  sfx('yelp'); sfx('slideup', 0.05, 0.5);
  say(line('grab'), 0.25);
}

/** Drag end: he falls (thrown with your momentum), lands, gets dizzy, walks off. */
function release() {
  const a = actor;
  dragging = false;
  if (!a) return;
  const feet = toWorld(a, evaluate(a, now()), a.w / 2, 0);
  const rot = dragRot, left = dragLeft, vel = dragVel;
  generation++;
  clear();
  const c = makeBones(left);
  const start = { x: feet.x, y: Math.max(feet.y, floorY) };
  const height = start.y - floorY;
  const tf = Math.max(0.15, Math.sqrt(2 * height / 2600));
  const throwX = Math.max(-1400, Math.min(1400, vel.dx)) * tf * 0.45;
  const landX = Math.min(Math.max(start.x + throwX, w * 0.7), W - w * 0.7);
  const big = height > H * 0.4 && getBonePieces().length > 0;
  const crumbleBack = tf + 2.1;
  const d0 = big ? crumbleBack + 0.15 : tf + 0.4;
  const d1 = d0 + 1.9;
  const dir = landX < W / 2 ? -1 : 1;
  const exitX = dir < 0 ? -w : W + w;
  const d = d1 + 0.1 + Math.abs(exitX - landX) / 700;
  let ys = [[0, start.y], [tf, floorY], [d1 + 0.1, floorY]];
  let rs = [[0, rot], [tf, 0], ...wiggle(0, d0, d1, 0.1, 0.7)];
  const rf = runFrames(d1 + 0.1, d, dir, 0.5, 0.04);
  ys = ys.concat(rf.ys); rs = rs.concat(rf.rs);
  const anims = [
    kf('position.x', [[0, start.x], [tf, landX], [d1 + 0.1, landX], [d, exitX]], d, linear),
    kf('position.y', ys, d, easeIn),
    kf('transform.rotation.z', rs, d),
    kf('transform.scale.y', [[0, 1], [tf, 1], [tf + 0.08, 0.7], [tf + 0.22, 1.08], [tf + 0.32, 1], [d, 1]], d),
    kf('transform.scale.x', [[0, 1], [tf, 1], [tf + 0.08, 1.2], [tf + 0.22, 0.95], [tf + 0.32, 1], [d, 1]], d),
  ];
  if (big) {
    anims.push(kf('opacity', [[0, 1], [tf, 0], [crumbleBack, 1], [d, 1]], d, null, true));
    crumble(landX, tf, tf + 0.5, tf + 1.5, crumbleBack, d);
  }
  group(c, d, anims);
  limbs(c, [[0, 'flail'], [Math.max(0, tf - 0.15), 'rest'], [d0, 'dizzy'], [d1 + 0.1, ['walk', 0.5]]], d);
  facing(c, [[0, left], [d1 + 0.1, dir < 0]], d);
  sfx('thud', tf);
  if (!big) sfx('rattle', tf + 0.02, 0.8);
  sfx('dizzy', d0 + 0.1, 0.8);
  for (let i = 0; i < 7; i++) {
    const ang = i / 7 * 2 * Math.PI;
    emoji(['💫', '⭐️'][i % 2], { x: landX + Math.cos(ang) * w * 0.45, y: floorY + h * 0.95 + Math.sin(ang) * 18 }, d0 + i * 0.12, 1.0, 14, 22, rnd(-10, 10));
  }
  bubble(line(big ? 'broken' : 'dizzy'), { x: landX + w * 0.3, y: floorY + h + 4 }, d0 + 0.1, d1);
  setIgnore(true);
  finish(d);
}

let mouse = { x: -1, y: -1 };
const toPt = (e) => ({ x: e.clientX, y: H - e.clientY });

addEventListener('mousemove', (e) => {
  const p = toPt(e);
  mouse = p;
  if (pressed) {
    if (!dragging && Math.hypot(p.x - pressPoint.x, p.y - pressPoint.y) > 5) startGrab(p);
    if (dragging && actor) {
      const t = now(), dt = Math.max(0.001, t - lastDragTime);
      dragVel = { dx: dragVel.dx * 0.5 + (p.x - lastDrag.x) / dt * 0.5, dy: dragVel.dy * 0.5 + (p.y - lastDrag.y) / dt * 0.5 };
      lastDrag = p; lastDragTime = t;
      actor.x = p.x; actor.y = p.y;
    }
    return;
  }
  hover();
});
addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !isPlaying || !actor) return;
  const p = toPt(e);
  if (!hit(p)) return;
  pressed = true; pressPoint = p;
});
addEventListener('mouseup', () => {
  if (!pressed) return;
  pressed = false;
  if (dragging) release(); else poke();
});

function hover() {
  if (pressed || dragging) return;
  const over = isPlaying && hit(mouse);
  setIgnore(!over);
  document.body.style.cursor = over ? 'grab' : 'default';
}

// 30 Hz: pendulum while dragging, hover check when he walks under a still mouse
setInterval(() => {
  if (!isPlaying) return;
  if (dragging) {
    const target = Math.max(-0.75, Math.min(0.75, -dragVel.dx * 0.0011));
    dragRot += (target - dragRot) * 0.22;
    dragVel.dx *= 0.82; dragVel.dy *= 0.82;
    if (actor) actor.rot = dragRot;
    return;
  }
  hover();
}, 1000 / 30);

// ───────────────────────── wiring ─────────────────────────

api.onState((s) => {
  settings = s.settings;
  phrases = s.phrases;
  updateSize();
});
api.onPlay(({ act, geo }) => play(act, geo));
api.onStop(() => stop());
api.ready();
