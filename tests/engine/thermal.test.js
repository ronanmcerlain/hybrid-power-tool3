import { describe, it, expect } from 'vitest';
import { buildSfcCurve, interpSfc, sizeFleet, annualMaintenance, operatingPoint } from '../../src/engine/thermal.js';
import { THERMAL_MODELS } from '../../src/engine/data/thermalModels.js';

const curve = [0.32, 0.28, 0.255, 0.2475, 0.24];

describe('thermal', () => {
  it('builds the 5-point curve from the model anchors (v2.1 method)', () => {
    const c = buildSfcCurve(THERMAL_MODELS[1]);
    expect(c[2]).toBe(THERMAL_MODELS[1].sfcMid);
    expect(c[4]).toBe(THERMAL_MODELS[1].sfcBase);
    expect(c[0]).toBeGreaterThan(c[1]);
  });
  it('interpolates linearly and clamps to 20–100 %', () => {
    expect(interpSfc(curve, 0.5)).toBeCloseTo((0.28 + 0.255) / 2, 9);
    expect(interpSfc(curve, 0.1)).toBe(0.32);
    expect(interpSfc(curve, 1.2)).toBe(0.24);
    expect(interpSfc(curve, 1.0)).toBe(0.24);
  });
  it('auto-sizes one set at peak × (1 + reserve); manual = qty × size', () => {
    const a = sizeFleet({ autoSize: true, spinningReservePct: 10 }, 800); expect(a.setKW).toBeCloseTo(880, 9); expect(a.qty).toBe(1); expect(a.capacityKW).toBeCloseTo(880, 9);
    expect(sizeFleet({ autoSize: false, setSizeKW: 500, qty: 2 }, 800)).toEqual({ setKW: 500, qty: 2, capacityKW: 1000 });
  });
  it('perKW maintenance is pro-rated by running hours', () => {
    const p = { ratePerKW: 45 };
    expect(annualMaintenance('perKW', p, 1000, 8760)).toBeCloseTo(45000, 6);
    expect(annualMaintenance('perKW', p, 1000, 4380)).toBeCloseTo(22500, 6);
  });
  it('hours-based maintenance = services + overhauls per set', () => {
    const p = { serviceInterval: 500, minorServiceCost: 2500, overhaulInterval: 15000, majorServiceCost: 45000 };
    // 5000 h/set: 10 services ($25k) + 1/3 overhaul ($15k) = $40k per set, ×2 sets
    expect(annualMaintenance('hours', p, 1000, 5000, 2)).toBeCloseTo(80000, 6);
  });
  it('min load: a set below min load is held at min load and the shortfall reported', () => {
    const op = operatingPoint({ energyKWh: 1000 * 0.2 * 1000, runHours: 1000, capacityKW: 1000, minLoadPct: 30, curve });
    expect(op.loadFractionRaw).toBeCloseTo(0.2, 9);
    expect(op.loadFraction).toBeCloseTo(0.3, 9);
    expect(op.minLoadShortfallKWh).toBeCloseTo(100000, 3);
  });
  it('no shortfall when loading is above min load', () => {
    const op = operatingPoint({ energyKWh: 600000, runHours: 1000, capacityKW: 1000, minLoadPct: 30, curve });
    expect(op.minLoadShortfallKWh).toBe(0);
    expect(op.sfc).toBeCloseTo(0.255, 9);
  });
  it('zero energy gives zero generation', () => {
    expect(operatingPoint({ energyKWh: 0, runHours: 0, capacityKW: 500, minLoadPct: 30, curve }).genEnergyKWh).toBe(0);
  });
});
