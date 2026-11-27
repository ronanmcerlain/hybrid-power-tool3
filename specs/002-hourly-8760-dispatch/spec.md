# Feature Specification: Full-Year Hourly (8760) Dispatch Simulation

**Feature Branch**: `002-hourly-8760-dispatch`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "8760-hr dispatch: full hourly year simulation with min-load, spinning reserve and generator staging, for detailed client-grade studies."

**Depends on**: `001-engine-fix-tests` (separated engine, test suite, reference cases).

## Background (current behaviour)

- Annual energy split = target renewable % × annual load. Fuel = residual energy × one SFC at the average generator load factor.
- Dispatch is simulated only for 3 days in each of 4 representative months (Jan/Apr/Jul/Oct), using a sine-curve solar shape. The result is shown as charts but does not feed fuel, financials or emissions.
- The dispatch has no generator min load, spinning reserve, multiple sets or staging, and no battery reserve for generator start/stop.
- Solar resource uses real monthly averages only for Perth, Darwin and Alice Springs. All other locations use a latitude formula.
- The load is a single 24-hour profile repeated every day.

## Clarifications

### Session 2026-11-27

- Q: Where does a Custom location get hourly data? → A: Upload a PVGIS/TMY CSV; otherwise fall back to the nearest preset site with a warning.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Detailed mode: annual results from an hourly simulation (Priority: P1)

The engineer switches to Detailed mode and runs the study. Fuel, renewable fraction,
generator hours, starts, curtailment and battery cycling all come from simulating
every hour of the year with realistic dispatch rules.

**Why this priority**: This is what separates a client-grade study from a ballpark.
Hourly dispatch captures the night-time and cloudy-day gaps that averages miss.

**Independent Test**: Run the reference cases in Detailed mode. Annual energy
balances (load = PV used + battery net + generator + unserved) close within 0.1 %,
and results are within tolerance of hand-checked or external reference values.

**Acceptance Scenarios**:

1. **Given** a configuration in Detailed mode, **When** the user runs it, **Then** the engine simulates 8,760 hourly steps and results (fuel, renewable fraction, CO₂, financials) use those totals.
2. **Given** results, **When** the user views them, **Then** they show the annual energy balance, generator run hours and starts per set, battery equivalent full cycles, curtailed energy, unserved energy, and hours below min load.
3. **Given** Quick mode, **When** the user runs it, **Then** the existing (spec 001) method is used and results are labelled "Quick estimate".
4. **Given** Detailed mode, **When** the run completes, **Then** it finishes within 2 s and the UI stays responsive.

---

### User Story 2 - Realistic generator behaviour (Priority: P1)

The engineer configures N generator sets of a chosen size. The simulation keeps
enough sets online for load plus spinning reserve, never runs a set below its min
load, stages sets up and down with minimum run and stop times, and uses each set's
own SFC curve at its actual loading.

**Why this priority**: Min load and spinning reserve set how much renewable energy
a remote station can actually accept. Ignoring them overstates savings.

**Independent Test**: With 2 × 500 kW sets, a 30 % min load and 10 % reserve on a
600 kW flat load with no PV, both sets run at 60 % continuously. Fuel = 600 kW ×
8760 h × SFC(60 %).

**Acceptance Scenarios**:

1. **Given** spinning reserve set as a % of load and/or a share of PV output, **When** dispatching, **Then** online generator capacity plus available battery discharge covers load plus reserve every hour, or the shortfall is reported.
2. **Given** a set would fall below min load, **When** dispatching, **Then** excess renewable energy is curtailed or sent to the battery, and the set stays at min load (or is stopped if the battery can cover load plus reserve).
3. **Given** minimum run time and minimum stop time inputs, **When** dispatching, **Then** no set violates them.
4. **Given** the battery is allowed to provide reserve and run the station without generators, **When** state of charge and power allow, **Then** all sets may stop (diesel-off operation). Diesel-off hours are reported.

---

### User Story 3 - Real hourly solar resource and full-year load (Priority: P2)

The engineer selects a site and gets real hourly irradiance and temperature data
(typical meteorological year). They can upload an 8760-hour load profile or apply
monthly/seasonal scaling to the 24-hour profile.

**Why this priority**: Hourly dispatch is only as good as its inputs. The current
sine-curve solar and fixed daily load hide weather and seasonal variation.

**Independent Test**: For Perth, the annual sum of hourly PV output per kWp matches
an external reference yield (e.g. PVGIS) within 5 % for the same losses.

**Acceptance Scenarios**:

1. **Given** a preset location, **When** Detailed mode runs, **Then** the hourly irradiance and ambient temperature data for that site are used, and the data source is shown.
2. **Given** a Custom location, **When** the user supplies coordinates, **Then** the user may upload a PVGIS/TMY hourly CSV for that site. If none is uploaded, the nearest preset site's data is used and a warning names the site and its distance.
3. **Given** an 8760-row load CSV, **When** uploaded, **Then** it replaces the repeated daily profile. Rows not equal to 8760 are rejected with a clear message.
4. **Given** the 24-hour profile, **When** monthly scaling factors are entered, **Then** each month's load is scaled accordingly.

---

### User Story 4 - Inspect any day of the year (Priority: P3)

The engineer picks any date, or jumps to "worst day" (most generator energy) or
"best day", and sees the hourly stack chart and SOC for that day.

**Why this priority**: Engineers and clients need to see why the numbers come out as
they do. It replaces the current 4-season preview.

**Independent Test**: Choose a date and check the chart matches that day's simulated values.

**Acceptance Scenarios**:

1. **Given** Detailed results, **When** the user selects a date, **Then** an hourly chart shows load, PV, battery charge/discharge, each generator, curtailment and SOC.
2. **Given** Detailed results, **When** the user picks "worst day", **Then** the day with the highest generator energy is shown.
3. **Given** Detailed results, **When** the user exports, **Then** an 8760-row hourly CSV downloads.

### Edge Cases

- Battery sized at 0 kWh (PV + diesel only) and PV at 0 kWp (diesel + battery only).
- Load peak exceeding total generator capacity, so unserved energy must be reported and never hidden.
- Total generator capacity too small for load plus reserve.
- Leap years: always simulate 8,760 hours.
- First-hour initial state: the start SOC is an input (default 50 %), and the simulation may run a warm-up period.
- Very large configurations (e.g. 20 sets) must still meet the time budget.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The engine MUST offer two modes: Quick (spec 001 method) and Detailed (8760-hour dispatch). Every result and report states its mode.
- **FR-002**: Detailed mode MUST simulate 8,760 consecutive hourly steps covering PV, battery and N generator sets, tracking energy and state of charge.
- **FR-003**: The dispatch strategy MUST default to load following: PV first, then battery, then generators. Battery charging from generators is optional (cycle charging). Strategy parameters MUST be inputs.
- **FR-004**: Generator dispatch MUST respect per-set rating, min load %, spinning reserve (as a % of load and/or a % of PV output), minimum run time, minimum stop time and the number of sets available.
- **FR-005**: Fuel MUST be calculated per set per hour from that set's SFC curve at its actual loading.
- **FR-006**: The battery model MUST respect usable capacity (DoD), charge/discharge power limits, round-trip efficiency, a min SOC reserve and annual capacity fade.
- **FR-007**: PV output MUST use hourly irradiance and temperature with the PR and loss chain from spec 001, plus inverter clipping at the AC rating.
- **FR-008**: The tool MUST ship hourly typical-year solar and temperature data for all preset locations, with the source recorded. Custom locations accept an uploaded PVGIS/TMY hourly CSV, or else fall back to the nearest preset site with a warning.
- **FR-009**: The tool MUST accept an 8760-hour load CSV and monthly scaling of the 24-hour profile.
- **FR-010**: Results MUST include annual energy balance, renewable fraction (delivered to load), curtailment, unserved energy, generator hours/starts/fuel per set, diesel-off hours, battery throughput and equivalent cycles, and hours of reserve shortfall.
- **FR-011**: Battery replacement timing (spec 001 FR-005) MUST use the simulated cycle count in Detailed mode.
- **FR-012**: The thermal-only baseline MUST be simulated hourly with the same generator rules.
- **FR-013**: Sizing optimisation: Detailed mode MUST offer a sweep over PV kWp and battery kWh that finds the lowest-LCOE or lowest-NPC design meeting the target renewable fraction, with results shown as a table or heat map.
- **FR-014**: The user MUST be able to view any day's hourly dispatch, jump to worst and best days, and export the 8760 results as CSV.
- **FR-015**: Each 8760 run MUST complete within 2 s without freezing the interface. A sweep shows progress and can be cancelled.

### Key Entities

- **Weather Year**: 8,760 hourly records of GHI (or POA) and ambient temperature for a site, with source metadata.
- **Load Year**: 8,760 hourly load values, derived from the daily profile plus scaling, or uploaded.
- **Generator Fleet**: N sets, each with rating, SFC curve, min load and maintenance basis.
- **Dispatch Settings**: strategy, reserve rules, min run/stop times, battery SOC limits, cycle-charge setpoint.
- **Hourly Result**: per-hour PV, battery, per-set generator output, fuel, SOC, curtailment, unserved energy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Annual energy balance closes within 0.1 % for every reference case.
- **SC-002**: The two-set, no-PV reference case matches hand-calculated fuel within 0.5 %.
- **SC-003**: Annual PV yield per kWp for Perth, Karratha and Alice Springs is within 5 % of the external reference for matching losses.
- **SC-004**: A single Detailed run completes in under 2 s on a typical laptop. A 10 × 10 sizing sweep completes in under 60 s.
- **SC-005**: In a comparison against one of Ronan's real past studies (or a HOMER run if available), Detailed-mode fuel use is within 5 %.

## Assumptions

- Hourly timestep is sufficient. Sub-hourly dynamics (step loads, cloud transients) are out of scope and covered by spinning reserve.
- Typical-year data from PVGIS (or BoM/NASA) for the preset sites is bundled with the app so it works offline. Data volume is acceptable (about 9 sites × 8,760 × 2 values).
- Detailed mode targets feasibility-level studies. It does not replace detailed power-system studies (load flow, stability), and the report says so.
- Generators in a fleet are identical in v1. Mixed-size fleets are a later enhancement.
