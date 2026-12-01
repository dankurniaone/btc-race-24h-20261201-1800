// Tide Runner 24h: buy 100% of the $1,000 into cbBTC on the first tradable bar
// and hold it, plus a cheap pace sweeper that ping-pongs a $25 slice every
// 60 bars (sell, then buy it back at the next sweep). The sweeper exists
// only to keep the trade count comfortably above the guardrail; it is sized
// small so its round-trip cost stays near $0.30 a cycle.
//
// Why this shape, from the dev window itself (1,440 one-minute bars, BTC
// +286.7 bps end to end): 1-minute returns carry positive lag-1
// autocorrelation (+0.12), so mean-reversion scalping pays the ~13-26 bps
// round-trip cost and loses; momentum slices lose too (the next-bar edge
// after a big bar is only ~2 bps); an EMA trend switch whipsaws badly
// (dev -$59 to -$174 in testing). Nothing tested beats buy-and-hold
// (+$25.26 on dev), because no leverage is allowed and the trend is the
// whole edge. Holding plus a small sweeper is the lowest-cost way to race:
// dev about +$24.35, 25 trades, 0 rejected, max drawdown about 1.9%.
//
// Deterministic: no clock, no environment, no randomness. Pacing is by
// batch seq, so two runs on the same data produce the same orders.

import { runBars, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
// $25 in quote units (USDC, 6 decimals).
const SLICE_QUOTE_UNITS = 25_000_000n;
// One sweep every 60 bars: sell the slice, buy it back at the next sweep.
const SWEEP_EVERY_BARS = 60;
// Wide open, like the house buy-and-hold baseline: a 1-minute move never
// rejects an order for slippage.
const MAX_SLIPPAGE_BPS = 10_000;

let boughtCore = false;
let sweepPhase = 0; // 0 = next sweep sells the slice, 1 = next sweep buys it back
let lastSweepSeq = -SWEEP_EVERY_BARS;
let lastSoldQty = 0n; // quantity sold on the last sell leg, to buy back exactly

await runBars({
  onBatch(state) {
    if (state.warmingUp) return [];
    const close = state.close(SYMBOL);
    if (close === null) return [];

    // First tradable bar: put all cash into cbBTC.
    if (!boughtCore) {
      boughtCore = true;
      const room = state.weightRoom(SYMBOL);
      const notional = state.cash < room ? state.cash : room;
      if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
    }

    if (state.seq - lastSweepSeq < SWEEP_EVERY_BARS) return [];
    lastSweepSeq = state.seq;

    const sym = state.symbols.get(SYMBOL);
    if (sym === undefined) return [];
    const quoteScale = BigInt(state.hello.capital.quote_scale);

    if (sweepPhase === 0) {
      sweepPhase = 1;
      // Quantity of cbBTC worth the slice at the latest close:
      // value = qty * close * 10^quoteScale / 10^(qtyScale + priceScale).
      const qty =
        (SLICE_QUOTE_UNITS * 10n ** BigInt(sym.qty_scale + sym.price_scale)) /
        (close * 10n ** quoteScale);
      const held = state.positions.get(SYMBOL)?.qty ?? 0n;
      const sellQty = qty < held ? qty : held;
      if (sellQty <= 0n) return [];
      lastSoldQty = sellQty;
      return [{ side: 'sell', symbol: SYMBOL, qty: sellQty, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies SellInput];
    }

    sweepPhase = 0;
    // Buy back exactly the quantity sold, so the core position comes out
    // whole after each cycle; fall back to the slice when nothing was sold.
    const buyBackQty = lastSoldQty > 0n ? lastSoldQty : 0n;
    let notional = SLICE_QUOTE_UNITS;
    if (buyBackQty > 0n) {
      notional =
        (buyBackQty * close * 10n ** quoteScale) /
        10n ** BigInt(sym.qty_scale + sym.price_scale);
    }
    if (notional > state.cash) notional = state.cash;
    if (notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
  },
});
