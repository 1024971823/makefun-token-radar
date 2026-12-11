# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/1024971823/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/1024971823/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar uses the v1.3 peer-calibrated value model described in [MODEL.md](MODEL.md) to rank 171 pre-token protocols by implied value from a frozen DefiLlama snapshot. The dashboard supports sorting, combined search, category and chain filtering, and protocol detail views with value breakdowns. Each ranked protocol includes a six-step farm plan with a $50 principal cap, a shared spend ceiling, a withdrawal test and an explicit exit. The dollar scale comes from 84 distinct recorded-token peers; one-week TVL spikes are seasoned before valuation.

## Run it

```sh
node main.ts --input /home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json --output out
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
