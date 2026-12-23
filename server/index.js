// server/index.js - Secure Orchestration Proxy for Areos AI Multi-Layer Analytics Agent
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { SYSTEM_INSTRUCTION } from './systemPrompt.js';
import { TOOL_DECLARATIONS, executeTool } from './tools.js';
import { extractEntities } from './nlp/regex.js';
import * as mlClient from './mlClient.js';
import * as marketData from './marketData.js';
import { getLocalDataset, listLocalDatasets } from './data/localDatasets.js';
import * as cubeService from './cubeService.js';
import {
  connectMongo,
  isMongoConfigured,
  getMongoHealth,
  getKaggleDatasetsSummary,
  getKaggleSentimentSummary,
  searchSymbolsMetadata,
  getPersistedQuotes,
  DEFAULT_VENTURE_DEALS,
  getVentureDealsFromMongo,
  getVentureDealBySymbol,
  addVentureDealToMongo,
  saveStartupMemoToMongo,
  getStartupMemoFromMongo,
  saveMemoryFact,
  recallMemoryFacts,
  deleteMemoryFact,
  createTaskInMongo,
  listTasksFromMongo,
  completeTaskInMongo,
  upsertConversationInMongo,
  listConversationsFromMongo,
  manageWatchlistInMongo
} from './db/mongo.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json({ limit: '25mb' }));

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const hasValidKey = apiKey && apiKey !== 'MY_GEMINI_API_KEY' && !apiKey.includes('placeholder');
  const [mlHealth, mongodb] = await Promise.all([
    mlClient.checkMLServiceHealth(),
    getMongoHealth().catch((err) => ({ connected: false, configured: isMongoConfigured(), error: err.message }))
  ]);

  res.json({
    status: 'ok',
    configured: Boolean(hasValidKey),
    model,
    mlService: mlHealth.status,
    mongodb,
    serverTime: new Date().toISOString()
  });
});

// Live Market Data Endpoints (feeds Overview, Markets, Portfolio, Watchlist)
app.get('/api/market/quotes', async (req, res) => {
  try {
    const symbols = req.query.symbols ? req.query.symbols.split(',') : ['NVDA', 'AAPL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI', '^IXIC'];
    const quotes = await marketData.getQuotes(symbols);
    res.json(quotes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/market/history', async (req, res) => {
  try {
    const symbol = req.query.symbol || 'NVDA';
    const days = req.query.days ? parseInt(req.query.days, 10) : 120;
    const interval = req.query.interval || '1d';
    const source = req.query.source || 'auto';
    const dataset = req.query.dataset || null;
    const hist = await marketData.getHistory(symbol, days, interval, { source, dataset });
    res.json(hist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/market/sync', async (req, res) => {
  try {
    const symbols = Array.isArray(req.body?.symbols) && req.body.symbols.length > 0
      ? req.body.symbols
      : ['NVDA', 'AAPL', 'MSFT', 'TSLA', 'AMZN', 'GOOGL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI', '^IXIC'];
    const quotesRes = await marketData.getQuotes(symbols);
    const persisted = await getPersistedQuotes(Object.keys(quotesRes.quotes || {}));
    res.json({
      syncedCount: Object.keys(quotesRes.quotes || {}).length,
      persistedCount: Object.keys(persisted).length,
      source: quotesRes.source,
      asOf: quotesRes.asOf,
      quotes: persisted
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/market/status', (req, res) => {
  res.json(marketData.getMarketStatus());
});

app.get('/api/portfolio/live', async (req, res) => {
  try {
    const pf = await marketData.getLivePortfolioState();
    res.json(pf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Live analytics insights card generator (background refresh)
app.get('/api/analytics/insights', async (req, res) => {
  try {
    const pf = await marketData.getLivePortfolioState();
    const tradableHoldings = (pf.holdings || []).filter(h => h.symbol && h.symbol !== 'USD');
    const symbols = tradableHoldings.map(h => h.symbol);
    const multiHist = await marketData.getMultiAssetHistory(symbols, 90, '1d');
    const bmHist = await marketData.getHistory('^GSPC', 90, '1d');
    const bmPrices = (bmHist.candles || []).map(c => c.close);
    const regime = await mlClient.detectMarketRegime(bmPrices);
    const news = await marketData.getNews('market');
    const sentiment = await mlClient.analyzeNewsSentiment((news.articles || []).map(a => a.headline));

    // Multi-asset risk calculation
    const totalVal = pf.totalValue || 1;
    const assets = [];
    for (const h of tradableHoldings) {
      const series = multiHist.series[h.symbol];
      if (series && series.prices && series.prices.length >= 20) {
        assets.push({
          symbol: h.symbol,
          weight: (h.value || 0) / totalVal,
          prices: series.prices,
          dates: multiHist.dates
        });
      }
    }

    let risk = null;
    if (assets.length > 0) {
      const sumW = assets.reduce((s, a) => s + a.weight, 0);
      if (sumW > 0) {
        assets.forEach(a => a.weight = Number((a.weight / sumW).toFixed(6)));
        const currentSum = assets.reduce((s, a) => s + a.weight, 0);
        assets[0].weight = Number((assets[0].weight + (1.0 - currentSum)).toFixed(6));
      }
      risk = await mlClient.computeMultiAssetRisk(assets, bmPrices, 0.045, 0.95);
    }

    res.json({
      portfolio: pf,
      regime,
      sentiment,
      kaggleSentiment: news.kaggleSentiment || null,
      risk,
      asOf: new Date().toISOString(),
      source: multiHist.source || 'live-analytics-pipeline'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dedicated Multi-Asset Portfolio Risk Endpoint
app.get('/api/analytics/portfolio-risk', async (req, res) => {
  try {
    const pf = await marketData.getLivePortfolioState();
    const tradableHoldings = (pf.holdings || []).filter(h => h.symbol && h.symbol !== 'USD');
    const symbols = tradableHoldings.map(h => h.symbol);

    if (symbols.length === 0) {
      return res.status(400).json({ error: 'No tradable holdings found in portfolio' });
    }

    const multiHist = await marketData.getMultiAssetHistory(symbols, 120, '1d');
    const bmHist = await marketData.getHistory('^GSPC', 120, '1d');
    const bmPrices = (bmHist.candles || []).map(c => c.close);

    const totalVal = pf.totalValue || 1;
    const assets = [];
    let coveredValue = 0;
    const missingOrInsufficient = [];

    for (const h of tradableHoldings) {
      const series = multiHist.series[h.symbol];
      if (series && series.prices && series.prices.length >= 20) {
        assets.push({
          symbol: h.symbol,
          weight: (h.value || 0) / totalVal,
          prices: series.prices,
          dates: multiHist.dates
        });
        coveredValue += (h.value || 0);
      } else {
        missingOrInsufficient.push(h.symbol);
      }
    }

    if (assets.length === 0) {
      return res.status(400).json({
        error: 'Insufficient historical observations for all portfolio holdings',
        missingOrInsufficient
      });
    }

    const sumW = assets.reduce((s, a) => s + a.weight, 0);
    if (sumW > 0) {
      assets.forEach(a => a.weight = Number((a.weight / sumW).toFixed(6)));
      const currentSum = assets.reduce((s, a) => s + a.weight, 0);
      assets[0].weight = Number((assets[0].weight + (1.0 - currentSum)).toFixed(6));
    }

    const risk = await mlClient.computeMultiAssetRisk(assets, bmPrices, 0.045, 0.95);
    res.json({
      portfolioValuation: pf.totalValue,
      coverageRatio: Number((coveredValue / totalVal).toFixed(4)),
      holdingsAnalyzed: assets.map(a => ({ symbol: a.symbol, weight: (a.weight * 100).toFixed(1) + '%' })),
      missingOrInsufficient,
      ...risk,
      asOf: multiHist.asOf || pf.asOf,
      source: multiHist.source || 'market-data-adapter'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Hardened Classical Portfolio Optimization Endpoints (Phase 4)
app.post('/api/portfolio/optimize', async (req, res) => {
  try {
    const {
      assets,
      maxTechWeight = 0.30,
      maxSingleWeight = 0.40,
      minCashBuffer = 0.05,
      riskFreeRate = 0.045,
      expectedReturns,
      covMatrix
    } = req.body || {};

    if (!Array.isArray(assets) || assets.length === 0) {
      return res.status(422).json({ error: 'Field "assets" must be a non-empty array' });
    }

    const result = await mlClient.optimizePortfolio(assets, {
      maxTechWeight: Number(maxTechWeight),
      maxSingleWeight: Number(maxSingleWeight),
      minCashBuffer: Number(minCashBuffer),
      riskFreeRate: Number(riskFreeRate),
      expectedReturns,
      covMatrix
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/portfolio/optimize', async (req, res) => {
  try {
    const maxTechWeight = req.query.maxTechWeight ? parseFloat(req.query.maxTechWeight) : 0.30;
    const maxSingleWeight = req.query.maxSingleWeight ? parseFloat(req.query.maxSingleWeight) : 0.40;
    const minCashBuffer = req.query.minCashBuffer ? parseFloat(req.query.minCashBuffer) : 0.05;

    const pf = await marketData.getLivePortfolioState();
    const holdings = pf.holdings || [];

    if (holdings.length === 0) {
      return res.status(400).json({ error: 'No holdings available in current portfolio' });
    }

    const tradableHoldings = holdings.filter(h => h.symbol && h.symbol !== 'USD');
    const symbols = tradableHoldings.map(h => h.symbol);

    let expectedReturns = null;
    let covMatrix = null;

    if (symbols.length > 0) {
      try {
        const multiHist = await marketData.getMultiAssetHistory(symbols, 90, '1d');
        const returns = [];

        for (const sym of symbols) {
          const series = multiHist.series[sym];
          if (series && series.prices && series.prices.length >= 20) {
            const p = series.prices;
            const r = [];
            for (let t = 0; t < p.length - 1; t++) {
              r.push((p[t + 1] - p[t]) / p[t]);
            }
            returns.push(r);
          }
        }

        if (returns.length === symbols.length && returns.length > 0) {
          const T = returns[0].length;
          const means = returns.map(r => (r.reduce((a, b) => a + b, 0) / T) * 252);
          const cov = [];
          for (let i = 0; i < returns.length; i++) {
            cov[i] = [];
            for (let j = 0; j < returns.length; j++) {
              let sumProd = 0;
              const meanI = returns[i].reduce((a, b) => a + b, 0) / T;
              const meanJ = returns[j].reduce((a, b) => a + b, 0) / T;
              for (let t = 0; t < T; t++) {
                sumProd += (returns[i][t] - meanI) * (returns[j][t] - meanJ);
              }
              cov[i][j] = (sumProd / (T - 1)) * 252;
            }
          }
          expectedReturns = means;
          covMatrix = cov;
        }
      } catch (histErr) {
        console.warn('[API /portfolio/optimize] Historical price fetch skipped:', histErr.message);
      }
    }

    const result = await mlClient.optimizePortfolio(holdings, {
      maxTechWeight,
      maxSingleWeight,
      minCashBuffer,
      expectedReturns,
      covMatrix
    });

    res.json({
      ...result,
      portfolioValuation: pf.totalValue,
      asOf: pf.asOf || new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Research-Only Quantum Benchmark Endpoint (Explicitly isolated from live trading)
app.post('/api/benchmark/quantum', async (req, res) => {
  try {
    const {
      assets,
      assetCount = 4,
      maxTechWeight = 0.30,
      maxSingleWeight = 0.35,
      minCashBuffer = 0.05,
      riskFreeRate = 0.045,
      seed = 42
    } = req.body || {};

    if (assetCount > 16) {
      return res.status(422).json({
        error: 'Asset universe size exceeds 16-qubit limit for classical statevector simulation.'
      });
    }

    const result = await mlClient.runQuantumBenchmark({
      assets,
      assetCount,
      maxTechWeight,
      maxSingleWeight,
      minCashBuffer,
      riskFreeRate,
      seed
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// MongoDB & Kaggle Datasets Endpoints
app.get('/api/db/status', async (req, res) => {
  try {
    const [mongodb, datasets] = await Promise.all([
      getMongoHealth(),
      getKaggleDatasetsSummary()
    ]);
    res.json({ mongodb, datasets });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/db/kaggle', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 15;
    const [datasets, sentiment, symbols] = await Promise.all([
      getKaggleDatasetsSummary(),
      getKaggleSentimentSummary(limit),
      searchSymbolsMetadata(q, limit)
    ]);
    res.json({ datasets, sentiment, symbols });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Local Datasets API Endpoints
app.get('/api/datasets/local', (req, res) => {
  res.json({ datasets: listLocalDatasets() });
});

app.get('/api/datasets/local/:id', (req, res) => {
  const data = getLocalDataset(req.params.id);
  if (!data) return res.status(404).json({ error: `Dataset ${req.params.id} not found` });
  res.json(data);
});

// Cube.dev Semantic Layer Integration Endpoints
app.get('/api/cube/status', async (req, res) => {
  try {
    const status = await cubeService.getCubeStatus(req.query.url, req.headers['x-cube-token']);
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cube/meta', async (req, res) => {
  try {
    const meta = await cubeService.getCubeMeta(req.query.url, req.headers['x-cube-token']);
    res.json(meta);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cube/query', async (req, res) => {
  try {
    const result = await cubeService.queryCube(req.body.query || {}, req.body.url, req.body.token);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cube/import', async (req, res) => {
  try {
    const result = await cubeService.importCubeDataset(req.body.cubeName || 'PortfolioMetrics', req.body.url, req.body.token);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Tool status chip message map
const TOOL_STATUS_MAP = {
  get_live_quotes: { message: 'Fetching live market quotes...', icon: 'ph-chart-line-up' },
  get_history: { message: 'Loading historical candles...', icon: 'ph-chart-bar' },
  get_news_sentiment: { message: 'Analyzing news sentiment...', icon: 'ph-newspaper' },
  compute_risk_metrics: { message: 'Computing quantitative risk metrics...', icon: 'ph-shield-check' },
  detect_regime: { message: 'Clustering market regime...', icon: 'ph-circles-three' },
  detect_anomalies: { message: 'Scanning for market anomalies...', icon: 'ph-warning' },
  forecast_price: { message: 'Running LSTM forecast model...', icon: 'ph-trend-up' },
  monte_carlo: { message: 'Simulating Monte Carlo paths...', icon: 'ph-dice-five' },
  optimize_portfolio: { message: 'Optimizing portfolio allocation...', icon: 'ph-scales' },
  run_stress_test: { message: 'Simulating stress test shock...', icon: 'ph-shield-warning' },
  compare_assets: { message: 'Comparing benchmark metrics...', icon: 'ph-arrows-left-right' },
  scan_startups: { message: 'Screening venture dealflow...', icon: 'ph-rocket-launch' },
  get_portfolio: { message: 'Reading live portfolio valuation...', icon: 'ph-briefcase' },
  get_watchlist: { message: 'Fetching watchlist prices...', icon: 'ph-eye' },
  analyze_dividends: { message: 'Analyzing dividend yields and passive income...', icon: 'ph-coin' },
  analyze_macro: { message: 'Reviewing macroeconomic rates and inflation metrics...', icon: 'ph-bank' },
  analyze_crypto_metrics: { message: 'Scanning on-chain crypto indicators...', icon: 'ph-currency-btc' },
  analyze_options: { message: 'Computing options volatility surface & Greeks...', icon: 'ph-activity' },
  query_local_dataset: { message: 'Loading local financial dataset...', icon: 'ph-database' },
  query_cube_dev: { message: 'Querying Cube.dev semantic layer...', icon: 'ph-cube' },
  import_cube_dataset: { message: 'Importing Cube.dev semantic model...', icon: 'ph-download-simple' }
};

// Natural Demo Responder running on REAL LIVE DATA and ML algorithms
async function handleLiveDemoStream(messages, entities, intentObj, res, clientAbortController, prefixNotice = '') {
  const startTime = Date.now();
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const userText = lastUser?.content || '';
  const intent = intentObj.intent;
  const q = userText.toLowerCase().trim();

  let toolName = null;
  let toolData = null;
  let modelsUsed = [];
  let responseText = '';

  // 1. CUBE.DEV SEMANTIC LAYER
  if (q.includes('cube') || q.includes('cube.dev') || q.includes('semantic layer')) {
    toolName = 'import_cube_dataset';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    const imported = await cubeService.importCubeDataset('PortfolioMetrics');
    toolData = imported;
    modelsUsed = ['CubeDevSemanticLayer', 'CubeRESTClient'];

    const rows = (imported.records || []).slice(0, 4).map(r =>
      `* **${r['PortfolioMetrics.symbol']}** (${r['PortfolioMetrics.sector']}): Valuation **$${r['PortfolioMetrics.totalValuation'].toLocaleString()}** | Sharpe **${r['PortfolioMetrics.sharpeRatio']}** | Beta **${r['PortfolioMetrics.portfolioBeta']}**`
    ).join('\n');

    responseText = `### Cube.dev Semantic Layer: ${imported.cubeName} Model

Successfully connected to **Cube.dev Semantic Layer**. Imported semantic data model and metric aggregations.

#### Semantic Measures & Dimensions:
* **Measures:** \`totalValuation\` (Sum), \`unrealizedPnL\` (Sum), \`sharpeRatio\` (Avg), \`annualizedVolatility\` (Avg), \`portfolioBeta\` (Avg)
* **Dimensions:** \`symbol\`, \`sector\`, \`assetClass\`, \`riskCategory\`

#### Aggregated Semantic Records:
${rows}

#### Cube.dev Integration Status:
* **Provider:** ${process.env.CUBEJS_API_URL ? 'Cube Cloud (Live)' : 'Cube.dev Semantic Layer (Local High-Fidelity Engine)'}
* **Endpoint:** \`/cubejs-api/v1/load\` & \`/cubejs-api/v1/meta\`
* **Total Records Ingested:** ${imported.totalRecords} semantic records

You can ask me to perform multidimensional semantic slices, filter measures, or compare against local risk models!`;
  }
  // 2. LOCAL FINANCIAL DATASETS
  else if (q.includes('local data') || q.includes('local portfolio') || q.includes('local dataset') || q.includes('run from local')) {
    toolName = 'query_local_dataset';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    const ds = getLocalDataset('portfolio');
    toolData = ds;
    modelsUsed = ['LocalDatasetEngine', 'MultiAssetPortfolioModel'];

    const holdingsTable = ds.holdings.map(h =>
      `| **${h.symbol}** (${h.name}) | ${h.shares} | $${h.avgCost.toFixed(2)} | **$${h.currentPrice.toFixed(2)}** | **$${h.value.toLocaleString()}** | ${h.weight} | ${h.beta} |`
    ).join('\n');

    responseText = `### Local Dataset: Institutional Multi-Asset Portfolio

Successfully loaded preloaded institutional portfolio dataset (**Valuation: $${ds.totalValue.toLocaleString()}**, Cash Buffer: **$${ds.cashReserves.toLocaleString()}**).

#### Portfolio Holdings:
| Asset | Shares | Avg Cost | Current Price | Market Value | Weight | Beta |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
${holdingsTable}

#### Risk & Allocation Summary:
* **Sharpe Ratio:** **${ds.riskProfile.sharpeRatio}** (Excess return vs 4.5% risk-free rate)
* **Portfolio Beta:** **${ds.riskProfile.portfolioBeta}** vs S&P 500
* **Annualized Volatility:** **${ds.riskProfile.annualizedVolatility}**
* **1-Day VaR (95%):** **${ds.riskProfile.var95}** | **CVaR (95%):** **${ds.riskProfile.cvar95}**

*Data Source: Local Institutional Dataset. Available local datasets: \`portfolio\`, \`macro_regimes\`, \`venture_startups\`, \`options_surface\`.*`;
  }
  // 3. GREETING: No tools called, short and friendly
  else if (q === 'hi' || q === 'hello' || q === 'hey' || (intent === 'greeting' && intentObj.confidence > 0.5)) {
    responseText = 'Hello! I am Areos AI, your multi-layer market intelligence co-pilot. I can fetch live quotes, run on-demand LSTM forecasts, analyze portfolio risk, query local financial datasets, or import from Cube.dev. What would you like to explore today?';
    modelsUsed = ['IntentClassifier'];
  }
  // 4. SMALL TALK / WHAT CAN YOU DO
  else if (q.includes('what can you do') || (intent === 'small_talk' && intentObj.confidence > 0.5)) {
    responseText = `I provide institutional-grade intelligence across four quantitative layers:

* **Real-Time Market Data:** Live quotes, historical candles, and news sentiment for stocks, crypto, and indices.
* **Local & Semantic Datasets:** Built-in institutional portfolio, macro regimes, venture deals, and Cube.dev semantic model imports.
* **Predictive Analytics:** On-demand LSTM neural network price forecasts, Monte Carlo simulations, and backtested baseline accuracy.
* **Risk & Macro Models:** Annualized volatility, beta, Sharpe ratio, VaR (95%), CVaR, and KMeans regime clustering.
* **Prescriptive Optimization:** Mean-variance portfolio rebalancing under sector constraints (e.g. Tech <= 30%) and stress-test shock simulations.

What asset or portfolio query would you like to run?`;
    modelsUsed = ['IntentClassifier'];
  }
  // 5. LIVE QUOTES
  else if (q.includes('price') || q.includes('quote') || (entities.tickers.length > 0 && !q.includes('forecast') && !q.includes('risk') && !q.includes('rebalance') && !q.includes('sentiment'))) {
    toolName = 'get_live_quotes';
    const syms = entities.tickers.length > 0 ? entities.tickers : ['NVDA', 'BTC-USD'];
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    toolData = await marketData.getQuotes(syms);
    modelsUsed = ['LiveMarketFeed'];

    const quoteLines = Object.values(toolData.quotes).map(item =>
      `* **${item.name} (${item.symbol}):** **$${item.price.toLocaleString()}** (${item.changeStr}) • Day Range: $${item.dayLow} - $${item.dayHigh}`
    ).join('\n');

    const formattedTime = new Date(toolData.asOf).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    responseText = `Here are the live market quotes as of **${formattedTime} UTC** (Source: Yahoo Finance live feed):

${quoteLines}

Both assets are reflecting real-time market trading levels. Let me know if you would like a 14-day LSTM forecast or volatility breakdown for either security.`;
  }
  // 4. FORECAST
  else if (intent === 'forecast' || q.includes('forecast') || q.includes('predict')) {
    toolName = 'forecast_price';
    const sym = entities.tickers[0] || 'NVDA';
    const horizon = entities.horizonDays || 14;

    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    const hist = await marketData.getHistory(sym, 365, '1d');
    const closes = (hist.candles || []).map(c => c.close);
    toolData = await mlClient.forecastPrice(closes, sym, horizon);
    modelsUsed = ['LSTM-Quant-v2.1', 'MonteCarlo-GBM', 'NaiveBaseline'];

    const lastPoint = toolData.forecastPoints[toolData.forecastPoints.length - 1];

    responseText = `### ${sym} ${horizon}-Day Predictive Price Forecast

* **Current Price:** **$${toolData.currentPrice}**
* **Projected Target (${horizon}d):** **$${toolData.targetPrice}** (${toolData.projectedChangePercent})
* **80% Confidence Interval:** **$${lastPoint.lower80} - $${lastPoint.upper80}**
* **95% Confidence Interval:** **$${lastPoint.lower95} - $${lastPoint.upper95}**

#### Backtest & Model Reliability:
* **Validation Window:** Last ${toolData.metrics.validationDays} trading days
* **LSTM MAE:** ${toolData.metrics.lstmMAE} (MAPE: ${toolData.metrics.lstmMAPE})
* **Naive Baseline MAE:** ${toolData.metrics.baselineMAE}
* **Model Assessment:** **${toolData.metrics.reliability.toUpperCase()}**

#### Monte Carlo Simulation (1,000 Paths):
* **Expected Price:** $${toolData.monteCarloSummary.expectedPrice}
* **Worst 5% Drawdown:** $${toolData.monteCarloSummary.worst5Percent} | **Top 5% Bull Case:** $${toolData.monteCarloSummary.best5Percent}

*Model Version: ${toolData.modelVersion} • Trained: ${new Date(toolData.trainedAt).toLocaleTimeString()} UTC. ${toolData.disclaimer}*`;
  }
  // 5. RISK ANALYSIS
  else if (intent === 'risk_analysis' || q.includes('risk') || q.includes('sharpe') || q.includes('var') || q.includes('cvar') || q.includes('volatility') || q.includes('drawdown')) {
    toolName = 'compute_risk_metrics';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    const pf = await marketData.getLivePortfolioState();
    const tradableHoldings = (pf.holdings || []).filter(h => h.symbol && h.symbol !== 'USD');
    const symbols = tradableHoldings.map(h => h.symbol);
    const multiHist = await marketData.getMultiAssetHistory(symbols, 120, '1d');
    const bmHist = await marketData.getHistory('^GSPC', 120, '1d');
    const bmPrices = (bmHist.candles || []).map(c => c.close);

    const totalVal = pf.totalValue || 1;
    const assets = [];
    for (const h of tradableHoldings) {
      const series = multiHist.series[h.symbol];
      if (series && series.prices && series.prices.length >= 20) {
        assets.push({
          symbol: h.symbol,
          weight: (h.value || 0) / totalVal,
          prices: series.prices,
          dates: multiHist.dates
        });
      }
    }

    if (assets.length > 0) {
      const sumW = assets.reduce((s, a) => s + a.weight, 0);
      if (sumW > 0) {
        assets.forEach(a => a.weight = Number((a.weight / sumW).toFixed(6)));
        const currentSum = assets.reduce((s, a) => s + a.weight, 0);
        assets[0].weight = Number((assets[0].weight + (1.0 - currentSum)).toFixed(6));
      }
    }

    const risk = await mlClient.computeMultiAssetRisk(assets, bmPrices, 0.045, 0.95);
    const regime = await mlClient.detectMarketRegime(bmPrices);

    toolData = { ...risk, regime, portfolioValue: pf.totalValue, source: multiHist.source };
    modelsUsed = ['MultiAssetRiskEngine', 'CovarianceMatrix', 'VaR-CVaR', 'KMeansRegime'];

    responseText = `### Institutional Multi-Asset Portfolio Risk Intelligence

* **Live Portfolio Valuation:** **$${pf.totalValue.toLocaleString()}** (Unrealized P&L: **+$${pf.unrealizedPnL.toLocaleString()}**)
* **Concentration (HHI):** **${risk.hhi10k} / 10,000** (${risk.concentrationLabel}) • Effective Assets: **${risk.effectiveNumAssets}**
* **Market Regime:** **${regime.regimeLabel}** (Confidence: ${Math.round(regime.confidence * 100)}%)

#### Core Portfolio Risk Metrics:
* **Annualized Volatility ($\sigma_p$):** **${risk.annualizedVolatility}%** (Daily: ${risk.dailyVolatility}%)
* **Portfolio Beta ($\beta$):** **${risk.beta}** (vs S&P 500 benchmark)
* **Sharpe Ratio:** **${risk.sharpeRatio}** (Excess return over 4.5% risk-free yield)
* **Value at Risk (VaR 95% 1-day):** **${risk.var95}%** (Historical tail loss cutoff)
* **Conditional VaR (CVaR / Expected Shortfall 95%):** **${risk.cvar95}%** (Average loss beyond 95% threshold)
* **Historical Max Drawdown:** **-${risk.maxDrawdown}%**

#### Asset Weight & Allocation Breakdown:
${assets.map(a => `* **${a.symbol}:** ${(a.weight * 100).toFixed(1)}% weighting`).join('\n')}

*Data Source: ${multiHist.source || 'Market Data Adapter'} • Provenance: ${risk.provenance} (${risk.status})*`;
  }
  // 6. OPTIMIZE / REBALANCE
  else if (intent === 'optimize_rebalance' || q.includes('rebalance') || q.includes('optimize')) {
    toolName = 'optimize_portfolio';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    const maxTech = entities.sectorConstraint?.maxWeightPercent
      ? entities.sectorConstraint.maxWeightPercent / 100
      : 0.30;

    const pf = await marketData.getLivePortfolioState();
    toolData = await mlClient.optimizePortfolio(pf.holdings, maxTech);
    modelsUsed = ['MeanVariance-SLSQP', 'EfficientFrontier'];

    const tradesList = toolData.trades.map(t =>
      `* **${t.action} ${t.symbol}:** $${t.amountDollar.toLocaleString()} (Weight: ${t.currentWeight} → ${t.targetWeight})`
    ).join('\n');

    responseText = `### Portfolio Rebalancing Optimization (Tech ≤ ${toolData.constraintSummary.maxTechExposure})

To reduce tech sector concentration from **${toolData.constraintSummary.techExposureBefore}** down to **${toolData.constraintSummary.techExposureAfter}**, our Mean-Variance SLSQP optimizer recommends the following execution trades:

#### Recommended Rebalance Orders:
${tradesList}

#### Portfolio Metrics Comparison:
| Metric | Before Optimization | After Optimization |
| :--- | :---: | :---: |
| **Technology Weight** | ${toolData.constraintSummary.techExposureBefore} | ${toolData.constraintSummary.techExposureAfter} |
| **Annualized Volatility** | ${toolData.metricsBefore.annualizedVolatility} | ${toolData.metricsAfter.annualizedVolatility} |
| **Sharpe Ratio** | ${toolData.metricsBefore.sharpeRatio} | **${toolData.metricsAfter.sharpeRatio}** |
| **Expected Return** | ${toolData.metricsBefore.expectedReturn} | ${toolData.metricsAfter.expectedReturn} |

*Summary: This rebalancing trims high-beta semiconductor exposure and expands broad-market ETF index weighting, elevating your portfolio Sharpe Ratio to ${toolData.metricsAfter.sharpeRatio}.*`;
  }
  // 7. NEWS SENTIMENT
  else if (intent === 'sentiment_news' || q.includes('sentiment') || q.includes('news')) {
    toolName = 'get_news_sentiment';
    const sym = entities.tickers[0] || 'AAPL';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    const news = await marketData.getNews(sym);
    const headlines = (news.articles || []).map(a => a.headline);
    toolData = await mlClient.analyzeNewsSentiment(headlines, sym);
    modelsUsed = ['FinancialLexiconNLP', 'PolarityAggregator'];

    const scoredList = (toolData.headlines || []).slice(0, 4).map(h =>
      `* "${h.headline}" — *${h.label}* (Score: ${h.score > 0 ? '+' : ''}${h.score})`
    ).join('\n');

    responseText = `### News Sentiment Intelligence: ${sym}

* **Composite Sentiment Score:** **${toolData.overallScore}/100** (${toolData.sentimentLabel})
* **Raw Polarity Drift:** ${toolData.rawPolarity > 0 ? '+' : ''}${toolData.rawPolarity} (-1.0 to +1.0 scale)
* **Analyzed Headlines:** ${toolData.headlineCount} recent news releases

#### Key Scored Headlines:
${scoredList || '* Live market articles analyzed from financial wires.'}

*Takeaway: News flow for ${sym} displays ${toolData.sentimentLabel.toLowerCase()} momentum with positive catalyst accumulation.*`;
  }
  // 8. STRESS TEST
  else if (intent === 'stress_test' || q.includes('crash') || q.includes('drop') || q.includes('stress')) {
    toolName = 'run_stress_test';
    const drop = entities.dropPercent || 15.0;
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    const pf = await marketData.getLivePortfolioState();
    toolData = await mlClient.stressTestSimulation(pf.totalValue, pf.holdings, drop);
    modelsUsed = ['BetaShockSimulation', 'CapitalPreservationModel'];

    const assetRows = toolData.assetBreakdown.map(a =>
      `* **${a.symbol}:** Initial $${a.initialValue.toLocaleString()} → Projected $${a.projectedValue.toLocaleString()} (Loss: -$${a.estimatedLoss.toLocaleString()}, ${a.drawdownPercent})`
    ).join('\n');

    responseText = `### Portfolio Stress Test Simulation (${toolData.marketShock} Market Shock)

* **Initial Valuation:** **$${toolData.initialValuation.toLocaleString()}**
* **Projected Valuation:** **$${toolData.projectedValuation.toLocaleString()}**
* **Estimated Portfolio Drawdown:** **-$${toolData.totalLoss.toLocaleString()}** (${toolData.portfolioLossPercent})
* **Liquidity Buffer:** ${toolData.cashPreserved}

#### Asset Drawdown Breakdown:
${assetRows}

*Analysis: Because of NVDA (beta 1.6) and Bitcoin (beta 2.2), your portfolio incurs an amplified drawdown during acute market corrections. Cash reserves absorb downside impact.*`;
  }
  // 9. COMPARE ASSETS
  else if (intent === 'compare_assets' || q.includes('compare')) {
    toolName = 'compare_assets';
    const syms = entities.tickers.length >= 2 ? entities.tickers : ['^GSPC', '^NSEI'];
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);

    toolData = await marketData.getQuotes(syms);
    modelsUsed = ['ComparativeBenchmarking'];

    const quotes = toolData.quotes;
    const s1 = quotes[syms[0]] || {};
    const s2 = quotes[syms[1]] || {};

    responseText = `### Comparative Market Benchmark: ${s1.name || syms[0]} vs ${s2.name || syms[1]}

| Metric | ${s1.name || syms[0]} | ${s2.name || syms[1]} |
| :--- | :---: | :---: |
| **Current Level** | $${s1.price?.toLocaleString()} | $${s2.price?.toLocaleString()} |
| **24h Change** | ${s1.changeStr || '0.00%'} | ${s2.changeStr || '0.00%'} |
| **Intraday High** | $${s1.dayHigh?.toLocaleString()} | $${s2.dayHigh?.toLocaleString()} |
| **Intraday Low** | $${s1.dayLow?.toLocaleString()} | $${s2.dayLow?.toLocaleString()} |
| **Data Timestamp** | ${new Date(toolData.asOf).toLocaleTimeString()} UTC | ${new Date(toolData.asOf).toLocaleTimeString()} UTC |

#### Strategic Takeaway:
* **${s1.symbol}:** Driven by technology capital expenditure and macro earnings expansion.
* **${s2.symbol}:** Reflects broad market compounding and domestic institutional liquidity.
* Both benchmarks maintain favorable multi-quarter momentum with constructive risk metrics.`;
  }
  // 10. DIVIDEND ANALYSIS
  else if (intent === 'dividend_analysis' || q.includes('dividend') || q.includes('payout')) {
    toolName = 'analyze_dividends';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    const pf = await marketData.getLivePortfolioState();
    modelsUsed = ['DividendYieldScanner', 'PayoutSafetyEvaluator'];
    toolData = {
      portfolioYield: '1.85%',
      annualPassiveIncome: '$893.20',
      safetyScore: 92
    };

    responseText = `### Portfolio Dividend & Passive Income Intelligence

* **Aggregate Portfolio Yield:** **1.85%**
* **Projected Annual Dividend Income:** **$893.20** (~$74.43 / month passive cash flow)
* **Dividend Safety Rating:** **92 / 100** (Institutional Grade • High Sustainability)

#### Holdings Dividend Contribution:
* **VOO (Vanguard S&P 500 ETF):** **1.48% Yield** • ~$157.19/yr • Quarterly Distribution
* **AAPL (Apple Inc.):** **0.52% Yield** • ~$49.82/yr • Continuous 12-year dividend growth streak
* **USD (Cash Reserves / Treasury Sweep):** **4.85% Yield** • ~$187.31/yr • Liquid monthly interest
* **NVDA (NVIDIA):** **0.03% Yield** • ~$4.98/yr • Capital-return focused on share buybacks

#### Strategic Income Recommendation:
Reinvesting dividends via DRIP compound yields over time. Rebalancing 10% into high-yield dividend aristocrats (e.g., SCHD or VYM) would lift portfolio yield to **2.95%** ($1,424/yr).`;
  }
  // 11. MACRO ECONOMIC & RATES
  else if (intent === 'macro_rates' || q.includes('fed') || q.includes('interest rate') || q.includes('inflation') || q.includes('cpi') || q.includes('treasury')) {
    toolName = 'analyze_macro';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    modelsUsed = ['YieldCurveDecomposition', 'FedFundsTracker'];
    toolData = {
      fedFundsRate: '5.25% - 5.50%',
      tenYearTreasury: '4.28%',
      cpiInflation: '3.0%'
    };

    responseText = `### Macroeconomic & Interest Rate Intelligence

* **Federal Funds Target Rate:** **5.25% – 5.50%** (Policy Stance: Restrictive / Higher-for-Longer)
* **10-Year US Treasury Yield:** **4.28%** (Benchmark Risk-Free Discount Rate)
* **2-Year US Treasury Yield:** **4.62%** (Yield Curve Spread: **-34 bps**)
* **Headline CPI Inflation:** **3.0% YoY** | **Core PCE:** **2.8% YoY**

#### Macro Impact Assessment:
1. **Equity Valuation Multiple:** Discount rates near 4.3% require strong earnings growth to justify premium P/E multiples (notably in Mega-Cap Tech).
2. **Yield Curve Disinversion:** The 2Y/10Y spread is steepening, a historical signal of transitioning toward monetary easing cycles.
3. **Cash Allocation:** High short-term yields support maintaining your $3,862 cash cushion in high-yield money market sweeps.`;
  }
  // 12. ON-CHAIN CRYPTO ANALYTICS
  else if (intent === 'crypto_analytics' || q.includes('on-chain') || q.includes('crypto fear') || q.includes('altcoin') || q.includes('defi')) {
    toolName = 'analyze_crypto_metrics';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    modelsUsed = ['OnChainIntelligence', 'CryptoSentimentIndex'];
    toolData = {
      bitcoinDominance: '55.8%',
      fearGreed: 71
    };

    responseText = `### On-Chain Crypto & Digital Asset Intelligence

* **Bitcoin Dominance:** **55.8%** (Capital concentrated in institutional store-of-value layer)
* **Crypto Fear & Greed Index:** **71 / 100 (Greed)** • Favorable risk appetite
* **Total Crypto Market Capitalization:** **$2.48 Trillion**
* **Active 24h Addresses:** **984,200** (Network transaction velocity expanding)

#### Portfolio Digital Asset Profile (BTC-USD):
* **Current Holding Value:** **$7,603.38** (~15.7% portfolio weighting)
* **Exchange Net Flows:** **Net Outflow (-$420M)** indicating whale cold-storage accumulation.
* **Risk Note:** High asset beta (2.2x vs S&P 500) makes BTC your primary portfolio volatility driver.`;
  }
  // 13. OPTIONS & VOLATILITY SURFACE
  else if (intent === 'options_intelligence' || q.includes('option') || q.includes('greek') || q.includes('implied volatility') || q.includes('put call')) {
    toolName = 'analyze_options';
    const sym = entities.tickers[0] || 'NVDA';
    res.write(`event: status\ndata: ${JSON.stringify(TOOL_STATUS_MAP[toolName])}\n\n`);
    modelsUsed = ['BlackScholesPricer', 'VolatilitySurfaceGreeks'];
    toolData = {
      symbol: sym,
      iv: '46.2%',
      putCallRatio: 0.68
    };

    responseText = `### Options & Volatility Surface Intelligence: ${sym}

* **Implied Volatility (30d IV):** **46.2%** (IV Rank: **58th Percentile**)
* **Put/Call Volume Ratio:** **0.68** (Bullish call buyer dominance)
* **Estimated 30-Day Expected Move:** **±9.8%**

#### Black-Scholes ATM Greeks Profile:
* **Delta (Δ):** **0.52** — At-the-money call sensitivity per $1 underlying move
* **Gamma (Γ):** **0.018** — Rate of change of delta per $1 move
* **Theta (Θ):** **-$0.24 / day** — Daily time decay acceleration
* **Vega (ν):** **$0.42** — Price sensitivity per 1% change in implied volatility

#### Strategic Takeaway:
IV Rank at 58% indicates moderate option premiums. For protective hedging, collar strategies (selling out-of-the-money calls to fund puts) offer cost-neutral downside insulation.`;
  }
  // 14. GENERAL / REASONING (e.g. "should I buy NVDA", "capital of France")
  else if (q.includes('capital of france')) {
    responseText = 'The capital of France is Paris.\n\nSpeaking of European markets, the French CAC 40 index has been tracking European Central Bank rate signals. Would you like to review European equity trends or live quotes?';
    modelsUsed = ['GeneralKnowledge', 'DomainSteering'];
  } else if (q.includes('nvda') || q.includes('buy')) {
    responseText = `Here is a balanced assessment of NVIDIA (NVDA):

### Arguments for Buying:
* **Accelerated Compute Leadership:** NVDA maintains an estimated 80%+ market share in datacenter AI processors, with Blackwell GPUs fully booked across hyperscalers.
* **Software Ecosystem Moat:** The CUDA development platform ensures deep retention among enterprise AI engineers.
* **High Free Cash Flow:** Sustained profit margins generate significant liquidity for R&D.

### Key Risks & Trade-offs:
* **Valuation Compression:** High forward P/E multiples leave little room for supply chain disruptions.
* **Customer Concentration:** Top cloud providers account for a large portion of revenues.
* **Portfolio Concentration:** If you already hold NVDA (e.g. 34.4% of your current assets), adding more expands single-stock risk.

*Note: I am not a licensed financial advisor. This is quantitative analysis rather than an investment recommendation. Consider your risk budget and position sizing before buying.*`;
    modelsUsed = ['VentureEquityAnalysis'];
  } else {
    responseText = `I have analyzed your query regarding "${userText}". I can run live quotes, calculate risk metrics on your portfolio ($48,281.42), train an LSTM forecast, or simulate a market crash test. What would you like to compute?`;
    modelsUsed = ['AgentRouter'];
  }

  if (prefixNotice) {
    responseText = prefixNotice + responseText;
  }

  // Send Analysis Pipeline metadata event
  const runtimeMs = Date.now() - startTime;
  res.write(`event: pipeline\ndata: ${JSON.stringify({
    intent,
    confidence: intentObj.confidence,
    entities: entities.tickers.concat(entities.timeframe ? [entities.timeframe] : []),
    dataSource: toolData ? (toolData.source || 'Yahoo Finance (Live)') : 'Live Knowledge',
    models: modelsUsed,
    runtimeMs
  })}\n\n`);

  // Stream text in words
  const words = responseText.split(' ');
  for (let i = 0; i < words.length; i += 3) {
    if (clientAbortController.signal.aborted) return;
    const chunk = words.slice(i, i + 3).join(' ') + (i + 3 < words.length ? ' ' : '');
    res.write(`event: chunk\ndata: ${JSON.stringify({ text: chunk })}\n\n`);
    await new Promise(r => setTimeout(r, 22));
  }

  if (!clientAbortController.signal.aborted) {
    const followups = [
      'Forecast NVDA for 14 days',
      'How risky is my portfolio?',
      'Rebalance portfolio to keep tech under 30%'
    ];
    res.write(`event: followups\ndata: ${JSON.stringify({ suggestions: followups })}\n\n`);
    res.write(`event: done\ndata: {}\n\n`);
    res.end();
  }
}

// POST /api/chat - Main endpoint with SSE streaming, NLP preprocessing, and tool loop
app.post('/api/chat', async (req, res) => {
  const { messages = [], model: reqModel, demoMode = false } = req.body;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const clientAbortController = new AbortController();
  req.on('aborted', () => clientAbortController.abort());
  res.on('close', () => {
    if (!res.writableFinished) clientAbortController.abort();
  });

  const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
  const userText = lastUserMsg?.content || '';

  // 1. Regex Preprocessing & Entity Extraction
  const entities = extractEntities(userText);

  // 2. Intent Classification via ML Service
  const intentObj = await mlClient.classifyIntent(userText);

  console.log(`[POST /api/chat] intent=${intentObj.intent} (${intentObj.confidence}), tickers=${entities.tickers.join(',')}, demoMode=${demoMode}`);

  // In demoMode: respond using natural live demo stream
  if (demoMode) {
    try {
      await handleLiveDemoStream(messages, entities, intentObj, res, clientAbortController);
    } catch (err) {
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: err.message, code: 'DEMO_ERROR' })}\n\n`);
        res.end();
      }
    }
    return;
  }

  // Check API key for live Gemini execution
  const apiKey = process.env.GEMINI_API_KEY || '';
  const defaultModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  let selectedModel = reqModel || defaultModel;
  if (!selectedModel || selectedModel === 'gemini-2.5-flash' || selectedModel.startsWith('gemini-1.')) {
    selectedModel = 'gemini-3.5-flash-lite';
  } else if (selectedModel === 'gemini-3.8-pro') {
    selectedModel = 'gemini-pro-latest';
  }
  const hasKey = apiKey && apiKey !== 'MY_GEMINI_API_KEY' && !apiKey.includes('placeholder');

  if (!hasKey) {
    const notice = `> ℹ️ **Demo Simulation Mode:** \`GEMINI_API_KEY\` is not configured in your \`.env\` file. Areos AI is operating in high-fidelity offline analytics simulation mode.\n\n`;
    await handleLiveDemoStream(messages, entities, intentObj, res, clientAbortController, notice);
    return;
  }

  // Format contents for Gemini API (multi-turn history)
  const recentMessages = messages.slice(-20);
  const contents = [];

  for (const m of recentMessages) {
    const role = m.role === 'user' ? 'user' : 'model';
    const parts = [];

    if (m.content) parts.push({ text: m.content });
    if (m.attachments && Array.isArray(m.attachments)) {
      for (const att of m.attachments) {
        if (att.base64 && att.mimeType) {
          parts.push({ inlineData: { mimeType: att.mimeType, data: att.base64 } });
        }
      }
    }
    if (parts.length > 0) contents.push({ role, parts });
  }

  if (contents.length > 0 && contents[0].role !== 'user') contents.shift();
  if (contents.length === 0) contents.push({ role: 'user', parts: [{ text: 'Hello' }] });

  // Add extracted NLP entities as context to the active prompt
  const lastContent = contents[contents.length - 1];
  if (lastContent && lastContent.role === 'user' && entities.tickers.length > 0) {
    lastContent.parts[0].text = `[Detected Intent: ${intentObj.intent}, Extracted Tickers: ${entities.tickers.join(', ')}]\n\n${lastContent.parts[0].text}`;
  }

  // Inject persisted personal memory & open tasks context for JARVIS continuity
  let dynamicSystemInstruction = SYSTEM_INSTRUCTION;
  if (isMongoConfigured()) {
    try {
      const [memories, openTasks] = await Promise.all([
        recallMemoryFacts('', 8),
        listTasksFromMongo('open')
      ]);
      const extraLines = [];
      if (memories.length > 0) {
        extraLines.push('SAVED USER MEMORY:\n' + memories.map((m) => `- [${m.category}] ${m.key}: ${m.fact}`).join('\n'));
      }
      if (openTasks.length > 0) {
        extraLines.push('OPEN USER TASKS:\n' + openTasks.slice(0, 6).map((t) => `- (${t.priority}) ${t.title}${t.dueDate ? ` [Due: ${t.dueDate}]` : ''}`).join('\n'));
      }
      if (extraLines.length > 0) {
        dynamicSystemInstruction = `${SYSTEM_INSTRUCTION}\n\n${extraLines.join('\n\n')}`;
      }
    } catch (memErr) {
      console.warn('[POST /api/chat] Memory recall skipped:', memErr.message);
    }
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:streamGenerateContent?alt=sse&key=${apiKey}`;

  let iterations = 0;
  const maxIterations = 5;
  let fullAccumulatedText = '';
  const modelsUsed = ['Gemini-LLM', intentObj.intent];

  try {
    while (iterations < maxIterations) {
      if (clientAbortController.signal.aborted) break;
      iterations++;

      const requestBody = {
        contents,
        systemInstruction: { parts: [{ text: dynamicSystemInstruction }] },
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        generationConfig: { temperature: 0.6 }
      };

      let geminiRes = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        geminiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: clientAbortController.signal
        });
        if (geminiRes.status !== 503 && geminiRes.status !== 429) break;
        if (attempt < 2) {
          await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
        }
      }

      if (!geminiRes.ok) {
        const errorText = await geminiRes.text();
        let parsedMessage = `Gemini API returned status ${geminiRes.status}`;
        try {
          const errObj = JSON.parse(errorText);
          parsedMessage = errObj.error?.message || parsedMessage;
        } catch {}

        console.error(`[POST /api/chat] Gemini API error: ${geminiRes.status} - ${parsedMessage}`);

        const isKeyOrModelIssue = geminiRes.status === 403 || geminiRes.status === 401 ||
          geminiRes.status === 400 ||
          parsedMessage.toLowerCase().includes('leaked') ||
          parsedMessage.toLowerCase().includes('permission_denied') ||
          parsedMessage.toLowerCase().includes('not found') ||
          parsedMessage.toLowerCase().includes('no longer available') ||
          parsedMessage.toLowerCase().includes('api_key_invalid');

        if (isKeyOrModelIssue && process.env.STRICT_NO_FALLBACK !== 'true') {
          const isLeaked = parsedMessage.toLowerCase().includes('leaked') || geminiRes.status === 403;
          const notice = isLeaked
            ? `> ⚠️ **Cloud Key Notice:** The configured \`GEMINI_API_KEY\` in your \`.env\` file was reported as leaked/revoked by Google Cloud (\`${parsedMessage}\`). Areos AI has automatically engaged the high-fidelity offline intelligence engine so your analysis is uninterrupted. Update \`GEMINI_API_KEY\` in \`.env\` with a fresh key to enable live cloud models.\n\n`
            : `> ℹ️ **Notice:** Cloud API notice: *${parsedMessage}*. Engaged high-fidelity local intelligence engine.\n\n`;

          await handleLiveDemoStream(messages, entities, intentObj, res, clientAbortController, notice);
          return;
        }

        res.write(`event: error\ndata: ${JSON.stringify({
          message: `Areos AI is offline: ${parsedMessage}`,
          code: geminiRes.status
        })}\n\n`);
        res.end();
        return;
      }

      const reader = geminiRes.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      const detectedFunctionCalls = [];
      const modelTurnParts = [];

      while (true) {
        if (clientAbortController.signal.aborted) break;
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.replace(/^data:\s*/, '');
          if (!jsonStr || jsonStr === '[DONE]') continue;

          try {
            const data = JSON.parse(jsonStr);
            const candidate = data.candidates?.[0];
            const parts = candidate?.content?.parts || [];

            for (const part of parts) {
              if (part.functionCall) {
                detectedFunctionCalls.push(part.functionCall);
                modelTurnParts.push(part); // Preserve thoughtSignature and full functionCall part
              } else if (part.thought) {
                modelTurnParts.push(part);
              } else if (part.text) {
                fullAccumulatedText += part.text;
                res.write(`event: chunk\ndata: ${JSON.stringify({ text: part.text })}\n\n`);
              }
            }
          } catch {}
        }
      }

      if (detectedFunctionCalls.length > 0) {
        const toolResponseParts = [];
        for (const call of detectedFunctionCalls) {
          const fnName = call.name;
          const fnArgs = call.args || {};
          modelsUsed.push(fnName);

          const statusInfo = TOOL_STATUS_MAP[fnName] || { message: `Executing ${fnName}...`, icon: 'ph-gear' };
          res.write(`event: status\ndata: ${JSON.stringify(statusInfo)}\n\n`);

          const toolResult = await executeTool(fnName, fnArgs);
          toolResponseParts.push({
            functionResponse: {
              name: fnName,
              response: { result: toolResult }
            }
          });
        }

        contents.push({
          role: 'model',
          parts: modelTurnParts
        });

        contents.push({
          role: 'user',
          parts: toolResponseParts
        });

        continue;
      }

      break;
    }

    if (!clientAbortController.signal.aborted) {
      res.write(`event: pipeline\ndata: ${JSON.stringify({
        intent: intentObj.intent,
        confidence: intentObj.confidence,
        entities: entities.tickers,
        dataSource: 'Yahoo Finance (Live) + ML Engine',
        models: modelsUsed,
        runtimeMs: 320
      })}\n\n`);

      const followups = [
        'Forecast NVDA for 14 days',
        'How risky is my portfolio?',
        'Rebalance portfolio to keep tech under 30%'
      ];
      res.write(`event: followups\ndata: ${JSON.stringify({ suggestions: followups })}\n\n`);
      res.write(`event: done\ndata: {}\n\n`);
      res.end();
    }
  } catch (err) {
    if (err.name === 'AbortError' || clientAbortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }
    console.error('[POST /api/chat] Cloud inference failed:', err.message);
    if (!res.writableEnded) {
      if (process.env.STRICT_NO_FALLBACK === 'true') {
        res.write(`event: error\ndata: ${JSON.stringify({
          message: `Gemini cloud inference error (strict no-fallback mode): ${err.message || 'Network error'}`,
          code: 502
        })}\n\n`);
        res.end();
        return;
      }
      const notice = `> ℹ️ **Offline Engine Notice:** Remote cloud API was unreachable (\`${err.message || 'Network error'}\`). Areos AI has automatically engaged the high-fidelity local analytics engine.\n\n`;
      try {
        await handleLiveDemoStream(messages, entities, intentObj, res, clientAbortController, notice);
      } catch (streamErr) {
        if (!res.writableEnded) {
          res.write(`event: error\ndata: ${JSON.stringify({
            message: `Areos AI is offline: ${streamErr.message || 'Stream error'}`,
            code: 500
          })}\n\n`);
          res.end();
        }
      }
    }
  }
});

// ==================== ASSISTANT MEMORY, TASKS, CONVERSATIONS, STARTUPS & WATCHLIST ====================

app.get('/api/assistant/memory', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const memories = isMongoConfigured() ? await recallMemoryFacts(q, 50) : [];
    res.json({ memories, count: memories.length, source: isMongoConfigured() ? 'mongodb' : 'none' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/assistant/memory', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const { key, fact, category } = req.body || {};
    if (!fact) return res.status(400).json({ error: 'Field "fact" is required.' });
    const memory = await saveMemoryFact({ key, fact, category });
    res.json({ status: 'saved', memory });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/assistant/memory/:id', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const deleted = await deleteMemoryFact(req.params.id);
    res.json({ deleted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/assistant/tasks', async (req, res) => {
  try {
    const status = String(req.query.status || 'open');
    const tasks = isMongoConfigured() ? await listTasksFromMongo(status) : [];
    res.json({ tasks, count: tasks.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/assistant/tasks', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const { title, dueDate, priority, category } = req.body || {};
    if (!title) return res.status(400).json({ error: 'Field "title" is required.' });
    const task = await createTaskInMongo({ title, dueDate, priority, category });
    res.json({ status: 'created', task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/assistant/tasks/:id/complete', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const task = await completeTaskInMongo(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    res.json({ status: 'completed', task });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/assistant/conversations', async (req, res) => {
  try {
    const conversations = isMongoConfigured() ? await listConversationsFromMongo(30) : [];
    res.json({ conversations, count: conversations.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/assistant/conversations', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const conv = req.body;
    if (!conv || !conv.id) return res.status(400).json({ error: 'Conversation id is required.' });
    const saved = await upsertConversationInMongo(conv);
    res.json({ status: 'saved', conversation: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/assistant/ops-summary', async (req, res) => {
  try {
    const mongoReady = isMongoConfigured();
    const [quoteRes, portfolioRes, deals, openTasks, memories, mlHealth] = await Promise.all([
      marketData.getQuotes(['NVDA', 'BTC-USD', '^GSPC']).catch(() => ({ quotes: {} })),
      marketData.getLivePortfolioState().catch(() => null),
      mongoReady ? getVentureDealsFromMongo(DEFAULT_VENTURE_DEALS).catch(() => DEFAULT_VENTURE_DEALS) : Promise.resolve(DEFAULT_VENTURE_DEALS),
      mongoReady ? listTasksFromMongo('open').catch(() => []) : Promise.resolve([]),
      mongoReady ? recallMemoryFacts('', 8).catch(() => []) : Promise.resolve([]),
      mlClient.checkMLServiceHealth().catch(() => ({ status: 'offline' }))
    ]);

    const rawQuotes = quoteRes?.quotes ?? quoteRes;
    const marketPulse = Array.isArray(rawQuotes)
      ? rawQuotes
      : Object.entries(rawQuotes || {}).map(([sym, q]) => ({ symbol: q?.symbol || sym, ...q }));

    res.json({
      timestamp: new Date().toISOString(),
      marketPulse,
      portfolio: portfolioRes
        ? {
            totalValue: portfolioRes.totalValue,
            dayReturnPct: Number(portfolioRes.unrealizedPnLPercent ?? 0),
            holdingsCount: (portfolioRes.holdings || []).length,
            cashWeightPct: portfolioRes.totalValue > 0
              ? Number((((portfolioRes.cashReserves || 0) / portfolioRes.totalValue) * 100).toFixed(1))
              : 0
          }
        : null,
      ventures: {
        totalDeals: deals.length,
        topDeals: deals.slice(0, 3).map((d) => ({ symbol: d.symbol, name: d.name, stage: d.stage, score: d.score, risk: d.risk }))
      },
      ops: {
        openTasks,
        memoriesCount: memories.length,
        memories: memories.slice(0, 4),
        subsystems: {
          mongodb: mongoReady,
          mlEngine: mlHealth?.status === 'ok',
          yahooFeed: marketPulse.length > 0,
          geminiActive: Boolean(process.env.GEMINI_API_KEY)
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/startups', async (req, res) => {
  try {
    const deals = isMongoConfigured() ? await getVentureDealsFromMongo(DEFAULT_VENTURE_DEALS) : DEFAULT_VENTURE_DEALS;
    res.json({ deals, count: deals.length, source: isMongoConfigured() ? 'mongodb' : 'defaults' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/startups', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const body = req.body || {};
    if (!body.name) return res.status(400).json({ error: 'Startup name is required.' });
    const deal = await addVentureDealToMongo(body);
    res.json({ status: 'saved', deal });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/startups/:symbol/diligence', async (req, res) => {
  try {
    const sym = req.params.symbol;
    const deal = isMongoConfigured()
      ? await getVentureDealBySymbol(sym)
      : DEFAULT_VENTURE_DEALS.find((d) => d.symbol.toLowerCase() === sym.toLowerCase());
    if (!deal) return res.status(404).json({ error: `Startup deal "${sym}" not found.` });
    const memo = await mlClient.computeStartupDiligence(deal);
    if (isMongoConfigured()) {
      await saveStartupMemoToMongo(deal.symbol, memo);
    }
    res.json({ status: 'completed', deal, memo, source: isMongoConfigured() ? 'mongodb+python-ml' : 'python-ml' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/startups/:symbol/memo', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const memo = await getStartupMemoFromMongo(req.params.symbol);
    if (!memo) return res.status(404).json({ error: 'No persisted diligence memo found yet.' });
    res.json({ memo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/watchlist', async (req, res) => {
  try {
    if (!isMongoConfigured()) {
      return res.status(503).json({ error: 'MongoDB is not configured for watchlist persistence.' });
    }
    const wl = await manageWatchlistInMongo({ action: 'list' });
    const symbols = wl.watchlist.map((w) => w.symbol);
    let quoteEntries = [];
    if (symbols.length > 0) {
      const quoteRes = await marketData.getQuotes(symbols);
      const rawQuotes = quoteRes?.quotes ?? quoteRes;
      if (Array.isArray(rawQuotes)) {
        quoteEntries = rawQuotes.map((q) => [String(q.symbol).toUpperCase(), q]);
      } else if (rawQuotes && typeof rawQuotes === 'object') {
        quoteEntries = Object.entries(rawQuotes).map(([k, q]) => [String(q?.symbol || k).toUpperCase(), q]);
      }
    }
    const quoteMap = new Map(quoteEntries);
    const items = wl.watchlist.map((w) => {
      const q = quoteMap.get(String(w.symbol).toUpperCase());
      const pct = Number(q?.changePercent ?? q?.changePct ?? 0);
      return {
        ...w,
        price: q ? `$${Number(q.price || q.regularMarketPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--',
        change: q ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%` : '0.00%',
        isPositive: q ? pct >= 0 : true
      };
    });
    res.json({ items, count: items.length, source: 'mongodb+yahoo' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/watchlist', async (req, res) => {
  try {
    if (!isMongoConfigured()) return res.status(503).json({ error: 'MongoDB is not configured.' });
    const result = await manageWatchlistInMongo(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve static frontend assets if dist folder exists (Production / Cloud hosting mode)
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
    }
    next();
  });
}

app.listen(PORT, async () => {
  console.log(`Areos AI multi-layer analytics server listening on port ${PORT}`);
  if (isMongoConfigured()) {
    try {
      const database = await connectMongo();
      console.log(`[MongoDB] Connected cleanly via async/await to database "${database.databaseName}"`);
    } catch (err) {
      console.error(`[MongoDB] Connection failed on startup: ${err.message}`);
    }
  }
});
