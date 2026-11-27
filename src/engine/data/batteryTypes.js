// Source: carried over from hybrid-power-tool v2.1 (App.jsx, commit 566e549).
// dod: usable fraction; cycles: rated equivalent full cycles to end of life;
// efficiency: round-trip; degradation: capacity fade %/yr.
export const BATTERY_TYPES = [
  { name: 'LFP (Lithium Iron Phosphate)',  dod: 0.9,  cycles: 6000,  efficiency: 0.92, degradation: 2   },
  { name: 'NMC (Nickel Manganese Cobalt)', dod: 0.85, cycles: 4000,  efficiency: 0.94, degradation: 3   },
  { name: 'Lead Acid (AGM)',               dod: 0.5,  cycles: 1500,  efficiency: 0.82, degradation: 5   },
  { name: 'Vanadium Redox Flow',           dod: 0.95, cycles: 15000, efficiency: 0.75, degradation: 0.5 },
];
