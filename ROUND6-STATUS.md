# Round 6 status

## Dashboard audit

1. **Working radar:** The built board contains all 40 watchlist records and 131 additional pre-token candidates, with ranks 1–171 and descending implied value. The trading-token reference is separate. The board, filtered view and detail route are implemented in the same dashboard code as the emitted data. The rank-1 detail screenshot must be recaptured after this round's detail changes; the PNGs were intentionally left alone.
2. **Snapshot-derived value model:** MODEL.md and the model page document the 84-peer median calibration, TVL seasoning, bounded seven-day momentum and listing-age factor, with no name-based valuation overrides. Trading records remain in a separate view. The detail bridge previously showed rounded outputs without the exact anchor and per-protocol calculation inputs, making the claim harder to audit; this is fixed.
3. **Farm plans:** Each protocol already had six concrete conditional steps with time and costs, a separate reusable principal cap, and a combined spend ceiling. The detail card did not clearly label that combined amount as a total USD cost; it now shows the total and the gas-plus-fee arithmetic explicitly.
4. **Usability:** The dashboard already had sortable columns, combined search/category/network/scope filters, preserved ranks, and a detail route for every ranked protocol. The longer exact bridge equations needed wrapping on narrow cards; their layout now wraps instead of forcing values onto one line.
5. **Visual design:** The existing dark palette, typography, cards and spacing are consistent. The board screenshot is readable at its 1440-pixel width. I changed only the detail bridge's equation spacing and wrapping; the board layout remains unchanged.

## Round 6 changes

- dashboard/app.js: Show full-precision anchor, seasoned-TVL inputs, shape, base, raw and bounded growth inputs, momentum factor, age inputs and maturity factor in each ranked protocol's value bridge. Label the combined plan ceiling as a total USD cost cap and state its gas-plus-fee sum.
- dashboard/app.css: Wrap the more detailed bridge equations cleanly.
- screenshots-proof.json: Removed the old source-hash provenance, which no longer described the edited detail view. The PNGs themselves were not changed. The coordinator should recapture the detail screen and generate fresh provenance before submission.
- ROUND6-STATUS.md: Record the audit, changes and verification.

No model constant, board selection/rank/value, or MODEL.md content changed. The recorded rank-1 claim remains Steakhouse Financial at **$45,099,022**.

## Verification

- node scripts/check.mjs: PASS — 171 unique rows, exact ranks 1–171, descending values, 40/40 watchlist coverage, six-step plans, valid screenshots, dashboard under 64 KiB, and dossier matches the builder.
- node scripts/model-check.mjs: PASS — model recomputation, peer deduplication, exclusions, budgets, stable ordering and frontend arithmetic/routes.
- Determinism: two clean builds compared recursively with diff -qr; all output files were byte-identical.
- Dashboard source size: **57,692 bytes**.
- The existing three PNGs remain unchanged and pass format/dimension/size checks. Fresh source-to-screenshot provenance is pending the coordinator's Chromium recapture; check.mjs reports this as unverified rather than failing.
