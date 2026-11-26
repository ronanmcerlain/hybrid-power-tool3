# Feature Specification: Calculation Engine Fix-Up and Test Baseline

**Feature Branch**: `001-engine-fix-tests`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Fix the engine and add tests: separate the calculation engine from the UI, make every displayed input affect the result, correct the thermal-only comparison, fix save/share, and add a test suite with reference cases."

## Background (current behaviour, v2.1)

Review of `src/App.jsx` at commit `566e549`:

- The calculation is one ~170-line `calc()` closure inside the React component. It has no tests.
- These inputs are shown in the UI but **do not affect any result**: soiling loss,
  mismatch loss, inverter efficiency, generator min load factor, PV degradation, PV
  temperature coefficient, battery cycle life, battery degradation, generator
  service interval and service costs.
- The thermal-only baseline fuel is `annual × sfcEff`, where `sfcEff` is the SFC at
  the **hybrid** generator's load factor. A thermal-only plant runs at a much higher
  load factor and lower SFC, so baseline fuel and the hybrid savings are both
  misstated.
- Thermal-only maintenance uses an unexplained ×1.5 factor. Thermal-only CAPEX uses
  an unexplained ×1.1 factor.
- The battery is replaced in a fixed year regardless of the cycle count.
- Save to browser and Share link only store loads, load scale, renewable %, location
  and project info. All equipment, cost, opex, finance and advanced inputs are lost.
- Payback is `(hybrid CAPEX − thermal CAPEX) / average annual savings`. This is a
  simple payback, but it is not labelled as such.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every input does something (Priority: P1)

An SS engineer changes soiling loss from 3 % to 8 % for a dusty Pilbara site and sees
PV yield, PV size and fuel use change. The same applies to every other input on the
configuration screen.

**Why this priority**: Inputs that silently do nothing undermine every number the
tool produces, and could embarrass SS in front of a client.

**Independent Test**: For each input, run the engine with the default value and with
a changed value. The relevant outputs change in the expected direction.

**Acceptance Scenarios**:

1. **Given** default inputs, **When** soiling rises from 3 % to 8 %, **Then** effective PR falls and the required PV kWp rises (or the renewable fraction falls if PV is capped).
2. **Given** default inputs, **When** inverter efficiency falls from 96.5 % to 94 %, **Then** delivered PV energy falls.
3. **Given** default inputs, **When** generator min load rises from 30 % to 40 %, **Then** curtailment and/or generator hours change, and a warning appears if the generator is forced below min load.
4. **Given** LFP with 6,000 cycles, **When** the cycle count falls to 3,000, **Then** the battery replacement year comes earlier or more replacements occur within the project life.
5. **Given** 0.5 %/yr PV degradation, **When** it rises to 0.8 %/yr, **Then** year-25 renewable energy falls and the NPV falls.
6. **Given** any input, **When** it cannot yet be modelled, **Then** the UI marks it "not yet modelled" or removes it. No input remains that looks live but does nothing.

---

### User Story 2 - Fair hybrid vs thermal-only comparison (Priority: P1)

The engineer compares a hybrid design with diesel-only. The diesel-only case is
modelled at its own load factor and SFC, with the same maintenance and CAPEX basis as
the hybrid's generators.

**Why this priority**: Fuel savings and NPV are the headline numbers in every
feasibility study.

**Independent Test**: Use a flat 500 kW load with a 600 kW generator. Thermal-only
fuel equals 500 × 8760 × SFC(83 %) within 0.5 %.

**Acceptance Scenarios**:

1. **Given** any configuration, **When** results are produced, **Then** the thermal-only SFC is taken from the curve at the thermal-only load factor and shown separately from the hybrid SFC.
2. **Given** the results screen, **When** the user views the financial table, **Then** each assumption (discount rate, fuel escalation, inflation, life, replacement basis, payback type) is listed beside it.
3. **Given** thermal-only CAPEX and maintenance, **When** they are calculated, **Then** they use the same $/kW and maintenance rates as the hybrid generators. Any extra factor is a named, editable input with its own rationale.

---

### User Story 3 - Save, load and share everything (Priority: P2)

The engineer saves a configuration, comes back next week or sends a link to Wes, and
every input is restored exactly.

**Why this priority**: The current partial save causes silent errors when a study is
reopened.

**Independent Test**: Change every input, save, reload the page, and confirm all
inputs and results match.

**Acceptance Scenarios**:

1. **Given** a fully customised configuration, **When** it is saved and reloaded, **Then** every input matches and re-running gives identical results.
2. **Given** a share link, **When** someone else opens it, **Then** they see the same configuration.
3. **Given** a v2.1 save in browser storage, **When** the new version loads, **Then** the old fields load and missing fields take defaults, with a notice.
4. **Given** the configuration screen, **When** the user chooses Export / Import project file, **Then** a versioned JSON file is downloaded or loaded.

---

### User Story 4 - Reference cases guard the numbers (Priority: P2)

Before any change ships, three worked reference cases run automatically and confirm
results have not drifted.

**Why this priority**: Specs 002 and 003 will change the engine substantially. A
baseline is needed first.

**Independent Test**: Run the test command. All unit tests and reference cases pass.

**Acceptance Scenarios**:

1. **Given** the test suite, **When** it runs, **Then** it covers every engine function, including boundary cases (zero load, 0 % and 100 % renewable, battery empty or full, generator at min load).
2. **Given** a change that moves a reference output beyond its tolerance, **When** tests run, **Then** they fail and name the output and how far it moved.

### Edge Cases

- Load profile of all zeros, or containing negative or non-numeric CSV values.
- Renewable target of 0 % (thermal only) or 100 % (no thermal energy).
- PV, battery or generator capped by its min/max limits, so the target can't be met. A warning must state the achieved renewable fraction.
- Generator manually sized below peak load.
- Battery replacement year beyond project life, or the cycle-based replacement falling in year 1.
- A share link too long for the browser (very large configurations).
- A corrupt saved configuration.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The calculation engine MUST be separate from the UI and callable with a plain configuration object, returning a plain results object.
- **FR-002**: Every input on the configuration screen MUST affect at least one output, or be marked "not yet modelled", or be removed.
- **FR-003**: Effective PR MUST combine base PR, tracking factor, soiling, mismatch and inverter efficiency (with a temperature derate using the PV temperature coefficient and the location's average cell temperature) without double counting. The method MUST be documented.
- **FR-004**: PV output in each project year MUST apply annual degradation.
- **FR-005**: Battery replacement MUST be triggered by whichever comes first: cycle life (estimated equivalent full cycles per year ÷ rated cycles) or calendar life (an input, default the current replacement year). Replacement cost uses an editable cost fraction (default 70 %).
- **FR-006**: The thermal-only baseline MUST use its own load factor and SFC from the same curve, and the same $/kW CAPEX and maintenance rates as the hybrid. Any extra factor MUST be a named input.
- **FR-007**: Generator maintenance MUST be able to use service intervals and costs (hours-based) as an alternative to the annualised $/kW/yr rate. The user chooses the basis.
- **FR-008**: When the generator would run below min load, the engine MUST flag it and report the hours or energy affected.
- **FR-009**: Results MUST label payback as simple payback. NPV and LCOE MUST state their basis.
- **FR-010**: Save, Share and a new Export/Import file MUST capture every input, with a schema version, and MUST load older saves with defaults for missing fields.
- **FR-011**: A test suite MUST cover every engine function and three reference cases with stored expected outputs and tolerances.
- **FR-012**: The UI's appearance and workflow MUST stay the same apart from the changes above. Results shown in the UI MUST match the engine output exactly.

### Key Entities

- **Configuration**: every user input (project info, site, load profile, equipment selections, costs, opex, finance, advanced settings) plus a schema version.
- **Results**: the sizing, energy balance, fuel, emissions, financials, cash flows, monthly and seasonal profiles, sensitivities and warnings for one configuration.
- **Reference Case**: a named configuration with expected key outputs and tolerances.
- **Equipment Library**: PV, battery, thermal and tracking data, each with its source and date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % of configuration-screen inputs either change an output in an automated test or are labelled "not yet modelled".
- **SC-002**: Thermal-only fuel for the flat 500 kW / 600 kW reference matches hand calculation within 0.5 %.
- **SC-003**: A save → reload round trip restores 100 % of inputs, with identical results.
- **SC-004**: The full test suite runs in under 30 s and passes before every deploy.
- **SC-005**: An engineer can trace any headline result (PV kWp, fuel L/yr, NPV) to its formula and inputs in under 5 minutes using the code comments and method notes.

## Assumptions

- Expected results for the reference cases are fixed after the fixes in this spec, and hand-checked by Ronan. The current v2.1 outputs are recorded for comparison only, not as the target.
- Average cell temperature per location is estimated from ambient using a standard NOCT method until spec 002 brings hourly weather.
- Spec 002 (8760 dispatch) replaces the annual-average energy balance. This spec keeps the average method but fixes its inputs and the baseline.
- The tool stays a static site with no backend.
