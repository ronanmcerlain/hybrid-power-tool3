# Feature Specification: Silverstone-Branded Feasibility Report

**Feature Branch**: `003-ss-feasibility-report`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "SS-branded report: replace the generic HTML export with a Silverstone-styled hybrid power feasibility report."

**Depends on**: `001-engine-fix-tests` (traceable inputs and assumptions). It uses the 8760 outputs from `002-hourly-8760-dispatch` when they are available.

## Background (current behaviour)

- Export downloads a single HTML file with a dark green/teal gradient cover, system-ui font and four short sections (summary, design, financial, environmental). It has no charts, no inputs schedule, no method or limitations section, no logo, no document number and no approval block.
- `jspdf` is listed as a dependency but not used.

## Clarifications

### Session 2026-11-27

- Q: Report output format? → A: Word .docx (editable, real Avenir Next LT Pro on SS machines). PDF comes from Word.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Issue a client-ready SS feasibility report (Priority: P1)

The engineer finishes a study, fills in the document details (document number,
revision, status, client, prepared/checked/approved initials) and exports a report
that can go straight to the client under Silverstone's name.

**Why this priority**: The report is what the client actually sees. It is the
reason the tool is a business asset.

**Independent Test**: Export the report for a reference case and check it against
the SS brand checklist (SIL-COM-PLN-003) and the content list below.

**Acceptance Scenarios**:

1. **Given** a completed study, **When** the user exports, **Then** the report has an SS cover (logo, title, client, site, document number, revision, date), SS header and footer on every page, Michroma capital headings, 293C (#003DA5) table headers and Avenir Next LT Pro body text.
2. **Given** the document details, **When** the number is entered, **Then** it is validated against PDS-ENG-007 (default pattern `PD####-STN-ELE-RPT-NNN`), with a warning if it doesn't match.
3. **Given** the export, **When** it opens, **Then** there is no UEE branding, no non-SS colours in the furniture, and SS terminology is used.
4. **Given** the document details, **When** exported, **Then** a revision history and an approval block (Prepared / Checked / Approved, with initials and dates) appear after the cover.

---

### User Story 2 - Report content that stands up to scrutiny (Priority: P1)

A client's engineer reads the report and can see what was assumed, how the numbers
were derived and what the study does not cover.

**Why this priority**: The constitution's Principle I (Traceability) and the
client-facing audience require it.

**Independent Test**: Every number in the executive summary can be traced to a
table in the body and to an input in the assumptions schedule.

**Acceptance Scenarios**:

1. **Given** an export, **Then** the report contains, in order: Executive Summary; Introduction and Scope; Site and Load; Solar Resource; System Design (PV, BESS, thermal fleet, controls basis); Energy Balance and Dispatch; Fuel and Emissions; Financial Analysis; Sensitivity; Risks and Limitations; Conclusions and Recommendations; Appendices (Inputs and Assumptions Schedule, Method Notes, Equipment Data).
2. **Given** a Quick-mode study, **When** exported, **Then** the report is marked "Preliminary – Quick estimate" on the cover and in the footer, and it recommends a Detailed study.
3. **Given** a Detailed-mode study, **When** exported, **Then** it includes the 8760 summary: annual energy balance, monthly stack chart, a typical day and the worst day, generator hours and starts, diesel-off hours, battery cycling and curtailment.
4. **Given** the financial section, **Then** NPV, LCOE and simple payback are shown with their basis (discount rate, escalation, inflation, life, replacements) and a 25-year cash-flow chart.
5. **Given** the controls basis, **Then** it names the assumed generator controller (default ComAp IG500 G2) and the marshalling panel, where relevant.

---

### User Story 3 - Charts that print well (Priority: P2)

Charts in the report use the SS palette, read clearly in black-and-white print and
are sharp at A4.

**Why this priority**: Charts carry most of the story but are secondary to correct
content and branding.

**Independent Test**: Open the .docx in Word, save as A4 PDF and inspect it at 100 % and in greyscale.

**Acceptance Scenarios**:

1. **Given** an export, **Then** the charts are embedded at ≥ 200 dpi, use SS blue/grey tints for series, and carry axis titles with units.
2. **Given** a greyscale printout, **Then** series can still be told apart (by pattern, labels or line style).

### Edge Cases

- Long project or client names wrapping on the cover.
- Missing document details: allow a draft export with a "DRAFT" watermark, but block status "Issued for Use" until the number, revision and approval initials are filled.
- Results produced before the latest input change: block export, or warn that results are stale.
- Very large thermal fleets or many sensitivity rows that need page breaks without splitting tables badly.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The export MUST produce an editable Word (.docx) report, generated in the browser, that matches the structure and styling of other SS Word documents (cover, logo header, revision block). PDF is produced by the user with "Save as PDF" from Word, which keeps the real fonts.
- **FR-002**: The report MUST follow SIL-COM-PLN-003: Silverstone logo (colour on white, white on 293C), 293C #003DA5 and 877C #8A8D8F with their tints, charcoal #3D3D3D body text, Michroma headings in real capitals (with case-sensitive units kept out of headings), and Avenir Next LT Pro body text.
- **FR-003**: The report MUST include the document control fields: document number (PDS-ENG-007 validated), title, client, site, revision, status (e.g. Draft / Issued for Review / Issued for Use), date (DD/MM/YY), Prepared/Checked/Approved, and revision history.
- **FR-004**: The report MUST contain the sections listed in User Story 2, scenario 1. The inputs and assumptions appendix MUST list every input used.
- **FR-005**: The report MUST state the study mode (Quick or Detailed) and include a limitations statement (feasibility-level; not a substitute for load-flow, protection or stability studies; resource data source; cost accuracy class).
- **FR-006**: The report MUST include the charts: monthly energy stack, CAPEX breakdown, cumulative cash flow, fuel price sensitivity and, for Detailed studies, a typical day, the worst day and generator loading duration.
- **FR-007**: The report MUST use Australian English.
- **FR-008**: The project file (spec 001 FR-010) MUST save the document details so a re-issue keeps the revision history.
- **FR-009**: The existing generic HTML export MUST be removed or replaced, so no unbranded export path remains.

### Key Entities

- **Document Details**: number, title, client, site, revision, status, date, prepared/checked/approved, revision history.
- **Report**: the generated deliverable built from Results + Configuration + Document Details.
- **Brand Assets**: SS logos (colour/white SVG), colour tokens, font stack.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Ronan or Wes can issue a report from a finished study in under 10 minutes, with no manual reformatting.
- **SC-002**: 100 % of the SS brand checklist items pass on the three reference-case reports.
- **SC-003**: 100 % of executive-summary figures trace to a body table and an appendix input.
- **SC-004**: The report prints to A4 with no clipped tables or charts and no orphaned headings.

## Assumptions

- SS logo SVGs and brand tokens are taken from the `ss-brand-style` skill assets and committed to the repo under `public/brand/`.
- Avenir Next is licensed and can't be embedded in a public web app. The Word output names Michroma and Avenir Next LT Pro, so it renders correctly on SS machines where the fonts are installed.
- Report numbering uses System code STN, discipline ELE and type RPT, unless Ronan specifies otherwise.
- Cost accuracy class defaults to "Class 5 / ±30–50 %" for Quick and "Class 4 / ±20–30 %" for Detailed, and can be edited.
