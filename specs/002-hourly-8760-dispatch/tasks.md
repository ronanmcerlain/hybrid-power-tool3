---
description: "Tasks for 002 full-year 8760 dispatch"
---

# Tasks: Full-Year Hourly (8760) Dispatch Simulation

**Input**: `/specs/002-hourly-8760-dispatch/` · **Prerequisite**: 001 complete and merged

**Tests**: Required (test-first).

## Phase 1: Setup

- [ ] T001 Write scripts/build-weather.mjs to fetch the PVGIS-ERA5 TMY for each preset in src/engine/data/locations.js and write public/weather/<site>.json with source metadata
- [ ] T002 Run the script and commit public/weather/*.json; record the fetch date in specs/002-hourly-8760-dispatch/research.md
- [ ] T003 [P] Bump the schema to v4 in src/engine/config.js with migration defaults (data-model.md) and tests in tests/engine/config.test.js

---

## Phase 2: Foundational

- [ ] T004 [P] Write failing tests for buildLoad8760 / parseLoad8760Csv in tests/engine/loadYear.test.js
- [ ] T005 [P] Write failing tests for parseTmyCsv / nearestPreset in tests/engine/weather.test.js (PVGIS sample CSV fixture)
- [ ] T006 [P] Write failing tests for pvHourly (clear-sky noon hand value, clipping, temperature derate) in tests/engine/pvHourly.test.js
- [ ] T007 Implement src/engine/loadYear.js
- [ ] T008 Implement src/engine/weather.js (preset fetch, CSV parse, UTC → local shift, nearest preset)
- [ ] T009 Implement src/engine/pvHourly.js (Hay-Davies POA, NOCT, loss chain, clipping)

**Checkpoint**: Hourly load and PV series are available and tested.

---

## Phase 3: User Story 2 - Realistic generator behaviour (P1) 🎯 core

*(Done before US1 because US1 aggregates its outputs.)*

**Independent Test**: The two-set, no-PV case gives fuel = 600 × 8760 × SFC(60 %) ± 0.5 %.

- [ ] T010 [P] [US2] Write failing dispatch unit tests in tests/engine/dispatch.test.js: commitment for load + reserve, min load hold, min run/stop, diesel-off, cycle charging, unserved flagging
- [ ] T011 [P] [US2] Write failing invariant/property tests (energy closure, SOC bounds, determinism) in tests/engine/dispatch.test.js
- [ ] T012 [US2] Implement simulate() in src/engine/dispatch.js per research R3 using typed arrays
- [ ] T013 [US2] Add the two-set-noPV reference fixture in tests/reference/fixtures/two-set-nopv.json

---

## Phase 4: User Story 1 - Detailed mode annual results (P1)

**Independent Test**: Reference cases in Detailed mode close their energy balance within 0.1 % and fall within tolerance.

- [ ] T014 [P] [US1] Write failing tests for runDetailed aggregation, the baseline run and multi-year interpolation in tests/engine/detailed.test.js
- [ ] T015 [US1] Implement src/engine/detailed.js (hybrid + baseline simulate, years 1/5/10/15/20/25, finance via finance.js, cycle-based replacement)
- [ ] T016 [US1] Implement the src/engine/worker.js protocol (run, progress, result, error) and a useEngineWorker hook in src/state/useEngineWorker.js
- [ ] T017 [US1] Add src/components/ModeToggle.jsx and the mode label on all results; route Detailed runs through the worker in src/App.jsx
- [ ] T018 [US1] Add src/components/EnergyBalance.jsx (balance table, fleet hours/starts/fuel, diesel-off hours, battery cycles, curtailment, unserved, reserve shortfall)
- [ ] T019 [US1] Add expectedDetailed to all reference fixtures and extend tests/reference/reference.test.js
- [ ] T020 [US1] Add a performance test: a single run takes < 2 s in tests/engine/detailed.test.js (CI-safe threshold)

---

## Phase 5: User Story 3 - Real solar resource and full-year load (P2)

**Independent Test**: The Perth kWh/kWp/yr is within 5 % of PVGIS PVcalc for the same losses.

- [ ] T021 [P] [US3] Add a PVGIS yield comparison test for Perth, Karratha and Alice Springs in tests/engine/pvHourly.test.js (expected values noted from PVGIS PVcalc)
- [ ] T022 [US3] UI: TMY CSV upload for Custom sites with the nearest-preset fallback banner in src/App.jsx
- [ ] T023 [US3] UI: 8760 load CSV upload (rejects ≠ 8760 rows) and a monthly scale table in src/App.jsx
- [ ] T024 [US3] Store uploads in config.attachments; Export/Import carries them, and the share link shows a "too large" notice (src/state/projectFile.js)

---

## Phase 6: User Story 4 - Inspect any day (P3)

- [ ] T025 [US4] Add src/components/DayViewer.jsx (date picker, worst/best buttons, stacked chart with per-set gen, SOC line) replacing the 4-season tab
- [ ] T026 [P] [US4] Add an 8760 CSV export in src/state/exportCsv.js with tests in tests/state/exportCsv.test.js

---

## Phase 7: Sizing sweep (FR-013)

- [ ] T027 [P] Write failing tests for sweep (grid, constraint filter, objective, top-5 re-run) in tests/engine/sweep.test.js
- [ ] T028 Implement src/engine/sweep.js, with progress and cancel via the worker
- [ ] T029 Add src/components/SweepTable.jsx (heat map table; click a cell to apply the design)

---

## Phase 8: Polish

- [ ] T030 [P] Write method notes for the dispatch rules (for the 003 report appendix) in docs/method-dispatch.md
- [ ] T031 Validate against one of Ronan's past studies or a HOMER run (SC-005) and record the result in specs/002-hourly-8760-dispatch/validation.md
- [ ] T032 Run quickstart.md; confirm `npm run build`, all tests and SC-001…SC-004 pass

## Dependencies

Phase 2 → US2 → US1 → (US3 ∥ US4 ∥ Sweep) → Polish. MVP = Phases 1–4.
