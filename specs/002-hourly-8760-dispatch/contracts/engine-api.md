# Contract: Detailed Engine API

```js
// detailed.js
runDetailed(config, weather: WeatherYear, load8760: Float32Array): DetailedResults
// dispatch.js — pure, single year
simulate({ load, pvAvail }, fleet, battery, settings): { hourly, counters }
// weather.js
loadPresetWeather(siteName): Promise<WeatherYear>   // browser: fetch /weather/<site>.json
parseTmyCsv(text): WeatherYear                      // throws WEATHER_FORMAT
nearestPreset(lat, lon): { site, distanceKm }
// loadYear.js
buildLoad8760(profile24, loadScale, monthlyScale): Float32Array
parseLoad8760Csv(text): Float32Array                // throws LOAD_ROWS if rows ≠ 8760
// pvHourly.js
pvHourly(pvCfg, weather, lat, kWp, inverterKW): Float32Array
// sweep.js
sweep(config, weather, load8760, onProgress?): SweepResult
```

Worker protocol (`worker.js`):

| Direction | Message |
|---|---|
| UI → W | `{type:'run', config, weather, load}` / `{type:'sweep', ...}` |
| W → UI | `{type:'progress', done, total}` |
| W → UI | `{type:'result', results}` (hourly arrays transferred) |
| W → UI | `{type:'error', code, message}` |

Invariants tested: energy balance closure ≤ 0.1 %; SOC stays within [min, max];
no set loaded below min load unless flagged; min run/stop times never violated;
the result is deterministic for the same inputs.
