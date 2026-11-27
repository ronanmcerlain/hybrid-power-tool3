# Data Model: 001 Engine Fix-Up

## Configuration (schemaVersion 3)

v1 = the original partial save (loads, loadScale, renewable, location, projectInfo). v2 is unused.

| Group | Fields (units) | Notes |
|---|---|---|
| meta | `schemaVersion` (=3), `savedAt` (ISO) | |
| projectInfo | name, client, reference, engineer, date, revision | Extended in 003 |
| site | `locationName`, `lat`, `lon` | Custom uses lat/lon |
| load | `profile24` (kW ×24), `loadScale` (–) | 002 adds `monthlyScale`, `profile8760` |
| targets | `renewablePct` (%), `renewDays`, `dfStart`, `dfEnd` | |
| pv | `typeIndex`, `trackingIndex`, `prBase`, `soilingPct`, `mismatchPct`, `inverterEffPct`, `dcacRatio`, `minKWp`, `maxKWp` | |
| battery | `typeIndex`, `hours`, `cRate`, `minKWh`, `maxKWh`, `maxKW`, `chargeSource` (pv/both), `calendarLifeYr`, `replacementCostPct` | `calendarLifeYr` replaces `battReplacementYear` |
| thermal | `modelIndex`, `overrides` {sfcCurve[5], co2Factor, maintCost, serviceInterval, minorServiceCost, majorServiceCost, overhaulInterval}, `autoSize`, `setSizeKW`, `qty`, `minLoadPct`, `spinningReservePct`, `maintBasis` (perKW/hours) | |
| costs | pv $/kWp, batt $/kWh, diesel $/kW, fuel $/unit, bosPct, epcPct, land $ | |
| opex | pvOM, battOM, dieselOM, dieselOMauto, insurancePct, siteManagement, networkFees, spares, envCompliance, waterChem, remoteMonitoring | |
| finance | fuelEscPct, discountPct, projectLifeYr, inflationPct | |
| baseline | `capexFactor` (1.0), `maintFactor` (1.0) | New, named inputs |

`migrateConfig(obj)` fills missing fields from `defaultConfig()`, maps
`battReplacementYear → calendarLifeYr`, and returns `{config, notices[]}`.

## Results

Same keys as today's `results` object (so the UI keeps working), plus:

- `mode: 'quick'`
- `effectivePR`, `prBreakdown {base, soiling, mismatch, inverter, temp, tracking}`
- `sfcHybrid`, `sfcBaseline`, `lfHybrid`, `lfBaseline`
- `battery {cyclesPerYear, replacementYears[], fadePctPerYr}`
- `minLoadShortfallKWh`
- `basis {discountPct, fuelEscPct, inflationPct, projectLifeYr, paybackType:'simple', replacements}`
- `warnings[]`: structured `{code, message}`

## ReferenceCase (fixture JSON)

```json
{ "name": "perth-commercial", "description": "...", "config": { /* Configuration v3 */ },
  "expected": { "pv": 0, "batt": 0, "fuel": 0, "npv": 0, "lcoeH": 0, "sfcBaseline": 0 },
  "tolerance": { "energyPct": 0.5, "financePct": 1.0, "sizeAbs": 1 },
  "legacy": { /* v2.1 outputs, for comparison only */ },
  "checkedBy": "", "checkedDate": "" }
```

The three cases: `perth-commercial` (commercial profile, 70 % RE), `karratha-mining`
(mining camp, 50 % RE), and `flat500-baseline` (flat 500 kW, 0 % RE, 600 kW set, used for the SC-002 hand check).
