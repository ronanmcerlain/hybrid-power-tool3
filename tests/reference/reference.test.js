// Reference cases: guard key outputs against unintended drift.
// Update with `npm run ref:capture -- <name>` only when a change is intended,
// then re-check by hand and record it in the fixture (checkedBy/checkedDate).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runQuick, migrateConfig } from '../../src/engine/index.js';

const dir = path.resolve(__dirname, 'fixtures');
const fixtures = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const SIZE = ['pv', 'pvInverter', 'batt', 'pow', 'diesel'];
const FIN = ['hCap', 'dCap2', 'npv', 'lcoeH', 'lcoeD'];

describe.each(fixtures.map((f) => [f.name, f]))('reference: %s', (_name, fx) => {
  const r = runQuick(migrateConfig(fx.config).config);
  it.each(Object.keys(fx.expected).map((k) => [k]))('%s within tolerance', (k) => {
    const exp = fx.expected[k], act = Number(r[k]);
    let ok, tol;
    if (SIZE.includes(k)) { tol = `±${fx.tolerance.sizeAbs}`; ok = Math.abs(act - exp) <= fx.tolerance.sizeAbs; }
    else {
      const pct = FIN.includes(k) ? fx.tolerance.financePct : fx.tolerance.energyPct;
      tol = `±${pct} %`;
      ok = exp === 0 ? Math.abs(act) <= 1 : Math.abs(act - exp) / Math.abs(exp) * 100 <= pct;
    }
    const moved = exp === 0 ? act : ((act - exp) / Math.abs(exp) * 100).toFixed(2) + ' %';
    expect(ok, `${fx.name}.${k}: expected ${exp}, got ${act} (moved ${moved}, tolerance ${tol})`).toBe(true);
  });
});
