# Round 10 decisions — complete; final gates in gates.json

## Odds audit complete

80 initial and 36 diagnostic candidates; **one** passed unchanged gates on both reused folds. Selected logistic terms remain age, growth and category. The fix makes every training category exchangeable (all category indicators, each ridge-penalized), numeric ridge 0.3, category ridge 3. This removes the arbitrary unpenalized reference-category prior. Train-only validation Brier 0.2004693069630574 → 0.1982463954922724 (1.109% better), AUC .760000 → .773846; other fold Brier .21806564313784516 → .21110533919041832 (3.192% better), AUC .659259 → .684444. Deterministic hash placebo fails the same gate. Full candidate metrics and rejected alternatives are in `model-audit.json`; no candidate was picked by board total.

Full-data fit raises the **same 189 rows** from $769,320,264 to $800,519,477 (+$31,199,213). Veda changes from $20,854,087 to $22,927,301 because its token-record proxy changes from .416929 to .458378; its conditional value is unchanged. Young-segment observed rates are below fitted mean predictions on both evaluation folds; a general young-protocol odds uplift would be unsupported. Large-segment calibration and category reliability are recorded for disclosure, not proof that any individual's proxy is a future-launch probability.

## Value audit complete

120 initial and 64 diagnostic candidates; **zero** passed both-fold 2% RMSE + nonworsening median-miss gates. Preserve Round 9 Huber delta .5, size slope ridge .1, size-only curve and intercept. No category multiplier, squared-loss intercept uplift, curvature or slope adjustment is justified by these tests. The large-TVL holdout segment has only **one** validation and **three** other-fold priced tokens: signed median log(observed/predicted) is −.11477 vs +.86578. This does not establish systematic underpricing on both folds. Hash placebo rejected. Preserve same-fold v1.3 comparison and all peer misses.

## Interval audit complete

Fix symmetric radii from **45 training-token leave-one-out** absolute log10 residuals, using order statistic ceil((n+1)×nominal) for nominal central .5/.8. Quantiles: [−1.133028698982646, −.6241962039815948, +.6241962039815948, +1.133028698982646]. Keep these training-only widths on the displayed board as well as evaluation, avoiding a silent full-refit width substitution. This changes endpoints, never central valuations.

Validation coverage changes 9/19 → 14/19 (central) and 15/19 → 18/19 (wide); other fold 2/20 → 10/20 and 8/20 → 17/20. This repairs severe undercoverage but **overcovers validation**, so neither band becomes a calibrated probability interval. Dependence among LOO scores, reused-fold selection, full-data center refits and omitted odds error preclude a coverage guarantee. Original Round 9 caveats stay, with updated measured coverage. Raw scores and full-cohort diagnostic LOO widths are in `interval-audit.json`; diagnostic widths are not selected for display.

## Composition, farm and final gates complete

Nine single snapshot version representatives add $34,700,657 using the frozen value fit and accepted odds. This is a provisional eligibility correction, not evidence of improved prediction or separate token rights. No version TVLs are summed. All original exclusions are in composition-audit.json; staking/receipt cohort expansions fail in cohort-audit.json. Final ledger is 198/416/144 = 758, watchlist 40/40, and 27 unique nonwatchlist parentage flags.

Final board total is $835,220,134. Privacy/Options Vault are research-only Product review / Skip; default Farm now is 62/198. All eight-step cost ledgers, scenario projections and actual export Blob contents pass independent checks. Standard checker, independent model checker and two initially empty 11-file builds all pass; dashboard is 61,100 bytes. Browser launch is blocked by sandbox EPERM, separately recorded, and no visual pass is claimed. See ../../ROUND10-STATUS.md and gates.json for exact gate results and limitations.
