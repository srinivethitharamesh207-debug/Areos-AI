# AREOS-AI — COMPREHENSIVE REPOSITORY AUDIT REPORT
**Document Version:** 1.0.0  
**Audit Date:** 2026-10-20  
**Auditor:** Senior Full-Stack Architect, Financial Risk Engineer, Python ML Engineer & Application Security Engineer  
**Workspace:** `d:\Areos-AI`  
**Git Branch Baseline:** `main` (commit in progress, staged files preserved)

---

## 1. EXECUTIVE SUMMARY

The **Areos-AI** codebase is an active financial intelligence application combining:
1. A **mobile-first, high-density web client** (Vite 5, Vanilla JS, Tailwind CSS, Phosphor Icons) optimized for phone-width institutional telemetry (430px container) on a dark obsidian canvas (`#080B10`).
2. An **Express 5.2.1 Node.js orchestration proxy** (`server/index.js`) providing real-time market data caching via `yahoo-finance2`, offline demo streaming, local dataset retrieval, Cube.dev semantic model imports, and Gemini LLM function-calling tool execution.
3. A **FastAPI Python ML microservice** (`ml-service/main.py`) providing on-demand CPU-optimized LSTM forecasting (`prediction.py`), Geometric Brownian Motion Monte Carlo simulations, Scipy SLSQP Mean-Variance portfolio optimization (`optimizer.py`), Scikit-learn NLP intent classification (`nlp.py`), KMeans market regime clustering, and IsolationForest anomaly detection (`ml_analytics.py`).
4. A **pure NumPy vectorized quantum circuit simulator & QAOA optimizer** (`ml-service/quantum_engine.py`) implementing Variational Quantum Circuits (VQC) and Ising QUBO portfolio optimization.
5. **Scaffolding Gradle files** from a legacy Android container wrapper (`build.gradle.kts`, `settings.gradle.kts`, `local.properties`).

### Baseline Verification Status
| Target | Command | Status | Details |
| :--- | :--- | :---: | :--- |
| **Frontend Production Build** | `npm run build` | **PASSED** | Built in 3.21s (158 kB bundle, 194 kB CSS). |
| **Node.js Test Suite** | `node --test scripts/unit_tests.js` | **PASSED** | 9/9 tests passed in 12.8s (live Yahoo Finance quotes + regex). |
| **Python Model Test Suite** | `python ml-service/test_models.py` | **PASSED** | 7/7 tests passed in 2.29s (NLP, risk, LSTM, SLSQP, stress test). |
| **Git Working Tree** | `git status` | **STABLE** | 24 files staged on `main`; baseline preserved untouched. |

---

## 2. CONFIRMED ARCHITECTURE & TOPOLOGY

```
+-----------------------------------------------------------------------------------+
|                           CLIENT (Vite 5 + Vanilla JS)                            |
|  Container: max-w-[430px] Obsidian UI (#080B10)                                   |
|  Routes: /overview, /markets, /portfolio, /ai-intelligence, /startups, /analytics|
+-----------------------------------------------------------------------------------+
                                         |
                       HTTP / SSE Requests (Port 5173 -> Proxy 3001)
                                         v
+-----------------------------------------------------------------------------------+
|                         NODE.JS PROXY (Express 5.2.1)                             |
|  server/index.js (Port 3001)                                                      |
|  - Real-Time Market Feed: yahoo-finance2 (Quotes, Candles, Search News)           |
|  - Tool Execution Engine: server/tools.js                                         |
|  - Semantic Layer Adapter: server/cubeService.js                                  |
|  - Local Data Fixtures: server/data/localDatasets.js                              |
|  - Rule-based Entity Extractor: server/nlp/regex.js                               |
|  - Gemini 3.8 Flash Streaming Proxy (SSE) with Offline Demo Fallback              |
+-----------------------------------------------------------------------------------+
                                         |
                      JSON HTTP RPC Calls (Port 3001 -> 8000)
                                         v
+-----------------------------------------------------------------------------------+
|                        PYTHON ML SERVICE (FastAPI 0.111)                          |
|  ml-service/main.py (Port 8000)                                                   |
|  - NLP Intent Classifier (TF-IDF + LogisticRegression): nlp.py                    |
|  - Risk Analytics (Vol, Beta, Sharpe, VaR95, CVaR95): ml_analytics.py             |
|  - Regime Detection (KMeans) & Anomalies (IsolationForest): ml_analytics.py       |
|  - MiniLSTM Forecasting & GBM Monte Carlo (1,000 paths): prediction.py           |
|  - Mean-Variance SLSQP Rebalancing & Shock Stress Testing: optimizer.py           |
|  - Statevector Quantum Simulator & QAOA Optimizer: quantum_engine.py (Prototype) |
+-----------------------------------------------------------------------------------+
```

---

## 3. FILE-BY-FILE AUDIT & INVENTORY

### 3.1 Frontend (`src/`, `public/`, `index.html`)

| File | Status | Provenance & Data Flow | Bugs, Risks & Technical Debt | Preserved / Action |
| :--- | :---: | :--- | :--- | :--- |
| [index.html](file:///d:/Areos-AI/index.html) | Working | Shell entry with Tailwind CDN, Inter & JetBrains Mono, Phosphor Icons, and mobile-width container. | CDN dependency on Tailwind script; fine for dev, should be local bundle in production. | **Preserve** |
| [src/main.js](file:///d:/Areos-AI/src/main.js) | Working | Initializes router, mounts shell components (`AppHeader`, `BottomTabBar`, `MoreSheet`, `SearchSheet`, `Toast`), handles service worker registration. | Global `window` pollution for shell instances. | **Preserve** |
| [src/router/index.js](file:///d:/Areos-AI/src/router/index.js) | Working | HTML5 History API client-side router with custom page transitions and scroll management. | No authentication guard; all routes are publicly accessible. | **Preserve** |
| [src/pages/PortfolioPage.js](file:///d:/Areos-AI/src/pages/PortfolioPage.js) | **Defective** | Renders donut allocation, holding rows, and fetches `/api/portfolio/live`. | **CRITICAL BUG (Line 163):** Reads `h.currentValue` and `h.pnlStr`, but backend returns `value` and `pnl`. Calling `h.currentValue.toLocaleString()` throws an unhandled TypeError, silently caught by `.catch()`, completely blocking live rendering! | **Fix Mismatch** |
| [src/pages/MarketsPage.js](file:///d:/Areos-AI/src/pages/MarketsPage.js) | Working | Interactive SVG sparklines and live indices (`^GSPC`, `^NSEI`, `^IXIC`, `BTC-USD`). Fetches `/api/market/quotes`. | SVG points are fixed synthetic shapes updated with real scalar values; not dynamic historical candlestick SVG. | **Preserve** |
| [src/pages/AnalyticsPage.js](file:///d:/Areos-AI/src/pages/AnalyticsPage.js) | Working | Displays Sharpe, Beta, Max Drawdown, and asset correlation matrix. | Displays static hardcoded metrics; does not dynamically fetch calculation from risk engine. | **Preserve & Wire to Risk Engine** |
| [src/pages/OverviewPage.js](file:///d:/Areos-AI/src/pages/OverviewPage.js) | Working | Dashboard home feed; fetches `/api/portfolio/live` and `/api/analytics/insights`. | Functional; gracefully updates values when endpoints respond. | **Preserve** |
| [src/pages/AIIntelligencePage.js](file:///d:/Areos-AI/src/pages/AIIntelligencePage.js) | Working | Full-screen multi-turn co-pilot, SSE text rendering, tool status chips, local chat persistence in `localStorage`. | Large single-file component (1690 lines); relies on `localStorage` without backend session sync. | **Preserve** |
| [src/pages/StartupsPage.js](file:///d:/Areos-AI/src/pages/StartupsPage.js) | Working | Displays 12 AI-screened venture opportunities with interactive search filtering. | Uses static mock venture dataset. Complies with Rule 4 (keep intact, don't expand). | **Preserve** |
| [src/pages/WatchlistPage.js](file:///d:/Areos-AI/src/pages/WatchlistPage.js) | Working | Monitored assets list with quick target alerts. | Static fixture list. | **Preserve** |
| [src/pages/SettingsPage.js](file:///d:/Areos-AI/src/pages/SettingsPage.js) | Working | Configures Gemini model selection (`gemini-3.8-flash`), demo mode toggle, inspects `/api/health`. | Stored in `localStorage`. No server-side auth or user persistence. | **Preserve** |
| [src/pages/NotFoundPage.js](file:///d:/Areos-AI/src/pages/NotFoundPage.js) | Working | 404 fallback page. | None. | **Preserve** |
| [src/services/chatService.js](file:///d:/Areos-AI/src/services/chatService.js) | Working | SSE streaming client calling `POST /api/chat`. Handles `chunk`, `status`, `pipeline`, `followups`, `error`. | None; clean implementation with AbortController support. | **Preserve** |
| [src/utils/markdown.js](file:///d:/Areos-AI/src/utils/markdown.js) | Working | Custom regex-based Markdown-to-HTML parser with table, bold, list, and code block formatting. | Not a full CommonMark parser, but lightweight and fast. | **Preserve** |
| [src/components/AIModal.js](file:///d:/Areos-AI/src/components/AIModal.js) | **Empty** | 0-byte file. Unused. | Redundant artifact; superseded by full-screen `AIIntelligencePage.js`. | **Preserve (no deletion)** |
| [src/components/AppHeader.js](file:///d:/Areos-AI/src/components/AppHeader.js) | Working | Header with title, search button, notifications, and profile link. | None. | **Preserve** |
| [src/components/BottomTabBar.js](file:///d:/Areos-AI/src/components/BottomTabBar.js) | Working | Fixed bottom tab bar (Home, Markets, AI, Portfolio, More). | None. | **Preserve** |
| [src/components/MoreSheet.js](file:///d:/Areos-AI/src/components/MoreSheet.js) | Working | Sliding bottom sheet for secondary navigation. | None. | **Preserve** |
| [src/components/SearchSheet.js](file:///d:/Areos-AI/src/components/SearchSheet.js) | Working | Global full-screen search overlay with category filtering. | None. | **Preserve** |
| [src/components/Toast.js](file:///d:/Areos-AI/src/components/Toast.js) | Working | Auto-dismissing notification toast. | None. | **Preserve** |
| [public/sw.js](file:///d:/Areos-AI/public/sw.js) | Working | Service worker with cache-first static asset caching. | Skips non-GET and external origins; dev mode unregisters correctly. | **Preserve** |
| [public/manifest.json](file:///d:/Areos-AI/public/manifest.json) | Working | PWA manifest configured for standalone portrait mode. | None. | **Preserve** |

---

### 3.2 Backend Server (`server/`)

| File | Status | Provenance & Implementation | Bugs, Risks & Technical Debt | Preserved / Action |
| :--- | :---: | :--- | :--- | :--- |
| [server/index.js](file:///d:/Areos-AI/server/index.js) | Working | Express proxy on port 3001. Handles `/api/health`, `/api/market/quotes`, `/api/market/status`, `/api/portfolio/live`, `/api/analytics/insights`, `/api/datasets/local`, `/api/cube/*`, and SSE `POST /api/chat`. | High cyclomatic complexity in `handleLiveDemoStream`. Lacks request validation and rate limiting. | **Preserve & Introduce `/api/v1` Routes** |
| [server/marketData.js](file:///d:/Areos-AI/server/marketData.js) | Working | Fetches live quotes and candles using `yahoo-finance2`. Implements in-memory TTL cache (45s quotes, 15m history) and request de-duplication. | Yahoo Finance terms of service disallow commercial redistribution. Missing structured validation on incoming symbols and candles. | **Create Clean Market Data Adapter Boundary** |
| [server/mlClient.js](file:///d:/Areos-AI/server/mlClient.js) | **Flawed** | Bridge client to FastAPI on port 8000. | **CRITICAL:** When Python service is offline, returns hardcoded static numbers (`annualizedVolatility: 18.4`, `sharpeRatio: 2.48`) without provenance metadata. Violates project rules 8 & 9. | **Refactor with Explicit Fallback Labels & Provenance** |
| [server/tools.js](file:///d:/Areos-AI/server/tools.js) | **Flawed** | Declares 21 tool definitions for Gemini function calling and dispatches executions. | **CRITICAL BUG (Line 332):** Calls `mlClient.runMonteCarlo`, which does NOT exist in `mlClient.js`! Crashes with TypeError.<br>**CRITICAL DATA FLAW (Line 276):** `compute_risk_metrics` uses single-stock `NVDA` history as "portfolio" returns! | **Fix Method Call & Portfolio Return Calculation** |
| [server/cubeService.js](file:///d:/Areos-AI/server/cubeService.js) | Working | Connects to Cube Cloud REST API or returns fallback static mock records (`PortfolioMetrics`, `MarketTrades`, `VentureDeals`). | Masks static mock records as "Local High-Fidelity Engine". Must be honestly labeled. | **Preserve & Label Clearly** |
| [server/data/localDatasets.js](file:///d:/Areos-AI/server/data/localDatasets.js) | Working | Preloaded in-memory financial datasets (`portfolio`, `macro_regimes`, `venture_startups`, `options_surface`). | Pure static fixtures. Must not be represented as live data. | **Preserve as Test / Sample Fixtures** |
| [server/systemPrompt.js](file:///d:/Areos-AI/server/systemPrompt.js) | Working | Defines `SYSTEM_INSTRUCTION` for the Gemini institutional market intelligence agent. | Well-structured quantitative persona. | **Preserve** |
| [server/nlp/regex.js](file:///d:/Areos-AI/server/nlp/regex.js) | Working | Regex entity extractor for tickers, timeframes, crash drop percentages, and sector constraints. | Fast, reliable, pure JS. | **Preserve** |

---

### 3.3 Python ML Microservice (`ml-service/`)

| File | Status | Provenance & Implementation | Bugs, Risks & Technical Debt | Preserved / Action |
| :--- | :---: | :--- | :--- | :--- |
| [ml-service/main.py](file:///d:/Areos-AI/ml-service/main.py) | Working | FastAPI server exposing endpoints for NLP, risk metrics, market regimes, anomalies, short-term trends, LSTM forecasts, Monte Carlo simulations, SLSQP rebalancing, and stress testing. | Does not expose an endpoint for `quantum_engine.py`. CORS allows `*`. | **Preserve & Wire Quantum Benchmarking** |
| [ml-service/prediction.py](file:///d:/Areos-AI/ml-service/prediction.py) | Working | Lightweight `MiniLSTM` in pure NumPy with Glorot initialization, forward gates, and SGD momentum training. GBM Monte Carlo with 1,000 paths and percentile fan chart bands. | CPU-only custom NumPy LSTM; suitable for short series (30-365 days). Requires explicit disclaimer: decision-support estimate, not a guaranteed stock prediction. | **Preserve with Calibration & Uncertainty Disclaimers** |
| [ml-service/optimizer.py](file:///d:/Areos-AI/ml-service/optimizer.py) | Working | Scipy SLSQP Mean-Variance optimizer maximizing Sharpe ratio subject to simplex budget constraint (`sum(w) = 1`), long-only bounds (`0 <= w <= max_single`), and sector exposure caps (`sum(w_tech) <= max_tech`). Beta-shock stress testing. | If `cov_matrix` or `expected_returns` are omitted, falls back to hardcoded asset priors. Feasibility checks need formalization. | **Preserve & Enhance with Joint Covariance Validation** |
| [ml-service/ml_analytics.py](file:///d:/Areos-AI/ml-service/ml_analytics.py) | Working | Computes Annualized Volatility (`daily_vol * sqrt(252)`), Beta vs benchmark, Annualized Return & Sharpe, Historical Max Drawdown, Historical VaR 95%, CVaR 95% (tail expectation), KMeans regime clustering, and IsolationForest anomalies. | Falls back to static dictionary if `< 5` prices provided. Does not support multi-asset portfolio covariance directly (assumes single price series). | **Enhance to Support Weighted Multi-Asset Covariance Matrices** |
| [ml-service/nlp.py](file:///d:/Areos-AI/ml-service/nlp.py) | Working | Scikit-learn `TfidfVectorizer` + `LogisticRegression` intent classifier trained on `intents.json`. Rule-based financial lexicon sentiment scorer (`-1.0` to `+1.0` mapped to `0-100`). | Fast, deterministic, sub-10ms latency. | **Preserve** |
| [ml-service/quantum_engine.py](file:///d:/Areos-AI/ml-service/quantum_engine.py) | Working | Vectorized statevector simulator in pure NumPy (single-qubit gates, CNOT, Born probabilities, Pauli-Z expectations). QAOA with Ising QUBO cost Hamiltonian and COBYLA parameter optimizer. VQC for risk classification. | **Quantum Engine Classification:** Classical statevector simulator (not actual quantum hardware, no PennyLane installed). Not wired into `main.py` or Node proxy. | **Preserve, Isolate behind Classical Benchmark Adapter** |
| [ml-service/test_models.py](file:///d:/Areos-AI/ml-service/test_models.py) | Working | Unit test suite covering NLP classification, sentiment scoring, risk metrics, regime clustering, LSTM forecasts, and SLSQP optimizer constraints. | 7/7 tests pass. Needs expanded tests for edge cases (zero variance, missing prices, infeasible constraints). | **Expand Test Coverage** |
| [ml-service/requirements.txt](file:///d:/Areos-AI/ml-service/requirements.txt) | Working | `fastapi`, `uvicorn`, `numpy`, `pandas`, `scipy`, `scikit-learn`, `pydantic`. | No quantum libraries installed (`pennylane`, `qiskit` absent). Clean and minimal. | **Preserve** |
| [ml-service/data/intents.json](file:///d:/Areos-AI/ml-service/data/intents.json) | Working | 244 labeled user query training examples across 16 financial intents. | High coverage of portfolio, forecast, risk, and market queries. | **Preserve** |

---

### 3.4 Build, Gradle & Infrastructure

| File | Status | Purpose & Assessment |
| :--- | :---: | :--- |
| [package.json](file:///d:/Areos-AI/package.json) | Working | Scripts: `dev`, `dev:server`, `dev:ml`, `dev:client`, `test`, `build`, `preview`. Dependencies: `express`, `yahoo-finance2`, `dotenv`, `@phosphor-icons/web`, `concurrently`, `vite`. Clean and modern. |
| [vite.config.js](file:///d:/Areos-AI/vite.config.js) | Working | Port 5173 with proxy forwarding `/api` to `http://localhost:3001`. |
| [build.gradle.kts](file:///d:/Areos-AI/build.gradle.kts) | Inactive Scaffolding | Android Gradle wrapper top-level build script. All Android plugins are commented out. |
| [settings.gradle.kts](file:///d:/Areos-AI/settings.gradle.kts) | Inactive Scaffolding | Gradle settings. `rootProject.name = "My Application"`, `include(":app")` commented out. |
| [local.properties](file:///d:/Areos-AI/local.properties) | Inactive Scaffolding | Contains local Android SDK path (`sdk.dir`). |
| [gradle.properties](file:///d:/Areos-AI/gradle.properties) | Inactive Scaffolding | JVM args and caching options for Android builds. |
| [gradlew](file:///d:/Areos-AI/gradlew) / [gradlew.bat](file:///d:/Areos-AI/gradlew.bat) | Inactive Scaffolding | Gradle wrapper binaries. |

*Finding on Gradle files:* These files represent legacy Android application scaffolding from a prior wrapper or intended mobile packaging experiment. No `:app` directory or Kotlin source files exist. In compliance with Rule 5 and Rule 11, they are preserved untouched as legacy tooling.

---

## 4. QUANTUM ENGINE AUDIT & CLASSIFICATION

In accordance with Phase 5 requirements, `ml-service/quantum_engine.py` was inspected and executed:

| Attribute | Verified Finding |
| :--- | :--- |
| **Honest Classification** | **Quantum Simulator Implementation (Vectorized Pure NumPy Statevector Simulator)** with a quantum-inspired heuristic weight projection. |
| **Quantum Hardware** | None. Runs entirely on CPU via NumPy matrix contractions. |
| **Quantum SDK** | Contains conditional `import pennylane as qml`, but PennyLane is not installed and not in `requirements.txt`. Falls back automatically to the NumPy statevector simulator. |
| **Circuit Construction** | Vectorized statevector simulation in `VectorizedQuantumSimulator`: dimension $2^N$, explicit gate unitaries ($I, X, Y, Z, H, R_x, R_y, R_z$), CNOT via tensor contraction (`np.tensordot`), and Pauli-Z expectation values. |
| **QAOA Algorithm** | Implements Ising QUBO matrix $Q = \lambda \Sigma - \text{diag}(\mu) + A (\mathbf{1}\mathbf{1}^T - 2K \mathbf{I})$. Parameterized unitaries alternating cost phase $e^{-i \gamma H_C}$ and mixer rotation $e^{-i \beta \sum X_j}$. Optimizes $(\gamma, \beta)$ using Scipy classical `COBYLA`. |
| **Post-Processing** | Samples top computational basis bitstrings, but then uses classical heuristic projection: multiplies binary mask by Sharpe priors $\mu_i / \sigma_{ii}$, projects onto the continuous simplex, and caps single-asset and tech sector weights using classical loops. |
| **API Wiring** | Completely unconnected to the rest of the application (not imported in `main.py`, `server/tools.js`, or `server/mlClient.js`). |
| **Quantum Advantage** | **No quantum advantage.** The simulator solves an $N$-qubit problem classically with exponential state vector scaling $O(2^N)$. It serves as an educational benchmark and research prototype. |

---

## 5. SECURITY & DATA INTEGRITY RISKS

1. **Credential Exposure Risk**: `.env` is properly ignored in `.gitignore`, but contains `GEMINI_API_KEY`. No secrets are exposed to the client bundle (verified: Vite variables are not prefixed with `VITE_` for server secrets).
2. **Missing Input Validation**: `/api/market/quotes` accepts arbitrary symbol strings without sanitization or symbol length checks.
3. **Absence of Authentication & Authorization**: The application currently has no user login, session management, or persistent database. All user preferences and chat history reside in client `localStorage`.
4. **License & Redistribution Constraint**: `yahoo-finance2` relies on unauthenticated Yahoo Finance endpoints. A commercial release cannot use this without licensing rights or a dedicated provider (Polygon.io, Alpha Vantage, Tiingo).
5. **CORS Configuration**: Express and FastAPI currently allow `Access-Control-Allow-Origin: *`.

---

## 6. PRIORITIZED IMPLEMENTATION ROADMAP

Based on the audit findings and the commercial goal (**Areos-AI Portfolio Risk Intelligence**), the recommended sequential phases are:

1. **Phase 1: Stabilization & Bug Remediation**
   - Fix the property mismatch in `PortfolioPage.js` (`currentValue` -> `value`, `pnlStr` -> formatted string) to restore live portfolio rendering.
   - Fix missing `mlClient.runMonteCarlo` export in `server/mlClient.js` to prevent tool execution crashes.
   - Eliminate silent static fallbacks in `server/mlClient.js`; return structured status and provenance metadata.
2. **Phase 2: Market Data Adapter Boundary**
   - Formalize `server/marketData.js` behind a standardized `MarketDataAdapter` interface.
   - Add deterministic synthetic fixtures for offline testing without network reliance.
   - Clearly label all data with freshness timestamps and provenance (`live`, `cached`, `delayed`, `fixture`).
3. **Phase 3: Portfolio Risk Engine Enhancement**
   - Implement true multi-asset joint historical returns and covariance matrix calculation in `ml_analytics.py`.
   - Update `server/tools.js` and `src/pages/AnalyticsPage.js` to compute portfolio risk from actual weighted holdings rather than single-stock NVDA history.
   - Support parametric and historical VaR (95%), CVaR (95%), Max Drawdown, and concentration ratios (Herfindahl-Hirschman Index).
4. **Phase 4: Classical Optimization Hardening**
   - Ensure SLSQP in `optimizer.py` handles user-defined asset bounds, turnover constraints, and reports solver convergence explicitly.
5. **Phase 5: Quantum Benchmark Isolation**
   - Expose `quantum_engine.py` via an optional benchmark endpoint in `main.py` (`POST /optimize/quantum-benchmark`).
   - Wire a clear side-by-side comparison (Classical SLSQP vs. QAOA Simulator) with runtime, energy, and solution quality metrics.
6. **Phase 6: Versioned API Contracts (`/api/v1`)**
   - Introduce standardized `/api/v1/*` routes while preserving backward compatibility.
7. **Phase 7: Testing & CI Protection**
   - Expand automated unit and regression tests across Node.js and Python.
