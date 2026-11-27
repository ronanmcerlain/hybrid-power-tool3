# Data Model: 003 SS Feasibility Report

## DocumentDetails (Configuration v5, `docDetails`)

| Field | Type | Default / rule |
|---|---|---|
| `docNumber` | string | `PD####-STN-ELE-RPT-001`, validated (R5) |
| `title` | string | "Hybrid Power Feasibility Study" |
| `subtitle` | string | `<site> – PV / BESS / thermal hybrid` |
| `client`, `site` | string | from projectInfo / site |
| `revision` | string | `A` (drafts letters, issued numbers 0, 1…) |
| `status` | enum | `Draft` \| `Issued for Review` \| `Issued for Use` |
| `date` | DD/MM/YY | today |
| `preparedBy`, `checkedBy`, `approvedBy` | initials | approvals: Ronan McErlain / Wes |
| `revisionHistory` | [{rev, date, description, by, chk, app}] | a row is added on each export with a new rev |
| `costAccuracyClass` | string | Quick: "Class 5 (±30–50 %)", Detailed: "Class 4 (±20–30 %)" |
| `controllerBasis` | string | "ComAp IG500 G2" |

`projectInfo` from 001 maps into these fields on migration (v4 → v5).

## ReportModel (intermediate, testable)

`{ meta: DocumentDetails & {mode}, sections: [{id, title, blocks:[{kind:'p'|'table'|'kv'|'figure'|'note'|'bullets', …}]}], figures: [{id, caption, render: () => ChartSpec}] }`

Section builders return blocks, and `buildReport` maps blocks to `ssDocx` calls. Tests
assert on the ReportModel (content), and separately on the generated docx (branding).
