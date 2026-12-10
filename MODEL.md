# Token Radar v1.2 value model

## Purpose

Token Radar ranks protocols whose DefiLlama record has no token fields, while keeping protocols with a recorded token in a separate live-token view. The ranking is an implied-value claim for comparison, not a price target or a claim that a launch will happen.

## Inputs and exclusions

The model reads only the snapshot fields: `tvl_usd`, `change_7d`, `listed_at`, `category`, and `chains` (plus the snapshot date for age). A protocol is pre-token when `mcap_usd`, `gecko_id`, and `symbol` are all null. CEX entries, names ending in a version marker, and names containing a whole word wrapped, staked, or staking are excluded from the ranked set. Live-token entries are sorted by their recorded market cap and never mixed into the rank board. A missing market cap alone never makes a protocol pre-token.

The board always includes every snapshot watchlist slug. The watchlist is a floor, so additional eligible pre-token protocols below the floor are included to find earlier opportunities. The board contains 200 rows: the 40 watchlist entries plus the 160 highest implied-value eligible early entries. Choosing the early set by value gives traction and maturity a role in discovery. Bridge and liquid-staking categories below the floor remain review candidates; they carry a product-exposure flag because the snapshot cannot establish parentage or launch eligibility.

## Implied value

For every ranked protocol, compute:

```
base_usd = 40,000,000 * (ln(1 + tvl_usd / 5,000,000) / ln(11)) ^ 1.30
```

The logarithm compresses capital scale: $50M of TVL anchors at $40M of base value, while $500M produces about $94M, rather than ten times as much. The $40M anchor and exponent are transparent modeling choices, not market-fitted prices or evidence of fee capture. They set the dollar scale; relative ordering follows from the snapshot.

Seven-day momentum is clipped to `[-40%, +80%]` and converted asymmetrically:

```
g = clamp(change_7d, -40, 80)
growth_score = 1 + 0.38 * ln(1 + max(g, 0) / 10) / ln(9)
                 - 0.16 * ln(1 + max(-g, 0) / 10) / ln(5)
```

Positive growth can add up to 38%; decline can subtract at most 16%. Both sides saturate, and the negative side has a smaller maximum effect. A null change is neutral. The snapshot's large outliers are clipped before scoring, and the page marks affected observations.

Age without a token is a maturity signal with diminishing returns:

```
age_days = max(0, as_of - listed_at)
age_score = 0.86 + 0.30 * (1 - exp(-age_days / 540))
```

The curve gives a new listing a 0.86 multiplier and approaches 1.16 over time. A null `listed_at` is neutral (`1.00`), rather than guessed or rewarded. Listed age is a tracking-age proxy, not proof of tokenless operation, and the dashboard says so.

Chain diversity contributes a small, capped breadth signal:

```
chain_score = 1 + 0.025 * log2(clamp(unique_chain_count, 1, 8))
```

The bonus is at most 7.5%. One chain is neutral; additional chains help with diminishing returns. No individual chain receives a value premium.

There is no category multiplier. Category medians of TVL or seven-day growth would repeat inputs already scored for each protocol, counting those signals twice. The snapshot also has many thin category cohorts, where medians are unstable. Category remains visible for filtering and for selecting a relevant farm-plan workflow, but it does not affect rank.

The final claim is:

```
implied_value_usd = round(
  base_usd * growth_score * age_score * chain_score
)
```

Every row is then sorted by implied value descending, with a slug tie-breaker for determinism, and receives ranks 1 through N. The implementation preserves the computed values as positive whole dollars and writes the same deterministic bytes for the same snapshot.

## Farm-plan design

Each row receives six generated actions. Category selects a distinct workflow (lending, credit, liquidity, curated vault, derivatives, staking, insurance, bridge, RWA, payments, prediction, or general research). The first listed chain is named, and protocol-wide TVL selects a transparent budget band: $50 below $100M, $100 from $100M to below $1B, and $200 at or above $1B. These are test caps, not chain-local balances. Listed age selects a monitoring window; chain selects an estimated fee reserve. Every step states a dollar cap or cost and time estimate. Capital at risk is separated from estimated spend. Recipes are conditional: the snapshot has no app addresses, contracts, supported assets, venues, minimums, eligibility, current fees, or points, so each must be verified from official sources before use. There is no fabricated claim of qualifying activity, known rewards, or airdrop probability. Gated products stop at research unless access is verified.

## Dashboard views

The board view shows rank, implied value, TVL, seven-day change, tracking age, chain breadth, and category. Search, category, and chain filters can be combined; columns are sortable, and filter state lives in the hash. A hash-routed detail view recomputes the row's value from the same model fields and exposes the exact six-step farm plan written to the board. A live-token tab shows recorded market cap and TVL separately, with no implied-value ranks. The model panel includes full formulas, missing-data treatment, caveats, and a sensitivity explorer that does not alter the official board.

The model page's sensitivity explorer makes a local, live recomputation for a selected ranked sample. Its sliders adjust the TVL log anchor, positive and negative growth weights, and age-curve horizon; the official board values and ordering remain unchanged.
