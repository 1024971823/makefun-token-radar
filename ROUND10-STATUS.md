# Round 10 — 本轮完成

**Round 10 已完成。** 从 Round 9 的持久化产物继续，保留正确的旧实现与证据；最终 `out/` 已更新，三个规定门禁全部实际通过。未提交 git commit。真实浏览器启动受沙箱限制，不能声称本轮视觉验证通过；截图仍待协调员重拍。

本轮总隐含估值 **$835,220,134**，相对 Round 9 **$769,320,264** 增加 **$65,899,870（8.566%）**。本作品榜首仍为 **Veda（veda）$22,927,301**，原为 $20,854,087。没有用参考作品的价格或约 $1,056M 总额作为拟合目标；没有通过证据的上调全部拒绝。

## 每项估值增加及其证据

### 1. Odds 的类别收缩修复：原 189 行增加 $31,199,213

Round 9 的省略首个字母排序类别，给了该类别与其他类别不同的先验收缩。本轮把每个训练类别都作为有惩罚的效应，数值项 ridge **0.3**，类别 ridge **3**，共同截距惩罚仍为 0.000001。保留 age、growth、category；没有加入名称价格覆盖或手工概率。

先检验 80 个候选，均未通过；再针对上述编码问题执行已记录的 36 个诊断候选。共 **116 个 odds 候选，仅 1 个**满足不放宽的双折门槛：**每折 Brier 至少改善 1%，且每折 AUC 不降低**。全候选、拒绝项及协议在 `evidence/round10/model-audit.json`、`PROTOCOL.md`；独立 Cholesky 复算重现全部决定。

| 训练集拟合后的留出指标 | Fold A，n=102 | Fold B，n=75 |
| --- | ---: | ---: |
| Round 9 Brier | 0.2004693069630574 | 0.21806564313784516 |
| Round 10 Brier | **0.1982463954922724** | **0.21110533919041832** |
| 改善 | **1.109%** | **3.192%** |
| Round 9 AUC | 0.7600000000 | 0.6592592593 |
| Round 10 AUC | **0.7738461538** | **0.6844444444** |

**这两个折已在 Round 9 公开，本轮都参与配置选择，不能再称为未见最终测试集。** 首轮搜索后加入的诊断也属自适应探索。页面、模型文档与证据都披露重用折和多重检验风险；这不是未来发币概率的外部验证。

原 189 行因这个拟合变化从 **$769,320,264 → $800,519,477**。Veda 条件价值保持 **$50,018,309.79924565**；odds 代理从 **41.6929% → 45.8378%**，最后一次取整得到 **$22,927,301**。不能据竞争者的 70% 将其任意改成 70%。

分段证据不支持普遍提高年轻或大型协议：年轻记录的实际 token 比例为 29.2%/18.8%，所选拟合均值 32.2%/28.2%；大协议 Brier 在 A 变差、在 B 改善，年轻协议 Brier 在 B 也变差。封面披露总体胜出，模型页完整列出年龄、规模、类别及可靠性分箱的样本数与指标，没有将整体改善说成各分段都改善。

### 2. 版本代表的资格纠正：新增 9 行，共 $34,700,657

复核原 153 个 excluded 和所有 above-floor off-list。终止版本号本身不能证明记录重复：新增通用 `lib/universe.ts` 家族规则，只有在不存在另一个已记录 token 或非版本家族代表时，选取最大 TVL 的单一版本（同 TVL 用 slug 打破平局），绝不相加两个版本。

| 新增的暂定版本代表 | 隐含估值 USD |
| --- | ---: |
| RocketSwap Anubis V2 | 9,379,124 |
| Aera V3 | 6,540,988 |
| Rysk V12 | 4,186,985 |
| BulbaSwap V3 | 3,082,349 |
| PotatoSwap V2 | 3,060,428 |
| BDEX V3 | 2,991,459 |
| Privacy Pools V1 | 2,731,327 |
| Royco V2 | 1,687,912 |
| Metric V1 | 1,040,085 |

Aera V2 继续剔除，避免与 V3 同时计入；Bucket Protocol V2 因已有 Bucket CDP 继续剔除。新增记录使用**已通过上述检验的 odds 和未变的 value 拟合**，未增加 category multiplier、未改训练 cohort。版本 TVL 也未拿来配整个父 token 的市值重新抬价。此增量来自资格纠正，**不是留出误差改善，更不是已证明独立 token 权利**；九行全部标为 provisional / parentage unresolved。行级前后值、共同拟合证据与资格原因见 `valuation-changes.json`；全部排除复核见 `composition-audit.json`。

总账严格为 **758 = 198 ranked + 416 token-recorded + 144 excluded**；排名构成为 **40 watchlist + 138 early + 20 above-floor off-list**。20 个 off-list 与 9 个版本代表重叠 2 行，因此 27 个非 watchlist 记录显式标记父子关系未解析。Watchlist 40/40，成员身份也不被解释为独立父子关系证明。

## 拒绝了哪些不受支持的上调

价值曲线共检验 **184** 个配置（120 初始、64 诊断），包括 Huber delta、slope ridge、平方损失、size²、类别效应及其收缩。双折门槛为每折 RMSE 至少改善 2%，且每折中位倍数误差不升。**没有候选通过**，因此保留 Round 9 的 size-only Huber 曲线、截距与斜率：

`log10(V) = 7.141448275998746 + 0.4670401879769372 × log10(TVL/$100M)`。

价值 Fold A/B RMSE 仍为 **0.5306460897 / 0.9849444368**，中位倍数误差 **1.9752021552× / 4.0233811261×**。同 Fold B 的 v1.3 训练集重拟合比较为 **1.0487795865 / 4.5788684935×**，保留原有改善，不虚构本轮进一步改善。

大 TVL 定价同行仅 **1/3** 个留出样本，两折 median log(observed/fitted) 分别 **−0.114772 / +0.865781**，不能证明双折都系统性低估。封面直接印出这个拒绝理由，详情继续列最近六个同行的留出/LOO 预测与误差。两个 receipt/staking cohort 扩展诊断也未通过，结果保存在 `cohort-audit.json`，未把整个 receipt 类纳入来抬估值。

**Placebo 实际被拒绝**：odds placebo Brier **0.199499/0.212782**、AUC **0.771538/0.682963**，比所选模型双折都差；value placebo RMSE **0.750140/1.220689**，双折都差。独立检查逐项重算，不是强制标记 rejected。

## 区间重校准：加宽、不上调中心

从 **45 个训练 token 的 leave-one-out 绝对 log 残差**取有限样本顺序统计量 ceil((n+1)×coverage)，生成固定对称半径；不拿留出价格设宽度，不用全数据诊断宽度悄悄替代。最终 log 残差端点为 **−1.133028698983 / −0.624196203982 / +0.624196203982 / +1.133028698983**。

| 覆盖计数 | 旧 A | 新 A | 旧 B | 新 B |
| --- | ---: | ---: | ---: | ---: |
| P25–P75 标签 | 9/19 | **14/19（73.7%）** | 2/20 | **10/20（50%）** |
| P10–P90 标签 | 15/19 | **18/19（94.7%）** | 8/20 | **17/20（85%）** |

A 仍有过度覆盖。区间分数在 A 变差，在 B 改善；旧 A 曾被用于旧宽度校准，也不是公平的独立比较。全部原始分数和区间分数保存在 `interval-audit.json`。因此继续称 **uncalibrated residual bands**，不声称 50%/80% 概率保证。LOO 相关性、重用折、中心全量重拟合及未计 odds 误差均保留。

Veda 的 P25–P75 为 **$5,446,992–$96,504,850**；P10–P90 为 **$1,687,813–$311,445,195**。128 次固定选择 pairs bootstrap 的名次范围是 **1–2**，它也不是校准置信区间。

## 农场与界面

保持 $10,000 cap、7.5% drop share、84 天、4% T-bill、$25/hour 的明示情景假设。全部 198 行的净收益、net/hour、双门槛和敏感性随新估值重算。Privacy / Options Vault 类别缺少足以证明可执行 yield 路径的字段，改为 research-only Product review / Skip；默认 **62/198 Farm now**。本金损失、税与实际分配机制未观测，仍明确未计。

八步计划的本金、gas/产品费、分钟与交易数逐项对账；12 个抵押铸币计划继续保留完整 **13-call** 生命周期预算。选定 cap/horizon 会同步投影到计划文本、监控分钟和情景经济学；导出保留情景参数与父子关系标记。

参考三张图只用于证据顺序和设计。既有证据卡、758 总账堆叠条、真实完整性条、bootstrap 范围、odds 条、P25–P75、verdict/net/hour、三个滑杆、CSV/JSON，以及详情的价值桥、六个同行、拟合散点、敏感性/盈亏平衡、八步计划均保留。封面与模型页更新为新双折数字，并增加完整 300 配置审计、分段可靠性和版本代表说明。没有复制参考估值或代码。

## 规定门禁：全部 PASS

- **`node scripts/check.mjs`：exit 0 / PASS**。198 个唯一 slug；rank 恰为 1..198，正整数降序；watchlist 40/40；每行 8 步且字符串符合 20–600 字符；无 HTTP(S) 外链。日志 `evidence/round10/check.log`。
- **`node scripts/model-check.mjs`：exit 0 / PASS**。从原快照独立构建 cohort/分组，Cholesky IRLS 与 rank-sum AUC 复算全部 **300** 候选、双折决定、系数、分段校准、84 个同行预测、LOO 残差带、198 个整数值、版本标记与全部 **128 次** bootstrap。另验证训练系数不使用留出标签、去重/输入顺序、758 总账/checksum、费用/时间/交易账、全部 198 个详情模板、情景经济学、组合筛选/排序、真实 JSON/CSV Blob 内容及计划参数投影。日志 `model-check.log`；数值 `independent-check.json`。此为独立数值与 DOM-free 实现检查，不冒称 Chromium 渲染。
- **`node scripts/determinism-check.mjs`：exit 0 / PASS**。先清空 `evidence/round10/clean-build-a/` 和 `out/`，各构建一次；**11 个文件逐一 Buffer.equals**，文件集完全相同。日志 `determinism.log`，逐文件哈希/源码/输入摘要见 `determinism.json`。

Dashboard 完整生成源码为 **61,100 bytes < 64,000**：app.css 11,900；app.js 29,186；detail.js 10,670；index.html 517；生成 model-audit.js 8,827。Dossier **1,124,577 bytes**，逐字节等于未改 vendor `buildDossier` 输出。

完整性：总和 **835220134**；FNV checksum **ac941d88**；watchlist **40/40**；ledger **758/758**。

| 两次干净构建的关键产物 | 相同 SHA-256 |
| --- | --- |
| board.json | `15b8318bd3d9e6aa8fbfab41f200491967f2dce2cae5e2724ec9e28d418f8d37` |
| data.js | `3e7102eae3a0f2bdd6ffb10eb28247744d14f7cd6eef20e6b9cd0a1773b013d1` |
| dossier.json | `8e9e930ac69d96f180092da10e920093c673f99abe9a20186282dca5a6826282` |

门禁、输入/产物/源码摘要和保护文件检查总清单为 `evidence/round10/gates.json`。模型说明在 `MODEL.md`；逐行估值变化在 `valuation-changes.json`。

## 保留的边界与视觉验证限制

- Odds 仍是横截面 token-record 代理，未证明未来发币或 horizon 内发币概率；没有实际 launch dates。
- 两个 Round 9 公开折被本轮重用选配置，300 次探索及诊断扩展有选择偏差，不能称为独立最终测试。
- Residual bands 和 bootstrap rank ranges 仍未校准，未计 odds 误差。
- Off-list 与版本代表的父子关系仍未解析；总额可能重叠，不是独立行业价值。新增资格不是已验证独立 token 权利。
- 真实 Chromium 交互检查尝试发生 `ECONNRESET`；单独启动探针确认 `sandbox_host_linux.cc:41 shutdown: Operation not permitted`、`EPERM / SIGABRT`，没有渲染输出。证据在 `browser-attempt.log`、`browser-probe.json`。**浏览器与移动端视觉验证未通过，未伪造新截图证明。**
- `screenshots/`、`screenshots-proof.json`、vendor 和原标准 checker 与本轮入场哈希完全相同。协调员在本轮开始前已更新过图片/proof，所以以 `evidence/round10/protected.json` 为入场基准；差异另存 `incoming-protected-diff.json`。标准门禁明确报告截图内容 stale / UNVERIFIED，需协调员重拍。

本轮未运行 `scripts/capture.mjs`、未编辑截图/proof/vendor、未 git commit、未启动子 agent；串行执行。没有重新查询公开竞赛名次，因此不声称竞赛名次或胜率变化。
