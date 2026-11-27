# Research: 003 SS Feasibility Report

## R1. Word generation in the browser

- **Decision**: `docx` v9 `Packer.toBlob()` in the browser, triggered from Export and lazy-loaded with `import()`. Port `ss_docx.js` by replacing `fs.readFileSync` asset loading with `fetch('/brand/…').arrayBuffer()` (preloaded before build) and `require` with ESM imports. Keep the token tables (`C`, `F`, `PAGE`, `MARGIN`, `CONTACT`) byte-identical to the skill's helper, and add a test that diffs the token block against a copied reference, so drift is caught when the skill changes.
- **Rationale**: Gives the same look as FDs and other SS documents, using a proven helper.

## R2. Fonts

- **Decision**: Name the fonts as `ss_docx.js` does. They aren't embedded (Avenir is licensed). On SS machines with the fonts installed, Word renders them. Elsewhere Word substitutes, which is acceptable for an editable draft. Issue PDFs from Word on an SS machine (spec FR-001).

## R3. Charts

- **Decision**: Render each chart component into a hidden 1600 × 900 container with the SS palette (293C blue tints for the primary series, 877C greys for secondary, plus dashes or patterns for greyscale), serialise the SVG, draw it to a canvas at 2× and embed it as PNG at 16 cm width (≈ 250 dpi). Every chart gets a caption ("Figure n – …") and axis titles with units.
- **Alternatives**: SVG embedding in docx is supported only in newer Word builds with a fallback PNG, so it isn't worth the complexity.

## R4. SS series palette for charts (from SIL-COM-PLN-003 tints)

| Series | Colour | Greyscale aid |
|---|---|---|
| Load | #3D3D3D line | solid |
| PV | #003DA5 | solid fill |
| Battery discharge | #809ED2 | hatched |
| Generator(s) | #8A8D8F (sets: #A1A4A5, #C5C6C7) | dotted outline |
| Curtailed | #CCD8ED | light fill |
| SOC | #3364B7 line | dashed |

## R5. Document number

- **Decision**: Validate against `^((PD|EN)\d{4}|SS)-[A-Z0-9]{2,5}-(GNL|ELE|MEC|CIV|CTL|HSE)-[A-Z]{2,3}-\d{3}$` (PDS-ENG-007). The default suggestion is `PD####-STN-ELE-RPT-001`. A mismatch shows a warning but does not block a Draft. Issued for Use is blocked until the number is valid and P/C/A initials are present. The filename is `<number>_<rev>.docx`. Dates use the DD/MM/YY format.

## R6. Section content sources

Each section builder takes `(results, config, docDetails)` and returns docx paragraphs and tables. The method notes appendix reuses `docs/method-dispatch.md` (from 002) and the engine doc comments (from 001), so the report and the code describe the same method.

## R7. Stale results

- **Decision**: Hash the Configuration when results are produced. If the hash differs at Export time, block the export with the message "Inputs changed since last run – re-run before export".
