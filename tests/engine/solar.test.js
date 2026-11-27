import { describe, it, expect } from 'vitest';
import { cellTemperature, tempFactor, effectivePR, annualPV, monthlyIrradiance, monthlyDaytimeTemp } from '../../src/engine/solar.js';
import { PV_TYPES } from '../../src/engine/data/pvTypes.js';
import { TRACKING } from '../../src/engine/data/tracking.js';
import { defaultConfig } from '../../src/engine/config.js';

describe('solar', () => {
  it('NOCT cell temperature: 30 °C ambient, 800 W/m² → 55 °C', () => {
    expect(cellTemperature(30, 800, 45)).toBeCloseTo(55, 6);
  });
  it('temperature factor: −0.35 %/°C at 55 °C → 0.895', () => {
    expect(tempFactor(55, -0.35)).toBeCloseTo(0.895, 6);
    expect(tempFactor(25, -0.35)).toBe(1);
  });
  it('effective PR is the product of every loss factor', () => {
    const pv = { prBase: 0.93, soilingPct: 3, mismatchPct: 2, inverterEffPct: 96.5 };
    const { pr, breakdown } = effectivePR(pv, PV_TYPES[0], TRACKING[0], 25);
    expect(pr).toBeCloseTo(0.93 * 0.97 * 0.98 * 0.965, 9);
    expect(breakdown.temp).toBe(1);
    const tracked = effectivePR(pv, PV_TYPES[0], TRACKING[2], 25).pr;
    expect(tracked / pr).toBeCloseTo(1.35, 9);
  });
  it('soiling, mismatch, inverter and temp coeff each reduce annual yield', () => {
    const c = defaultConfig();
    const y0 = annualPV(c.pv, PV_TYPES[0], TRACKING[0], c.site).yieldPerKWp;
    for (const [k, v] of [['soilingPct', 8], ['mismatchPct', 4], ['inverterEffPct', 94]]) {
      expect(annualPV({ ...c.pv, [k]: v }, PV_TYPES[0], TRACKING[0], c.site).yieldPerKWp).toBeLessThan(y0);
    }
    const worseTemp = { ...PV_TYPES[0], tempCoeff: -0.5 };
    expect(annualPV(c.pv, worseTemp, TRACKING[0], c.site).yieldPerKWp).toBeLessThan(y0);
  });
  it('Perth uses its own irradiance table; Custom sites get a latitude temperature estimate', () => {
    expect(monthlyIrradiance(0, -31.95)).toBe(7.4);
    expect(monthlyDaytimeTemp(0, { name: 'Perth, WA' })).toBe(31.2);
    const custom = monthlyDaytimeTemp(0, { name: 'Custom', lat: -25 });
    expect(custom).toBeGreaterThan(25); expect(custom).toBeLessThan(45);
  });
  it('annual Perth fixed-tilt yield is in a plausible range (1,400–1,900 kWh/kWp)', () => {
    const c = defaultConfig();
    const y = annualPV(c.pv, PV_TYPES[0], TRACKING[0], c.site).yieldPerKWp;
    expect(y).toBeGreaterThan(1400); expect(y).toBeLessThan(1900);
  });
});
