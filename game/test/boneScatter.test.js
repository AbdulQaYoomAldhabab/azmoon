import { describe, it, expect } from 'vitest';
import { scatterPieces } from '../src/game/BoneScatter.js';
import manifest from '../public/art/azmoon-game.json';

describe('scatterPieces', () => {
  const pieces = scatterPieces(manifest.bones.stack_order);
  it('never includes the skull', () => { expect(pieces).not.toContain('skull'); });
  it('keeps every other bone, in stacking order', () => {
    expect(pieces).toHaveLength(15);
    expect(pieces).toContain('neck-bandana');
    expect(pieces).toEqual(manifest.bones.stack_order.filter((n) => n !== 'skull'));
  });
  it('every piece has a pivot and a sheet frame', () => {
    const named = [...manifest.rows.layers0.pieces, ...manifest.rows.layers1.pieces];
    for (const p of pieces) {
      expect(manifest.bones.pivots[p], p).toHaveLength(2);
      expect(named, p).toContain(p);
    }
  });
});
