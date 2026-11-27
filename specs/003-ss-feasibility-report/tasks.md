---
description: "Tasks for 003 SS-branded feasibility report"
---

# Tasks: Silverstone-Branded Feasibility Report

**Input**: `/specs/003-ss-feasibility-report/` · **Prerequisites**: 001 merged. 002 is optional; Detailed sections are skipped when it is absent.

**Tests**: Required.

## Phase 1: Setup

- [ ] T001 Add `docx@^9` and remove the unused `jspdf` in package.json
- [ ] T002 [P] Copy the ss-brand-style assets (logos, icons, cover-a4-portrait.png) to public/brand/ (after Ronan confirms public hosting is OK; see the plan's open item)
- [ ] T003 [P] Bump the schema to v5 with `docDetails` and v4 → v5 migration in src/engine/config.js, with tests in tests/engine/config.test.js

---

## Phase 2: Foundational

- [ ] T004 Port ss_docx.js to the browser as src/report/ssDocx.js (ESM, fetched assets, identical tokens)
- [ ] T005 [P] Write the token-drift test against a reference copy in tests/report/ssDocx.test.js
- [ ] T006 [P] Write failing tests for validateDocNumber/suggestDocNumber in tests/report/docNumber.test.js; implement src/report/docNumber.js
- [ ] T007 Implement buildReportModel → renderReport skeleton (cover, revision table, approval block, TOC, empty sections) in src/report/buildReport.js

**Checkpoint**: An SS-branded empty report shell downloads.

---

## Phase 3: User Story 1 - Issue a client-ready SS report (P1) 🎯 MVP

**Independent Test**: The brand compliance test passes. The Draft watermark and the Issued-for-Use gate both behave correctly.

- [ ] T008 [P] [US1] Write the failing brand compliance test (unzip docx: fonts, colours, logo, uppercase headings, banned strings) in tests/report/brandCompliance.test.js
- [ ] T009 [P] [US1] Write failing gate tests (STALE_RESULTS, ISSUE_GATE, DRAFT watermark) in tests/report/buildReport.test.js
- [ ] T010 [US1] Add src/components/DocumentDetails.jsx (fields, validation hints, revision history rows) and wire it into the project file
- [ ] T011 [US1] Implement exportReport gates and the `<docNumber>_<rev>.docx` filename in src/report/buildReport.js
- [ ] T012 [US1] Replace the Export button handler and delete generateReport() from src/App.jsx (FR-009)

---

## Phase 4: User Story 2 - Content that stands up to scrutiny (P1)

**Independent Test**: The traceability test shows every executive-summary figure in a body table and every input in the appendix.

- [ ] T013 [P] [US2] Write failing section-content tests (order, Quick/Detailed variants, basis shown, limitations text, controller basis) in tests/report/sections.test.js
- [ ] T014 [P] [US2] Write the failing traceability test (exec-summary figures ⊂ body tables; config inputs ⊂ appendix) in tests/report/sections.test.js
- [ ] T015 [P] [US2] Implement src/report/sections/executiveSummary.js and introScope.js
- [ ] T016 [P] [US2] Implement src/report/sections/siteLoad.js and solarResource.js
- [ ] T017 [P] [US2] Implement src/report/sections/systemDesign.js (ComAp IG500 G2 default, marshalling panel terminology)
- [ ] T018 [P] [US2] Implement src/report/sections/energyDispatch.js (Detailed only; Quick shows "Preliminary" and recommends a Detailed study)
- [ ] T019 [P] [US2] Implement src/report/sections/fuelEmissions.js, financial.js and sensitivity.js
- [ ] T020 [P] [US2] Implement src/report/sections/risksLimitations.js, conclusions.js and wording.js (AU English standard text)
- [ ] T021 [US2] Implement src/report/sections/appendices.js (inputs schedule from full config, method notes, equipment data)

---

## Phase 5: User Story 3 - Charts that print well (P2)

- [ ] T022 [P] [US3] Add the SS chart palette and greyscale aids in src/report/chartTheme.js (research R4)
- [ ] T023 [US3] Implement renderChartPng in src/report/charts.js (off-screen render, 2× canvas)
- [ ] T024 [US3] Add the figures in src/report/sections/*.js: monthly stack, CAPEX breakdown, cash flow, fuel sensitivity, and (Detailed) typical day, worst day and loading duration, with captions

---

## Phase 6: Polish

- [ ] T025 Generate reports for the 3 reference cases and save them to specs/003-ss-feasibility-report/samples/
- [ ] T026 Ronan/Wes review the samples in Word against the SS brand checklist (SC-002); record the outcome in specs/003-ss-feasibility-report/review.md
- [ ] T027 Run quickstart.md; confirm `npm run build`, all tests and export < 5 s

## Dependencies

Setup → Foundational → US1 → US2 (sections in parallel) → US3 → Polish. MVP = Phases 1–3 plus the executive summary and financial sections.
