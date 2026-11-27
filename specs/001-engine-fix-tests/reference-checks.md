# Reference Case Hand Checks (T030)

**Status**: Awaiting sign-off by Ronan McErlain / Wes. When a case has been checked, fill
`checkedBy`/`checkedDate` in its fixture (`tests/reference/fixtures/*.json`).

Engine outputs below come from commit `001-engine-fix-tests`. `legacy` values in each fixture
are the v2.1 results for the same inputs, kept for comparison only.

## flat500-baseline: SC-002 (checked by calculation ✔)

Flat 500 kW, 0 % renewable, one manual 600 kW set, no battery. Medium diesel curve
`[0.3148, 0.2775, 0.255, 0.2475, 0.24]` L/kWh at 20/40/60/80/100 %.

| Item | Hand calculation | Engine |
|---|---|---|
| Load factor | 500 / 600 = 83.3 % | 83.3 % |
| SFC | 0.2475 + (0.24 − 0.2475) × (83.3 − 80)/20 = 0.24625 L/kWh | 0.246 |
| Annual fuel | 500 × 8760 × 0.24625 = **1,078,575 L** | 1,078,575 L |
| CAPEX | 600 × $450 × 1.12 (EPC) = $302,400, for both cases | $302,400 / $302,400 |
| NPV savings | identical systems → $0 | $0 |

## perth-commercial: to check

Default inputs: commercial profile (avg 488 kW, peak 800 kW), 70 % RE, Mono PERC fixed tilt,
LFP 4 h, Medium diesel auto-sized.

| Item | Engine | What to check |
|---|---|---|
| Effective PR | 0.93 × 0.97 × 0.98 × 0.965 × 0.921 (temp) = 78.6 % | Temp factor uses BoM mean max + 21.9 °C (NOCT, 700 W/m²) |
| Specific yield | 1,631 kWh/kWp/yr | Compare with PVGIS Perth fixed-tilt (~1,600–1,700 at similar losses) |
| PV | 1,833 kWp | 0.70 × 4,270,500 / 1,631 |
| Generator | 880 kW (800 × 1.10) | Auto-size = peak + 10 % reserve |
| Hybrid running LF / SFC | 30.0 % (held at min load) / 0.296 L/kWh | ~5,000 run h/yr from the representative days |
| Thermal-only LF / SFC | 55.4 % / 0.260 L/kWh | 488 / 880 |
| Hybrid fuel | 379,413 L/yr | 1,281,150 kWh × 0.296 |
| Thermal-only fuel | 1,111,088 L/yr | 4,270,500 kWh × 0.260 |
| Battery | 396 cycles/yr; replaced yr 10 and 20 | LFP 2 %/yr fade reaches 80 % at 10 yr (limits before the 12-yr calendar life) |

## karratha-mining: to check

Mining camp profile, 50 % RE, single-axis tracker, 5 % soiling, hours-based maintenance, $2.20/L.

| Item | Engine | Note |
|---|---|---|
| Specific yield | 1,480 kWh/kWp/yr | **Known low.** Karratha has no irradiance table, so the v2.1 latitude estimate is used (≈ 4.4 PSH vs ~6 actual). Spec 002 fixes this with PVGIS TMY data. Expect PV to be oversized for this site until then. |
| Hybrid maintenance (hours basis) | $49,640 / yr | 6,205 run h ÷ 500 h × $2,500 + 6,205 ÷ 15,000 × $45,000 |
| Thermal-only maintenance | $70,080 / yr | 8,760 h on the same basis |

## Behaviour changes vs v2.1 (why the legacy numbers differ)

1. PR now itemises soiling, mismatch, inverter and temperature. The default base PR is 0.93 (was a single 0.82).
2. Thermal-only uses its own load factor and SFC. v2.1 used the hybrid's (worse) SFC, which overstated thermal-only fuel by ~20 %.
3. Thermal-only CAPEX and maintenance factors default to 1.0 (v2.1 used hidden ×1.1 and ×1.5), and thermal-only CAPEX now carries the same EPC %.
4. **v2.1 NPV had the wrong sign** (the "NPV Savings" showed negative when the hybrid was cheaper). This is fixed.
5. LCOE is now levelised (discounted). v2.1 divided undiscounted totals.
6. The generator auto-size is peak × (1 + spinning reserve) (was peak × 1.2).
7. Fixed site costs labelled $/month are now ×12 (v2.1 added them as $/yr).
8. Battery replacement follows cycle, calendar and fade limits and repeats (v2.1 replaced once in a fixed year).
9. Generator maintenance at a $/kW/yr rate is pro-rated by running hours (an assumption for review; switch to the hours basis for service-interval costing).
10. The monthly CO₂ chart uses the engine's figures (v2.1 used hard-coded factors).
