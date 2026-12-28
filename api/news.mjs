import { markets } from "../public/peer-groups.mjs";
import { fail, FeedError, yahoo } from "../lib/feed.mjs";
import {
  recent,
  safeLink,
  publisherItems,
  matchIndian,
  mergeNews,
} from "../lib/news.mjs";
export default async function handler(req, res) {
  const market = String(req.query.market || ""),
    theme = String(req.query.theme || "");
  const options =
    Object.hasOwn(markets, market) && Object.hasOwn(markets[market], theme)
      ? markets[market][theme]
      : [];
  const symbols = [...new Set(String(req.query.symbols || "").split(","))];
  if (
    symbols.length < 2 ||
    symbols.length > 4 ||
    !symbols.every((s) => options.some(([t]) => t === s))
  )
    return res
      .status(400)
      .json({ error: "Select two to four companies in the same group." });
  try {
    const requests = symbols.map(async (s) => {
      const result = await yahoo(
        "/v1/finance/search?q=" +
          encodeURIComponent(s) +
          "&quotesCount=0&newsCount=10",
      );
      return (result.news || []).flatMap((n) => {
        const time = Number(n.providerPublishTime) * 1000,
          link = safeLink(n.link),
          tags = symbols.filter((t) => n.relatedTickers?.includes(t));
        return recent(time) && link && n.title && n.publisher && tags.length
          ? [
              {
                title: n.title,
                link,
                time,
                publisher: n.publisher,
                symbols: tags,
              },
            ]
          : [];
      });
    });
    if (market === "NSE")
      requests.push(
        (async () => {
          const r = await fetch(
            "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms",
            { signal: AbortSignal.timeout(6500) },
          );
          if (!r.ok) throw Error();
          return matchIndian(
            publisherItems(await r.text()),
            options.filter(([s]) => symbols.includes(s)),
            theme,
          );
        })(),
      );
    const results = await Promise.allSettled(requests),
      ok = results.filter((x) => x.status === "fulfilled");
    if (!ok.length) throw new FeedError("News sources could not be reached.");
    res.setHeader("Cache-Control", "public, s-maxage=300");
    res.json({
      stories: mergeNews(ok.flatMap((x) => x.value)),
      partial: ok.length !== results.length,
    });
  } catch (e) {
    fail(res, e);
  }
}
