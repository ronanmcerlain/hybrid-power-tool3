# Implementation Plan: Silverstone-Branded Feasibility Report

**Branch**: `003-ss-feasibility-report` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-ss-feasibility-report/spec.md`

## Summary

Replace `generateReport()` (generic HTML) with a browser-side Word generator. It is
built on the `docx` library (v9, the same one the house `ss_docx.js` helper uses), with
a browser port of that helper (`src/report/ssDocx.js`) so the tool's report matches the
FDs and other SS Word documents exactly: cover, logo header, footer, Michroma capital
headings, 293C tables, revision table and numbered headings. Charts are rendered
off-screen from Recharts SVG to PNG at 2× and embedded. A Document Details panel captures
the number (validated against PDS-ENG-007), revision, status, approvals and revision
history, all saved in the project file. Report content is assembled from Results +
Configuration by pure section builders, so it can be unit-tested without Word.

## Technical Context

**Language/Version**: JavaScript ES2022, JSX

**Primary Dependencies**: add `docx@^9` (runtime, ~350 kB min, lazy-loaded on Export). Remove the unused `jspdf`.

**Storage**: Document details live in the project file (schema v5)

**Testing**: Vitest. Section builders are tested as data. A generated .docx is unzipped in tests to assert styles, fonts and the absence of non-SS colours. A manual render check uses Word "Save as PDF".

**Target Platform**: Modern desktop browsers. Output opens in Microsoft Word 2016+ (SS is on Microsoft 365).

**Project Type**: Static SPA

**Performance Goals**: Export completes in < 5 s, including chart rasterising

**Constraints**: Brand tokens and assets come from `ss-brand-style` (SIL-COM-PLN-003). No UEE branding. Australian English. Fonts are named, not embedded (Michroma, Avenir Next, per `ss_docx.js` tokens)

**Scale/Scope**: About 12 sections, 6–9 charts, 15–25 pages

## Constitution Check

| Principle | Status | Notes |
|---|---|---|
| I. Traceability | ✅ | The inputs and assumptions appendix is generated from the full Configuration. A test checks every executive-summary figure appears in a body table. |
| II. Like-for-like | ✅ | The financial section prints the `basis` object from 001. |
| III. Tested engine | ✅ | Section builders are pure and tested. The engine is unchanged. |
| IV. Two modes | ✅ | The mode is on the cover and footer. Quick mode adds the "Preliminary" banner and recommends a Detailed study. |
| V. SS output | ✅ | This feature implements it. |
| No new deps without reason | ✅ justified | `docx` is required for Word output (the clarified FR-001) and is the same library as the house helper. `jspdf` is removed. |

Post-design re-check: ✅.

## Project Structure

```text
src/report/
├── ssDocx.js            # browser port of ss-brand-style/scripts/ss_docx.js (tokens, cover, header/footer, h1/h2/h3, table, kvTable, revisionTable, numbering)
├── docNumber.js         # PDS-ENG-007 regex validate + default PD####-STN-ELE-RPT-NNN
├── charts.js            # render Recharts components off-screen → SVG → PNG (canvas, 2×)
├── sections/
│   ├── executiveSummary.js
│   ├── introScope.js
│   ├── siteLoad.js
│   ├── solarResource.js
│   ├── systemDesign.js      # PV, BESS, fleet, controls basis (ComAp IG500 G2 default, marshalling panel)
│   ├── energyDispatch.js    # Detailed: balance, monthly stack, typical/worst day, loading duration
│   ├── fuelEmissions.js
│   ├── financial.js
│   ├── sensitivity.js
│   ├── risksLimitations.js
│   ├── conclusions.js
│   └── appendices.js        # inputs & assumptions schedule, method notes, equipment data
├── buildReport.js       # assemble sections → docx Document → Blob
└── wording.js           # AU English strings, standard limitations text
src/components/DocumentDetails.jsx
public/brand/            # ss-logo-colour.png/svg, ss-logo-white.png/svg, ss-icon-*.png, cover-a4-portrait.png
tests/report/{docNumber,sections,buildReport,brandCompliance}.test.js
```

**Structure Decision**: The report code lives in `src/report/`, separate from the engine
(which it reads) and from the UI (which calls `buildReport` on Export, lazy-imported).

## Outputs

- [research.md](./research.md) · [data-model.md](./data-model.md) · [contracts/report-api.md](./contracts/report-api.md) · [quickstart.md](./quickstart.md)

## Open item for Ronan

- The repo and site are **public**. Committing the SS logo, cover art and contact details
  to `public/brand/` makes them publicly downloadable. That is probably fine, because the logo is already on
  sstone.com.au, but confirm. The alternative is a private repo with GitHub Pages access control.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| `docx` runtime dependency | Word output (clarified FR-001); same library as the house helper | Hand-writing OOXML is fragile, and HTML → Word conversion loses styles |
| Chart rasterising | Word can't host live Recharts | Native Word charts via docx aren't supported by the library |
