/**
 * Turns button presses into jumps. One jump per press; holding never repeats a jump;
 * a press shortly before landing still counts; holding after take-off boosts the jump.
 * Every finger or key has its own id, so a thumb resting on the screen or two thumbs
 * tapping in turn never swallow a press.
 */
export class JumpController {
  constructor({ bufferMs, holdBoostMs }) {
    this.bufferMs = bufferMs;
    this.holdBoostMs = holdBoostMs;
    this.down = new Set();  // ids currently held
    this.pendingAt = null;  // time of a press that has not produced a jump yet
    this.pendingId = null;
    this.jumpAt = null;     // time of the jump the current hold is boosting
    this.jumpId = null;     // the finger or key that made that jump
  }

  get held() { return this.down.size > 0; }

  press(nowMs, id = 'default') {
    if (this.down.has(id)) return; // key auto-repeat
    this.down.add(id);
    this.pendingAt = nowMs;
    this.pendingId = id;
  }

  release(_nowMs, id = 'default') {
    this.down.delete(id);
    if (id === this.jumpId) { this.jumpAt = null; this.jumpId = null; }
  }

  releaseAll() { this.down.clear(); this.jumpAt = null; this.jumpId = null; }

  land() { this.jumpAt = null; this.jumpId = null; }

  /** slackMs: how stale a press stamp may be (one frame), added to the landing buffer. */
  update(nowMs, grounded, slackMs = 0) {
    let jump = false;
    if (this.pendingAt !== null) {
      const fresh = nowMs - this.pendingAt <= this.bufferMs + slackMs;
      if (grounded) {
        jump = fresh;
        if (jump && this.down.has(this.pendingId)) { this.jumpAt = nowMs; this.jumpId = this.pendingId; }
        this.pendingAt = null;
      } else if (!fresh) {
        this.pendingAt = null;
      }
    }
    const boosting = this.jumpAt !== null && nowMs - this.jumpAt <= this.holdBoostMs;
    return { jump, boosting };
  }
}
