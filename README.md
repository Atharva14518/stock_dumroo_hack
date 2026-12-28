# Signal Ledger
Free, reproducible US equity research desk for the Dumroo five-factor hackathon. All decisions are historical paper simulations.

**Production:** https://signal-ledger-dumroo.vercel.app

## Run
Use Python 3 to serve the checked-in web app. There are no packages, account keys, or build steps.

    python3 -m http.server 8000 --directory public

Open http://localhost:8000. With Node 20+ run the accounting, chronology and future-data regression checks and regenerate the backtest report:

    node scripts/check.mjs
    node scripts/report.mjs

## Demo route
Select MSFT and Final holdout. Read the strategy alongside buy-and-hold. Drag the date slider back to an entry and inspect the five votes. Open Factor lab to remove each vote, then Trade ledger for actual fills, costs, target misses and CSV. Switch to another stock to see the same rules applied again.

## Code and submission
- public/engine.mjs contains factor calculations, thresholds, sizing, cost accounting and drawdown lock. Set the monthly target in policy.target and regenerate the report after changing rules.
- public/app.mjs renders replay, benchmark, ablations and journal in the browser.
- [Narrated product demo](https://signal-ledger-dumroo.vercel.app/demo.mp4)
- [Full report](public/report.md) includes every monthly period and removal test across all four stocks.
- [One-page design and AI log](https://signal-ledger-dumroo.vercel.app/design.pdf)
- Vercel serves public/ and connects to this repository. Production branch is main.

## Data
Plotly's [daily stock price snapshot](https://github.com/plotly/datasets/blob/master/stockdata.csv) contains MSFT, IBM, SBUX, AAPL and a GSPC index column. Downloaded directly from the raw CSV. Prices are used as supplied. Source adjustment details are undocumented. The 2,306 dates span 2007-01-03 through 2016-03-01. Historical scope is intentional. The four stocks are independent experiments, never a simultaneous portfolio. The selected survivor universe, daily close execution, and single holdout limit inference. Fees model 10 basis points per side, with no separate spread or market-impact model.
