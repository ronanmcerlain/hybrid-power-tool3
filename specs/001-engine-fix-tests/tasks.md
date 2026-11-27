---
description: "Tasks for 001 engine fix-up and test baseline"
---

# Tasks: Calculation Engine Fix-Up and Test Baseline

**Input**: Design documents from `/specs/001-engine-fix-tests/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/engine-api.md

**Tests**: Required (Constitution III, test-first). Test tasks come before their implementation and must fail first.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Add Vitest as a dev dependency and `test`, `test:watch`, `ref:capture` scripts in package.json
- [X] T002 [P] Add a `test` block to vite.config.js (environment node, include `tests/**/*.test.js`)
- [X] T003 [P] Create empty module files per the plan structure under src/engine/ and src/state/

---

## Phase 2: Foundational (blocks all stories)

- [X] T004 Move the LOCATIONS, LOAD_PATTERNS, THERMAL_MODELS, BATTERY_TYPES, PV_TYPES and TRACKING tables from src/App.jsx into src/engine/data/*.js, adding a `source`/`date` field to each
- [X] T005 [P] Add monthly daytime ambient temperature to each preset in src/engine/data/locations.js (BoM climate statistics, cite source)
- [X] T006 Write characterisation tests for the current v2.1 `calc()` behaviour in tests/reference/legacy.test.js (capture outputs for the 3 reference configs as `legacy`)
- [X] T007 Extract `calc()` unchanged into `runQuick(config)` in src/engine/index.js with helper modules (solar.js, sizing.js, thermal.js, finance.js, seasonal.js), so the T006 tests pass byte-for-byte
- [X] T008 Implement `defaultConfig()`, `migrateConfig()` and `validateConfig()` in src/engine/config.js with tests in tests/engine/config.test.js
- [X] T009 Refactor src/App.jsx to keep state as a single Configuration object, call `runQuick`, and render results; confirm the UI is unchanged (manual check against the deployed v2.1)

**Checkpoint**: Engine separated, behaviour identical to v2.1, tests running.

---

## Phase 3: User Story 1 - Every input does something (P1) 🎯 MVP

**Goal**: No inert inputs.

**Independent Test**: tests/engine/inputs-wired.test.js passes for every input.

- [X] T010 [P] [US1] Write the failing tests for effectivePR/cellTemperature (soiling, mismatch, inverter, temp coeff) in tests/engine/solar.test.js
- [X] T011 [P] [US1] Write the failing tests for PV degradation in the yearly energy series in tests/engine/finance.test.js
- [X] T012 [P] [US1] Write the failing tests for cyclesPerYear/replacementSchedule and capacity fade in tests/engine/battery.test.js
- [X] T013 [P] [US1] Write the failing tests for the hours-based maintenance and min-load shortfall in tests/engine/thermal.test.js
- [X] T014 [US1] Implement the loss chain and NOCT temperature derate in src/engine/solar.js (research R1, R2), changing the prBase default to 0.90
- [X] T015 [US1] Apply annual PV degradation in yearly cash flows in src/engine/finance.js
- [X] T016 [US1] Implement the battery cycles, cycle/calendar replacement and fade in src/engine/battery.js, and use them in finance.js
- [X] T017 [US1] Implement `annualMaintenance()` (perKW | hours) and the min-load shortfall warning in src/engine/thermal.js
- [X] T018 [US1] Write tests/engine/inputs-wired.test.js covering every configuration input (SC-001)
- [X] T019 [US1] Update src/App.jsx: add the maintenance-basis selector, calendar life and replacement-cost inputs; label anything still unmodelled "not yet modelled"

---

## Phase 4: User Story 2 - Fair hybrid vs thermal-only comparison (P1)

**Goal**: The baseline is modelled at its own operating point with a shared cost basis.

**Independent Test**: flat500-baseline thermal-only fuel = 500 × 8760 × SFC(500/600) within 0.5 %.

- [X] T020 [P] [US2] Write the failing baseline tests (own LF/SFC, shared $/kW, factors default to 1.0) in tests/engine/finance.test.js
- [X] T021 [US2] Implement the baseline fleet sizing, LF, SFC, CAPEX and maintenance in src/engine/thermal.js and finance.js (research R4)
- [X] T022 [US2] Add the `basis` object and `paybackType:'simple'` to results; show the assumptions beside the financial table in src/App.jsx
- [X] T023 [US2] Show the hybrid vs baseline SFC and LF side by side on the results Overview in src/App.jsx

---

## Phase 5: User Story 3 - Save, load and share everything (P2)

**Goal**: Full, versioned project state.

**Independent Test**: tests/state/projectFile.test.js round-trips every field.

- [X] T024 [P] [US3] Write the failing round-trip and migration tests (v1 save → v3) in tests/state/projectFile.test.js
- [X] T025 [US3] Implement saveLocal/loadLocal, toShareHash/fromLocation (deflate + base64url, legacy `?config=`) and exportFile/importFile in src/state/projectFile.js
- [X] T026 [US3] Wire the Save, Share, Export project and Import project buttons, plus migration notices, in src/App.jsx

---

## Phase 6: User Story 4 - Reference cases (P2)

**Goal**: Guard the numbers before 002/003.

**Independent Test**: `npm test` passes all reference cases.

- [X] T027 [US4] Create fixtures perth-commercial.json, karratha-mining.json and flat500-baseline.json in tests/reference/fixtures/
- [X] T028 [US4] Write scripts/ref-capture.mjs to fill in `expected` from the current engine
- [X] T029 [US4] Write tests/reference/reference.test.js with tolerances and a clear drift message (output, expected, actual, % moved)
- [X] T030 [US4] Hand-check the key figures of each fixture and record them in specs/001-engine-fix-tests/reference-checks.md for Ronan's sign-off

---

## Phase 7: Polish

- [X] T031 [P] Add method doc comments (formula, units, source) to every exported function in src/engine/*.js
- [X] T032 [P] Write a README.md section covering the engine layout, how to run the tests and the method summary
- [X] T033 Run quickstart.md end to end; confirm `npm run build` passes and SC-001…SC-005 are met

## Dependencies

- Phase 2 blocks everything. US1 and US2 can run in parallel after Phase 2 (they touch different functions, and both edit finance.js, so coordinate). US3 is independent of US1/US2. US4 runs after US1 and US2 so the fixtures capture the corrected method.
- MVP = Phases 1–4.

## Implementation notes (2026-11-27)

- T006/T007: instead of characterisation tests, the v2.1 `calc()` was kept verbatim in `scripts/legacy-v21.mjs` (dev only). Its outputs are stored as `legacy` in each fixture for comparison. The engine was extracted directly into its corrected form.
- T009: the UI was checked in headless Chrome: all result tabs render; Save → reload and Share link → new tab both restore an edited input.
- T030: `flat500-baseline` was checked by hand calculation. `perth-commercial` and `karratha-mining` await Ronan/Wes sign-off (see reference-checks.md).
- Extra bugs fixed beyond the spec: the NPV sign was inverted in v2.1; monthly CO₂ used hard-coded factors; $/month site costs were added as $/yr; thermal-only CAPEX lacked EPC; generator run hours were always 8,760.
