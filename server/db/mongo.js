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

export async function getVentureDealsFromMongo(seedDeals = []) {
  const database = await connectMongo();
  const col = database.collection('venture_deals');
  const count = await col.estimatedDocumentCount();
  if (count === 0 && Array.isArray(seedDeals) && seedDeals.length > 0) {
    const now = new Date();
    await col.insertMany(seedDeals.map((d) => ({ ...d, seededAt: now })));
  }
  return await col.find({}, { projection: { _id: 0 } }).toArray();
}
