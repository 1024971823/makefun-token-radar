# Token Radar v2.1 — Round 10 audited shrinkage

The sealed DefiLlama snapshot is dated **2026-11-14**: 758 records and 40 house-watchlist slugs. `lib/fit.ts` fits the model; `lib/universe.ts` reviews version representatives; `lib/model.ts` builds ranks and the ledger; `lib/farm.ts` costs eight-step plans. The preserved v1.3 implementation and all Round 9 evidence remain on disk.

## Meaning and limits

```
V = 10^(beta_0 + sum(beta_j*x_j))
p = logistic(alpha_0 + sum(alpha_j*x_j))
implied_value_usd = max(1, round(V*p))
```

`V` estimates recorded circulating market cap conditional on snapshot features. It is a modeling bridge to “value if token recorded”, not observed launch value, FDV, revenue or token-holder cash flow. No named protocol, competitor price or desired board total sets a prediction.

**There are no actual token-launch dates.** The label is 1 if any of `mcap_usd`, `gecko_id`, `symbol` is non-null. Listed age means time tracked, not time awaiting a token. Therefore `p` is a cross-sectional **“token recorded by listed age” proxy**, not a survival model, calibrated future-launch probability or probability of launch within the farm horizon. Selection, missing records and heterogeneous histories remain biases. The horizon changes carry and time, never odds.

**Both evaluation folds were published in Round 9 and are reused for selection in Round 10. Neither is an untouched final test.** Fitted coefficients/defaults for fold predictions still use training observations only, but configuration selection has seen both folds. The 300-configuration exploratory audit has multiple-comparison risk. The exchangeable-category diagnostic extension was motivated after the initial grid failed, and is explicitly adaptive. These results are internal evidence, not independent confirmation or future-launch validation.

## Cohorts and fixed groups

Priced peers require positive recorded cap, positive TVL and token ID. Exclude CEX, exchange-prefixed products, whole-word wrapped/staked/staking names, terminal version aliases and bridge/receipt categories. Token-status observations use the same rules, with the existing watchlist category exception. Categories excluded outside that exception are Bridge, Cross Chain Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC, Staking Pool, Restaking, Stablecoin Wrapper, Anchor BTC and Decentralized BTC.

A token ID contributes one observation: greatest TVL, then lexical slug. Tokenless records group by slug. This cohort is unchanged from Round 9: **84 distinct priced tokens (45 train / 19 fold A / 20 fold B)**; **418 token-status observations, 229 positive (241 / 102 / 75)**. All token IDs stay in one fold.

```
bucket = FNV1a32("split:" + (gecko_id or slug)) % 5
0 = fold B (formerly final test)
1 = fold A (formerly validation)
2,3,4 = train
```

Training supplies category levels and missing-age median for each fit. Missing growth is zero. Unknown categories receive zero category effect. Board centers use full-cohort refits after model selection; displayed evaluation metrics use train-only fits. Newly ranked version products do not enter the model cohorts: a version's TVL paired with its parent's entire token cap is not a defensible priced target.

## Features and fitting

| Term | Feature |
| --- | --- |
| Size | log10(max(1, TVL)/$100M) |
| Age | ln(1 + listed UTC age days/365) |
| Growth | tanh(change_7d/50) |
| Chains | ln(1 + distinct chain count) |
| Size² / age² | Square of the respective transformed feature |
| Category | Training-category indicators |
| Placebo | FNV1a32("placebo:" + slug)/2^32 − 0.5 |

Value fits log10 recorded market cap with Huber delta **0.5**, slope ridge **0.1**, intercept penalty **0.000001**. The curve is unchanged:

```
log10(V) = 7.141448275998746
           + 0.4670401879769372 * log10(TVL/100000000)
```

Selected logistic odds uses age, growth and **all** training category indicators. Numeric ridge is **0.3**, category ridge **3**, intercept penalty **0.000001**. Each category is shrunk toward the common intercept; the former omitted alphabetic reference category no longer receives special treatment. Penalizing all effects resolves the redundant intercept/indicator parameterization. Full coefficients and training levels are visible in Model & validation and `out/data.js`.

Both fits use at most 40 IRLS iterations, stopping at max coefficient change <1e-10. Production uses pivoted Gaussian elimination; independent checking uses Cholesky. Prediction logits are bounded to ±30. Bootstrap refits preserve each head's selected tuning and category encoding.

## Audit choices and two-fold gates

Odds candidates must improve Brier by **at least 1% on each fold**, with AUC nondecreasing on each. Value candidates must improve RMSE by **at least 2% on each**, with median multiplicative miss nonincreasing on each. Survivors are ordered by mean relative error across the two folds, never by board value. Both deterministic hash placebos are actually fitted and rejected, not forced to fail.

- Odds initial grid: age/age+growth/age+category/age+growth+category, each with none/size/chains/age² added; ridge {0.1,0.3,1,3,10}: **80** trials.
- Odds diagnostic grid: exchangeable category effects, age+growth with none/size/age² added; numeric ridge {0.3,1,3}, category ridge {0.3,1,3,10}: **36** trials.
- Value initial grid: size with none/size²; delta {0.25,0.5,1,1000000}, slope ridge {0.01,0.1,1}, with no category or category ridge {0.1,1,3,10}: **120** trials. Delta 1000000 is effectively squared loss on these log caps.
- Value diagnostic grid: exchangeable categories, size with none/size²; delta as above; slope ridge {0.1,1}, category ridge {0.1,1,3,10}: **64** trials.

Exactly **one of 116 odds** trials and **zero of 184 value** trials survive. The declared protocol, adaptive extension, rejected candidates and exact metrics are in `evidence/round10/PROTOCOL.md`, `model-audit.json` and the independent report. The production build recomputes the audit; no selected coefficient or winning price is hardcoded.

RMSE is sqrt(mean(log10(observed/predicted)^2)); median miss is 10^median(abs(log10(observed/predicted))). Brier is mean squared binary probability error. AUC is positive/negative pair ordering with half credit for ties; the independent implementation uses rank sums.

| Train-only prediction | Fold A | Fold B |
| --- | ---: | ---: |
| Round 9 odds Brier | 0.2004693069630574 | 0.21806564313784516 |
| Selected odds Brier | **0.1982463954922724** | **0.21110533919041832** |
| Brier gain | **1.109%** | **3.192%** |
| Round 9 odds AUC | 0.760000 | 0.6592592592592592 |
| Selected odds AUC | **0.7738461538461539** | **0.6844444444444444** |
| Unchanged value RMSE | 0.530646089662374 | 0.9849444367750161 |
| Unchanged median miss | 1.9752021551622256× | 4.023381126100814× |

Odds placebo Brier is **.199499/.212782**, AUC **.771538/.682963**: worse than the selected model on both folds. Value placebo RMSE is **.750140/1.220689**, worse on both folds. Same-fold v1.3 refits only its dollar anchor on the 45 training peers; fold-B RMSE is **1.0487795865** and median miss **4.5788684935×**, versus unchanged v2 **.9849444368 / 4.0233811261×**. This comparison evaluates recorded caps, not `V*p` against future launches (that target is absent).

Segment honesty matters. Young (<365d) observed token-record rates are **29.2%/18.8%**, selected mean proxies **32.2%/28.2%**: no general young-protocol uplift. Large (TVL≥$100M) odds Brier worsens on A from **.232010 to .244294**, improves on B **.212034 to .210439**. Young-segment Brier worsens on B. Overall pooled improvement does not establish per-segment improvement or an individual's launch chance; all age/size/category/bin counts, calibration means, Brier and AUC are displayed. Empty/single-class cells have uninformative AUC and explicit counts.

Large priced peers number only **1 on A / 3 on B**. Median signed log(observed/predicted) is **−.114772 / +.865781**. This supports neither a systematic large-TVL underpricing claim nor a curve uplift on both folds. Details show the nearest six priced peers; all 84 peer prices, held-out or train-only LOO predictions and multiplicative misses remain inspectable.

Two diagnostic receipt-cohort expansions are also rejected (`cohort-audit.json`): staking/receipt categories add four priced tokens; liquid-staking/restaking adds eleven. Neither improves both folds on identical original targets or the expanded targets. No excluded cohort is admitted merely to increase sample size or total value. Receipt/custody parentage remains unresolved without better source fields.

## Residual bands: coverage repaired, no guarantee

Round 9 used asymmetric validation residual quantiles and covered only **2/20** fold-B caps in P25–P75 and **8/20** in P10–P90. Round 10 uses training-only leave-one-out absolute log errors. For n=45 scores, radius at nominal coverage c is sorted score **ceil((n+1)c)** (one-based, capped at n). The two radii are .6241962039815948 and 1.133028698982646.

```
quantiles = [-1.133028698982646, -.6241962039815948,
              .6241962039815948, 1.133028698982646]
endpoint = max(1, round(V*p*10^quantile))
```

The same training-derived widths are used on the board; the diagnostic full-cohort LOO widths are not substituted. This widens endpoints without raising central values. Widths use neither fold's target prices.

| Empirical cap-residual coverage | Old A | New A | Old B | New B |
| --- | ---: | ---: | ---: | ---: |
| P25–P75 label (nominal central 50%) | 9/19 | **14/19 (73.7%)** | 2/20 | **10/20 (50%)** |
| P10–P90 label (nominal central 80%) | 15/19 | **18/19 (94.7%)** | 8/20 | **17/20 (85%)** |

**Validation overcoverage remains.** The interval score penalizing width and misses worsens on A (**1.179→1.535 central; 1.544→2.391 wide**), improves on B (**2.956→2.469; 5.412→3.546**). Old A coverage was in-sample for the old width calibration; it is not a fair held-out comparison. The replacement addresses severe B undercoverage using training-only widths, not a claim of universal interval-score dominance.

These are still **uncalibrated residual bands**: LOO scores are dependent, folds are reused, centers refit on all records for display, and implied bands fix odds and omit odds uncertainty. Finite-sample order statistics do not make this procedure a guaranteed conformal or future-price interval. Original caveats remain until new independent coverage evidence exists.

Ranks use **128 fixed-selection pairs bootstrap** refits with Xorshift32 seed **20261211**, sampling value then odds observations with replacement per replicate. Sort implied products, tie by lexical slug; display floor(P10 rank)–ceil(P90 rank) within 1..N. This measures conditional rank stability, not calibrated confidence; configuration/universe selection uncertainty is omitted.

## Ledger and nine new version representatives

**758 = 198 ranked + 416 token-recorded + 144 excluded.** Ranked rows are **40 watchlist + 138 below-floor early + 20 above-floor off-list**. All 40 watchlist slugs remain covered. Off-list and version representatives are provisional; 27 unique rows have `parentage_unresolved=true` (the 20 and 9 sets overlap by 2). Watchlist membership itself is not proof of independent parentage.

Round 9's blanket version-name exclusion confused a label with an observed duplicate. New version-family review strips terminal `-vN` and `-protocol`, then checks exact/prefix snapshot families. Admit a single greatest-TVL version (lexical tie-break) only if no other nonversion family representative or recorded-token sibling exists and remaining eligibility checks pass. Never sum two versions. The rule is generic, with no protocol-specific manual price or name override.

| Added representative | Implied USD |
| --- | ---: |
| RocketSwap Anubis V2 | 9,379,124 |
| Aera V3 | 6,540,988 |
| Rysk V12 | 4,186,985 |
| BulbaSwap V3 | 3,082,349 |
| PotatoSwap V2 | 3,060,428 |
| BDEX V3 | 2,991,459 |
| Privacy Pools V1 | 2,731,327 |
| Royco V2 | 1,687,912 |
| Metric V1 | 1,040,085 |

Aera V2 remains excluded in favor of V3. Bucket Protocol V2 remains excluded because Bucket CDP is already represented. All original 153 exclusions and all off-list records have row-level review in `composition-audit.json`. CEX, known exchange products, bridge/wrapper/receipt categories stay excluded from ranking except established watchlist overrides. Token-recorded classification takes priority over exclusion reasons, avoiding double counting. Bybit, Bitfinex, Robinhood, WBTC, Binance staked ETH and Coinbase Bridge remain named exclusions.

The nine rows apply the already tested/frozen value curve and accepted odds fit. Their addition is an eligibility correction, **not improved held-out accuracy or proof of a separate token**. Model cohorts and fold metrics do not change. Full family-level token ownership is unavailable: all nine are explicitly labeled provisional, including below-floor rows, in the board, detail, ledger and exports.

## Valuation change accounting

The same 189 rows change **$769,320,264 → $800,519,477** from the odds change alone (**+$31,199,213**). Nine provisional representatives add **$34,700,657**, giving **$835,220,134**, an **8.566%** increase over Round 9. No value-curve, residual-width, horizon, farm-assumption or named-protocol price uplift is applied. This remains below the reference's approximate $1,056M; the data do not justify forcing that target.

Rank 1 remains **Veda**: **$22,927,301** = round(**$50,018,309.79924565** × **.4583781676017852**). Prior proxy was .41692905874583974 and value $20,854,087. Bootstrap rank **1–2**; central residual band **$5,446,992–$96,504,850**, wide **$1,687,813–$311,445,195**. The broad ranges reflect major uncertainty. `valuation-changes.json` records every old/new row and its shared two-fold evidence or version-eligibility reason. Aggregation mixes possibly overlapping exposures and is not unique industry value.

## Farm economics and fully costed plans

Defaults remain **$10,000 reusable capital, 7.5% drop share, 84 days, 4% annual T-bill and $25/active hour**. All are scenario assumptions, not snapshot fee, allocation, eligibility or return observations.

```
gross_drop = implied_value*drop_share*capital/(snapshot_TVL+capital)
fees = plan.gas_cap_usd + plan.product_fee_cap_usd
net = gross_drop-fees
carry = capital*.04*horizon_days/365
hours = (fixed_minutes+5*ceil(horizon_days/7))/60
net_per_hour = net/hours
```

Farm now requires a nongated, economically applicable workflow, net>carry and net/hour>25. Positive net without both hurdles is Marginal; otherwise Skip. Privacy and Options Vault snapshots cannot establish a deployable yield route and are now research-only **Product review / Skip**. At defaults **62/198** pass both arithmetic hurdles and workflow gate. This changes with sliders; it never promises eligibility or an airdrop.

Break-even share is `(fees+max(carry,25*hours))/(implied_value*capital/(TVL+capital))`; the detail also shows break-even implied value. Sensitivity reports surplus after fees and the larger binding hurdle. A 20% TVL decline, failed withdrawal, worse terms, reserve overrun or failed hurdle triggers review/exit. Pro-rata capture is optimistic; principal losses, tax, supply, eligibility and actual allocation mechanisms are unobserved and excluded.

Every row has eight steps: research; wallet/funding; entry; day-7 probe; weekly monitoring; weekly economics/exit check; unwind/revoke; reconciliation. Each contains cost, principal, time and transaction counts. Mint workflows preserve the **13-call** lifecycle (2 funding+3 entry+3 probe+5 exit), reserve debt tokens for repayment and cap debt below 20% collateral and stricter protocol limits. Nonmint budgets separately reserve withdrawal and restoration calls. Per-call caps are $4 Ethereum, $2 Bitcoin, $1 elsewhere; product reserve $2 ($10 coverage). These are ceilings requiring real quotes. The first snapshot chain is used without claiming it is cheapest. Principal is reusable and separate from fee spend; actual product usage may deploy less than full cap. Unknown minimums, eligibility or lifecycle calls keep execution research-only. UI cap/horizon projections update text, time and economics together; exports include scenario assumptions and provisional-parentage fields.

## Dashboard, build and verification

The reference screenshots informed evidence order, not copied prices or code. Cover cards show both-fold error, band coverage, odds Brier/AUC, trial counts/placebo rejection, farm count and watchlist. The cover explains rejection of large-value uplifts and reused-fold selection, and shows the 758-record accounting bar and actual integrity strip. The model page exposes every candidate, all coefficients, segment/category reliability and peer misses. Rows retain global ranks, bootstrap ranges, odds bars, conditional value, residual bands, verdict/net/hour. Plan-cap/drop-share/horizon sliders, sorting, combined filters, CSV/JSON exports and details remain present.

The frontend recalculates integer values from coefficients, checks 1..N ranks, totals, FNV checksum, watchlist/ledger coverage, visible table rows and independent `board.json` equality/SHA-256. Failed/unavailable reads remain visibly failed/pending. Details join the value bridge, nearest peers, fitted scatter, economics/sensitivity/break-evens and eight-step plan. Source including generated `model-audit.js` must stay **<64,000 bytes**.

Build: `node main.ts --input /home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json --output out`. The unchanged vendor `buildDossier` generates the dossier. `node scripts/check.mjs` validates submission constraints. `node scripts/model-check.mjs` independently reconstructs raw cohorts, all 300 candidates, two-fold gates, Cholesky coefficients, rank-sum AUC, segment calibration, training LOO bands, peer predictions, all values, version flags and 128 bootstrap ranges. It also exercises actual frontend arithmetic/templates, scenario economics, filters/sorts and plan budgets without claiming browser rendering. `node scripts/determinism-check.mjs` compares two initially empty output trees byte by byte. Final logs, hashes and metrics live in `evidence/round10/` and final outcomes in `ROUND10-STATUS.md`.

No `capture.mjs`, git commit, vendor edit, screenshot or proof modification is authorized here. Protected hashes are those captured on entry to Round 10; incoming coordinator screenshots/proof already differed from the Round 9 hashes. Existing PNGs are stale relative to this build and require coordinator recapture. The real browser attempt uses no screenshots; its result is recorded separately and is never replaced with a DOM-free pass claim.
