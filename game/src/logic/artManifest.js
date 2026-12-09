// Checks a generated sprite sheet's manifest against the rules the game's code depends on.
const RULES = { cell_width: 384, cell_height: 416, columns: 8, baseline_y: 406 };

/** Returns a list of problems; empty means the sheet is usable. */
export function validateSheetManifest(manifest, { width, height } = {}) {
  if (!manifest || typeof manifest !== 'object') return ['manifest is missing'];
  const errors = [];
  for (const [k, v] of Object.entries(RULES)) if (manifest[k] !== v) errors.push(`${k} must be ${v}, got ${manifest[k]}`);
  const rows = Array.isArray(manifest.rows) ? manifest.rows : [];
  if (!rows.length) errors.push('rows is empty');
  rows.forEach((r, i) => {
    if (typeof r?.state !== 'string' || !r.state) errors.push(`row ${i}: state missing`);
    if (!Number.isInteger(r?.row) || r.row < 0) errors.push(`row ${i}: row missing`);
    if (!Number.isInteger(r?.frames) || r.frames < 1 || r.frames > RULES.columns) errors.push(`row ${i}: frames must be 1..8`);
    if (typeof r?.fps !== 'number' || r.fps < 0) errors.push(`row ${i}: fps missing`);
    if (typeof r?.loop !== 'boolean') errors.push(`row ${i}: loop missing`);
  });
  const rowCount = rows.length ? Math.max(...rows.map((r) => (Number.isInteger(r?.row) ? r.row : 0))) + 1 : 0;
  const w = RULES.columns * RULES.cell_width, h = rowCount * RULES.cell_height;
  if (width !== w || height !== h) errors.push(`image must be ${w}x${h}, got ${width}x${height}`);
  return errors;
}

/** True when the packed character sheet's manifest (azmoon-game.json) can be used. */
export function isUsableSheet(m) {
  return !!m && typeof m === 'object' && m.cell_width > 0 && m.cell_height > 0 && m.columns > 0
    && !!m.rows && typeof m.rows === 'object' && Object.keys(m.rows).length > 0;
}
