import { describe, it, expect } from 'vitest';
import { runQuick, defaultConfig, EngineError } from '../../src/engine/index.js';

const run = (mut) => { const c = defaultConfig(); mut?.(c); return runQuick(c); };

describe('runQuick boundary cases', () => {
  it('rejects an all-zero load', () => {
    expect(() => run((c) => { c.load.profile24 = Array(24).fill(0); })).toThrow(EngineError);
  });
  it('0 % renewable: no PV, hybrid fuel ≈ baseline with no battery', () => {
    const r = run((c) => { c.targets.renewablePct = 0; c.battery.hours = 0; });
    expect(r.pv).toBe(0); expect(r.fuel).toBe(r.dieselOnlyFuelAnn);
  });
  it('100 % renewable: no generator energy', () => {
    const r = run((c) => { c.targets.renewablePct = 100; });
    expect(r.dEn).toBe(0); expect(r.fuel).toBe(0);
  });
  it('PV cap below target warns and reports the achieved fraction', () => {
    const r = run((c) => { c.pv.maxKWp = 500; });
    expect(r.pv).toBe(500);
    expect(r.renewAchievedPct).toBeLessThan(70);
    expect(r.warnings.map((w) => w.code)).toContain('TARGET_UNACHIEVABLE');
  });
  it('manual generator below peak warns', () => {
    const r = run((c) => { c.thermal.autoSize = false; c.thermal.setSizeKW = 300; c.thermal.qty = 1; });
    expect(r.warnings.map((w) => w.code)).toContain('THERMAL_UNDERSIZED');
  });
  it('battery empty-capacity case runs (no battery)', () => {
    const r = run((c) => { c.battery.hours = 0; });
    expect(r.batt).toBe(0); expect(r.battery.replacementYears).toEqual([]);
  });
  it('generator at min load: raising min load flags more forced generation', () => {
    const a = run((c) => { c.thermal.minLoadPct = 30; });
    const b = run((c) => { c.thermal.minLoadPct = 45; });
    expect(b.minLoadShortfallKWh).toBeGreaterThan(a.minLoadShortfallKWh);
    expect(b.warnings.map((w) => w.code)).toContain('MIN_LOAD');
  });
  it('NPV savings are positive when the hybrid is cheaper (v2.1 sign bug fixed)', () => {
    const r = run();
    expect(r.savings).toBeGreaterThan(0);
    expect(r.npv).toBeGreaterThan(0);
  });
  it('monthly figures sum close to annual', () => {
    const r = run();
    const load = r.mon.reduce((a, m) => a + m.load, 0);
    expect(Math.abs(load - r.annual) / r.annual).toBeLessThan(0.001);
  });
  it('quick run is fast (< 200 ms with sensitivities)', () => {
    const t = performance.now(); run(); expect(performance.now() - t).toBeLessThan(200);
  });
});
