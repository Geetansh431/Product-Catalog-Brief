---
description: Run every check (type-check, lint, unit tests, E2E, build) and report the results
allowed-tools: Bash(npm run verify), Bash(npm run test:e2e), Bash(npm run build)
---

Run these one after another, even if an earlier one fails:

1. `npm run verify`
2. `npm run test:e2e`
3. `npm run build`

Then report a short table: each command and whether it passed or failed.
For each failure, show the exact error lines, not a summary.

Do not change any code. Only report.
