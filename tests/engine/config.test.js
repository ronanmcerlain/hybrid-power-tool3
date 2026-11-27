import { describe, it, expect } from 'vitest';
import { defaultConfig, migrateConfig, validateConfig, SCHEMA_VERSION } from '../../src/engine/config.js';

describe('config', () => {
  it('defaults are valid and versioned', () => {
    const c = defaultConfig();
    expect(c.schemaVersion).toBe(SCHEMA_VERSION);
    expect(validateConfig(c).ok).toBe(true);
    expect(c.baseline).toEqual({ capexFactor: 1, maintFactor: 1 });
  });
  it('migrates a v2.1 save: keeps its fields, defaults the rest, with a notice', () => {
    const v1 = { loads: Array(24).fill(300), loadScale: 2, renewable: 55, location: { name: 'Darwin, NT', lat: -12.46, lon: 130.84 }, projectInfo: { name: 'Old job', client: 'X', reference: '', engineer: 'RM', date: '2025-01-01', revision: 'B' } };
    const { config, notices } = migrateConfig(v1);
    expect(config.load.profile24).toEqual(Array(24).fill(300));
    expect(config.load.loadScale).toBe(2);
    expect(config.targets.renewablePct).toBe(55);
    expect(config.site.name).toBe('Darwin, NT');
    expect(config.projectInfo.revision).toBe('B');
    expect(config.costs.pv).toBe(defaultConfig().costs.pv);
    expect(notices.length).toBe(1);
  });
  it('round-trips a full config unchanged', () => {
    const c = defaultConfig(); c.pv.soilingPct = 7; c.thermal.qty = 3; c.thermal.overrides.sfcCurve = [0.4, 0.3, 0.28, 0.26, 0.25];
    expect(migrateConfig(JSON.parse(JSON.stringify(c))).config).toEqual(c);
  });
  it('maps the old battReplacementYear to calendarLifeYr', () => {
    const c = defaultConfig(); delete c.battery.calendarLifeYr; c.battery.battReplacementYear = 15;
    expect(migrateConfig(c).config.battery.calendarLifeYr).toBe(15);
  });
  it('rejects bad profiles and garbage input safely', () => {
    const c = defaultConfig(); c.load.profile24 = Array(24).fill(0);
    expect(validateConfig(c).ok).toBe(false);
    expect(migrateConfig('nope').notices[0]).toMatch(/unreadable/);
    const short = migrateConfig({ schemaVersion: 3, load: { profile24: [1, 2, 3] } });
    expect(short.config.load.profile24.length).toBe(24);
    expect(short.notices.join(' ')).toMatch(/24 values/);
  });
});
