// Quick-mode calculation engine. Pure: no React, DOM or storage access.
//
// Method summary (details in each module):
//  1. Load: 24-h profile × scale, repeated every day.
//  2. PV sized so annual AC yield = renewable target × annual load
//     (yield from monthly irradiation × effective PR, see solar.js).
//  3. Battery sized as storage hours × average load / DoD.
//  4. Generators: auto = one set at peak × (1 + spinning reserve), or qty × size.
//  5. Representative-day dispatch (seasonal.js) gives generator running hours,
//     battery cycling and min-load effects.
//  6. Generator energy = load − renewable energy; fuel from the SFC curve at the
//     running load factor (min load applied). The thermal-only baseline is
//     modelled the same way at its own load factor.
//  7. Life-cycle costs (finance.js).
import { PV_TYPES } from './data/pvTypes.js';
import { TRACKING } from './data/tracking.js';
import { BATTERY_TYPES } from './data/batteryTypes.js';
import { THERMAL_MODELS } from './data/thermalModels.js';
import { annualPV, DAYS_IN_MONTH, MONTHS } from './solar.js';
import { sizeFleet, operatingPoint, annualMaintenance } from './thermal.js';
import { cyclesPerYear, batteryLife, replacementSchedule } from './battery.js';
import { seasonalDispatch, seasonalStats } from './seasonal.js';
import { cashFlows } from './finance.js';
import { validateConfig } from './config.js';

export { defaultConfig, migrateConfig, validateConfig, SCHEMA_VERSION } from './config.js';
export { defaultThermalOverrides, interpSfc, CURVE_LOADS } from './thermal.js';
export { monthlyIrradiance, MONTHS } from './solar.js';
export { LOCATIONS } from './data/locations.js';
export { LOAD_PATTERNS } from './data/loadPatterns.js';
export { THERMAL_MODELS, PV_TYPES, TRACKING, BATTERY_TYPES };

export class EngineError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const SENS_FUEL_PRICES = [1.2, 1.5, 1.85, 2.2, 2.6, 3.0];
const SENS_RENEW = [30, 50, 70, 85, 95];

/**
 * Run the Quick-mode calculation.
 * @param {object} config Configuration (schema v3, see config.js)
 * @param {{sensitivities?: boolean}} [opts]
 * @returns {object} Results (see specs/001-engine-fix-tests/data-model.md)
 * @throws {EngineError} INVALID_INPUT
 */
export function runQuick(config, opts = {}) {
  const { sensitivities = true } = opts;
  const v = validateConfig(config);
  if (!v.ok) throw new EngineError('INVALID_INPUT', v.errors.map((e) => e.message).join(' '));

  const c = config;
  const warnings = [];
  const warn = (code, message) => warnings.push({ code, message });

  const pvType = PV_TYPES[c.pv.typeIndex];
  const tracking = TRACKING[c.pv.trackingIndex];
  const bT = BATTERY_TYPES[c.battery.typeIndex];
  const model = THERMAL_MODELS[c.thermal.modelIndex];
  const th = { ...model, ...c.thermal.overrides };
  const curve = th.sfcCurve;

  // ---- Load ----
  const sL = c.load.profile24.map((l) => l * c.load.loadScale);
  const avg = sL.reduce((a, b) => a + b, 0) / 24;
  const peak = Math.max(...sL), minLoad = Math.min(...sL);
  const annual = avg * 8760;
  const renewTarget = (annual * c.targets.renewablePct) / 100;

  // ---- PV ----
  const solar = annualPV(c.pv, pvType, tracking, c.site);
  const yld = solar.yieldPerKWp; // kWh/kWp/yr, AC
  let pv = yld > 0 ? renewTarget / yld : 0;
  let dfLoad = 0;
  if (c.targets.renewDays > 0) {
    for (let h = c.targets.dfStart; h < c.targets.dfEnd; h++) dfLoad += sL[h % 24];
    pv += (dfLoad * c.targets.renewDays * 1.3) / yld;
    warn('RENEW_DAYS', `Sized for ${c.targets.renewDays} thermal-free days`);
  }
  const pvUnclamped = pv;
  pv = Math.max(c.pv.minKWp, Math.min(c.pv.maxKWp, pv));
  const pvClamped = Math.abs(pv - pvUnclamped) > 1e-9;
  const pvInverter = Math.round(pv / c.pv.dcacRatio);
  const pvAreaM2 = pv / pvType.efficiency; // kWp / (η × 1 kW/m² at STC)

  // ---- Battery ----
  let batt = (avg * c.battery.hours) / bT.dod;
  if (c.targets.renewDays > 0) batt = Math.max(batt, (dfLoad / ((c.targets.dfEnd - c.targets.dfStart) || 1)) * 6 / bT.dod);
  batt = Math.max(c.battery.minKWh, Math.min(c.battery.maxKWh, batt));

  // ---- Generators ----
  const fleet = sizeFleet(c.thermal, peak);
  if (!c.thermal.autoSize && fleet.capacityKW < peak) {
    warn('THERMAL_UNDERSIZED', `Thermal capacity (${Math.round(fleet.capacityKW)} kW) < peak (${Math.round(peak)} kW)`);
  }
  let pow = Math.min(batt * c.battery.cRate, peak * (1 + c.thermal.spinningReservePct / 100));
  pow = Math.max(0, Math.min(c.battery.maxKW, pow));

  // ---- Energy balance ----
  const pvEnergy = pv * yld;
  let renew = Math.min(annual, pvClamped ? pvEnergy : renewTarget);
  if (pvClamped && pv < pvUnclamped) {
    warn('TARGET_UNACHIEVABLE', `PV capped at ${Math.round(pv)} kWp: renewable fraction ≈ ${((renew / annual) * 100).toFixed(0)} % (target ${c.targets.renewablePct} %)`);
  }
  let dEn = annual - renew;
  if (c.targets.renewDays > 0) dEn = Math.max(0, dEn - dfLoad * c.targets.renewDays * 0.8);
  renew = annual - dEn;

  // ---- Representative-day dispatch ----
  const seasons = seasonalDispatch({
    loadKW: sL, pvKWp: pv, pvInverterKW: pvInverter, pvMonths: solar.months,
    battKWh: batt, battKW: pow, battType: bT, chargeSource: c.battery.chargeSource,
    fleet, minLoadPct: c.thermal.minLoadPct,
  });
  const stats = seasonalStats(seasons);

  // ---- Hybrid generator operating point ----
  let setHours = stats.setHoursPerYear;
  if (dEn > 0 && fleet.setKW > 0) {
    // The preview and the annual balance can disagree; make sure the hours can
    // deliver the annual generator energy (LF ≤ 100 %), else assume 75 % loading.
    if (setHours <= 0) setHours = dEn / (fleet.setKW * 0.75);
    setHours = Math.max(setHours, dEn / fleet.setKW);
  }
  setHours = Math.min(setHours, 8760 * fleet.qty);
  const genCharges = c.battery.chargeSource !== 'pv' && batt > 0;
  const opH = operatingPoint({ energyKWh: dEn, runHours: setHours, capacityKW: fleet.setKW, minLoadPct: c.thermal.minLoadPct, curve });
  // Min-load excess: stored in the battery if the generators may charge it,
  // otherwise dumped (curtailed / load bank) and the fuel is burnt anyway.
  const genEnergy = genCharges ? dEn : opH.genEnergyKWh;
  const fuel = genEnergy * opH.sfc;
  if (opH.minLoadShortfallKWh > 1) {
    warn('MIN_LOAD', `Generators would run below ${c.thermal.minLoadPct} % min load: ${Math.round(opH.minLoadShortfallKWh).toLocaleString('en-AU')} kWh/yr forced generation (${genCharges ? 'absorbed by battery' : 'dumped – battery not charged from thermal'})`);
  }

  // ---- Baseline (thermal only), same fleet, same rules ----
  let setHoursBase = 0;
  for (let h = 0; h < 24; h++) setHoursBase += Math.min(fleet.qty, Math.ceil(sL[h] / (fleet.setKW || Infinity)));
  setHoursBase = Math.max(setHoursBase * 365, fleet.setKW > 0 ? annual / fleet.setKW : 0);
  const opB = operatingPoint({ energyKWh: annual, runHours: setHoursBase, capacityKW: fleet.setKW, minLoadPct: c.thermal.minLoadPct, curve });
  const fuelBase = opB.genEnergyKWh * opB.sfc;

  if (th.fuelType === 'Natural Gas') warn('GAS_UNITS', 'Natural gas SFC in m³/kWh — update fuel price to $/m³');
  if (th.fuelType === 'LPG') warn('LPG_PRICE', 'LPG pricing typically $0.80–$1.20/L delivered remote AU');

  // ---- CAPEX ----
  const pvCost = pv * c.costs.pv, battCost = batt * c.costs.batt, dCostC = fleet.capacityKW * c.costs.diesel;
  const bosCost = ((pvCost + battCost) * c.costs.bosPct) / 100;
  const epcCost = ((pvCost + battCost + dCostC + bosCost) * c.costs.epcPct) / 100;
  const hCap = pvCost + battCost + dCostC + bosCost + epcCost + c.costs.land;
  // Baseline: the same generator fleet with the same EPC margin (no PV/BESS, so no BOS).
  const bCap = dCostC * (1 + c.costs.epcPct / 100) * c.baseline.capexFactor;

  // ---- O&M (year-1 $) ----
  const maintParams = {
    ratePerKW: c.opex.dieselOMauto ? th.maintCost : c.opex.dieselOM,
    serviceInterval: th.serviceInterval, minorServiceCost: th.minorServiceCost,
    overhaulInterval: th.overhaulInterval, majorServiceCost: th.majorServiceCost,
  };
  const basis = c.thermal.maintBasis;
  const y1dOM = annualMaintenance(basis, maintParams, fleet.capacityKW, setHours / fleet.qty, fleet.qty);
  const y1DM = annualMaintenance(basis, maintParams, fleet.capacityKW, setHoursBase / fleet.qty, fleet.qty) * c.baseline.maintFactor;
  const o = c.opex;
  const y1Site = 12 * (o.siteManagement + o.networkFees + o.spares + o.envCompliance + o.waterChem + o.remoteMonitoring);
  const y1pvOM = pv * o.pvOM, y1bOM = batt * o.battOM;
  const y1Ins = (hCap * o.insurancePct) / 100, y1DI = (bCap * o.insurancePct) / 100;

  // ---- Battery life ----
  const usable = batt * bT.dod;
  const cycles = cyclesPerYear(stats.battDischargePerYearKWh, usable);
  const life = batteryLife({ cyclesPerYr: cycles, ratedCycles: bT.cycles, calendarLifeYr: c.battery.calendarLifeYr, fadePctPerYr: bT.degradation });
  const replacementYears = batt > 0 ? replacementSchedule(life.lifeYr, c.finance.projectLifeYr) : [];
  const replacementCost = (battCost * c.battery.replacementCostPct) / 100;

  // ---- Cash flows ----
  const cfInputs = (fuelPrice) => ({
    annualLoadKWh: annual, projectLifeYr: c.finance.projectLifeYr, discountPct: c.finance.discountPct,
    fuelEscPct: c.finance.fuelEscPct, inflationPct: c.finance.inflationPct, fuelPrice,
    hybrid: { capex: hCap, fuel, fixedOpex: y1pvOM + y1bOM + y1dOM + y1Ins + y1Site },
    baseline: { capex: bCap, fuel: fuelBase, fixedOpex: y1DM + y1DI },
    pvDegPctPerYr: pvType.degradation, renewKWh: renew, sfcHybrid: opH.sfc,
    replacementYears, replacementCost,
  });
  const fin = cashFlows(cfInputs(c.costs.fuel));

  // ---- Monthly ----
  const pvMonthKWh = solar.months.map((m) => m.yieldPerKWp * pv);
  const pvTotal = pvMonthKWh.reduce((a, b) => a + b, 0);
  const fuelPerGenKWh = dEn > 0 ? fuel / dEn : opH.sfc;
  const co2 = th.co2Factor;
  const mon = MONTHS.map((month, i) => {
    const l = avg * 24 * DAYS_IN_MONTH[i];
    const s = pvTotal > 0 ? Math.min(l, pvMonthKWh[i] * (renew / pvTotal)) : 0;
    const dg = Math.max(0, l - s);
    const fm = dg * fuelPerGenKWh;
    const fb = l * opB.sfc * (opB.genEnergyKWh / (annual || 1));
    return {
      month, solar: Math.round(s), diesel: Math.round(dg), load: Math.round(l),
      solarHours: solar.months[i].psh.toFixed(1), fuelLitres: Math.round(fm), fuelCost: Math.round(fm * c.costs.fuel),
      renewFraction: Math.round((s / l) * 100),
      co2Hybrid: Math.round((fm * co2) / 1000), co2Baseline: Math.round((fb * co2) / 1000),
    };
  });

  // ---- Emissions ----
  const co2D = (fuelBase * co2) / 1000, co2H = (fuel * co2) / 1000, co2S = co2D - co2H;

  // ---- Sensitivities ----
  let sensFuel = [], sensRenew = [];
  if (sensitivities) {
    sensFuel = SENS_FUEL_PRICES.map((fp) => {
      const f = cashFlows(cfInputs(fp));
      return { fuelPrice: '$' + fp.toFixed(2), hybridLCOE: f.lcoeHybrid.toFixed(3), dieselLCOE: f.lcoeBaseline.toFixed(3), savings: Math.round((f.cumBaseline - f.cumHybrid) / 1000) };
    });
    sensRenew = SENS_RENEW.map((rp) => {
      const r = runQuick({ ...c, targets: { ...c.targets, renewablePct: rp } }, { sensitivities: false });
      return { renewPct: rp + '%', capex: Math.round(r.hCap / 1000), pvSize: r.pv, battSize: r.batt, lcoe: r.lcoeH };
    });
  }

  const capexBreakdown = [
    { name: 'Solar PV', value: Math.round(pvCost) }, { name: 'Battery', value: Math.round(battCost) },
    { name: 'Thermal', value: Math.round(dCostC) }, { name: 'BOS', value: Math.round(bosCost) },
    { name: 'EPC', value: Math.round(epcCost) }, { name: 'Land', value: Math.round(c.costs.land) },
  ].filter((d) => d.value > 0);

  const prNoTracking = solar.pr / tracking.factor;
  const runHoursAny = Math.round(Math.min(8760, Math.max(stats.genRunFraction * 8760, dEn > 0 ? setHours / fleet.qty : 0)));

  return {
    mode: 'quick',
    pv: Math.round(pv), pvInverter, dcacRatio: c.pv.dcacRatio, pvAreaM2: Math.round(pvAreaM2),
    batt: Math.round(batt), pow: Math.round(pow),
    diesel: Math.round(fleet.capacityKW), dSize: Math.round(fleet.setKW), dQty: fleet.qty,
    thermalModelName: th.name, thermalFuelType: th.fuelType, thermalFuelUnit: th.fuelUnit,
    annual: Math.round(annual), renew: Math.round(renew), dEn: Math.round(dEn),
    renewAchievedPct: Math.round((renew / annual) * 100),
    hCap: Math.round(hCap), dCap2: Math.round(bCap),
    pvCost: Math.round(pvCost), battCost: Math.round(battCost), dCostC: Math.round(dCostC), bosCost: Math.round(bosCost), epcCost: Math.round(epcCost),
    hOpex: Math.round(fin.avgOpexHybrid), dOpex: Math.round(fin.avgOpexBaseline), savings: Math.round(fin.avgSavings),
    npv: Math.round(fin.npvSavings),
    payback: fin.simplePaybackYr === null ? 'n/a' : fin.simplePaybackYr.toFixed(1),
    lcoeH: fin.lcoeHybrid.toFixed(3), lcoeD: fin.lcoeBaseline.toFixed(3),
    mon, cf: fin.rows, seasons, capexBreakdown,
    avg: Math.round(avg), peak: Math.round(peak), minLoad: Math.round(minLoad), loadFactor: ((avg / peak) * 100).toFixed(1),
    fuel: Math.round(fuel), co2S: Math.round(co2S), co2D: Math.round(co2D), co2H: Math.round(co2H), treesEquiv: Math.round((co2S * 1000) / 22),
    lf: (opH.loadFraction * 100).toFixed(1), lfBaseline: (opB.loadFraction * 100).toFixed(1),
    dieselRunHrs: runHoursAny, setHoursPerYear: Math.round(setHours), setHoursBaseline: Math.round(setHoursBase),
    dieselFuelAnn: Math.round(fuel), dieselOnlyFuelAnn: Math.round(fuelBase),
    sensFuel, sensRenew,
    effectivePR: (prNoTracking * 100).toFixed(1),
    prBreakdown: solar.breakdown, yieldPerKWp: Math.round(yld),
    sfcEff: opH.sfc.toFixed(3), sfcBaseline: opB.sfc.toFixed(3),
    minLoadShortfallKWh: Math.round(opH.minLoadShortfallKWh),
    pvToLoad: (pv / peak).toFixed(1), battHoursActual: (batt / avg).toFixed(1),
    pvCF: ((pv > 0 ? renew / pv / 8760 : 0) * 100).toFixed(1),
    battery: {
      cyclesPerYear: Math.round(cycles), lifeYr: isFinite(life.lifeYr) ? +life.lifeYr.toFixed(1) : null,
      limitedBy: life.limitedBy, replacementYears, replacementCost: Math.round(replacementCost), fadePctPerYr: bT.degradation,
    },
    y1pvOM: Math.round(y1pvOM), y1bOM: Math.round(y1bOM), y1dOM: Math.round(y1dOM), y1Fuel: Math.round(fuel * c.costs.fuel),
    y1Ins: Math.round(y1Ins), y1Site: Math.round(y1Site),
    y1HO: Math.round(y1pvOM + y1bOM + y1dOM + fuel * c.costs.fuel + y1Ins + y1Site),
    y1DF: Math.round(fuelBase * c.costs.fuel), y1DM: Math.round(y1DM), y1DI: Math.round(y1DI),
    y1DO: Math.round(fuelBase * c.costs.fuel + y1DM + y1DI),
    basis: {
      discountPct: c.finance.discountPct, fuelEscPct: c.finance.fuelEscPct, inflationPct: c.finance.inflationPct,
      projectLifeYr: c.finance.projectLifeYr, paybackType: 'simple', lcoeType: 'levelised (discounted)',
      replacements: replacementYears.length ? `Battery replaced in year ${replacementYears.join(', ')} at ${c.battery.replacementCostPct} % of initial cost (${life.limitedBy}-limited)` : 'No battery replacement within project life',
      maintBasis: basis === 'hours' ? 'Service-interval (hours) basis' : 'Annual $/kW/yr rate pro-rated by running hours',
      baselineFactors: `Thermal-only CAPEX ×${c.baseline.capexFactor}, maintenance ×${c.baseline.maintFactor}`,
    },
    warnings,
  };
}
