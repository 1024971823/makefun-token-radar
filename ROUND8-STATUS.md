# Round 8 status

## Outcome

Selected **criterion 3: farm-plan realism**, specifically the underbudgeted collateral/debt lifecycle in **11 plans** (nine CDP and two Dual-Token Stablecoin records). Implemented named transaction allowances, matching stage costs and active time, a debt-safe withdrawal probe, and an inspectable action budget in each affected detail view.

The production value model remains **radar-v1.3**. All **171 ranks and valuations** match the start-of-round baseline, with **40/40 watchlist coverage**. Rank 1 remains **Steakhouse Financial at $45,099,022**. The other **160 complete board rows**, including their plans, are byte-identical after JSON serialization. No refit was attempted or rerun.

## Audit and choice

| Judge criterion | Finding |
| --- | --- |
| 3 — Concrete farm steps, costs and time | All rows already had six costed/timed steps, but the mint workflow allowed only seven gas actions. Its arithmetic was internally consistent while omitting allowances for separate collateral funding and the full authorization/repayment/release sequence. This is the selected, measurable defect. |
| 4 — Sort/filter/readability/details | Existing combined search/category/network/scope filters, sortable columns, preserved global ranks and all 171 detail routes work in the frontend logic checks. The selected change adds an expandable action budget to the 11 mint details. |
| 5 — Palette/spacing/type | The existing navy/teal palette, card spacing, typography and responsive layout are consistent in the source. New styles are scoped to the action budget and reuse those tokens. No fresh browser render or screenshot claim is made. |

Criterion 2's remaining limitations are the already documented heterogeneous peer rights, missing economic inputs and the conservative universe boundary. The snapshot cannot resolve those facts. Round 7's rejected robust refit and existing seven-bin calibration display were retained; no valuation or calibration code changed.

## Defined metric and measured improvement

**Metric:** the number of the 11 mint plans whose emitted stage allowances and gas reserve cover a conservative unbatched collateral/debt lifecycle, with the emitted costs and active minutes also reconciling. The independent checklist reserves two funding calls, three setup calls, three probe calls and five exit calls. It includes conditional authorizations and both funding transfers; it does **not** assert that every deployment actually requires 13 onchain transactions.

Measured from the actual sealed-snapshot baseline and rebuilt `board.json`:

| Measurement | Before | After |
| --- | ---: | ---: |
| Fully budgeted mint plans | 0/11 (0%) | 11/11 (100%) |
| Funding / setup / probe / exit allowances per plan | 1 / 2 / 1 / 3 | 2 / 3 / 3 / 5 |
| Allocated calls across the 11 separate plans | 77/143 | 143/143 |
| Summed gas-reserve shortfall against that path | $108 | $0 |
| Summed gas reserves | $126 | $234 |
| Typical total spend cap, excluding principal | $9 | $15 |
| Bitcoin / Ethereum total spend caps | $16 / $30 | $28 / $54 |
| Active minutes for a 30-day mint plan | 95 | 120 |

The improvement removes an understated budget; the increased reserves are **not fee savings or live quotes**. Existing per-action ceilings remain $4 on Ethereum, $2 on Bitcoin and $1 elsewhere, with one shared $2 product-fee cap. Unused authorizations or batched calls leave reserve unspent. Actual assets, minimums, wallet flows, fees and safe exit routes still require verification before funding. If they do not fit, the plan explicitly stays research-only at **$0 spend / a 15-minute research pass**.

Reproduce the measured comparison in this workspace:

```sh
node scripts/plan-audit.mjs /tmp/token-radar-round8-4i0l4yj2/baseline/out/board.json
```

Without an argument, the audit reports current coverage. It parses the emitted plan strings, independently checks the lifecycle allowance, and reconciles stage gas and time. The original baseline board SHA-256 is `e471e68d5836dae45744583d95c017506f2d0a306df92eb9ee2c407f5aafaeeb`.

## Changes

- `lib/model.ts`: Added `MINT_STAGES` and optional transaction-budget metadata. `planBudget` derives mint gas and active time from the named stages. `workflowFor` and `farmSteps` now specify at most $40 collateral and $8 debt, retaining minted tokens for repayment, a 25% partial repayment, a conditional $5 collateral release that preserves both the 20% debt limit and the protocol's stricter limit, final repayment including fees, and authorization cleanup where applicable. The actual collateral/debt path and every stage's minimums must be verified first. Thirty-/45-/60-day schedules now allow 120/130/140 active minutes, plus settlement/queues.
- `dashboard/app.js` and `dashboard/app.css`: Added `transactionBudget`, an accessible native disclosure with every funded action, stage count, gas cap and active minutes, plus the research-only fallback. Styles reuse the existing palette and wrap long action text.
- `scripts/plan-audit.mjs`: New reproducible before/after measurement using emitted plan costs and times, rather than importing the production action schedule.
- `scripts/model-check.mjs`: Added independent lifecycle coverage, ledger/text cost and time reconciliation, frontend detail assertions, and a negative regression: reverting to the old allowances must fail even when their smaller totals still add up. All existing valuation, peer-distribution, filter, sort, route and detail checks remain.
- `MODEL.md`: Documented the corrected debt lifecycle, conditional call allowances, active-time arithmetic, measured result and limitations.
- `ROUND8-STATUS.md`: This report.

## Verification

- **`node scripts/check.mjs`: PASS.** 171 unique rows, exact ranks 1–171, descending positive whole-dollar values, 40/40 watchlist coverage, six valid farm strings per row, offline dashboard limits, valid copied PNGs and exact dossier reproduction. The gate script itself is unchanged this round.
- **`node scripts/model-check.mjs`: PASS.** All 171 values recompute; 84 distinct-token peers and their histogram/influence checks pass; all 11 corrected budgets reconcile; reverting their allowances is rejected; all detail templates, combined filters, sorting, empty state and trading-token separation pass.
- **Two clean builds: PASS, byte-identical.** Built into initially absent `/tmp/token-radar-round8-4i0l4yj2/build-a` and `build-b`; `diff -qr` exits 0. SHA-256 comparison confirms all **10 output files** match each other and `out/`, including board, data, source, dossier and copied screenshots.
- **Baseline invariants: PASS.** Every non-plan field in all 171 rows is unchanged. Only the 11 mint plans changed. The valuation/calibration source before the farm-plan section and the selection/build code after it are byte-identical to the baseline.
- **Frontend baseline comparison: PASS.** Only the 11 mint detail templates change. Rank-1 detail, the other 159 unaffected details, and the combined Risk Curators / Base / watchlist view produce byte-identical HTML. This is DOM-free logic evidence.
- **Size limits: PASS.** Dashboard source is **61,952 bytes**, below 64,000 and 65,536 bytes; dossier is **991,302 bytes**. Generated board SHA-256: `41b6080edc2b7fa316a3e03608c17d8f3327456fbe18f79823d7f9dc9908ef0f`.
- **Protected files: unchanged.** Start-of-round SHA-256 hashes match for all three root screenshots, `screenshots-proof.json`, `scripts/check.mjs`, `main.ts`, `dashboard/index.html` and the vendor dossier builder. No capture script or git commit was run. Prior-round workspace changes were preserved.

The standard gate still prints **UNVERIFIED** for the existing stale screenshot provenance (`board.json`, `data.js`, `dashboard/app.css`, `dashboard/app.js`). The PNGs and proof were intentionally left untouched as instructed. A coordinator must refresh that evidence separately before submission; this round does not claim current screenshot provenance.

The baseline, protected-file manifest, clean builds and verification hashes remain under `/tmp/token-radar-round8-4i0l4yj2/`.
