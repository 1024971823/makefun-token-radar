# Token Radar v1.3

Token Radar makes a circulating-market-cap analogue for protocols whose snapshot records no token. It ranks comparable evidence; it does not predict a launch, FDV, token price, reward, or eligibility. Everything used by the model comes from the sealed snapshot. No protocol name receives a valuation override.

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

The first listed chain is named; it is not claimed to be the cheapest or largest deployment. Every pilot caps principal at $50 and begins with at most $40. Funding, setup, the day-7 probe, and exit/revocation share six to eight estimated gas units, depending on the workflow. LP plans allow three setup actions (two approvals and a deposit) and three exit/revocation actions; debt, trading and queued-staking plans allow an extra exit action. One unit is a $4 action ceiling on Ethereum, $2 on Bitcoin and $1 elsewhere; these are spend limits that require a fresh quote, not observed gas fees. Product fees share a separate $2 ceiling ($10 for coverage premiums). Typical totals are $8 on Base or $26 on Ethereum, separate from reusable principal and capital losses. A quote above the plan's cap makes the experiment research-only.

The six stages are official-app and risk checks (15 min), wallet and budget preparation (10 min), entry (20 min), a day-7 accounting/withdrawal probe (10 min), weekly observation (5 min per week), and exit/revocation (15 min plus the actual queue). Newer tracking history selects 45/60 days of observation; established or unknown tracking history selects 30. A 30-day plan totals 95 active minutes. A $5 withdrawal probe applies only to redeemable deposits. Access-gated products remain research-only if identity, jurisdiction or minimums cannot be verified. No repeated churn, rewards, eligibility or allocation is assumed.

## Build, interface and verification

`main.ts` calibrates first, builds board/data, copies the dashboard, adds the source-visible peer audit, copies the real screenshots, and calls the vendor `buildDossier`. Node's standard library is sufficient in the sealed runtime.

The board supports combined search, category, chain and discovery-scope filters plus sortable rank, name, TVL, growth, age, spend and value columns. Sorting preserves the original global ranks. Hash routes restore filtered states and every ranked protocol's detail. Detail pages contain the same six plan strings written to board.json. The separate trading-token view clearly labels observed market cap.

Use `node scripts/check.mjs` for artifact gates and `node scripts/model-check.mjs` for model and frontend arithmetic checks. Use `node scripts/capture.mjs` with real Chromium to exercise UI interactions, verify all detail routes and capture the three required views; then rebuild the dossier and run `node scripts/check.mjs --require-fresh-screenshots`. This final check rejects missing or stale capture provenance. The old v1.2 PNGs must not be represented as captures of v1.3.
