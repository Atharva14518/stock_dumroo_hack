# Signal Ledger
Free US and NSE stock lookup with timestamped market quotes, daily-close decisions and an auditable historical backtest. No orders or paid API keys.

**Production:** https://signal-ledger-dumroo.vercel.app

## Run
Use Node 22 or later. The scanner needs internet access to Yahoo Finance. Install the RSS parser before starting the local server.

    npm ci
    node scripts/dev.mjs

Open http://localhost:8000. With Node 20+ run the accounting, chronology and future-data regression checks and regenerate the backtest report:

    node scripts/check.mjs
    node scripts/report.mjs

## Demo route
Search for a company, select its exchange and inspect the quote time, daily conclusion, dissenting factors and trailing stock-specific simulation. In Backtest lab select MSFT and Final holdout. Read the strategy alongside buy-and-hold. Drag the date slider back to an entry and inspect the five votes. Open Factor lab to remove each vote, then Trade ledger for actual fills, costs, target misses and CSV. Switch to another stock to see the same rules applied again.

## Code and submission
- api/research.mjs aligns completed adjusted closes with the local benchmark and three named reference stocks. The latest provider quote is separate from the daily-close research call. A five-day age guard suppresses stale calls. Yahoo Finance coverage and availability vary by exchange.
- api/search.mjs resolves company names and symbols. The production server caches research for 60 seconds.
- public/engine.mjs contains factor calculations, thresholds, sizing, cost accounting and drawdown lock. Set the monthly target in policy.target and regenerate the report after changing rules.
- public/app.mjs renders replay, benchmark, ablations and journal in the browser.
- [Narrated product demo](https://signal-ledger-dumroo.vercel.app/demo.mp4)
- [Full report](public/report.md) includes every monthly period and removal test across all four stocks.
- [One-page design and AI log](https://signal-ledger-dumroo.vercel.app/design.pdf)
- Vercel serves public/ and connects to this repository. Production branch is main.

## Data
Plotly's [daily stock price snapshot](https://github.com/plotly/datasets/blob/master/stockdata.csv) contains MSFT, IBM, SBUX, AAPL and a GSPC index column. Downloaded directly from the raw CSV. Prices are used as supplied. Source adjustment details are undocumented. The 2,306 dates span 2007-01-03 through 2016-03-01. Historical scope is intentional. The four stocks are independent experiments, never a simultaneous portfolio. The selected survivor universe, daily close execution, and single holdout limit inference. Fees model 10 basis points per side, with no separate spread or market-impact model.

## Beginner view and peer comparisons
The scanner translates the same five votes into reasons to consider a stock or wait. Compare stocks offers curated groups of two to four US or NSE companies. Price changes use the same 21 shared adjusted closes. Yahoo Finance supplies ticker-tagged headlines and The Economic Times supplies additional company and industry headlines for India. The seven-day news window is informational and independent of the trading signal.
