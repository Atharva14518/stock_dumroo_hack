const headers = {
  "User-Agent": "Mozilla/5.0 (compatible; SignalLedger/1.0)",
  Accept: "application/json",
};
export class FeedError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.status = status;
  }
}
export async function yahoo(path) {
  const response = await fetch("https://query1.finance.yahoo.com" + path, {
    headers,
    signal: AbortSignal.timeout(8500),
  });
  if (response.status === 404)
    throw new FeedError(
      "Ticker unavailable. Check the exchange suffix or search by company name.",
      404,
    );
  if (!response.ok)
    throw new FeedError(
      "Market data is temporarily unavailable. Please retry shortly.",
    );
  return response.json();
}
export const valid = (s) => /^[A-Z][A-Z0-9-]{0,14}(\.NS)?$/.test(s);
const us = new Set([
  "NMS",
  "NYQ",
  "NGM",
  "NCM",
  "ASE",
  "PCX",
  "BTS",
  "NYSE",
  "NASDAQ",
  "ASE",
  "BATS",
]);
export const supported = (symbol, exchange) =>
  valid(symbol) && (symbol.endsWith(".NS") || us.has(exchange));
export function fail(res, e) {
  res.setHeader("Cache-Control", "no-store");
  res
    .status(e.status || 503)
    .json({
      error:
        e instanceof FeedError
          ? e.message
          : "The feed did not respond. Please retry shortly.",
    });
}
const cache = new Map();
export async function bars(ticker) {
  const hit = cache.get(ticker);
  if (hit?.until > Date.now()) return hit.data;
  const data = await yahoo(
    "/v8/finance/chart/" + encodeURIComponent(ticker) + "?interval=1d&range=2y",
  );
  const result = data.chart?.result?.[0];
  if (!result?.timestamp?.length)
    throw new FeedError("No daily prices available for this listing.", 422);
  const { meta, timestamp, indicators } = result,
    quote = indicators.quote[0];
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: meta.exchangeTimezoneName,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const date = (ts) => fmt.format(new Date(ts * 1000));
  const regular = meta.currentTradingPeriod?.regular;
  const bars = timestamp.flatMap((ts, i) => {
    if (
      regular &&
      date(ts) === date(regular.start) &&
      Date.now() / 1000 < regular.end
    )
      return [];
    const close = quote.close[i],
      adjusted = indicators.adjclose?.[0]?.adjclose?.[i];
    if (!(close > 0 && adjusted > 0)) return [];
    return [
      {
        date: date(ts),
        close,
        adjusted,
        open: quote.open[i],
        high: quote.high[i],
        low: quote.low[i],
        volume: quote.volume[i],
      },
    ];
  });
  const out = { meta, bars };
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(ticker, { data: out, until: Date.now() + 60000 });
  return out;
}
