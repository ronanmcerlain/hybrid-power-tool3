// Solar resource and PV performance (Quick mode, monthly averages).
import { findLocation } from './data/locations.js';

export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const DAYS_IN_MONTH = [31,28,31,30,31,30,31,31,30,31,30,31];

const PSH_PERTH = [7.4,6.6,5.9,4.8,3.9,3.6,3.8,4.6,5.7,6.8,7.5,7.7];
const PSH_DARWIN = [5.8,5.5,5.9,6.3,6.0,5.8,6.2,6.8,7.2,7.2,6.8,6.1];
const PSH_ALICE = [7.2,6.8,6.5,5.8,5.0,4.5,5.0,5.8,6.8,7.5,7.6,7.5];
const PSH_GENERIC = [5.5,6,5.5,4.5,3.5,3,3.2,4,5,6,6.5,6];

/**
 * Monthly mean daily irradiation on the array plane (peak sun hours, kWh/m²/day).
 * Method: v2.1 lookup tables for Perth, Darwin and Alice Springs (matched by
 * latitude); elsewhere a generic southern-hemisphere shape derated by latitude:
 * PSH = generic[m] × (1 − |lat|/90 × 0.4). Spec 002 replaces this with TMY data.
 * @param {number} monthIndex 0–11
 * @param {number} lat degrees (negative = south)
 */
export function monthlyIrradiance(monthIndex, lat) {
  const m = monthIndex;
  if (Math.abs(lat + 31.95) < 1) return PSH_PERTH[m];
  if (Math.abs(lat + 12.46) < 2) return PSH_DARWIN[m];
  if (Math.abs(lat + 23.70) < 2) return PSH_ALICE[m];
  return PSH_GENERIC[lat < 0 ? m : (m + 6) % 12] * (1 - Math.abs(lat) / 90 * 0.4);
}

/**
 * Monthly daytime ambient temperature (°C). Uses the preset site's BoM mean daily
 * maximum; for Custom sites, a latitude estimate: annual mean max
 * T = 38 − 0.45·|lat| with ±6 °C seasonal swing (southern summer = Jan).
 */
export function monthlyDaytimeTemp(monthIndex, site) {
  const preset = site?.name ? findLocation(site.name) : null;
  if (preset?.tMax) return preset.tMax[monthIndex];
  const lat = site?.lat ?? -25;
  const mean = 38 - 0.45 * Math.abs(lat);
  const phase = lat < 0 ? monthIndex : (monthIndex + 6) % 12;
  return mean + 6 * Math.cos((phase / 12) * 2 * Math.PI);
}

/**
 * Cell temperature by the NOCT method: Tc = Ta + (NOCT − 20)/800 × G.
 * @param {number} tAmbC ambient °C
 * @param {number} gWm2 plane-of-array irradiance W/m² (Quick mode uses 700 W/m²,
 *   a typical energy-weighted daytime value)
 * @param {number} noctC nominal operating cell temperature, default 45 °C
 */
export function cellTemperature(tAmbC, gWm2 = 700, noctC = 45) {
  return tAmbC + ((noctC - 20) / 800) * gWm2;
}

/** Temperature derate factor: 1 + γ·(Tc − 25), γ in %/°C (negative). */
export function tempFactor(tCellC, tempCoeffPctPerC) {
  return 1 + (tempCoeffPctPerC / 100) * (tCellC - 25);
}

/**
 * Effective performance ratio for a month (dimensionless, AC energy out per kWh/m²
 * per kWp, including the tracking yield gain).
 * PR = prBase × (1 − soiling) × (1 − mismatch) × η_inverter × f_temp × tracking
 * prBase covers the remaining system losses (DC/AC cabling, availability, LID,
 * near shading); default 0.93.
 * @returns {{pr:number, breakdown:object}}
 */
export function effectivePR(pv, pvType, tracking, tCellC) {
  const breakdown = {
    base: pv.prBase,
    soiling: 1 - pv.soilingPct / 100,
    mismatch: 1 - pv.mismatchPct / 100,
    inverter: pv.inverterEffPct / 100,
    temp: tempFactor(tCellC, pvType.tempCoeff),
    tracking: tracking.factor,
  };
  const pr = Object.values(breakdown).reduce((a, b) => a * b, 1);
  return { pr, breakdown };
}

/**
 * Monthly PV performance for a site: irradiation, PR and specific yield.
 * @returns {Array<{month, psh, tCell, pr, yieldPerKWp}>} yieldPerKWp in kWh/kWp/month
 */
export function monthlyPV(pv, pvType, tracking, site) {
  return MONTHS.map((month, m) => {
    const psh = monthlyIrradiance(m, site.lat);
    const tCell = cellTemperature(monthlyDaytimeTemp(m, site));
    const { pr, breakdown } = effectivePR(pv, pvType, tracking, tCell);
    return { month, psh, tCell, pr, breakdown, yieldPerKWp: psh * DAYS_IN_MONTH[m] * pr };
  });
}

/** Annual specific yield (kWh/kWp/yr) and the energy-weighted annual PR. */
export function annualPV(pv, pvType, tracking, site) {
  const months = monthlyPV(pv, pvType, tracking, site);
  const yieldPerKWp = months.reduce((a, x) => a + x.yieldPerKWp, 0);
  const irr = months.reduce((a, x, m) => a + x.psh * DAYS_IN_MONTH[m], 0);
  const pr = yieldPerKWp / irr;
  // energy-weighted breakdown (temp is the only factor that varies by month)
  const temp = months.reduce((a, x, m) => a + x.breakdown.temp * x.psh * DAYS_IN_MONTH[m], 0) / irr;
  const breakdown = { ...months[0].breakdown, temp };
  return { months, yieldPerKWp, pr, breakdown };
}
