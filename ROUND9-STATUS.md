# Round 9 — 本轮构建完成

已从落盘检查点接续完成本轮，保留已有正确拟合实现与旧 v1.3，更新 `out/`，补齐 dashboard、独立复算、文档和两次干净构建证明。规定的 `check.mjs`、`model-check.mjs`、两次字节一致门禁全部通过。浏览器启动受当前沙箱限制，不能声称本轮 Chromium 实测或新截图通过；详见末节。

## 参考图学到了什么

重新阅读了原任务、恢复契约并查看第一名三张公开参考图，只学习设计，没有取得或复制对方代码。采用其证据顺序：封面先给误差与覆盖率，再给完整协议总账、可核验完整性和逐项留出表；榜单并排给价值、odds 代理、排名不稳定性和农场经济学；详情把公式、同行误差与实际行动预算连接起来。不能因参考作品展示漂亮的 AUC/覆盖率就复制其数字。

## 模型怎么改、改善了多少

- `lib/fit.ts`：Huber log-market-cap size curve × logistic token-record proxy。保留值项 size；odds 项 age、growth、category，共保留 4/12 个候选项。两个 placebo 都实际未通过验证门槛，独立复算重现其拒绝结果。
- 固定 FNV1a32 token-group/slug 划分；value 84 个独立定价 token，train/validation/test = 45/19/20；odds 418 条、229 个阳性，划分 = 241/102/75。只用 validation 保留项，test 不选项；最终全量重拟合用于榜单。
- 价值为 log10 USD Huber（delta=.5、slope ridge=.1）；odds logistic ridge=1；最多 40 次 IRLS。价值保留门槛为 validation RMSE 改善 ≥2%；odds 为 Brier 改善 ≥1% 且 AUC 增加 ≥.005。完整公式、特征、系数与所有阶段见 `MODEL.md`、Model & validation 页面和 `evidence/round9/metrics.json`。
- 128 次固定选择的 pairs bootstrap 重拟合给出 P10–P90 名次范围。`lib/farm.ts` 给出显式假设下的 pro-rata drop、费用、净收益、净收益/小时和 T-bill 门槛。
- `lib/legacy-v13.ts` 保留旧模型；重新计算全部 171 个旧 rank/slug/整数估值，与原 `baseline-v13.json` 逐项相同，证明保留结果无漂移（`legacy-check.json`）。

| 指标 | 比较基线 | v2 最终留出集 |
| --- | ---: | ---: |
| 价值 RMSE log10，n=20 | v1.3 同训练集重拟合 anchor：1.0487795865 | **0.9849444368**，改善 **6.09%** |
| 价值中位倍数误差，n=20 | 4.5788684935× | **4.0233811261×**，改善 **12.13%** |
| Odds 代理 Brier，n=75 | 训练基准率：0.2427334241 | **0.2180656431**，改善 **10.16%** |
| Odds 代理 AUC，n=75 | 0.5000000000 | **0.6592592593** |
| P25–P75 价值残差带覆盖，n=20 | 标签名义中间 50% | **2/20 = 10%**，未校准 |
| P10–P90 价值残差带覆盖，n=20 | 标签名义中间 80% | **8/20 = 40%**，未校准 |

同训练/测试划分的旧模型比较避免用全量旧 anchor 泄漏测试价格。v1.3 没有概率头，Brier/AUC 比较使用训练基准率，不虚构旧模型概率。Odds 的 category 项虽改善 validation，但使最终 test 比更早阶段变差：页面和文档均披露，没有再用 test 挑模型。价值最终误差仍很大；这些改善只涉及快照中的记录市值和 token-record 标签，不能证明未来发币估值准确。

Placebo：value validation RMSE 0.750140（相对于保留 size 的 0.530646）未通过；odds validation Brier/AUC 0.201041/0.758077（相对于保留模型的 0.200469/0.760000）未通过。完整候选项表在 `MODEL.md`、页面及独立复算报告中。

## 六条设计逐项落地

1. **价值 × odds 及留出证据**：封面与模型页展示实际 validation/test 样本数、全部逐项比较、Brier/AUC、价值 RMSE/倍数误差、旧模型比较与 placebo 拒绝。全系数可展开，全部定价同行可检查。实际发币时间分布无法由当前字段恢复，采用诚实的横截面代理，未编造日期。
2. **封面证据卡条**：样本外倍数误差、两种残差带的实测覆盖、odds Brier/AUC、保留项数、当前情景 Farm now 数和 watchlist 覆盖。默认假设下 Farm now 为 **55/189**，调整控件后重新计算。
3. **协议总账**：**758 = 189 ranked + 416 token-recorded + 153 excluded**。排名构成为 **40 watchlist + 131 early + 18 above-floor off-list**。封面堆叠条与明细分类，Ledger 页面列出全部 758 条；按快照 TVL 点名 Bybit、Bitfinex、Robinhood、WBTC、Binance staked ETH、Coinbase Bridge 等剔除大户。Token-recorded 分类优先于剔除原因，避免重复计数。18 条 off-list 的父子关系未解析，封面、行标记、详情与模型页都提示。
4. **真实完整性条**：前端从系数重新计算 **189/189** 整数值，检查正整数、名次 1..189 与值不升、总和 **$769,320,264**、FNV checksum **cc83d24b**、watchlist **40/40**、ledger **758/758** 与状态分类数；逐行比较可见表的 slug/rank/value 与当前筛选排序结果。读取独立 `board.json`，深比较完整行，支持时复核 SHA-256。读取受阻会显示 unavailable，不假装通过。独立命令行复算也验证了这些数值。
5. **榜单与筛选**：每行含全局名次及 bootstrap 范围、odds 代理条、token-record 条件价值、隐含值与标为 residual band 的 P25–P75、判定/扣费净收益/净收益每小时；资金 cap、drop share、horizon 三个滑杆；搜索、类别、链、watchlist、判定筛选；全局名次保持不变的多列排序；实际 CSV/JSON 下载代码，导出明确保留情景假设。Farm now 筛选按净收益/小时排序。滑杆拖动时保留原控件，释放后更新榜单。
6. **详情**：TVL→拟合系数/size→odds logit→乘积→残差带分步表；最近六个同行及排除该同行的预测/倍数误差；84 个定价 token 的拟合散点图；T-bill 与时间双门槛、敏感性网格、盈亏平衡份额/估值、退出触发；八步成本/本金/耗时/交易数表。选择资金和周期会同步投影到计划，返回榜单保留筛选参数。12 个抵押铸币计划都保留完整 **13-call** 债务生命周期预算。

## 必须保留的诚实性限制

- **没有真实发币日期**：odds 仅为横截面 “token recorded by listed age” 代理。不是未来发币概率，也不是在 horizon 内发币的概率；horizon 不会修改 odds。
- **覆盖差**：P25–P75 仅覆盖 2/20；只能称未校准价值残差带，不能声称 50% 概率区间。它固定 odds，未计 odds 误差；bootstrap 名次范围同样不是校准置信区间。
- **父子关系未解析**：18 条 off-list 为 provisional，TVL/估值可能重叠，不将总和当作独立行业价值。
- 资金、gas/产品费上限、4% T-bill、$25/hour、drop share、20% TVL 退出线均为明示建模/决策假设，非快照观测或真实收益；快照不能确定产品最低额、points、分配规则或实际费用。本金损失未计入情景净收益。

## 门禁与可复核证据

- **`node scripts/check.mjs`：PASS**，日志 `evidence/round9/check.log`。
- **`node scripts/model-check.mjs`：PASS**，日志 `evidence/round9/model-check.log`；数值报告 `independent-check.json`。
- 新检查器不导入生产拟合/特征/指标函数：直接从原快照重新建 cohort/划分/缺失值规则，用独立 **Cholesky IRLS**（生产为 pivoted Gaussian elimination）拟合；AUC 用独立 **rank-sum**（生产为逐对比较）。重新得到所有 stage/保留决定、全量系数、Brier/AUC/RMSE、同测试集 v1.3、残差分位/覆盖、84 个同行预测、418 个标签预测、189 个整数值及全部 **128 次** bootstrap 名次范围。另检验 test 隔离、重复 token 分组、输入顺序、总账/checksum、费用/分钟/交易预算、所有 189 个详情模板和前端算术/筛选/排序。此为数值与 DOM-free 逻辑验证，不冒称浏览器渲染。
- board：**189** 行，slug 唯一；rank 恰为 **1..189** 各一次；值为正整数且随名次不升；watchlist **40/40**；每行 **8** 条 farm_steps，每条 **295–442** 字符，符合 3–12 / 20–600 门禁。
- 完整生成 dashboard：**59,236 bytes < 64,000**，包含 app.css **11,900**、app.js **26,110**、detail.js **10,413**、index.html **517**、生成 model-audit.js **10,296**。相对恢复前 71,242 bytes 减少 **12,006 bytes**；通过删重复 audit 计划文本和紧凑实现节省空间，未删六条所需功能。无任何 HTTP(S) 外链。
- `dossier.json` **987,846 bytes**，与未改动 vendor `buildDossier` 输出逐字节相同。
- vendor、`scripts/check.mjs`、三张截图与 proof 的 SHA-256 均匹配原 `protected.json`。未运行 capture.mjs、未修改 screenshots/ 或 screenshots-proof.json、未 git commit、未启动子 agent。

## 两次干净构建字节一致证明

`node scripts/determinism-check.mjs`：**PASS**。第一次输出到空 `evidence/round9/clean-build-a/`；第二次输出到空 `out/`。对两棵输出树的 **11 个文件逐一 Buffer.equals**，不仅比较摘要；文件集完全相同。证据在 `determinism.log`、`determinism.json`（逐文件字节数与 SHA-256、快照及源码摘要），第一次产物也保留在构建目录内。

| 关键产物 | 两次相同的 SHA-256 |
| --- | --- |
| board.json | `f51e5984e1d0d2e99bbbdc89d24adc705c551b69dd22b0341797d009b20bc19d` |
| data.js | `a5245b334e989e97bd0620d86966954572ec56a2c11734a7bec25430aaac3204` |
| dossier.json | `06eb86a404ec4e53d69dc0449ea53193b9792821c777bef43ba03e41ac513e3e` |

## 榜首与交接边界

当前 **本作品协议榜首是 Veda（veda）**，隐含估值 **$20,854,087**，条件价值 **$50,018,309.79924565** × token-record odds 代理 **41.6929058746%**，最后一步取整。Bootstrap 名次 **1–3**；未校准 P25–P75 为 **$5,872,362–$25,501,208**。

原任务给出的公开竞赛第一名是 teman-rehanja；本轮未重新获取 live feed，不声称当前公开名次或胜率变化。

**视觉验证保留项**：现存 PNG 与 proof 未改，仍是旧版本，标准门禁明确输出 screenshot content UNVERIFIED，需协调员重拍。额外保存了 `scripts/browser-check.mjs` 尝试检查真实交互，但本环境禁止本地 listen（EPERM），直接启动已安装 Chromium 并提供所需 WebGL policy 后仍因 `sandbox_host_linux.cc:41 shutdown: Operation not permitted` 中止。实际错误保存在 `browser-probe.json`。因此未声称本轮 Chromium DOM、移动端视觉或新截图通过；这不影响上列已实际执行并通过的规定数值/产物/确定性门禁。无需在本轮修改截图或编造浏览器通过证据。
