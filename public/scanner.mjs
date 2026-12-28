import { explain } from "./plain-language.mjs";
import { groupFor } from "./peer-groups.mjs";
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
$("query").onfocus = () => $("query").select();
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
  const w = Math.max(280, Math.round($("plot").clientWidth)),
    h = 196,
    left = 59,
    right = w - 9,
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
        '" fill="#acaac6"/>',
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
      '" stroke="#d9d9e3" stroke-dasharray="2 5"/><text x="1" y="' +
      (y(n) + 3) +
      '">' +
      n.toLocaleString("en-US", { maximumFractionDigits: 1 }) +
      "</text>"
    );
  }).join("");
  $("plot").innerHTML =
    '<svg class="plot" viewBox="0 0 ' +
    w +
    ' 196" role="img" aria-label="Daily closing prices and trading volume"><defs><linearGradient id="fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#7870cb" stop-opacity=".23"/><stop offset="1" stop-color="#7870cb" stop-opacity=".01"/></linearGradient></defs>' +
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
    '" fill="none" stroke="#524ca8" stroke-width="2.4"/>' +
    volume +
    '<text x="' +
    left +
    '" y="194">' +
    series[0].date +
    '</text><text x="' +
    right +
    '" y="194" text-anchor="end">' +
    series.at(-1).date +
    '</text><path id="cross" stroke="#79788e" stroke-dasharray="2 2"/></svg>';
  let selected = series.length - 1;
  const describe = (i) => {
    selected = i;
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
  $("plot").onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      describe(
        Math.min(
          series.length - 1,
          Math.max(0, selected + (e.key === "ArrowRight" ? 1 : -1)),
        ),
      );
    }
  };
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
  document.querySelectorAll("[data-range]").forEach((b) => {
    const active = +b.dataset.range === range;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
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
  const plain = explain(d);
  const reasons = (items, empty) =>
    items.length
      ? "<ul>" +
        items
          .slice(0, 2)
          .map((text) => "<li>" + esc(text) + "</li>")
          .join("") +
        "</ul>"
      : "<p>" + empty + "</p>";
  const plainSection = `<section class="section simple"><div class="section-head"><h2>In plain English</h2><small>For a first-time buyer</small></div><h3>${esc(plain.action)}</h3><p>${esc(plain.why)}</p><div class="two-sides"><div><h4>What looks encouraging?</h4>${reasons(plain.good, "None of the five checks showed an encouraging sign at this close.")}</div><div><h4>Why might I wait?</h4>${reasons(plain.bad, "All five checks passed. Even then, a price rise is uncertain and the stock can still lose money.")}</div></div><a href="/compare.html${groupFor(d.symbol) ? "?stock=" + encodeURIComponent(d.symbol) : ""}">Compare ${groupFor(d.symbol) ? "similar stocks" : "stocks by industry"} →</a></section>`;
  const sim = d.replay;
  const ticks = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI * i) / 5,
      x = Math.cos(angle),
      y = Math.sin(angle);
    return `<line x1="${50 - 36 * x}" y1="${48 - 36 * y}" x2="${50 - 41 * x}" y2="${48 - 41 * y}" stroke="#c8c5da"/>`;
  }).join("");
  const angle = (Math.PI * f.score) / 5;
  const dial = `<svg class="dial" viewBox="0 0 100 55" aria-hidden="true"><path d="M9 48a41 41 0 0 1 82 0" fill="none" stroke="#595874" stroke-width="8"/><path d="M9 48a41 41 0 0 1 82 0" fill="none" stroke="#aea7f3" stroke-width="8" pathLength="5" stroke-dasharray="${f.score} 6"/>${ticks}<path d="M50 48L${50 - 32 * Math.cos(angle)} ${48 - 32 * Math.sin(angle)}" stroke="white" stroke-width="2.5"/><circle cx="50" cy="48" r="4" fill="white"/></svg>`;
  const periods = [
    [21, "1M"],
    [63, "3M"],
    [126, "6M"],
    [252, "1Y"],
  ]
    .map(
      ([n, t]) =>
        `<button data-range="${n}" aria-label="Show ${t} price history">${t}</button>`,
    )
    .join("");
  const change =
    d.change === null
      ? ""
      : `<b class="${d.change >= 0 ? "gain" : "loss"}">${pct(d.change)}</b>`;
  const metrics = sim
    ? [
        ["Strategy return", pct(sim.ret)],
        ["Buy & hold", pct(sim.benchmark)],
        ["Max drawdown", (sim.dd * 100).toFixed(2) + "%"],
        ["Closed trades", sim.trades],
      ]
    : [];
  const summary = sim
    ? `<section class="section simulation"><div class="section-head"><h2>Historical performance</h2><small>${esc(d.symbol)} · ${sim.sessions} sessions</small></div><div class="stats">${metrics.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("")}</div><p>${esc(sim.start)} to ${esc(sim.end)} · 10,000 units of starting currency · next-close fills · 0.10% per side · 50% position cap. <a href="/replay.html#method">Strategy rules ↗</a></p></section>`
    : "";
  $("result").innerHTML =
    `<div class="grid"><section class="card instrument"><div class="tools"><div><span class="symbol">${esc(d.symbol)}</span><small>${esc(d.exchange)} · ${esc(d.currency)}</small></div><button class="quiet" id="refresh">↻ Refresh</button></div><h2>${esc(d.name)}</h2><div class="quote-line"><b class="price">${fmt(d.quote, d.currency)}</b>${change}</div><p class="meta">${esc(instant)} · ${esc(d.timezone)} · May be delayed</p><a class="mobile-verdict" href="#decision">Daily signal <b>${verdict} ↓</b></a><div class="chart-tools"><b>Price &amp; volume</b><div class="ranges">${periods}</div></div><div id="plot" tabindex="0" aria-label="Price history. Use left and right arrows to inspect daily closes."></div><div class="legend"><span id="point"></span></div></section>
  <section class="card decision" id="decision"><small>Daily entry signal</small><h2>${verdict}</h2><p>${esc(reasoning)}</p><div class="scorebox">${dial}<div><b>${f.score} of 5 factors pass</b><span class="meta">Close of ${esc(d.asOf)}</span></div></div><small>What changes the call?</small><p class="review">${esc(review)}</p><div class="riskline"><span>Modeled stop distance<br>Gaps can exceed this level.</span><b>${(100 * f.stop).toFixed(2)}%</b></div></section></div>
  ${plainSection}<section class="section"><div class="section-head"><h2>Factor evidence</h2><small>Latest aligned close · ${esc(d.asOf)}</small></div><div class="facts">${evidence.map(([name, val, note], i) => `<article class="fact"><h3>${esc(name)}</h3><strong>${esc(val)}</strong><p>${esc(note)}</p><small class="${f.votes[i] ? "pass" : "miss"}">${f.votes[i] ? "✓ Pass" : "− Miss"}</small></article>`).join("")}</div></section>${summary}
  <p class="meta section">Source: <a href="https://finance.yahoo.com/quote/${encodeURIComponent(d.symbol)}/">Yahoo Finance ↗</a> · Quotes checked every minute while visible. Signals use adjusted closes shared by the stock, index and three reference stocks. Chart shows reported closes.</p>`;
  document
    .querySelectorAll("[data-s]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.s === d.symbol)),
    );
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
let lastChartWidth = 0;
new ResizeObserver(() => {
  const width = $("plot")?.clientWidth;
  if (research && width && width !== lastChartWidth) {
    lastChartWidth = width;
    plot();
  }
}).observe($("result"));
async function load(symbol, refresh = false) {
  const id = ++requestId;
  clearMenu();
  pending = symbol;
  if (!refresh) {
    document
      .querySelectorAll("[data-s]")
      .forEach((b) => b.setAttribute("aria-pressed", "false"));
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
