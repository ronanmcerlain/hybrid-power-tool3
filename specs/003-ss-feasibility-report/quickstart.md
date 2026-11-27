# Quickstart: 003 SS Feasibility Report

```bash
npm test          # includes report content + brand compliance tests
npm run dev
```

1. Run a study (Quick or Detailed).
2. Open **Document Details**: number (it suggests `PD####-STN-ELE-RPT-001`), revision, status and P/C/A initials.
3. **Export Report** downloads `<docNumber>_<rev>.docx`.
4. Open it in Word on an SS machine. When asked to update fields (the table of contents), click **Yes**.
5. For a PDF, use **File → Save as PDF** in Word, which keeps the real fonts.

To refresh the brand assets after the ss-brand-style skill changes, copy `assets/*` into
`public/brand/` and update the token block in `src/report/ssDocx.js`. The token-drift test
will fail until both match.
