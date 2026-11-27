# Contract: Engine API (`src/engine/index.js`)

All functions are pure and synchronous unless noted. They have no React, DOM or storage access.

```js
defaultConfig(): Configuration                 // schemaVersion 3, all defaults
migrateConfig(raw: object): { config: Configuration, notices: string[] }
validateConfig(c: Configuration): { ok: boolean, errors: {path, message}[] }
runQuick(c: Configuration): Results            // throws EngineError{code} on invalid input
```

Lower-level exports (each unit-tested):

```js
// solar.js
monthlyIrradiance(lat, lon, monthIndex): number         // kWh/m²/day
cellTemperature(tAmbC, gWm2, noctC = 45): number        // °C
effectivePR(pvCfg, pvType, tracking, tCellC): { pr, breakdown }
// thermal.js
buildSfcCurve(model): number[5]                         // at 20/40/60/80/100 %
interpSfc(curve, loadFraction): number                  // unit/kWh, clamps 0.2–1.0
annualMaintenance(basis, params, capacityKW, runHours): number   // $/yr
// battery.js
cyclesPerYear(annualDischargeKWh, usableKWh): number
replacementSchedule(cyclesPerYr, ratedCycles, calendarLifeYr, projectLifeYr): number[]
// finance.js
cashFlows(inputs): { rows[], npvHybrid, npvBaseline, lcoeH, lcoeD, simplePaybackYr }
```

```js
// src/state/projectFile.js (browser-side; thin wrappers over the engine)
saveLocal(config) / loadLocal(): {config, notices} | null
toShareHash(config): Promise<string>  /  fromLocation(location): Promise<{config, notices}|null>
exportFile(config): void  /  importFile(file): Promise<{config, notices}>
```

Error codes: `INVALID_LOAD`, `INVALID_RANGE`, `TARGET_UNACHIEVABLE` (this one is a warning, not thrown).
