# Data Model: 002 8760 Dispatch

## Configuration additions (schemaVersion 4)

| Group | Field | Default | Notes |
|---|---|---|---|
| meta | `mode` | `'quick'` | `'quick'` \| `'detailed'` |
| load | `monthlyScale` [12] | all 1.0 | |
| load | `profile8760Ref` | null | Key of an uploaded 8760 load held in project file `attachments` |
| site | `weatherRef` | null | Key of an uploaded TMY in `attachments`; null = preset/nearest |
| thermal | `setSizeKW`, `qty` | auto | auto: smallest standard size so (qty−1) sets ≥ peak (N+1) |
| dispatch | `reservePctLoad` | 10 | % |
| dispatch | `reservePctPV` | 0 | % of PV output (cloud cover) |
| dispatch | `battProvidesReserve` | true | |
| dispatch | `allowDieselOff` | true | |
| dispatch | `minRunH`, `minStopH` | 1, 1 | h |
| dispatch | `cycleCharging`, `ccSetpointPct`, `ccStopSocPct` | false, 80, 80 | |
| battery | `minSocPct`, `startSocPct` | 100 − DoD, 50 | |
| sweep | `pvRange` {min,max,steps}, `battRange` {…}, `objective` | ±50 % of the Quick size, 10 steps, `'npc'` | |
| attachments | `{ [key]: { name, kind:'load8760'\|'tmy', data } }` | {} | Stored in the export file. Too big for share links, so a notice is shown |

## Hourly result (Float32Array ×8760 each)

`load, pvAvail, pvUsed, curtailed, battCharge, battDischarge, soc, genOut, genOnline (Uint8), genLoadingPct, fuel, unserved, reserveShortfall`

## DetailedResults (extends Results)

- `mode:'detailed'`, `weatherMeta {source, site, distanceKm?}`
- `energyBalance {load, pvUsed, battNet, gen, curtailed, unserved, losses, closurePct}`
- `fleet {sets, setKW, runHours[], starts[], fuelPerSet[], hoursBelowMinLoad}`
- `dieselOffHours`, `battery {throughputKWh, eqCycles, replacementYears[]}`
- `days {worst: dayIndex, best: dayIndex}`
- `hourly` (kept in the worker, with a transferable copy sent to the UI for DayViewer and CSV)
- `baseline` (the same blocks for the thermal-only run)
- `sweep?` `{grid:[{pv, batt, re, npc, lcoe, unservedPct}], best}`

## WeatherYear

`{ meta:{source, database, lat, lon, fetched, tz}, ghi:Float32Array, dhi:Float32Array, tAmb:Float32Array }`
