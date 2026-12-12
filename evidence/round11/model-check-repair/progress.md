# Model-check repair checkpoint

Production frozen: $1,219,536,605; 198 rows; Steakhouse Financial $64,490,718. Source, artifact, diagnostic evidence, snapshot and protected-file hashes saved in before.json.

Suspected replay bug: round11-cohorts2.mjs excludes stablecoin categories but retains RWA in odds.nonstable; continuation-check.mjs incorrectly reuses the value issuer exclusions including RWA. Unmodified full continuation replay is next. No production, screenshot/proof, assertion or tolerance change authorized.

Unmodified continuation replay reproduced cohorts2-36.validation.brier failure (exit 1). The existing archive is 0.1915596720972159; replay incorrectly produced 0.19513298296693968. RWA omission removes 33 rows (19 train), reducing nonstable from 461 to 428 and training from 273 to 254. A direct replay with the archived generator definition exactly matches the archive. Details: cohort-root-cause.json.

Repair applied only to scripts/continuation-check.mjs: separate stable exclusions (odds) from issuer exclusions (value), retain RWA for odds.nonstable, and assert the seven archived cohort counts before replaying cohorts2 trials. Original close assertion/tolerance verified byte-identical. No diagnostic regeneration needed. Full strict replay and gates pending.

Determinism gate completed: exit 0. See determinism.log and determinism.result.json.

Check gate completed: exit 0. See check.log and check.result.json.

Model-check gate completed: exit 0. See model-check.log and model-check.result.json.

All gates PASS. Complete model-check includes 1,827 continuation trials; determinism compares 11 artifact files byte for byte across two clean builds. Dashboard 63,443 < 64,000 bytes. All 11 production artifacts, archived diagnostics, production sources and protected screenshot/proof/checker/vendor files match before.json (only continuation-check.mjs changes). Total $1,219,536,605 / 198 rows; Steakhouse Financial $64,490,718. 可提交保底版. No commit, capture, proof edit, submission or further optimization. Final verification saved in final-verification.json.
