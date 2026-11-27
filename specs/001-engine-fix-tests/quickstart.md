# Quickstart: 001 Engine Fix-Up

```bash
npm install
npm test            # vitest run, unit + reference cases
npm run test:watch  # while developing
npm run dev         # UI on http://localhost:5173
```

## Add a reference case

1. Build the configuration in the UI and choose **Export project file**.
2. Copy it to `tests/reference/fixtures/<name>.json` under `config`.
3. Run `npm run ref:capture -- <name>` to write the current engine outputs into `expected`.
4. Hand-check the key figures. Fill in `checkedBy` and `checkedDate`, then commit.

## Check that every input is wired

`tests/engine/inputs-wired.test.js` steps through each input in `defaultConfig()`, nudges
it, and asserts that at least one listed output changes. To add a new input, add it to the
test's input map with the outputs it should move.
