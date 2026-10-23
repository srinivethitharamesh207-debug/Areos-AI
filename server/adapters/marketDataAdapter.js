// server/adapters/marketDataAdapter.js - Provider-Independent Market Data Adapter Interface & Implementations
import YahooFinance from 'yahoo-finance2';

export const TICKER_MAP = {
  'sp500': '^GSPC',
  's&p 500': '^GSPC',
  's&p500': '^GSPC',
  '^gspc': '^GSPC',
  'nifty': '^NSEI',
  'nifty 50': '^NSEI',
  'nifty50': '^NSEI',
  '^nsei': '^NSEI',
  'nasdaq': '^IXIC',
  '^ixic': '^IXIC',
  'btc': 'BTC-USD',
  'bitcoin': 'BTC-USD',
  'btc-usd': 'BTC-USD',
  'eth': 'ETH-USD',
  'ethereum': 'ETH-USD',
  'sol': 'SOL-USD',
  'solana': 'SOL-USD',
  'apple': 'AAPL',
  'nvidia': 'NVDA',
  'microsoft': 'MSFT',
  'amazon': 'AMZN',
  'tesla': 'TSLA',
  'vanguard': 'VOO'
};

export function normalizeSymbol(sym) {
  if (!sym) return 'NVDA';
  const clean = sym.trim().toUpperCase().replace(/^\$/, '');
  const lower = sym.trim().toLowerCase().replace(/^\$/, '');
  return TICKER_MAP[lower] || clean;
}

/**
 * Base Abstract Market Data Adapter
 */
export class MarketDataAdapter {
  async getQuotes(symbols) {
    throw new Error('Method getQuotes() must be implemented.');
  }

  async getHistory(symbol, days, interval) {
    throw new Error('Method getHistory() must be implemented.');
  }

  async getNews(symbol) {
    throw new Error('Method getNews() must be implemented.');
  }

  getMarketStatus() {
    throw new Error('Method getMarketStatus() must be implemented.');
  }

  /**
   * Validates candle series for chronological consistency, non-negative values, and duplicate dates.
   */
  validateCandles(candles, symbol = 'UNKNOWN') {
    const errors = [];
    const warnings = [];
    if (!Array.isArray(candles) || candles.length === 0) {
      return { isValid: false, errors: [`No candle observations returned for ${symbol}`], warnings, normalizedCandles: [] };
    }

    const seenDates = new Set();
    const cleanCandles = [];
    let lastDate = null;

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const dateStr = typeof c.date === 'string' ? c.date.split('T')[0] : String(c.date || '');
      const close = Number(c.close);

      if (!dateStr) {
        warnings.push(`Observation at index ${i} lacks valid date string; skipped.`);
        continue;
      }
      if (seenDates.has(dateStr)) {
        warnings.push(`Duplicate observation date ${dateStr} detected for ${symbol}; keeping first observation.`);
        continue;
      }
      if (isNaN(close) || close <= 0) {
        warnings.push(`Invalid non-positive close price (${close}) on ${dateStr} for ${symbol}; skipped.`);
        continue;
      }

      seenDates.add(dateStr);
      cleanCandles.push({
        date: dateStr,
        open: Number(c.open || close),
        high: Number(c.high || close),
        low: Number(c.low || close),
        close: Number(close.toFixed(2)),
        volume: Number(c.volume || 0)
      });
    }

    // Sort chronologically ascending to strictly avoid look-ahead bias
    cleanCandles.sort((a, b) => (a.date < b.date ? -1 : (a.date > b.date ? 1 : 0)));

    if (cleanCandles.length < 5) {
      errors.push(`Insufficient valid chronological candles (${cleanCandles.length}) for ${symbol}.`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      normalizedCandles: cleanCandles
    };
  }
}

/**
 * Deterministic Offline Test Fixture Adapter
 * Generates mathematically consistent, reproducible market data for unit tests and local isolation.
 */
export class DeterministicFixtureAdapter extends MarketDataAdapter {
  constructor() {
    super();
    this.name = 'deterministic-fixtures';
    this.basePrices = {
      'NVDA': 142.50,
      'AAPL': 228.00,
      'VOO': 512.00,
      'BTC-USD': 66400.00,
      '^GSPC': 5850.00,
      '^NSEI': 25200.00,
      '^IXIC': 18400.00,
      'MSFT': 442.00,
      'TSLA': 248.00,
      'USD': 1.00
    };
  }

  async getQuotes(symbols = ['NVDA', 'AAPL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI']) {
    const symArray = Array.isArray(symbols) ? symbols.map(normalizeSymbol) : [normalizeSymbol(symbols)];
    const quotes = {};
    const now = new Date('2026-10-20T10:00:00.000Z');

    for (const s of symArray) {
      const base = this.basePrices[s] || 100.0;
      quotes[s] = {
        symbol: s,
        name: `${s} Institutional Asset`,
        price: Number(base.toFixed(2)),
        change: Number((base * 0.012).toFixed(2)),
        changePercent: 1.20,
        changeStr: '+1.20%',
        dayHigh: Number((base * 1.02).toFixed(2)),
        dayLow: Number((base * 0.985).toFixed(2)),
        volume: 12500000,
        currency: 'USD',
        asOf: now.toISOString(),
        source: 'deterministic-fixtures',
        stale: false,
        isSimulated: true
      };
    }

    return {
      quotes,
      asOf: now.toISOString(),
      source: 'deterministic-fixtures',
      stale: false,
      isSimulated: true
    };
  }

  async getHistory(symbol = 'NVDA', days = 120, interval = '1d') {
    const norm = normalizeSymbol(symbol);
    const base = this.basePrices[norm] || 100.0;
    const baseDate = new Date('2026-10-20T10:00:00.000Z');
    const candles = [];

    // Deterministic pseudo-random generation with fixed seed sine-waves
    for (let i = days; i >= 0; i--) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() - i);
      // Skip weekends for market calendar alignment
      const dayOfWeek = d.getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue;

      const dateStr = d.toISOString().split('T')[0];
      // Deterministic price drift based on step
      const drift = Math.sin(i / 7.0) * 0.03 + (days - i) * 0.0008;
      const price = Number((base * (1 + drift)).toFixed(2));
      candles.push({
        date: dateStr,
        open: Number((price * 0.995).toFixed(2)),
        high: Number((price * 1.01).toFixed(2)),
        low: Number((price * 0.99).toFixed(2)),
        close: price,
        volume: 8500000
      });
    }

    const val = this.validateCandles(candles, norm);
    return {
      symbol: norm,
      interval,
      days,
      candleCount: val.normalizedCandles.length,
      candles: val.normalizedCandles,
      asOf: baseDate.toISOString(),
      source: 'deterministic-fixtures',
      stale: false,
      isSimulated: true,
      warnings: val.warnings
    };
  }

  async getNews(symbol = 'market') {
    return {
      symbol: normalizeSymbol(symbol),
      articles: [
        {
          headline: 'Institutional quarterly reallocation favors resilient semiconductors',
          summary: 'Benchmark analysis shows capital rotation into cash-rich balance sheets.',
          url: 'https://example.com/news/1',
          source: 'Institutional Research Desk',
          datetime: new Date('2026-10-20T08:00:00.000Z').toISOString()
        }
      ],
      count: 1,
      asOf: new Date('2026-10-20T10:00:00.000Z').toISOString(),
      source: 'deterministic-fixture',
      stale: false
    };
  }

  getMarketStatus() {
    return {
      nyse: { name: 'New York Stock Exchange', isOpen: true, session: 'Regular Trading', hours: '09:30 - 16:00 EST' },
      nse: { name: 'National Stock Exchange of India', isOpen: true, session: 'Regular Trading', hours: '09:15 - 15:30 IST' },
      crypto: { name: 'Global Crypto Markets', isOpen: true, session: 'Active (24/7)', hours: 'Continuous' },
      asOf: new Date('2026-10-20T10:00:00.000Z').toISOString(),
      source: 'deterministic-fixture'
    };
  }
}

/**
 * Yahoo Finance Live Adapter
 * Provides real-time and historical quotes with in-memory TTL caching and request de-duplication.
 */
export class YahooFinanceAdapter extends MarketDataAdapter {
  constructor(options = {}) {
    super();
    this.name = 'yahoo-finance';
    this.yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });
    this.cache = new Map();
    this.pendingFetches = new Map();
    this.TTL = {
      QUOTES: options.quotesTTL || 45 * 1000,
      HISTORY: options.historyTTL || 15 * 60 * 1000,
      NEWS: options.newsTTL || 10 * 60 * 1000
    };
  }

  _getCached(key, ttl) {
    const item = this.cache.get(key);
    if (!item) return null;
    const isExpired = Date.now() - item.timestamp > ttl;
    return { data: item.data, stale: isExpired, asOf: new Date(item.timestamp).toISOString() };
  }

  _setCache(key, data) {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  async getQuotes(symbols = ['NVDA', 'AAPL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI']) {
    const symArray = Array.isArray(symbols) ? symbols.map(normalizeSymbol) : [normalizeSymbol(symbols)];
    const cacheKey = `quotes:${[...symArray].sort().join(',')}`;

    const cached = this._getCached(cacheKey, this.TTL.QUOTES);
    if (cached && !cached.stale) {
      return { ...cached.data, source: 'cache', stale: false, asOf: cached.asOf };
    }

    if (this.pendingFetches.has(cacheKey)) {
      return this.pendingFetches.get(cacheKey);
    }

    const fetchPromise = (async () => {
      try {
        const results = {};
        const fetchList = symArray.map(async (symbol) => {
          try {
            const q = await this.yahooFinance.quote(symbol);
            if (q) {
              const price = q.regularMarketPrice ?? q.currentPrice ?? q.postMarketPrice ?? 0;
              const prevClose = q.regularMarketPreviousClose ?? price;
              const change = q.regularMarketChange ?? (price - prevClose);
              const changePercent = q.regularMarketChangePercent ?? (prevClose ? (change / prevClose) * 100 : 0);

              results[symbol] = {
                symbol,
                name: q.shortName || q.longName || symbol,
                price: Number(price.toFixed(2)),
                change: Number(change.toFixed(2)),
                changePercent: Number(changePercent.toFixed(2)),
                changeStr: `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`,
                dayHigh: q.regularMarketDayHigh ? Number(q.regularMarketDayHigh.toFixed(2)) : price,
                dayLow: q.regularMarketDayLow ? Number(q.regularMarketDayLow.toFixed(2)) : price,
                volume: q.regularMarketVolume || 0,
                currency: q.currency || 'USD',
                asOf: new Date().toISOString(),
                source: 'yahoo-finance',
                stale: false
              };
            }
          } catch (itemErr) {
            console.warn(`[YahooFinanceAdapter] Failed quote for ${symbol}: ${itemErr.message}`);
            const indCache = this._getCached(`quote:${symbol}`, this.TTL.QUOTES);
            if (indCache) {
              results[symbol] = { ...indCache.data, stale: true, asOf: indCache.asOf };
            }
          }
        });

        await Promise.all(fetchList);

        const payload = {
          quotes: results,
          asOf: new Date().toISOString(),
          source: 'yahoo-finance',
          stale: Object.values(results).some(r => r.stale)
        };

        this._setCache(cacheKey, payload);
        return payload;
      } catch (err) {
        if (cached) {
          return { ...cached.data, stale: true, source: 'cache-fallback', asOf: cached.asOf };
        }
        throw new Error(`Real-time quotes unavailable: ${err.message}`);
      } finally {
        this.pendingFetches.delete(cacheKey);
      }
    })();

    this.pendingFetches.set(cacheKey, fetchPromise);
    return fetchPromise;
  }

  async getHistory(symbol = 'NVDA', days = 120, interval = '1d') {
    const norm = normalizeSymbol(symbol);
    const cacheKey = `history:${norm}:${days}:${interval}`;

    const cached = this._getCached(cacheKey, this.TTL.HISTORY);
    if (cached && !cached.stale) {
      return { ...cached.data, source: 'cache', stale: false, asOf: cached.asOf };
    }

    try {
      const period2 = new Date();
      const period1 = new Date();
      period1.setDate(period2.getDate() - days);

      const chartRes = await this.yahooFinance.chart(norm, { period1, period2, interval });
      const rawQuotes = chartRes?.quotes || [];

      const rawCandles = rawQuotes.map(bar => ({
        date: bar.date instanceof Date ? bar.date.toISOString().split('T')[0] : String(bar.date || '').split('T')[0],
        open: Number(bar.open?.toFixed(2) || 0),
        high: Number(bar.high?.toFixed(2) || 0),
        low: Number(bar.low?.toFixed(2) || 0),
        close: Number(bar.close?.toFixed(2) || 0),
        volume: bar.volume || 0
      }));

      const val = this.validateCandles(rawCandles, norm);
      if (!val.isValid) {
        throw new Error(val.errors.join('; '));
      }

      const payload = {
        symbol: norm,
        interval,
        days,
        candleCount: val.normalizedCandles.length,
        candles: val.normalizedCandles,
        asOf: new Date().toISOString(),
        source: 'yahoo-finance',
        stale: false,
        warnings: val.warnings
      };

      this._setCache(cacheKey, payload);
      return payload;
    } catch (err) {
      if (cached) {
        return { ...cached.data, stale: true, source: 'cache-fallback', asOf: cached.asOf };
      }
      throw new Error(`Historical data for ${norm} unavailable: ${err.message}`);
    }
  }

  async getNews(symbol = 'market') {
    const norm = symbol.toLowerCase() === 'market' ? 'market' : normalizeSymbol(symbol);
    const cacheKey = `news:${norm}`;
    const cached = this._getCached(cacheKey, this.TTL.NEWS);
    if (cached && !cached.stale) {
      return { ...cached.data, source: 'cache', stale: false, asOf: cached.asOf };
    }

    try {
      const query = norm === 'market' ? 'stock market macro' : norm;
      const searchRes = await this.yahooFinance.search(query, { newsCount: 8 });
      const articles = (searchRes?.news || []).map(n => ({
        headline: n.title,
        summary: n.publisher ? `Reported by ${n.publisher}` : '',
        url: n.link,
        source: n.publisher || 'Yahoo Finance',
        datetime: n.providerPublishTime ? new Date(n.providerPublishTime).toISOString() : new Date().toISOString()
      }));

      const payload = {
        symbol: norm,
        articles,
        count: articles.length,
        asOf: new Date().toISOString(),
        source: 'yahoo-finance',
        stale: false
      };
      this._setCache(cacheKey, payload);
      return payload;
    } catch (err) {
      if (cached) return { ...cached.data, stale: true, source: 'cache-fallback', asOf: cached.asOf };
      return { symbol: norm, articles: [], count: 0, asOf: new Date().toISOString(), stale: true, error: err.message };
    }
  }

  getMarketStatus() {
    const now = new Date();
    const utcDay = now.getUTCDay();
    const utcHours = now.getUTCHours();
    const utcMins = now.getUTCMinutes();
    const utcTimeMin = utcHours * 60 + utcMins;

    const isWeekday = utcDay >= 1 && utcDay <= 5;
    const nyseOpen = isWeekday && utcTimeMin >= (13 * 60 + 30) && utcTimeMin < (20 * 60);
    const nseOpen = isWeekday && utcTimeMin >= (3 * 60 + 45) && utcTimeMin < (10 * 60);

    return {
      nyse: { name: 'New York Stock Exchange', isOpen: nyseOpen, session: nyseOpen ? 'Regular Trading' : 'Closed', hours: '09:30 - 16:00 EST' },
      nse: { name: 'National Stock Exchange of India', isOpen: nseOpen, session: nseOpen ? 'Regular Trading' : 'Closed', hours: '09:15 - 15:30 IST' },
      crypto: { name: 'Global Crypto Markets', isOpen: true, session: 'Active (24/7)', hours: 'Continuous' },
      asOf: now.toISOString(),
      source: 'live-calendar'
    };
  }
}

/**
 * Composite Market Data Adapter with Explicit Provenance and Deterministic Fallback
 */
export class CompositeMarketDataAdapter extends MarketDataAdapter {
  constructor(primaryAdapter, fallbackAdapter) {
    super();
    this.primary = primaryAdapter || new YahooFinanceAdapter();
    this.fallback = fallbackAdapter || new DeterministicFixtureAdapter();
    this.forceFixture = process.env.USE_FIXTURES === 'true' || process.env.NODE_ENV === 'test';
  }

  async getQuotes(symbols) {
    if (this.forceFixture) {
      return await this.fallback.getQuotes(symbols);
    }
    try {
      return await this.primary.getQuotes(symbols);
    } catch (err) {
      console.warn(`[CompositeMarketDataAdapter] Primary quotes failed (${err.message}); engaging deterministic fixture with warning.`);
      const res = await this.fallback.getQuotes(symbols);
      return {
        ...res,
        stale: true,
        source: 'deterministic-fixture',
        warning: `Live quote provider unavailable (${err.message}). Displaying calibrated offline fixture.`
      };
    }
  }

  async getHistory(symbol, days, interval) {
    if (this.forceFixture) {
      return await this.fallback.getHistory(symbol, days, interval);
    }
    try {
      return await this.primary.getHistory(symbol, days, interval);
    } catch (err) {
      console.warn(`[CompositeMarketDataAdapter] Primary history failed (${err.message}) for ${symbol}; engaging deterministic fixture.`);
      const res = await this.fallback.getHistory(symbol, days, interval);
      return {
        ...res,
        stale: true,
        source: 'deterministic-fixture',
        warning: `Live historical feed unavailable (${err.message}). Displaying calibrated offline fixture.`
      };
    }
  }

  async getNews(symbol) {
    if (this.forceFixture) return await this.fallback.getNews(symbol);
    try {
      return await this.primary.getNews(symbol);
    } catch (err) {
      return await this.fallback.getNews(symbol);
    }
  }

  getMarketStatus() {
    return this.primary.getMarketStatus();
  }
}
