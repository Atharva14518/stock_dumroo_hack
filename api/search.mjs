import { yahoo, fail, supported } from "../lib/feed.mjs";
export default async function handler(req, res) {
  const q = String(req.query.q || "").trim();
  if (q.length < 2 || q.length > 64)
    return res.status(400).json({ error: "Enter 2–64 characters." });
  try {
    const data = await yahoo(
      "/v1/finance/search?q=" +
        encodeURIComponent(q) +
        "&quotesCount=18&newsCount=0",
    );
    const matches = (data.quotes || [])
      .filter(
        (x) => x.quoteType === "EQUITY" && supported(x.symbol, x.exchange),
      )
      .slice(0, 8)
      .map((x) => ({
        symbol: x.symbol,
        name: x.longname || x.shortname || x.symbol,
        exchange: x.exchDisp || x.exchange,
      }));
    res.setHeader("Cache-Control", "public, s-maxage=300");
    res.json({ matches });
  } catch (e) {
    fail(res, e);
  }
}
