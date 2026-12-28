import { bars, valid, supported, FeedError, fail } from "../lib/feed.mjs";
import { signal, simulate } from "../public/engine.mjs";
export default async function handler(req, res) {
  const symbol = String(req.query.symbol || "")
    .trim()
    .toUpperCase();
  if (!valid(symbol))
    return res
      .status(400)
      .json({
        error: "Enter a US equity ticker or an NSE ticker ending in .NS.",
      });
  try {
    const india = symbol.endsWith(".NS"),
      index = india ? "^NSEI" : "^GSPC";
    const peers = (
      india
        ? ["RELIANCE.NS", "HDFCBANK.NS", "INFY.NS", "ITC.NS"]
        : ["MSFT", "IBM", "SBUX", "AAPL"]
    )
      .filter((t) => t !== symbol)
      .slice(0, 3);
    const target = await bars(symbol),
      meta = target.meta;
    if (
      meta.instrumentType !== "EQUITY" ||
      !supported(symbol, meta.exchangeName)
    )
      throw new FeedError(
        "Choose a US or NSE-listed stock for this strategy.",
        422,
      );
    const refs = await Promise.all([index, ...peers].map(bars));
    const maps = refs.map(
      (r) => new Map(r.bars.map((b) => [b.date, b.adjusted])),
    );
    const rows = target.bars
      .filter((b) => maps.every((m) => m.has(b.date)))
      .map((b) => ({
        Date: b.date,
        [symbol]: b.adjusted,
        GSPC: maps[0].get(b.date),
        ...Object.fromEntries(
          peers.map((p, i) => [p, maps[i + 1].get(b.date)]),
        ),
      }));
    if (rows.length < 50)
      throw new FeedError(
        "This listing has fewer than 50 aligned, completed sessions. A five-factor conclusion needs more history.",
        422,
      );
    const end = rows.length - 1,
      f = signal(rows, end, symbol, -1, peers);
    const quote = meta.regularMarketPrice,
      time = meta.regularMarketTime;
    if (!(quote > 0 && time > 0))
      throw new FeedError("The provider returned an incomplete quote.");
    const last = target.bars.at(-1),
      dayOfQuote = new Intl.DateTimeFormat("en-CA", {
        timeZone: meta.exchangeTimezoneName,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(time * 1000));
    const previous = target.bars.findLast((b) => b.date < dayOfQuote);
    const start = Math.max(49, rows.length - 252);
    const replay =
      start < end ? simulate(rows, symbol, start, end, -1, peers) : null;
    const stale =
      Date.now() - Date.parse(rows[end].Date + "T00:00:00Z") > 5 * 86400000 ||
      Date.now() - time * 1000 > 5 * 86400000;
    res.setHeader("Cache-Control", "public, s-maxage=60");
    res.json({
      symbol,
      name: meta.longName || meta.shortName || symbol,
      currency: meta.currency,
      exchange: meta.fullExchangeName || meta.exchangeName,
      timezone: meta.exchangeTimezoneName,
      time,
      quote,
      change: previous ? quote / previous.close - 1 : null,
      asOf: rows[end].Date,
      stale,
      latestBar: last.date,
      peers,
      index: india ? "NIFTY 50" : "S&P 500",
      f,
      bars: target.bars.slice(-252),
      replay: replay
        ? {
            start: rows[start].Date,
            end: rows[end].Date,
            sessions: end - start + 1,
            ret: replay.ret,
            benchmark: replay.benchmark,
            dd: replay.dd,
            trades: replay.trades.length,
          }
        : null,
    });
  } catch (e) {
    fail(res, e);
  }
}
