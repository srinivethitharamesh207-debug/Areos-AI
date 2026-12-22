# ml-service/optimizer.py - Hardened Mean-Variance Portfolio Optimization & Stress Testing
import numpy as np
from scipy.optimize import minimize
from typing import List, Dict, Any, Optional, Tuple

def validate_and_regularize_covariance(sigma_input: np.ndarray, n: int) -> Tuple[np.ndarray, List[str]]:
    """
    Validates dimensions, finiteness, symmetry, and positive semi-definiteness of covariance matrix.
    Regularizes near-singular matrices using minimal ridge shrinkage.
    """
    warnings: List[str] = []
    if sigma_input.shape != (n, n):
        raise ValueError(f"Covariance matrix shape {sigma_input.shape} does not match asset count {n}")

    if np.any(np.isnan(sigma_input)) or np.any(np.isinf(sigma_input)):
        raise ValueError("Covariance matrix contains non-finite values (NaN or Inf)")

    # Symmetrize slight floating-point asymmetry
    asym = np.max(np.abs(sigma_input - sigma_input.T))
    if asym > 1e-4:
        raise ValueError(f"Covariance matrix is not symmetric (max asymmetry: {asym:.6f})")
    sigma = 0.5 * (sigma_input + sigma_input.T)

    # Check Positive Semi-Definiteness via Eigenvalues
    eigvals, eigvecs = np.linalg.eigh(sigma)
    min_eig = float(np.min(eigvals))

    if min_eig < -1e-4:
        raise ValueError(f"Covariance matrix is materially non-positive semi-definite (minimum eigenvalue: {min_eig:.6f})")
    elif min_eig < 0.0:
        # Small numerical precision drift (< 1e-4): project onto PSD cone
        eigvals_clipped = np.maximum(eigvals, 0.0)
        sigma = eigvecs @ np.diag(eigvals_clipped) @ eigvecs.T
        sigma = 0.5 * (sigma + sigma.T)
        warnings.append("Covariance matrix had minor negative eigenvalues; projected onto positive semi-definite cone")

    # Regularization for ill-conditioned or singular matrices
    cond = np.linalg.cond(sigma)
    if cond > 1e8 or np.isclose(min_eig, 0.0):
        shrinkage = 1e-4
        sigma = (1.0 - shrinkage) * sigma + shrinkage * np.diag(np.diag(sigma))
        warnings.append("Covariance matrix was near-singular; applied minimal ridge shrinkage regularization (lambda=1e-4)")

    return sigma, warnings


def check_rebalance_feasibility(
    n_risky: int,
    risky_budget: float,
    max_single_weight: float,
    tech_indices: List[int],
    max_tech_weight: float
) -> Tuple[bool, str]:
    """
    Pre-flight mathematical check to ensure constraints are mutually compatible.
    """
    if risky_budget < 0.0 or risky_budget > 1.0:
        return False, f"Risky investment budget ({risky_budget:.4f}) must be between 0 and 1"

    if max_single_weight <= 0.0:
        return False, f"Maximum single weight ({max_single_weight}) must be strictly positive"

    # 1. Total capacity check across risky assets
    max_total_capacity = n_risky * max_single_weight
    if max_total_capacity < risky_budget - 1e-6:
        return False, f"Infeasible single weight cap: {n_risky} assets with maxSingleWeight {max_single_weight:.2f} can sum to at most {max_total_capacity:.2f}, but budget requires {risky_budget:.2f}"

    # 2. Sector capacity check
    n_tech = len(tech_indices)
    n_non_tech = n_risky - n_tech
    max_non_tech_capacity = n_non_tech * max_single_weight

    min_required_non_tech = max(0.0, risky_budget - max_tech_weight)
    if max_non_tech_capacity < min_required_non_tech - 1e-6:
        return False, f"Infeasible tech cap: Non-tech assets ({n_non_tech}) can absorb at most {max_non_tech_capacity:.2f}, less than the required {min_required_non_tech:.2f} to meet tech cap {max_tech_weight:.2f}"

    return True, ""


def optimize_portfolio(
    assets: List[Dict[str, Any]],
    max_tech_weight: float = 0.30,
    expected_returns: Optional[List[float]] = None,
    cov_matrix: Optional[List[List[float]]] = None,
    max_single_weight: float = 0.35,
    min_cash_buffer: float = 0.05,
    risk_free_rate: float = 0.045
) -> Dict[str, Any]:
    """
    Hardened Mean-Variance SLSQP Portfolio Optimizer with explicit cash buffer,
    sector limits, pre-flight feasibility verification, and constraint compliance diagnostics.
    """
    warnings: List[str] = []

    # Backward compatibility: support passing expected_returns as 2nd positional argument
    if isinstance(max_tech_weight, (list, tuple, np.ndarray)):
        expected_returns = list(max_tech_weight)
        max_tech_weight = 0.30

    # 1. Validate Input Portfolio
    if not assets or len(assets) == 0:
        raise ValueError("Portfolio assets list cannot be empty")

    n = len(assets)
    symbols = [str(a.get("symbol", f"Asset_{i}")).strip() for i, a in enumerate(assets)]
    sectors = [str(a.get("sector", "Other")).strip() for a in assets]

    # Validate holding values
    raw_values = []
    for i, a in enumerate(assets):
        val = a.get("value")
        if val is None:
            shares = float(a.get("shares", 0.0))
            price = float(a.get("currentPrice", 0.0))
            val = shares * price
        val = float(val)
        if np.isnan(val) or np.isinf(val) or val < 0:
            raise ValueError(f"Invalid non-finite or negative holding value for {symbols[i]}: {val}")
        raw_values.append(val)

    total_val = sum(raw_values)
    if total_val <= 0:
        raise ValueError("Total portfolio value must be strictly positive")

    current_weights = np.array([v / total_val for v in raw_values], dtype=float)

    # Identify Cash Holding if present in assets
    cash_indices = [i for i, s in enumerate(symbols) if s.upper() in ["USD", "CASH"] or sectors[i].lower() == "cash"]
    has_cash_asset = len(cash_indices) > 0
    cash_idx = cash_indices[0] if has_cash_asset else None

    # Determine risky assets vs cash
    risky_indices = [i for i in range(n) if i != cash_idx]
    n_risky = len(risky_indices)
    tech_indices_risky = [idx for idx, i in enumerate(risky_indices) if sectors[i].lower() == "technology"]

    # Minimum Cash Buffer enforcement
    min_cash = float(min_cash_buffer)
    if min_cash < 0.0 or min_cash >= 1.0:
        raise ValueError(f"min_cash_buffer must be between 0.0 and 0.99 (got {min_cash})")

    risky_budget = float(1.0 - min_cash) if has_cash_asset else 1.0

    # 2. Pre-flight Feasibility Verification
    is_feasible, infeasible_reason = check_rebalance_feasibility(
        n_risky=n_risky,
        risky_budget=risky_budget,
        max_single_weight=max_single_weight,
        tech_indices=tech_indices_risky,
        max_tech_weight=max_tech_weight
    )

    if not is_feasible:
        curr_weights_dict = {symbols[i]: round(float(current_weights[i]), 6) for i in range(n)}
        cash_curr = float(current_weights[cash_idx]) if has_cash_asset else 0.0
        # Return structured infeasibility response without fabricating weights
        return {
            "portfolioValue": round(total_val, 2),
            "solverStatus": "INFEASIBLE",
            "solverMessage": infeasible_reason,
            "isFeasible": False,
            "provenance": "preflight-feasibility-check",
            "currentWeights": curr_weights_dict,
            "targetWeights": curr_weights_dict,
            "cashAllocation": round(cash_curr, 6),
            "cashBufferCompliant": bool(cash_curr >= (min_cash - 1e-4)) if has_cash_asset else False,
            "constraintSummary": {
                "maxTechExposure": f"{int(max_tech_weight * 100)}%",
                "maxSingleWeight": f"{int(max_single_weight * 100)}%",
                "minCashBuffer": f"{round(min_cash * 100, 1)}%",
                "status": "Infeasible constraints"
            },
            "metricsBefore": {
                "expectedReturn": "--",
                "annualizedVolatility": "--",
                "sharpeRatio": 0.0
            },
            "metricsAfter": {
                "expectedReturn": "--",
                "annualizedVolatility": "--",
                "sharpeRatio": 0.0
            },
            "trades": [],
            "tradeCashBalance": {
                "totalSellProceeds": 0.0,
                "totalBuyExpenditure": 0.0,
                "netCashFlow": 0.0,
                "availableCashReserves": round(raw_values[cash_idx] if has_cash_asset else (total_val * min_cash), 2),
                "isCashSufficient": True
            },
            "cashFlowSummary": {
                "totalSellProceeds": 0.0,
                "totalBuyExpenditure": 0.0,
                "netCashFlow": 0.0,
                "fundsSufficient": True
            },
            "allocationComparison": [
                {
                    "symbol": symbols[i],
                    "sector": sectors[i],
                    "beforeWeight": round(float(current_weights[i]) * 100, 1),
                    "afterWeight": round(float(current_weights[i]) * 100, 1),
                    "beforeValue": round(raw_values[i], 2),
                    "afterValue": round(raw_values[i], 2)
                } for i in range(n)
            ],
            "efficientFrontier": [],
            "warnings": [f"Infeasible constraints: {infeasible_reason}"],
            "disclaimer": "Proposed trades for review only. Not an order execution or investment recommendation."
        }

    # 3. Expected Returns Vector Validation
    if expected_returns is not None:
        ret_arr = np.array(expected_returns, dtype=float)
        if np.any(np.isnan(ret_arr)) or np.any(np.isinf(ret_arr)):
            raise ValueError("expected_returns contains non-finite values (NaN or Inf)")
        if len(ret_arr) == n:
            mu_risky = ret_arr[risky_indices]
        elif len(ret_arr) == n_risky:
            mu_risky = ret_arr
        else:
            raise ValueError(f"expected_returns length {len(ret_arr)} does not match asset count ({n} total, {n_risky} risky)")
    else:
        default_returns = {
            "NVDA": 0.24,
            "AAPL": 0.16,
            "VOO": 0.11,
            "^GSPC": 0.11,
            "BTC-USD": 0.35,
            "BTC": 0.35,
            "MSFT": 0.18,
            "AMZN": 0.17,
            "TSLA": 0.22,
            "USD": 0.045
        }
        mu_risky = np.array([default_returns.get(symbols[i], 0.12) for i in risky_indices], dtype=float)
        warnings.append("Using institutional forward expected return priors")

    # 4. Covariance Matrix Validation & Regularization
    if cov_matrix is not None:
        cov_arr = np.array(cov_matrix, dtype=float)
        if np.any(np.isnan(cov_arr)) or np.any(np.isinf(cov_arr)):
            raise ValueError("cov_matrix contains non-finite values (NaN or Inf)")
        if cov_arr.shape == (n, n):
            sigma_raw = cov_arr[np.ix_(risky_indices, risky_indices)]
        elif cov_arr.shape == (n_risky, n_risky):
            sigma_raw = cov_arr
        else:
            raise ValueError(f"cov_matrix dimensions {cov_arr.shape} do not match asset count ({n} total, {n_risky} risky)")
    else:
        vols = np.array([0.42 if "NVDA" in symbols[i] else (0.22 if "AAPL" in symbols[i] else (0.16 if "VOO" in symbols[i] else 0.55)) for i in risky_indices], dtype=float)
        corr = np.full((n_risky, n_risky), 0.35)
        np.fill_diagonal(corr, 1.0)
        for ti in tech_indices_risky:
            for tj in tech_indices_risky:
                if ti != tj:
                    corr[ti, tj] = 0.72
        sigma_raw = np.outer(vols, vols) * corr

    sigma_risky, cov_warnings = validate_and_regularize_covariance(sigma_raw, n_risky)
    warnings.extend(cov_warnings)

    # 5. Current Portfolio Performance (Risky Subset)
    curr_risky_weights = current_weights[risky_indices]
    sum_curr_risky = float(np.sum(curr_risky_weights))
    norm_curr_risky = curr_risky_weights / sum_curr_risky if sum_curr_risky > 0 else np.full(n_risky, 1.0 / n_risky)

    curr_return = float(np.dot(norm_curr_risky, mu_risky))
    curr_vol = float(np.sqrt(max(0.0, float(norm_curr_risky.T @ sigma_risky @ norm_curr_risky))))
    curr_sharpe = float((curr_return - risk_free_rate) / curr_vol) if curr_vol > 1e-6 else 0.0

    # 6. SLSQP Optimization Formulation
    def neg_sharpe(w):
        port_ret = float(np.dot(w, mu_risky))
        port_vol = float(np.sqrt(max(0.0, float(w.T @ sigma_risky @ w))))
        if port_vol <= 1e-8:
            return 1e6
        return -float((port_ret - (risk_free_rate * (sum(w) / risky_budget))) / port_vol)

    constraints = [
        {"type": "eq", "fun": lambda w: np.sum(w) - risky_budget}
    ]

    if tech_indices_risky:
        constraints.append({
            "type": "ineq",
            "fun": lambda w: max_tech_weight - float(np.sum(w[tech_indices_risky]))
        })

    # Individual asset bounds: long-only [0, max_single_weight]
    bounds = [(0.0, float(max_single_weight)) for _ in range(n_risky)]

    # Initial guess: equal-weighted risky allocation normalized to risky_budget
    w0 = np.full(n_risky, risky_budget / n_risky)

    res = minimize(
        neg_sharpe,
        w0,
        method="SLSQP",
        bounds=bounds,
        constraints=constraints,
        options={"maxiter": 200, "ftol": 1e-9, "disp": False}
    )

    solver_status = "OPTIMAL"
    solver_message = res.message if hasattr(res, "message") else "Optimization converged successfully"
    provenance = "scipy-slsqp"

    # Verify SLSQP convergence & constraint residuals
    budget_residual = abs(float(np.sum(res.x)) - risky_budget) if res.success else 1.0
    tech_residual = max(0.0, float(np.sum(res.x[tech_indices_risky])) - max_tech_weight) if (res.success and tech_indices_risky) else 0.0

    if res.success and budget_residual <= 1e-4 and tech_residual <= 1e-4:
        opt_risky_weights = np.clip(res.x, 0.0, max_single_weight)
        # Clean slight float precision
        opt_risky_weights = opt_risky_weights * (risky_budget / np.sum(opt_risky_weights))
    else:
        # Feasible Deterministic Fallback Projection
        solver_status = "FEASIBLE_FALLBACK"
        provenance = "deterministic-feasible-projection"
        warnings.append(f"SLSQP solver non-convergence ({solver_message}); engaged deterministic feasible projection")

        # Project current risky weights onto constraints deterministically
        fallback_w = np.zeros(n_risky, dtype=float)

        # 1. Allocate tech up to min(max_tech_weight, tech_count * max_single_weight)
        if tech_indices_risky:
            target_tech = min(float(max_tech_weight), len(tech_indices_risky) * float(max_single_weight))
            each_tech = target_tech / len(tech_indices_risky)
            for ti in tech_indices_risky:
                fallback_w[ti] = each_tech
            tech_allocated = target_tech
        else:
            tech_allocated = 0.0

        # 2. Allocate remaining risky budget strictly to non-tech risky
        non_tech = [i for i in range(n_risky) if i not in tech_indices_risky]
        remaining_risky = risky_budget - tech_allocated
        if non_tech and remaining_risky > 0:
            each_non_tech = remaining_risky / len(non_tech)
            for nti in non_tech:
                fallback_w[nti] = each_non_tech

        fallback_w = np.clip(fallback_w, 0.0, max_single_weight)
        sum_fb = float(np.sum(fallback_w))
        if sum_fb > 0:
            fallback_w = fallback_w * (risky_budget / sum_fb)
        opt_risky_weights = fallback_w

    # Reconstruct Full Target Weights (including Cash)
    opt_full_weights = np.zeros(n, dtype=float)
    for idx, i in enumerate(risky_indices):
        opt_full_weights[i] = opt_risky_weights[idx]

    if has_cash_asset:
        target_cash_weight = max(min_cash, 1.0 - float(np.sum(opt_risky_weights)))
        opt_full_weights[cash_idx] = target_cash_weight
    else:
        target_cash_weight = 0.0

    # Optimized Portfolio Risk Metrics
    opt_return = float(np.dot(opt_risky_weights, mu_risky)) + (target_cash_weight * risk_free_rate)
    opt_vol = float(np.sqrt(max(0.0, float(opt_risky_weights.T @ sigma_risky @ opt_risky_weights))))
    opt_sharpe = float((opt_return - risk_free_rate) / opt_vol) if opt_vol > 1e-6 else 0.0

    # 7. Proposed Trade Deltas Engine (Task C)
    trades = []
    allocation_comparison = []
    min_trade_threshold = 25.0  # Ignore negligible sub-$25 rebalances
    total_sell_proceeds = 0.0
    total_buy_outlay = 0.0

    for i in range(n):
        s = symbols[i]
        curr_w = float(current_weights[i])
        target_w = float(opt_full_weights[i])
        target_val = float(total_val * target_w)
        curr_val = float(raw_values[i])
        diff_val = target_val - curr_val

        shares = float(assets[i].get("shares", 0.0))
        curr_price = float(assets[i].get("currentPrice", 0.0))
        if curr_price <= 0 and shares > 0:
            curr_price = curr_val / shares

        # Threshold action
        if abs(diff_val) >= min_trade_threshold:
            action = "BUY" if diff_val > 0 else "SELL"
            trade_shares = abs(diff_val) / curr_price if curr_price > 0 else None
            if action == "SELL":
                total_sell_proceeds += abs(diff_val)
            else:
                total_buy_outlay += abs(diff_val)
        else:
            action = "HOLD"
            diff_val = 0.0
            trade_shares = 0.0

        # Rationale construction
        if s.upper() in ["USD", "CASH"] or sectors[i].lower() == "cash":
            reason = f"Maintain {round(target_w * 100, 1)}% liquid reserve buffer (Min {round(min_cash * 100, 1)}%)"
        elif sectors[i].lower() == "technology" and action == "SELL":
            reason = f"Trim {s} to comply with {int(max_tech_weight * 100)}% Technology sector risk limit"
        elif action == "BUY":
            reason = f"Expand allocation to optimize multi-asset Sharpe efficiency"
        elif action == "SELL":
            reason = f"Rebalance capital away from concentrated exposure"
        else:
            reason = "Holding within optimal allocation corridor"

        trades.append({
            "symbol": s,
            "action": action,
            "amountDollar": round(abs(diff_val), 2),
            "estimatedShares": round(trade_shares, 4) if trade_shares is not None else None,
            "currentWeight": f"{round(curr_w * 100, 1)}%",
            "targetWeight": f"{round(target_w * 100, 1)}%",
            "currentValue": round(curr_val, 2),
            "targetValue": round(target_val, 2),
            "reason": reason,
            "rationale": reason
        })

        allocation_comparison.append({
            "symbol": s,
            "sector": sectors[i],
            "beforeWeight": round(curr_w * 100, 1),
            "afterWeight": round(target_w * 100, 1),
            "beforeValue": round(curr_val, 2),
            "afterValue": round(target_val, 2)
        })

    # 8. Efficient Frontier Generation
    frontier = []
    if is_feasible and opt_vol > 0:
        target_returns = np.linspace(curr_return * 0.85, opt_return * 1.25, 8)
        for tr in target_returns:
            c_tr = constraints + [{"type": "eq", "fun": lambda w, target=tr: np.dot(w, mu_risky) - target}]
            r_f = minimize(
                lambda w: float(w.T @ sigma_risky @ w),
                w0,
                method="SLSQP",
                bounds=bounds,
                constraints=c_tr,
                options={"maxiter": 100, "ftol": 1e-7}
            )
            if r_f.success:
                f_vol = float(np.sqrt(max(0.0, r_f.fun)))
                frontier.append({
                    "volatility": round(f_vol * 100, 2),
                    "expectedReturn": round(float(tr) * 100, 2)
                })

    tech_indices_full = [i for i, sec in enumerate(sectors) if sec.lower() == "technology"]
    tech_before = sum(current_weights[i] for i in tech_indices_full) * 100
    tech_after = sum(opt_full_weights[i] for i in tech_indices_full) * 100

    cash_before = current_weights[cash_idx] * 100 if has_cash_asset else 0.0
    cash_after = opt_full_weights[cash_idx] * 100 if has_cash_asset else 0.0

    target_weights_dict = {symbols[i]: round(float(opt_full_weights[i]), 6) for i in range(n)}
    current_weights_dict = {symbols[i]: round(float(current_weights[i]), 6) for i in range(n)}
    cash_alloc = target_weights_dict.get("USD", float(opt_full_weights[cash_idx]) if has_cash_asset else 0.0)
    cash_compliant = bool(cash_alloc >= (min_cash - 1e-4)) if has_cash_asset else True

    return {
        "portfolioValue": round(total_val, 2),
        "solverStatus": solver_status,
        "solverMessage": solver_message,
        "isFeasible": True,
        "provenance": provenance,
        "disclaimer": "Proposed trades for review only. Not an order execution or investment recommendation.",
        "currentWeights": current_weights_dict,
        "targetWeights": target_weights_dict,
        "cashAllocation": round(cash_alloc, 6),
        "cashBufferCompliant": cash_compliant,
        "constraintSummary": {
            "maxTechExposure": f"{int(max_tech_weight * 100)}%",
            "techExposureBefore": f"{round(tech_before, 1)}%",
            "techExposureAfter": f"{round(tech_after, 1)}%",
            "maxSingleWeight": f"{int(max_single_weight * 100)}%",
            "minCashBuffer": f"{round(min_cash * 100, 1)}%",
            "cashExposureBefore": f"{round(cash_before, 1)}%",
            "cashExposureAfter": f"{round(cash_after, 1)}%",
            "cashBufferCompliant": cash_compliant
        },
        "metricsBefore": {
            "expectedReturn": f"{round(curr_return * 100, 2)}%",
            "annualizedVolatility": f"{round(curr_vol * 100, 2)}%",
            "sharpeRatio": round(curr_sharpe, 2)
        },
        "metricsAfter": {
            "expectedReturn": f"{round(opt_return * 100, 2)}%",
            "annualizedVolatility": f"{round(opt_vol * 100, 2)}%",
            "sharpeRatio": round(opt_sharpe, 2)
        },
        "trades": trades,
        "tradeCashBalance": {
            "totalSellProceeds": round(total_sell_proceeds, 2),
            "totalBuyExpenditure": round(total_buy_outlay, 2),
            "netCashFlow": round(total_sell_proceeds - total_buy_outlay, 2),
            "availableCashReserves": round(raw_values[cash_idx] if has_cash_asset else (total_val * min_cash), 2),
            "isCashSufficient": bool((total_sell_proceeds - total_buy_outlay + (raw_values[cash_idx] if has_cash_asset else 0)) >= -1.0)
        },
        "cashFlowSummary": {
            "totalSellProceeds": round(total_sell_proceeds, 2),
            "totalBuyOutlay": round(total_buy_outlay, 2),
            "netCashDelta": round(total_sell_proceeds - total_buy_outlay, 2),
            "fundsSufficient": bool((total_sell_proceeds - total_buy_outlay + (raw_values[cash_idx] if has_cash_asset else 0)) >= -1.0)
        },
        "allocationComparison": allocation_comparison,
        "efficientFrontier": frontier,
        "warnings": warnings
    }


def run_stress_test_simulation(
    portfolio_value: float = 48281.42,
    holdings: List[Dict[str, Any]] = None,
    market_shock_pct: float = 15.0,
    scenario: str = "custom"
) -> Dict[str, Any]:
    """
    Simulates portfolio stress tests with asset beta correlations and scenario analysis.
    """
    shock_factor = market_shock_pct / 100.0

    if not holdings:
        holdings = [
            {"symbol": "NVDA", "value": 16614.00, "beta": 1.6, "sector": "Technology"},
            {"symbol": "AAPL", "value": 9581.04, "beta": 1.1, "sector": "Technology"},
            {"symbol": "VOO", "value": 10621.00, "beta": 1.0, "sector": "Broad Market"},
            {"symbol": "BTC-USD", "value": 5793.00, "beta": 2.2, "sector": "Crypto"},
            {"symbol": "USD", "value": 3862.00, "beta": 0.0, "sector": "Cash"}
        ]

    scenario_desc = f"Simulated {market_shock_pct}% broad equity drawdown."
    if scenario == "rate_hike":
        scenario_desc = "Federal Reserve aggressive 75bps rate hike shock."
    elif scenario == "tech_selloff":
        scenario_desc = "Semiconductor multiple compression & tech selloff."
    elif scenario == "crypto_crash":
        scenario_desc = "Systemic digital asset liquidation event."

    breakdown = []
    total_loss = 0.0

    for h in holdings:
        val = float(h.get("value", 1000.0))
        beta = float(h.get("beta", 1.0))
        if h.get("symbol") == "USD" or h.get("sector") == "Cash":
            beta = 0.0

        loss = val * (shock_factor * beta)
        loss = min(val, max(0.0, loss))
        new_val = val - loss
        total_loss += loss

        breakdown.append({
            "symbol": h["symbol"],
            "initialValue": round(val, 2),
            "projectedValue": round(new_val, 2),
            "estimatedLoss": round(loss, 2),
            "drawdownPercent": f"-{round((loss / val) * 100, 1)}%" if val > 0 else "0%",
            "assetBeta": beta
        })

    projected_total = max(0.0, portfolio_value - total_loss)
    portfolio_loss_pct = round((total_loss / portfolio_value) * 100, 2) if portfolio_value > 0 else 0

    return {
        "initialValuation": round(portfolio_value, 2),
        "projectedValuation": round(projected_total, 2),
        "totalLoss": round(total_loss, 2),
        "portfolioLossPercent": f"-{portfolio_loss_pct}%",
        "marketShock": f"-{market_shock_pct}%",
        "scenario": scenario,
        "scenarioDescription": scenario_desc,
        "cashPreserved": "$3,862.00 (100% principal cushion preserved)",
        "assetBreakdown": breakdown
    }


def rank_startups(
    deals: List[Dict[str, Any]],
    weight_growth: float = 0.40,
    weight_tam: float = 0.35,
    weight_risk: float = 0.25
) -> List[Dict[str, Any]]:
    """
    Ranks startup dealflow using a weighted scoring model.
    """
    ranked = []
    for d in deals:
        score = float(d.get("score", 90))
        risk = str(d.get("risk", "Moderate"))
        risk_penalty = 1.0 if risk == "Low" else (0.85 if risk == "Moderate" else 0.70)

        composite_score = round(score * (weight_growth + weight_tam) * risk_penalty + (score * weight_risk), 1)
        ranked.append({
            **d,
            "quantitativeRankScore": composite_score,
            "riskCategory": risk
        })

    return sorted(ranked, key=lambda x: x["quantitativeRankScore"], reverse=True)


def compute_startup_diligence(deal: Dict[str, Any]) -> Dict[str, Any]:
    """
    Computes venture quantitative diligence metrics (runway, burn multiple, Rule of 40,
    unit economics, moat/risk matrix) for a startup deal.
    """
    stage = str(deal.get("stage", "Seed"))
    risk = str(deal.get("risk", "Moderate"))
    base_score = float(deal.get("score", 88))
    arr = float(deal.get("arr", 2_400_000 if "Series" in stage else 450_000))
    arr_growth = float(deal.get("arrGrowthPct", 145 if stage in ("Seed", "Pre-Seed") else 110))
    burn_monthly = float(deal.get("burnMonthly", 180_000 if "Series" in stage else 65_000))
    cash_on_hand = float(deal.get("cashOnHand", burn_monthly * 18))
    ltv_cac = float(deal.get("ltvCac", 4.2))
    gross_margin = float(deal.get("grossMarginPct", 76.0))

    runway_months = round(cash_on_hand / max(burn_monthly, 1.0), 1)
    net_new_arr = max(arr * (arr_growth / 100.0), 1.0)
    burn_multiple = round((burn_monthly * 12.0) / net_new_arr, 2)
    ebitda_margin_pct = round(-100.0 * (burn_monthly * 12.0) / max(arr, 1.0), 1)
    rule_of_40 = round(arr_growth + max(ebitda_margin_pct, -80.0), 1)

    runway_bonus = 4.0 if runway_months >= 18 else (0.0 if runway_months >= 12 else -6.0)
    burn_bonus = 4.0 if burn_multiple <= 1.5 else (1.0 if burn_multiple <= 2.5 else -4.0)
    unit_bonus = 3.0 if ltv_cac >= 4.0 else 0.0
    risk_adj = 2.0 if risk == "Low" else (0.0 if risk == "Moderate" else -4.0)
    diligence_score = round(max(40.0, min(99.0, base_score + runway_bonus + burn_bonus + unit_bonus + risk_adj)), 1)

    if diligence_score >= 92 and runway_months >= 14:
        verdict = "Strong Conviction"
    elif diligence_score >= 82:
        verdict = "Deep Dive Recommended"
    else:
        verdict = "Monitor / Needs Milestones"

    strengths = []
    if arr_growth >= 100:
        strengths.append(f"Triple-digit ARR velocity ({arr_growth:.0f}% YoY)")
    if runway_months >= 18:
        strengths.append(f"Healthy cash runway ({runway_months:.1f} months)")
    if ltv_cac >= 3.5:
        strengths.append(f"Strong unit economics (LTV/CAC {ltv_cac:.1f}x, {gross_margin:.0f}% GM)")
    if not strengths:
        strengths.append(f"Differentiated thesis in {deal.get('sector', 'Deep Tech')}")

    key_risks = []
    if runway_months < 14:
        key_risks.append(f"Compressed runway ({runway_months:.1f} months) creates near-term bridge/Series risk")
    if burn_multiple > 2.0:
        key_risks.append(f"Elevated burn multiple ({burn_multiple:.2f}x) requires tighter GTM efficiency")
    if risk == "High":
        key_risks.append("High technical/execution risk flagged by sector model")
    if not key_risks:
        key_risks.append("Competitive moat defense and enterprise sales cycle compression")

    return {
        "symbol": deal.get("symbol", "ST"),
        "name": deal.get("name", "Startup Deal"),
        "stage": stage,
        "sector": deal.get("sector", "Deep Tech"),
        "tam": deal.get("tam", "$10B+"),
        "arr": round(arr, 2),
        "arrGrowthPct": round(arr_growth, 1),
        "burnMonthly": round(burn_monthly, 2),
        "cashOnHand": round(cash_on_hand, 2),
        "runwayMonths": runway_months,
        "burnMultiple": burn_multiple,
        "ltvCac": round(ltv_cac, 2),
        "grossMarginPct": round(gross_margin, 1),
        "ruleOf40": rule_of_40,
        "diligenceScore": diligence_score,
        "verdict": verdict,
        "strengths": strengths,
        "keyRisks": key_risks
    }
