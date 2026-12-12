# Round 11 — model-check 已修复；可提交保底版

2026-12-12 最终状态：**model-check 已修复，三道门禁全过，总估值 $1,219,536,605，198 行不变，可提交保底版。** 榜首 Steakhouse Financial **$64,490,718**；其后 Sentora Curator $57,297,701、Gauntlet $45,636,150。本次工作到此停止，不提交、不重拍截图、不继续优化估值。

根因是 `scripts/continuation-check.mjs` 的复算逻辑 bug，归档证据未过期。`round11-cohorts2.mjs` 生成诊断时，odds 的 `nonstable` 排除稳定币和 receipt 类别，保留 RWA；复算脚本误用了 value 的 issuer 排除集合，额外删除 33 条 RWA（其中 19 条 train），把 cohort 从 461 行缩成 428 行、训练集从 273 行缩成 254 行。实际归档 `cohorts2-36.validation.brier` 是 **0.1915596720972159**，错误复算结果是 **0.19513298296693968**；两值顺序以实际文件和复现日志为准。

修法仅涉及 `scripts/continuation-check.mjs`：分别定义稳定币集合和 value issuer 集合，让 odds.nonstable 保留 RWA；在 cohorts2 复算前增加对归档全部 7 个 cohort 样本数及正例数的严格核对。修复后 Brier 精确复现 **0.1915596720972159**。原有检查、通过规则、数值断言及严格容差原样保留；诊断归档无需重生成，所有原始诊断 JSON 的哈希保持不变。生产模型、参数、榜单和 UI 源码均未修改。

最终门禁结果（本次重新运行，全部 exit 0）：

| 门禁 | 结果 | 本次证据 |
| --- | --- | --- |
| `node scripts/check.mjs` | PASS；198 行、40/40 watchlist、dossier 字节一致 | [check.log](evidence/round11/model-check-repair/check.log) |
| `node scripts/model-check.mjs` | PASS；包含 1,827 条 continuation 严格复算、138 条 blends、92 个生产决策候选及 128 次 bootstrap | [model-check.log](evidence/round11/model-check-repair/model-check.log) |
| `node scripts/determinism-check.mjs` | PASS；两次从空目录构建，全部 11 个产物逐字节一致 | [determinism.log](evidence/round11/model-check-repair/determinism.log) |
| dashboard 大小 | **63,443 bytes < 64,000 bytes（<64KB）** | [determinism.json](evidence/round11/determinism.json) |

修复前后全部 11 个生产产物的 SHA-256 一致，包括 board.json、data.js、dashboard、dossier 和复制的 PNG。总估值仍为 **$1,219,536,605**，**198 行**，榜首 **$64,490,718**。受保护的 vendor、check.mjs、screenshots-proof.json 和三张原图哈希均一致。截图/proof 维持现状，check 仍明确报告历史截图内容 stale/UNVERIFIED；本任务没有重拍，也没有使用 `--require-fresh-screenshots`。未运行 capture.mjs，未 git commit，未提交，未启动子 agent。

恢复及复核入口：[最终验证](evidence/round11/model-check-repair/final-verification.json)、[根因及两种口径复算](evidence/round11/model-check-repair/cohort-root-cause.json)、[原始失败日志](evidence/round11/model-check-repair/continuation-before.log)、[修复 diff](evidence/round11/model-check-repair/repair.diff)、[修复前哈希](evidence/round11/model-check-repair/before.json)、[持久化进度](evidence/round11/model-check-repair/progress.md)。更新后的 continuation-independent.json 和 independent-check.json 已落盘。生产旧备份 verified-blend-source 保留历史状态，当前复算修复以本次 diff、当前脚本和 determinism.json 的 source_sha256 为准。

冻结的生产模型：value 为 blend-refine-10-0.8，即 20% size-only Huber + 80% size/age_missing/growth/exchangeable-category log-OLS 的几何组合；numeric ridge .01、growth penalty 6、category penalty 10。A/B RMSE .5199437984/.9393696262，medians 1.8222357828x/2.7427697313x；listing-order RMSE .9010743436、median 2.0970222275x。Odds 仍为 final-226，576 operating rows，terms years/size/age_missing/category，numeric ridge 1、category ridge 100。A/B Brier .1887550180/.1912356995，AUC .7984615385/.7548148148；listing-order Brier .2189057468、AUC .5814940577；family-purged A/B Brier .1837418358/.1943957657。

已关闭的研究共 809 条初始诊断；continuation 1,851 条 = 本次严格复算的 1,827 条 + 单独归档的 24 条 nested calibration。Ledger 758 = 198 ranked + 416 token-recorded + 144 excluded。既有局限保留：A/B 被自适应复用、按估值选择通过候选；listing-order 仅用同一快照且无真实 launch dates，odds 是横截面代理，区间未校准，parentage/receipt/family 依赖尚未全部解决。参考 .155/.842 是 LOO，不能作异口径比较。没有新候选搜索；后续仅由用户另行指示。

## Closed research history

Extension 8 complete: 54 separate-penalty odds and 72 value diagnostics saved; no survivor improves the verified fit under all fixed gates. Tiny $326,104 uplift candidate passes the original value rule but worsens verified listing-order RMSE/one median, so rejected. Production unchanged.

Extension 9 complete: 54 odds and 72 value economic/missingness interactions saved. Two odds survivors lower valuation to $1,184,508,971/$1,177,251,030; no value survivor. Ethereum term improves A/B but worsens listing-order median; rejected. Total additional research since verified blend: 252 configs; production unchanged.

Extension 10 complete: 108 paired economic/age diagnostics, no survivor. The first pairs run used a shared value filename; full 72-trial value evidence was deterministically restored, pairs preserved separately; no trial lost. Production unchanged.

Extension 11 complete: 48 label-independent odds cohort diagnostics; 2 survivors also lower total ($1,163,751,117 and $1,177,358,015). Production unchanged.

Extension 12 complete: 72 value cohort candidates, none passes original 2% A/B plus stress gates. Production unchanged.

Extension 13 complete: 42 odds and 45 value piecewise candidates, only one odds survivor lowers valuation; value candidates that raise total fail at least one A/B median or stress metric. Production unchanged.

Extension 14 complete: 12 odds +18 value hierarchical economic pooling candidates, none passes. One $1.669B preview fails A and listing-order median; rejected, not production.

Extension 15 complete: 216 value and 30 odds partial-pooling/family trials; no value survivor. Fifteen odds survivors all below $1.2195B. Current continuation total 1851 trials; production unchanged. Independent replay is now complete; no further optimization is planned.
