// Every tunable number lives here.
export const GAME = { width: 1280, height: 720, groundY: 620 };

// Source sprite-sheet geometry (see assets/v3/*.json); the packed game sheet is scaled by sheetScale.
export const AZMOON = { cellW: 384, cellH: 416, baselineY: 406, centerX: 192, standingHeight: 396, displayHeight: 230 };

export const PHYSICS = { gravity: 2600, jumpVelocity: -980, holdBoostMs: 220, holdGravityFactor: 0.45, bufferMs: 120 };

export const TRIP = { penaltyMs: 1500, graceMs: 600 };

export const STARS = { three: 0, twoMax: 2 };

export const SFX = ['boing', 'crumble', 'dizzy', 'giggle', 'pop', 'rattle', 'slide', 'slideup', 'sparkle', 'step', 'tada', 'thud', 'whoosh', 'yelp'];
