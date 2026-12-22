# ml-service/main.py - FastAPI Application for Machine Learning & Predictive Analytics
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv
from pymongo import MongoClient, DESCENDING

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from nlp import intent_classifier, analyze_sentiment_batch
from ml_analytics import (
    compute_risk_metrics,
    compute_multi_asset_portfolio_risk,
    detect_market_regime,
    detect_anomalies,
    predict_short_term_trend
)
from prediction import generate_forecast, run_monte_carlo
from optimizer import optimize_portfolio, run_stress_test_simulation, rank_startups, compute_startup_diligence

app = FastAPI(
    title="Areos AI ML Service",
    description="Quantitative Analytics, NLP Intent Classification, LSTM Forecasting, and Portfolio Optimization Engine",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Request Models
class ClassifyRequest(BaseModel):
    text: str

class SentimentRequest(BaseModel):
    headlines: List[str]
    symbol: Optional[str] = "Market"

class RiskMetricsRequest(BaseModel):
    portfolioPrices: List[float]
    benchmarkPrices: Optional[List[float]] = None
    riskFreeRate: Optional[float] = 0.045

class AssetHoldingInput(BaseModel):
    symbol: str
    weight: float
    prices: Optional[List[float]] = None
    closes: Optional[List[float]] = None
    dates: Optional[List[str]] = None

class MultiAssetRiskRequest(BaseModel):
    assets: List[AssetHoldingInput]
    benchmarkPrices: Optional[List[float]] = None
    riskFreeRate: Optional[float] = 0.045
    confidenceLevel: Optional[float] = 0.95

class RegimeRequest(BaseModel):
    prices: List[float]
    window: Optional[int] = 15

class AnomaliesRequest(BaseModel):
    candles: List[Dict[str, Any]]

class TrendRequest(BaseModel):
    prices: List[float]

class ForecastRequest(BaseModel):
    prices: List[float]
    symbol: Optional[str] = "NVDA"
    horizon: Optional[int] = 14

class MonteCarloRequest(BaseModel):
    currentPrice: float
    returns: List[float]
    horizon: Optional[int] = 14
    simulations: Optional[int] = 1000

class RebalanceRequest(BaseModel):
    assets: List[Dict[str, Any]]
    maxTechWeight: Optional[float] = 0.30
    maxSingleWeight: Optional[float] = 0.35
    minCashBuffer: Optional[float] = 0.05
    riskFreeRate: Optional[float] = 0.045
    expectedReturns: Optional[List[float]] = None
    covMatrix: Optional[List[List[float]]] = None

class StressTestRequest(BaseModel):
    portfolioValue: Optional[float] = 48281.42
    holdings: Optional[List[Dict[str, Any]]] = None
    marketShockPercent: Optional[float] = 15.0
    scenario: Optional[str] = "custom"

class StartupScanRequest(BaseModel):
    deals: List[Dict[str, Any]]
    weightGrowth: Optional[float] = 0.40
    weightTAM: Optional[float] = 0.35
    weightRisk: Optional[float] = 0.25

class StartupDiligenceRequest(BaseModel):
    deal: Dict[str, Any]

class QuantumBenchmarkRequest(BaseModel):
    assets: Optional[List[Dict[str, Any]]] = None
    assetCount: Optional[int] = 4
    maxTechWeight: Optional[float] = 0.30
    maxSingleWeight: Optional[float] = 0.35
    minCashBuffer: Optional[float] = 0.05
    riskFreeRate: Optional[float] = 0.045
    expectedReturns: Optional[List[float]] = None
    covMatrix: Optional[List[List[float]]] = None
    seed: Optional[int] = 42


_mongo_client = None


def get_mongo_db():
    global _mongo_client
    uri = os.getenv("MONGODB_URI", "").strip()
    if not uri:
        return None
    if _mongo_client is None:
        _mongo_client = MongoClient(uri, serverSelectionTimeoutMS=8000)
    db_name = os.getenv("MONGODB_DB_NAME", "areos_ai").strip() or "areos_ai"
    return _mongo_client[db_name]


@app.get("/health")
def health():
    mongo_status = {"connected": False}
    try:
        db = get_mongo_db()
        if db is not None:
            db.command("ping")
            mongo_status = {
                "connected": True,
                "dbName": db.name,
                "historicalPrices": db["historical_prices"].estimated_document_count(),
                "sentimentRecords": db["market_sentiment"].estimated_document_count(),
                "liveQuotes": db["live_quotes"].estimated_document_count(),
            }
    except Exception as exc:
        mongo_status = {"connected": False, "error": str(exc)}

    return {
        "status": "ok",
        "service": "Areos AI ML Service",
        "intentsLoaded": intent_classifier.is_trained,
        "mongodb": mongo_status,
        "features": ["NLP", "Risk Metrics", "Multi-Asset Risk", "LSTM Forecasting", "Mean-Variance Optimizer", "Monte Carlo"]
    }


@app.get("/ml/kaggle-analyze")
def kaggle_analyze_endpoint(
    symbol: str = Query("NVDA"),
    days: int = Query(180, ge=30, le=2000),
    dataset: Optional[str] = Query(None)
):
    db = get_mongo_db()
    if db is None:
        raise HTTPException(status_code=503, detail="MONGODB_URI not configured for ML service")

    clean_sym = symbol.replace(".NS", "").upper()
    query: Dict[str, Any] = {"symbol": clean_sym}
    if dataset:
        query["dataset"] = dataset

    rows = list(
        db["historical_prices"]
        .find(query, {"_id": 0, "date": 1, "close": 1, "dataset": 1, "source": 1})
        .sort("date", DESCENDING)
        .limit(days * 2)
    )
    if not rows:
        raise HTTPException(status_code=404, detail=f"No historical records found in MongoDB for {clean_sym}")

    by_date: Dict[str, float] = {}
    datasets_used = set()
    for r in rows:
        d = r.get("date")
        c = r.get("close")
        if d and isinstance(c, (int, float)) and c > 0 and d not in by_date:
            by_date[d] = float(c)
            if r.get("dataset"):
                datasets_used.add(r["dataset"])

    ordered_dates = sorted(by_date.keys())[-days:]
    prices = [by_date[d] for d in ordered_dates]
    if len(prices) < 20:
        raise HTTPException(status_code=422, detail=f"Insufficient historical points ({len(prices)}) for {clean_sym}")

    return {
        "symbol": clean_sym,
        "observations": len(prices),
        "dateRange": {"start": ordered_dates[0], "end": ordered_dates[-1]},
        "datasetsUsed": sorted(datasets_used),
        "risk": compute_risk_metrics(prices),
        "regime": detect_market_regime(prices),
        "trend": predict_short_term_trend(prices),
        "forecast": generate_forecast(prices, clean_sym, 14),
    }

@app.post("/nlp/classify")
def classify_text(req: ClassifyRequest):
    return intent_classifier.classify(req.text)

@app.post("/nlp/sentiment")
def sentiment_analysis(req: SentimentRequest):
    return analyze_sentiment_batch(req.headlines, req.symbol)

@app.post("/ml/risk-metrics")
def risk_metrics_endpoint(req: RiskMetricsRequest):
    return compute_risk_metrics(req.portfolioPrices, req.benchmarkPrices, req.riskFreeRate)

@app.post("/ml/portfolio-risk")
def multi_asset_risk_endpoint(req: MultiAssetRiskRequest):
    try:
        assets_data = [
            a.model_dump() if hasattr(a, "model_dump") else a.dict()
            for a in req.assets
        ]
        return compute_multi_asset_portfolio_risk(
            assets=assets_data,
            benchmark_prices=req.benchmarkPrices,
            risk_free_rate=req.riskFreeRate if req.riskFreeRate is not None else 0.045,
            confidence_level=req.confidenceLevel if req.confidenceLevel is not None else 0.95
        )
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/ml/regime")
def regime_endpoint(req: RegimeRequest):
    return detect_market_regime(req.prices, req.window)

@app.post("/ml/anomalies")
def anomalies_endpoint(req: AnomaliesRequest):
    return detect_anomalies(req.candles)

@app.post("/ml/trend")
def trend_endpoint(req: TrendRequest):
    return predict_short_term_trend(req.prices)

@app.post("/predict/forecast")
def forecast_endpoint(req: ForecastRequest):
    try:
        return generate_forecast(req.prices, req.symbol, req.horizon)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/predict/monte-carlo")
def monte_carlo_endpoint(req: MonteCarloRequest):
    import numpy as np
    returns_arr = np.array(req.returns, dtype=float)
    return run_monte_carlo(req.currentPrice, returns_arr, req.horizon, req.simulations)

@app.post("/optimize/rebalance")
def rebalance_endpoint(req: RebalanceRequest):
    try:
        return optimize_portfolio(
            assets=req.assets,
            expected_returns=req.expectedReturns,
            cov_matrix=req.covMatrix,
            max_tech_weight=req.maxTechWeight if req.maxTechWeight is not None else 0.30,
            max_single_weight=req.maxSingleWeight if req.maxSingleWeight is not None else 0.35,
            min_cash_buffer=req.minCashBuffer if req.minCashBuffer is not None else 0.05,
            risk_free_rate=req.riskFreeRate if req.riskFreeRate is not None else 0.045
        )
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/optimize/stress-test")
def stress_test_endpoint(req: StressTestRequest):
    return run_stress_test_simulation(
        portfolio_value=req.portfolioValue,
        holdings=req.holdings,
        market_shock_pct=req.marketShockPercent,
        scenario=req.scenario
    )

@app.post("/optimize/startups")
def startups_endpoint(req: StartupScanRequest):
    return rank_startups(req.deals, req.weightGrowth, req.weightTAM, req.weightRisk)

@app.post("/ml/startup-diligence")
def startup_diligence_endpoint(req: StartupDiligenceRequest):
    return compute_startup_diligence(req.deal)

@app.post("/optimize/quantum-benchmark")
def quantum_benchmark_endpoint(req: QuantumBenchmarkRequest):
    """
    Research-only benchmark comparing Classical SLSQP against experimental QAOA statevector simulation.
    Strictly bounded to N <= 16 qubits. Kept isolated from production optimization path.
    """
    try:
        from quantum_engine import run_classical_vs_quantum_benchmark
        from benchmark_optimizers import generate_synthetic_benchmark_dataset

        if req.assets and len(req.assets) > 0:
            assets_to_use = req.assets
            exp_ret = req.expectedReturns
            cov_mat = req.covMatrix
        else:
            n_count = min(max(req.assetCount or 4, 2), 16)
            assets_to_use, exp_ret, cov_mat = generate_synthetic_benchmark_dataset(n_count, seed=req.seed or 42)

        if len(assets_to_use) > 16:
            raise HTTPException(
                status_code=422,
                detail=f"Asset universe size {len(assets_to_use)} exceeds maximum 16-qubit limit for statevector simulation."
            )

        res = run_classical_vs_quantum_benchmark(
            assets=assets_to_use,
            expected_returns=exp_ret,
            cov_matrix=cov_mat,
            max_tech_weight=req.maxTechWeight if req.maxTechWeight is not None else 0.30,
            max_single_weight=req.maxSingleWeight if req.maxSingleWeight is not None else 0.35,
            min_cash_buffer=req.minCashBuffer if req.minCashBuffer is not None else 0.05,
            risk_free_rate=req.riskFreeRate if req.riskFreeRate is not None else 0.045,
            seed=req.seed or 42
        )
        res["isResearchOnly"] = True
        return res
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Benchmark failure: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
