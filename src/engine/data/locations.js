// Preset sites.
//
// tMax: monthly mean daily maximum temperature (°C), Jan–Dec. Used as the
//   daytime ambient for the PV temperature derate in Quick mode.
//   Source: Bureau of Meteorology climate statistics for the nearest long-record
//   station, rounded to 0.1 °C. APPROXIMATE: verify against BoM before relying on
//   them for a client study. Spec 002 replaces these with hourly TMY data.
export const LOCATIONS_SOURCE = {
  tMax: 'BoM climate statistics (mean daily max), approximate, compiled 2026-11-27',
  irradiance: 'v2.1 monthly peak-sun-hour tables (Perth, Darwin, Alice Springs); latitude estimate elsewhere',
};

export const LOCATIONS = [
  { name: 'Perth, WA',         lat: -31.95, lon: 115.86, tMax: [31.2,31.6,29.6,26.0,22.4,19.6,18.6,19.3,20.8,23.4,26.6,29.1] },
  { name: 'Darwin, NT',        lat: -12.46, lon: 130.84, tMax: [31.8,31.4,31.9,32.7,32.0,30.6,30.6,31.4,32.6,33.3,33.3,32.6] },
  { name: 'Karratha, WA',      lat: -20.74, lon: 116.85, tMax: [36.0,35.6,35.4,33.3,29.0,26.0,25.7,27.5,30.4,32.6,34.3,35.7] },
  { name: 'Alice Springs, NT', lat: -23.70, lon: 133.88, tMax: [36.3,35.1,32.7,28.2,23.0,19.8,19.7,22.6,27.2,30.6,33.4,35.3] },
  { name: 'Kalgoorlie, WA',    lat: -30.75, lon: 121.47, tMax: [33.6,31.8,29.3,25.0,20.5,17.5,16.7,18.5,22.0,25.6,29.1,32.0] },
  { name: 'Broome, WA',        lat: -17.96, lon: 122.24, tMax: [33.3,33.0,33.7,34.0,31.4,28.9,28.6,30.0,31.4,32.1,33.0,33.6] },
  { name: 'Mt Isa, QLD',       lat: -20.73, lon: 139.49, tMax: [36.6,35.4,34.5,31.9,27.8,24.6,24.7,27.3,31.2,34.4,36.3,37.0] },
  { name: 'Coober Pedy, SA',   lat: -29.01, lon: 134.76, tMax: [35.8,35.3,31.9,26.9,21.6,18.2,17.7,20.1,24.6,28.4,31.9,34.3] },
  { name: 'Townsville, QLD',   lat: -19.25, lon: 146.77, tMax: [31.4,31.2,30.7,29.6,27.6,25.7,25.2,26.0,27.8,29.7,30.9,31.5] },
  { name: 'Custom',            lat: -25,    lon: 130,    tMax: null },
];

export const findLocation = (name) => LOCATIONS.find((l) => l.name === name);
