import fs from "node:fs";
import {
  parse,
  simulate,
  symbols,
  names,
  testStart,
  policy,
} from "../public/engine.mjs";
const rows = parse(
  fs.readFileSync(
    new URL("../public/data/prices.csv", import.meta.url),
    "utf8",
  ),
);
const split = rows.findIndex((r) => r.Date >= testStart);
const pct = (n) => (n * 100).toFixed(2) + "%";
const out = [
  "# Signal Ledger | historical backtest",
  "",
  "Initial capital $10,000 for each independent simulation. Target " +
    pct(policy.target) +
    " per calendar month, including partial months. Closing-price fills lag signals by one session. A 0.10% cost applies on both sides. The stock benchmark invests the entire account. The strategy caps exposure at 50%.",
  "",
  "Source: https://github.com/plotly/datasets/blob/master/stockdata.csv",
  "",
];
for (const [label, start, end] of [
  ["Final holdout", split, rows.length - 1],
  ["Development", 49, split - 1],
]) {
  out.push(
    "## " + label + " | " + rows[start].Date + " to " + rows[end].Date,
    "",
    "| Stock | Strategy | Buy & hold | Net profit | Costs | Trades | Win rate | Max drawdown | Target hits |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
  );
  const runs = symbols.map((s) => simulate(rows, s, start, end));
  runs.forEach((r, k) =>
    out.push(
      "| " +
        [
          symbols[k],
          pct(r.ret),
          pct(r.benchmark),
          "$" + (r.ret * 10000).toFixed(2),
          "$" + r.fees.toFixed(2),
          r.trades.length,
          r.trades.length ? pct(r.wins / r.trades.length) : "—",
          pct(r.dd),
          r.hits + "/" + r.months.length,
        ].join(" | ") +
        " |",
    ),
  );
  out.push(
    "",
    "### Monthly returns",
    "",
    "| Month | " + symbols.join(" | ") + " |",
    "|---|---:|---:|---:|---:|",
  );
  runs[0].months.forEach((m, i) =>
    out.push(
      "| " +
        [m.month, ...runs.map((r) => pct(r.months[i].ret))].join(" | ") +
        " |",
    ),
  );
  out.push(
    "",
    "### Factor contribution",
    "",
    "Full-system return minus return with the factor removed, in percentage points. The same vote-share thresholds apply after removal.",
    "",
    "| Factor | " + symbols.join(" | ") + " |",
    "|---|---:|---:|---:|---:|",
  );
  names.forEach((name, k) =>
    out.push(
      "| " +
        [
          name,
          ...symbols.map((s, j) =>
            (
              (runs[j].ret - simulate(rows, s, start, end, k).ret) *
              100
            ).toFixed(2),
          ),
        ].join(" | ") +
        " |",
    ),
  );
  out.push("");
}
fs.writeFileSync(
  new URL("../public/report.md", import.meta.url),
  out.join("\n"),
);
