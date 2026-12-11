# Token Radar v1.3

Token Radar makes a circulating-market-cap analogue for protocols whose snapshot records no token. It ranks comparable evidence; it does not predict a launch, FDV, token price, reward, or eligibility. Protocol measurements and the calibrated dollar anchor come from the sealed snapshot; curve shape and signal weights are explicit modeling assumptions. No protocol name receives a valuation override.

## Universe and token status

A pre-token record has `mcap_usd`, `gecko_id` and `symbol` all null. Missing market cap by itself is insufficient. All 40 house watchlist entries are included. The board then adds the highest modeled eligible records below the $50M TVL floor, up to a 200-row capacity. This snapshot supplies 131 such records, so the board has 171 rows. There is no padding with product positions just to reach 200.

CEX records, exchange-prefixed products, explicit whole-word wrapped/staked/staking names and terminal version aliases are excluded. Additional Bridge, Cross Chain Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC, Staking Pool, Restaking, Stablecoin Wrapper, Anchor BTC and Decentralized BTC categories are excluded outside the watchlist: the snapshot cannot establish their parent token exposure. The house watchlist resolves eligibility for its own members, including its product-like categories. Recorded-token rows stay in a separate market-reference view with no implied-value ranks.

## Value bridge: calibrate dollars from the snapshot

v1.2 assumed a $40M base value at $50M TVL. v1.3 estimates that anchor from the snapshot's trading-token records. The compression shape remains an explicit modeling assumption:

```
shape(T) = [ln(1 + T / 5,000,000) / ln(11)] ^ 1.30
```

The shape is 1 at $50M of seasoned TVL. It is deliberately sublinear: locked capital is neither revenue nor token-holder cash flow. The $5M scale and 1.30 exponent set the curve's shape, rather than being fitted to a small category cohort.

`calibrateModel` selects positive-TVL, positive-market-cap records with a recorded token ID, excluding CEX, the product categories above, wrapped/staked names, exchange-prefixed names and version aliases. It deduplicates shared `gecko_id` values by greatest protocol TVL; a lexical slug tie-breaker resolves equal TVL. One distinct token contributes one residual. CDP governance-token records are retained: the category alone does not establish that the recorded token is a stablecoin.

```
peer residual = recorded market cap / [shape(seasoned TVL) * momentum]
anchor = median(peer residuals)
```

Normalize peers by current momentum using the same function as candidates, but never by pre-token tracking age: trading-token history does not measure time without a token. Equal weighting and the median limit the effect of extreme multiples; grouping token IDs prevents counting the same token cap repeatedly. We do not clip away high or low market-cap/TVL ratios to obtain a preferred anchor.

For the sealed snapshot:

- 84 distinct-token peers set the anchor to $12,591,589.734769827.
- Interpolated 25th/75th percentile anchors are $4,643,749.076984703 and $44,036,249.43971494.
- The IQR is observed peer dispersion, not a confidence or probability interval. It reflects heterogeneous supply, token rights and business models.
- If fewer than 8 usable peers exist, the model explicitly falls back to a $12M assumed anchor and labels the calibration as a fallback. That branch is not used here.

`model-audit.js` is generated into the dashboard and included whole in the dossier. It contains the model constants and every peer's slug, token ID, category, TVL, seven-day change and recorded market cap, plus the computed rank-1 row with its exact farm plan. The page's `peerAnchor` independently recomputes the median from those inputs.

## Round 7 audit: retain the equation, expose the dispersion

The weakest point is **peer comparability, not single-outlier influence**. The 84 residuals range from $78,772.33 to $12,723,643,451.13; their IQR spans 9.48×. Dividing peers into four current-TVL quartiles of 21 records gives median residual anchors of $26.25M, $13.80M, $11.48M and $10.21M, from smallest to largest TVL. This size pattern and the 25 represented categories show that one global anchor compresses substantial heterogeneity. The snapshot cannot distinguish governance rights, circulating supply effects or whether a recorded token captures the protocol's business. Median robustness does not resolve that uncertainty.

The selection rules above were checked against the full sealed universe. **There are no repeated token IDs in this snapshot**: 84 selected records are already 84 distinct tokens, rather than 84 remaining after observed duplicates were removed. Synthetic smaller-TVL, equal-TVL and larger-TVL duplicates verify that only the largest record survives, with the documented slug tie-breaker. Using the largest record avoids summing potentially overlapping TVL, but cannot establish a token's complete economic footprint. CDP labels alone do not justify treating every token as stablecoin principal, and no token ID or protocol name was selectively removed to improve the anchor.

`node scripts/model-stress.mjs` reproduces the following audit using only the sealed snapshot:

- Delete each peer in turn: the median anchor stays between $12,525,579.25 and $12,657,600.22, or ±0.5243% of baseline.
- Replace each peer's cap, in turn, with $1 and $100 trillion: the anchor changes between −3.28695% and +1.81402%. Increasing an already-extreme high residual also leaves the median unchanged. Symmetrically removing the lowest/highest eight residuals leaves the baseline median exactly unchanged. These are sensitivity results, not accuracy evidence; no outliers were dropped from production calibration.
- Perturb each board record's TVL by ±1%, holding calibration fixed: 342 cases, at most three rank positions of movement among surviving rows. Separately perturb all 758 TVLs by deterministic per-slug amounts within ±1%, recalibrating each time: 100 cases, at most four rank positions among shared rows, at most 40 pair reversals, at least 99.7248% pair agreement, and the same rank-1 protocol every time. The anchor moves by −0.3780% to +0.3692%.
- Evaluate all 210 pre-token records below the $50M floor, including the 79 that eligibility excludes: every score is a positive integer and increasing TVL never lowers the score. The board includes all 131 eligible records. Two eligible records have missing growth, and four have missing listing dates; the documented neutral defaults apply. The other 79 are CEX records, product categories or explicit name/version exclusions, not low-value rows arbitrarily omitted. Seven of the 210 have growth outside the momentum bounds; full positive growth still seasons their TVL. Testing extreme growth verifies bounded momentum and continued capital seasoning; testing tracking age verifies the 0.85–1.15 factor bounds and neutral missing dates.

The audit also identifies a **selection discontinuity**: an eligible non-watchlist record can disappear when perturbed above the floor, since the house watchlist is sealed and additions are selected only below the floor. Current at $49,631,964 demonstrates this in the +1% test; some simultaneous stresses therefore contain 170 rows rather than 171. Values themselves remain smooth. Removing the floor test would also admit 18 existing above-floor non-watchlist records whose missing parentage cannot be resolved from the ten snapshot fields. This audit leaves that conservative boundary in place and reports the limitation instead of silently calling those records independent. The real sealed board remains 171 rows with 40/40 coverage.

There is no demonstrated safe change to the value equation. A robust Theil–Sen fit of the log-shape exponent produces 1.20884 instead of the assumed 1.30. With both the slope and median dollar anchor estimated from the other 83 tokens for each held-out peer, its median absolute log error is 1.19387 versus 1.17919 for the existing curve; mean absolute log error is 1.48451 versus 1.47144. Median multiplicative error worsens from 3.25175× to 3.29984×. That does not justify changing ranks. Sparse category cohorts and size effects likewise do not establish a defensible replacement from this snapshot alone. These comparisons measure fit to heterogeneous recorded caps, not future token values.

**The concrete Round 7 improvement is the calibration explanation**, following the task's fallback: the model page now contains a seven-bin residual-anchor histogram counting all 84 peers, the full residual range, the actual range of leave-one-peer-out medians, and an inspectable list ordered by residual that shows recorded cap separately from implied anchor. Previously it displayed an IQR and an alphabetical list of caps; neither exposed the distribution or influence of the tails. `peerResidual`, `peerDistribution` and `peerCalibrationCard` compute this display from the existing source-visible inputs. The frontend checks independently verify every bin against the model, the quartiles, influence bounds and complete sorted cohort. **No model constant, peer-selection rule, board row, value, rank or farm plan changes; the model remains v1.3.**

## TVL quality: season new capital before valuing it

```
seasoned TVL = current TVL / sqrt(1 + max(change_7d, 0) / 100)
```

For positive growth, the denominator reconstructs the geometric mean of current TVL and TVL implied seven days earlier. For declining TVL, use the lower current stock. A missing change leaves capital unadjusted and momentum neutral. A +4,448% spike retains about 15% of current TVL as seasoned capital. Shift DeFi's $47.60M current TVL therefore contributes about $7.06M to its base, even though its momentum reward is bounded separately.

The capital adjustment uses the full reported positive change, including values outside the momentum cap. Merely clipping a growth bonus would still capitalize a one-week stock spike in full. Conversely, a fall does not receive an artificial boost from averaging with an older, larger stock.

This is a two-observation seasoning assumption, not proof of persistent deposits. TVL may include receipt tokens, overlapping managed positions, offchain assets, or flows with little value capture. Categories do not receive an asserted quality score. Curator/allocator/aggregator overlap is flagged in the detail view; an explicitly assumed 35% capital stress shows its effect. No aggregate board TVL is presented as unique industry capital.

## Momentum and tracking history

```
g = clamp(change_7d or 0, -50, 50)
momentum = 1 + .20 * tanh(g / 20)

age_days = max(0, whole UTC days from listed_at to as_of)
maturity = .85 + .30 * (1 - exp(-age_days / 540))
```

Momentum is symmetric, bounded at approximately 0.802677–1.197323, and saturates before noisy growth can dominate. The raw change remains visible. Age starts at 0.85 and approaches 1.15; unknown age uses neutral 1.00. Listed age is tracking-history evidence while no token is recorded at the snapshot, not proof the protocol operated tokenless for that entire period. No premium is assigned for chain count. Categories and names do not affect the value equation.

```
implied_value_usd = max(1, round(anchor * shape(seasoned TVL) * momentum * maturity))
```

Only the final value rounds to whole dollars; displayed factors are rounded separately. Values sort descending with a lexical slug tie-breaker, then receive ranks exactly 1..N. No random seeds, current timestamps, network responses or runtime prices enter the build.

## Rank-1 plausibility and scenarios

Steakhouse Financial remains rank 1 at $45,099,022, versus v1.2's $155,831,606. Its $2,753,981,495 TVL, -2.1935% weekly change and 543 tracking days yield a $44,322,456 approximate base, 0.9782 momentum and 1.0402 maturity. Its claim is about 1.64% of current TVL. That is a model comparison against observed circulating caps, not an assertion about protocol revenue or future circulating supply.

The detail view recomputes the exact claim, shows its value/current-TVL ratio and distinguishes three scenarios: an assumed 35% reduction in seasoned capital, neutral momentum with the same seasoned capital, and changing only the anchor to the peer IQR. The sensitivity explorer varies anchor, momentum weight, age horizon and retained capital for a selected row. Official values and ranks stay fixed.

## Farm plans: a bounded pilot, not a qualification claim

Each row contains six strings, each with concrete actions, cost and time. Category selects an appropriate workflow: supply-only lending, curated vault, LP, collateralized mint, gated asset, bounded trading, insurance, staking, payments or a general yield test. These are conditional product recipes: the snapshot has no official addresses, supported assets, contracts, account minimums, fees, queues or points. The plan asks readers to verify them rather than fabricating them.

The first listed chain is named; it is not claimed to be the cheapest or largest deployment. Every pilot caps principal at $50 and begins with at most $40. Funding, setup, the day-7 probe, and exit/revocation share six to eight estimated gas units for non-mint workflows. LP plans allow three setup actions (two approvals and a deposit) and three exit/revocation actions; trading and queued-staking plans allow an extra exit action. Collateralized-mint plans use the explicit 13-action reserve below. One unit is a $4 action ceiling on Ethereum, $2 on Bitcoin and $1 elsewhere; these are spend limits that require a fresh quote, not observed gas fees. Product fees share a separate $2 ceiling ($10 for coverage premiums). Typical non-mint totals are $8 on Base or $26 on Ethereum, separate from reusable principal and capital losses. A quote above the plan's cap makes the experiment research-only.

For non-mint workflows the six stages are official-app and risk checks (15 min), wallet and budget preparation (10 min), entry (20 min), a day-7 accounting/withdrawal probe (10 min), weekly observation (5 min per week), and exit/revocation (15 min plus the actual queue). Newer tracking history selects 45/60 days of observation; established or unknown tracking history selects 30. A 30-day non-mint plan totals 95 active minutes. A $5 withdrawal probe applies only to redeemable deposits. Access-gated products remain research-only if identity, jurisdiction or minimums cannot be verified. No repeated churn, rewards, eligibility or allocation is assumed.

### Round 8: budget the complete collateral/debt lifecycle

The 11 collateralized-mint plans previously reserved only seven gas actions: one funding, two setup, one probe and three exit. Their totals added up, but omitted allowances for separate collateral funding and the full authorization, debt-repayment and collateral-release sequence. This is a criterion-3 planning defect, independent of valuation. `planBudget` now derives their gas reserve and active time from the named stages in `MINT_STAGES`; `farmSteps` emits the corresponding actions, costs and minutes.

| Stage | Conservative action allowance | Active time |
| --- | --- | ---: |
| Research | Verify the collateral/debt path, assets, minimums, oracle, liquidation and exit rules | 15 min |
| Funding | Fund supported collateral; fund native fees | 15 min |
| Setup | Authorize collateral if required; deposit; mint and reserve the debt tokens | 25 min |
| Day 7 | Authorize partial repayment if required; repay 25% of debt; release up to $5 collateral if safe | 15 min |
| Exit | Authorize final repayment if required; repay debt plus fees; withdraw collateral; clear both authorizations if present | 25 min |

That is **13 gas-action allowances**, with a $50 principal cap, at most $40 collateral and at most $8 debt. Debt must stay below 20% of collateral and the protocol's stricter limit, including after the withdrawal probe. Minted tokens are reserved for repayment. Interest/stability fees share the existing $2 product-fee ceiling. A 30-day schedule now allows **120 active minutes**, including five weekly checks; 45/60-day schedules allow 130/140 minutes. Settlement and queues add elapsed time.

The detail page's `transactionBudget` displays the four action stages, their calls, gas caps and minutes. Authorizations are conditional: this is a conservative unbatched allowance, not a claim that every deployment uses EVM approvals or executes exactly 13 transactions. A snapshot category cannot prove a usable collateral/debt product. Every stage must fit its actual minimums, safe ratios, supported wallet flow, action count and fee quote before funding; otherwise the plan stays at **$0 spend and a 15-minute research pass**. Extra calls require a new plan, and batching or omitted authorizations leave reserve unspent.

`node scripts/plan-audit.mjs [before-board.json]` independently audits the emitted plan strings against that lifecycle. On the sealed snapshot, fully budgeted mint plans improve **0/11 → 11/11**, allocated action allowances **77 → 143**, and the summed gas-allowance shortfall **$108 → $0**. Gas reserves rise **$126 → $234** across those separate pilots. These are corrected spend ceilings, not live fee observations or savings. Typical total cost caps rise **$9 → $15**, Bitcoin **$16 → $28**, and Ethereum **$30 → $54**. The model, all 171 ranks/values and the other 160 plans remain unchanged. `model-check.mjs` reconciles action ledgers with emitted costs/times and rejects a regression to the old internally consistent underbudget.

## Build, interface and verification

`main.ts` calibrates first, builds board/data, copies the dashboard, adds the source-visible peer audit, copies the real screenshots, and calls the vendor `buildDossier`. Node's standard library is sufficient in the sealed runtime.

The board supports combined search, category, chain and discovery-scope filters plus sortable rank, name, TVL, growth, age, spend and value columns. Sorting preserves the original global ranks. Hash routes restore filtered states and every ranked protocol's detail. Detail pages contain the same six plan strings written to board.json. The separate trading-token view clearly labels observed market cap.

Use `node scripts/check.mjs` for artifact gates, `node scripts/model-check.mjs` for model, farm-budget and frontend arithmetic checks, and `node scripts/plan-audit.mjs` for the Round 8 metric. `scripts/model-stress.mjs` retains the reproducible Round 7 audit; its rejected refit was not rerun in Round 8. Standard checks label missing or stale source provenance **UNVERIFIED**; screenshot pixels must still match the stored proof. `node scripts/check.mjs --require-fresh-screenshots` additionally rejects missing or stale capture provenance. The coordinator must recapture and rebuild the dossier/proof outside these rounds. Round 8 does not run the capture script or modify the PNGs or proof. The existing proof predates the model-page additions and is not evidence of the current source.
