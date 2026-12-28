import {
  parse,
  simulate,
  names,
  rationale,
  testStart,
  policy,
} from "./engine.mjs";
const $ = (id) => document.getElementById(id);
const pct = (n) => (100 * n).toFixed(2) + "%",
  signed = (n) => (n > 0 ? "+" : "") + pct(n);
const usd = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const tags = ["desk", "lab", "ledger", "method"];
let rows, start, end, run, at, ablations;
function table(headers, body) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((x) => "<th>" + x + "</th>").join("") +
    "</tr></thead><tbody>" +
    body
      .map(
        (line) =>
          "<tr>" + line.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
function metric(title, value, detail) {
  return (
    '<div class="metric"><small>' +
    title +
    "</small><strong>" +
    value +
    '</strong><p class="sub">' +
    detail +
    "</p></div>"
  );
}
function chart() {
  const w = 660,
    h = 218,
    l = 55,
    r = 10,
    t = 12,
    b = 26;
  const data = run.curve,
    values = data.flatMap((d) => [d.equity, d.benchmark]);
  const lo = Math.floor(Math.min(...values) / 500) * 500,
    hi = Math.ceil(Math.max(...values) / 500) * 500;
  const x = (i) => l + ((w - r - l) * i) / (data.length - 1),
    y = (v) => t + ((hi - v) / (hi - lo)) * (h - t - b);
  const line = (key) =>
    data
      .map(
        (d, i) =>
          (i ? "L" : "M") + x(i).toFixed(1) + " " + y(d[key]).toFixed(1),
      )
      .join(" ");
  let grid = "";
  for (let i = 0; i < 4; i++) {
    const v = lo + ((hi - lo) * i) / 3;
    grid +=
      '<path d="M' +
      l +
      " " +
      y(v) +
      " H" +
      (w - r) +
      '" stroke="#d7dfd2" stroke-dasharray="3 4"/><text x="2" y="' +
      (y(v) + 4) +
      '">$' +
      (v / 1000).toFixed(1) +
      "k</text>";
  }
  return (
    '<svg class="chart" viewBox="0 0 ' +
    w +
    " " +
    h +
    '" role="img" aria-label="Strategy and buy-and-hold equity in US dollars" fill="#59675d" font-size="11" font-family="monospace">' +
    grid +
    '<path fill="none" stroke="#b76e43" stroke-width="1.8" d="' +
    line("benchmark") +
    '"/><path fill="none" stroke="#29754e" stroke-width="2.7" d="' +
    line("equity") +
    '"/><g id="cursor"><path d="M0 ' +
    t +
    " V" +
    (h - b) +
    '" stroke="#354e40" stroke-dasharray="4 3"/><circle id="dot" r="4" fill="#1b5639"/></g><text x="' +
    l +
    '" y="' +
    (h - 4) +
    '">' +
    data[0].date +
    '</text><text x="' +
    (w - r) +
    '" y="' +
    (h - 4) +
    '" text-anchor="end">' +
    data.at(-1).date +
    "</text></svg>"
  );
}
function receipt() {
  const d = run.receipts[at],
    f = d.f,
    last = at === run.receipts.length - 1;
  const raw = f.values.map((n, k) =>
    k === 2 ? n + "/3" : k === 3 ? n.toFixed(2) : signed(n),
  );
  $("receipt").innerHTML =
    '<div class="tag">Decision receipt &nbsp; / &nbsp; ' +
    $("symbol").value +
    "</div><h2>" +
    (last ? "Test closed" : d.side) +
    "</h2><p>" +
    (last ? "The simulation ends in cash at this close." : d.why) +
    '</p><hr><div class="row"><span>Positive factors</span><b>' +
    f.score +
    ' / 5</b></div><div class="row"><span>Closing price</span><b>' +
    usd(d.price) +
    '</b></div><div class="row"><span>Shares at close</span><b>' +
    d.qty +
    '</b></div><div class="row"><span>New-entry stop distance</span><b>' +
    pct(f.stop) +
    '</b></div><hr><div class="datum">As of ' +
    d.date +
    " close</div>";
  $("breakdown").innerHTML = names
    .map(
      (name, k) =>
        '<div class="factor"><b>' +
        name +
        '</b><span class="chip ' +
        (f.votes[k] ? "" : "off") +
        '">' +
        raw[k] +
        " · " +
        (f.votes[k] ? "Pass" : "Miss") +
        "</span><p>" +
        rationale[k] +
        "</p></div>",
    )
    .join("");
  $("day").textContent = d.date;
  $("slider").value = at;
  $("prev").disabled = at === 0;
  $("next").disabled = last;
  const svg = document.querySelector("svg.chart"),
    path = svg.querySelectorAll('path[fill="none"]')[1];
  const xy = path.getAttribute("d").split(/[ML]/)[at + 1].split(" ");
  $("cursor").setAttribute("transform", "translate(" + xy[0] + " 0)");
  $("dot").setAttribute("cy", xy[1]);
}
function desk() {
  $("app").innerHTML =
    '<section class="metrics">' +
    metric("Net strategy return", signed(run.ret), "After modeled costs") +
    metric(
      "Buy & hold",
      signed(run.benchmark),
      $("symbol").value + " · fully invested",
    ) +
    metric("Max drawdown", pct(run.dd), "Peak to closing trough") +
    metric(
      "Winning trades",
      run.trades.length ? pct(run.wins / run.trades.length) : "—",
      run.wins + " of " + run.trades.length + " closed trades",
    ) +
    '</section><div class="grid"><section class="card"><div class="tag">Performance &nbsp; / &nbsp; USD</div><h2>Growth of $10,000</h2><div class="legend"><span><i class="sw"></i> Five-factor strategy</span><span><i class="sw alt"></i> Buy &amp; hold</span></div>' +
    chart() +
    '<div class="controls"><button id="prev" aria-label="Previous session">←</button><input aria-label="Replay session" id="slider" type="range" min="0" max="' +
    (run.curve.length - 1) +
    '"><button id="next" aria-label="Next session">→</button><b id="day" class="datum"></b></div><p class="sub note">Move through sessions to inspect the decision at each close.</p></section><aside id="receipt" class="card receipt"></aside></div><section class="card"><div class="tag">Signal evidence</div><h2>Behind the decision</h2><div id="breakdown"></div></section>';
  $("slider").oninput = (e) => {
    at = +e.target.value;
    receipt();
  };
  $("prev").onclick = () => {
    at--;
    receipt();
  };
  $("next").onclick = () => {
    at++;
    receipt();
  };
  receipt();
}
function lab() {
  ablations ??= names.map((_, k) =>
    simulate(rows, $("symbol").value, start, end, k),
  );
  $("app").innerHTML =
    '<section class="card"><div class="tag">Counterfactual test</div><h2>What did each factor contribute?</h2><p>Remove one vote and repeat the same simulation. A positive contribution means the full strategy earned more in this window. Factors can interact.</p>' +
    table(
      [
        "Factor removed",
        "Return without",
        "Full minus without",
        "Drawdown without",
        "Trades",
      ],
      ablations.map((a, k) => [
        names[k],
        signed(a.ret),
        signed(run.ret - a.ret),
        pct(a.dd),
        a.trades.length,
      ]),
    ) +
    '<p class="note">Entry still requires at least 80% support. With four active factors this requires all four. Exit still triggers at 40% or less.</p></section><section class="card"><h2>How the votes work</h2>' +
    names
      .map(
        (n, k) =>
          '<div class="factor"><b>' +
          n +
          "</b><p>" +
          rationale[k] +
          "</p></div>",
      )
      .join("") +
    "</section>";
}
function ledger() {
  $("app").innerHTML =
    '<section class="metrics">' +
    metric(
      "Monthly target",
      pct(policy.target),
      run.hits + " of " + run.months.length + " periods hit",
    ) +
    metric("Net profit", usd(run.ret * 10000), "Initial capital $10,000") +
    metric("Trading costs", usd(run.fees), "10 basis points per side") +
    metric("Completed trades", run.trades.length, "End position liquidated") +
    '</section><section class="card"><div class="flexhead"><div><div class="tag">Audit trail</div><h2>Trade ledger</h2></div><button id="csv">Download CSV ↓</button></div>' +
    table(
      [
        "Entry signal",
        "Entry fill",
        "Exit signal",
        "Exit fill",
        "Shares",
        "Net P&L",
        "Exit reason",
      ],
      [...run.trades]
        .reverse()
        .map((t) => [
          `<a href="#desk" data-session="${t.entrySignal}" aria-label="Replay entry signal on ${t.entrySignal}">${t.entrySignal}</a>`,
          t.entry,
          t.exitSignal,
          t.exit,
          t.qty,
          usd(t.pnl),
          t.why,
        ]),
    ) +
    '</section><section class="card"><h2>Monthly scorecard</h2><p>Includes partial first and final calendar months.</p>' +
    table(
      ["Period", "Net return", pct(policy.target) + " target"],
      run.months.map((m) => [
        m.month,
        signed(m.ret),
        m.ret >= policy.target ? "Hit" : "Miss",
      ]),
    ) +
    "</section>";
  document.querySelectorAll("[data-session]").forEach(link => {
    link.onclick = () => { at = run.curve.findIndex(day => day.date === link.dataset.session); };
  });
  $("csv").onclick = () => {
    const keys = [
      "entrySignal",
      "entry",
      "exitSignal",
      "exit",
      "qty",
      "pnl",
      "why",
    ];
    const blob = new Blob(
      [
        [
          keys.join(","),
          ...run.trades.map((t) => keys.map((k) => t[k]).join(",")),
        ].join("\n"),
      ],
      { type: "text/csv" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = $("symbol").value + "-" + $("period").value + "-trades.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
function method() {
  $("app").innerHTML =
    '<section class="card method"><div class="tag">Research protocol</div><h2>Rules you can reproduce</h2><h3>Market and evidence</h3><p>Four US equities, each simulated independently. The pinned Plotly snapshot contains 2,306 daily price observations from January 2007 to March 2016. GSPC supplies the market comparison. The source labels stock columns by ticker and provides no adjustment methodology. All figures use the supplied prices. <a href="https://github.com/plotly/datasets/blob/master/stockdata.csv">Source dataset ↗</a></p><h3>Signal and execution</h3><p>Each factor casts one equal vote. Four or five positive votes permit entry, two or fewer trigger exit, and three preserve the current position. Signals formed at the close fill at the following session’s close. The final session liquidates any position. Each side costs 0.10% of traded value.</p><h3>Risk budget</h3><p>Each position uses whole shares, at most 50% of cash, and budgets 1% of capital for a loss at its entry stop including estimated fees. Stop distance is three times trailing 20-session daily volatility, bounded between 3% and 12%. A 12% portfolio drawdown triggers exit and locks future entries. Gaps and delayed fills can exceed both limits.</p><h3>Evaluation</h3><p>Development uses 2007–2013 with 49 sessions of warm-up. The final window starts in 2014 with fresh cash and trailing historical features. Monthly target is ' +
    pct(policy.target) +
    ', measured after costs. Buy-and-hold invests the full budget with fractional shares and identical fee rates.</p><h3>Scope and limits</h3><p>The selected surviving companies introduce selection bias. Daily closes cannot establish intraday fills. This historical teaching tool excludes live orders, leverage, taxes, borrowing, separately credited dividends and predictive language models. The custom shock-recovery vote asks whether the damage from the worst recent selloff has healed.</p><a href="./demo.mp4">Watch the demo ↗</a> · <a href="./report.md">Full backtest report ↗</a> · <a href="./design.pdf">Design and AI log (PDF) ↗</a></section>';
}
function render() {
  const view = tags.includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "desk";
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  ({ desk, lab, ledger, method })[view]();
}
function reset() {
  const split = rows.findIndex((r) => r.Date >= testStart),
    test = $("period").value === "test";
  start = test ? split : 49;
  end = test ? rows.length - 1 : split - 1;
  run = simulate(rows, $("symbol").value, start, end);
  ablations = null;
  at = run.curve.length - 2;
  render();
}
try {
  const response = await fetch("./data/prices.csv");
  if (!response.ok) throw Error("Data unavailable");
  rows = parse(await response.text());
  reset();
  $("symbol").onchange = $("period").onchange = reset;
  window.onhashchange = render;
} catch (e) {
  $("app").textContent = "Historical data could not load. Refresh to retry.";
  console.error(e);
}
