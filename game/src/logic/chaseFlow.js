/**
 * The rules of one level: intro → chase ⇄ tripped → catch → done.
 * There is no losing state. A trip only costs time.
 */
export class ChaseFlow {
  constructor({ penaltyMs, graceMs }) {
    this.penaltyMs = penaltyMs;
    this.graceMs = graceMs;
    this.state = 'intro';
    this.trips = 0;
    this.paused = false;
    this.recoverAt = 0;  // when the current trip ends
    this.safeUntil = 0;  // hits before this time are forgiven
    this.pausedAt = 0;
  }

  startChase() { if (this.state === 'intro') this.state = 'chase'; }

  /** Returns true when the hit counted as a trip. */
  hit(nowMs) {
    if (this.paused || this.state !== 'chase' || nowMs < this.safeUntil) return false;
    this.state = 'tripped';
    this.trips += 1;
    this.recoverAt = nowMs + this.penaltyMs;
    return true;
  }

  update(nowMs) {
    if (this.paused) return;
    if (this.state === 'tripped' && nowMs >= this.recoverAt) {
      this.state = 'chase';
      this.safeUntil = nowMs + this.graceMs;
    }
  }

  setPaused(paused, nowMs) {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) { this.pausedAt = nowMs; return; }
    const away = nowMs - this.pausedAt;
    this.recoverAt += away;
    this.safeUntil += away;
  }

  reachFinish() { if (this.state === 'chase') this.state = 'catch'; }

  catchDone() { if (this.state === 'catch') this.state = 'done'; }
}
