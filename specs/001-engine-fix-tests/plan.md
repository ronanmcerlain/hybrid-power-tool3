# Implementation Plan: Calculation Engine Fix-Up and Test Baseline

**Branch**: `001-engine-fix-tests` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-engine-fix-tests/spec.md`

## Summary

Move the `calc()` closure and the data tables out of `src/App.jsx` into a pure-JS
engine under `src/engine/`. Wire in the ten inputs the UI currently ignores, model the
thermal-only baseline at its own operating point, base battery replacement on cycle and
calendar life, and make save/share/export cover the full versioned configuration.
Lock the results down with a Vitest suite and three reference cases. The UI keeps its
current look. It changes only to call `runQuick(config)` and render the returned
results, plus a few new labels and inputs.

## Technical Context

**Language/Version**: JavaScript (ES2022 modules), JSX for UI

**Primary Dependencies**: React 18, Vite 6, Recharts (existing); add Vitest (dev only)

**Storage**: Browser localStorage (saved config), URL query (share link), downloadable JSON file

**Testing**: Vitest (Node environment for engine; no DOM needed)

**Target Platform**: Modern desktop browsers; static hosting on GitHub Pages

**Project Type**: Single-page web app (static, client-only)

**Performance Goals**: Quick calc < 200 ms; full test suite < 30 s

**Constraints**: No backend; engine must not import React/DOM; results identical between engine tests and UI

**Scale/Scope**: ~1,200-line App.jsx today → engine ~8 modules, ~40 tests, 3 reference fixtures

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How this plan complies |
|---|---|---|
| I. Traceability | ✅ | Each engine function documents its formula, units and source. Data tables move to `src/engine/data/` with source/date. Dead inputs are wired in or labelled. |
| II. Like-for-like | ✅ | Thermal-only uses its own LF and SFC and shared $/kW and maintenance rates. The ×1.1 and ×1.5 factors become named inputs that default to 1.0, with a migration note. |
| III. Tested engine | ✅ | `src/engine/` is pure. Vitest unit tests plus 3 reference fixtures, written test-first. |
| IV. Two modes | ✅ (partial) | This spec delivers Quick mode as `runQuick`. Detailed mode arrives in 002 behind the same config/results contract. |
| V. SS output | n/a | Report changes are in 003. |
| Tech constraints | ✅ | Only Vitest is added (dev). Save files carry `schemaVersion`. |

Post-design re-check: ✅ no violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-engine-fix-tests/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/engine-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── App.jsx                     # UI only: state → config, calls engine, renders results
├── main.jsx
├── engine/
│   ├── index.js                # runQuick(config) → results; re-exports
│   ├── config.js               # defaultConfig(), migrateConfig(), schemaVersion
│   ├── solar.js                # monthly irradiance lookup, effective PR, temp derate
│   ├── sizing.js               # PV / battery / inverter / thermal sizing
│   ├── thermal.js              # SFC curve build + interpolation, fuel, maintenance basis
│   ├── battery.js              # cycle estimate, replacement schedule
│   ├── finance.js              # cash flows, NPV, LCOE, simple payback, sensitivities
│   ├── seasonal.js             # 4-season preview dispatch (kept; replaced in 002)
│   └── data/
│       ├── locations.js
│       ├── loadPatterns.js
│       ├── thermalModels.js
│       ├── batteryTypes.js
│       ├── pvTypes.js
│       └── tracking.js
└── state/
    └── projectFile.js          # save/load localStorage, share link, export/import JSON

tests/
├── engine/
│   ├── solar.test.js
│   ├── sizing.test.js
│   ├── thermal.test.js
│   ├── battery.test.js
│   ├── finance.test.js
│   ├── config.test.js
│   └── inputs-wired.test.js    # every input moves an output (SC-001)
├── reference/
│   ├── fixtures/*.json         # perth-commercial, karratha-mining, telecoms-flat500
│   └── reference.test.js
└── state/projectFile.test.js
```

**Structure Decision**: Single-project layout. The engine lives in `src/engine/` so
Vite bundles it, and tests in `tests/` import it directly. No monorepo is needed.

## Phase 0 / Phase 1 outputs

- [research.md](./research.md): effective PR loss chain, cell temperature method, cycle estimate, thermal-only basis, share-link size.
- [data-model.md](./data-model.md): Configuration (schema v3), Results, ReferenceCase.
- [contracts/engine-api.md](./contracts/engine-api.md): `runQuick`, `defaultConfig`, `migrateConfig`, `serialize`/`deserialize`.
- [quickstart.md](./quickstart.md): how to run the tests and add a reference case.

## Migration / behaviour change notes

- Results for the same inputs **will change**: the PR now includes soiling, mismatch, inverter efficiency and temperature; the thermal-only fuel is lower (better SFC), so savings are revised; and battery replacement timing changes. v2.1 outputs for each reference case are recorded in the fixtures under `legacy` for comparison only.
- The ×1.1 thermal-only CAPEX and ×1.5 maintenance factors default to 1.0. The ×1.5 factor overstated thermal-only maintenance, which inflated hybrid savings. Ronan to confirm the defaults during review.

## Complexity Tracking

None.
