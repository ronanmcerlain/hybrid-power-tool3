// Capture engine outputs into reference fixtures.
// Usage: npm run ref:capture -- [name ...]   (no names = all fixtures)
// Writes `expected` (current engine) and `legacy` (v2.1 calc, comparison only).
// After capturing, hand-check the key figures and fill checkedBy/checkedDate.
import fs from 'node:fs';
import path from 'node:path';
import { runQuick, migrateConfig } from '../src/engine/index.js';
import { legacyCalc } from './legacy-v21.mjs';

export const KEYS = ['pv', 'pvInverter', 'batt', 'pow', 'diesel', 'renew', 'dEn', 'fuel', 'dieselOnlyFuelAnn', 'sfcEff', 'sfcBaseline', 'hCap', 'dCap2', 'npv', 'lcoeH', 'lcoeD', 'co2S'];
const dir = path.resolve('tests/reference/fixtures');
const names = process.argv.slice(2);
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const name = f.replace(/\.json$/, '');
  if (names.length && !names.includes(name)) continue;
  const fx = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const { config } = migrateConfig(fx.config);
  const r = runQuick(config);
  const l = legacyCalc(config);
  fx.config = config;
  fx.expected = Object.fromEntries(KEYS.map((k) => [k, Number(r[k])]));
  fx.legacy = Object.fromEntries(KEYS.map((k) => [k, Number(l[k])]));
  fx.legacy._note = 'v2.1 outputs for the same inputs (v2.1 used PR 0.82 and ignored several inputs; its NPV sign was inverted). Comparison only.';
  fs.writeFileSync(path.join(dir, f), JSON.stringify(fx, null, 2) + '\n');
  console.log(`captured ${name}`);
}
