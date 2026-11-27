# Contract: Report API

```js
// docNumber.js
validateDocNumber(s): { ok, message }
suggestDocNumber(projectCode = 'PD####'): string

// sections/*.js — pure
build<Section>(results, config, docDetails): Section   // {id, title, blocks}

// buildReport.js
buildReportModel(results, config, docDetails): ReportModel        // pure
renderReport(model, assets, chartRenderer): Promise<Blob>          // docx
exportReport(results, config, docDetails): Promise<void>           // UI entry: checks stale/status gates, downloads <docNumber>_<rev>.docx

// charts.js
renderChartPng(chartSpec, { widthPx: 1600, heightPx: 900, scale: 2 }): Promise<Uint8Array>
```

Gates enforced by `exportReport`:

- Results are stale → error `STALE_RESULTS`
- Status is `Issued for Use` with an invalid number or missing P/C/A → error `ISSUE_GATE`
- Status is `Draft` → a "DRAFT" watermark is added to the header

Brand compliance test (unzips the docx):

- `word/styles.xml` heading fonts = Michroma, body = Avenir Next (tokens from ssDocx)
- Every `w:color`/`w:fill` in the document is from the SS token set
- `word/media` contains the SS logo; no other logos
- Heading text is uppercase in the XML (not just a caps style)
- No string "UEE", "Ultimate Energy" or "comms hut"
