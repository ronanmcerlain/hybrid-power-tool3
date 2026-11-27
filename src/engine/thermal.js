// Thermal generation: SFC curves, fuel, maintenance, fleet sizing.
import { THERMAL_MODELS } from './data/thermalModels.js';

export const CURVE_LOADS = [20, 40, 60, 80, 100];

/**
 * Build a 5-point SFC curve (unit/kWh at 20/40/60/80/100 % load) from the model's
 * three anchors: sfcPart (~30 %), sfcMid (~60 %), sfcBase (100 %).
 * 20 % is extrapolated below sfcPart by a third of the part→mid step; 40 % and
 * 80 % are midpoints. (Method unchanged from v2.1.)
 */
export function buildSfcCurve(m) {
  const s20 = m.sfcPart + (m.sfcPart - m.sfcMid) * 0.33;
  const s40 = m.sfcPart + (m.sfcMid - m.sfcPart) * 0.5;
  const s60 = m.sfcMid;
  const s80 = m.sfcMid + (m.sfcBase - m.sfcMid) * 0.5;
  const s100 = m.sfcBase;
  return [s20, s40, s60, s80, s100].map((v) => parseFloat(v.toFixed(4)));
}

/** Editable thermal parameters for a model index (the UI's "overrides"). */
export function defaultThermalOverrides(idx) {
  const m = THERMAL_MODELS[idx];
  return {
    sfcCurve: buildSfcCurve(m),
    co2Factor: m.co2Factor, maintCost: m.maintCost,
    serviceInterval: m.serviceInterval, minorServiceCost: m.minorServiceCost,
    majorServiceCost: m.majorServiceCost, overhaulInterval: m.overhaulInterval,
  };
}

/**
 * Linear interpolation on the 5-point SFC curve.
 * @param {number[]} curve unit/kWh at 20/40/60/80/100 %
 * @param {number} loadFraction 0–1; clamped to 0.2–1.0 (below 20 % the 20 % value
 *   is used; the min-load rule normally stops sets running there)
 */
export function interpSfc(curve, loadFraction) {
  const pct = Math.max(20, Math.min(100, loadFraction * 100));
  if (pct >= 100) return curve[4];
  const idx = Math.floor((pct - 20) / 20);
  const lo = CURVE_LOADS[idx], hi = CURVE_LOADS[idx + 1];
  const t = (pct - lo) / (hi - lo);
  return curve[idx] + (curve[idx + 1] - curve[idx]) * t;
}

/**
 * Generator fleet. Auto: one set rated at peak × (1 + spinning reserve %).
 * Manual: qty × setSizeKW.
 * @returns {{setKW, qty, capacityKW}}
 */
export function sizeFleet(thermal, peakKW) {
  if (thermal.autoSize) {
    const kw = peakKW * (1 + thermal.spinningReservePct / 100);
    return { setKW: kw, qty: 1, capacityKW: kw };
  }
  const qty = Math.max(1, Math.round(thermal.qty));
  return { setKW: thermal.setSizeKW, qty, capacityKW: thermal.setSizeKW * qty };
}

/**
 * Annual generator maintenance cost ($/yr, year-1 dollars).
 * - basis 'perKW': rate $/kW/yr × capacity × (run hours / 8760). The class rate is
 *   taken as a continuous-duty figure, so it is pro-rated by running hours.
 * - basis 'hours': run hours / serviceInterval × minor cost
 *                + run hours / overhaulInterval × major cost, per set.
 * @param {'perKW'|'hours'} basis
 * @param {{ratePerKW:number, serviceInterval, minorServiceCost, overhaulInterval, majorServiceCost}} p
 * @param {number} capacityKW installed capacity
 * @param {number} runHours fleet-equivalent running hours per year (0–8760)
 * @param {number} qty number of sets (hours basis is per set)
 */
export function annualMaintenance(basis, p, capacityKW, runHours, qty = 1) {
  const h = Math.max(0, Math.min(8760, runHours));
  if (basis === 'hours') {
    const minor = p.serviceInterval > 0 ? (h / p.serviceInterval) * p.minorServiceCost : 0;
    const major = p.overhaulInterval > 0 ? (h / p.overhaulInterval) * p.majorServiceCost : 0;
    return (minor + major) * qty;
  }
  return p.ratePerKW * capacityKW * (h / 8760);
}

/**
 * Generator operating point given annual energy and running hours.
 * Applies the min-load rule: a running set is never loaded below minLoadPct.
 * @returns {{loadFraction, loadFractionRaw, sfc, genEnergyKWh, minLoadShortfallKWh}}
 *   minLoadShortfallKWh = extra energy forced by min load (must be curtailed,
 *   dumped to a load bank, or stored).
 */
export function operatingPoint({ energyKWh, runHours, capacityKW, minLoadPct, curve }) {
  if (energyKWh <= 0 || runHours <= 0 || capacityKW <= 0) {
    return { loadFraction: 0, loadFractionRaw: 0, sfc: interpSfc(curve, 0.2), genEnergyKWh: 0, minLoadShortfallKWh: 0 };
  }
  const raw = Math.min(1, energyKWh / (runHours * capacityKW));
  const minLf = minLoadPct / 100;
  const lf = Math.max(raw, minLf);
  const genEnergyKWh = lf * runHours * capacityKW;
  return {
    loadFraction: lf,
    loadFractionRaw: raw,
    sfc: interpSfc(curve, lf),
    genEnergyKWh,
    minLoadShortfallKWh: Math.max(0, genEnergyKWh - energyKWh),
  };
}
