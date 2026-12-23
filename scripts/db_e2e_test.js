// scripts/db_e2e_test.js - End-to-End Verification Against MongoDB Atlas, Kaggle Data, Yahoo Live Quotes, Express API & Python ML Service
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import {
  connectMongo,
  closeMongo,
  getMongoHealth,
  getKaggleDatasetsSummary,
  getKaggleSentimentSummary,
  getPersistedQuotes
} from '../server/db/mongo.js';

dotenv.config();

const BASE_API = process.env.TEST_API_URL || 'http://127.0.0.1:3001';
const BASE_ML = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
const BASE_CLIENT = process.env.TEST_CLIENT_URL || 'http://localhost:5173';

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Expected JSON from ${url} (status ${res.status}), got: ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function main() {
  console.log('=== 1. Direct MongoDB Atlas Verification (async/await) ===');
  const db = await connectMongo();
  const health = await getMongoHealth();
  assert.equal(health.connected, true, 'MongoDB must be connected');
  assert.equal(health.dbName, 'areos_ai');
  console.log('MongoDB counts:', health.counts, 'sizeMB:', health.dataSizeMB);

  const datasets = await getKaggleDatasetsSummary();
  const expectedSlugs = [
    'borismarjanovic/price-volume-data-for-all-us-stocks-etfs',
    'jacksoncrow/stock-market-dataset',
    'rohanrao/nifty50-stock-market-data',
    'yash612/stockmarket-sentiment-dataset'
  ];
  for (const slug of expectedSlugs) {
    assert.ok(datasets.some((d) => d.slug === slug && d.recordsInserted > 0), `Missing Kaggle dataset ${slug}`);
  }
  console.log('All 4 Kaggle datasets verified in MongoDB.');

  const sentSummary = await getKaggleSentimentSummary(5);
  assert.ok(sentSummary.total > 5000, `Expected >5000 sentiment docs, got ${sentSummary.total}`);
  console.log('Kaggle sentiment breakdown:', sentSummary.breakdown);

  console.log('\n=== 2. Express Backend API + Live Yahoo -> MongoDB Persistence ===');
  const apiHealth = await fetchJson(`${BASE_API}/api/health`);
  assert.equal(apiHealth.status, 'ok');
  assert.equal(apiHealth.mlService, 'ok', 'Python ML service must be online');
  assert.equal(apiHealth.mongodb?.connected, true, 'Express /api/health must report MongoDB connected');

  const syncRes = await fetchJson(`${BASE_API}/api/market/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbols: ['NVDA', 'AAPL', 'VOO', 'BTC-USD', '^GSPC', '^NSEI', '^IXIC', 'MSFT', 'TSLA'] })
  });
  assert.ok(syncRes.syncedCount >= 5, `Expected >=5 synced quotes, got ${syncRes.syncedCount}`);
  assert.ok(syncRes.persistedCount >= 5, `Expected >=5 persisted quotes in MongoDB, got ${syncRes.persistedCount}`);
  assert.ok(syncRes.source.includes('mongodb'), `Expected mongodb source, got ${syncRes.source}`);

  const persistedInDb = await getPersistedQuotes(['NVDA', 'AAPL', 'VOO', 'BTC-USD']);
  assert.ok(persistedInDb.NVDA && persistedInDb.NVDA.price > 0, 'NVDA live quote must be persisted in MongoDB');
  console.log('Persisted live quotes verified in MongoDB live_quotes:', Object.keys(persistedInDb));

  const dbKaggle = await fetchJson(`${BASE_API}/api/db/kaggle?q=NVDA&limit=10`);
  assert.equal(dbKaggle.datasets.length, 4);
  assert.ok(dbKaggle.symbols.some((s) => s.symbol === 'NVDA'), 'Symbol metadata search must return NVDA');

  const nvdaKaggleHist = await fetchJson(`${BASE_API}/api/market/history?symbol=NVDA&days=180&source=kaggle`);
  assert.equal(nvdaKaggleHist.source, 'mongodb-kaggle');
  assert.ok(nvdaKaggleHist.candles.length >= 100);

  const niftyKaggleHist = await fetchJson(`${BASE_API}/api/market/history?symbol=RELIANCE&days=180&source=kaggle`);
  assert.equal(niftyKaggleHist.source, 'mongodb-kaggle');
  assert.ok(niftyKaggleHist.candles.length >= 100);
  console.log('Kaggle historical queries verified for US (NVDA) and NSE (RELIANCE).');

  const portfolio = await fetchJson(`${BASE_API}/api/portfolio/live`);
  assert.ok(portfolio.totalValue > 0 && portfolio.holdings.length >= 4);
  assert.ok(portfolio.source.includes('mongodb'), `Portfolio source should include mongodb, got ${portfolio.source}`);

  const risk = await fetchJson(`${BASE_API}/api/analytics/portfolio-risk`);
  assert.equal(risk.status, 'computed');
  assert.equal(risk.provenance, 'python-ml-service');

  const insights = await fetchJson(`${BASE_API}/api/analytics/insights`);
  assert.ok(insights.portfolio && insights.regime && insights.sentiment && insights.kaggleSentiment);

  const optimize = await fetchJson(`${BASE_API}/api/portfolio/optimize?maxTechWeight=0.40&maxSingleWeight=0.45&minCashBuffer=0.05`);
  assert.ok(optimize.solverStatus && optimize.targetWeights && optimize.allocationComparison, 'Optimizer must return solverStatus, targetWeights, and allocationComparison');

  console.log('\n=== 2b. JARVIS Memory, Tasks, Startup Diligence & Watchlist MongoDB CRUD ===');
  const memPost = await fetch(`${BASE_API}/api/assistant/memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'e2e_test_rule', fact: 'Keep cash reserve above 10%', category: 'test' })
  });
  assert.equal(memPost.status, 200);
  const memGet = await fetchJson(`${BASE_API}/api/assistant/memory?q=e2e_test_rule`);
  assert.ok(memGet.memories.some((m) => m.key === 'e2e_test_rule'));
  await fetch(`${BASE_API}/api/assistant/memory/e2e_test_rule`, { method: 'DELETE' });

  const startupsRes = await fetchJson(`${BASE_API}/api/startups`);
  assert.ok(startupsRes.deals.length >= 12, 'Expected at least 12 seeded venture deals');
  const diligencePost = await fetch(`${BASE_API}/api/startups/NQ/diligence`, { method: 'POST' });
  const diligenceJson = await diligencePost.json();
  assert.equal(diligencePost.status, 200);
  assert.ok(diligenceJson.memo?.runwayMonths > 0);

  const wlRes = await fetchJson(`${BASE_API}/api/watchlist`);
  assert.ok(wlRes.items.length >= 5, 'Expected persisted watchlist items');
  const opsRes = await fetchJson(`${BASE_API}/api/assistant/ops-summary`);
  assert.ok(opsRes.marketPulse.length >= 1 && opsRes.ventures?.totalDeals >= 12 && opsRes.ops?.subsystems?.mongodb === true);
  console.log('JARVIS Memory, Startups Diligence, Watchlist & HUD Ops Summary verified.');

  console.log('\n=== 3. Python ML Service Direct MongoDB Kaggle Analytics ===');
  const mlHealth = await fetchJson(`${BASE_ML}/health`);
  assert.equal(mlHealth.status, 'ok');
  assert.equal(mlHealth.mongodb?.connected, true);

  const mlKaggleNvda = await fetchJson(`${BASE_ML}/ml/kaggle-analyze?symbol=NVDA&days=180`);
  assert.equal(mlKaggleNvda.symbol, 'NVDA');
  assert.ok(mlKaggleNvda.observations >= 100);
  assert.ok(mlKaggleNvda.forecast && mlKaggleNvda.risk && mlKaggleNvda.regime);

  const mlKaggleReliance = await fetchJson(`${BASE_ML}/ml/kaggle-analyze?symbol=RELIANCE&days=180`);
  assert.equal(mlKaggleReliance.symbol, 'RELIANCE');
  assert.ok(mlKaggleReliance.observations >= 100);

  console.log('\n=== 4. Frontend Vite & Proxy Verification ===');
  const htmlRes = await fetch(BASE_CLIENT);
  assert.equal(htmlRes.status, 200, 'Vite frontend must return HTTP 200');
  const html = await htmlRes.text();
  assert.ok(html.includes('Areos AI') || html.includes('src/main.js'), 'Frontend HTML must serve Areos AI entry');

  const proxiedDb = await fetchJson(`${BASE_CLIENT}/api/db/status`);
  assert.equal(proxiedDb.mongodb.connected, true, 'Vite /api proxy must reach Express + MongoDB');

  const settingsPageRes = await fetch(`${BASE_CLIENT}/src/pages/SettingsPage.js`);
  assert.equal(settingsPageRes.status, 200);
  const settingsJs = await settingsPageRes.text();
  assert.ok(settingsJs.includes('/api/db/status'), 'Updated SettingsPage.js must query /api/db/status');

  console.log('\nALL E2E CHECKS PASSED CLEANLY!');
  await closeMongo();
}

main().catch(async (err) => {
  console.error('\nE2E TEST FAILED:', err);
  await closeMongo().catch(() => {});
  process.exit(1);
});
