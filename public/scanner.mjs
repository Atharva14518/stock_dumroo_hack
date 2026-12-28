const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const pct = (n) => (n > 0 ? "+" : "") + (100 * n).toFixed(2) + "%";
const fmt = (n, c) =>
  new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: c,
    maximumFractionDigits: 2,
  }).format(n);
const ticker = /^[A-Z][A-Z0-9-]{0,14}(\.NS)?$/;
const catalogue = [
  ["RELIANCE.NS", "Reliance Industries", "NSE"],
  ["NVDA", "NVIDIA", "Nasdaq"],
  ["AAPL", "Apple", "Nasdaq"],
  ["INFY.NS", "Infosys", "NSE"],
  ["INFY", "Infosys", "NYSE"],
  ["HDFCBANK.NS", "HDFC Bank", "NSE"],
  ["TCS.NS", "Tata Consultancy Services", "NSE"],
  ["MSFT", "Microsoft", "Nasdaq"],
  ["TSLA", "Tesla", "Nasdaq"],
].map(([symbol, name, exchange]) => ({ symbol, name, exchange }));
let research,
  range = 63,
  requestId = 0,
  searchId = 0,
  timer,
  pending = "";
const oldViews = ["#desk", "#ledger", "#lab", "#method"];
if (oldViews.includes(location.hash))
  location.replace("/replay.html" + location.hash);
async function api(path) {
  const response = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(24000),
  });
  const data = await response.json();
  if (!response.ok)
    throw Error(data.error || "Request failed. Please try again.");
  return data;
}
function clearMenu() {
  clearTimeout(timer);
  searchId++;
  $("matches").hidden = true;
}
function options(items) {
  const menu = $("matches");
  menu.replaceChildren();
  for (const item of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML =
      "<b>" +
      esc(item.symbol) +
      "</b><span>" +
      esc(item.name) +
      "</span><em>" +
      esc(item.exchange) +
      "</em>";
    b.onclick = () => load(item.symbol);
    menu.append(b);
  }
  menu.hidden = !items.length;
}
async function lookup(q, submit = false) {
  const id = ++searchId,
    upper = q.toUpperCase();
  let items = [];
  try {
    items = (await api("search?q=" + encodeURIComponent(q))).matches;
  } catch {
    items = catalogue.filter((x) =>
      (x.name + " " + x.symbol).toUpperCase().includes(upper),
    );
  }
  if (id !== searchId) return;
  if (submit) {
    const exact = items.find((x) => x.symbol === upper);
    if (exact || (!items.length && ticker.test(upper))) return load(upper);
    if (items.length === 1) return load(items[0].symbol);
    $("notice").textContent = items.length
      ? "Choose the listing and exchange below."
      : "No supported listing found. Try a US ticker or an NSE ticker such as TCS.NS.";
  }
  options(items);
}
$("query").oninput = () => {
  clearMenu();
  const q = $("query").value.trim();
  if (q.length >= 2) timer = setTimeout(() => lookup(q), 240);
};
$("query").onkeydown = (e) => {
  if (e.key === "Escape") clearMenu();
  if (e.key === "ArrowDown" && !$("matches").hidden) {
    e.preventDefault();
    $("matches").querySelector("button")?.focus();
  }
};
$("matches").onkeydown = (e) => {
  if (e.key === "Escape") {
    clearMenu();
    $("query").focus();
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    (e.key === "ArrowDown"
      ? e.target.nextElementSibling
      : e.target.previousElementSibling
    )?.focus();
  }
};
document.addEventListener("click", (e) => {
  if (!e.target.closest(".searchbar")) clearMenu();
});
$("search").onsubmit = (e) => {
  e.preventDefault();
  clearMenu();
  const q = $("query").value.trim();
  if (!q) return $("query").focus();
  if (q.length === 1 && ticker.test(q.toUpperCase()))
    return load(q.toUpperCase());
  lookup(q, true);
};
document
  .querySelectorAll("[data-s]")
  .forEach((b) => (b.onclick = () => load(b.dataset.s)));
function facts(d) {
  const [trend, relative, breadth, efficiency, recovery] = d.f.values;
  return [
    [
      "Price trend",
      pct(trend),
      trend > 0
        ? "Above the 50-session average."
        : "At or below the 50-session average.",
    ],
    [
      "Market leadership",
      pct(relative).replace("%", " pp"),
      "20-session return spread versus " + d.index + ".",
    ],
    [
      "Market breadth",
      breadth + " / 3",
      "Reference stocks up over 10 sessions: " + d.peers.join(", ") + ".",
    ],
    [
      "Path efficiency",
      efficiency.toFixed(2),
      "Net progress divided by distance travelled. A reading above 0.20 passes.",
    ],
    [
      "Shock recovery",
      pct(recovery),
      "Distance from the close before the largest daily drop in 20 sessions.",
    ],
  ];
}
function plot() {
  const d = research,
    series = d.bars.slice(-range),
    prices = series.map((b) => b.close);
  const min = Math.min(...prices),
    max = Math.max(...prices),
    pad = (max - min) * 0.09 || max * 0.01,
    lo = min - pad,
    hi = max + pad;
  const w = 700,
    h = 196,
    left = 59,
    right = 690,
    top = 8,
    bottom = 143;
  const x = (i) => left + ((right - left) * i) / Math.max(1, series.length - 1);
  const y = (n) => bottom - ((bottom - top) * (n - lo)) / (hi - lo);
  const path = prices
    .map((n, i) => (i ? "L" : "M") + x(i).toFixed(2) + " " + y(n).toFixed(2))
    .join(" ");
  const maxVolume = Math.max(1, ...series.map((b) => b.volume || 0));
  const volume = series
    .map(
      (b, i) =>
        '<rect x="' +
        x(i) +
        '" y="' +
        (177 - (22 * (b.volume || 0)) / maxVolume) +
        '" width="' +
        Math.max(1, ((right - left) / series.length) * 0.65) +
        '" height="' +
        (22 * (b.volume || 0)) / maxVolume +
        '" fill="#427461"/>',
    )
    .join("");
  const grid = Array.from({ length: 4 }, (_, i) => {
    const n = lo + ((hi - lo) * i) / 3;
    return (
      '<path d="M' +
      left +
      " " +
      y(n) +
      "H" +
      right +
      '" stroke="#34433e" stroke-dasharray="2 5"/><text x="1" y="' +
      (y(n) + 3) +
      '">' +
      n.toLocaleString("en-US", { maximumFractionDigits: 1 }) +
      "</text>"
    );
  }).join("");
  $("plot").innerHTML =
    '<svg class="plot" viewBox="0 0 700 196" role="img" aria-label="Daily closing prices and trading volume"><defs><linearGradient id="fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#aee391" stop-opacity=".23"/><stop offset="1" stop-color="#aee391" stop-opacity=".01"/></linearGradient></defs>' +
    grid +
    '<path d="' +
    path +
    "L" +
    right +
    " " +
    bottom +
    "H" +
    left +
    'Z" fill="url(#fill)"/><path d="' +
    path +
    '" fill="none" stroke="#cbef9d" stroke-width="2.4"/>' +
    volume +
    '<text x="' +
    left +
    '" y="194">' +
    series[0].date +
    '</text><text x="' +
    right +
    '" y="194" text-anchor="end">' +
    series.at(-1).date +
    '</text><path id="cross" stroke="#b9c9b5" stroke-dasharray="2 2"/></svg>';
  const describe = (i) => {
    const b = series[i];
    $("point").textContent =
      b.date +
      " · Close " +
      fmt(b.close, d.currency) +
      " · Vol " +
      (b.volume ?? 0).toLocaleString();
    $("cross").setAttribute("d", "M" + x(i) + " 7V178");
  };
  describe(series.length - 1);
  $("plot").onpointermove = (e) => {
    const r = $("plot").getBoundingClientRect();
    describe(
      Math.max(
        0,
        Math.min(
          series.length - 1,
          Math.round(
            ((((e.clientX - r.left) / r.width) * w - left) / (right - left)) *
              (series.length - 1),
          ),
        ),
      ),
    );
  };
  document
    .querySelectorAll("[data-range]")
    .forEach((b) => b.classList.toggle("active", +b.dataset.range === range));
}
function draw(d) {
  const evidence = facts(d),
    f = d.f,
    passing = evidence.filter((_, i) => f.votes[i]),
    missing = evidence.filter((_, i) => !f.votes[i]);
  const verdict = d.stale
    ? "Refresh needed"
    : f.enter
      ? "Buy setup"
      : f.exit
        ? "Stay out"
        : "Wait for confirmation";
  const reasoning = d.stale
    ? "The latest common close or quote is more than five days old. A current entry call is unavailable."
    : f.enter
      ? "The entry rule passed on the latest aligned close. " +
        (missing.length
          ? missing[0][0] + " is the dissenting factor."
          : "All five factors supported the setup.")
      : f.exit
        ? "The strategy avoids a new position at this close. " +
          missing
            .slice(0, 2)
            .map((x) => x[0])
            .join(" and ") +
          " failed the entry checks."
        : "Three factors passed. The strategy waits for one more supporting vote before opening a paper position.";
  const review = d.stale
    ? "Check the exchange timestamp and retry when a newer session is available."
    : f.enter
      ? "A close with fewer than four positive votes removes the new-entry setup."
      : "A new entry needs " +
        (4 - f.score) +
        " more positive " +
        (4 - f.score === 1 ? "vote" : "votes") +
        ". " +
        (passing.length
          ? passing[0][0] + " already supports the setup."
          : "All five checks currently fail.");
  const instant = new Date(d.time * 1000).toLocaleString("en-GB", {
    timeZone: d.timezone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  const sim = d.replay;
  $("result").innerHTML =
    '<div class="grid"><section class="card"><div class="tools"><div><span class="symbol">' +
    esc(d.symbol) +
    "</span> <small>" +
    esc(d.exchange) +
    '</small></div><button class="quiet" id="refresh">↻ Refresh quote</button></div><h2>' +
    esc(d.name) +
    '</h2><div class="quote-line"><b class="price">' +
    fmt(d.quote, d.currency) +
    "</b>" +
    (d.change === null
      ? ""
      : '<b class="' +
        (d.change >= 0 ? "gain" : "loss") +
        '">' +
        pct(d.change) +
        "</b>") +
    '</div><p class="meta">Quote ' +
    esc(instant) +
    " · " +
    esc(d.timezone) +
    ' · May be delayed</p><div id="plot"></div><div class="legend"><span id="point"></span><div class="ranges">' +
    [
      [21, "1M"],
      [63, "3M"],
      [126, "6M"],
      [252, "1Y"],
    ]
      .map(([n, t]) => '<button data-range="' + n + '">' + t + "</button>")
      .join("") +
    '</div></div></section><section class="card decision"><small>Five-factor conclusion</small><h2>' +
    verdict +
    "</h2><p>" +
    esc(reasoning) +
    '</p><div class="votes">' +
    f.votes.map((v) => '<i class="' + (v ? "yes" : "") + '"></i>').join("") +
    '</div><span class="meta">' +
    f.score +
    " / 5 positive factors · Close of " +
    esc(d.asOf) +
    "</span><hr><small>What would change the call?</small><p>" +
    esc(review) +
    '</p><hr><p class="meta">Model stop distance for a hypothetical new entry <b>' +
    (100 * f.stop).toFixed(2) +
    '%</b>. Gaps can exceed this distance.</p></section></div><section class="section"><div class="section-head"><h2>Evidence behind the call</h2><small>Completed daily sessions</small></div><div class="facts">' +
    evidence
      .map(
        ([name, val, note], i) =>
          '<article class="card fact"><small class="' +
          (f.votes[i] ? "pass" : "miss") +
          '">' +
          (f.votes[i] ? "● Pass" : "○ Miss") +
          "</small><h3>" +
          name +
          "</h3><strong>" +
          esc(val) +
          "</strong><p>" +
          esc(note) +
          "</p></article>",
      )
      .join("") +
    "</div></section>" +
    (sim
      ? '<section class="section card"><div class="section-head"><h2>How the rule performed on ' +
        esc(d.symbol) +
        "</h2><small>" +
        sim.sessions +
        ' sessions · historical simulation</small></div><div class="stats">' +
        [
          ["Strategy return", pct(sim.ret)],
          ["Buy & hold", pct(sim.benchmark)],
          ["Max drawdown", (sim.dd * 100).toFixed(2) + "%"],
          ["Closed trades", sim.trades],
        ]
          .map(
            ([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>",
          )
          .join("") +
        "</div><p>" +
        esc(sim.start) +
        " to " +
        esc(sim.end) +
        ' · 10,000 units of starting currency · next-close fills · 0.10% per side · 50% position cap. Reference basket chosen by market. <a href="/replay.html#method">Strategy rules ↗</a></p></section>'
      : "") +
    '<p class="meta section">Source: <a href="https://finance.yahoo.com/quote/' +
    encodeURIComponent(d.symbol) +
    '/">Yahoo Finance ↗</a> · Quotes checked every minute while visible. Signals use adjusted closes shared by the stock, index and three reference stocks. Chart shows reported closes.</p>';
  $("refresh").onclick = () => load(d.symbol, true);
  document.querySelectorAll("[data-range]").forEach(
    (b) =>
      (b.onclick = () => {
        range = +b.dataset.range;
        plot();
      }),
  );
  plot();
}
async function load(symbol, refresh = false) {
  const id = ++requestId;
  clearMenu();
  pending = symbol;
  if (!refresh) {
    $("query").value = symbol;
    research = null;
    range = 63;
    $("result").innerHTML =
      '<div class="card skeleton">Gathering prices and evaluating five factors…</div>';
  }
  $("result").setAttribute("aria-busy", "true");
  $("notice").textContent = refresh ? "Checking the latest quote…" : "";
  try {
    const d = await api("research?symbol=" + encodeURIComponent(symbol));
    if (id !== requestId) return;
    research = d;
    draw(d);
    $("notice").textContent = "";
    history.replaceState(null, "", "/?symbol=" + encodeURIComponent(d.symbol));
  } catch (e) {
    if (id !== requestId) return;
    $("notice").textContent =
      (research
        ? "Refresh failed. Showing the last timestamped result. "
        : "") + e.message;
    if (!research) {
      $("result").innerHTML =
        '<button class="quiet" id="retry">Retry lookup</button>';
      $("retry").onclick = () => load(symbol);
    }
  } finally {
    if (id === requestId) {
      pending = "";
      $("result").setAttribute("aria-busy", "false");
    }
  }
}
setInterval(() => {
  if (
    !document.hidden &&
    research &&
    !pending &&
    $("matches").hidden &&
    document.activeElement !== $("query")
  )
    load(research.symbol, true);
}, 60000);
const initial = (
  new URLSearchParams(location.search).get("symbol") || "RELIANCE.NS"
).toUpperCase();
if (!oldViews.includes(location.hash))
  load(ticker.test(initial) ? initial : "RELIANCE.NS");
