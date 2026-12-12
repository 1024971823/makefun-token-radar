# Round 11 audit protocol — checkpoint, verification pending

No submission, commit, capture script, vendor, checker or screenshot/proof edits. Entry baseline is preserved in baseline-source, baseline-metrics.json and protected.json. Round 10 already has 198 ranked + 416 token-recorded + 144 excluded; the nine version representatives were added in Round 10.

## Evaluation, fixed before new fits

- Preserve the published token/slug FNV train / A / B assignment. Both A and B have already selected models in Rounds 9–10; neither is an untouched test. Compare against the actual Round 10 selected model, not a weaker baseline.
- Odds acceptance: at least 1% Brier improvement and no AUC decline in each A and B fold; also no Brier/AUC deterioration in the additional listing-order walk-forward check. Value: at least 2% RMSE-log10 improvement and no median-factor deterioration in each A and B fold; also no deterioration on the walk-forward metrics. No target total or competitor prediction enters a fit or acceptance score.
- Walk-forward is an expanding listing-order stress test, NOT historical launch validation: sort dated peer records by listed_at, lexical slug ties, warm up on the oldest half, predict each successive tenth in five expanding windows. Keep equal listing dates together. Missing listing dates cannot be dated honestly and are excluded from this stress test. All labels and TVL/cap covariates are the same sealed snapshot, with no event timestamps; historical availability cannot be established. Print this limitation.
- New broad peer definitions must be label-independent. Report old/new cohort counts, overlap, exclusions, and evaluate old/new models on identical held-out targets within each comparison. Family-token signals must exclude the target's own symbol/gecko/cap; if an admissible leakage-safe signal cannot be established, reject/defer it explicitly. Do not infer missing event dates.
- First, diagnose numeric transforms (linear years vs logarithmic age, growth in percentage points vs tanh), missingness, size, and category shrinkage. Then test small, disclosed configurations with/without yield-family category pooling. Include deterministic slug-hash and slug-length negative controls. Keep every attempted configuration with all metrics; do not report only winners.
- Value audit includes training-comps percentile caps (0.7/0.8/0.9/1), squared/Huber loss, size curvature, and exchangeable category shrinkage. Cap thresholds must be learned inside each training fold and LOO/bootstrap fit, never from held-out prices. A cohort change must show same-target results as well as newly included peers.
- Coefficients, imputations, caps and category sets for any scored row use training rows only. Full-data fits may only supply board predictions. Refit bootstrap and LOO bands consistently.
- All selection is exploratory and adaptive; disclose multiplicity and reused folds. New terms and every retained/rejected decision must be independently reproduced by model-check.mjs using a separate solver and rank-sum AUC.

Intermediate results and the final report stay in evidence/round11. This protocol will be appended with implementation decisions and any adaptive extensions, not silently rewritten after seeing scores.

## Adaptive extension 1 (after initial 48 odds and 80 value diagnostics)

Initial transforms support only a modest broader-cohort odds change; no tested value cap passed. Extend odds diagnostics with training-median age missingness, explicitly pooled yield-family categories, and ridge/category-ridge combinations. Add a conservative family-token candidate: only use *other excluded snapshot records* with a shared leading slug component of length at least three; no target fields or labels from the odds evaluation cohort enter this covariate. It remains a heuristic with false matches, not proven parentage. Validate removal of the target's token identifiers leaves its feature unchanged.

Extend value diagnostics to log/linear age, growth and missingness, with loss/ridge choices and caps. A cohort-price trim or symbol-based family inference cannot be adopted merely to raise the intercept. Every attempted diagnostic remains in JSON.

## Adaptive extension 2

Audit a value peer group using the largest TVL operating record for each recorded token symbol, with the priced record's cap matched only through an exact symbol. Keep CEX, bridges, receipt categories and product-name exclusions; remove the blanket version-suffix exclusion only for this comp grouping. Never sum TVL across versions. Compare on the original 84 targets excluding their whole token symbol from training when held out. Ratio trimming is only a diagnostic (outcome-based cohort restriction), not sufficient evidence for adoption. Reference scores 0.155 / 0.842 are in its printed LOO column; reference walk-forward Brier is 0.218, so these metrics are not interchangeable.

## Adaptive extension 3: final numeric diagnostic

Test a single continuous size hinge at $100M TVL, age-missingness and pooled yield-family effect in the value head; compare Huber deltas and category penalties. This is a disclosed adaptive extension after the earlier value failures. No further value-cohort trimming is adopted. A failing change remains rejected even if it produces a larger board sum.

## Final decision and build execution

There are 809 recorded diagnostic trials (237 odds, 572 value). To keep repeated builds within the VM limits, production replays the 27 final shrinkage configurations plus the strongest family diagnostic, and 40 original-cohort value cap/curve configurations (68 decisions). The complete exploration is separately replayed by round11-exploration-check.mjs and reported in exploration-independent.json; model-check.mjs verifies that completion and recomputes the production decisions from raw snapshot with independent feature construction, Cholesky IRLS and rank-sum AUC.

The user explicitly directs valuation maximization with two-fold evidence. Therefore odds selection chooses the greatest board total among configurations passing A/B Brier >=1% improvement, no AUC decline, and no deterioration on listing-order stress. This is valuation-directed selection, not choosing the minimum Brier model; the product states it. Reference values do not enter any fit, threshold or acceptance score. A stronger family fit may be omitted despite better losses because it yields lower total; it is a diagnostic with imperfect family identity, not a proven token claim. Value price-trim diagnostics remain ineligible even if they had passed.

Final missing-age handling: impute the numeric age from training median AND add the indicator; dropping one conflates genuinely young records with unknown dates. Odds peer expansion includes versioned/product operating rows for labels only; these are not added to the board. Symbol-sharing between records is a remaining dependence risk; gecko/slug folds do not resolve all families, and this is now explicit in the product and MODEL.md.

## Adaptive extension 4 — fresh-session continuation

The current production tree has now passed check, independent model-check, and two-clean-build byte determinism (resume logs). The frozen verified source and metrics are saved. Further diagnostic hypotheses: (1) token-record odds may need saturation/size-age interactions, chain breadth, or training-only intercept/temperature recalibration; (2) value residuals may depend on pooled product economics or chain breadth, with opposite A/B residual means prohibiting a global price uplift. New candidates compare to the verified Round 11 selected odds fit (years + size + age_missing + category, numeric ridge 1/category ridge 100, 576 operating records); value compares to unchanged size Huber. Same A/B Brier >=1% gain and AUC nondecrease, value RMSE >=2% gain and median nonincrease, plus listing-order and family-purged odds gates apply. No relaxation to force the total.

Start with a disclosed diagnostic set of transforms/term combinations, fit coefficients only on training records, and save each result promptly. Candidate terms may include log/linear age, age/size hinge, size-age interaction, missing growth, chain breadth, and broad category pooling defined from economic category names rather than outcomes. Negative controls remain fitted and tested. Existing 809 trials are retained; new diagnostic decisions and independent replay will be recorded separately, and production is changed only after a new survivor is verified.

## Adaptive extension 5 — value missingness and shrinkage

498 fresh-session trials have no valuation-increasing survivor. A further 54 loss/penalty trials also fail. Squared-loss size + missing-age + category comes closest: both A/B RMSE improve, but listing-order median miss increases, so it remains rejected. Diagnose missingness interactions with size and yield/credit economic groups, training-sample-size scaling of ridge (early stress windows have fewer observations), and a pooled category-specific age imputation. This is another adaptive reused-fold search, not a new independent test. Requirements do not change; no stress metric can be discarded after seeing it fail. Nested training OOF intercept/temperature calibration was tested and rejected.

## Adaptive extension 6 — additional economic covariates

Chain membership/breadth and date-missingness interactions are tested as diagnostics. A numeric term may receive its own ridge strength so that a noisy growth/age signal cannot drive the value fit while size and missingness are simultaneously over-regularized. Compare a small explicit per-term-penalty grid on the same 84 priced targets and five listing-order windows; keep thresholds fixed. This extends the already disclosed adaptive search, with multiplicity and reused-fold caveats. No outcome-based exclusions or named price adjustments are allowed.

## Adaptive extension 7 — fixed geometric value blends

No new value fit yet passes the full rule. Test a small fixed geometric blend of the robust size fit and squared-loss category/missingness/growth fits as a variance-reduction hypothesis. Blend weights are disclosed constants tested as exploratory configurations; no coefficients use held-out labels. Components are always refitted within each training fold and listing-order window. The same both-fold and stress acceptance rule applies. Any selection among blends is another reused-fold adaptive decision.

## Value survivor and next bounded diagnostics

One of 108 fixed geometric blends passes all value gates: 25% size Huber + 75% size/age_missing/growth/exchangeable-category OLS (numeric ridge .01, growth penalty 6, category penalty 12). Preview $1,194,407,265 with frozen verified odds. Before adoption, independently reproduce every blend with production Gaussian solver and add/reject both negative controls. Test blend weights .6/.8/.9 and growth/category shrinkage near the passing fixed combination; all new trials disclosed. This is valuation-directed search among evidence-qualified candidates; no constant value multiplier.

## Adaptive extension 8 — separate numeric shrinkage after verified blend

The $1,219,536,605 blend is now verified and backed up. Diagnose separate ridge penalties for years, size and missing-age in odds; then missing-age/size/growth penalties in the value blend. The fixed Round 11 odds baseline must improve by 1% on each reused A/B Brier, not lower AUC, and survive identical listing-order and family-purged stress. Value candidates remain compared with the unchanged Round 10 size-only model using the original 2% A/B RMSE and nonincrease-in-median plus stress gates; also print comparison with the verified blend. Any adoption must improve both verified-blend A/B RMSE and not worsen its A/B median or stress metrics. This explicitly adaptive search is not new independent evidence. No global multipliers, named adjustments, new outcome exclusions or metric relaxation.

## Adaptive extension 9 — missingness and economic interactions

Separate penalties produced no survivor. Test missing-age by size/age, yield by size/age, credit category indicator and chain membership/breadth as observation/economic interactions, with explicit fixed per-term shrinkage. Odds use 1/10/100 extra-term penalty and 30/100 category penalty; value uses 1/10/100 and 10/30 in the verified geometric blend. Value must also improve both verified A/B RMSE and all verified medians/stress metrics. These reused-fold diagnostics are adaptive, never untouched tests. Preserve original value 2% gate and odds 1% plus family-purged stress. No other change.

## Adaptive extension 10 — fixed pairs of economic and age signals

The prior 252 diagnostics yielded two valuation-decreasing odds survivors and no value improvement on every metric. Test six prespecified pairs: age+Ethereum, age+credit, Ethereum+credit, age+yield-family, age+size-hinge, Ethereum+size-missingness. Add to the same size/missingness/growth/category OLS component, with shared extra-term penalties {1,10,100}, category penalties {6,10}, and component weights {.6,.8,1}. Total 108 candidates, refitting all components inside every training window. Preserve the original and verified-blend acceptance rules from extension 8, including every median/stress requirement. No historical interpretation or untouched-test claim.

## Adaptive extension 11 — label-independent operating-cohort sensitivity

Test label-independent odds cohorts around the verified operating set: all non-CEX/nonbridge records (including liquid/staking operators previously excluded by a name heuristic); core operating records excluding receipt categories; original cohort union noncustodial operating; and exclusion of stablecoin/receipt products. Use the same original 418 targets, never change evaluation targets, retain fixed token-ID folds and family purge. Terms/penalties fixed to verified numeric rules with category ridge {30,100,300}, and years versus log age, with/without growth. A cohort can only be adopted on both-fold Brier/AUC, listing-order and family-purge evidence; composition and family leakage caveats remain. All training-set definitions precede new scores; no cap/label trims.

## Adaptive extension 12 — conditional-cap economic cohort sensitivity

Odds cohort sensitivity also has only valuation-decreasing survivors. Test value cohorts defined solely from product category: clean (the previously disclosed non-RWA/nonstablecoin definition); no receipt/issuer (remove Yield receipts, RWA, stablecoin issuers, CDP); no issuer (RWA/stablecoin/CDP categories); and core excluding only stablecoin issuers. Keep identical original 84 evaluation targets, token folds, and expanding listing-order windows. Refit size-Huber and the OLS component within each candidate cohort, with category ridge {3,10,30}, component weights {.6,.8,1}, with/without growth. Record cohort counts/overlap and every result, including comparisons with verified blend and original model. No TVL/cap-ratio or named exclusions. Original 2% A/B plus all verified-blend metrics remain requirements.

## Adaptive extension 13 — continuous piecewise relationships

After the 72 economic value-cohort failures, diagnose nonlinear cross-sectional relationships using fixed, continuous hinge terms: listed-age years above 1/2/3, log-size hinge below $10M, size times log listed age, and size by young-record indicator. These are snapshot tracking-age features, not launch timing. Test seven fixed odds combinations with extra-term penalty {1,10,100} and category ridge {30,100}; value five combinations in verified OLS component with penalty {1,10,100}, category ridge 10 and blend weight {.6,.8,1}. No outcome-selected knot, new peer exclusion or calibration change. Preserve original A/B/stress rules and verified-blend value non-deterioration. All attempts recorded, adaptivity disclosed.

## Adaptive extension 14 — hierarchical economic pooling

Continuous piecewise diagnostics produced no valuation-increasing survivor. Instead of replacing fine categories with economic groups (earlier rejected), test additive broad-group plus fine-category shrinkage, a hierarchical borrowing-of-strength hypothesis for sparse categories. Broad groups are fixed by category semantics: yield/allocation; credit; markets; issuance; receipts; and infrastructure/services (the reference group). No group uses token status or cap. Give broad-group indicators shared ridge {1,10,100} while fine-category ridge {10,100}; test odds with/without growth and value blend weights {.6,.8,1}. All training windows learn levels/coefficients anew. Acceptance retains the original and verified metrics, with adaptive multiplicity explicit. Neither per-name nor singleton prices are set.

## Adaptive extension 15 — partial economic pooling and yield-specific size

Hierarchical broad-group fit raises value but fails A/stress, so is rejected. Diagnose whether one shared economic indicator is enough, with category ridge {3,10,30} and group penalty {1,10,100}; keep growth penalty 6 and verified blend weight .8. Test yield/allocation, credit, markets, issuance and receipt groups singly; test yield/allocation interacted with log-size and missing-date, with/without its main effect. For value use same original 84 targets, original rule and all verified-blend non-deterioration; for odds repeat safe excluded-record family feature and yield-family/main-by-size indicators with separate shrinkage. No target labels enter group definitions. Selection remains reused-fold and valuation-directed.
