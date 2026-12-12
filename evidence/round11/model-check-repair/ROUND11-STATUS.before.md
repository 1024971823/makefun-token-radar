# Round 11 checkpoint — verified production; optimization continues

Current production: **$1,219,536,605** / 198 rows. Top: Steakhouse Financial $64,490,718; Sentora Curator $57,297,701; Gauntlet $45,636,150. Dashboard **63443 bytes <64,000**. No submission. Target ~$1.56B remains unmet.

All three gates passed on this source and current artifacts: check-blend.log, model-check-blend.log, determinism-blend.log. Reboot audit rehashed every source, output and protected file against determinism.json; all match. Two initially empty builds produced 11 byte-identical files. Durable source backup: evidence/round11/verified-blend-source; manifest: verified-blend.json. Screenshots remain stale/UNVERIFIED and untouched.

Value selected: blend-refine-10-0.8 = 20% size-only Huber + 80% size/age_missing/growth/exchangeable-category log-OLS, combined geometrically. Both components refit within every training window, LOO and bootstrap. Numeric ridge .01, growth penalty 6, category penalty 10. A/B RMSE .5199437984/.9393696262, medians 1.8222357828x/2.7427697313x; listing-order RMSE .9010743436, median 2.0970222275x. All improve the original size-only value baseline. Hash and slug-length placebos fitted and rejected. Residual-band A central/wide 14/19,18/19; B 10/20,17/20; still uncalibrated.

Odds unchanged: final-226, 576 operating rows, terms years/size/age_missing/category, numeric ridge 1/category ridge 100. A/B Brier .1887550180/.1912356995, AUC .7984615385/.7548148148; listing-order Brier .2189057468, AUC .5814940577. Family-purged A/B Brier .1837418358/.1943957657.

Research: 809 initial trials archived independently; 1,008 continuation trials saved, 984 independently replayed (138 blends included), 24 nested calibration trials separate. Five continuation odds survivors lower valuation; two value blend survivors increase it. Selection among passing candidates explicitly maximizes valuation; A/B are reused adaptively. Ledger 758=198 ranked+416 token-recorded+144 excluded; version representatives already added in Round 10.

Caveats: reference .155/.842 are LOO, reference listing-order Brier .218; no unlike-metric comparison. Our listing-order stress uses same-snapshot labels/covariates, with no historical launch dates. Odds remain cross-sectional proxies. Bands/rank ranges uncalibrated; unresolved parentage/receipt/family dependence persists. Opposite-sign baseline value residual means prohibit a blanket multiplier. No screenshot/proof/vendor/checker edits, capture, commit or submission; execution serial without subagents.

Next: further bounded evidence-supported candidates; update MODEL.md/README.md to current production; keep status a checkpoint until complete.

Extension 8 complete: 54 separate-penalty odds and 72 value diagnostics saved; no survivor improves the verified fit under all fixed gates. Tiny $326,104 uplift candidate passes the original value rule but worsens verified listing-order RMSE/one median, so rejected. Production unchanged.

Extension 9 complete: 54 odds and 72 value economic/missingness interactions saved. Two odds survivors lower valuation to $1,184,508,971/$1,177,251,030; no value survivor. Ethereum term improves A/B but worsens listing-order median; rejected. Total additional research since verified blend: 252 configs; production unchanged.

Extension 10 complete: 108 paired economic/age diagnostics, no survivor. The first pairs run used a shared value filename; full 72-trial value evidence was deterministically restored, pairs preserved separately; no trial lost. Production unchanged.

Extension 11 complete: 48 label-independent odds cohort diagnostics; 2 survivors also lower total ($1,163,751,117 and $1,177,358,015). Production unchanged.

Extension 12 complete: 72 value cohort candidates, none passes original 2% A/B plus stress gates. Production unchanged. Next bounded continuous piecewise feature diagnostic.

Extension 13 complete: 42 odds and 45 value piecewise candidates, only one odds survivor lowers valuation; value candidates that raise total fail at least one A/B median or stress metric. Production unchanged. Next hierarchical category pooling diagnostic.

Extension 14 complete: 12 odds +18 value hierarchical economic pooling candidates, none passes. One $1.669B preview fails A and listing-order median; rejected, not production. Next partial pooling and yield-size/family hypotheses.

Extension 15 complete: 216 value and 30 odds partial-pooling/family trials; no value survivor. Fifteen odds survivors all below $1.2195B. Current continuation total 1851 trials; production unchanged. Independent replay extension and documentation in progress.
