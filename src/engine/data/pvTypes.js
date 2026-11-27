// Source: carried over from hybrid-power-tool v2.1 (App.jsx, commit 566e549).
// efficiency: module STC efficiency; degradation: %/yr; tempCoeff: Pmax %/°C.
export const PV_TYPES = [
  { name: 'Mono PERC',            efficiency: 0.20,  degradation: 0.5,  tempCoeff: -0.35 },
  { name: 'Bifacial Mono PERC',   efficiency: 0.21,  degradation: 0.45, tempCoeff: -0.35 },
  { name: 'HJT (Heterojunction)', efficiency: 0.22,  degradation: 0.4,  tempCoeff: -0.26 },
  { name: 'TOPCon',               efficiency: 0.225, degradation: 0.4,  tempCoeff: -0.30 },
  { name: 'Thin Film (CdTe)',     efficiency: 0.17,  degradation: 0.7,  tempCoeff: -0.20 },
];
