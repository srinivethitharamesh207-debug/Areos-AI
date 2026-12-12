"""
scripts/ingest_kaggle.py
Ingests all 4 selected Kaggle datasets into MongoDB Atlas (areos_ai database),
creates indexes, seeds portfolio/venture collections, and logs audit metadata.
"""
import os
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any

import pandas as pd
from dotenv import load_dotenv
from kaggle.api.kaggle_api_extended import KaggleApi
from pymongo import MongoClient, ASCENDING, DESCENDING, UpdateOne

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data" / "kaggle"
load_dotenv(ROOT_DIR / ".env")

ACCOUNT_EMAIL = "srinivethitharamesh026@gmail.com"
BATCH_SIZE = 5000

JACKSONCROW_FILES = [
    "symbols_valid_meta.csv",
    "stocks/NVDA.csv",
    "stocks/AAPL.csv",
    "stocks/MSFT.csv",
    "stocks/TSLA.csv",
    "stocks/AMZN.csv",
    "stocks/GOOGL.csv",
    "etfs/VOO.csv",
    "etfs/SPY.csv",
    "etfs/QQQ.csv",
]

BORIS_FILES = [
    "Data/Stocks/nvda.us.txt",
    "Data/Stocks/aapl.us.txt",
    "Data/Stocks/msft.us.txt",
    "Data/Stocks/tsla.us.txt",
    "Data/Stocks/amzn.us.txt",
    "Data/Stocks/googl.us.txt",
    "Data/ETFs/voo.us.txt",
    "Data/ETFs/spy.us.txt",
    "Data/ETFs/qqq.us.txt",
]


def ensure_kaggle_downloads() -> None:
    """Download datasets from Kaggle if missing locally, and unzip compressed files."""
    api = KaggleApi()
    api.authenticate()

    yash_dir = DATA_DIR / "yash612"
    if not (yash_dir / "stock_data.csv").exists():
        yash_dir.mkdir(parents=True, exist_ok=True)
        api.dataset_download_files("yash612/stockmarket-sentiment-dataset", path=str(yash_dir), unzip=True)

    rohan_dir = DATA_DIR / "rohanrao"
    if not (rohan_dir / "NIFTY50_all.csv").exists():
        rohan_dir.mkdir(parents=True, exist_ok=True)
        api.dataset_download_files("rohanrao/nifty50-stock-market-data", path=str(rohan_dir), unzip=True)

    jack_dir = DATA_DIR / "jacksoncrow"
    jack_dir.mkdir(parents=True, exist_ok=True)
    for rel_path in JACKSONCROW_FILES:
        target_csv = jack_dir / rel_path
        target_flat = jack_dir / Path(rel_path).name
        if not target_csv.exists() and not target_flat.exists():
            api.dataset_download_file("jacksoncrow/stock-market-dataset", rel_path, path=str(target_csv.parent))
        # Unzip if Kaggle saved a .zip alongside
        zip_candidate = target_csv.parent / (Path(rel_path).name + ".zip")
        if zip_candidate.exists():
            with zipfile.ZipFile(zip_candidate, "r") as zf:
                zf.extractall(target_csv.parent)
            zip_candidate.unlink()

    boris_dir = DATA_DIR / "borismarjanovic"
    boris_dir.mkdir(parents=True, exist_ok=True)
    for rel_path in BORIS_FILES:
        target_txt = boris_dir / rel_path
        target_flat = boris_dir / Path(rel_path).name
        if not target_txt.exists() and not target_flat.exists():
            api.dataset_download_file(
                "borismarjanovic/price-volume-data-for-all-us-stocks-etfs",
                rel_path,
                path=str(target_txt.parent),
            )
        zip_candidate = target_txt.parent / (Path(rel_path).name + ".zip")
        if zip_candidate.exists():
            with zipfile.ZipFile(zip_candidate, "r") as zf:
                zf.extractall(target_txt.parent)
            zip_candidate.unlink()


def batched_insert(collection, docs: List[Dict[str, Any]]) -> int:
    if not docs:
        return 0
    total = 0
    for i in range(0, len(docs), BATCH_SIZE):
        batch = docs[i : i + BATCH_SIZE]
        res = collection.insert_many(batch, ordered=False)
        total += len(res.inserted_ids)
    return total


def safe_float(val, default=0.0) -> float:
    try:
        if pd.isna(val):
            return default
        return float(val)
    except Exception:
        return default


def safe_int(val, default=0) -> int:
    try:
        if pd.isna(val):
            return default
        return int(float(val))
    except Exception:
        return default


def ingest_yash612(db, now: datetime) -> Dict[str, Any]:
    slug = "yash612/stockmarket-sentiment-dataset"
    csv_path = DATA_DIR / "yash612" / "stock_data.csv"
    df = pd.read_csv(csv_path)
    docs = []
    for idx, row in df.iterrows():
        text = str(row.get("Text", "")).strip()
        if not text:
            continue
        raw_sent = safe_int(row.get("Sentiment", 0), 0)
        label = "Bullish" if raw_sent > 0 else ("Bearish" if raw_sent < 0 else "Neutral")
        docs.append({
            "rowId": int(idx),
            "text": text,
            "sentiment": raw_sent,
            "label": label,
            "dataset": slug,
            "ingestedAt": now,
        })

    col = db["market_sentiment"]
    col.delete_many({"dataset": slug})
    inserted = batched_insert(col, docs)
    return {
        "slug": slug,
        "title": "Stock-Market Sentiment Dataset",
        "collection": "market_sentiment",
        "filesIngested": ["stock_data.csv"],
        "recordsInserted": inserted,
        "symbols": [],
        "accountEmail": ACCOUNT_EMAIL,
        "status": "completed",
        "ingestedAt": now,
    }


def ingest_jacksoncrow(db, now: datetime) -> Dict[str, Any]:
    slug = "jacksoncrow/stock-market-dataset"
    base = DATA_DIR / "jacksoncrow"

    # Metadata
    meta_path = base / "symbols_valid_meta.csv"
    meta_count = 0
    if meta_path.exists():
        mdf = pd.read_csv(meta_path)
        meta_docs = []
        for _, r in mdf.iterrows():
            sym = str(r.get("Symbol", "")).strip().upper()
            if not sym:
                continue
            meta_docs.append({
                "symbol": sym,
                "name": str(r.get("Security Name", "")).strip(),
                "exchange": str(r.get("Listing Exchange", "")).strip(),
                "isEtf": str(r.get("ETF", "N")).strip().upper() == "Y",
                "market": "US",
                "dataset": slug,
                "ingestedAt": now,
            })
        mcol = db["symbols_metadata"]
        mcol.delete_many({"dataset": slug})
        meta_count = batched_insert(mcol, meta_docs)

    # Price series
    col = db["historical_prices"]
    col.delete_many({"dataset": slug})
    total_rows = 0
    symbols = []
    files_ingested = ["symbols_valid_meta.csv"]

    for rel in JACKSONCROW_FILES[1:]:
        p = base / rel
        if not p.exists():
            continue
        sym = p.stem.upper()
        asset_type = "ETF" if "etfs" in rel.lower() else "Equity"
        df = pd.read_csv(p)
        docs = []
        for _, r in df.iterrows():
            close = safe_float(r.get("Close"), -1.0)
            if close <= 0:
                continue
            docs.append({
                "symbol": sym,
                "market": "US",
                "assetType": asset_type,
                "date": str(r.get("Date", "")).strip()[:10],
                "open": round(safe_float(r.get("Open"), close), 4),
                "high": round(safe_float(r.get("High"), close), 4),
                "low": round(safe_float(r.get("Low"), close), 4),
                "close": round(close, 4),
                "adjClose": round(safe_float(r.get("Adj Close"), close), 4),
                "volume": safe_int(r.get("Volume"), 0),
                "dataset": slug,
                "source": "kaggle",
                "ingestedAt": now,
            })
        inserted = batched_insert(col, docs)
        total_rows += inserted
        symbols.append(sym)
        files_ingested.append(rel)

    return {
        "slug": slug,
        "title": "Stock Market Dataset (US Stocks & ETFs)",
        "collection": "historical_prices",
        "filesIngested": files_ingested,
        "recordsInserted": total_rows,
        "metadataRecordsInserted": meta_count,
        "symbols": sorted(symbols),
        "accountEmail": ACCOUNT_EMAIL,
        "status": "completed",
        "ingestedAt": now,
    }


def ingest_borismarjanovic(db, now: datetime) -> Dict[str, Any]:
    slug = "borismarjanovic/price-volume-data-for-all-us-stocks-etfs"
    base = DATA_DIR / "borismarjanovic"
    col = db["historical_prices"]
    col.delete_many({"dataset": slug})

    total_rows = 0
    symbols = []
    files_ingested = []

    for rel in BORIS_FILES:
        p = base / rel
        if not p.exists():
            continue
        sym = p.name.split(".")[0].upper()
        asset_type = "ETF" if "etfs" in rel.lower() else "Equity"
        df = pd.read_csv(p)
        docs = []
        for _, r in df.iterrows():
            close = safe_float(r.get("Close"), -1.0)
            if close <= 0:
                continue
            docs.append({
                "symbol": sym,
                "market": "US",
                "assetType": asset_type,
                "date": str(r.get("Date", "")).strip()[:10],
                "open": round(safe_float(r.get("Open"), close), 4),
                "high": round(safe_float(r.get("High"), close), 4),
                "low": round(safe_float(r.get("Low"), close), 4),
                "close": round(close, 4),
                "adjClose": round(close, 4),
                "volume": safe_int(r.get("Volume"), 0),
                "dataset": slug,
                "source": "kaggle",
                "ingestedAt": now,
            })
        inserted = batched_insert(col, docs)
        total_rows += inserted
        symbols.append(sym)
        files_ingested.append(rel)

    return {
        "slug": slug,
        "title": "Huge Stock Market Dataset (US Stocks & ETFs)",
        "collection": "historical_prices",
        "filesIngested": files_ingested,
        "recordsInserted": total_rows,
        "symbols": sorted(symbols),
        "accountEmail": ACCOUNT_EMAIL,
        "status": "completed",
        "ingestedAt": now,
    }


def ingest_rohanrao(db, now: datetime) -> Dict[str, Any]:
    slug = "rohanrao/nifty50-stock-market-data"
    base = DATA_DIR / "rohanrao"

    # Metadata
    meta_path = base / "stock_metadata.csv"
    meta_count = 0
    if meta_path.exists():
        mdf = pd.read_csv(meta_path)
        meta_docs = []
        for _, r in mdf.iterrows():
            sym = str(r.get("Symbol", "")).strip().upper()
            if not sym:
                continue
            meta_docs.append({
                "symbol": sym,
                "yahooSymbol": f"{sym}.NS",
                "name": str(r.get("Company Name", "")).strip(),
                "industry": str(r.get("Industry", "")).strip(),
                "isin": str(r.get("ISIN Code", "")).strip(),
                "exchange": "NSE",
                "market": "NSE",
                "dataset": slug,
                "ingestedAt": now,
            })
        mcol = db["symbols_metadata"]
        mcol.delete_many({"dataset": slug})
        meta_count = batched_insert(mcol, meta_docs)

    all_csv = base / "NIFTY50_all.csv"
    df = pd.read_csv(all_csv)
    docs = []
    symbols_set = set()
    for _, r in df.iterrows():
        sym = str(r.get("Symbol", "")).strip().upper()
        close = safe_float(r.get("Close"), -1.0)
        if not sym or close <= 0:
            continue
        symbols_set.add(sym)
        docs.append({
            "symbol": sym,
            "yahooSymbol": f"{sym}.NS",
            "market": "NSE",
            "assetType": "Equity",
            "date": str(r.get("Date", "")).strip()[:10],
            "open": round(safe_float(r.get("Open"), close), 4),
            "high": round(safe_float(r.get("High"), close), 4),
            "low": round(safe_float(r.get("Low"), close), 4),
            "close": round(close, 4),
            "vwap": round(safe_float(r.get("VWAP"), close), 4),
            "volume": safe_int(r.get("Volume"), 0),
            "dataset": slug,
            "source": "kaggle",
            "ingestedAt": now,
        })

    col = db["historical_prices"]
    col.delete_many({"dataset": slug})
    inserted = batched_insert(col, docs)

    return {
        "slug": slug,
        "title": "NIFTY-50 Stock Market Data (2000 - 2021)",
        "collection": "historical_prices",
        "filesIngested": ["NIFTY50_all.csv", "stock_metadata.csv"],
        "recordsInserted": inserted,
        "metadataRecordsInserted": meta_count,
        "symbols": sorted(symbols_set),
        "accountEmail": ACCOUNT_EMAIL,
        "status": "completed",
        "ingestedAt": now,
    }


def ensure_indexes_and_seed(db, now: datetime) -> None:
    db["historical_prices"].create_index([("symbol", ASCENDING), ("date", DESCENDING)])
    db["historical_prices"].create_index([("dataset", ASCENDING), ("symbol", ASCENDING)])
    db["historical_prices"].create_index([("market", ASCENDING), ("date", DESCENDING)])
    db["market_sentiment"].create_index([("dataset", ASCENDING), ("label", ASCENDING)])
    db["symbols_metadata"].create_index([("symbol", ASCENDING), ("dataset", ASCENDING)])
    db["live_quotes"].create_index([("symbol", ASCENDING)], unique=True)
    db["live_quote_snapshots"].create_index([("symbol", ASCENDING), ("asOf", DESCENDING)])
    db["kaggle_datasets"].create_index([("slug", ASCENDING)], unique=True)

    # Seed portfolio_holdings if empty
    pcol = db["portfolio_holdings"]
    if pcol.count_documents({}) == 0:
        pcol.insert_many([
            {"symbol": "NVDA", "name": "NVIDIA Corp", "shares": 120.0, "avgCost": 112.50, "sector": "Technology", "updatedAt": now},
            {"symbol": "AAPL", "name": "Apple Inc", "shares": 42.0, "avgCost": 210.00, "sector": "Technology", "updatedAt": now},
            {"symbol": "VOO", "name": "Vanguard S&P 500 ETF", "shares": 20.0, "avgCost": 490.20, "sector": "Broad Market ETF", "updatedAt": now},
            {"symbol": "BTC-USD", "name": "Bitcoin (Vault)", "shares": 0.084, "avgCost": 62400.00, "sector": "Digital Assets", "updatedAt": now},
        ])


def main() -> int:
    uri = os.getenv("MONGODB_URI", "").strip()
    db_name = os.getenv("MONGODB_DB_NAME", "areos_ai").strip() or "areos_ai"
    if not uri:
        print("ERROR: MONGODB_URI is not set in .env", file=sys.stderr)
        return 1

    print("[1/5] Verifying Kaggle downloads...")
    ensure_kaggle_downloads()

    print(f"[2/5] Connecting to MongoDB database '{db_name}'...")
    client = MongoClient(uri, serverSelectionTimeoutMS=15000)
    client.admin.command("ping")
    db = client[db_name]
    now = datetime.now(timezone.utc)

    print("[3/5] Ensuring indexes and portfolio seed...")
    ensure_indexes_and_seed(db, now)

    print("[4/5] Ingesting all 4 Kaggle datasets...")
    summaries = [
        ingest_yash612(db, now),
        ingest_jacksoncrow(db, now),
        ingest_borismarjanovic(db, now),
        ingest_rohanrao(db, now),
    ]

    ds_col = db["kaggle_datasets"]
    ops = [UpdateOne({"slug": s["slug"]}, {"$set": s}, upsert=True) for s in summaries]
    if ops:
        ds_col.bulk_write(ops)

    print("[5/5] Verification summary:")
    for s in summaries:
        print(f"  - {s['slug']}: {s['recordsInserted']} rows -> {s['collection']} (symbols: {len(s['symbols'])})")

    stats = db.command("dbStats")
    print(f"MongoDB dbStats: collections={stats.get('collections')}, objects={stats.get('objects')}, dataSizeMB={round(stats.get('dataSize', 0)/(1024*1024), 2)}, storageSizeMB={round(stats.get('storageSize', 0)/(1024*1024), 2)}")
    client.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
