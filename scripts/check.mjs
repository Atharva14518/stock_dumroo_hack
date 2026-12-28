import assert from "node:assert/strict";
import fs from "node:fs";
import { parse, signal, simulate, symbols } from "../public/engine.mjs";
const rows = parse(
  fs.readFileSync(
    new URL("../public/data/prices.csv", import.meta.url),
    "utf8",
  ),
);
const split = rows.findIndex((r) => r.Date >= "2014");
assert.equal(rows.length, 2306);
for (const symbol of symbols) {
  for (const [a, b] of [
    [49, split - 1],
    [split, rows.length - 1],
  ]) {
    const r = simulate(rows, symbol, a, b);
    assert.equal(r.curve.length, b - a + 1);
    assert.equal(r.receipts.at(-1).qty, 0);
    assert.ok(
      Math.abs(r.trades.reduce((sum, t) => sum + t.pnl, 0) - r.ret * 10000) <
        1e-6,
    );
    assert.ok(
      Math.abs(r.months.reduce((n, m) => n * (1 + m.ret), 1) - 1 - r.ret) <
        1e-9,
    );
    for (const t of r.trades) {
      assert.ok(t.entrySignal < t.entry);
      assert.ok(t.exitSignal < t.exit || t.why === "Scheduled end of test");
      assert.ok(t.qty >= 1 && Number.isInteger(t.qty));
    }
    const index = a + 50;
    assert.deepEqual(
      signal(rows, index, symbol),
      signal(rows.slice(0, index + 1), index, symbol),
    );
    const shorter = simulate(rows, symbol, a, index);
    assert.deepEqual(
      shorter.receipts.slice(0, -1),
      r.receipts.slice(0, index - a),
    );
  }
}
console.log("Passed checks across four stocks and both evaluation windows.");
// A sharp overnight loss can overshoot a closing stop. The next fill exits,
// and a breached portfolio limit must keep all later sessions in cash.
const rising = rows.slice(0, 80).map((row, i) => ({
  ...row,
  MSFT: 100 + i,
  AAPL: 100 + i,
  IBM: 100 + i,
  SBUX: 100 + i,
  GSPC: 100,
}));
for (const [shock, reason] of [
  [0.91, "Closing stop breached"],
  [0.4, "Portfolio drawdown limit"],
]) {
  const series = rising.map((r, i) => ({
    ...r,
    MSFT: r.MSFT * (i === 52 ? shock : 1),
  }));
  const trial = simulate(series, "MSFT", 49, 79);
  assert.equal(trial.trades[0].entry, series[50].Date);
  assert.equal(trial.trades[0].exit, series[53].Date);
  assert.equal(trial.trades[0].why, reason);
  if (shock === 0.4)
    assert.ok(trial.receipts.slice(4).every((d) => d.halt && d.qty === 0));
}

// Arbitrary searched tickers must use their three market reference stocks.
// Renaming a stock and its market basket preserves every historical decision.
const basket = ["REF1", "REF2", "REF3"];
const renamed = rows.map((r) => ({
  Date: r.Date,
  EXAMPLE: r.MSFT,
  REF1: r.IBM,
  REF2: r.SBUX,
  REF3: r.AAPL,
  GSPC: r.GSPC,
}));
assert.deepEqual(
  simulate(renamed, "EXAMPLE", split, rows.length - 1, -1, basket),
  simulate(rows, "MSFT", split, rows.length - 1),
);
