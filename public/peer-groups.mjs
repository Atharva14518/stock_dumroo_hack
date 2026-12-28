// Business themes for comparison. A company can participate in more than one theme.
export const markets = {
  US: {
    "AI infrastructure": [
      ["NVDA", "NVIDIA"],
      ["AMD", "Advanced Micro Devices"],
      ["AVGO", "Broadcom"],
      ["MU", "Micron Technology"],
    ],
    "Enterprise software": [
      ["MSFT", "Microsoft"],
      ["ORCL", "Oracle"],
      ["CRM", "Salesforce"],
      ["ADBE", "Adobe"],
    ],
    Agriculture: [
      ["DE", "Deere"],
      ["AGCO", "AGCO"],
      ["CF", "CF Industries"],
      ["MOS", "Mosaic"],
    ],
    Energy: [
      ["XOM", "Exxon Mobil"],
      ["CVX", "Chevron"],
      ["COP", "ConocoPhillips"],
      ["EOG", "EOG Resources"],
    ],
    Banking: [
      ["JPM", "JPMorgan Chase"],
      ["BAC", "Bank of America"],
      ["C", "Citigroup"],
      ["WFC", "Wells Fargo"],
    ],
  },
  NSE: {
    "IT services": [
      ["INFY.NS", "Infosys"],
      ["TCS.NS", "TCS"],
      ["WIPRO.NS", "Wipro"],
      ["HCLTECH.NS", "HCL Technologies"],
    ],
    "AI & computing services": [
      ["PERSISTENT.NS", "Persistent Systems"],
      ["COFORGE.NS", "Coforge"],
      ["LTTS.NS", "L&T Technology Services"],
      ["INFY.NS", "Infosys"],
    ],
    Agriculture: [
      ["UPL.NS", "UPL"],
      ["COROMANDEL.NS", "Coromandel International"],
      ["PIIND.NS", "PI Industries"],
      ["CHAMBLFERT.NS", "Chambal Fertilisers"],
    ],
    Energy: [
      ["ONGC.NS", "ONGC"],
      ["OIL.NS", "Oil India"],
      ["RELIANCE.NS", "Reliance Industries"],
      ["BPCL.NS", "Bharat Petroleum"],
    ],
    Banking: [
      ["HDFCBANK.NS", "HDFC Bank"],
      ["ICICIBANK.NS", "ICICI Bank"],
      ["SBIN.NS", "State Bank of India"],
      ["AXISBANK.NS", "Axis Bank"],
    ],
  },
};
export function groupFor(symbol) {
  for (const [market, groups] of Object.entries(markets))
    for (const [theme, list] of Object.entries(groups))
      if (list.some(([s]) => s === symbol)) return { market, theme, list };
  return null;
}
