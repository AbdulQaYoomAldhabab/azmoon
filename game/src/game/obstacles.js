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
