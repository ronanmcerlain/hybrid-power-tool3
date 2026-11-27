# Research: 001 Engine Fix-Up

## R1. Effective PR loss chain (FR-003)

- **Decision (as built)**: `PR = prBase × (1 − soiling) × (1 − mismatch) × η_inv × f_temp`, with tracking applied as a separate yield multiplier. `prBase` (default 0.93) covers the losses not itemised (DC/AC cabling, availability, LID, near shading). The default effective PR for Perth is 78.6 % (v2.1 used 82 %).
- **Rationale**: Each loss is explicit and editable, with no double counting.
- **Alternatives rejected**: Applying the new losses on top of 0.82 double-counts. A full PVsyst-style loss tree is too heavy for Quick mode.

## R2. Temperature derate without hourly weather

- **Decision**: `T_cell = T_amb_daytime_mean + (NOCT − 20)/800 × G_avg_daytime`, with NOCT = 45 °C. `f_temp = 1 + γ × (T_cell − 25)`, where γ is the PV type's temperature coefficient (%/°C ÷ 100). A monthly daytime ambient mean is added to each preset location record (source: BoM climate statistics, recorded in `locations.js`).
- **Rationale**: This is the standard NOCT method and is adequate for monthly-average Quick mode. Spec 002 replaces it with hourly temperatures.

## R3. Battery cycles in Quick mode (FR-005)

- **Decision**: Equivalent full cycles/yr ≈ (annual battery discharge energy) ÷ (usable capacity). Annual discharge is estimated from the 4-season preview (mean daily discharge × 365). Replacement year = min(calendar life, ⌊rated cycles ÷ cycles per yr⌋), repeating through the project life. Capacity fade uses the battery type's degradation %/yr.
- **Rationale**: Uses data the engine already produces. Spec 002 refines it with the 8760 count.

## R4. Thermal-only baseline (FR-006)

- **Decision**: Thermal-only fleet = the same fleet as the hybrid (auto: one set at peak × (1 + reserve)). CAPEX includes the same EPC %. LF_base = average load ÷ online capacity. SFC_base = interpSFC(curve, LF_base). CAPEX uses the same $/kW. Maintenance uses the same $/kW/yr or hours basis. New inputs `baselineCapexFactor` and `baselineMaintFactor` default to 1.0.
- **Rationale**: Principle II. The old ×1.1/×1.5 factors had no documented basis.

## R5. Hours-based generator maintenance (FR-007)

- **Decision**: Annual maintenance = run hours ÷ serviceInterval × minorServiceCost + run hours ÷ overhaulInterval × majorServiceCost. The user picks "$/kW/yr" or "hours-based". Run hours = generator energy ÷ (capacity × LF).

## R6. Min load flag in Quick mode (FR-008)

- **Decision**: If the generator LF falls below the min load %, warn, and report the energy that would need to be curtailed: (minLoad × capacity × run hours) − generator energy.

## R7. Share link size (FR-010)

- **Decision**: Share the full config as JSON → deflate (native `CompressionStream`) → base64url in `#cfg=` (a hash, not a query, so it is never sent to a server). If the result exceeds 8,000 characters, show a notice and offer Export file instead. Older `?config=` links are still read.
- **Alternatives rejected**: Adding the lz-string dependency. The native API is enough for modern browsers.

## R8. Test framework

- **Decision**: Vitest, which shares Vite config, is fast and uses ESM natively. Reference tolerances are ±0.5 % on energy/fuel, ±1 % on financials and ±1 kW/kWh on sizes.

## R9. Decisions made during implementation (for review)

- $/kW/yr maintenance is pro-rated by generator running hours (the class rate is treated as continuous duty). Use the hours basis for service-interval costing.
- Fixed site costs (site management, spares, monitoring, etc.) are $/month and incremental to the hybrid only (as in v2.1).
- Min-load excess: if the generators may charge the battery, the excess is stored and fuel is based on load energy. Otherwise it is dumped and the fuel is burnt.
- Generator running hours are estimated from the representative-day dispatch.
