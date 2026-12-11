# Token Radar v2.0 — value × token-record proxy

Round 9 uses only the sealed DefiLlama snapshot dated **2026-11-14**: 758 protocol records and 40 house-watchlist slugs. `lib/fit.ts` fits the model, `lib/model.ts` produces ranks and the protocol ledger, and `lib/farm.ts` produces eight-step plans and scenario economics. The previous model remains in `lib/legacy-v13.ts`.

## What the number means

```
V = 10^(beta_0 + sum(beta_j * x_j))
p = 1 / (1 + exp(-[alpha_0 + sum(alpha_j * x_j)]))
implied_value_usd = max(1, round(V * p))
```

`V` fits observed circulating market caps of distinct recorded-token peers, conditional on snapshot features. Calling it “value if token recorded” is a modeling bridge, not evidence of a future launch valuation, FDV, revenue or token-holder cash flow. No name, identity or manual price override sets a valuation.

**The snapshot has no actual token launch dates.** `listed_at` is the protocol's tracking date. The binary response is 1 when any of `mcap_usd`, `gecko_id` or `symbol` is non-null. Therefore `p` is a cross-sectional **“token recorded by listed age” proxy**, conditional on age and accepted features. It is not a survival model, future launch probability, or probability of launch within the farm horizon. Missing token records, listing selection and heterogeneous token histories remain biases. No launch dates, reward allocations or fee observations are invented to satisfy the requested time-to-launch fit. The horizon control changes carry and active time, never `p`.

## Cohorts and fixed split

Value observations require positive TVL, positive recorded market cap and a token ID. Exclude CEX, version aliases, whole-word wrapped/staked/staking names, exchange-prefixed products and the bridge/receipt categories listed below. Odds observations use the same product exclusions, with watchlist eligibility overriding category exclusion only for house members. A shared token ID contributes one record: greatest TVL wins, then lexical slug. Tokenless records group by slug.

```
group = gecko_id or slug
bucket = FNV1a32("split:" + group) modulo 5
0 = final test; 1 = validation; 2,3,4 = train
```

There is no split search. Value has **84** distinct priced tokens: **45 train / 19 validation / 20 test**. Odds has **418** records, **229 positive**: **241 train / 102 validation / 75 test**. Shared token groups never cross folds. The value and odds cohorts differ because token presence does not require a usable price.

Training alone sets category levels and the missing-age median for every candidate fit. Validation chooses terms. Test results are reported after selection and are never used to keep terms. After selection, fits on all eligible observations supply board predictions; those full-data predictions are not the reported holdout metrics.

## Features, estimation and retention

| Term | Feature |
| --- | --- |
| Intercept | 1 |
| Size | log10(max(1, TVL) / 100,000,000) |
| Age | ln(1 + listed_age_days / 365) |
| Growth | tanh(change_7d / 50) |
| Chains | ln(1 + distinct chain count) |
| Category | Training category indicators, first alphabetical level omitted |
| Placebo | FNV1a32("placebo:" + slug) / 2^32 − 0.5 |

Age is whole nonnegative UTC days. Missing age uses the training median, missing growth uses 0, and null category uses `Other`. Unknown categories have zero category indicators. The placebo has no price or token-status input.

Value fits log10 market cap with Huber loss, delta **0.5 log10 units**, slope ridge **0.1**, intercept ridge **0.000001**. Logistic odds uses slope ridge **1** and the same intercept penalty. Both use at most **40 IRLS iterations**, stopping when the largest coefficient change is below 1e-10. Production uses pivoted Gaussian elimination; the independent checker solves the normal equations with Cholesky factorization.

Value starts at intercept only and tests **size, age, growth, chains, category, placebo**, keeping a candidate only if validation RMSE improves by at least **2%**. Odds starts at the base-rate intercept and tests **age, size, growth, chains, category, placebo**, requiring validation Brier improvement of at least **1%** and AUC improvement of at least **0.005**. A rejected candidate is removed before testing the next term. These are exploratory internal-validation gates, not evidence that every accepted signal generalizes.

Value retains **size**. Odds retains **age, growth, category**: **4 of 12** non-intercept candidates survive. Category is one tested feature block, not one scalar parameter; the full odds fit has 43 category levels. Both placebos are rejected. The full-data value curve is:

```
log10(V) = 7.141448275998746
           + 0.4670401879769372 * log10(TVL / 100,000,000)
V / TVL = 10^7.141448275998746 / 100,000,000
          * (TVL / 100,000,000)^(-0.5329598120230628)
```

This is a fitted sublinear size curve, rather than the prior assumed compression curve. The dashboard's Model view exposes the complete fitted coefficient vectors; `out/data.js` contains full source observations, folds and excluded-peer predictions. Generated `model-audit.js` includes compact metrics, coefficients, integrity and rank-1 evidence, retaining one copy of its plan text.

## Validation and final test results

RMSE is `sqrt(mean(log10(observed / predicted)^2))`. Median multiplicative miss is `10^median(abs(log10(observed / predicted)))`. Brier is mean squared binary probability error; AUC counts correctly ordered positive/negative pairs with half credit for ties.

| Value candidate | Kept | Validation RMSE | Test RMSE | Test median miss |
| --- | --- | ---: | ---: | ---: |
| Intercept | baseline | 0.649648 | 0.988660 | 4.209388× |
| + size | yes | 0.530646 | **0.984944** | **4.023381×** |
| + age | no | 0.598080 | 0.975768 | 5.202583× |
| + growth | no | 0.528947 | 1.044649 | 4.687724× |
| + chains | no | 0.654073 | 0.963959 | 2.472357× |
| + category | no | 0.697026 | 1.030707 | 2.142171× |
| + placebo | no | 0.750140 | 1.220689 | 4.693367× |

| Odds candidate | Kept | Validation Brier / AUC | Test Brier / AUC |
| --- | --- | ---: | ---: |
| Intercept | baseline | 0.251341 / 0.500000 | 0.242733 / 0.500000 |
| + age | yes | 0.220361 / 0.720385 | 0.212642 / 0.682222 |
| + size | no | 0.221831 / 0.708462 | 0.204972 / 0.713333 |
| + growth | yes | 0.215642 / 0.750385 | 0.208596 / 0.679259 |
| + chains | no | 0.222043 / 0.719615 | 0.205322 / 0.710370 |
| + category | yes | **0.200469 / 0.760000** | **0.218066 / 0.659259** |
| + placebo | no | 0.201041 / 0.758077 | 0.219336 / 0.665185 |

Each row tests that term on the terms already accepted, not a cumulative addition of every rejected candidate. Category improves validation but worsens final-test odds versus earlier stages; we disclose that weakness and do not use test outcomes to retune. Both placebo failures are observed validation results, not hardcoded forced rejections.

## Comparison with v1.3

The old source is preserved, and `evidence/round9/baseline-v13.json` preserves its prior 171-row ranking. For a fair error comparison, refit only the old dollar anchor on the **same 45 training tokens**, then score the **same 20 untouched test caps** with the original seasoned TVL, shape, momentum and maturity equation. Using the old full-snapshot anchor on test would leak test caps.

| Same final-test target | v1.3 train-only anchor | v2 selected value fit |
| --- | ---: | ---: |
| RMSE, log10 market cap | 1.0487795865 | **0.9849444368** |
| Median multiplicative miss | 4.5788684935× | **4.0233811261×** |

RMSE improves about **6.09%** and median miss about **12.13%**, with large residual error remaining. The v2 odds proxy improves test Brier from **0.2427334241** (training base rate) to **0.2180656431**, about **10.16%**, and AUC from **0.5** to **0.6592592593**. v1.3 has no probability head, so that comparator is a constant fitted base rate, not an invented v1.3 probability. Old Round 7 leave-one-out numbers use a different evaluation and must not be compared directly with this fixed holdout. Neither comparison validates the product `V*p` against future launches: that target is absent.

## Residual bands and bootstrap ranks

Validation residuals from the selected **train-only** value fit set fixed log10 quantiles:

```
P10 = -0.8128161690714704
P25 = -0.5503783877329362
P75 =  0.08736957559929037
P90 =  0.28259353954692495
band endpoint = max(1, round(V * p * 10^residual_quantile))
```

**Coverage is poor.** On 20 final-test caps, P25–P75 contains only **2/20 (10%)**, and P10–P90 only **8/20 (40%)**. These are explicitly **uncalibrated residual bands**, not 50%/80% confidence or future price intervals. The test measures value-fit residual coverage only; displayed implied bands hold odds fixed and omit odds error. Bands are not widened using the test data to manufacture coverage, and validation quantiles are not evidence of full-data refit calibration.

Rank ranges use **128** fixed-selection, full-cohort pairs bootstrap refits. Xorshift32 seed **20261211** samples the value cohort then odds cohort with replacement for each replicate. Predict every candidate, sort descending with lexical slug ties, then show floor(P10 rank) through ceil(P90 rank), bounded to 1..N. These are conditional rank-stability ranges, not calibrated rank confidence intervals; term selection and universe selection are fixed.

## Protocol ledger and selection

Every snapshot record appears once:

**758 = 189 ranked + 416 token-recorded + 153 excluded.**

Ranked = **40 watchlist + 131 eligible below-floor early + 18 eligible above-floor off-list**. Unlike the old board, eligible off-list rows do not disappear when they cross the $50M TVL floor. **Off-list parent/child relationships remain unresolved**, so those 18 are explicitly provisional. A watchlist flag is an input eligibility decision, not proof of independent cash flows.

CEX, exchange-prefixed products, whole-word wrapped/staked/staking names and terminal version aliases are never ranked. Outside the house watchlist also exclude Bridge, Cross Chain Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC, Staking Pool, Restaking, Stablecoin Wrapper, Anchor BTC and Decentralized BTC. Ledger status first uses a ranked match, then recorded-token status, otherwise exclusion; therefore a token-recorded exchange is in the 416 bucket, with no implied rank. The ledger does not claim that all 416 are investable priced peers. Actual largest exclusions include Bybit, Bitfinex, Robinhood, WBTC, Binance staked ETH and Coinbase Bridge; names, TVL and reasons come from snapshot rows and rule matches.

Positive integer implied values sort monotonically with lexical slug ties; global ranks remain 1..N regardless of UI sort/filter. All 40 house slugs are covered. Current total modeled value is **$769,320,264**; this adds heterogeneous, potentially overlapping protocol claims and is not unique industry value.

Current board leader is **Veda**, **$20,854,087** implied = unrounded fitted value **$50,018,309.79924565** × proxy **0.41692905874583974**, rounded once. Its conditional bootstrap rank range is **1–3**; P25–P75 residual band is **$5,872,362–$25,501,208**. None is a token price, FDV or launch promise.

## Farm economics and eight-step plans

Defaults are explicit **scenario assumptions**: $10,000 reusable capital, 7.5% drop share, 84 days, 4% annual T-bill hurdle and $25 per active hour. They are not snapshot-derived observed rates, gas fees or reward allocations. Measurements, fitted metrics and rank values come from the snapshot; assumptions are source-visible and adjustable.

```
gross_drop = implied_value * drop_share * capital / (snapshot_TVL + capital)
fees = plan gas reserve + product fee reserve
net = gross_drop - fees
carry = capital * 0.04 * horizon_days / 365
hours = (fixed active minutes + 5 * ceil(horizon_days / 7)) / 60
net_per_hour = net / hours
```

Farm now requires deployable, non-gated workflow, `net > carry` and `net_per_hour > 25`; Marginal means positive net without both hurdles, otherwise Skip. Gated and nondeployable workflows remain Skip even if arithmetic is positive. At defaults **55/189** clear the assumed hurdles; this count changes with controls and says nothing about eligibility. Principal losses, tax, token supply and actual distribution mechanisms are unobserved and excluded, making pro-rata capture optimistic. Break-even share is `(fees + max(carry, 25*hours)) / (implied_value * capital / (TVL+capital))`; sensitivity shows surplus after fees and whichever hurdle binds. Exit triggers include a 20% snapshot-TVL decline, failed withdrawal, worse terms, reserve overrun or a failed hurdle.

All 189 rows contain eight 20–600-character strings: research; wallet/funding; entry; day-7 accounting/withdrawal or repayment probe; weekly monitoring; weekly economics/exit decision; unwind/revoke; reconciliation. Each includes cost, active minutes and transaction allowance. The first snapshot chain is used, never asserted cheapest. Per-call reserve is $4 Ethereum, $2 Bitcoin, $1 elsewhere, plus a shared $2 product-fee reserve ($10 for coverage). These require current quotes; incompatible product minimums, permissions or exit routes keep the plan research-only.

The 12 collateralized-mint rows preserve the full **13-call** lifecycle: 2 funding, 3 entry, 3 partial-repayment probe, 5 unwind/revoke calls. Minted tokens remain reserved for repayment; debt stays below 20% collateral and stricter product limits. Non-mint plans budget a separate withdrawal and restoration call. LP budgets include both assets' entry/exit allowances. Weekly checks cost time without manufactured volume. The UI projects cap and horizon into plan text/time; `board.json` holds the default plan, and scenario exports label their assumptions separately.

## UI, integrity and verification

The cream/navy dashboard learns the reference's evidence order: six cover cards; full accounting and named exclusions; a computed integrity strip; staged validation tables; then the sortable board and controls. Probability bars are labeled token-record proxies. Details show actual value and odds computations, nearest priced peers with excluded-peer predictions and errors, a fitted scatterplot, economics/sensitivity/break-even/exit triggers and the eight-step plan.

The integrity strip independently recomputes all integer values, 1..N ranks and descending values, total, FNV1a checksum, watchlist coverage and 758-record ledger reconciliation. It compares every visible DOM row with the filtered/sorted source rows, fetches `board.json` and deep-compares all rows, and verifies SHA-256 when Web Crypto is available. Failed or unavailable reads are visibly pending/failed rather than passed. Serve `out/` locally for the fetch check; a browser opening a file URL may block it.

Build with `node main.ts --input /home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json --output out`. `main.ts` enforces a stricter **<64,000 bytes** generated-dashboard limit including `model-audit.js`, copies existing PNGs, and calls the unchanged vendor `buildDossier`.

`node scripts/check.mjs` checks board, strings, coverage, source size, no HTTP links, image format/proof hashes and exact vendor dossier output. `node scripts/model-check.mjs` uses `scripts/independent-fit.mjs`: raw snapshot cohorts, separate Cholesky IRLS, independent rank-sum AUC, every stage/selection/coefficient, holdout/old-model metrics, residual coverage, each held-out peer prediction, all board values and 128 rank refits. It checks split isolation, token deduplication, ledger/checksums, transaction/time/fee budgets and frontend arithmetic/templates/filters. `scripts/browser-check.mjs` checks actual Chromium DOM and interactions without taking screenshots. Repeated clean output builds are compared file by file by `scripts/determinism-check.mjs`; evidence lives under `evidence/round9/`.

Old `scripts/model-stress.mjs` and `scripts/plan-audit.mjs` document the previous model's experiments; they are not the v2 gates. `scripts/capture.mjs` is never run in this round. The screenshot PNGs and `screenshots-proof.json` remain unchanged and depict an earlier UI; stale screenshot content is explicitly UNVERIFIED. The coordinator must recapture them. No fresh visual proof, deployment, contest rank improvement or new public leaderboard result is claimed.
