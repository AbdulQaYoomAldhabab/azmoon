import { STARS } from '../config.js';

/** Stars for a finished level: fewer trips, more stars. Finishing always earns at least one. */
export function starsForTrips(trips) {
  if (trips <= STARS.three) return 3;
  if (trips <= STARS.twoMax) return 2;
  return 1;
}
