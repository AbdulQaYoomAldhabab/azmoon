import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateSheetManifest } from '../src/logic/artManifest.js';

const good = () => ({
  cell_width: 384, cell_height: 416, columns: 8, baseline_y: 406,
  rows: [{ state: 'headless-jump', row: 0, frames: 6, fps: 12, loop: false }],
});
const size = { width: 3072, height: 416 };

function pngSize(path) {
  const b = fs.readFileSync(path);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

describe('validateSheetManifest', () => {
  it('accepts a known-good manifest', () => { expect(validateSheetManifest(good(), size)).toEqual([]); });
  it('rejects a wrong baseline', () => {
    expect(validateSheetManifest({ ...good(), baseline_y: 400 }, size).length).toBeGreaterThan(0);
  });
  it('rejects an image whose size does not match the grid', () => {
    expect(validateSheetManifest(good(), { width: 3072, height: 832 }).length).toBeGreaterThan(0);
  });
  it('rejects a row with more than 8 frames', () => {
    const m = good(); m.rows[0].frames = 9;
    expect(validateSheetManifest(m, size).length).toBeGreaterThan(0);
  });
  it('rejects a row with missing fields and a manifest with no rows', () => {
    const m = good(); delete m.rows[0].fps;
    expect(validateSheetManifest(m, size).length).toBeGreaterThan(0);
    expect(validateSheetManifest({ ...good(), rows: [] }, size).length).toBeGreaterThan(0);
    expect(validateSheetManifest(null, size).length).toBeGreaterThan(0);
  });
  it('the shipped headless-jump sheet, if present, is valid', () => {
    const json = 'public/art/headless-jump.json';
    if (!fs.existsSync(json)) return;
    const m = JSON.parse(fs.readFileSync(json, 'utf8'));
    expect(validateSheetManifest(m, pngSize('public/art/headless-jump.png'))).toEqual([]);
  });
});
