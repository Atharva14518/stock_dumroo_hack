import sax from "sax";
const week = 7 * 86400000;
export function recent(time, now = Date.now()) {
  return Number.isFinite(time) && time <= now && time >= now - week;
}
export function safeLink(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}
export function publisherItems(xml) {
  if (xml.length > 1500000) throw Error("Feed is too large");
  const parser = sax.parser(true, { trim: false });
  let item = null,
    field = "",
    items = [];
  parser.onopentag = ({ name }) => {
    if (name === "item") item = {};
    field = name;
  };
  parser.ontext = parser.oncdata = (text) => {
    if (item && ["title", "link", "pubDate"].includes(field))
      item[field] = (item[field] || "") + text;
  };
  parser.onclosetag = (name) => {
    if (name === "item") {
      const time = Date.parse(item.pubDate),
        link = safeLink(item.link);
      if (item.title && link && recent(time))
        items.push({
          title: item.title.trim(),
          link,
          time,
          publisher: "The Economic Times",
        });
      item = null;
    }
    field = "";
  };
  parser.write(xml).close();
  return items;
}
const keywords = {
  "AI & computing services": [
    "artificial intelligence",
    "AI stocks",
    "AI spending",
    "AI demand",
    "IT services",
  ],
  "IT services": [
    "IT services",
    "IT stocks",
    "software exporters",
    "tech stocks",
  ],
  Agriculture: [
    "agriculture",
    "agrochemical",
    "fertiliser",
    "fertilizer",
    "crop prices",
    "farm equipment",
  ],
  Energy: [
    "crude",
    "oil prices",
    "oil and gas",
    "refiners",
    "energy stocks",
    "oil stocks",
  ],
  Banking: [
    "bank stocks",
    "banking",
    "bank nifty",
    "public sector banks",
    "private banks",
  ],
};
const normalized = (s) =>
  " " +
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim() +
  " ";
const mentions = (title, word) => normalized(title).includes(normalized(word));
export function matchIndian(items, stocks, theme) {
  return items.flatMap((item) => {
    const symbols = stocks
      .filter(
        ([s, n]) =>
          mentions(item.title, n) || mentions(item.title, s.split(".")[0]),
      )
      .map(([s]) => s);
    if (
      !symbols.length &&
      !keywords[theme]?.some((w) => mentions(item.title, w))
    )
      return [];
    return [{ ...item, symbols }];
  });
}
export function mergeNews(stories) {
  const found = new Map();
  for (const s of stories.sort((a, b) => b.time - a.time)) {
    const key = s.title.trim().toLowerCase();
    const prior = found.get(key);
    if (prior) prior.symbols = [...new Set([...prior.symbols, ...s.symbols])];
    else found.set(key, s);
  }
  return [...found.values()].slice(0, 12);
}
