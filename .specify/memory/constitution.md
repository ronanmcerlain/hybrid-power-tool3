# Hybrid Power Sizing Tool Constitution

Silverstone (SS) web tool for sizing solar PV + battery + thermal generation
hybrid power systems for remote Australian sites. It runs entirely in the
browser (React + Vite, hosted on GitHub Pages). It serves two audiences: SS
engineers doing quick internal sizing, and clients receiving feasibility
reports.

## Core Principles

### I. Engineering Traceability (NON-NEGOTIABLE)

Every number shown to a user or printed in a report MUST be traceable to its
inputs and to a documented method.

- Each calculation lives in a named, pure function with a doc comment stating
  the formula, units and source (OEM data, standard, or stated assumption).
- Every input shown in the UI MUST affect the calculation. If it doesn't, the
  input MUST be removed or clearly marked "not yet modelled". The tool MUST NOT
  have inputs that look real but do nothing.
- Hard-coded engineering data (SFC curves, irradiance, battery/PV parameters,
  CO₂ factors) MUST live in a data module with its source and date recorded.
- Units are SI/AU: kW, kWh, kWp, L, $AUD, t CO₂. Variable names or comments
  MUST carry units where they are ambiguous.

### II. Like-for-Like Comparison

Hybrid and thermal-only cases MUST be modelled with the same method, each at
its own operating point.

- The thermal-only baseline uses its own load factor and SFC. It MUST NOT
  reuse the hybrid's SFC.
- Generator constraints (min load, spinning reserve, set sizes and staging)
  apply equally to both cases.
- Every financial metric (NPV, LCOE, payback) MUST state its basis: discount
  rate, escalation, project life and replacement assumptions.

### III. Separated, Tested Calculation Engine

The calculation engine MUST be independent of React and fully unit-tested.

- Engine code lives in `src/engine/` as plain JavaScript modules with no React,
  DOM or browser-storage imports. UI components call the engine and only
  render its results.
- Test framework: Vitest. Every engine function has unit tests, including
  boundary cases (zero load, 0 % and 100 % renewable, battery empty or full,
  generator at min load).
- Reference cases: at least three worked examples (e.g. Perth commercial,
  Karratha mining camp, telecoms tower) stored as fixtures with expected
  outputs and tolerances. A change that moves a reference result beyond its
  tolerance MUST either be justified in the spec and the fixture updated, or
  be fixed.
- New engine behaviour is test-first: write the failing test, then implement.

### IV. Two Modes, One Engine

Quick sizing and detailed client studies MUST share one engine and differ only
in fidelity settings.

- **Quick mode**: sensible defaults, minimal inputs, results in under 2 s.
- **Detailed mode**: full 8760-hour dispatch, all inputs exposed, results that
  can go into a client report.
- Every result and report states which mode produced it.

### V. Client-Grade Output in SS Brand

Anything that leaves the tool as a document is a Silverstone deliverable.

- Reports follow the Silverstone Brand Style Guide SIL-COM-PLN-003: SS logo,
  colours and typography, document number, revision and an approval block. No
  UEE branding.
- Reports include an inputs and assumptions schedule, the method summary and a
  limitations statement. Detailed-mode reports carry the 8760 summary.
- Terminology follows SS conventions (e.g. "marshalling panel", not "comms hut").

## Technical Constraints

- Stack: React 18, Vite 6, Recharts, jsPDF. Static build deployed to GitHub
  Pages via `npm run deploy`. No backend; all computation runs client-side.
- Performance: an 8760-hour dispatch for one configuration MUST finish in under
  2 s on a typical laptop. Long runs MUST NOT block the UI (use a Web Worker if
  needed).
- Project state: save/load and share-link MUST capture the full configuration
  (every input). Saved files are versioned JSON with a schema version field so
  older saves still load.
- Default generator controller assumption for control-related notes: ComAp
  IG500 G2 unless stated otherwise.
- No new runtime dependency without a stated reason in the plan.

## Development Workflow

- Spec-driven: each change goes through `/speckit-specify` → `/speckit-plan` →
  `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`.
- Quality gates before merge to `main`: `npm test` passes, `npm run build`
  passes, reference fixtures within tolerance, and the spec's acceptance
  criteria have been checked.
- Work on feature branches. Merge to `main` deploys, so `main` must always
  build.
- Ronan McErlain or Wes signs off any change to calculation methods or report
  content before release.

## Governance

This constitution overrides ad-hoc practice in this repository. Every spec,
plan and review MUST check compliance with it. Any deviation MUST be justified
in the plan's Complexity Tracking section.

Amendments: propose the change in a PR that edits this file, with the reason
and its effect on existing specs. Versioning follows semver: MAJOR for removing
or redefining a principle, MINOR for adding a principle or section, PATCH for
wording.

**Version**: 1.0.0 | **Ratified**: 2026-11-27 | **Last Amended**: 2026-11-27
