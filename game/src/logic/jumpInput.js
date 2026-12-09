/**
 * Turns button presses into jumps. One jump per press; holding never repeats a jump;
 * a press shortly before landing still counts; holding after take-off boosts the jump.
 */
export class JumpController {
  constructor({ bufferMs, holdBoostMs }) {
    this.bufferMs = bufferMs;
    this.holdBoostMs = holdBoostMs;
    this.held = false;
    this.pendingAt = null; // time of a press that has not produced a jump yet
    this.jumpAt = null;    // time of the jump the current hold is boosting
  }

  press(nowMs) {
    if (this.held) return; // key auto-repeat
    this.held = true;
    this.pendingAt = nowMs;
  }

  release() {
    this.held = false;
    this.jumpAt = null;
  }

  land() { this.jumpAt = null; }

  update(nowMs, grounded) {
    let jump = false;
    if (this.pendingAt !== null) {
      if (grounded) {
        jump = nowMs - this.pendingAt <= this.bufferMs;
        this.pendingAt = null;
        if (jump) this.jumpAt = this.held ? nowMs : null;
      } else if (nowMs - this.pendingAt > this.bufferMs) {
        this.pendingAt = null;
      }
    }
    const boosting = this.held && this.jumpAt !== null && nowMs - this.jumpAt <= this.holdBoostMs;
    return { jump, boosting };
  }
}
