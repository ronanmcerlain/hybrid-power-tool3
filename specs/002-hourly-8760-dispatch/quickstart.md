# Quickstart: 002 8760 Dispatch

```bash
node scripts/build-weather.mjs        # one-off: regenerate public/weather/*.json from PVGIS (needs internet)
npm test                              # includes dispatch invariants + detailed reference cases
npm run dev
```

1. Choose **Detailed** in the mode toggle, then **Run**.
2. Results → **Energy Balance** shows the annual closure, which should be 0.0 %.
3. Results → **Day Viewer**: pick a date, or **Worst day** / **Best day**.
4. **Export 8760 CSV** downloads the hourly results.
5. **Optimise**: set the PV and battery ranges and run the sweep. Click a cell to apply that design.

Custom site: Site Location → Custom → **Upload TMY CSV** (PVGIS "TMY" → CSV export). Without
an upload, the banner names the preset site used and how far away it is.
