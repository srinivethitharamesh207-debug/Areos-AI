# AREOS-AI — CLASSICAL PORTFOLIO OPTIMIZATION SPECIFICATION
**Document Version:** 1.0.0  
**Phase:** 4 — Classical Portfolio Optimization Hardening  
**Status:** Implemented & Deterministically Verified  

---

## 1. Executive Summary & Optimization Philosophy

The **Areos-AI** Classical Portfolio Optimization Engine provides mathematically rigorous, transparent, and risk-constrained target weight allocations. Designed around Markowitz Modern Portfolio Theory (MPT) and quadratic programming, the engine maximizes the portfolio Sharpe ratio under configurable asset bounds, sector caps, and mandatory cash reserve buffers.

All calculations and recommendations are strictly labeled as **analytical simulations and proposed trade deltas for review**, not executed orders or financial advice.

---

## 2. Mathematical Formulation & Objective Function

### 2.1 Optimization Objective: Maximum Sharpe Ratio
The objective is to find the optimal risky asset weight vector $\mathbf{w}^* = [w_1, w_2, \dots, w_K]^T \in \mathbb{R}^K$ that maximizes the excess return per unit of volatility:

$$\max_{\mathbf{w}} \text{Sharpe}(\mathbf{w}) = \frac{\mu_p(\mathbf{w}) - R_f}{\sigma_p(\mathbf{w})}$$

Where:
- $\mu_p(\mathbf{w}) = \sum_{k=1}^K w_k \mu_k$ is the expected portfolio return.
- $\sigma_p(\mathbf{w}) = \sqrt{\mathbf{w}^T \Sigma \mathbf{w}}$ is the portfolio standard deviation (volatility).
- $\Sigma \in \mathbb{R}^{K \times K}$ is the positive semi-definite asset covariance matrix.
- $R_f$ is the risk-free rate of return (default $4.5\% = 0.045$, annualized based on 3-month US Treasury yields).

In the SciPy Sequential Least Squares Programming (SLSQP) solver, this is formulated as the equivalent minimization problem:
$$\min_{\mathbf{w}} -\frac{\mu_p(\mathbf{w}) - R_f \cdot \left(\frac{\sum w_k}{W_{\text{risky}}}\right)}{\sigma_p(\mathbf{w}) + \epsilon}$$
where $\epsilon = 10^{-8}$ prevents numerical division by zero.

---

## 3. Optimization Constraints & Cash Buffer Mechanics

### 3.1 Long-Only Weight Bounds
Short positions and leverage are not permitted in the classical core:
$$0 \le w_i \le w_{\text{max\_single}} \quad \forall i \in \{1, \dots, K\}$$
Default single-asset cap: $w_{\text{max\_single}} = 0.40$ ($40\%$).

### 3.2 Total Investment Budget & Minimum Cash Buffer
To prevent total capital depletion and ensure operational liquidity, a conservative cash reserve is enforced:
$$w_{\text{cash}} \ge c_{\text{min\_cash\_buffer}}$$
Default minimum cash buffer: $c_{\text{min\_cash\_buffer}} = 0.05$ ($5\%$).

The budget allocated to risky assets is bounded by:
$$W_{\text{risky}} = 1.0 - c_{\text{min\_cash\_buffer}}$$
$$\sum_{k=1}^K w_k = W_{\text{risky}}$$
$$\sum_{i=1}^N w_i = 1.0 \quad \text{(all assets including cash)}$$

The cash buffer is never eliminated or normalized away.

### 3.3 Sector Allocation Caps
To mitigate concentration risk (e.g. over-allocation to volatile growth sectors), sector-level exposure is strictly bounded:
$$\sum_{i \in \text{Technology}} w_i \le w_{\text{max\_tech}}$$
Default technology cap: $w_{\text{max\_tech}} = 0.30$ ($30\%$).

---

## 4. Covariance Matrix Validation & Numerical Stability

Before solving, the covariance matrix $\Sigma$ is checked against strict numerical stability criteria:

1. **Dimensionality & Finiteness:**
   - Must match the number of assets. Malformed arrays, NaNs, or Infs immediately raise structured `ValueError` exceptions.
2. **Symmetry:**
   - Evaluates max asymmetry: $\max |\Sigma - \Sigma^T|$. If asymmetry $> 10^{-4}$, the input is rejected. If minor floating-point drift exists ($\le 10^{-4}$), it is symmetrized: $\Sigma \leftarrow \frac{1}{2}(\Sigma + \Sigma^T)$.
3. **Positive Semi-Definiteness (PSD):**
   - Computes eigenvalues via `np.linalg.eigh`.
   - If $\lambda_{\min} < -10^{-4}$, the matrix is rejected as materially non-PSD.
   - If $-10^{-4} \le \lambda_{\min} < 0.0$, small numerical drift is projected onto the PSD cone: $\Sigma \leftarrow V \max(\Lambda, 0) V^T$.
4. **Singularity & Conditioning:**
   - If condition number $\kappa(\Sigma) > 10^8$ or $\lambda_{\min} \approx 0$, ridge shrinkage is applied:
     $$\Sigma \leftarrow (1 - \lambda) \Sigma + \lambda \cdot \text{diag}(\Sigma), \quad \lambda = 10^{-4}$$
   - This regularizes collinear asset pairs without distorting variance profiles.

---

## 5. Pre-Flight Feasibility Verification

Prior to invoking SLSQP, the optimizer executes a deterministic feasibility check:
1. **Risky Capacity:**
   $$K \times w_{\text{max\_single}} \ge W_{\text{risky}}$$
   If $K$ assets with individual cap $w_{\text{max\_single}}$ cannot mathematically sum to $W_{\text{risky}}$, the problem is flagged as infeasible.
2. **Non-Sector Capacity:**
   $$K_{\text{non-tech}} \times w_{\text{max\_single}} \ge \max(0, W_{\text{risky}} - w_{\text{max\_tech}})$$
   If non-tech assets cannot absorb the required allocation outside the tech cap, the problem is flagged as infeasible.

When infeasible, the engine returns:
- `solverStatus: "INFEASIBLE"`
- `isFeasible: false`
- `warnings: ["Infeasible constraints: ..."]`
- No fabricated or misleading weights are generated.

---

## 6. Solver Diagnostics & Fallback Provenance

The system tracks calculation provenance across three distinct execution states:

| Solver Status | Provenance | Description |
| :--- | :--- | :--- |
| `OPTIMAL` | `scipy-slsqp` | SLSQP solver converged within 200 iterations with budget residual $\le 10^{-4}$ and sector residual $\le 10^{-4}$. |
| `FEASIBLE_FALLBACK` | `deterministic-feasible-projection` (Python) / `node-local-engine-fallback` (Node.js) | SLSQP failed to converge on a mathematically feasible problem. The engine executes a deterministic projection that strictly satisfies all bounds and caps. Clearly tagged as a fallback, never as optimal. |
| `INFEASIBLE` | `preflight-feasibility-check` | Constraints are mutually contradictory. Current holdings are returned with detailed explanation. |

---

## 7. Proposed Trade Deltas & Cash Flow Verification

For each asset $i$, the engine evaluates target vs. current allocation:

$$\Delta D_i = (w_i^{\text{target}} - w_i^{\text{current}}) \times V_{\text{portfolio}}$$

### 7.1 Action Thresholds
- $\Delta D_i < -\$25.00 \implies \text{SELL}$ (proceeds generated).
- $\Delta D_i > +\$25.00 \implies \text{BUY}$ (expenditure required).
- $|\Delta D_i| \le \$25.00 \implies \text{HOLD}$ (within rebalance tolerance corridor).

### 7.2 Share Quantities
If valid price $P_i > 0$ is available:
$$\Delta Q_i = \frac{|\Delta D_i|}{P_i}$$
If $P_i \le 0$ or price is missing, `estimatedShares` is explicitly returned as `null` to prevent division by zero or fabricated share estimates.

### 7.3 Trade Cash Invariant
Proposed buys are verified against sell proceeds and available cash:
$$\sum \text{Proceeds}_{\text{Sell}} + \text{Cash}_{\text{Available}} \ge \sum \text{Expenditure}_{\text{Buy}}$$
The engine ensures proposed rebalancing does not require unmodelled external capital injections.

---

## 8. Annualization & Measurement Units

| Metric | Measurement Unit | Annualization Formula |
| :--- | :--- | :--- |
| Expected Return | Percent per annum ($\%$) | $\mu_{\text{annual}} = \mu_{\text{daily}} \times 252$ |
| Portfolio Volatility | Percent per annum ($\%$) | $\sigma_{\text{annual}} = \sigma_{\text{daily}} \times \sqrt{252}$ |
| Sharpe Ratio | Dimensionless ratio | $\frac{\mu_{\text{annual}} - R_f}{\sigma_{\text{annual}}}$ ($R_f = 4.5\%$) |
| Asset Weights | Fraction of 1.0 & Percent ($\%$) | $\sum w_i = 1.0$ ($100\%$) |
| Cash Buffer | Fraction & Percent ($\%$) | $w_{\text{cash}} \ge 0.05$ ($5.0\%$) |

---

## 9. Model Limitations & Risks Not Modelled

> [!CAUTION]
> **Operational & Financial Risk Limitations:**
> 1. **Zero Execution Guarantee:** Areos-AI does not connect directly to trading brokers or route orders. Trade deltas are analytical simulations.
> 2. **Transaction Costs & Brokerage:** Commission fees, exchange exchange-traded fees, and stamp duties are not subtracted from returns.
> 3. **Market Impact & Bid-Ask Slippage:** Large block orders are assumed to execute at midpoint; actual execution may suffer market impact.
> 4. **Tax Liabilities:** Realized short-term or long-term capital gains taxes triggered by sell orders are not modelled.
> 5. **Historical Stationarity:** Covariance matrices and expected returns derived from sample history assume stationarity that may break down during market liquidity crises.
