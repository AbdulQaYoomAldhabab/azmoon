// Which frame of the headless-jump sheet to show for a vertical speed (px/s, negative = rising).
// Sheet order: crouch, take-off, tuck, descent, landing squash, recover.
export const JUMP_FRAMES = { crouch: 0, takeoff: 1, tuck: 2, descent: 3, squash: 4, recover: 5 };
const APEX_SPEED = 380;

export function airFrame(vy) {
  if (vy < -APEX_SPEED) return JUMP_FRAMES.takeoff;
  if (vy > APEX_SPEED) return JUMP_FRAMES.descent;
  return JUMP_FRAMES.tuck;
}
