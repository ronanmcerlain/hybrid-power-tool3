// Battery cycling, fade and replacement.

/**
 * Equivalent full cycles per year = annual discharge energy / usable capacity.
 * @param {number} annualDischargeKWh
 * @param {number} usableKWh nameplate × DoD
 */
export function cyclesPerYear(annualDischargeKWh, usableKWh) {
  return usableKWh > 0 ? annualDischargeKWh / usableKWh : 0;
}

/**
 * Battery life (years) = the first of:
 *  - cycle life: ratedCycles / cyclesPerYear
 *  - calendar life: calendarLifeYr (user input)
 *  - fade to 80 % of nameplate (end of life): 20 % / fade %/yr
 * @returns {{lifeYr:number, limitedBy:'cycles'|'calendar'|'fade'}}
 */
export function batteryLife({ cyclesPerYr, ratedCycles, calendarLifeYr, fadePctPerYr }) {
  const cand = [
    { limitedBy: 'calendar', lifeYr: calendarLifeYr > 0 ? calendarLifeYr : Infinity },
    { limitedBy: 'cycles', lifeYr: cyclesPerYr > 0 ? ratedCycles / cyclesPerYr : Infinity },
    { limitedBy: 'fade', lifeYr: fadePctPerYr > 0 ? 20 / fadePctPerYr : Infinity },
  ];
  return cand.reduce((a, b) => (b.lifeYr < a.lifeYr ? b : a));
}

/**
 * Project years in which the battery is replaced (repeating every life, rounded
 * down to whole years, minimum 1). A replacement in the final project year is
 * omitted (no service would be gained).
 */
export function replacementSchedule(lifeYr, projectLifeYr) {
  if (!isFinite(lifeYr)) return [];
  const step = Math.max(1, Math.floor(lifeYr));
  const years = [];
  for (let y = step; y < projectLifeYr; y += step) years.push(y);
  return years;
}
