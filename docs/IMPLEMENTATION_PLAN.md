# AREOS-AI — IMPLEMENTATION PLAN: PORTFOLIO RISK INTELLIGENCE
**Document Version:** 1.2.0  
**Target Module:** Areos-AI Portfolio Risk Intelligence  
**Author:** Senior Full-Stack Architect, Financial Risk Engineer & CTO  
**Status:** Phases 0, 1, 2, and 3 Completed & Verified (Node: 22/22, Python: 16/16, Build: Pass)  

---

## 1. PURPOSE & STRATEGIC FOCUS

The primary commercial product focus for **Areos-AI** is:

> **Areos-AI Portfolio Risk Intelligence**  
> A high-density decision-support analytics system helping portfolio managers, investment analysts, and institutional research teams inspect multi-asset portfolios, analyze historical volatility and drawdowns, compute Value at Risk (VaR) and Conditional Value at Risk (CVaR), simulate macroeconomic stress scenarios, and run classical portfolio optimization with explainable assumptions and optional experimental quantum benchmarking.

### Core Non-Negotiables
1. **Preserve Identity**: Keep project name `Areos-AI`. Never rename or rebrand.
2. **Preserve Visual System**: Keep the existing mobile-first obsidian UI, routes, navigation, and components intact.
3. **Preserve Working Modules**: Keep the Startups dealflow page, Watchlist, Markets, Overview, and AI Co-Pilot intact.
4. **Data Integrity & Honesty**: Never silently return fabricated market data, fake predictions, or placeholder optimizations. Mark data provenance (`live`, `cached`, `delayed`, `synthetic-fixture`) explicitly.
5. **No Unsupported Claims**: Do not claim product-market fit, guaranteed predictions, or quantum supremacy. Classify the quantum simulator honestly as a classical statevector benchmark.
6. **Incremental Delivery**: Work one phase at a time, running regression tests at every step and preserving existing uncommitted work.

---

## 2. PHASED IMPLEMENTATION ROADMAP

```mermaid
graph TD
    P0[Phase 0: Read-Only Audit & Baseline] --> P1[Phase 1: Stabilization & Bug Remediation]
    P1 --> P2[Phase 2: Market Data Adapter Boundary]
    P2 --> P3[Phase 3: Multi-Asset Risk Engine]
    P3 --> P4[Phase 4: Classical Optimization Hardening]
    P4 --> P5[Phase 5: Quantum Benchmark Isolation]
    P5 --> P6[Phase 6: Standardized API Contracts /api/v1]
    P6 --> P7[Phase 7: End-to-End Test Suite & Verification]
```

---

## 3. DETAILED WORK PACKAGES

### Phase 1: Stabilization & Immediate Bug Remediation (COMPLETED)
- [x] **Task 1.1: Fix `PortfolioPage.js` Property Mismatch**
  - *Resolved*: Fixed `h.currentValue` to `h.value` and formatted `pnlStr` badge. Visiting `/portfolio` renders live holdings without errors.
- [x] **Task 1.2: Fix Missing `mlClient.runMonteCarlo` Export**
  - *Resolved*: Exported `runMonteCarlo(currentPrice, returns, horizon, simulations)` in `server/mlClient.js` calling Python service with geometric brownian motion fallback.
- [x] **Task 1.3: Eliminate Silent Mock Fallbacks in `server/mlClient.js`**
  - *Resolved*: Added structured status object containing `status: "fallback" | "computed"`, `provenance: "python-ml-service" | "heuristic-fallback"`, and explicit warnings.

---

### Phase 2: Market Data Adapter & Fixture System (COMPLETED)
- [x] **Task 2.1: Formalize Market Data Adapter Interface**
  - *Resolved*: Implemented `MarketDataAdapter` base class, `DeterministicFixtureAdapter`, `YahooFinanceAdapter`, and `CompositeMarketDataAdapter` in `server/adapters/marketDataAdapter.js`.
- [x] **Task 2.2: Add Deterministic Offline Test Fixtures**
  - *Resolved*: Implemented `DeterministicFixtureAdapter` with historical prices for standard assets (`NVDA`, `AAPL`, `VOO`, `BTC-USD`, `^GSPC`). Unit tests run offline without network dependencies.
- [x] **Task 2.3: Data Validation & Provenance Labels**
  - *Resolved*: Validates symbol format, price positivity, chronological date order, duplicate dates, and stamps payloads with `asOf`, `source`, `isStale`, and `currency`.

---

### Phase 3: True Multi-Asset Portfolio Risk Engine (COMPLETED)
- [x] **Task 3.1: Multi-Asset Historical Joint Return & Covariance Engine**
  - *Resolved*: Implemented `compute_multi_asset_portfolio_risk` in `ml-service/ml_analytics.py` and `POST /ml/portfolio-risk` in `ml-service/main.py`. Aligns returns on common dates, computes sample covariance matrix $\Sigma$, portfolio variance $\sigma_p^2 = \mathbf{w}^T \Sigma \mathbf{w}$, and annualized volatility $\sigma_{p,\text{annual}} = \sigma_p \sqrt{252}$.
- [x] **Task 3.2: Formalize Institutional Risk Metrics**
  - *Resolved*: Calculated Historical VaR (95%) and CVaR (95%) under loss sign convention, Maximum Drawdown, Benchmark Beta, Sharpe Ratio ($R_f = 4.5\%$), HHI concentration ($0-1$ and $0-10,000$ scales), effective number of assets, and marginal risk contributions.
- [x] **Task 3.3: Fix `compute_risk_metrics` Tool in `server/tools.js`**
  - *Resolved*: Replaced single-stock NVDA proxy with true multi-asset portfolio calculation via `getMultiAssetHistory` across all portfolio holdings.
- [x] **Task 3.4: Wire `AnalyticsPage.js` to Live Risk Engine**
  - *Resolved*: Connected `src/pages/AnalyticsPage.js` to fetch dynamic risk metrics from `/api/analytics/portfolio-risk`, rendering volatility, drawdown, VaR/CVaR, HHI, and metadata.

---

### Phase 4: Classical Optimization Hardening (COMPLETED)
- [x] **Task 4.1: SciPy SLSQP Robustness & Constraint Verification**
  - *Resolved*: Hardened `ml-service/optimizer.py` and `server/mlClient.js` with positive semi-definite eigenvalue checks, ridge shrinkage regularization for near-singular matrices, strict long-only asset bounds ($w_i \le \text{max\_single}$), Technology sector cap ($\le \text{max\_tech}$), and configurable minimum cash buffer ($w_{\text{cash}} \ge \text{min\_cash\_buffer}$).
- [x] **Task 4.2: Pre-Flight Feasibility & Deterministic Fallback**
  - *Resolved*: Pre-flight mathematical validation prevents fabricated weights on impossible constraints; solver non-convergence executes deterministic feasible projections explicitly tagged with `solverStatus: "FEASIBLE_FALLBACK"` and provenance metadata.
- [x] **Task 4.3: Proposed Trade Deltas Engine**
  - *Resolved*: Calculates asset-level target weights, dollar deltas, action thresholds (BUY/SELL/HOLD at $25), estimated share counts, constraint rationale, cash flow balances, and regulatory review disclaimers.
- [x] **Task 4.4: Full-Stack Integration & Interactive Portfolio UI**
  - *Resolved*: Added `POST /optimize/rebalance` (FastAPI), `POST /api/portfolio/optimize` & `GET /api/portfolio/optimize` (Express), and an interactive optimization & rebalance drawer with parameter sliders and live status badges on `src/pages/PortfolioPage.js`.
- [x] **Task 4.5: Deterministic Numerical Tests**
  - *Resolved*: Verified 16/16 optimization test cases in Python (`ml-service/test_models.py`, 32/32 tests total) and 5/5 optimization cases in Node (`scripts/unit_tests.js`, 27/27 tests total).

---

### Phase 5: Quantum Benchmark Isolation & Side-by-Side Comparison
- [x] **Task 5.1: Expose Quantum Benchmarking in `ml-service/main.py` & Node Proxy**
  - *Resolved*: Added `POST /optimize/quantum-benchmark` (FastAPI) and `POST /api/benchmark/quantum` (Express). Guarded strictly to $N \le 16$ qubits, tagged `isResearchOnly: true`, and isolated from production portfolio optimization.
- [x] **Task 5.2: Side-by-Side Diagnostic Reporting & Common Metric Evaluation**
  - *Resolved*: Built `ml-service/benchmark_optimizers.py` and `evaluate_common_metrics(...)` evaluating both methods on identical synthetic universes ($N \in \{4, 8, 16, 32\}$).
  - *Resolved*: Documented comprehensive benchmark findings in `docs/QUANTUM_BENCHMARK.md` and serialized results to `ml-service/benchmark_results.json`.
  - *Resolved*: Confirmed zero quantum advantage demonstrated: Classical SLSQP achieves up to 15× higher Sharpe ratios and 14× faster convergence, while QAOA statevector simulation scales exponentially $O(2^N)$ and is unsupported at $N=32$.
  - *Acceptance Criteria*: Classical SLSQP remains authoritative production default; all 46 Python tests and 29 Node tests pass.


---

### Phase 6: Standardized Versioned API Contracts (`/api/v1`)
- [ ] **Task 6.1: Introduce `/api/v1` Endpoints in Express**
  - `GET /api/v1/health`
  - `GET /api/v1/market-data/quotes`
  - `GET /api/v1/market-data/history/:symbol`
  - `GET /api/v1/portfolios/default`
  - `POST /api/v1/portfolios/risk`
  - `POST /api/v1/portfolios/stress-tests`
  - `POST /api/v1/portfolios/optimization`
  - `POST /api/v1/portfolios/quantum-benchmark`
- [ ] **Task 6.2: Backward Compatibility Layer**
  - Maintain existing unversioned routes (`/api/market/*`, `/api/portfolio/live`, `/api/chat`) as pass-through aliases.
  - *Acceptance Criteria*: No existing frontend screen or script breaks when `/api/v1` is deployed.

---

### Phase 7: Automated Test Suite & CI Protection
- [ ] **Task 7.1: Comprehensive Python Risk & Optimizer Tests**
  - Unit tests for edge cases: constant price series (zero vol), empty portfolio, negative weights, single-asset portfolio, identical assets (singular covariance).
  - Mathematical correctness tests comparing output against known analytic solutions.
- [ ] **Task 7.2: Comprehensive Node.js Integration Tests**
  - API contract validation tests for all `/api/v1/*` routes.
- [ ] **Task 7.3: Frontend Regression Verification**
  - Run `npm run build` and automated CDP tests to confirm zero console errors.

---

## 4. IMMEDIATE NEXT STEP

Proceed with **Phase 1: Stabilization & Immediate Bug Remediation**:
1. Fix `src/pages/PortfolioPage.js` property mismatch to restore live portfolio UI rendering.
2. Export `runMonteCarlo` in `server/mlClient.js` to fix the tool crash.
3. Add provenance metadata to `mlClient.js` fallbacks.
4. Run `npm test` and `npm run build` to verify the baseline remains green.
