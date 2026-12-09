import { describe, it, expect } from 'vitest';
import { ChaseFlow } from '../src/logic/chaseFlow.js';
import { starsForTrips } from '../src/logic/stars.js';

const make = () => new ChaseFlow({ penaltyMs: 1500, graceMs: 600 });
const chasing = () => { const f = make(); f.startChase(); return f; };

describe('ChaseFlow', () => {
  it('starts in intro and ignores hits there', () => {
    const f = make();
    expect(f.state).toBe('intro');
    expect(f.hit(0)).toBe(false);
    expect(f.trips).toBe(0);
  });
  it('a hit during the chase counts a trip', () => {
    const f = chasing();
    expect(f.hit(1000)).toBe(true);
    expect(f.state).toBe('tripped');
    expect(f.trips).toBe(1);
  });
  it('recovers after 1500 ms', () => {
    const f = chasing();
    f.hit(1000);
    f.update(2400); expect(f.state).toBe('tripped');
    f.update(2500); expect(f.state).toBe('chase');
  });
  it('grace blocks an immediate second hit', () => {
    const f = chasing();
    f.hit(0); f.update(1500);
    expect(f.hit(1700)).toBe(false);
    expect(f.hit(2200)).toBe(true);
    expect(f.trips).toBe(2);
  });
  it('hits while already tripped do not count', () => {
    const f = chasing();
    f.hit(0);
    expect(f.hit(100)).toBe(false);
    expect(f.trips).toBe(1);
  });
  it('ignores hits during catch and done', () => {
    const f = chasing();
    f.reachFinish(); expect(f.state).toBe('catch');
    expect(f.hit(10)).toBe(false);
    f.catchDone(); expect(f.state).toBe('done');
    expect(f.hit(20)).toBe(false);
  });
  it('cannot finish while still in the bone pile', () => {
    const f = chasing();
    f.hit(0);
    f.reachFinish(); expect(f.state).toBe('tripped');
    f.update(1500); f.reachFinish(); expect(f.state).toBe('catch');
  });
  it('pause freezes the trip timer', () => {
    const f = chasing();
    f.hit(0);
    f.update(500); f.setPaused(true, 500);
    f.update(9000); expect(f.state).toBe('tripped');
    f.setPaused(false, 10500);
    f.update(11000); expect(f.state).toBe('tripped');
    f.update(11600); expect(f.state).toBe('chase');
  });
  it('trips feed the stars', () => {
    const f = chasing();
    f.hit(0); f.update(1500); f.hit(3000); f.update(4500); f.hit(6000);
    expect(starsForTrips(f.trips)).toBe(1);
  });
});
