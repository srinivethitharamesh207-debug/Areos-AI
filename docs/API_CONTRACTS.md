# AREOS-AI — API & SYSTEM CONTRACTS SPECIFICATION
**Document Version:** 1.0.0  
**Status:** Implemented & Verified (Phase 2 & Phase 3)  

---

## 1. Market Data Adapter Architecture

The market data layer is decoupled into provider-independent adapter classes in `server/adapters/marketDataAdapter.js`:

```mermaid
graph TD
    UI[Frontend / Pages] --> Express[Express API Routes]
    Express --> Composite[CompositeMarketDataAdapter]
    Composite -->|Primary| YF[YahooFinanceAdapter]
    Composite -->|Offline Fallback / Tests| Fix[DeterministicFixtureAdapter]
    Composite --> Val[CandleValidator & DateAligner]
```

### 1.1 Provider Interface
Every adapter implements the `MarketDataAdapter` contract:
- `getQuotes(symbols: string[]): Promise<QuoteBatch>`
- `getHistory(symbol: string, days: number, interval: string): Promise<CandleBatch>`
- `getNews(symbol: string): Promise<NewsBatch>`
- `getMarketStatus(): MarketStatus`
- `validateCandles(candles: Array, symbol: string): ValidationResult`

### 1.2 Multi-Asset Aligned History Interface
`marketData.getMultiAssetHistory(symbols, days = 120, interval = '1d')`
- **Output Contract:**
  - `dates`: `string[]` (chronological array of common market dates)
  - `series`: `Record<string, { symbol: string, prices: number[], closes: number[] }>`
  - `validSymbols`: `string[]`
  - `coverageRatio`: `number` (0.0 to 1.0)
  - `source`: `"yahoo-finance" | "deterministic-fixtures"`
  - `asOf`: ISO timestamp

### 1.3 Commercial Redistribution Notice
> [!IMPORTANT]
> **Data Licensing & Provenance Notice:**  
> The default development feed utilizes unauthenticated publicly accessible endpoints (`yahoo-finance2`) and deterministic offline fixtures. Development feed availability does NOT imply commercial redistribution rights. Deploying Areos-AI in a commercial multi-tenant production environment requires subscribing to a licensed market data vendor (e.g., Polygon.io, FactSet, Bloomberg, or Refinitiv) with explicit redistribution licensing.

---

## 2. Python FastAPI ML Service Endpoints (`http://localhost:8000`)

### 2.1 POST `/ml/portfolio-risk`
Calculates institutional multi-asset portfolio covariance, volatility, and tail risk.

#### Request Schema
```json
{
  "assets": [
    {
      "symbol": "NVDA",
      "weight": 0.50,
      "prices": [140.2, 141.5, 139.8, "... (min 20 floats)"],
      "dates": ["2026-09-01", "2026-09-02", "... (optional string array)"]
    },
    {
      "symbol": "AAPL",
      "weight": 0.50,
      "prices": [220.1, 221.4, 219.5, "... (min 20 floats)"]
    }
  ],
  "benchmarkPrices": [5800.0, 5820.5, "... (optional floats)"],
  "riskFreeRate": 0.045,
  "confidenceLevel": 0.95
}
```

#### Response Schema
```json
{
  "portfolioVariance": 0.00038412,
  "dailyVolatility": 1.96,
  "annualizedVolatility": 31.11,
  "sharpeRatio": 1.84,
  "beta": 1.22,
  "maxDrawdown": 8.45,
  "var95": 2.68,
  "cvar95": 3.91,
  "confidenceLevel": 0.95,
  "hhi": 0.5000,
  "hhi10k": 5000.0,
  "concentrationLabel": "Highly Concentrated (>2500)",
  "effectiveNumAssets": 2.0,
  "riskScore": 62,
  "riskLabel": "Moderate",
  "componentRisk": [
    {
      "symbol": "NVDA",
      "weight": 0.50,
      "weightPercent": "50.0%",
      "marginalRisk": 34.2,
      "percentContribution": 55.4
    }
  ],
  "covarianceMatrix": [[0.00045, 0.00021], [0.00021, 0.00032]],
  "observationCount": 60,
  "warnings": [],
  "provenance": "python-ml-service",
  "status": "computed"
}
```

### 2.2 POST `/optimize/rebalance`
Executes hardened Classical Mean-Variance SLSQP Portfolio Optimization under sector, single-asset, and cash reserve constraints.

#### Request Schema
```json
{
  "assets": [
    {
      "symbol": "NVDA",
      "sector": "Technology",
      "value": 16614.0,
      "shares": 120.0,
      "currentPrice": 138.45
    },
    {
      "symbol": "USD",
      "sector": "Cash",
      "value": 3862.0,
      "shares": 3862.0,
      "currentPrice": 1.0
    }
  ],
  "maxTechWeight": 0.30,
  "maxSingleWeight": 0.40,
  "minCashBuffer": 0.05,
  "riskFreeRate": 0.045,
  "expectedReturns": [0.24, 0.045],
  "covMatrix": [[0.10, 0.0], [0.0, 0.0]]
}
```

#### Response Schema
```json
{
  "portfolioValue": 48281.42,
  "solverStatus": "OPTIMAL",
  "solverMessage": "Optimization converged successfully",
  "isFeasible": true,
  "provenance": "scipy-slsqp",
  "currentWeights": { "NVDA": 0.344107, "USD": 0.079989 },
  "targetWeights": { "NVDA": 0.180000, "USD": 0.080000 },
  "cashAllocation": 0.080000,
  "cashBufferCompliant": true,
  "constraintSummary": {
    "maxTechExposure": "30%",
    "techExposureBefore": "54.2%",
    "techExposureAfter": "29.8%",
    "maxSingleWeight": "40%",
    "minCashBuffer": "5.0%",
    "cashBufferCompliant": true
  },
  "metricsBefore": {
    "expectedReturn": "18.4%",
    "annualizedVolatility": "19.2%",
    "sharpeRatio": 2.1
  },
  "metricsAfter": {
    "expectedReturn": "17.6%",
    "annualizedVolatility": "14.8%",
    "sharpeRatio": 2.58
  },
  "trades": [
    {
      "symbol": "NVDA",
      "action": "SELL",
      "amountDollar": 4500.0,
      "estimatedShares": 32.5027,
      "currentWeight": "34.4%",
      "targetWeight": "18.0%",
      "reason": "Trim NVDA to comply with 30% Technology sector risk limit",
      "rationale": "Trim NVDA to comply with 30% Technology sector risk limit"
    }
  ],
  "tradeCashBalance": {
    "totalSellProceeds": 4500.0,
    "totalBuyExpenditure": 4200.0,
    "netCashFlow": 300.0,
    "availableCashReserves": 3862.0,
    "isCashSufficient": true
  },
  "allocationComparison": [
    {
      "symbol": "NVDA",
      "sector": "Technology",
      "beforeWeight": 34.4,
      "afterWeight": 18.0,
      "beforeValue": 16614.0,
      "afterValue": 8690.66
    }
  ],
  "efficientFrontier": [
    { "volatility": 13.5, "expectedReturn": 12.4 }
  ],
  "warnings": [],
  "disclaimer": "Proposed trades for review only. Not an order execution or investment recommendation."
}
```

---

## 3. Node.js Express Endpoints (`http://localhost:3000`)

### 3.1 GET `/api/analytics/portfolio-risk`
Computes institutional risk metrics across the user's active portfolio holdings.
- **Handler:** Retrieves live portfolio weights via `getLivePortfolioState()`, fetches aligned candle series via `getMultiAssetHistory()`, and calls `mlClient.computeMultiAssetRisk()`.
- **Fallback Guarantee:** If Python microservice is offline, calculates institutional covariance, volatility, and tail metrics using the integrated Node.js mathematical engine with explicit `provenance: "node-local-engine-fallback"`.

### 3.2 GET `/api/analytics/insights`
Returns portfolio summary, current macro regime label, sentiment scores, and enriched multi-asset risk data.

### 3.3 POST `/api/chat`
Gemini SSE streaming conversational endpoint with function calling.
- **`compute_risk_metrics` tool:** Automatically inspects the caller's holdings, fetches real multi-asset history across all portfolio assets, and returns verified portfolio-level risk metrics without substituting single-stock NVDA data.
- **`optimize_portfolio` tool:** Invokes hardened Mean-Variance SLSQP solver to generate optimal target weights and trade deltas respecting `max_tech_weight`, `max_single_weight`, and `min_cash_buffer`.

### 3.4 POST `/api/portfolio/optimize`
Direct REST endpoint for optimizing custom asset arrays. Accepts `{ assets, maxTechWeight, maxSingleWeight, minCashBuffer, riskFreeRate, expectedReturns, covMatrix }`. Returns full optimization payload with solver diagnostics.

### 3.5 GET `/api/portfolio/optimize`
Fetches the active user portfolio state, aligns 90-day candle history across all tradable holdings, computes sample returns and covariance, and executes SLSQP optimization. Supports query parameters `maxTechWeight`, `maxSingleWeight`, `minCashBuffer`.

