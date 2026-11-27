# Research: 002 8760 Dispatch

## R1. Weather source

- **Decision**: PVGIS TMY from the PVGIS-ERA5 database (JRC, free; SARAH does not cover Australia) per preset site, fetched offline by `scripts/build-weather.mjs` and stored as `{meta:{source, database, lat, lon, fetched}, ghi:[8760], dhi:[8760], tAmb:[8760]}` with values rounded to 1 W/m² and 0.1 °C. The order is Jan 1 00:00 local standard time, so UTC timestamps are shifted.
- **Custom sites**: `parseTmyCsv` accepts the PVGIS TMY CSV export (columns `time(UTC),T2m,G(h),Gb(n),Gd(h)…`) and a simple `hour,ghi,dhi,tamb` CSV. If no file is uploaded, `nearestPreset(lat, lon)` is used (great-circle distance), with the warning "Using {site} weather ({d} km away)".
- **Alternatives**: BoM gridded solar needs a licence and processing. NASA POWER is coarser. Both could be added later via the CSV import.

## R2. Hourly PV model

- **Decision**: Erbs is not needed because DHI is supplied. Use the Hay-Davies transposition to the plane of array: fixed tilt = |lat|, facing north; single-axis = horizontal N–S tracker with backtracking ignored; dual-axis = normal incidence. Cell temperature uses the NOCT method with hourly G and T. P_dc = kWp × G_poa/1000 × (1 + γ(Tc − 25)) × loss chain (001 R1, without the temperature term). P_ac = min(P_dc × η_inv, inverter kW).
- **Rationale**: Accurate to within ~3–5 % of PVGIS/PVsyst at feasibility level, and simple enough to unit-test against hand values.

## R3. Dispatch algorithm (per hour t)

1. `net = load − pv_ac`.
2. **Reserve requirement** `R = reservePctLoad × load + reservePctPV × pv_ac`.
3. **Generator commitment**: the minimum n with `n × setKW ≥ max(0, net − battDischargeAvail) ` *and* `n × setKW + battReserveAvail ≥ load + R` (the battery counts towards reserve only if `battProvidesReserve`). Respect min run time (sets that started less than minRun hours ago stay on) and min stop time (sets that stopped less than minStop hours ago can't restart unless otherwise load would go unserved, which is flagged).
4. **Diesel-off**: n = 0 is allowed if the battery covers `net` and `R` within its power and energy limits.
5. **Loading**: each online set runs at `max(minLoad × setKW, gen_needed / n)`, shared equally.
6. **Battery**: covers `net − gen` (discharge) or absorbs surplus PV and generator min-load excess (charge) within kW limits and SOC bounds. With cycle charging enabled, the generators load up to `ccSetpoint` % and charge the battery while SOC < ccStopSOC.
7. **Curtailment** = surplus that the battery cannot absorb. **Unserved** = load not met.
8. **Fuel** = n × SFC(loading) × loading_kW × 1 h.
- Look-ahead/predictive dispatch is out of scope for v1.

## R4. Multi-year handling

- **Decision**: Simulate year 1 in full. For years 2–N, scale PV by degradation and battery capacity by fade, re-running the full 8760 at years 1, 5, 10, 15, 20 and 25, and interpolating fuel between them. This keeps the cost to about 6 runs rather than 25.
- **Rationale**: Captures the rising fuel use as PV degrades and the battery fades without 25× runtime.

## R5. Sweep

- **Decision**: A user-defined grid (default 10 × 10) over PV kWp and BESS kWh. The objective is minimum NPC or LCOE subject to RE ≥ target and unserved ≤ 0.1 %. It runs year 1 only, then re-runs the multi-year finance for the top 5. Results show as a heat map table, and clicking a cell applies that design.

## R6. Worker design

- `postMessage({type:'run'|'sweep', config, weather, load})` → messages `progress`, `result` and `error`. Cancel uses `worker.terminate()` and respawns. The engine core stays importable in Node for tests.

## R7. Performance estimate

- Each step is about 50 FLOPs, so 8760 steps × 2 (hybrid + baseline) × 6 years is about 5 M operations, under 100 ms in V8. A 100-cell sweep at year 1 only is about 1.75 M steps, roughly 2–5 s. This is well within budget.
