---
description: "Tasks for 001 engine fix-up and test baseline"
---

# Tasks: Calculation Engine Fix-Up and Test Baseline

**Input**: Design documents from `/specs/001-engine-fix-tests/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/engine-api.md

**Tests**: Required (Constitution III, test-first). Test tasks come before their implementation and must fail first.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Add Vitest as a dev dependency and `test`, `test:watch`, `ref:capture` scripts in package.json
- [ ] T002 [P] Add a `test` block to vite.config.js (environment node, include `tests/**/*.test.js`)
- [ ] T003 [P] Create empty module files per the plan structure under src/engine/ and src/state/

---

## Phase 2: Foundational (blocks all stories)

- [ ] T004 Move the LOCATIONS, LOAD_PATTERNS, THERMAL_MODELS, BATTERY_TYPES, PV_TYPES and TRACKING tables from src/App.jsx into src/engine/data/*.js, adding a `source`/`date` field to each
- [ ] T005 [P] Add monthly daytime ambient temperature to each preset in src/engine/data/locations.js (BoM climate statistics, cite source)
- [ ] T006 Write characterisation tests for the current v2.1 `calc()` behaviour in tests/reference/legacy.test.js (capture outputs for the 3 reference configs as `legacy`)
- [ ] T007 Extract `calc()` unchanged into `runQuick(config)` in src/engine/index.js with helper modules (solar.js, sizing.js, thermal.js, finance.js, seasonal.js), so the T006 tests pass byte-for-byte
- [ ] T008 Implement `defaultConfig()`, `migrateConfig()` and `validateConfig()` in src/engine/config.js with tests in tests/engine/config.test.js
- [ ] T009 Refactor src/App.jsx to keep state as a single Configuration object, call `runQuick`, and render results; confirm the UI is unchanged (manual check against the deployed v2.1)

**Checkpoint**: Engine separated, behaviour identical to v2.1, tests running.

---

## Phase 3: User Story 1 - Every input does something (P1) 🎯 MVP

**Goal**: No inert inputs.

**Independent Test**: tests/engine/inputs-wired.test.js passes for every input.

- [ ] T010 [P] [US1] Write the failing tests for effectivePR/cellTemperature (soiling, mismatch, inverter, temp coeff) in tests/engine/solar.test.js
- [ ] T011 [P] [US1] Write the failing tests for PV degradation in the yearly energy series in tests/engine/finance.test.js
- [ ] T012 [P] [US1] Write the failing tests for cyclesPerYear/replacementSchedule and capacity fade in tests/engine/battery.test.js
- [ ] T013 [P] [US1] Write the failing tests for the hours-based maintenance and min-load shortfall in tests/engine/thermal.test.js
- [ ] T014 [US1] Implement the loss chain and NOCT temperature derate in src/engine/solar.js (research R1, R2), changing the prBase default to 0.90
- [ ] T015 [US1] Apply annual PV degradation in yearly cash flows in src/engine/finance.js
- [ ] T016 [US1] Implement the battery cycles, cycle/calendar replacement and fade in src/engine/battery.js, and use them in finance.js
- [ ] T017 [US1] Implement `annualMaintenance()` (perKW | hours) and the min-load shortfall warning in src/engine/thermal.js
- [ ] T018 [US1] Write tests/engine/inputs-wired.test.js covering every configuration input (SC-001)
- [ ] T019 [US1] Update src/App.jsx: add the maintenance-basis selector, calendar life and replacement-cost inputs; label anything still unmodelled "not yet modelled"

---

## Phase 4: User Story 2 - Fair hybrid vs thermal-only comparison (P1)

**Goal**: The baseline is modelled at its own operating point with a shared cost basis.

**Independent Test**: flat500-baseline thermal-only fuel = 500 × 8760 × SFC(500/600) within 0.5 %.

- [ ] T020 [P] [US2] Write the failing baseline tests (own LF/SFC, shared $/kW, factors default to 1.0) in tests/engine/finance.test.js
- [ ] T021 [US2] Implement the baseline fleet sizing, LF, SFC, CAPEX and maintenance in src/engine/thermal.js and finance.js (research R4)
- [ ] T022 [US2] Add the `basis` object and `paybackType:'simple'` to results; show the assumptions beside the financial table in src/App.jsx
- [ ] T023 [US2] Show the hybrid vs baseline SFC and LF side by side on the results Overview in src/App.jsx

---

## Phase 5: User Story 3 - Save, load and share everything (P2)

**Goal**: Full, versioned project state.

**Independent Test**: tests/state/projectFile.test.js round-trips every field.

- [ ] T024 [P] [US3] Write the failing round-trip and migration tests (v1 save → v3) in tests/state/projectFile.test.js
- [ ] T025 [US3] Implement saveLocal/loadLocal, toShareHash/fromLocation (deflate + base64url, legacy `?config=`) and exportFile/importFile in src/state/projectFile.js
- [ ] T026 [US3] Wire the Save, Share, Export project and Import project buttons, plus migration notices, in src/App.jsx

---

## Phase 6: User Story 4 - Reference cases (P2)

**Goal**: Guard the numbers before 002/003.

**Independent Test**: `npm test` passes all reference cases.

- [ ] T027 [US4] Create fixtures perth-commercial.json, karratha-mining.json and flat500-baseline.json in tests/reference/fixtures/
- [ ] T028 [US4] Write scripts/ref-capture.mjs to fill in `expected` from the current engine
- [ ] T029 [US4] Write tests/reference/reference.test.js with tolerances and a clear drift message (output, expected, actual, % moved)
- [ ] T030 [US4] Hand-check the key figures of each fixture and record them in specs/001-engine-fix-tests/reference-checks.md for Ronan's sign-off

---

## Phase 7: Polish

- [ ] T031 [P] Add method doc comments (formula, units, source) to every exported function in src/engine/*.js
- [ ] T032 [P] Write a README.md section covering the engine layout, how to run the tests and the method summary
- [ ] T033 Run quickstart.md end to end; confirm `npm run build` passes and SC-001…SC-005 are met

## Dependencies

- Phase 2 blocks everything. US1 and US2 can run in parallel after Phase 2 (they touch different functions, and both edit finance.js, so coordinate). US3 is independent of US1/US2. US4 runs after US1 and US2 so the fixtures capture the corrected method.
- MVP = Phases 1–4.
