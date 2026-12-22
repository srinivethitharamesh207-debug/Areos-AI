// server/db/mongo.js - Promise/async-await MongoDB Atlas Connector (No Callback APIs)
import { MongoClient } from 'mongodb';

let client = null;
let db = null;
let connectPromise = null;

/**
 * Connects to MongoDB using async/await Promises (strictly non-callback).
 */
export async function connectMongo() {
  if (db) return db;
  if (connectPromise) return connectPromise;

  const uri = (process.env.MONGODB_URI || '').trim();
  const dbName = (process.env.MONGODB_DB_NAME || 'areos_ai').trim() || 'areos_ai';

  if (!uri) {
    throw new Error('MONGODB_URI is not configured in .env; cannot connect to MongoDB.');
  }

  connectPromise = (async () => {
    const nextClient = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 20
    });
    await nextClient.connect();
    const nextDb = nextClient.db(dbName);
    await nextDb.command({ ping: 1 });
    client = nextClient;
    db = nextDb;
    return db;
  })();

  try {
    return await connectPromise;
  } catch (err) {
    connectPromise = null;
    throw err;
  }
}

export async function getDb() {
  return await connectMongo();
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
    db = null;
    connectPromise = null;
  }
}

export function isMongoConfigured() {
  return Boolean((process.env.MONGODB_URI || '').trim());
}

/**
 * Returns live MongoDB connection health, collections, and document counts.
 */
export async function getMongoHealth() {
  if (!isMongoConfigured()) {
    return { connected: false, configured: false, reason: 'MONGODB_URI not set' };
  }

  const database = await connectMongo();
  const [stats, colInfos] = await Promise.all([
    database.command({ dbStats: 1 }),
    database.listCollections().toArray()
  ]);

  const counts = {};
  await Promise.all(
    colInfos.map(async (c) => {
      counts[c.name] = await database.collection(c.name).estimatedDocumentCount();
    })
  );

  return {
    connected: true,
    configured: true,
    dbName: database.databaseName,
    collections: colInfos.map((c) => c.name).sort(),
    counts,
    dataSizeMB: Number(((stats.dataSize || 0) / (1024 * 1024)).toFixed(2)),
    storageSizeMB: Number(((stats.storageSize || 0) / (1024 * 1024)).toFixed(2))
  };
}

/**
 * Persists live quotes from YahooFinanceAdapter into `live_quotes` (upsert)
 * and appends timestamped history into `live_quote_snapshots`.
 */
export async function upsertLiveQuotes(quotesMap, source = 'yahoo-finance') {
  if (!quotesMap || typeof quotesMap !== 'object') return { upserted: 0, snapshots: 0 };
  const entries = Object.values(quotesMap).filter((q) => q && q.symbol && typeof q.price === 'number');
  if (entries.length === 0) return { upserted: 0, snapshots: 0 };

  const database = await connectMongo();
  const now = new Date();

  const liveOps = entries.map((q) => ({
    updateOne: {
      filter: { symbol: q.symbol },
      update: {
        $set: {
          ...q,
          persistedSource: source,
          updatedAt: now
        }
      },
      upsert: true
    }
  }));

  const snapshotDocs = entries.map((q) => ({
    symbol: q.symbol,
    name: q.name,
    price: q.price,
    change: q.change,
    changePercent: q.changePercent,
    dayHigh: q.dayHigh,
    dayLow: q.dayLow,
    volume: q.volume,
    currency: q.currency,
    asOf: q.asOf || now.toISOString(),
    source,
    recordedAt: now
  }));

  const [bulkRes, snapRes] = await Promise.all([
    database.collection('live_quotes').bulkWrite(liveOps, { ordered: false }),
    database.collection('live_quote_snapshots').insertMany(snapshotDocs, { ordered: false })
  ]);

  return {
    upserted: (bulkRes.upsertedCount || 0) + (bulkRes.modifiedCount || 0),
    snapshots: snapRes.insertedCount || snapshotDocs.length
  };
}

/**
 * Reads persisted live quotes from MongoDB `live_quotes`.
 */
export async function getPersistedQuotes(symbols = []) {
  const database = await connectMongo();
  const filter = symbols.length > 0 ? { symbol: { $in: symbols } } : {};
  const docs = await database.collection('live_quotes').find(filter, { projection: { _id: 0 } }).toArray();
  const quotes = {};
  for (const doc of docs) {
    quotes[doc.symbol] = doc;
  }
  return quotes;
}

/**
 * Persists live/recent historical candles from YahooFinanceAdapter into `historical_prices`.
 */
export async function upsertHistoricalCandles(symbol, candles = [], dataset = 'yahoo-finance-live', market = 'US') {
  if (!symbol || !Array.isArray(candles) || candles.length === 0) return 0;
  const database = await connectMongo();
  const now = new Date();

  const ops = candles.map((c) => ({
    updateOne: {
      filter: { symbol, date: c.date, dataset },
      update: {
        $set: {
          symbol,
          market,
          date: c.date,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume || 0,
          dataset,
          source: 'yahoo-finance',
          ingestedAt: now
        }
      },
      upsert: true
    }
  }));

  const res = await database.collection('historical_prices').bulkWrite(ops, { ordered: false });
  return (res.upsertedCount || 0) + (res.modifiedCount || 0);
}

/**
 * Retrieves historical OHLCV candles from MongoDB `historical_prices`.
 * Supports Kaggle US/NSE datasets and Yahoo Finance live series.
 */
export async function getHistoricalCandlesFromMongo(symbol, days = 120, dataset = null) {
  const database = await connectMongo();
  const cleanSym = symbol.replace(/\.NS$/i, '').toUpperCase();
  const query = { symbol: cleanSym };
  if (dataset) {
    query.dataset = dataset;
  }

  // Fetch recent records sorted descending, then deduplicate by date and sort ascending
  const docs = await database
    .collection('historical_prices')
    .find(query, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .limit(Math.max(days * 3, 200))
    .toArray();

  const byDate = new Map();
  for (const d of docs) {
    if (!d.date || typeof d.close !== 'number' || d.close <= 0) continue;
    // Prefer yahoo-finance-live or jacksoncrow if multiple datasets share the same date
    if (!byDate.has(d.date) || d.source === 'yahoo-finance') {
      byDate.set(d.date, {
        date: d.date,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
        volume: d.volume || 0,
        dataset: d.dataset,
        source: d.source
      });
    }
  }

  const candles = Array.from(byDate.values())
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(-days);

  return candles;
}

export async function getKaggleDatasetsSummary() {
  const database = await connectMongo();
  return await database
    .collection('kaggle_datasets')
    .find({}, { projection: { _id: 0 } })
    .sort({ slug: 1 })
    .toArray();
}

export async function getKaggleSentimentSummary(limit = 15) {
  const database = await connectMongo();
  const col = database.collection('market_sentiment');
  const [agg, samples] = await Promise.all([
    col.aggregate([
      { $group: { _id: '$label', count: { $sum: 1 } } }
    ]).toArray(),
    col.find({}, { projection: { _id: 0, text: 1, label: 1, sentiment: 1, dataset: 1 } })
      .sort({ rowId: 1 })
      .limit(limit)
      .toArray()
  ]);

  const breakdown = { Bullish: 0, Bearish: 0, Neutral: 0 };
  let total = 0;
  for (const g of agg) {
    breakdown[g._id] = g.count;
    total += g.count;
  }

  return { total, breakdown, samples };
}

export async function getPortfolioHoldingsFromMongo() {
  const database = await connectMongo();
  return await database
    .collection('portfolio_holdings')
    .find({}, { projection: { _id: 0 } })
    .toArray();
}

export async function searchSymbolsMetadata(queryText = '', limit = 25) {
  const database = await connectMongo();
  const filter = queryText
    ? {
        $or: [
          { symbol: { $regex: queryText, $options: 'i' } },
          { name: { $regex: queryText, $options: 'i' } }
        ]
      }
    : {};
  return await database
    .collection('symbols_metadata')
    .find(filter, { projection: { _id: 0 } })
    .limit(limit)
    .toArray();
}

export const DEFAULT_VENTURE_DEALS = [
  { symbol: 'NQ', name: 'NeuroQubits', stage: 'Series A', sector: 'Quantum AI Hardware', tam: '$14.2B', score: 94, risk: 'Moderate', arr: 3200000, arrGrowthPct: 165, burnMonthly: 210000, cashOnHand: 4200000, ltvCac: 4.6, grossMarginPct: 78, moat: 'Cryogenic topological qubit error suppression' },
  { symbol: 'QF', name: 'QuantumFlux', stage: 'Series B', sector: 'Superconducting Computing', tam: '$22.0B', score: 96, risk: 'Low', arr: 11500000, arrGrowthPct: 132, burnMonthly: 480000, cashOnHand: 11500000, ltvCac: 5.4, grossMarginPct: 81, moat: 'Multi-node cryogenic microwave fabric patents' },
  { symbol: 'SB', name: 'Solenis Bio', stage: 'Seed', sector: 'Synthetic Biology', tam: '$4.8B', score: 89, risk: 'High', arr: 620000, arrGrowthPct: 210, burnMonthly: 95000, cashOnHand: 1520000, ltvCac: 3.4, grossMarginPct: 68, moat: 'Proprietary enzyme folding foundation model' },
  { symbol: 'AP', name: 'Aether Photonics', stage: 'Seed', sector: 'Optical AI Interconnects', tam: '$9.5B', score: 91, risk: 'Moderate', arr: 1100000, arrGrowthPct: 185, burnMonthly: 120000, cashOnHand: 2160000, ltvCac: 4.3, grossMarginPct: 74, moat: 'Co-packaged silicon photonics low-wattage laser array' },
  { symbol: 'CD', name: 'Cognitive Dynamics', stage: 'Series A', sector: 'Autonomous Robotics', tam: '$18.4B', score: 88, risk: 'Moderate', arr: 2900000, arrGrowthPct: 140, burnMonthly: 240000, cashOnHand: 3900000, ltvCac: 3.9, grossMarginPct: 65, moat: 'Sim-to-real tactile manipulation transformer' },
  { symbol: 'HL', name: 'HyperLattice', stage: 'Pre-Seed', sector: 'Crystalline Energy', tam: '$6.2B', score: 85, risk: 'High', arr: 180000, arrGrowthPct: 240, burnMonthly: 55000, cashOnHand: 780000, ltvCac: 3.1, grossMarginPct: 62, moat: 'Solid-state lattice thermal storage composite' },
  { symbol: 'SC', name: 'Synapse Cyber', stage: 'Series A', sector: 'Post-Quantum Crypto', tam: '$12.0B', score: 93, risk: 'Low', arr: 4800000, arrGrowthPct: 155, burnMonthly: 165000, cashOnHand: 4100000, ltvCac: 5.8, grossMarginPct: 86, moat: 'NIST-compliant hardware-accelerated PQ KMS' },
  { symbol: 'OF', name: 'Orbital Fusion', stage: 'Series B', sector: 'Clean Plasma Energy', tam: '$35.0B', score: 97, risk: 'High', arr: 6400000, arrGrowthPct: 148, burnMonthly: 720000, cashOnHand: 13500000, ltvCac: 4.9, grossMarginPct: 71, moat: 'High-field HTS compact stellarator coil geometry' },
  { symbol: 'HG', name: 'Helix Genomics', stage: 'Seed', sector: 'AI Gene Editing', tam: '$8.1B', score: 90, risk: 'Moderate', arr: 850000, arrGrowthPct: 175, burnMonthly: 110000, cashOnHand: 1980000, ltvCac: 4.1, grossMarginPct: 77, moat: 'Zero-shot off-target CRISPR scoring dataset' },
  { symbol: 'NC', name: 'NeuraLink Compute', stage: 'Series A', sector: 'BCI Data Engine', tam: '$11.4B', score: 92, risk: 'Moderate', arr: 3600000, arrGrowthPct: 160, burnMonthly: 195000, cashOnHand: 3900000, ltvCac: 4.7, grossMarginPct: 82, moat: 'Ultra-low-latency neural spike compression SDK' },
  { symbol: 'VE', name: 'Vortex Engines', stage: 'Pre-Seed', sector: 'Hypersonic Propulsion', tam: '$15.0B', score: 86, risk: 'High', arr: 240000, arrGrowthPct: 190, burnMonthly: 78000, cashOnHand: 950000, ltvCac: 3.3, grossMarginPct: 60, moat: 'Rotating detonation turbine combustor' },
  { symbol: 'DL', name: 'DeepLogic AI', stage: 'Series C', sector: 'Large Reasoning Models', tam: '$45.0B', score: 98, risk: 'Low', arr: 28500000, arrGrowthPct: 142, burnMonthly: 890000, cashOnHand: 28000000, ltvCac: 6.4, grossMarginPct: 84, moat: 'Verified symbolic-neural reasoning compiler' }
];

export const DEFAULT_WATCHLIST_ITEMS = [
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semiconductors', target: '$155.00' },
  { symbol: 'ETH-USD', name: 'Ethereum / USD', sector: 'Layer 1 Crypto', target: '$3,400.00' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Enterprise AI', target: '$40.00' },
  { symbol: 'AMZN', name: 'Amazon.com Inc', sector: 'Cloud & Consumer', target: '$180.00' },
  { symbol: 'ARM', name: 'Arm Holdings PLC', sector: 'Chip Architecture', target: '$140.00' }
];

export async function getVentureDealsFromMongo(seedDeals = DEFAULT_VENTURE_DEALS) {
  const database = await connectMongo();
  const col = database.collection('venture_deals');
  const effectiveSeed = (Array.isArray(seedDeals) && seedDeals.length > 0) ? seedDeals : DEFAULT_VENTURE_DEALS;
  const count = await col.estimatedDocumentCount();
  if (count < effectiveSeed.length) {
    const now = new Date();
    const ops = effectiveSeed.map((d) => ({
      updateOne: {
        filter: { symbol: d.symbol },
        update: { $setOnInsert: { ...d, seededAt: now } },
        upsert: true
      }
    }));
    await col.bulkWrite(ops, { ordered: false });
  }
  return await col.find({}, { projection: { _id: 0 } }).sort({ score: -1 }).toArray();
}

export async function getVentureDealBySymbol(symbolOrName) {
  const database = await connectMongo();
  const col = database.collection('venture_deals');
  await getVentureDealsFromMongo(DEFAULT_VENTURE_DEALS);
  const query = String(symbolOrName || '').trim();
  if (!query) return null;
  return await col.findOne(
    {
      $or: [
        { symbol: { $regex: `^${query}$`, $options: 'i' } },
        { name: { $regex: query, $options: 'i' } }
      ]
    },
    { projection: { _id: 0 } }
  );
}

export async function addVentureDealToMongo(deal) {
  const database = await connectMongo();
  const col = database.collection('venture_deals');
  const cleanSymbol = String(deal.symbol || '').trim().toUpperCase().slice(0, 8) || 'NEW';
  const doc = {
    symbol: cleanSymbol,
    name: String(deal.name || cleanSymbol).trim(),
    stage: String(deal.stage || 'Seed').trim(),
    sector: String(deal.sector || 'AI Infrastructure').trim(),
    tam: String(deal.tam || '$10.0B').trim(),
    score: Number(deal.score) || 88,
    risk: String(deal.risk || 'Moderate').trim(),
    arr: Number(deal.arr) || 750000,
    arrGrowthPct: Number(deal.arrGrowthPct) || 150,
    burnMonthly: Number(deal.burnMonthly) || 85000,
    cashOnHand: Number(deal.cashOnHand) || 1530000,
    ltvCac: Number(deal.ltvCac) || 4.0,
    grossMarginPct: Number(deal.grossMarginPct) || 75,
    moat: String(deal.moat || 'Proprietary platform IP').trim(),
    isCustom: true,
    updatedAt: new Date()
  };
  await col.updateOne(
    { symbol: cleanSymbol },
    { $set: doc, $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  return doc;
}

export async function saveStartupMemoToMongo(symbol, memoDoc) {
  const database = await connectMongo();
  const col = database.collection('startup_memos');
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  const record = {
    ...memoDoc,
    symbol: cleanSymbol,
    updatedAt: new Date()
  };
  await col.updateOne(
    { symbol: cleanSymbol },
    { $set: record, $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  return record;
}

export async function getStartupMemoFromMongo(symbol) {
  const database = await connectMongo();
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  return await database
    .collection('startup_memos')
    .findOne({ symbol: cleanSymbol }, { projection: { _id: 0 } });
}

export async function saveMemoryFact({ key, fact, category = 'preference' }) {
  const database = await connectMongo();
  const col = database.collection('assistant_memory');
  const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanKey = String(key || id).trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  const doc = {
    id,
    key: cleanKey,
    fact: String(fact || '').trim(),
    category: String(category || 'preference').trim(),
    updatedAt: new Date()
  };
  await col.updateOne(
    { key: cleanKey },
    { $set: doc, $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  return doc;
}

export async function recallMemoryFacts(queryText = '', limit = 15) {
  const database = await connectMongo();
  const col = database.collection('assistant_memory');
  const q = String(queryText || '').trim();
  const filter = q
    ? {
        $or: [
          { fact: { $regex: q, $options: 'i' } },
          { key: { $regex: q, $options: 'i' } },
          { category: { $regex: q, $options: 'i' } }
        ]
      }
    : {};
  return await col
    .find(filter, { projection: { _id: 0 } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();
}

export async function deleteMemoryFact(idOrKey) {
  const database = await connectMongo();
  const val = String(idOrKey || '').trim();
  const res = await database.collection('assistant_memory').deleteOne({
    $or: [{ id: val }, { key: val }]
  });
  return res.deletedCount > 0;
}

export async function createTaskInMongo({ title, dueDate = '', priority = 'normal', category = 'general' }) {
  const database = await connectMongo();
  const col = database.collection('assistant_tasks');
  const doc = {
    id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: String(title || '').trim(),
    dueDate: String(dueDate || '').trim(),
    priority: String(priority || 'normal').trim(),
    category: String(category || 'general').trim(),
    status: 'open',
    createdAt: new Date(),
    updatedAt: new Date()
  };
  await col.insertOne({ ...doc });
  return doc;
}

export async function listTasksFromMongo(status = 'open') {
  const database = await connectMongo();
  const filter = status && status !== 'all' ? { status } : {};
  return await database
    .collection('assistant_tasks')
    .find(filter, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
}

export async function completeTaskInMongo(identifier) {
  const database = await connectMongo();
  const col = database.collection('assistant_tasks');
  const q = String(identifier || '').trim();
  const filter = q
    ? {
        status: 'open',
        $or: [{ id: q }, { title: { $regex: q, $options: 'i' } }]
      }
    : { status: 'open' };
  const result = await col.findOneAndUpdate(
    filter,
    { $set: { status: 'completed', completedAt: new Date(), updatedAt: new Date() } },
    { returnDocument: 'after', projection: { _id: 0 } }
  );
  return result || null;
}

export async function upsertConversationInMongo(conv) {
  const database = await connectMongo();
  const col = database.collection('chat_conversations');
  const doc = {
    id: String(conv.id),
    title: String(conv.title || 'New Conversation'),
    createdAt: conv.createdAt || Date.now(),
    updatedAt: conv.updatedAt || Date.now(),
    messages: Array.isArray(conv.messages) ? conv.messages.slice(-50) : []
  };
  await col.updateOne(
    { id: doc.id },
    { $set: doc },
    { upsert: true }
  );
  return doc;
}

export async function listConversationsFromMongo(limit = 30) {
  const database = await connectMongo();
  return await database
    .collection('chat_conversations')
    .find({}, { projection: { _id: 0 } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();
}

export async function getWatchlistFromMongo(seedItems = DEFAULT_WATCHLIST_ITEMS) {
  const database = await connectMongo();
  const col = database.collection('watchlist_items');
  const count = await col.estimatedDocumentCount();
  if (count === 0 && Array.isArray(seedItems) && seedItems.length > 0) {
    const now = new Date();
    await col.insertMany(seedItems.map((item) => ({ ...item, seededAt: now })));
  }
  return await col.find({}, { projection: { _id: 0 } }).toArray();
}

export async function manageWatchlistInMongo({ action = 'list', symbol, name, sector, target }) {
  const database = await connectMongo();
  const col = database.collection('watchlist_items');
  await getWatchlistFromMongo(DEFAULT_WATCHLIST_ITEMS);
  const cleanSym = String(symbol || '').trim().toUpperCase();
  if (action === 'add' && cleanSym) {
    const doc = {
      symbol: cleanSym,
      name: String(name || cleanSym).trim(),
      sector: String(sector || 'Equities').trim(),
      target: String(target || 'Watch').trim(),
      updatedAt: new Date()
    };
    await col.updateOne({ symbol: cleanSym }, { $set: doc, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    return { action: 'added', item: doc, watchlist: await getWatchlistFromMongo(DEFAULT_WATCHLIST_ITEMS) };
  }
  if (action === 'remove' && cleanSym) {
    const res = await col.deleteOne({ symbol: cleanSym });
    return { action: 'removed', symbol: cleanSym, deleted: res.deletedCount > 0, watchlist: await getWatchlistFromMongo(DEFAULT_WATCHLIST_ITEMS) };
  }
  return { action: 'list', watchlist: await getWatchlistFromMongo(DEFAULT_WATCHLIST_ITEMS) };
}

export async function upsertPortfolioHoldingInMongo({ symbol, name, shares, avgCost, sector }) {
  const database = await connectMongo();
  const col = database.collection('portfolio_holdings');
  const cleanSym = String(symbol || '').trim().toUpperCase();
  if (!cleanSym) throw new Error('Symbol is required to update portfolio holding.');
  const doc = {
    symbol: cleanSym,
    name: String(name || cleanSym).trim(),
    shares: Number(shares) || 0,
    avgCost: Number(avgCost) || 0,
    sector: String(sector || 'Equities').trim(),
    updatedAt: new Date()
  };
  await col.updateOne({ symbol: cleanSym }, { $set: doc }, { upsert: true });
  return await getPortfolioHoldingsFromMongo();
}
