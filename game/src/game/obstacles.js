// Obstacle catalog. Sizes are game px; `hit` is the forgiving trip box, relative to the
// obstacle's bottom-left corner (y up from the ground). Real art may replace these sizes
// through applyArtManifest().
const box = (w, h, fw = 0.7, fh = 0.75) => ({
  w, h, hit: { x: Math.round((w * (1 - fw)) / 2), y: 0, w: Math.round(w * fw), h: Math.round(h * fh) },
});

export const OBSTACLES = {
  rockSmall: box(70, 50),
  rockBig: box(110, 80),
  puddle: box(130, 18, 0.6, 1),
  pot: box(70, 90),
  hose: box(120, 40),
  cat: box(120, 60),
  ball: box(60, 60),
  hedge: box(150, 70),
};

export const OBSTACLE_TYPES = Object.keys(OBSTACLES);

const MAX_H = 110; // comfortably under a tap jump

/**
 * Game size and trip box for an obstacle drawn with real art. `entry` comes from
 * obstacles.json: frame and hit in sheet px, hit relative to the frame's top-left corner.
 * The designed area is kept, the art's own shape decides width against height.
 */
export function sizeFromArt(def, entry) {
  const { frame, hit } = entry;
  let k = Math.sqrt((def.w * def.h) / (frame.w * frame.h));
  if (frame.h * k > MAX_H) k = MAX_H / frame.h;
  const r = (v) => Math.round(v * k);
  return {
    w: r(frame.w), h: r(frame.h),
    hit: { x: r(hit.x), y: r(frame.h - hit.y - hit.h), w: r(hit.w), h: r(hit.h) },
  };
}

const usable = (e) => e?.frame?.w > 0 && e?.frame?.h > 0 && e?.hit?.w > 0 && e?.hit?.h > 0;

/** The catalog with sizes taken from the art sheet where it has a usable entry. */
export function catalogWithArt(manifest) {
  const out = {};
  for (const type of OBSTACLE_TYPES) out[type] = usable(manifest?.[type]) ? sizeFromArt(OBSTACLES[type], manifest[type]) : OBSTACLES[type];
  return out;
}

/** Switches the live catalog to the art's sizes (called once at boot). */
export function applyArtManifest(manifest) { Object.assign(OBSTACLES, catalogWithArt(manifest)); }
