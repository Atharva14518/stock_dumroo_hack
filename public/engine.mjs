// Daily signal at close t, execution at close t+1. A single long-only position.
export const symbols = ["MSFT", "IBM", "SBUX", "AAPL"];
export const names = [
  "Price trend",
  "Relative strength",
  "Peer participation",
  "Path efficiency",
  "Shock recovery",
];
export const rationale = [
  "A 50-session average filters small daily swings.",
  "Twenty-session performance against the S&P 500 measures leadership.",
  "At least two of the other three stocks rising over ten sessions supports a broad move.",
  "Net progress divided by distance travelled distinguishes a trend from choppy prices.",
  "Our custom factor asks whether the stock reclaimed its pre-drop level after its worst daily fall in twenty sessions.",
];
export const testStart = "2014-01-01";
export const policy = {
  initial: 10000,
  fee: 0.001,
  tradeRisk: 0.01,
  cap: 0.5,
  halt: 0.12,
  target: 0.01,
};
export function parse(csv) {
  const [head, ...lines] = csv.trim().replaceAll('"', "").split(/\r?\n/);
  const keys = head.split(",");
  if (keys.join() !== "MSFT,IBM,SBUX,AAPL,GSPC,Date")
    throw Error("Unexpected data schema");
  let last = "";
  return lines.map((line) => {
    const values = line.split(",");
    const row = Object.fromEntries(
      keys.map((k, i) => [k, k === "Date" ? values[i] : Number(values[i])]),
    );
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(row.Date) ||
      row.Date <= last ||
      [...symbols, "GSPC"].some((k) => !Number.isFinite(row[k]) || row[k] <= 0)
    )
      throw Error("Invalid price row");
    last = row.Date;
    return row;
  });
}
export function signal(rows, i, symbol, omit = -1, universe = symbols) {
  const price = rows[i][symbol],
    window = rows.slice(i - 49, i + 1);
  const ratio = (key, days) => rows[i][key] / rows[i - days][key] - 1;
  const trend = price / (window.reduce((s, r) => s + r[symbol], 0) / 50) - 1;
  const relative = ratio(symbol, 20) - ratio("GSPC", 20);
  const peers = universe.filter((k) => k !== symbol && ratio(k, 10) > 0).length;
  let path = 0,
    worst = Infinity,
    level = price,
    variance = 0,
    mean = 0;
  for (let j = i - 19; j <= i; j++) {
    const prev = rows[j - 1][symbol],
      delta = rows[j][symbol] - prev,
      ret = delta / prev;
    path += Math.abs(delta);
    mean += ret / 20;
    variance += (ret * ret) / 20;
    if (ret < worst) {
      worst = ret;
      level = prev;
    }
  }
  const efficiency = path ? (price - rows[i - 20][symbol]) / path : 0;
  const recovery = price / level - 1;
  const values = [trend, relative, peers, efficiency, recovery];
  const votes = [
    trend > 0,
    relative > 0,
    peers >= 2,
    efficiency > 0.2,
    recovery >= 0,
  ];
  const active = votes.filter((_, k) => k !== omit);
  const score = active.filter(Boolean).length,
    fraction = score / active.length;
  return {
    values,
    votes,
    score,
    fraction,
    enter: fraction >= 0.8,
    exit: fraction <= 0.4,
    stop: Math.min(
      0.12,
      Math.max(0.03, 3 * Math.sqrt(Math.max(0, variance - mean * mean))),
    ),
  };
}
export function simulate(
  rows,
  symbol,
  start,
  end,
  omit = -1,
  universe = symbols,
) {
  const p = policy;
  let cash = p.initial,
    qty = 0,
    entry,
    peak = cash,
    dd = 0,
    halt = false,
    pending = null,
    months = [],
    trades = [],
    curve = [],
    receipts = [],
    fees = 0;
  let month = "",
    base = cash,
    benchQty = p.initial / (rows[start][symbol] * (1 + p.fee));
  for (let i = start; i <= end; i++) {
    const row = rows[i],
      px = row[symbol],
      date = row.Date;
    if (date.slice(0, 7) !== month) {
      month = date.slice(0, 7);
      base = curve.at(-1)?.equity ?? p.initial;
      months.push({ month, ret: 0 });
    }
    const sell = (why, decisionDate) => {
      const gross = qty * px,
        fee = gross * p.fee;
      fees += fee;
      cash += gross - fee;
      trades.push({
        entry: entry.date,
        exit: date,
        entrySignal: entry.signal,
        exitSignal: decisionDate,
        why,
        qty,
        pnl: gross - fee - entry.cost,
      });
      qty = 0;
    };
    if (pending?.side === "Buy" && i < end) {
      qty = Math.floor(
        Math.min(
          (cash * p.cap) / (px * (1 + p.fee)),
          (cash * p.tradeRisk) / (px * (pending.stop + 2 * p.fee)),
        ),
      );
      if (qty) {
        const gross = qty * px;
        fees += gross * p.fee;
        entry = {
          date,
          signal: pending.date,
          stop: px * (1 - pending.stop),
          cost: gross * (1 + p.fee),
        };
        cash -= entry.cost;
      }
    } else if (pending?.side === "Sell" && qty) sell(pending.why, pending.date);
    if (i === end && qty) sell("Scheduled end of test", date);
    const equity = cash + qty * px;
    peak = Math.max(peak, equity);
    const draw = 1 - equity / peak;
    dd = Math.max(dd, draw);
    if (draw >= p.halt) halt = true;
    const f = signal(rows, i, symbol, omit, universe);
    let side = "Stay out",
      why = "Entry needs 80% positive votes.";
    if (qty) {
      side = "Hold";
      why = "Position remains inside exit limits.";
      if (halt || px <= entry.stop || f.exit) {
        side = "Sell";
        why = halt
          ? "Portfolio drawdown limit"
          : px <= entry.stop
            ? "Closing stop breached"
            : "Factor support at or below 40%";
      }
    } else if (halt) {
      why = "Portfolio drawdown lock is active.";
    } else if (f.enter) {
      side = "Buy";
      why = "Factor support at or above 80%.";
    }
    pending = { side, why, stop: f.stop, date };
    receipts.push({ ...pending, f, equity, qty, price: px, halt, index: i });
    months.at(-1).ret = equity / base - 1;
    curve.push({
      date,
      equity,
      benchmark: benchQty * px * (i === end ? 1 - p.fee : 1),
    });
  }
  return {
    curve,
    trades,
    months,
    receipts,
    dd,
    fees,
    ret: curve.at(-1).equity / p.initial - 1,
    benchmark: curve.at(-1).benchmark / p.initial - 1,
    wins: trades.filter((t) => t.pnl > 0).length,
    hits: months.filter((m) => m.ret >= p.target).length,
  };
}
