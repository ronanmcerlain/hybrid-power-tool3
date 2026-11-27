// Life-cycle cash flows, NPV, LCOE and simple payback.

/**
 * Year-by-year cash flows for the hybrid and the thermal-only baseline.
 *
 * Conventions (stated in results.basis):
 * - Costs are in year-1 dollars, escalated by inflation (O&M, insurance,
 *   replacements) or by fuel escalation (fuel). Year 0 = CAPEX.
 * - Discount factor (1 + r)^-y, end-of-year cash flows.
 * - PV degrades by pvDegPctPerYr; the lost renewable energy is made up by the
 *   generators at the hybrid SFC.
 * - LCOE = (CAPEX + Σ discounted costs) / Σ discounted energy served (real, levelised).
 * - Payback = simple (undiscounted) payback on the extra CAPEX:
 *   (hybrid CAPEX − baseline CAPEX) / average annual saving.
 *
 * @param {object} p
 * @returns {{rows, npvHybrid, npvBaseline, npvSavings, lcoeHybrid, lcoeBaseline,
 *   simplePaybackYr, avgOpexHybrid, avgOpexBaseline, avgSavings, cumHybrid, cumBaseline}}
 */
export function cashFlows(p) {
  const {
    annualLoadKWh, projectLifeYr, discountPct, fuelEscPct, inflationPct,
    fuelPrice, hybrid, baseline, pvDegPctPerYr, renewKWh, sfcHybrid,
    replacementYears = [], replacementCost = 0,
  } = p;
  const rows = [{ year: 0, hybridCumulative: -hybrid.capex, dieselCumulative: -baseline.capex, savings: 0 }];
  let npvH = -hybrid.capex, npvB = -baseline.capex;
  let cumH = hybrid.capex, cumB = baseline.capex;
  let dcH = hybrid.capex, dcB = baseline.capex, dE = 0;
  let sumH = 0, sumB = 0;
  const repl = new Set(replacementYears);

  for (let y = 1; y <= projectLifeYr; y++) {
    const d = Math.pow(1 + discountPct / 100, -y);
    const fe = Math.pow(1 + fuelEscPct / 100, y - 1);
    const inf = Math.pow(1 + inflationPct / 100, y - 1);
    const lostRenew = renewKWh * (1 - Math.pow(1 - pvDegPctPerYr / 100, y - 1));
    const fuelH = hybrid.fuel + lostRenew * sfcHybrid;
    const replY = repl.has(y) ? replacementCost * inf : 0;

    const hY = hybrid.fixedOpex * inf + fuelH * fuelPrice * fe + replY;
    const bY = baseline.fixedOpex * inf + baseline.fuel * fuelPrice * fe;

    npvH -= hY * d; npvB -= bY * d;
    dcH += hY * d; dcB += bY * d; dE += annualLoadKWh * d;
    cumH += hY; cumB += bY; sumH += hY; sumB += bY;
    rows.push({
      year: y, hybridCumulative: -cumH, dieselCumulative: -cumB, savings: cumB - cumH,
      hybridAnnual: hY, dieselAnnual: bY, hybridFuel: fuelH, replacement: replY,
    });
  }
  const avgSavings = (sumB - sumH) / projectLifeYr;
  const extraCapex = hybrid.capex - baseline.capex;
  return {
    rows,
    npvHybrid: npvH, npvBaseline: npvB, npvSavings: npvH - npvB,
    lcoeHybrid: dE > 0 ? dcH / dE : 0,
    lcoeBaseline: dE > 0 ? dcB / dE : 0,
    simplePaybackYr: avgSavings > 0 ? Math.max(0, extraCapex / avgSavings) : null,
    avgOpexHybrid: sumH / projectLifeYr,
    avgOpexBaseline: sumB / projectLifeYr,
    avgSavings,
    cumHybrid: cumH, cumBaseline: cumB,
  };
}
