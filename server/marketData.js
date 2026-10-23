// server/marketData.js - Provider-Independent Market Data Engine with Adapter Architecture & Fallback Provenance
import {
  CompositeMarketDataAdapter,
  YahooFinanceAdapter,
  DeterministicFixtureAdapter,
  normalizeSymbol,
  TICKER_MAP
} from './adapters/marketDataAdapter.js';

export { normalizeSymbol, TICKER_MAP };

// Initialize composite adapter (Yahoo Finance primary + Deterministic fixture fallback)
export const defaultAdapter = new CompositeMarketDataAdapter(
  new YahooFinanceAdapter(),
  new DeterministicFixtureAdapter()
);

/**
 * Fetch real-time quotes for one or multiple symbols
 */
export async function getQuotes(symbols = ['NVDA', 'AAPL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI']) {
  return await defaultAdapter.getQuotes(symbols);
}

/**
 * Fetch historical candles for an asset
 */
export async function getHistory(symbol = 'NVDA', days = 120, interval = '1d') {
  return await defaultAdapter.getHistory(symbol, days, interval);
}

/**
 * Fetch financial news headlines
 */
export async function getNews(symbol = 'market') {
  return await defaultAdapter.getNews(symbol);
}

/**
 * Check if major exchanges are open
 */
export function getMarketStatus() {
  return defaultAdapter.getMarketStatus();
}

/**
 * Fetches historical price series for multiple assets and aligns them strictly on common trading dates.
 * Eliminates look-ahead bias and date mismatches.
 */
export async function getMultiAssetHistory(symbols = ['NVDA', 'AAPL', 'VOO', 'BTC-USD'], days = 120, interval = '1d') {
  const normSymbols = Array.from(new Set(symbols.map(normalizeSymbol).filter(s => s !== 'USD')));
  const historyResults = {};
  const warnings = [];

  await Promise.all(
    normSymbols.map(async (sym) => {
      try {
        const hist = await defaultAdapter.getHistory(sym, days, interval);
        historyResults[sym] = hist.candles || [];
        if (hist.warnings && hist.warnings.length > 0) {
          warnings.push(...hist.warnings);
        }
      } catch (err) {
        warnings.push(`Could not retrieve history for ${sym}: ${err.message}`);
        historyResults[sym] = [];
      }
    })
  );

  // Find date intersection across all available symbols with data
  const validSymbols = normSymbols.filter(s => historyResults[s] && historyResults[s].length >= 5);
  if (validSymbols.length === 0) {
    return {
      alignedDates: [],
      series: {},
      validSymbols: [],
      observationCount: 0,
      warnings: ['No valid historical candle series available for portfolio assets.']
    };
  }

  // Map each symbol to a Map of date -> close price
  const dateMaps = {};
  validSymbols.forEach(s => {
    dateMaps[s] = new Map();
    historyResults[s].forEach(c => {
      dateMaps[s].set(c.date, c.close);
    });
  });

  // Start with the dates of the first valid asset, find intersection across all
  const firstDates = historyResults[validSymbols[0]].map(c => c.date);
  const commonDates = firstDates.filter(d => validSymbols.every(s => dateMaps[s].has(d))).sort();

  const alignedSeries = {};
  validSymbols.forEach(s => {
    const prices = commonDates.map(d => dateMaps[s].get(d));
    alignedSeries[s] = {
      symbol: s,
      prices,
      closes: prices
    };
  });

  return {
    dates: commonDates,
    alignedDates: commonDates,
    series: alignedSeries,
    validSymbols,
    observationCount: commonDates.length,
    coverageRatio: normSymbols.length > 0 ? Number((validSymbols.length / normSymbols.length).toFixed(4)) : 1.0,
    source: defaultAdapter.name || 'market-data-adapter',
    asOf: new Date().toISOString(),
    warnings
  };
}

/**
 * Calculates live portfolio valuation based on current live quotes
 */
export async function getLivePortfolioState() {
  const defaultHoldings = [
    { symbol: 'NVDA', name: 'NVIDIA Corp', shares: 120.0, avgCost: 112.50, sector: 'Technology' },
    { symbol: 'AAPL', name: 'Apple Inc', shares: 42.0, avgCost: 210.00, sector: 'Technology' },
    { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', shares: 20.0, avgCost: 490.20, sector: 'Broad Market ETF' },
    { symbol: 'BTC-USD', name: 'Bitcoin (Vault)', shares: 0.084, avgCost: 62400.00, sector: 'Digital Assets' }
  ];
  const cashReserves = 3862.00;

  const quoteSymbols = defaultHoldings.map(h => h.symbol);
  const { quotes, stale, asOf, source } = await defaultAdapter.getQuotes(quoteSymbols);

  let totalEquityValue = 0;
  let totalCostBasis = 0;

  const evaluatedHoldings = defaultHoldings.map(h => {
    const q = quotes[h.symbol] || {};
    const currentPrice = q.price || h.avgCost;
    const value = currentPrice * h.shares;
    const cost = h.avgCost * h.shares;
    const pnl = value - cost;
    const pnlPercent = cost > 0 ? (pnl / cost) * 100 : 0;

    totalEquityValue += value;
    totalCostBasis += cost;

    return {
      symbol: h.symbol,
      name: h.name,
      sector: h.sector,
      shares: h.shares,
      avgCost: h.avgCost,
      currentPrice,
      value: Number(value.toFixed(2)),
      pnl: Number(pnl.toFixed(2)),
      pnlPercent: Number(pnlPercent.toFixed(2)),
      changeToday: q.changeStr || '0.00%',
      weight: '0%' // Will compute below
    };
  });

  const totalPortfolioValue = totalEquityValue + cashReserves;
  totalCostBasis += cashReserves;

  // Add weights
  evaluatedHoldings.forEach(h => {
    h.weightPercent = totalPortfolioValue > 0 ? Number(((h.value / totalPortfolioValue) * 100).toFixed(1)) : 0;
    h.weight = `${h.weightPercent}%`;
  });

  const unrealizedPnL = totalPortfolioValue - totalCostBasis;
  const unrealizedPnLPercent = totalCostBasis > 0 ? (unrealizedPnL / totalCostBasis) * 100 : 0;

  return {
    totalValue: Number(totalPortfolioValue.toFixed(2)),
    totalCostBasis: Number(totalCostBasis.toFixed(2)),
    unrealizedPnL: Number(unrealizedPnL.toFixed(2)),
    unrealizedPnLPercent: Number(unrealizedPnLPercent.toFixed(2)),
    cashReserves,
    holdings: evaluatedHoldings,
    asOf,
    source: source || 'live-quotes',
    stale: Boolean(stale)
  };
}
