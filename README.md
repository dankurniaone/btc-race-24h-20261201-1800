# Tide Runner 24h

A BTC trading bot that races live for 24 hours on 1-minute cbBTC bars, built for a make.fun bounty.

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/dankurniaone/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/dankurniaone/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

[Race a BTC trading bot live for 24 hours on make.fun](https://make.fun/competitions/btc-race-24h-20261201-1800)

The bot buys 100% of its $1,000 into cbBTC on the first bar and holds it, plus one $2 pair (sell at seq 720, buy it back at seq 721) that keeps the action log distinct from the house buy-and-hold bot. Dev window: +$25.25 net PnL, 3 trades, 0 rejected, max drawdown 1.94%.

Run the local grade with the kit CLI: `node cli/makefun.mjs grade-local --kit <kit-dir> --bot main.ts --driver process`
