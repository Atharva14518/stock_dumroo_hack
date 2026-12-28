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

const { explain } = await import("../public/plain-language.mjs");
for (const [score, expected] of [
  [0, "hold off"],
  [2, "hold off"],
  [3, "wait"],
  [4, "consider"],
  [5, "consider"],
]) {
  const d = {
    index: "S&P 500",
    stale: false,
    f: {
      score,
      enter: score >= 4,
      values: [0.1, 0.02, 3, 0.3, 0.04],
      votes: Array.from({ length: 5 }, (_, i) => i < score),
    },
  };
  const summary = explain(d);
  assert.equal(summary.good.length, score);
  assert.equal(summary.bad.length, 5 - score);
  assert.ok(summary.action.includes(expected));
  assert.ok(explain({ ...d, stale: true }).action.includes("newer"));
}
const { matchIndian, mergeNews, safeLink, recent } = await import(
  "../lib/news.mjs"
);
assert.equal(safeLink("javascript:bad"), null);
assert.equal(recent(Date.now() - 8 * 86400000), false);
const matched = matchIndian(
  [
    { title: "Infosys shares rise", time: 1 },
    { title: "IT stocks rise", time: 2 },
    { title: "Unrelated business news", time: 3 },
  ],
  [["INFY.NS", "Infosys"]],
  "IT services",
);
assert.deepEqual(
  matched.map((s) => s.symbols),
  [["INFY.NS"], []],
);
assert.equal(mergeNews([...matched, ...matched]).length, 2);
console.log("Passed beginner verdicts and news matching checks.");
