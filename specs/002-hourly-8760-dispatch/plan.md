# Implementation Plan: Full-Year Hourly (8760) Dispatch Simulation

**Branch**: `002-hourly-8760-dispatch` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-hourly-8760-dispatch/spec.md`

## Summary

Add `runDetailed(config, weather, load8760)` to the engine. It runs an 8,760-step
time-series dispatch (PV → battery → N identical generator sets) with min load,
spinning reserve, minimum run/stop times, diesel-off operation and optional cycle
charging. Fuel is calculated per set from the SFC curve at each set's actual loading,
and the thermal-only baseline is simulated with the same rules. Typical-year hourly
weather for the 9 preset sites is bundled as compact JSON generated offline from PVGIS.
Custom sites accept an uploaded PVGIS/TMY CSV, or fall back to the nearest preset with a
warning. Runs and PV × battery sizing sweeps happen in a Web Worker. The UI gains a
Quick/Detailed toggle, a day viewer (any date, worst, best) and an 8760 CSV export.

## Technical Context

**Language/Version**: JavaScript ES2022; typed arrays (Float32Array) for hourly series

**Primary Dependencies**: Existing stack only. Web Worker via Vite's native `new Worker(new URL(...), {type:'module'})`

**Storage**: Bundled static JSON weather files (~9 × 8760 × 3 values, gzip ≈ 400 kB total, lazy-loaded per site)

**Testing**: Vitest (engine tests run on Node; the worker wrapper is tested via its pure core)

**Target Platform**: Modern desktop browsers

**Project Type**: Static SPA

**Performance Goals**: A single 8760 run takes < 2 s (target < 300 ms). A 10 × 10 sweep takes < 60 s, with progress shown and cancel available

**Constraints**: Offline-capable (no runtime weather API, because PVGIS does not permit browser CORS calls); deterministic results

**Scale/Scope**: Up to 20 sets, 25-year finance using a year-1 dispatch with degradation scaling

## Constitution Check

| Principle | Status | Notes |
|---|---|---|
| I. Traceability | ✅ | The dispatch rules are documented in research.md R3 and in code comments. Weather source metadata is shown in the UI and the report. |
| II. Like-for-like | ✅ | The baseline goes through the same `simulate()` with PV = 0 and battery = 0 (FR-012). |
| III. Tested engine | ✅ | `dispatch.js` is pure, with hand-calculable unit cases and energy-balance property tests. Reference cases gain `expectedDetailed`. |
| IV. Two modes | ✅ | Both modes share one config and one results shape. `mode` is always set. |
| Performance constraint | ✅ | The Web Worker plus typed arrays satisfy the < 2 s, non-blocking requirement. |
| No new runtime deps | ✅ | None added. |

Post-design re-check: ✅.

## Project Structure

```text
src/engine/
├── detailed.js          # runDetailed(): builds series, calls simulate() for hybrid + baseline, aggregates
├── dispatch.js          # simulate(series, fleet, battery, settings) → hourly arrays + counters
├── weather.js           # loadPresetWeather(site), parseTmyCsv(text), nearestPreset(lat, lon)
├── loadYear.js          # buildLoad8760(profile24, monthlyScale), parseLoad8760Csv(text)
├── pvHourly.js          # hourly PV from GHI/temp (POA transposition for fixed tilt/tracking)
├── sweep.js             # sizing sweep over PV × battery grid
└── worker.js            # Web Worker entry: runDetailed / sweep with progress + cancel
public/weather/<site>.json   # generated, committed
scripts/build-weather.mjs    # offline: fetch PVGIS TMY per preset → public/weather/*.json
src/components/
├── ModeToggle.jsx
├── DayViewer.jsx
├── SweepTable.jsx
└── EnergyBalance.jsx
tests/engine/{dispatch,detailed,weather,loadYear,pvHourly,sweep}.test.js
tests/reference/fixtures/*.json   # + expectedDetailed, + two-set-noPV case
```

**Structure Decision**: Extend the 001 engine. UI components are split out of App.jsx
only where they are new (DayViewer, SweepTable, EnergyBalance, ModeToggle).

## Outputs

- [research.md](./research.md): weather source, transposition model, dispatch algorithm, multi-year approach, worker design
- [data-model.md](./data-model.md)
- [contracts/engine-api.md](./contracts/engine-api.md)
- [quickstart.md](./quickstart.md)

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| Web Worker | A sweep is 100 × 8760 steps × 2 (hybrid + baseline) and would freeze the UI | `setTimeout` chunking is more complex to get right and still janky |
| Bundled weather JSON (~400 kB gz) | Offline, deterministic, no CORS | A runtime PVGIS API call is blocked by CORS, and needs a proxy/backend the constitution excludes |
