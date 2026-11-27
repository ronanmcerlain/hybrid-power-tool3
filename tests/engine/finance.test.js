import { describe, it, expect } from 'vitest';
import { cashFlows } from '../../src/engine/finance.js';
import { runQuick, defaultConfig, LOAD_PATTERNS } from '../../src/engine/index.js';

const base = {
  annualLoadKWh: 1e6, projectLifeYr: 2, discountPct: 10, fuelEscPct: 0, inflationPct: 0, fuelPrice: 2,
  hybrid: { capex: 1000, fuel: 100, fixedOpex: 50 }, baseline: { capex: 500, fuel: 300, fixedOpex: 20 },
  pvDegPctPerYr: 0, renewKWh: 0, sfcHybrid: 0.25,
};

describe('finance', () => {
  it('NPV, savings and simple payback by hand', () => {
    const f = cashFlows(base);
    // hybrid annual = 50 + 100×2 = 250; baseline = 20 + 300×2 = 620; saving 370/yr
    const d1 = 1 / 1.1, d2 = 1 / 1.21;
    expect(f.npvHybrid).toBeCloseTo(-1000 - 250 * (d1 + d2), 6);
    expect(f.npvBaseline).toBeCloseTo(-500 - 620 * (d1 + d2), 6);
    expect(f.npvSavings).toBeCloseTo(f.npvHybrid - f.npvBaseline, 6);
    expect(f.simplePaybackYr).toBeCloseTo(500 / 370, 9);
  });
  it('LCOE is levelised (discounted costs / discounted energy)', () => {
    const f = cashFlows(base);
    const d1 = 1 / 1.1, d2 = 1 / 1.21;
    expect(f.lcoeHybrid).toBeCloseTo((1000 + 250 * (d1 + d2)) / (1e6 * (d1 + d2)), 12);
  });
  it('PV degradation raises later-year hybrid fuel', () => {
    const f = cashFlows({ ...base, projectLifeYr: 3, pvDegPctPerYr: 1, renewKWh: 1e5 });
    expect(f.rows[1].hybridFuel).toBe(100);
    expect(f.rows[3].hybridFuel).toBeCloseTo(100 + 1e5 * (1 - 0.99 ** 2) * 0.25, 6);
  });
  it('battery replacement appears in the right year, escalated by inflation', () => {
    const f = cashFlows({ ...base, projectLifeYr: 3, inflationPct: 10, replacementYears: [2], replacementCost: 100 });
    expect(f.rows[2].replacement).toBeCloseTo(110, 9);
    expect(f.rows[1].replacement).toBe(0);
  });
  it('no payback when the hybrid never saves money', () => {
    expect(cashFlows({ ...base, hybrid: { ...base.hybrid, fuel: 400 } }).simplePaybackYr).toBeNull();
  });
});

describe('baseline is like-for-like (US2)', () => {
  const flat = () => { const c = defaultConfig(); c.load.profile24 = [...LOAD_PATTERNS.flat.data]; c.thermal.autoSize = false; c.thermal.setSizeKW = 600; c.thermal.qty = 1; return c; };
  it('thermal-only fuel = 500 kW × 8760 h × SFC(500/600) within 0.5 % (SC-002)', () => {
    const c = flat(); c.targets.renewablePct = 0; c.battery.hours = 0;
    const r = runQuick(c);
    const curve = c.thermal.overrides.sfcCurve;
    const lf = 500 / 600, t = (lf * 100 - 80) / 20;
    const sfc = curve[3] + (curve[4] - curve[3]) * t;
    const hand = 500 * 8760 * sfc;
    expect(Math.abs(r.dieselOnlyFuelAnn - hand) / hand).toBeLessThan(0.005);
  });
  it('identical systems give zero savings', () => {
    const c = flat(); c.targets.renewablePct = 0; c.battery.hours = 0;
    const r = runQuick(c);
    expect(r.hCap).toBe(r.dCap2); expect(r.npv).toBe(0); expect(r.co2S).toBe(0);
  });
  it('baseline SFC comes from the baseline load factor, not the hybrid one', () => {
    const r = runQuick(defaultConfig());
    expect(r.sfcBaseline).not.toBe(r.sfcEff);
    expect(Number(r.lfBaseline)).toBeGreaterThan(Number(r.lf));
    expect(Number(r.sfcBaseline)).toBeLessThan(Number(r.sfcEff));
  });
  it('baseline factors scale thermal-only CAPEX and maintenance', () => {
    const c = defaultConfig(); const r0 = runQuick(c);
    c.baseline.capexFactor = 1.1; c.baseline.maintFactor = 1.5;
    const r1 = runQuick(c);
    expect(r1.dCap2).toBeCloseTo(r0.dCap2 * 1.1, -1);
    expect(r1.y1DM).toBeCloseTo(r0.y1DM * 1.5, -1);
  });
  it('results state their financial basis', () => {
    const r = runQuick(defaultConfig());
    expect(r.basis).toMatchObject({ discountPct: 8, fuelEscPct: 3, inflationPct: 2.5, projectLifeYr: 25, paybackType: 'simple' });
    expect(r.basis.replacements).toMatch(/year/);
  });
});
