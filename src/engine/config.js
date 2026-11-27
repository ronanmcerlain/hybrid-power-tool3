// Configuration schema, defaults, migration and validation.
import { LOAD_PATTERNS } from './data/loadPatterns.js';
import { LOCATIONS } from './data/locations.js';
import { defaultThermalOverrides } from './thermal.js';

export const SCHEMA_VERSION = 3;

const today = () => new Date().toISOString().split('T')[0];

/**
 * Full default configuration (schema v3). Every input the UI shows lives here.
 * Units are in the field names' comments.
 */
export function defaultConfig() {
  const loc = LOCATIONS[0];
  return {
    schemaVersion: SCHEMA_VERSION,
    projectInfo: { name: 'Hybrid Power Feasibility Study', client: '', reference: '', engineer: '', date: today(), revision: 'A' },
    site: { name: loc.name, lat: loc.lat, lon: loc.lon },
    load: { profile24: [...LOAD_PATTERNS.commercial.data], loadScale: 1 },          // kW, ×
    targets: { renewablePct: 70, renewDays: 0, dfStart: 10, dfEnd: 16 },             // %, days, hour, hour
    pv: {
      typeIndex: 0, trackingIndex: 0,
      prBase: 0.93,            // other system losses (cabling, availability, LID, shading)
      soilingPct: 3, mismatchPct: 2, inverterEffPct: 96.5,
      dcacRatio: 1.2, minKWp: 0, maxKWp: 15000,
    },
    battery: {
      typeIndex: 0, hours: 4, cRate: 0.5, minKWh: 0, maxKWh: 50000, maxKW: 15000,
      chargeSource: 'both',    // 'both' | 'pv' | 'diesel'
      calendarLifeYr: 12, replacementCostPct: 70,
    },
    thermal: {
      modelIndex: 1, overrides: defaultThermalOverrides(1),
      autoSize: true, setSizeKW: 0, qty: 1,
      minLoadPct: 30, spinningReservePct: 10,
      maintBasis: 'perKW',     // 'perKW' | 'hours'
    },
    costs: { pv: 1100, batt: 800, diesel: 450, fuel: 1.85, bosPct: 15, epcPct: 12, land: 0 },   // $/kWp, $/kWh, $/kW, $/unit, %, %, $
    opex: {
      pvOM: 15, battOM: 10,    // $/kWp/yr, $/kWh/yr
      dieselOM: 0, dieselOMauto: true,  // $/kW/yr (manual), use class rate
      insurancePct: 0.5,       // % of CAPEX per year
      // Incremental fixed costs of the hybrid over thermal-only, $/month:
      siteManagement: 0, networkFees: 0, spares: 0, envCompliance: 0, waterChem: 0, remoteMonitoring: 0,
    },
    finance: { fuelEscPct: 3, discountPct: 8, projectLifeYr: 25, inflationPct: 2.5 },
    baseline: { capexFactor: 1.0, maintFactor: 1.0 },  // multipliers on thermal-only CAPEX and maintenance
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Deep-merge `src` onto `base`, keeping only keys known to `base` (arrays replaced whole). */
function mergeKnown(base, src) {
  if (!isObj(src)) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(base)) {
    if (!(k in src)) continue;
    const b = base[k], s = src[k];
    if (isObj(b)) out[k] = mergeKnown(b, s);
    else if (Array.isArray(b)) out[k] = Array.isArray(s) && s.length === b.length ? s.map((x, i) => (typeof b[i] === 'number' ? Number(x) || 0 : x)) : b;
    else if (typeof b === 'number') out[k] = Number.isFinite(Number(s)) ? Number(s) : b;
    else if (typeof b === 'boolean') out[k] = Boolean(s);
    else out[k] = s ?? b;
  }
  return out;
}

/**
 * Bring any saved configuration up to the current schema.
 * v1 (v2.1 saves): {loads, loadScale, renewable, location, projectInfo}.
 * Missing fields take defaults; unknown fields are dropped.
 * @returns {{config, notices:string[]}}
 */
export function migrateConfig(raw) {
  const notices = [];
  const def = defaultConfig();
  if (!isObj(raw)) return { config: def, notices: ['Saved configuration was unreadable; defaults loaded.'] };

  let src = raw;
  if (!raw.schemaVersion) {
    src = {
      projectInfo: raw.projectInfo,
      site: raw.location ? { name: raw.location.name, lat: raw.location.lat, lon: raw.location.lon } : undefined,
      load: { profile24: raw.loads, loadScale: raw.loadScale },
      targets: { renewablePct: raw.renewable },
    };
    notices.push('Loaded an older (v2.1) save: only loads, location, renewable target and project info were stored. Equipment, cost and finance inputs are set to defaults. Check them before running.');
  } else if (raw.schemaVersion > SCHEMA_VERSION) {
    notices.push(`This file was saved by a newer version (schema ${raw.schemaVersion}); some settings may be ignored.`);
  }
  if (src.battery && src.battery.calendarLifeYr === undefined && src.battery.battReplacementYear !== undefined) {
    src = { ...src, battery: { ...src.battery, calendarLifeYr: src.battery.battReplacementYear } };
  }
  const config = mergeKnown(def, src);
  config.schemaVersion = SCHEMA_VERSION;
  if (Array.isArray(src.load?.profile24) && src.load.profile24.length !== 24) {
    notices.push('Saved load profile did not have 24 values; the default profile was used.');
  }
  return { config, notices };
}

/**
 * Basic range checks. Returns all problems found (does not throw).
 * @returns {{ok:boolean, errors:{path:string, message:string}[]}}
 */
export function validateConfig(c) {
  const errors = [];
  const chk = (cond, path, message) => { if (!cond) errors.push({ path, message }); };
  const loads = c.load.profile24.map((v) => v * c.load.loadScale);
  chk(loads.length === 24 && loads.every((v) => Number.isFinite(v) && v >= 0), 'load.profile24', 'Load profile needs 24 non-negative values.');
  chk(loads.reduce((a, b) => a + b, 0) > 0, 'load.profile24', 'Load profile is all zero.');
  chk(c.targets.renewablePct >= 0 && c.targets.renewablePct <= 100, 'targets.renewablePct', 'Renewable target must be 0–100 %.');
  chk(c.pv.prBase > 0 && c.pv.prBase <= 1, 'pv.prBase', 'Base PR must be between 0 and 1.');
  chk(c.pv.inverterEffPct > 50 && c.pv.inverterEffPct <= 100, 'pv.inverterEffPct', 'Inverter efficiency must be 50–100 %.');
  chk(c.pv.soilingPct >= 0 && c.pv.soilingPct < 50, 'pv.soilingPct', 'Soiling loss must be 0–50 %.');
  chk(c.pv.mismatchPct >= 0 && c.pv.mismatchPct < 50, 'pv.mismatchPct', 'Mismatch loss must be 0–50 %.');
  chk(c.pv.dcacRatio > 0, 'pv.dcacRatio', 'DC:AC ratio must be positive.');
  chk(c.thermal.minLoadPct >= 0 && c.thermal.minLoadPct < 100, 'thermal.minLoadPct', 'Min load must be 0–99 %.');
  chk(c.thermal.autoSize || c.thermal.setSizeKW > 0, 'thermal.setSizeKW', 'Enter a generator unit size or use auto-size.');
  chk(c.finance.projectLifeYr >= 1 && c.finance.projectLifeYr <= 50, 'finance.projectLifeYr', 'Project life must be 1–50 years.');
  chk(c.battery.replacementCostPct >= 0, 'battery.replacementCostPct', 'Replacement cost must be ≥ 0 %.');
  return { ok: errors.length === 0, errors };
}
