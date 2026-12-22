// scripts/unit_tests.js - Node test runner for Regex entity extraction, Market Data Adapter, and Risk Engine
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractEntities } from '../server/nlp/regex.js';
import * as marketData from '../server/marketData.js';
import { classifyIntent, computeLocalMultiAssetRisk, runMonteCarlo, optimizePortfolio, runQuantumBenchmark, computeStartupDiligence } from '../server/mlClient.js';
import { DeterministicFixtureAdapter, MarketDataAdapter } from '../server/adapters/marketDataAdapter.js';
import { TOOL_DECLARATIONS, executeTool } from '../server/tools.js';
import { SYSTEM_INSTRUCTION } from '../server/systemPrompt.js';

// --- TASK 1 & REGEX TESTS ---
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

// --- MARKET DATA & ADAPTER TESTS ---
test('Market Data: exchange market status', () => {
  const status = marketData.getMarketStatus();
  assert.ok(status.nyse);
  assert.ok(status.nse);
  assert.ok(status.crypto);
  assert.equal(status.crypto.isOpen, true); // Crypto is 24/7
});

test('Market Data Adapter: DeterministicFixtureAdapter offline quote generation', async () => {
  const adapter = new DeterministicFixtureAdapter();
  const data = await adapter.getQuotes(['NVDA', 'AAPL', 'BTC-USD']);
  assert.ok(data.quotes['NVDA']);
  assert.ok(data.quotes['AAPL']);
  assert.ok(data.quotes['BTC-USD']);
  assert.ok(data.quotes['NVDA'].price > 0);
  assert.equal(data.source, 'deterministic-fixtures');
  assert.ok(data.asOf);
});

test('Market Data Adapter: DeterministicFixtureAdapter historical candles and validation', async () => {
  const adapter = new DeterministicFixtureAdapter();
  const hist = await adapter.getHistory('NVDA', 45, '1d');
  assert.ok(hist.candles);
  assert.ok(hist.candles.length >= 20);
  assert.equal(hist.source, 'deterministic-fixtures');
  assert.equal(hist.symbol, 'NVDA');

  // Verify chronological ordering
  for (let i = 1; i < hist.candles.length; i++) {
    const prev = new Date(hist.candles[i - 1].date).getTime();
    const curr = new Date(hist.candles[i].date).getTime();
    assert.ok(curr >= prev, 'Candles must be strictly chronological');
  }

  // Verify candle structure
  const first = hist.candles[0];
  assert.ok(typeof first.open === 'number' && first.open > 0);
  assert.ok(typeof first.high === 'number' && first.high >= first.open);
  assert.ok(typeof first.low === 'number' && first.low <= first.high);
  assert.ok(typeof first.close === 'number' && first.close > 0);
  assert.ok(typeof first.volume === 'number');
});

test('Market Data Adapter: candle validator detects duplicate dates and non-positive prices', () => {
  const baseAdapter = new MarketDataAdapter();

  // Test duplicate date detection
  const dupCandles = [
    { date: '2026-01-01', open: 10, high: 12, low: 9, close: 11, volume: 100 },
    { date: '2026-01-01', open: 11, high: 13, low: 10, close: 12, volume: 120 },
    { date: '2026-01-02', open: 12, high: 14, low: 11, close: 13, volume: 110 }
  ];
  const validatedDups = baseAdapter.validateCandles(dupCandles, 'TEST');
  assert.equal(validatedDups.normalizedCandles.length, 2, 'Duplicate date must be pruned');
  assert.ok(validatedDups.warnings.some(w => /duplicate/i.test(w)));

  // Test non-positive price detection (skipped and logged in warnings)
  const negCandles = [
    { date: '2026-01-01', open: 10, high: 12, low: -5, close: -11, volume: 100 },
    { date: '2026-01-02', open: 12, high: 14, low: 11, close: 13, volume: 110 }
  ];
  const validatedNeg = baseAdapter.validateCandles(negCandles, 'BAD');
  assert.equal(validatedNeg.normalizedCandles.length, 1);
  assert.ok(validatedNeg.warnings.some(w => /non-positive/i.test(w)));
});

test('Market Data: multi-asset history date alignment', async () => {
  const multi = await marketData.getMultiAssetHistory(['NVDA', 'AAPL', 'VOO'], 30, '1d');
  assert.ok(multi);
  assert.ok(Array.isArray(multi.dates));
  assert.ok(multi.dates.length >= 20);
  assert.ok(multi.series['NVDA']);
  assert.ok(multi.series['AAPL']);
  assert.ok(multi.series['VOO']);

  // All aligned series must have identical length matching common dates
  assert.equal(multi.series['NVDA'].prices.length, multi.dates.length);
  assert.equal(multi.series['AAPL'].prices.length, multi.dates.length);
  assert.equal(multi.series['VOO'].prices.length, multi.dates.length);
  assert.equal(multi.coverageRatio, 1.0);
});

test('Market Data: live quote fetching (NVDA, BTC-USD)', async () => {
  const data = await marketData.getQuotes(['NVDA', 'BTC-USD']);
  assert.ok(data.quotes['NVDA']);
  assert.ok(data.quotes['BTC-USD']);
  assert.ok(data.quotes['NVDA'].price > 0);
  assert.ok(data.quotes['BTC-USD'].price > 0);
  assert.ok(data.source === 'yahoo-finance' || data.source === 'deterministic-fixtures');
  assert.ok(data.asOf);
});

test('Market Data: live portfolio valuation contract', async () => {
  const pf = await marketData.getLivePortfolioState();
  assert.ok(typeof pf.totalValue === 'number' && pf.totalValue > 0);
  assert.ok(typeof pf.unrealizedPnL === 'number');
  assert.ok(Array.isArray(pf.holdings));
  assert.equal(pf.holdings.length, 4);

  for (const h of pf.holdings) {
    assert.ok(h.symbol, 'holding must have symbol');
    assert.ok(typeof h.value === 'number', 'holding value must be a number');
    assert.ok(typeof h.currentPrice === 'number', 'holding currentPrice must be a number');
    assert.ok(typeof h.shares === 'number', 'holding shares must be a number');
    assert.ok(typeof h.pnl === 'number', 'holding pnl must be a number');
    assert.ok(typeof h.pnlPercent === 'number', 'holding pnlPercent must be a number');
  }
});

// --- MULTI-ASSET RISK ENGINE (NODE.JS ENGINE TESTS) ---
test('Multi-Asset Risk: perfectly correlated assets have portfolio vol equal to asset vol', () => {
  // 30 observations of deterministic price trajectory
  const p1 = [100.0];
  for (let i = 1; i < 30; i++) {
    p1.push(Number((p1[i - 1] * (1.0 + (i % 2 === 0 ? 0.02 : -0.015))).toFixed(4)));
  }
  const p2 = p1.map(p => p * 1.5); // identical returns

  const assets = [
    { symbol: 'A1', weight: 0.5, prices: p1 },
    { symbol: 'A2', weight: 0.5, prices: p2 }
  ];

  const res = computeLocalMultiAssetRisk(assets);
  assert.ok(res.annualizedVolatility > 0);
  assert.ok(res.dailyVolatility > 0);

  // For 1 asset alone
  const resSingle = computeLocalMultiAssetRisk([{ symbol: 'A1', weight: 1.0, prices: p1 }]);
  assert.equal(res.annualizedVolatility, resSingle.annualizedVolatility);
});

test('Multi-Asset Risk: different return series produce diversification benefit', () => {
  const p1 = [100.0];
  const p2 = [100.0];
  for (let i = 1; i < 35; i++) {
    p1.push(Number((p1[i - 1] * (1.0 + (i % 3 === 0 ? 0.025 : -0.01))).toFixed(4)));
    p2.push(Number((p2[i - 1] * (1.0 + (i % 2 === 0 ? 0.015 : -0.012))).toFixed(4)));
  }

  const assets = [
    { symbol: 'A1', weight: 0.5, prices: p1 },
    { symbol: 'A2', weight: 0.5, prices: p2 }
  ];

  const res = computeLocalMultiAssetRisk(assets);
  const res1 = computeLocalMultiAssetRisk([{ symbol: 'A1', weight: 1.0, prices: p1 }]);
  const res2 = computeLocalMultiAssetRisk([{ symbol: 'A2', weight: 1.0, prices: p2 }]);

  const weightedVol = 0.5 * res1.annualizedVolatility + 0.5 * res2.annualizedVolatility;
  assert.ok(res.annualizedVolatility < weightedVol, 'Portfolio vol must be strictly less than weighted sum of vols');
});

test('Multi-Asset Risk: HHI equal vs concentrated allocation', () => {
  const prices = Array.from({ length: 25 }, (_, i) => 100 + i);

  // Equal 4-asset portfolio: HHI = 4 * 0.25^2 = 0.25 (2,500 on 10k scale)
  const equalAssets = [
    { symbol: 'A1', weight: 0.25, prices },
    { symbol: 'A2', weight: 0.25, prices },
    { symbol: 'A3', weight: 0.25, prices },
    { symbol: 'A4', weight: 0.25, prices }
  ];
  const equalRes = computeLocalMultiAssetRisk(equalAssets);
  assert.equal(equalRes.hhi, 0.25);
  assert.equal(equalRes.hhi10k, 2500);
  assert.equal(equalRes.effectiveNumAssets, 4.0);

  // Concentrated 1-asset portfolio: HHI = 1.0 (10,000 on 10k scale)
  const concRes = computeLocalMultiAssetRisk([{ symbol: 'A1', weight: 1.0, prices }]);
  assert.equal(concRes.hhi, 1.0);
  assert.equal(concRes.hhi10k, 10000);
  assert.equal(concRes.concentrationLabel, 'Highly Concentrated (>2500)');
  assert.equal(concRes.effectiveNumAssets, 1.0);
});

test('Multi-Asset Risk: rejects weights not summing to 1', () => {
  const prices = Array.from({ length: 25 }, (_, i) => 100 + i);
  const badAssets = [
    { symbol: 'A1', weight: 0.40, prices },
    { symbol: 'A2', weight: 0.40, prices }
  ];
  assert.throws(() => {
    computeLocalMultiAssetRisk(badAssets);
  }, /must sum to 1.0/);
});

test('Multi-Asset Risk: rejects negative weights in long-only portfolio', () => {
  const prices = Array.from({ length: 25 }, (_, i) => 100 + i);
  const badAssets = [
    { symbol: 'A1', weight: -0.10, prices },
    { symbol: 'A2', weight: 1.10, prices }
  ];
  assert.throws(() => {
    computeLocalMultiAssetRisk(badAssets);
  }, /Negative weights are not permitted/);
});

test('Multi-Asset Risk: rejects insufficient history (<20 observations)', () => {
  const prices = Array.from({ length: 15 }, (_, i) => 100 + i);
  const shortAssets = [
    { symbol: 'A1', weight: 0.5, prices },
    { symbol: 'A2', weight: 0.5, prices }
  ];
  assert.throws(() => {
    computeLocalMultiAssetRisk(shortAssets);
  }, /Insufficient history/);
});

test('Multi-Asset Risk: VaR and CVaR tail inequality and loss sign convention', () => {
  const p1 = [100.0];
  const p2 = [100.0];
  for (let i = 1; i < 60; i++) {
    p1.push(Number((p1[i - 1] * (1.0 + (i % 4 === 0 ? -0.03 : 0.01))).toFixed(4)));
    p2.push(Number((p2[i - 1] * (1.0 + (i % 3 === 0 ? -0.02 : 0.008))).toFixed(4)));
  }

  const res = computeLocalMultiAssetRisk([
    { symbol: 'A1', weight: 0.6, prices: p1 },
    { symbol: 'A2', weight: 0.4, prices: p2 }
  ]);

  // VaR and CVaR must be positive numbers denoting losses
  assert.ok(res.var95 >= 0, 'VaR must follow loss sign convention (>= 0)');
  assert.ok(res.cvar95 >= 0, 'CVaR must follow loss sign convention (>= 0)');
  // Expected Shortfall (CVaR) beyond VaR must be at least as severe as VaR
  assert.ok(res.cvar95 >= res.var95, 'CVaR must be greater than or equal to VaR');
});

// --- TOOLS INTEGRATION TESTS ---
test('Tools: compute_risk_metrics executes real portfolio holdings without NVDA proxy', async () => {
  const toolResult = await executeTool('compute_risk_metrics', { symbol: 'portfolio' });
  assert.ok(toolResult);
  assert.ok(toolResult.annualizedVolatility !== undefined);
  assert.ok(toolResult.var95 !== undefined);
  assert.ok(toolResult.cvar95 !== undefined);
  assert.ok(toolResult.hhi10k !== undefined);
  assert.ok(Array.isArray(toolResult.holdingsAnalyzed));
  assert.ok(toolResult.holdingsAnalyzed.length > 1, 'Must analyze multi-asset portfolio, not single-stock NVDA');
  assert.ok(toolResult.coverageRatio > 0);
  assert.ok(toolResult.provenance);
});

test('ML Client: runMonteCarlo returns valid bands and summary', async () => {
  const mc = await runMonteCarlo(150.0, [0.01, -0.005, 0.02, 0.003], 14, 500);
  assert.ok(mc);
  assert.equal(mc.medianPath.length, 14);
  assert.equal(mc.lower80.length, 14);
  assert.equal(mc.upper80.length, 14);
  assert.ok(mc.summary);
  assert.ok(mc.summary.expectedPrice > 0);
  assert.ok(mc.provenance);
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

// --- PHASE 4: OPTIMIZATION HARDENING TESTS ---
const sampleHoldings = [
  { symbol: 'NVDA', sector: 'Technology', value: 16614.0, currentPrice: 138.45, shares: 120.0 },
  { symbol: 'AAPL', sector: 'Technology', value: 9581.04, currentPrice: 228.12, shares: 42.0 },
  { symbol: 'VOO', sector: 'Broad Market', value: 10621.0, currentPrice: 531.05, shares: 20.0 },
  { symbol: 'BTC-USD', sector: 'Crypto', value: 7603.38, currentPrice: 62400.0, shares: 0.12 },
  { symbol: 'USD', sector: 'Cash', value: 3862.0, currentPrice: 1.0, shares: 3862.0 }
];

test('Optimizer: deterministic local feasible projection satisfies cash buffer and sector cap', async () => {
  const res = await optimizePortfolio(sampleHoldings, {
    maxTechWeight: 0.30,
    maxSingleWeight: 0.40,
    minCashBuffer: 0.05
  });

  assert.ok(res);
  assert.ok(res.isFeasible);
  assert.ok(['OPTIMAL', 'FEASIBLE_FALLBACK'].includes(res.solverStatus));
  assert.ok(['scipy-slsqp', 'python-ml-service', 'python-slsqp', 'node-local-engine-fallback'].includes(res.provenance));
  assert.ok(res.cashBufferCompliant);
  assert.ok(res.cashAllocation >= 0.05 - 1e-4);

  // Tech cap: NVDA + AAPL target weight <= 30%
  const techTarget = (res.targetWeights['NVDA'] || 0) + (res.targetWeights['AAPL'] || 0);
  assert.ok(techTarget <= 0.30 + 1e-4, `Tech target ${techTarget} should be <= 0.30`);

  // Target weights sum to 1.0
  const sumW = Object.values(res.targetWeights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumW - 1.0) < 1e-4, `Target weights sum ${sumW} must equal 1.0`);
});

test('Optimizer: detects infeasible constraints and flags without fabricating weights', async () => {
  const infeasibleHoldings = [
    { symbol: 'NVDA', sector: 'Technology', value: 10000.0 },
    { symbol: 'AAPL', sector: 'Technology', value: 10000.0 },
    { symbol: 'USD', sector: 'Cash', value: 1000.0 }
  ];
  // 2 risky assets with max 25% single weight cannot satisfy 95% risky budget
  const res = await optimizePortfolio(infeasibleHoldings, {
    maxSingleWeight: 0.25,
    minCashBuffer: 0.05
  });

  assert.ok(res);
  assert.equal(res.isFeasible, false);
  assert.equal(res.solverStatus, 'INFEASIBLE');
  assert.ok(res.warnings.length > 0);
  assert.ok(res.warnings[0].includes('Infeasible constraints'));
});

test('Optimizer: proposed trade deltas preserve cash budget and calculate notional amounts', async () => {
  const res = await optimizePortfolio(sampleHoldings, {
    maxTechWeight: 0.30,
    maxSingleWeight: 0.40,
    minCashBuffer: 0.05
  });

  assert.ok(Array.isArray(res.trades));
  assert.ok(res.trades.length > 0);

  // Each trade must have required fields
  for (const t of res.trades) {
    assert.ok(t.symbol);
    assert.ok(['BUY', 'SELL', 'HOLD'].includes(t.action));
    assert.ok(typeof t.amountDollar === 'number');
    assert.ok(t.currentWeight);
    assert.ok(t.targetWeight);
    assert.ok(t.rationale);
  }

  // Trade cash balance
  assert.ok(res.tradeCashBalance);
  assert.equal(res.tradeCashBalance.isCashSufficient, true);
  const totalFunds = res.tradeCashBalance.totalSellProceeds + res.tradeCashBalance.availableCashReserves;
  assert.ok(totalFunds + 1e-2 >= res.tradeCashBalance.totalBuyExpenditure);
});

test('Optimizer: backward compatibility with legacy positional parameter', async () => {
  const res = await optimizePortfolio(sampleHoldings, 0.30);
  assert.ok(res);
  assert.ok(res.portfolioValue > 0);
  assert.ok(res.constraintSummary);
  assert.ok(res.metricsBefore);
  assert.ok(res.metricsAfter);
  assert.ok(res.trades);
  assert.ok(res.allocationComparison);
  assert.ok(res.disclaimer.includes('review'));
});

test('Tools: optimize_portfolio tool executes with hardened options', async () => {
  const toolResult = await executeTool('optimize_portfolio', {
    max_tech_weight: 0.30,
    max_single_weight: 0.40,
    min_cash_buffer: 0.05
  });

  assert.ok(toolResult);
  assert.ok(toolResult.portfolioValue > 0);
  assert.ok(toolResult.targetWeights);
  assert.ok(toolResult.trades);
  assert.ok(toolResult.solverStatus);
  assert.ok(toolResult.disclaimer);
});

// --- PHASE 5: QUANTUM ISOLATION & BENCHMARKING TESTS ---
test('Quantum Benchmark: runQuantumBenchmark executes and returns non-advantage report', async () => {
  const bench = await runQuantumBenchmark({ assetCount: 4, seed: 42 });
  assert.ok(bench);
  assert.equal(bench.quantumAdvantageDemonstrated, false);
  assert.equal(bench.isResearchOnly, true);
  assert.ok(bench.summary);
  assert.ok(typeof bench.summary.classicalSharpe === 'number');
  assert.ok(typeof bench.summary.quantumSharpe === 'number');
  assert.ok(bench.disclaimer.includes('research'));
});

test('Quantum Benchmark: tools optimize_portfolio remains strictly classical default', async () => {
  const toolResult = await executeTool('optimize_portfolio', {});
  assert.ok(toolResult);
  // Tool output does not contain quantum artifacts
  assert.equal(toolResult.qubitCount, undefined);
  assert.equal(toolResult.optimalBitstring, undefined);
  assert.ok(toolResult.provenance === 'scipy-slsqp' || toolResult.provenance === 'deterministic-feasible-projection' || toolResult.solverStatus);
});

// --- PHASE 6: JARVIS DUAL-MODE ASSISTANT TESTS ---
test('JARVIS Dual-Mode: prompt & tools support general assistant + memory + startup diligence', async () => {
  assert.ok(SYSTEM_INSTRUCTION.includes('GENERAL ASSISTANT MODE'));
  assert.ok(SYSTEM_INSTRUCTION.includes('NEVER force general conversations back to finance'));

  const names = TOOL_DECLARATIONS.map((t) => t.name);
  for (const requiredTool of ['remember_fact', 'recall_memory', 'create_task', 'list_tasks', 'complete_task', 'add_startup_deal', 'diligence_startup', 'manage_watchlist', 'update_portfolio_holding']) {
    assert.ok(names.includes(requiredTool), `Missing expected JARVIS tool: ${requiredTool}`);
  }

  const diligence = await computeStartupDiligence({
    symbol: 'NQ',
    name: 'NeuroQubits',
    stage: 'Series A',
    arr: 3200000,
    arrGrowthPct: 165,
    burnMonthly: 210000,
    cashOnHand: 4200000,
    score: 94,
    risk: 'Moderate'
  });
  assert.ok(diligence.runwayMonths >= 19.9 && diligence.runwayMonths <= 20.1);
  assert.ok(diligence.burnMultiple > 0);
  assert.ok(diligence.diligenceScore >= 80);
});


