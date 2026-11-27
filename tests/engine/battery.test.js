import { describe, it, expect } from 'vitest';
import { cyclesPerYear, batteryLife, replacementSchedule } from '../../src/engine/battery.js';

describe('battery', () => {
  it('equivalent full cycles = discharge / usable', () => {
    expect(cyclesPerYear(365000, 1000)).toBe(365);
    expect(cyclesPerYear(1000, 0)).toBe(0);
  });
  it('life is the first of cycle, calendar and fade limits', () => {
    expect(batteryLife({ cyclesPerYr: 365, ratedCycles: 6000, calendarLifeYr: 20, fadePctPerYr: 1 })).toEqual({ limitedBy: 'cycles', lifeYr: 6000 / 365 });
    expect(batteryLife({ cyclesPerYr: 100, ratedCycles: 6000, calendarLifeYr: 12, fadePctPerYr: 1 }).limitedBy).toBe('calendar');
    expect(batteryLife({ cyclesPerYr: 100, ratedCycles: 6000, calendarLifeYr: 30, fadePctPerYr: 2 })).toEqual({ limitedBy: 'fade', lifeYr: 10 });
  });
  it('fewer rated cycles brings replacement earlier', () => {
    const a = batteryLife({ cyclesPerYr: 365, ratedCycles: 6000, calendarLifeYr: 30, fadePctPerYr: 0 }).lifeYr;
    const b = batteryLife({ cyclesPerYr: 365, ratedCycles: 3000, calendarLifeYr: 30, fadePctPerYr: 0 }).lifeYr;
    expect(b).toBeLessThan(a);
  });
  it('replacement schedule repeats and skips the final year', () => {
    expect(replacementSchedule(12, 25)).toEqual([12, 24]);
    expect(replacementSchedule(12.9, 25)).toEqual([12, 24]);
    expect(replacementSchedule(25, 25)).toEqual([]);
    expect(replacementSchedule(Infinity, 25)).toEqual([]);
    expect(replacementSchedule(0.4, 3)).toEqual([1, 2]);
  });
});
