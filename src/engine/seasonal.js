// Representative-day dispatch preview (Quick mode).
// Simulates 3 consecutive days for Jan/Apr/Jul/Oct and reports the third day
// (so the battery state is settled). Used for the seasonal charts and to estimate
// generator running hours, battery cycling and min-load effects. Spec 002 replaces
// this with a full 8760-hour dispatch.

const SEASONS = [['Summer', 0], ['Autumn', 3], ['Winter', 6], ['Spring', 9]];

/**
 * @param {object} p
 * @param {number[]} p.loadKW 24 hourly loads (kW)
 * @param {number} p.pvKWp, p.pvInverterKW
 * @param {object[]} p.pvMonths monthly PV data from solar.monthlyPV (psh, pr)
 * @param {number} p.battKWh, p.battKW nameplate energy and power
 * @param {object} p.battType {dod, efficiency}
 * @param {'both'|'pv'|'diesel'} p.chargeSource what may charge the battery
 * @param {{setKW, qty}} p.fleet
 * @param {number} p.minLoadPct generator min load %
 */
export function seasonalDispatch(p) {
  const { loadKW, pvKWp, pvInverterKW, pvMonths, battKWh, battKW, battType, chargeSource, fleet, minLoadPct } = p;
  const pvCharges = chargeSource === 'pv' || chargeSource === 'both';
  const genCharges = chargeSource === 'diesel' || chargeSource === 'both';
  const minSOC = battKWh * (1 - battType.dod), maxSOC = battKWh;
  const eff = battType.efficiency;
  const minLoadKW = (minLoadPct / 100) * fleet.setKW;

  return SEASONS.map(([name, m]) => {
    const { psh, pr } = pvMonths[m];
    let soc = minSOC;
    let day = [];
    for (let d = 0; d < 3; d++) {
      day = [];
      for (let h = 0; h < 24; h++) {
        const socBefore = soc;
        // Half-sine irradiance 06:00–18:00 scaled so the daily total = psh kWh/m²
        const pvDC = h >= 6 && h <= 18 ? pvKWp * (psh * Math.PI / 24) * Math.sin(((h - 6) / 12) * Math.PI) * pr : 0;
        const pvAC = Math.min(pvDC, pvInverterKW);
        const load = loadKW[h];
        let bc = 0, bd = 0, gen = 0, curt = 0, dump = 0, setsOn = 0;
        const avail = Math.max(0, soc - minSOC);
        const space = () => Math.max(0, maxSOC - soc);
        const net = pvAC - load;
        if (net > 0) {
          if (pvCharges && battKWh > 0) {
            const ci = Math.min(net, battKW, space() / eff);
            bc += ci * eff; soc += ci * eff; curt = net - ci;
          } else curt = net;
        } else if (net < 0) {
          const deficit = -net;
          if (avail > 1e-6 && battKWh > 0) { bd = Math.min(deficit, battKW, avail); soc -= bd; }
          const still = deficit - bd;
          if (still > 0.1 && fleet.setKW > 0) {
            setsOn = Math.min(fleet.qty, Math.ceil(still / fleet.setKW));
            gen = Math.max(still, setsOn * minLoadKW);
            const excess = gen - still;
            if (excess > 0) {
              // Min-load excess: charge the battery if allowed, else dump (load bank / curtail)
              const ci = genCharges && battKWh > 0 ? Math.min(excess, Math.max(0, battKW - bd), space() / eff) : 0;
              bc += ci * eff; soc += ci * eff; dump = excess - ci;
            }
          } else if (still > 0.1) {
            gen = 0; // no generation available: unserved
          }
        }
        day.push({
          hour: h, load: Math.round(load), solar: Math.round(Math.max(0, pvAC)),
          battDischarge: Math.round(bd), battCharge: Math.round(bc), diesel: Math.round(gen),
          curtailed: Math.round(curt + dump), setsOn,
          soc: battKWh > 0 ? Math.round((socBefore / battKWh) * 100) : 0,
          _raw: { pvAC, bd, gen, curt, dump, load, setsOn },
        });
      }
    }
    const sum = (k) => day.reduce((a, x) => a + x._raw[k], 0);
    const totalLoad = sum('load');
    const genToLoad = Math.max(0, sum('gen') - sum('dump'));
    return {
      name,
      data: day.map(({ _raw, ...rest }) => rest),
      totalSolar: Math.round(sum('pvAC')),
      totalDiesel: Math.round(sum('gen')),
      totalLoad: Math.round(totalLoad),
      totalCurtailed: Math.round(sum('curt') + sum('dump')),
      battDischargeKWh: sum('bd'),
      genHours: day.filter((x) => x._raw.gen > 0).length,
      setHours: sum('setsOn'),
      minLoadDumpKWh: sum('dump'),
      renewFraction: totalLoad > 0 ? Math.round(Math.max(0, 1 - genToLoad / totalLoad) * 100) : 0,
    };
  });
}

/** Annualised statistics from the four representative days. */
export function seasonalStats(seasons) {
  const n = seasons.length;
  const mean = (k) => seasons.reduce((a, s) => a + s[k], 0) / n;
  return {
    genRunFraction: mean('genHours') / 24,
    setHoursPerYear: mean('setHours') * 365,
    battDischargePerYearKWh: mean('battDischargeKWh') * 365,
    minLoadDumpPerYearKWh: mean('minLoadDumpKWh') * 365,
  };
}
