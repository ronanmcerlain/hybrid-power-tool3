# Hybrid Power System Sizing

A Silverstone web tool for sizing solar PV + battery + thermal generation hybrid systems
for remote Australian sites. It is a static React/Vite app hosted on GitHub Pages.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173/hybrid-power-tool3/
npm test             # unit tests + reference cases (Vitest)
npm run deploy       # tests, build, publish to GitHub Pages
```

## Layout

```text
src/engine/          Calculation engine: pure JS, no React/DOM, fully tested
  index.js           runQuick(config) → results; method summary at the top
  config.js          schema v3: defaultConfig, migrateConfig, validateConfig
  solar.js           irradiance, NOCT temperature derate, PR loss chain
  thermal.js         SFC curves, fleet sizing, min load, maintenance
  battery.js         cycles, life (cycle / calendar / fade), replacements
  seasonal.js        representative-day dispatch preview
  finance.js         cash flows, NPV, levelised LCOE, simple payback
  data/              equipment and site tables (each with its source)
src/state/           save to browser, share link (#cfg=), export/import .json
src/App.jsx          UI only: edits the config, calls the engine, renders results
tests/               engine, state and reference-case tests
specs/               Spec Kit specifications, plans and tasks
.specify/memory/constitution.md   project ground rules
```

## Method (Quick mode)

1. The 24-h load profile × scale is repeated every day.
2. PV is sized so annual AC yield = renewable target × annual load. Yield = monthly
   irradiation × PR, where PR = base × (1 − soiling) × (1 − mismatch) × η_inverter × temperature
   factor (NOCT method), × tracking gain.
3. Battery = storage hours × average load / DoD. Power = min(C-rate × energy, peak + reserve).
4. Generators: auto = one set at peak × (1 + spinning reserve), or manual qty × size.
5. A representative-day dispatch (Jan/Apr/Jul/Oct) gives generator running hours, battery
   cycling and min-load effects.
6. Fuel = generator energy × SFC at the running load factor (never below min load). The
   thermal-only case uses the same fleet, rules and rates at its own load factor.
7. Life-cycle costs: inflation on O&M and replacements, escalation on fuel, PV degradation
   made up by the generators, and battery replacement at the first of cycle, calendar or
   fade-to-80 % limits. NPV and LCOE are discounted; payback is simple.

Every input changes a result (`tests/engine/inputs-wired.test.js`). The exception is longitude,
which is reserved for hourly weather in Detailed mode (spec 002).

## Reference cases

`tests/reference/fixtures/*.json` hold three hand-checkable cases. After an intended method
change, run `npm run ref:capture -- <name>`, re-check the case by hand, and record who checked
it. See `specs/001-engine-fix-tests/reference-checks.md`.
