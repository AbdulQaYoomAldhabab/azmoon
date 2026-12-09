import { describe, it, expect } from 'vitest';
import { starsForTrips } from '../src/logic/stars.js';

describe('starsForTrips', () => {
  it.each([[0, 3], [1, 2], [2, 2], [3, 1], [99, 1]])('%i trips → %i stars', (trips, stars) => {
    expect(starsForTrips(trips)).toBe(stars);
  });
});
