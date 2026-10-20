// scripts/unit_tests.js - Node test runner for Regex entity extraction and Market Data
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractEntities } from '../server/nlp/regex.js';
import * as marketData from '../server/marketData.js';
import { classifyIntent } from '../server/mlClient.js';

test('Regex: extract single ticker and timeframe', () => {
  const res = extractEntities('forecast NVDA for the next 14 days');
  assert.deepEqual(res.tickers, ['NVDA']);
  assert.equal(res.horizonDays, 14);
});

test('Regex: extract company name mapping (Apple -> AAPL)', () => {
  const res = extractEntities('what is the news sentiment on Apple?');
  assert.ok(res.tickers.includes('AAPL'));
});

test('Regex: extract multiple tickers for comparison', () => {
  const res = extractEntities('compare S&P 500 and NIFTY 50');
  assert.ok(res.tickers.includes('^GSPC'));
  assert.ok(res.tickers.includes('^NSEI'));
});

test('Regex: extract sector constraint', () => {
  const res = extractEntities('rebalance my portfolio to keep tech under 30%');
  assert.ok(res.sectorConstraint);
  assert.equal(res.sectorConstraint.sector, 'Technology');
  assert.equal(res.sectorConstraint.maxWeightPercent, 30);
});

test('Regex: extract crash percentage', () => {
  const res = extractEntities('simulate a 15% market crash');
  assert.equal(res.dropPercent, 15);
});

test('Market Data: exchange market status', () => {
  const status = marketData.getMarketStatus();
  assert.ok(status.nyse);
  assert.ok(status.nse);
  assert.ok(status.crypto);
  assert.equal(status.crypto.isOpen, true); // Crypto is 24/7
});

test('Market Data: live quote fetching (NVDA, BTC-USD)', async () => {
  const data = await marketData.getQuotes(['NVDA', 'BTC-USD']);
  assert.ok(data.quotes['NVDA']);
  assert.ok(data.quotes['BTC-USD']);
  assert.ok(data.quotes['NVDA'].price > 0);
  assert.ok(data.quotes['BTC-USD'].price > 0);
  assert.equal(data.source, 'yahoo-finance');
  assert.ok(data.asOf);
});

test('Market Data: live portfolio valuation', async () => {
  const pf = await marketData.getLivePortfolioState();
  assert.ok(pf.totalValue > 0);
  assert.ok(Array.isArray(pf.holdings));
  assert.equal(pf.holdings.length, 4);
  // Verify holdings have current prices from live feed
  const nvda = pf.holdings.find(h => h.symbol === 'NVDA');
  assert.ok(nvda);
  assert.ok(nvda.currentPrice > 0);
});

test('ML Client: classify new NLP intents (dividend, macro, crypto, options)', async () => {
  const t1 = await classifyIntent('what are my dividend yields and payouts?');
  assert.equal(t1.intent, 'dividend_analysis');

  const t2 = await classifyIntent('what is the latest fed interest rate decision and inflation numbers?');
  assert.equal(t2.intent, 'macro_rates');

  const t3 = await classifyIntent('analyze on-chain crypto metrics and crypto fear index');
  assert.equal(t3.intent, 'crypto_analytics');

  const t4 = await classifyIntent('calculate option greeks and implied volatility for nvda');
  assert.equal(t4.intent, 'options_intelligence');
});

