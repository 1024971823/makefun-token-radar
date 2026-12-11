# Round 5: v1.3 implemented; fresh screenshots and commit blocked

The code and generated board are ready for a Chromium pass. This is **not submission-ready**: the three existing PNGs are still v1.2 captures. Do not submit them with the changed dashboard.

## Current result

- Model: `radar-v1.3`, calibrated from 84 deduplicated recorded-token peers.
- Rank 1: Steakhouse Financial, **$45,099,022** implied token value.
- Board: 171 pre-token records (40/40 watchlist, 131 additional early records), exact ranks 1..171, descending positive whole-dollar values.
- Dashboard: **56,435 source bytes**, including all calibration inputs and a computed rank-1 example in the generated `model-audit.js`.
- Dossier: **803,140 bytes**, byte-identical to the vendor builder.
- Every row has six concrete farm steps with cost/time, a $50 principal cap, a shared category-specific spend ceiling, a day-7 withdrawal probe where applicable, and exit instructions.

The bridge replaces the assumed $40M anchor with a $12,591,589.734769827 median peer residual. It seasons positive weekly TVL spikes before valuation, bounds momentum symmetrically, caps tracking-age evidence and removes the chain-count value bonus. Curator overlap is disclosed and tested through a separate capital-stress scenario rather than a fabricated quality measurement.

## Passed locally

`node scripts/check.mjs` passes the structural artifact gates: board shape/order/values, 40/40 coverage, farm strings, offline dashboard files and size, screenshot image format/limits, and exact dossier reproduction. Image format is not evidence that old images match the new code.

`node scripts/model-check.mjs` passes full board recomputation, unique-token calibration and resistance to an extreme peer, deterministic ordering, name/category/chain invariance of valuation, exclusions, missing data, budgets and active-time totals. Its explicitly DOM-free frontend harness checks the actual frontend arithmetic, every protocol detail template, combined filters, sorting, empty state and token-status separation. It does not claim browser rendering.

The pure TypeScript model passes TypeScript's no-emit check. Two clean build directories and `out/` were compared by SHA-256 for all ten generated files; output is byte-identical.

## Environment blockers, with actual errors

- Proxy: the required models curl returns `000`, not `200`. The prescribed nohup restart was attempted; foreground diagnosis fails creating a socket with `Operation not permitted`.
- Chrome install/symlink: network sockets are blocked and `/usr/local/bin` is read-only. A real cached Chromium exists at `/opt/meta-chromium/chrome`.
- Fresh captures: the installed Chromium, with its immutable WebGL policy preserved, aborts at `sandbox_host_linux.cc:41`: `shutdown: Operation not permitted`. The supported browser runtime also fails on blocked `unshare`. `node scripts/capture.mjs` reproduced the Chromium error. No replacement PNGs or capture proof were written.
- Commit: `git add` fails creating `.git/index.lock`: `Read-only file system`. No commit was created; HEAD remains `58eab5f`.
- Requested sibling backup: creating `../token-radar-01-round4-backup` fails with `Read-only file system`. Before editing, `out/`, `dashboard/`, screenshots and implementation files were copied to **`/tmp/token-radar-01-round4-backup/`**. Every file was verified against a SHA-256 manifest. Preserve that directory outside `/tmp` when normal VM writes are available.

No credentials, keypair or kit files were changed. Nothing was pushed, bundled or submitted.

## Finish in a session with normal VM permissions

Restore the proxy and Google Chrome as instructed in the task, then run from this repository:

```sh
node main.ts --input /home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json --output out
node scripts/model-check.mjs
CHROMIUM=/usr/local/bin/chromium node scripts/capture.mjs
node scripts/check.mjs --require-fresh-screenshots
```

The standard-library capture script uses real Chromium's DevTools pipe and blocks page network requests. It exercises sort directions, search/empty/reset, the live-token split and sensitivity, verifies all 171 rendered detail values and exact farm plans, then captures the board, rank-1 detail and combined Risk Curators/Base/watchlist filter at 1440×1200. It checks that the complete rank-1 plan fits the viewport, enforces image limits, rebuilds the dossier, and writes `screenshots-proof.json` only after success. Visually inspect all three captures as well. The strict checker requires image hashes and every dashboard/data input hash to match that capture proof.

Commit all intended source changes, the three new PNGs and `screenshots-proof.json` locally with:

```sh
git add MODEL.md README.md ROUND5-STATUS.md main.ts lib/model.ts dashboard scripts screenshots screenshots-proof.json
git commit -m 'token-radar-01 v1.3: peer-calibrated value bridge and bounded farm pilots'
```

Update this status file after the captures and commit succeed. The coordinator handles later submission.
