# AREOS-AI — MULTI-ASSET PORTFOLIO RISK INTELLIGENCE SPECIFICATION
**Document Version:** 1.0.0  
**Status:** Implemented & Verified (Phase 2 & Phase 3)  
**Author:** Quantitative Financial Engineering Team  

---

## 1. Mathematical Framework & Formal Definitions

### 1.1 Asset and Portfolio Returns
For an asset $i$ with price series $P_{i,0}, P_{i,1}, \dots, P_{i,T}$, simple discrete daily returns are defined as:

$$R_{i,t} = \frac{P_{i,t} - P_{i,t-1}}{P_{i,t-1}}$$

For a portfolio with $N$ assets and weights vector $\mathbf{w} = [w_1, w_2, \dots, w_N]^T$, the joint portfolio return at time $t$ is:

$$R_{p,t} = \sum_{i=1}^N w_i R_{i,t} = \mathbf{w}^T \mathbf{R}_t$$

### 1.2 Weight Constraints
For long-only institutional portfolios, weights must satisfy:
- Non-negativity: $w_i \ge 0 \quad \forall i \in \{1, \dots, N\}$
- Budget constraint: $\sum_{i=1}^N w_i = 1.0 \pm 10^{-4}$ (normalized for floating-point drift)

Negative weights (short positions) are rejected with an explicit error in long-only configurations.

### 1.3 Sample Covariance Matrix & Portfolio Variance
Let $\bar{R}_i = \frac{1}{T} \sum_{t=1}^T R_{i,t}$ denote the sample mean return of asset $i$. The unbiased sample covariance between assets $i$ and $j$ ($ddof=1$) is:

$$\Sigma_{ij} = \frac{1}{T - 1} \sum_{t=1}^T (R_{i,t} - \bar{R}_i)(R_{j,t} - \bar{R}_j)$$

The portfolio return variance is computed via quadratic form:

$$\sigma_p^2 = \mathbf{w}^T \Sigma \mathbf{w} = \sum_{i=1}^N \sum_{j=1}^N w_i w_j \Sigma_{ij}$$

The daily portfolio volatility is:

$$\sigma_{p,\text{daily}} = \sqrt{\sigma_p^2}$$

### 1.4 Annualization Convention
Using the standard institutional trading calendar convention of 252 trading days per calendar year:

$$\sigma_{p,\text{annual}} = \sigma_{p,\text{daily}} \times \sqrt{252} \times 100\%$$

$$\mu_{p,\text{annual}} = \bar{R}_p \times 252 \times 100\%$$

### 1.5 Maximum Drawdown (MDD)
The cumulative wealth index starting at $W_0 = 1.0$ is:

$$W_t = \prod_{s=1}^t (1 + R_{p,s})$$

The running peak wealth up to time $t$ is $M_t = \max_{0 \le s \le t} W_s$. The drawdown at time $t$ is:

$$DD_t = \frac{W_t - M_t}{M_t}$$

Maximum Drawdown is defined as:

$$MDD = \max_{0 \le t \le T} |DD_t| \times 100\%$$

### 1.6 Historical Value-at-Risk (VaR 95%) & Conditional VaR (CVaR 95%)
**Loss Sign Convention:** VaR and CVaR are reported as **positive percentage values representing losses** (e.g., $\text{VaR}_{95} = 2.14\%$ means that under normal conditions, the 1-day portfolio loss will not exceed 2.14% with 95% confidence).

Let $\alpha = 1 - c = 0.05$ denote the tail probability for a 95% confidence level ($c = 0.95$).

1. **Historical VaR**:
   $$\text{Cutoff} = \text{Percentile}(R_p, 5\%)$$
   $$\text{VaR}_{95} = \max(0, -\text{Cutoff} \times 100\%)$$

2. **Historical CVaR (Expected Shortfall)**:
   The expected loss conditional on the portfolio loss meeting or exceeding the VaR threshold:
   $$\text{CVaR}_{95} = \mathbb{E}\left[-R_{p,t} \mid R_{p,t} \le \text{Cutoff}\right] \times 100\%$$
   
   **Mathematical Tail Inequality:** By definition, $\text{CVaR}_{95} \ge \text{VaR}_{95}$ is strictly enforced.

### 1.7 Herfindahl-Hirschman Index (HHI) Concentration
Concentration is evaluated on both standard normalized and institutional antitrust scales:

1. **Normalized Scale ($0$ to $1$):**
   $$\text{HHI} = \sum_{i=1}^N w_i^2$$

2. **Standard Institutional Scale ($0$ to $10,000$):**
   $$\text{HHI}_{10k} = \text{HHI} \times 10,000 = \sum_{i=1}^N (w_i \times 100)^2$$

3. **Effective Number of Independent Assets:**
   $$N_{\text{eff}} = \frac{1}{\text{HHI}} = \frac{1}{\sum_{i=1}^N w_i^2}$$

#### Concentration Classification Thresholds
| HHI (10,000 Scale) | Classification | Description |
| :--- | :--- | :--- |
| $\text{HHI}_{10k} < 1,500$ | **Unconcentrated (<1500)** | Healthy diversification across multiple uncorrelated factors |
| $1,500 \le \text{HHI}_{10k} \le 2,500$ | **Moderately Concentrated (1500-2500)** | Balanced portfolio with moderate core holdings |
| $\text{HHI}_{10k} > 2,500$ | **Highly Concentrated (>2500)** | Dominant single-asset risk driver (triggers risk warning) |

### 1.8 Risk Decomposition & Marginal Contribution
- **Marginal Contribution to Risk (MCR):**
  $$MCR_i = \frac{\partial \sigma_p}{\partial w_i} = \frac{(\Sigma \mathbf{w})_i}{\sigma_p}$$
- **Component Contribution to Risk (CCR):**
  $$CCR_i = w_i \times MCR_i$$
- **Percentage Contribution to Risk (%CR):**
  $$\%CR_i = \frac{CCR_i}{\sigma_p} \times 100\% \quad \text{such that} \quad \sum_{i=1}^N \%CR_i = 100\%$$

### 1.9 Benchmark Beta and Sharpe Ratio
- **Portfolio Beta vs Benchmark ($R_m$):**
  $$\beta = \frac{\text{Cov}(R_p, R_m)}{\text{Var}(R_m)}$$
- **Annualized Sharpe Ratio:**
  $$\text{Sharpe} = \frac{\mu_{p,\text{annual}} - R_f}{\sigma_{p,\text{annual}}}$$
  *(Default risk-free rate assumption: $R_f = 4.5\%$ p.a.)*

---

## 2. Institutional Data Engineering Policies

### 2.1 Observation Alignment Policy
- Assets trade on different exchange calendars (e.g., US Equities vs Crypto 24/7 vs Indian Equities).
- The Market Data Adapter prunes non-trading weekend timestamps and aligns price series on the **exact intersection of common historical dates**.
- Assets with missing or misaligned dates are flagged, and observation lengths are strictly verified before matrix multiplication.

### 2.2 Minimum History & Sample Size
- **Minimum Threshold:** At least 20 historical observations are strictly required to compute sample covariance. Payloads with $<20$ observations are rejected with HTTP 422 / error.
- **Statistical Uncertainty Warning:** Payloads with $<60$ observations generate an explicit statistical uncertainty warning regarding VaR/CVaR tails.

### 2.3 Constant Price & Zero-Variance Handling
- Assets with zero price movement ($P_t = P_0$) or constant values have sample variance $\Sigma_{ii} = 0$.
- The engine detects zero-variance price series and appends a warning rather than causing numerical division-by-zero crashes.

### 2.4 Currency & Corporate Actions
- Base portfolio currency is currently USD.
- Adjusted closing prices (split and dividend adjusted) are utilized for historical candle calculations to avoid artificial return distortions.

### 2.5 Provenance & Fallback Integrity
- Every calculation returns a `provenance` and `status` field:
  - `provenance: "python-ml-service"` / `status: "computed"`: Processed by FastAPI ML microservice.
  - `provenance: "node-local-engine-fallback"` / `status: "fallback"`: Computed by internal Node.js mathematical engine when Python service is unavailable.
- Under NO circumstance are synthetic random values labeled as live market calculations.
