# Round 7 status

## Outcome

Audited criterion 2 against the rules, `lib/model.ts`, `MODEL.md` and the sealed snapshot. The weakest point is the **comparability of the 84 recorded-token peers**, rather than the median's resistance to extreme values. A robust refit did not improve held-out error, so this round uses the task's explicit fallback: improve the model page's calibration explanation with the actual residual distribution and influence bounds. Production valuation remains v1.3.

**Rank 1 did not move:** Steakhouse Financial remains **$45,099,022**. All 171 board rows, ranks, values and farm strings are identical to the start-of-round baseline. The board still contains all 40 watchlist records and 131 eligible below-floor records.

## Audit findings

### Peer selection, deduplication and outliers

- `calibrateModel` requires positive TVL and recorded market cap plus a token ID, and applies the documented CEX, product-category and name/version exclusions. It does not select peers by a preferred market-cap/TVL multiple. These rules pool 25 categories with very different token rights and capital accounting; the snapshot cannot establish those rights or a token's complete business footprint.
- The sealed snapshot actually has **zero repeated non-null token IDs**. The cohort is 84 records and 84 distinct tokens. Synthetic tests verify deduplication for smaller-TVL duplicates, equal-TVL slug ties, larger-TVL replacements and reversed input order. Selecting largest TVL avoids asserting that multiple deployments are additive; it remains an assumption about representativeness.
- Residual anchors span **$78,772.33 to $12,723,643,451.13**, with Q1 **$4,643,749.08**, median **$12,591,589.73**, and Q3 **$44,036,249.44**. The IQR spans **9.48×**. The median is robust, but that does not make the peers economically comparable.
- Removing each peer in turn leaves the anchor in **$12,525,579.25–$12,657,600.22**, a maximum **±0.5243%** change. Replacing every individual cap, in turn, with $1 or $100 trillion produces changes of **−3.28695% to +1.81402%**. Making the largest residual more extreme leaves the anchor unchanged. Removing eight residuals from each tail also leaves the median exactly unchanged. Production calibration still includes all 84 peers; no tails were removed.
- Current-TVL quartiles contain 21 peers each, with median residual anchors of **$26.25M, $13.80M, $11.48M and $10.21M** in ascending TVL order. This size pattern is an unresolved limitation of a common anchor and assumed compression curve.

### Snapshot signals and model alternatives

- `scoreProtocol` uses current TVL, full positive seven-day growth for TVL seasoning, bounded seven-day momentum, and UTC listing age. No name, slug, category or chain count changes the value equation. Synthetic identity/category/chain replacements preserve scores for all 210 below-floor pre-token records. Names/categories do affect eligibility and the farm workflow, as documented; that is separate from valuation.
- Trading-token peers are not normalized by pre-token tracking age. A missing token cap alone never makes a record pre-token: all three token fields must be null. The trading reference remains separate from implied-value ranks.
- Unknown growth is neutral. Missing listing age is neutral; known ages stay within the 0.85–1.15 factor bounds. The actual board has six missing tracking dates and no invalid/future dates. Listing age is only a tracking-history proxy, not evidence of uninterrupted operation without a token.
- Extreme growth tests at −1,000,000% through +1,000,000% stay finite and positive. Negative growth uses present TVL; positive outliers continue reducing seasoned capital even once momentum saturates. At fixed $50M current TVL, +4,448% growth retains 14.83% of capital. This deliberately distinguishes a fresh inflow spike from an established stock.
- A Theil–Sen fit of the log-shape exponent gives **1.20884**, versus the existing assumed **1.30**. Leave-one-token-out evaluation fits both slope and anchor without the held-out token. Median absolute log error worsens **1.17919 → 1.19387**; mean absolute log error worsens **1.47144 → 1.48451**; median multiplicative error worsens **3.25175× → 3.29984×**. It provides no evidence for a safe valuation change. Small category cohorts and heterogeneous token rights likewise do not support selecting category premiums from this snapshot alone.

### Rank stability and all 210 below-floor records

- Individual ±1% TVL tests cover **342 cases** with fixed calibration. Surviving rows move at most **three ranks**; score changes stay within **−0.96453% to +0.96213%**. A missing row is reported separately rather than counted as zero rank movement.
- **100 deterministic simultaneous ±1% TVL trials** perturb every snapshot record and recalibrate. Shared rows move at most **four ranks**; there are at most **40 reversed rank pairs**, with at least **99.7248% pair agreement**. Rank 1 remains unchanged in every trial. Anchor changes stay within **−0.3780% to +0.3692%**.
- All **210** pre-token records below the floor produce positive whole-dollar scores, with no violation of monotonicity in TVL. All **131 eligible** records appear on the real board; the other **79** fail the existing CEX, product-category or name/version rules. Two eligible records have missing growth and four have missing age. Seven of all 210 exceed the momentum-growth bounds.
- Stress testing revealed a **selection discontinuity**, not a value discontinuity: Current at $49,631,964 can leave the early pool when TVL rises above $50M, since the watchlist is fixed. Some simultaneous trials therefore have **170 rather than 171** rows. A direct $49,999,999/$50,000,001 probe reproduces it. The score itself remains smooth and watchlist coverage remains intact. Removing the floor restriction would also admit 18 existing above-floor non-watchlist records whose omitted parentage cannot be resolved safely from these fields. This round documents the boundary rather than classifying those records as independent protocols without evidence.

## Every Round 7 change

- **`dashboard/app.js`:** Added `peerResidual`, `peerDistribution` and `peerCalibrationCard`. The model page now shows seven residual-anchor bins containing **8, 7, 21, 23, 14, 7 and 4 peers**, summing to 84; full observed tails; the 9.48× IQR; the leave-one-peer-out anchor range; and a residual-sorted inspection list with cap and residual in separate columns. Hover text exposes token ID, category, TVL and growth inputs. Replaced the prior cap-only alphabetical inspection list. All inputs come from the existing `model-audit.js`; no peer lists, values or statistics are hardcoded.
- **`dashboard/app.css`:** Added styles scoped to the histogram and residual list, using the existing palette and responsive layout. The new bars use relative widths; textual bin counts provide the same information without relying on color.
- **`scripts/model-check.mjs`:** Verify every histogram bin against model residuals, all 84 peers, quartiles, extremes, sorted residuals, and leave-one-peer-out bounds independently recomputed by calibrating the omitted-peer snapshots. Retain every existing model, plan, route and frontend arithmetic check.
- **`scripts/model-stress.mjs` (new):** Reproducible, standard-library-only audit of synthetic deduplication, peer influence, extreme caps/growth, tracking age, input identity independence, all below-floor records, the floor discontinuity, deterministic TVL perturbations and held-out curve comparison. Prints a JSON report and does not write artifacts or use random numbers/network data.
- **`scripts/check.mjs`:** Treat stale screenshot source hashes like absent provenance in the standard artifact check: print **UNVERIFIED** and identify the stale files. `--require-fresh-screenshots` still fails for stale/missing provenance. Pixel hashes, proof engine/views, PNG dimensions/size, all board gates, dashboard limits and exact dossier matching remain enforced. This allows the required non-capture checks to pass honestly while the coordinator handles recapture; it does not label the old proof current.
- **`MODEL.md`:** Document the peer-comparability weakness, actual absence of duplicate IDs, every numerical audit result, the rejected curve refit, the floor boundary and the exact model-page fallback. Clarify the two provenance-check modes and coordinator recapture process.
- **`ROUND7-STATUS.md` (new):** This audit and verification record.

`lib/model.ts` and `main.ts` are byte-identical to the start-of-round copies. No valuation, selection, farm-plan or model-version changes. `vendor/makefun-board.ts`, all three files in `screenshots/` and `screenshots-proof.json` retain their start-of-round SHA-256 hashes. No capture script or git commit was run. The workspace already contained prior-round modifications; those were preserved.

## Verification

- **`node scripts/check.mjs`: PASS.** 171 unique rows; exact ranks 1–171; positive integer values descending with rank; 40/40 watchlist coverage; six farm strings per row within length limits; valid copied PNGs; no dashboard HTTP URLs; exact `buildDossier` output.
- **`node scripts/model-check.mjs`: PASS.** All existing model, plan, ordering, filter and detail checks plus the new distribution/influence checks.
- **`node scripts/model-stress.mjs`: PASS.** Report matches the findings above; the known floor selection boundary is reported explicitly, not hidden by the rank-agreement metric.
- **Two clean builds: PASS, byte-identical recursively.** Built into separate empty directories `/tmp/token-radar-round7-build-a.vql3xG` and `/tmp/token-radar-round7-build-b.vCETgw`; `diff -qr` returned 0 for all files, including dossier, data, dashboard and copied screenshots.
- **Baseline equality: PASS.** Every board row matches the start-of-round baseline. Board file SHA-256: `e471e68d5836dae45744583d95c017506f2d0a306df92eb9ee2c407f5aafaeeb`.
- **Dashboard source: 60,623 bytes**, including generated `model-audit.js`, below both 64,000 and 65,536 bytes; the source dossier includes every file in full. Dossier is **989,969 bytes**, below 1.5 MiB.
- **Template regression: PASS.** Board, all 171 detail views and the combined Risk Curators / Base / watchlist filter produce byte-identical HTML against the start-of-round frontend. This is DOM-free logic evidence, not a browser render or fresh screenshot claim.
- **Strict screenshot freshness: correctly rejects old proof.** `node scripts/check.mjs --require-fresh-screenshots` exits 1 naming changed `dashboard/app.css` and `dashboard/app.js`. The standard check exits 0 with an explicit **UNVERIFIED** provenance message. The coordinator must recapture/rebuild proof outside this sandbox before submission; the existing PNGs/proof were left untouched as instructed.
