import { markets, groupFor } from "./peer-groups.mjs";
import { explain } from "./plain-language.mjs";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const pct = (n) => (n > 0 ? "+" : "") + (100 * n).toFixed(2) + "%";
const dateLabel = (time) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(time);
let version = 0;
const selection = () =>
  Array.from(
    document.querySelectorAll("#choices input:checked"),
    (el) => el.value,
  );
function invalidate() {
  version++;
  $("comparison").replaceChildren();
  $("headlines").replaceChildren();
  $("go").disabled = selection().length < 2;
}
function choices(preferred = []) {
  const options = markets[$("market").value][$("theme").value];
  const selected = preferred.length
    ? preferred
    : options.slice(0, 2).map(([s]) => s);
  $("choices").innerHTML = options
    .map(
      ([s, n]) =>
        `<label><input type="checkbox" value="${s}" ${selected.includes(s) ? "checked" : ""}><span><b>${esc(n)}</b><small>${esc(s)}</small></span></label>`,
    )
    .join("");
  invalidate();
}
function themes(preferred) {
  const all = Object.keys(markets[$("market").value]);
  $("theme").replaceChildren(...all.map((t) => new Option(t, t)));
  if (all.includes(preferred)) $("theme").value = preferred;
}
$("market").onchange = () => {
  themes();
  choices();
};
$("theme").onchange = () => choices();
$("choices").onchange = invalidate;
async function get(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(24000) });
  if (!response.ok) throw Error("Data unavailable");
  return response.json();
}
function statsOnSameDates(stocks) {
  const histories = stocks.map(
    (s) => new Map(s.bars.map((b) => [b.date, b.adjusted])),
  );
  const cutoff = stocks.map((s) => s.asOf).sort()[0];
  const dates = [...histories[0].keys()]
    .filter((date) => date <= cutoff && histories.every((h) => h.has(date)))
    .sort()
    .slice(-21);
  if (dates.length !== 21) return null;
  return {
    start: dates[0],
    end: dates.at(-1),
    returns: histories.map((h) => h.get(dates.at(-1)) / h.get(dates[0]) - 1),
  };
}
function results(stocks, missing) {
  const unavailable = missing.length
    ? `<p class="message">Could not load ${missing.map(esc).join(", ")}. Use Compare selected stocks to retry.</p>`
    : "";
  if (!stocks.length) return unavailable;
  const window = stocks.length >= 2 ? statsOnSameDates(stocks) : null;
  const rows = [
    [
      "Latest price",
      stocks.map((s) =>
        new Intl.NumberFormat(s.currency === "INR" ? "en-IN" : "en-US", {
          style: "currency",
          currency: s.currency,
        }).format(s.quote),
      ),
    ],
    [
      "Quote time",
      stocks.map(
        (s) =>
          new Intl.DateTimeFormat("en-GB", {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: s.timezone,
          }).format(s.time * 1000) +
          " · " +
          s.timezone,
      ),
    ],
    ["Last day analyzed", stocks.map((s) => s.asOf)],
    [
      "What the model would do",
      stocks.map((s) =>
        s.stale
          ? "Wait for fresh prices"
          : s.f.enter
            ? "Consider a practice buy"
            : s.f.score === 3
              ? "Wait for another sign"
              : "Hold off on buying",
      ),
    ],
    ["Checks in favor", stocks.map((s) => s.f.score + " of 5")],
    [
      "20-day price change¹",
      stocks.map((_, i) => (window ? pct(window.returns[i]) : "Unavailable")),
    ],
    [
      "What stands out",
      stocks.map((s) => {
        const simple = explain(s);
        return s.stale ? simple.why : simple.good[0] || simple.bad[0];
      }),
    ],
    [
      "Reason for caution",
      stocks.map((s) =>
        s.stale
          ? "The last available price is too old."
          : explain(s).bad.at(-1) ||
            "Even with all five checks passing, the price can fall.",
      ),
    ],
  ];
  let takeaway = "A comparison needs data from at least two companies.";
  if (stocks.length >= 2) {
    if (window) {
      const best = Math.max(...window.returns),
        leaders = stocks
          .filter((_, i) => Math.abs(window.returns[i] - best) < 1e-9)
          .map((s) => s.name);
      takeaway =
        leaders.length === stocks.length
          ? "The selected stocks had the same price change over the shared period."
          : leaders.join(" and ") +
            " had the strongest price change in the group (" +
            pct(best) +
            ") over the same 20 trading days.";
      takeaway +=
        " This describes what happened. The buying checks below look at several signs together.";
    } else
      takeaway =
        "There are too few shared trading dates to compare recent price changes reliably.";
  }
  return (
    unavailable +
    `<section class="section simple"><div class="section-head"><h2>How they compare</h2></div><p>${esc(takeaway)}</p></section><div class="matrix" tabindex="0" aria-label="Stock comparison; scroll sideways for more columns"><table><thead><tr><th scope="col">At a glance</th>${stocks.map((s) => `<th scope="col"><a href="/?symbol=${encodeURIComponent(s.symbol)}">${esc(s.name)} ↗</a><small>${esc(s.symbol)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(([label, cells]) => `<tr><th scope="row">${esc(label)}</th>${cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="footnote">${window ? "¹ Adjusted closing prices, " + window.start + " to " + window.end + "." : "¹ Requires 21 shared closing prices."} Each company’s buying checks use its own last completed session.</p>`
  );
}
async function headlines(market, theme, symbols, id) {
  const target = $("headlines");
  target.innerHTML = "<h2>Recent news</h2><p>Checking publishers…</p>";
  try {
    const query = new URLSearchParams({
      market,
      theme,
      symbols: symbols.join(","),
    });
    const { stories, partial } = await get("/api/news?" + query);
    if (id !== version) return;
    target.innerHTML = `<div class="section-head"><h2>Recent news</h2><small>Past seven days</small></div><p>Headlines add context. The five buying checks use price data only.</p>${stories.length ? '<ul class="stories">' + stories.map((s) => `<li><small>${esc(s.symbols.join(" · ") || theme + " · industry coverage")}</small><a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><span>${esc(s.publisher)} · ${dateLabel(s.time)}</span></li>`).join("") + "</ul>" : '<p class="message">No matching headlines were found in the available feeds for the past week.</p>'}${partial ? '<p class="footnote">Some news sources were unavailable.</p>' : ""}`;
  } catch {
    if (id === version)
      target.innerHTML =
        '<h2>Recent news</h2><p class="message">News sources are unavailable. Run the comparison again to retry.</p>';
  }
}
async function compare() {
  const symbols = selection();
  if (symbols.length < 2) return;
  const market = $("market").value,
    theme = $("theme").value,
    id = ++version;
  history.replaceState(
    null,
    "",
    "/compare.html?" +
      new URLSearchParams({ market, theme, symbols: symbols.join(",") }),
  );
  $("comparison").innerHTML =
    '<p class="message">Looking up the selected stocks…</p>';
  const news = headlines(market, theme, symbols, id);
  const list = await Promise.allSettled(
    symbols.map((s) => get("/api/research?symbol=" + encodeURIComponent(s))),
  );
  if (id === version)
    $("comparison").innerHTML = results(
      list.filter((x) => x.status === "fulfilled").map((x) => x.value),
      symbols.filter((_, i) => list[i].status === "rejected"),
    );
  await news;
}
$("pick").onsubmit = (e) => {
  e.preventDefault();
  compare();
};
const params = new URLSearchParams(location.search),
  symbol = params.get("stock"),
  group = groupFor(symbol);
$("market").value =
  group?.market || (params.get("market") === "NSE" ? "NSE" : "US");
themes(group?.theme || params.get("theme"));
const list = markets[$("market").value][$("theme").value].map(([s]) => s);
const selected = group
  ? [symbol, list.find((s) => s !== symbol)]
  : list.filter((s) => (params.get("symbols") || "").split(",").includes(s));
choices(selected.length >= 2 ? selected : []);
compare();
