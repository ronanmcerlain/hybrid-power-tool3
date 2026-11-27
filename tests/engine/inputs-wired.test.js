// SC-001: every configuration input changes at least one result.
// Walks every leaf of defaultConfig(), so a new input that does nothing fails here.
import { describe, it, expect } from 'vitest';
import { runQuick, defaultConfig } from '../../src/engine/index.js';

// Inputs that intentionally do not affect Quick-mode results (shown as such in the UI).
const NOT_MODELLED = {
  'schemaVersion': 'metadata',
  'site.lon': 'not yet modelled in Quick mode (used for hourly weather in spec 002)',
};
const isMeta = (p) => p.startsWith('projectInfo.');

// Context needed for an input to take effect, and the nudge to apply.
const CONTEXT = {
  'targets.dfStart': (c) => { c.targets.renewDays = 2; },
  'targets.dfEnd': (c) => { c.targets.renewDays = 2; },
  'thermal.setSizeKW': (c) => { c.thermal.autoSize = false; c.thermal.setSizeKW = 500; c.thermal.qty = 2; },
  'thermal.qty': (c) => { c.thermal.autoSize = false; c.thermal.setSizeKW = 500; c.thermal.qty = 2; },
  'opex.dieselOM': (c) => { c.opex.dieselOMauto = false; c.opex.dieselOM = 40; },
  'thermal.overrides.serviceInterval': (c) => { c.thermal.maintBasis = 'hours'; },
  'thermal.overrides.minorServiceCost': (c) => { c.thermal.maintBasis = 'hours'; },
  'thermal.overrides.overhaulInterval': (c) => { c.thermal.maintBasis = 'hours'; },
  'thermal.overrides.majorServiceCost': (c) => { c.thermal.maintBasis = 'hours'; },
  'battery.calendarLifeYr': (c) => { c.battery.typeIndex = 3; }, // flow battery: calendar-limited
  'thermal.autoSize': (c) => { c.thermal.setSizeKW = 500; c.thermal.qty = 2; },
};
const NUDGE = {
  'site.name': () => 'Karratha, WA',
  'pv.prBase': () => 0.85,
  'pv.inverterEffPct': () => 94,
  'battery.cRate': () => 0.25,
  'targets.renewDays': () => 2,
  'pv.minKWp': () => 3000,
  'pv.maxKWp': () => 500,
  'battery.minKWh': () => 5000,
  'battery.maxKWh': () => 1000,
  'battery.maxKW': () => 100,
  'battery.chargeSource': () => 'pv',
  'thermal.maintBasis': () => 'hours',
  'thermal.modelIndex': () => 2,
  'pv.typeIndex': () => 2,
  'pv.trackingIndex': () => 1,
  'battery.typeIndex': () => 1,
  'battery.calendarLifeYr': () => 8,
  'thermal.minLoadPct': () => 45,
  'targets.dfStart': () => 8,
  'targets.dfEnd': () => 18,
};

function leaves(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? leaves(v, p) : [[p, v]];
  });
}
const get = (o, p) => p.split('.').reduce((a, k) => a[k], o);
const set = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

function nudge(path, value) {
  if (NUDGE[path]) return NUDGE[path](value);
  if (Array.isArray(value)) return value.map((x, i) => (i === 0 ? x * 0.5 : x * 1.1));
  if (typeof value === 'boolean') return !value;
  if (typeof value === 'number') return value === 0 ? 10 : value * 1.25;
  return value;
}
const fingerprint = (r) => JSON.stringify((({ warnings, ...rest }) => rest)(r));

const inputs = leaves(defaultConfig()).filter(([p]) => !isMeta(p) && !(p in NOT_MODELLED));

describe('every input is wired (SC-001)', () => {
  it.each(inputs.map(([p]) => [p]))('%s changes a result', (path) => {
    const a = defaultConfig(); CONTEXT[path]?.(a);
    const b = structuredClone(a);
    set(b, path, nudge(path, get(a, path)));
    expect(get(b, path)).not.toEqual(get(a, path));
    expect(fingerprint(runQuick(b))).not.toBe(fingerprint(runQuick(a)));
  });
  it('the not-modelled list stays short and explained', () => {
    expect(Object.keys(NOT_MODELLED).length).toBeLessThanOrEqual(2);
  });
});
