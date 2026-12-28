// These explanations follow exactly the same boolean checks as the research engine.
export function explain(d) {
  const { f } = d,
    [trend, relative, breadth, efficiency, recovery] = f.values;
  const percent = (n) => Math.abs(100 * n).toFixed(1) + "%";
  const comparison = (n, up, down) =>
    n === 0 ? "level with" : n > 0 ? up : down;
  const reasons = [
    "The price ended " +
      (trend === 0
        ? "at its average"
        : percent(trend) +
          " " +
          comparison(trend, "above", "below") +
          " its average") +
      " over the last 50 trading days.",
    relative === 0
      ? "Over 20 trading days, the stock matched the wider market."
      : "Over 20 trading days, the stock did " +
        (relative > 0 ? "better" : "worse") +
        " than the " +
        d.index +
        " by " +
        Math.abs(100 * relative).toFixed(1) +
        " percentage points.",
    breadth +
      " of the 3 other companies the model watches ended higher than ten trading days ago.",
    efficiency > 0.2
      ? "The stock made fairly steady upward progress over the last 20 trading days."
      : efficiency <= 0
        ? "The stock finished the last 20 trading days level with or below where it started."
        : "The stock rose over 20 trading days, but frequent reversals weakened that rise.",
    recovery === 0
      ? "The stock returned to its price just before its worst day in the last 20 trading days."
      : "The stock now sits " +
        percent(recovery) +
        (recovery > 0 ? " above" : " below") +
        " its price just before its worst day in the last 20 trading days.",
  ];
  const good = reasons.filter((_, i) => f.votes[i]),
    bad = reasons.filter((_, i) => !f.votes[i]);
  const action = d.stale
    ? "Wait for newer prices."
    : f.enter
      ? "The model sees a reason to consider buying."
      : f.score === 3
        ? "The model would wait for one more sign."
        : "The model would hold off on buying.";
  const why = d.stale
    ? "The available prices are too old to make a current call. The observations below describe the last available day."
    : f.score +
      " of five checks passed. The model needs at least four before it would open a new practice trade.";
  return { action, why, good, bad };
}
