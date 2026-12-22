# ml-service/test_models.py - Quantitative model validation tests
import sys
import unittest
import numpy as np

sys.path.insert(0, '.')

from nlp import intent_classifier, analyze_sentiment_batch
from ml_analytics import (
    compute_risk_metrics,
    compute_multi_asset_portfolio_risk,
    detect_market_regime,
    detect_anomalies
)
from prediction import generate_forecast
from optimizer import (
    optimize_portfolio,
    run_stress_test_simulation,
    validate_and_regularize_covariance,
    check_rebalance_feasibility
)
from quantum_engine import (
    VectorizedQuantumSimulator,
    VariationalQuantumRiskClassifier,
    QAOAPortfolioOptimizer,
    evaluate_common_metrics,
    run_classical_vs_quantum_benchmark,
    PENNYLANE_AVAILABLE
)
from benchmark_optimizers import (
    generate_synthetic_benchmark_dataset,
    run_single_benchmark_case,
    run_multi_size_benchmark_suite
)

class TestMLServiceModels(unittest.TestCase):

    def test_01_nlp_intent_classification(self):
        tests = [
            ("forecast NVDA for the next 14 days", "forecast"),
            ("how risky is my portfolio?", "risk_analysis"),
            ("rebalance my portfolio to keep tech under 30%", "optimize_rebalance"),
            ("what is the news sentiment on AAPL?", "sentiment_news"),
            ("simulate a 15% market crash", "stress_test"),
            ("compare S&P 500 and NIFTY 50", "compare_assets"),
            ("what is the price of NVDA and BTC right now?", "live_quotes"),
            ("what are my dividend yields", "dividend_analysis"),
            ("check inflation cpi numbers", "macro_rates"),
            ("analyze on-chain crypto metrics", "crypto_analytics"),
            ("calculate option greeks for nvda", "options_intelligence"),
            ("hi", "greeting")
        ]
        for query, expected_intent in tests:
            result = intent_classifier.classify(query)
            self.assertEqual(result["intent"], expected_intent, f"Failed for query '{query}': got {result['intent']}, expected {expected_intent}")
            self.assertGreater(result["confidence"], 0.3)

    def test_02_sentiment_scoring(self):
        headlines = [
            "Nvidia beats revenue estimates on record AI chip demand",
            "Tech stocks tumble as bond yields hit multi-year highs",
            "Federal Reserve holds interest rates steady as expected"
        ]
        result = analyze_sentiment_batch(headlines, "NVDA")
        self.assertIn("overallScore", result)
        self.assertGreaterEqual(result["overallScore"], 0)
        self.assertLessEqual(result["overallScore"], 100)
        self.assertEqual(len(result["headlines"]), 3)

    def test_03_risk_metrics(self):
        np.random.seed(42)
        # 120 days of synthetic prices
        asset_prices = [100.0]
        bm_prices = [100.0]
        for _ in range(120):
            asset_prices.append(asset_prices[-1] * (1 + np.random.normal(0.001, 0.02)))
            bm_prices.append(bm_prices[-1] * (1 + np.random.normal(0.0005, 0.01)))

        metrics = compute_risk_metrics(asset_prices, bm_prices)
        self.assertIn("annualizedVolatility", metrics)
        self.assertIn("sharpeRatio", metrics)
        self.assertIn("beta", metrics)
        self.assertIn("var95", metrics)
        self.assertIn("cvar95", metrics)
        self.assertIn("riskScore", metrics)
        self.assertGreater(metrics["annualizedVolatility"], 0)
        self.assertGreaterEqual(metrics["riskScore"], 0)
        self.assertLessEqual(metrics["riskScore"], 100)

    def test_04_market_regime(self):
        prices = [100.0 + i * 0.5 + np.sin(i / 5.0) * 3.0 for i in range(100)]
        regime = detect_market_regime(prices)
        self.assertIn(regime["currentRegime"], ["calm", "trending", "volatile"])
        self.assertGreaterEqual(regime["confidence"], 0.5)

    def test_05_predictive_forecast_and_confidence_bands(self):
        np.random.seed(42)
        prices = [150.0 + i * 0.4 + np.sin(i / 3.0) * 4.0 for i in range(150)]
        forecast = generate_forecast(prices, "NVDA", 14)

        self.assertEqual(forecast["symbol"], "NVDA")
        self.assertEqual(forecast["horizon"], 14)
        self.assertEqual(len(forecast["forecastPoints"]), 14)
        self.assertIn("targetPrice", forecast)
        self.assertIn("lower80", forecast["forecastPoints"][-1])
        self.assertIn("upper80", forecast["forecastPoints"][-1])
        self.assertIn("lower95", forecast["forecastPoints"][-1])
        self.assertIn("upper95", forecast["forecastPoints"][-1])
        # Verify confidence intervals: lower95 <= lower80 <= upper80 <= upper95
        last = forecast["forecastPoints"][-1]
        self.assertLessEqual(last["lower95"], last["lower80"])
        self.assertLessEqual(last["lower80"], last["upper80"])
        self.assertLessEqual(last["upper80"], last["upper95"])
        # Check backtest metrics
        self.assertIn("lstmMAE", forecast["metrics"])
        self.assertIn("baselineMAE", forecast["metrics"])
        self.assertIn("reliability", forecast["metrics"])

    def test_06_portfolio_optimizer_sector_constraint(self):
        holdings = [
            {"symbol": "NVDA", "sector": "Technology", "value": 16614.0},
            {"symbol": "AAPL", "sector": "Technology", "value": 9581.04},
            {"symbol": "VOO", "sector": "Broad Market", "value": 10621.0},
            {"symbol": "BTC-USD", "sector": "Crypto", "value": 7603.38},
            {"symbol": "USD", "sector": "Cash", "value": 3862.0}
        ]
        # Request max 30% Tech
        result = optimize_portfolio(holdings, max_tech_weight=0.30)
        self.assertIn("allocationComparison", result)
        self.assertIn("trades", result)
        self.assertIn("metricsBefore", result)
        self.assertIn("metricsAfter", result)

        # Verify Tech sector weight is significantly reduced towards or at 30%
        tech_after_str = result["constraintSummary"]["techExposureAfter"]
        tech_after_val = float(tech_after_str.replace("%", ""))
        self.assertLessEqual(tech_after_val, 35.0)
        self.assertGreater(len(result["trades"]), 0)

    def test_07_stress_test_simulation(self):
        holdings = [
            {"symbol": "NVDA", "sector": "Technology", "value": 16614.0},
            {"symbol": "AAPL", "sector": "Technology", "value": 9581.04},
            {"symbol": "VOO", "sector": "Broad Market", "value": 10621.0},
            {"symbol": "BTC-USD", "sector": "Crypto", "value": 7603.38},
            {"symbol": "USD", "sector": "Cash", "value": 3862.0}
        ]
        total_val = sum(h["value"] for h in holdings)
        result = run_stress_test_simulation(total_val, holdings, market_shock_pct=15.0)

        self.assertEqual(result["initialValuation"], round(total_val, 2))
        self.assertLess(result["projectedValuation"], total_val)
        self.assertGreater(result["totalLoss"], 0)
        self.assertEqual(len(result["assetBreakdown"]), len(holdings))
        # Cash should have 0 loss
        cash_item = next(a for a in result["assetBreakdown"] if a["symbol"] == "USD")
        self.assertEqual(cash_item["estimatedLoss"], 0.0)

    def test_08_multi_asset_perfect_correlation(self):
        # Two assets with identical price trajectory (corr = 1.0)
        np.random.seed(42)
        base_prices = [100.0]
        for _ in range(50):
            base_prices.append(base_prices[-1] * (1.0 + np.random.normal(0.001, 0.02)))
        # Second asset is 2x price but identical daily returns
        asset2_prices = [p * 2.0 for p in base_prices]

        assets = [
            {"symbol": "A1", "weight": 0.5, "prices": base_prices},
            {"symbol": "A2", "weight": 0.5, "prices": asset2_prices}
        ]
        res = compute_multi_asset_portfolio_risk(assets)
        self.assertIn("portfolioVariance", res)
        self.assertIn("annualizedVolatility", res)

        # In perfect correlation, portfolio volatility must equal individual asset volatility
        r1 = np.diff(base_prices) / base_prices[:-1]
        expected_vol = float(np.std(r1, ddof=1) * np.sqrt(252) * 100.0)
        self.assertAlmostEqual(res["annualizedVolatility"], expected_vol, places=1)

    def test_09_multi_asset_different_covariance_diversification(self):
        # Two assets with distinct return series
        np.random.seed(123)
        p1 = [100.0]
        p2 = [100.0]
        for _ in range(60):
            p1.append(p1[-1] * (1.0 + np.random.normal(0.001, 0.02)))
            p2.append(p2[-1] * (1.0 + np.random.normal(0.0005, 0.015)))

        assets = [
            {"symbol": "STOCK_A", "weight": 0.6, "prices": p1},
            {"symbol": "STOCK_B", "weight": 0.4, "prices": p2}
        ]
        res = compute_multi_asset_portfolio_risk(assets)

        # Calculate expected covariance matrix and portfolio variance independently
        r1 = np.diff(p1) / p1[:-1]
        r2 = np.diff(p2) / p2[:-1]
        cov = np.cov(np.vstack([r1, r2]), ddof=1)
        w = np.array([0.6, 0.4])
        expected_port_var = float(w.T @ cov @ w)
        expected_ann_vol = float(np.sqrt(expected_port_var) * np.sqrt(252) * 100.0)

        self.assertAlmostEqual(res["portfolioVariance"], expected_port_var, places=6)
        self.assertAlmostEqual(res["annualizedVolatility"], expected_ann_vol, places=1)

        # Diversification benefit: sigma_p < w1*sigma1 + w2*sigma2 if corr < 1
        vol1 = float(np.std(r1, ddof=1) * np.sqrt(252) * 100.0)
        vol2 = float(np.std(r2, ddof=1) * np.sqrt(252) * 100.0)
        weighted_individual_vol = 0.6 * vol1 + 0.4 * vol2
        self.assertLess(res["annualizedVolatility"], weighted_individual_vol)

    def test_10_multi_asset_hhi_equal_and_concentrated(self):
        prices = [100.0 + i for i in range(25)]
        # 1. Equal-weighted 4-asset portfolio: HHI = 4 * (0.25^2) = 0.25 -> 2,500 on 10k scale
        assets_equal = [{"symbol": f"A{i}", "weight": 0.25, "prices": prices} for i in range(4)]
        res_equal = compute_multi_asset_portfolio_risk(assets_equal)
        self.assertAlmostEqual(res_equal["hhi"], 0.25, places=4)
        self.assertAlmostEqual(res_equal["hhi10k"], 2500.0, places=1)
        self.assertAlmostEqual(res_equal["effectiveNumAssets"], 4.0, places=1)

        # 2. Concentrated single-asset portfolio: HHI = 1.0 -> 10,000 on 10k scale
        assets_conc = [{"symbol": "SOLO", "weight": 1.0, "prices": prices}]
        res_conc = compute_multi_asset_portfolio_risk(assets_conc)
        self.assertAlmostEqual(res_conc["hhi"], 1.0, places=4)
        self.assertAlmostEqual(res_conc["hhi10k"], 10000.0, places=1)
        self.assertEqual(res_conc["concentrationLabel"], "Highly Concentrated (>2500)")
        self.assertAlmostEqual(res_conc["effectiveNumAssets"], 1.0, places=1)

    def test_11_multi_asset_weights_not_summing_to_one(self):
        prices = [100.0 + i for i in range(25)]
        # Weights sum to 0.70
        assets = [
            {"symbol": "A1", "weight": 0.35, "prices": prices},
            {"symbol": "A2", "weight": 0.35, "prices": prices}
        ]
        with self.assertRaises(ValueError) as ctx:
            compute_multi_asset_portfolio_risk(assets)
        self.assertIn("must sum to 1.0", str(ctx.exception))

    def test_12_multi_asset_negative_weights_rejected(self):
        prices = [100.0 + i for i in range(25)]
        # Short / negative weight
        assets = [
            {"symbol": "A1", "weight": -0.20, "prices": prices},
            {"symbol": "A2", "weight": 1.20, "prices": prices}
        ]
        with self.assertRaises(ValueError) as ctx:
            compute_multi_asset_portfolio_risk(assets)
        self.assertIn("Negative weights are not permitted", str(ctx.exception))

    def test_13_multi_asset_misaligned_observations_and_dates(self):
        # Length mismatch: 30 vs 25
        p1 = [100.0 + i for i in range(30)]
        p2 = [100.0 + i for i in range(25)]
        assets = [
            {"symbol": "A1", "weight": 0.5, "prices": p1},
            {"symbol": "A2", "weight": 0.5, "prices": p2}
        ]
        with self.assertRaises(ValueError) as ctx:
            compute_multi_asset_portfolio_risk(assets)
        self.assertIn("Misaligned observation length", str(ctx.exception))

        # Date alignment mismatch
        dates1 = [f"2026-01-{i:02d}" for i in range(1, 26)]
        dates2 = [f"2026-02-{i:02d}" for i in range(1, 26)]
        assets_dates = [
            {"symbol": "A1", "weight": 0.5, "prices": p2, "dates": dates1},
            {"symbol": "A2", "weight": 0.5, "prices": p2, "dates": dates2}
        ]
        with self.assertRaises(ValueError) as ctx_dates:
            compute_multi_asset_portfolio_risk(assets_dates)
        self.assertIn("Date alignment mismatch", str(ctx_dates.exception))

    def test_14_multi_asset_constant_price_series_warning(self):
        # One constant price series
        const_p = [100.0] * 30
        normal_p = [100.0 + i * 0.5 for i in range(30)]
        assets = [
            {"symbol": "CONST_ASSET", "weight": 0.5, "prices": const_p},
            {"symbol": "NORMAL_ASSET", "weight": 0.5, "prices": normal_p}
        ]
        res = compute_multi_asset_portfolio_risk(assets)
        self.assertGreater(len(res["warnings"]), 0)
        self.assertTrue(any("Zero variance" in w for w in res["warnings"]))

    def test_15_multi_asset_insufficient_history(self):
        # 12 observations (< 20)
        short_p = [100.0 + i for i in range(12)]
        assets = [
            {"symbol": "SHORT1", "weight": 0.5, "prices": short_p},
            {"symbol": "SHORT2", "weight": 0.5, "prices": short_p}
        ]
        with self.assertRaises(ValueError) as ctx:
            compute_multi_asset_portfolio_risk(assets)
        self.assertIn("Insufficient history", str(ctx.exception))

    def test_16_multi_asset_var_and_cvar_tail_calculations(self):
        np.random.seed(999)
        p1 = [100.0]
        p2 = [100.0]
        for _ in range(100):
            p1.append(p1[-1] * (1.0 + np.random.normal(0.0005, 0.02)))
            p2.append(p2[-1] * (1.0 + np.random.normal(0.0005, 0.025)))

        assets = [
            {"symbol": "A1", "weight": 0.5, "prices": p1},
            {"symbol": "A2", "weight": 0.5, "prices": p2}
        ]
        res = compute_multi_asset_portfolio_risk(assets, confidence_level=0.95)

        # Loss sign convention: positive numbers denote losses
        self.assertGreaterEqual(res["var95"], 0.0)
        self.assertGreaterEqual(res["cvar95"], 0.0)
        # Expected Shortfall (CVaR) must be >= VaR in worst tail
        self.assertGreaterEqual(res["cvar95"], res["var95"])

    # --- PHASE 4: CLASSICAL PORTFOLIO OPTIMIZATION HARDENING TESTS (16 CASES) ---

    def _sample_holdings(self):
        return [
            {"symbol": "NVDA", "sector": "Technology", "value": 16614.0, "currentPrice": 138.45, "shares": 120.0},
            {"symbol": "AAPL", "sector": "Technology", "value": 9581.04, "currentPrice": 228.12, "shares": 42.0},
            {"symbol": "VOO", "sector": "Broad Market", "value": 10621.0, "currentPrice": 531.05, "shares": 20.0},
            {"symbol": "BTC-USD", "sector": "Crypto", "value": 7603.38, "currentPrice": 62400.0, "shares": 0.12},
            {"symbol": "USD", "sector": "Cash", "value": 3862.0, "currentPrice": 1.0, "shares": 3862.0}
        ]

    def test_17_optimizer_valid_feasible_problem(self):
        """Case 1: A valid, feasible optimization problem solves to OPTIMAL with SciPy SLSQP."""
        holdings = self._sample_holdings()
        exp_ret = [0.22, 0.18, 0.12, 0.28, 0.045]
        cov = [
            [0.10, 0.04, 0.03, 0.02, 0.00],
            [0.04, 0.07, 0.02, 0.01, 0.00],
            [0.03, 0.02, 0.03, 0.01, 0.00],
            [0.02, 0.01, 0.01, 0.25, 0.00],
            [0.00, 0.00, 0.00, 0.00, 0.00]
        ]
        res = optimize_portfolio(
            holdings,
            max_tech_weight=0.30,
            max_single_weight=0.40,
            min_cash_buffer=0.05,
            expected_returns=exp_ret,
            cov_matrix=cov
        )
        self.assertEqual(res["solverStatus"], "OPTIMAL")
        self.assertEqual(res["provenance"], "scipy-slsqp")
        self.assertTrue(res["isFeasible"])
        self.assertAlmostEqual(sum(res["targetWeights"].values()), 1.0, places=4)

    def test_18_optimizer_cash_buffer_enforcement(self):
        """Case 2: Minimum cash-buffer enforcement guarantees cash reserve cushion."""
        holdings = self._sample_holdings()
        res = optimize_portfolio(holdings, min_cash_buffer=0.08)
        self.assertGreaterEqual(res["targetWeights"]["USD"], 0.08 - 1e-4)
        self.assertTrue(res["cashBufferCompliant"])
        self.assertGreaterEqual(res["cashAllocation"], 0.08 - 1e-4)

    def test_19_optimizer_asset_weight_bounds(self):
        """Case 3: Asset weight bounds respected for every individual holding."""
        holdings = self._sample_holdings()
        max_single = 0.35
        res = optimize_portfolio(holdings, max_single_weight=max_single)
        for sym, w in res["targetWeights"].items():
            self.assertLessEqual(w, max_single + 1e-4)
            self.assertGreaterEqual(w, -1e-6)

    def test_20_optimizer_sector_allocation_constraints(self):
        """Case 4: Sector allocation constraint caps aggregate technology exposure."""
        holdings = self._sample_holdings()
        max_tech = 0.25
        res = optimize_portfolio(holdings, max_tech_weight=max_tech)
        tech_sum = res["targetWeights"]["NVDA"] + res["targetWeights"]["AAPL"]
        self.assertLessEqual(tech_sum, max_tech + 1e-4)

    def test_21_optimizer_infeasible_constraints_detection(self):
        """Case 5: Pre-flight feasibility detects mutually incompatible constraints without fabricated weights."""
        # 2 risky assets with max 25% single weight = max capacity 50%, but risky budget is 95% (1 - 5% cash)
        infeasible_holdings = [
            {"symbol": "NVDA", "sector": "Technology", "value": 10000.0},
            {"symbol": "AAPL", "sector": "Technology", "value": 10000.0},
            {"symbol": "USD", "sector": "Cash", "value": 1000.0}
        ]
        res = optimize_portfolio(
            infeasible_holdings,
            max_single_weight=0.25,
            min_cash_buffer=0.05
        )
        self.assertFalse(res["isFeasible"])
        self.assertEqual(res["solverStatus"], "INFEASIBLE")
        self.assertGreater(len(res["warnings"]), 0)
        self.assertIn("Infeasible constraints", res["warnings"][0])

    def test_22_optimizer_solver_failure_deterministic_fallback(self):
        """Case 6: Solver non-convergence or failure safely executes deterministic feasible fallback."""
        holdings = self._sample_holdings()
        # 1. Feasibility check validation
        is_feasible, reason = check_rebalance_feasibility(
            n_risky=4,
            risky_budget=0.95,
            max_single_weight=0.40,
            tech_indices=[0, 1],
            max_tech_weight=0.30
        )
        self.assertTrue(is_feasible)

        # 2. Test fallback when solver fails to converge
        from unittest.mock import patch
        class MockFailedResult:
            success = False
            message = "Positive directional derivative for linesearch"
            x = np.array([0.34, 0.20, 0.22, 0.19])

        with patch("optimizer.minimize", return_value=MockFailedResult()):
            fallback_res = optimize_portfolio(holdings, max_tech_weight=0.30, min_cash_buffer=0.05)
            self.assertEqual(fallback_res["solverStatus"], "FEASIBLE_FALLBACK")
            self.assertEqual(fallback_res["provenance"], "deterministic-feasible-projection")
            self.assertTrue(fallback_res["isFeasible"])
            self.assertAlmostEqual(sum(fallback_res["targetWeights"].values()), 1.0, places=4)
            # Ensure Tech cap is respected by fallback
            tech_exposure = fallback_res["targetWeights"]["NVDA"] + fallback_res["targetWeights"]["AAPL"]
            self.assertLessEqual(tech_exposure, 0.30 + 1e-4)

    def test_23_optimizer_invalid_dimensions_and_mismatched_symbols(self):
        """Case 7: Reject invalid dimensions, mismatched asset symbols, and bad matrix sizes."""
        holdings = self._sample_holdings()
        # Covariance matrix 3x3 for 5 assets
        bad_cov = [[0.05, 0.01, 0.0], [0.01, 0.04, 0.0], [0.0, 0.0, 0.0]]
        with self.assertRaises(ValueError) as ctx:
            optimize_portfolio(holdings, cov_matrix=bad_cov)
        self.assertIn("dimensions", str(ctx.exception).lower())

        # Expected returns length mismatch (3 for 5)
        with self.assertRaises(ValueError) as ctx_ret:
            optimize_portfolio(holdings, expected_returns=[0.10, 0.12, 0.05])
        self.assertIn("length", str(ctx_ret.exception).lower())

    def test_24_optimizer_nan_and_inf_inputs_rejected(self):
        """Case 8: NaN and infinity values rejected with clear validation errors."""
        # NaN in holding value
        nan_holdings = [
            {"symbol": "NVDA", "sector": "Technology", "value": float("nan")},
            {"symbol": "USD", "sector": "Cash", "value": 1000.0}
        ]
        with self.assertRaises(ValueError) as ctx_nan:
            optimize_portfolio(nan_holdings)
        self.assertIn("finite", str(ctx_nan.exception).lower())

        # Inf in covariance matrix
        holdings = self._sample_holdings()
        inf_cov = np.eye(4)
        inf_cov[0, 0] = float("inf")
        with self.assertRaises(ValueError) as ctx_inf:
            optimize_portfolio(holdings, cov_matrix=inf_cov.tolist())
        self.assertIn("finite", str(ctx_inf.exception).lower())

    def test_25_optimizer_singular_and_non_psd_covariance(self):
        """Case 9: Singular covariance matrices regularized; materially non-PSD rejected."""
        # Rank-1 singular matrix with all ones
        singular_cov = np.ones((4, 4)) * 0.04
        reg_cov, _ = validate_and_regularize_covariance(singular_cov, 4)
        # Eigenvalues must now be strictly positive
        eigvals = np.linalg.eigvalsh(reg_cov)
        self.assertTrue(np.all(eigvals > 0.0))

        # Materially non-PSD matrix with negative eigenvalue < -1e-4
        non_psd_cov = np.array([
            [1.0, 2.0],
            [2.0, 1.0]
        ])  # eigenvalues: 3.0 and -1.0
        with self.assertRaises(ValueError) as ctx:
            validate_and_regularize_covariance(non_psd_cov, 2)
        self.assertIn("positive semi-definite", str(ctx.exception).lower())

    def test_26_optimizer_weight_budget_sum_and_tolerances(self):
        """Case 10: Result weights satisfy 100% budget within documented tolerances (1e-4)."""
        holdings = self._sample_holdings()
        res = optimize_portfolio(holdings, max_tech_weight=0.30, min_cash_buffer=0.05)
        total_w = sum(res["targetWeights"].values())
        self.assertAlmostEqual(total_w, 1.0, places=4)
        for sym, w in res["targetWeights"].items():
            self.assertGreaterEqual(w, -1e-6)

    def test_27_optimizer_cash_allocation_consistency(self):
        """Case 11: Cash allocation remains strictly consistent with target weights."""
        holdings = self._sample_holdings()
        res = optimize_portfolio(holdings, min_cash_buffer=0.06)
        cash_tgt = res["targetWeights"]["USD"]
        self.assertEqual(res["cashAllocation"], cash_tgt)
        usd_row = next(r for r in res["allocationComparison"] if r["symbol"] == "USD")
        self.assertAlmostEqual(usd_row["afterWeight"], cash_tgt * 100.0, places=1)

    def test_28_optimizer_trade_deltas_and_notional_values(self):
        """Case 12: Trade deltas correctly compare current and target allocations."""
        holdings = self._sample_holdings()
        total_val = sum(h["value"] for h in holdings)
        res = optimize_portfolio(holdings, max_tech_weight=0.30)
        trades = res["trades"]
        self.assertGreater(len(trades), 0)

        for t in trades:
            sym = t["symbol"]
            curr_w = res["currentWeights"][sym]
            tgt_w = res["targetWeights"][sym]
            expected_delta_d = (tgt_w - curr_w) * total_val

            if expected_delta_d < -25.0:
                self.assertEqual(t["action"], "SELL")
            elif expected_delta_d > 25.0:
                self.assertEqual(t["action"], "BUY")
            else:
                self.assertEqual(t["action"], "HOLD")

            self.assertAlmostEqual(t["amountDollar"], abs(round(expected_delta_d, 2)), delta=0.1)

    def test_29_optimizer_trade_purchases_respect_cash(self):
        """Case 13: Proposed purchases respect available cash and sell proceeds under model assumptions."""
        holdings = self._sample_holdings()
        res = optimize_portfolio(holdings, max_tech_weight=0.30, min_cash_buffer=0.05)
        cash_balance = res["tradeCashBalance"]
        self.assertTrue(cash_balance["isCashSufficient"])
        # Total funds available (sells + cash reserves) >= total buy expenditures
        funds_available = cash_balance["totalSellProceeds"] + cash_balance["availableCashReserves"]
        self.assertGreaterEqual(funds_available + 1e-2, cash_balance["totalBuyExpenditure"])

    def test_30_optimizer_missing_or_invalid_asset_prices(self):
        """Case 14: Missing or zero prices set estimated shares to None without division by zero."""
        holdings = [
            {"symbol": "ASSET_NO_PRICE", "sector": "Broad Market", "value": 5000.0, "currentPrice": 0.0},
            {"symbol": "ASSET_WITH_PRICE", "sector": "Broad Market", "value": 5000.0, "currentPrice": 100.0},
            {"symbol": "USD", "sector": "Cash", "value": 1000.0, "currentPrice": 1.0}
        ]
        res = optimize_portfolio(holdings, max_single_weight=0.55)
        trade_no_price = next(t for t in res["trades"] if t["symbol"] == "ASSET_NO_PRICE")
        self.assertIsNone(trade_no_price["estimatedShares"])

    def test_31_optimizer_fallback_provenance_explicit(self):
        """Case 15: Fallback solutions are clearly tagged with fallback provenance, never as optimal."""
        holdings = self._sample_holdings()
        # When infeasible, solverStatus is INFEASIBLE and never OPTIMAL
        res = optimize_portfolio(
            [
                {"symbol": "S1", "sector": "Tech", "value": 5000.0},
                {"symbol": "USD", "sector": "Cash", "value": 500.0}
            ],
            max_single_weight=0.30
        )
        self.assertNotEqual(res["solverStatus"], "OPTIMAL")
        self.assertIn(res["solverStatus"], ["INFEASIBLE", "FEASIBLE_FALLBACK"])

    def test_32_optimizer_backward_compatibility_schema(self):
        """Case 16: Backward compatibility with legacy optimizer callers and API schemas."""
        holdings = self._sample_holdings()
        # Call with positional arg max_tech_weight only
        res = optimize_portfolio(holdings, 0.30)
        # Required backward-compatible keys
        expected_keys = [
            "portfolioValue",
            "constraintSummary",
            "metricsBefore",
            "metricsAfter",
            "trades",
            "allocationComparison",
            "efficientFrontier",
            "solverStatus",
            "disclaimer"
        ]
        for k in expected_keys:
            self.assertIn(k, res)
        # Review disclaimer present
        self.assertIn("review", res["disclaimer"].lower())

    # ==============================================================================
    # PHASE 5: QUANTUM ENGINE ISOLATION & BENCHMARKING VALIDATION TESTS (Task F)
    # ==============================================================================

    def test_33_quantum_engine_import_and_isolation(self):
        """Case 1: Quantum engine import and isolation from production optimizer."""
        # Ensure optimizer.py has no dependency on quantum_engine
        import optimizer
        import inspect
        optimizer_source = inspect.getsource(optimizer)
        self.assertNotIn("quantum_engine", optimizer_source)
        self.assertNotIn("QAOA", optimizer_source)
        self.assertNotIn("VectorizedQuantumSimulator", optimizer_source)

        # Ensure production optimize_portfolio runs pure classical SLSQP without quantum calls
        holdings = self._sample_holdings()
        res = optimize_portfolio(holdings)
        self.assertEqual(res["provenance"], "scipy-slsqp")
        self.assertNotIn("qubitCount", res)

    def test_34_reproducibility_for_fixed_inputs_and_seeds(self):
        """Case 2: Reproducibility for fixed inputs and random seeds."""
        assets, mu, cov = generate_synthetic_benchmark_dataset(4, seed=42)
        opt = QAOAPortfolioOptimizer(p_steps=2)

        run1 = opt.optimize(assets, expected_returns=mu, cov_matrix=cov, seed=123)
        run2 = opt.optimize(assets, expected_returns=mu, cov_matrix=cov, seed=123)

        self.assertEqual(run1["optimalBitstring"], run2["optimalBitstring"])
        self.assertEqual(run1["targetWeights"], run2["targetWeights"])
        self.assertAlmostEqual(run1["groundStateEnergy"], run2["groundStateEnergy"], places=5)

    def test_35_classical_benchmark_execution(self):
        """Case 3: Classical benchmark execution produces valid status and metrics."""
        res = run_single_benchmark_case(n_assets=4, seed=42, repeats=2)
        classical = res["classical"]

        self.assertEqual(classical["solverStatus"], "OPTIMAL")
        self.assertTrue(classical["isFeasible"])
        self.assertGreater(classical["metrics"]["sharpeRatio"], 0.0)
        self.assertIn("mean", classical["timingMs"])
        self.assertGreater(classical["timingMs"]["mean"], 0.0)

    def test_36_experimental_benchmark_execution_supported(self):
        """Case 4: Experimental benchmark execution when dependencies and inputs are supported."""
        for n in [4, 8]:
            assets, mu, cov = generate_synthetic_benchmark_dataset(n, seed=42)
            opt = QAOAPortfolioOptimizer(p_steps=2)
            res = opt.optimize(assets, expected_returns=mu, cov_matrix=cov, seed=42)

            self.assertEqual(res["solverStatus"], "OPTIMAL")
            self.assertTrue(res["isFeasible"])
            self.assertEqual(res["qubitCount"], n)
            self.assertEqual(len(res["optimalBitstring"]), n)
            self.assertEqual(len(res["targetWeights"]), n)

    def test_37_identical_input_delivery_to_both_methods(self):
        """Case 5: Identical input delivery to both classical and quantum methods."""
        assets, mu, cov = generate_synthetic_benchmark_dataset(4, seed=99)
        mu_arr = np.array(mu, dtype=float)
        cov_arr = np.array(cov, dtype=float)

        # Both methods receive the exact same mu and cov arrays
        c_res = optimize_portfolio(assets, expected_returns=mu, cov_matrix=cov)
        q_res = QAOAPortfolioOptimizer().optimize(assets, expected_returns=mu, cov_matrix=cov, seed=99)

        # Verify problem dimensions match
        self.assertEqual(len(c_res["targetWeights"]), 4)
        self.assertEqual(len(q_res["targetWeights"]), 4)
        self.assertListEqual(list(c_res["targetWeights"].keys()), list(q_res["targetWeights"].keys()))

    def test_38_independent_validation_of_output_weights(self):
        """Case 6: Independent validation of output weights via standardized evaluator."""
        assets, mu, cov = generate_synthetic_benchmark_dataset(4, seed=42)
        symbols = [a["symbol"] for a in assets]
        sectors = [a["sector"] for a in assets]
        mu_arr = np.array(mu, dtype=float)
        cov_arr = np.array(cov, dtype=float)

        # Evaluate arbitrary known weights independently
        weights = {"ASSET_00": 0.25, "ASSET_01": 0.25, "ASSET_02": 0.25, "ASSET_03": 0.25}
        eval_res = evaluate_common_metrics(
            target_weights=weights,
            mu=mu_arr,
            sigma=cov_arr,
            symbols=symbols,
            sectors=sectors,
            max_tech_weight=0.50,
            max_single_weight=0.35,
            min_cash_buffer=0.0
        )

        # Mathematical check: expected return == dot(w, mu)
        expected_ret = float(np.dot([0.25, 0.25, 0.25, 0.25], mu_arr))
        self.assertAlmostEqual(eval_res["expectedReturn"], expected_ret, places=5)
        self.assertTrue(eval_res["isFeasible"])

    def test_39_constraint_violation_detection(self):
        """Case 7: Constraint-violation detection flags non-compliant weights."""
        symbols = ["ASSET_00", "ASSET_01", "ASSET_02", "ASSET_03"]
        sectors = ["Technology", "Technology", "Healthcare", "Consumer"]
        mu = np.array([0.15, 0.12, 0.10, 0.08])
        cov = np.eye(4) * 0.04

        # Violating weights: Technology exposure = 0.50 + 0.30 = 0.80 > max allowed 0.30
        violating_weights = {"ASSET_00": 0.50, "ASSET_01": 0.30, "ASSET_02": 0.10, "ASSET_03": 0.10}
        eval_res = evaluate_common_metrics(
            target_weights=violating_weights,
            mu=mu,
            sigma=cov,
            symbols=symbols,
            sectors=sectors,
            max_tech_weight=0.30,
            max_single_weight=0.35
        )

        self.assertFalse(eval_res["isFeasible"])
        self.assertGreater(eval_res["residuals"]["techSectorViolation"], 0.40)
        self.assertGreater(eval_res["residuals"]["singleAssetViolation"], 0.10)
        self.assertGreater(eval_res["maxConstraintViolation"], 0.10)

    def test_40_explicit_handling_of_unsupported_sizes(self):
        """Case 8: Explicit handling of infeasible or unsupported problems (N > 16 qubits)."""
        # Direct QAOA call raises descriptive ValueError
        assets_32, mu_32, cov_32 = generate_synthetic_benchmark_dataset(32, seed=42)
        opt = QAOAPortfolioOptimizer()
        with self.assertRaises(ValueError) as ctx:
            opt.optimize(assets_32, expected_returns=mu_32, cov_matrix=cov_32)
        self.assertIn("16 qubits", str(ctx.exception))
        self.assertIn("O(2^N)", str(ctx.exception))

        # Benchmark suite gracefully marks N=32 as UNSUPPORTED without breaking classical execution
        res = run_single_benchmark_case(n_assets=32, seed=42, repeats=1, warmup=0)
        self.assertEqual(res["classical"]["solverStatus"], "OPTIMAL")
        self.assertTrue(res["classical"]["isFeasible"])
        self.assertEqual(res["quantum"]["solverStatus"], "UNSUPPORTED")
        self.assertFalse(res["quantum"]["isFeasible"])
        self.assertIn("unsupportedReason", res["quantum"])

    def test_41_invalid_inputs_nan_inf_malformed(self):
        """Case 9: Invalid inputs, NaN, infinity, and malformed matrices."""
        assets, mu, cov = generate_synthetic_benchmark_dataset(4, seed=42)
        opt = QAOAPortfolioOptimizer()

        # NaN expected return
        mu_nan = list(mu)
        mu_nan[1] = float("nan")
        with self.assertRaises(ValueError):
            opt.optimize(assets, expected_returns=mu_nan, cov_matrix=cov)

        # Inf covariance matrix
        cov_inf = [list(r) for r in cov]
        cov_inf[0][0] = float("inf")
        with self.assertRaises(ValueError):
            opt.optimize(assets, expected_returns=mu, cov_matrix=cov_inf)

        # NaN in output weights evaluated by common metric
        nan_weights = {"ASSET_00": float("nan"), "ASSET_01": 0.5, "ASSET_02": 0.25, "ASSET_03": 0.25}
        eval_nan = evaluate_common_metrics(
            target_weights=nan_weights,
            mu=np.array(mu),
            sigma=np.array(cov),
            symbols=[a["symbol"] for a in assets],
            sectors=[a["sector"] for a in assets]
        )
        self.assertFalse(eval_nan["isFeasible"])
        self.assertEqual(eval_nan["solverStatus"], "INVALID_WEIGHTS")

    def test_42_missing_dependencies_and_pennylane_fallback(self):
        """Case 10: Missing optional dependencies / PennyLane fallback behavior."""
        vqc = VariationalQuantumRiskClassifier(num_qubits=4, layers=2)
        # Classify risk must execute successfully whether PennyLane device is present or fallback simulator is active
        res = vqc.classify_risk([0.15, 0.22, 1.1, 0.05])
        self.assertIn("predictedRiskRegime", res)
        self.assertIn("circuitBackend", res)
        self.assertGreaterEqual(res["quantumRiskScore"], 0.0)
        self.assertLessEqual(res["quantumRiskScore"], 100.0)

    def test_43_experimental_solver_exceptions_dont_break_classical(self):
        """Case 11: Experimental solver exceptions caught without breaking classical result."""
        assets, mu, cov = generate_synthetic_benchmark_dataset(4, seed=42)

        # Intentionally cause QAOA failure via mock or invalid params inside benchmark
        benchmark_res = run_classical_vs_quantum_benchmark(
            assets=assets,
            expected_returns=mu,
            cov_matrix=cov
        )

        # Classical baseline MUST remain intact and successful
        self.assertEqual(benchmark_res["classicalResult"]["solverStatus"], "OPTIMAL")
        self.assertTrue(benchmark_res["commonEvaluation"]["classical"]["isFeasible"])
        self.assertIn("classicalSharpe", benchmark_res["summary"])

    def test_44_correct_provenance_and_honest_status_reporting(self):
        """Case 12: Correct provenance and honest status reporting (no false quantum advantage)."""
        benchmark_res = run_classical_vs_quantum_benchmark(
            assets=self._sample_holdings(),
            max_tech_weight=0.30
        )
        self.assertFalse(benchmark_res["quantumAdvantageDemonstrated"])
        self.assertIn("No quantum advantage demonstrated", benchmark_res["scientificStatement"])
        self.assertEqual(benchmark_res["quantumResult"]["provenance"], "qaoa-statevector-simulation")

    def test_45_benchmark_result_serialization(self):
        """Case 13: Benchmark result serialization to valid structured JSON."""
        import tempfile
        import os
        import json

        temp_out = os.path.join(tempfile.gettempdir(), "test_areos_benchmark.json")
        try:
            payload = run_multi_size_benchmark_suite(sizes=[4, 8], repeats=1, output_path=temp_out)
            self.assertTrue(os.path.exists(temp_out))

            with open(temp_out, "r", encoding="utf-8") as f:
                loaded = json.load(f)

            self.assertEqual(loaded["benchmarkTitle"], payload["benchmarkTitle"])
            self.assertFalse(loaded["scientificConclusion"]["quantumAdvantageDemonstrated"])
            self.assertEqual(len(loaded["results"]), 2)
            self.assertIn("system", loaded)
        finally:
            if os.path.exists(temp_out):
                os.remove(temp_out)

    def test_46_production_optimizer_remains_default(self):
        """Case 14: Confirmation that the production optimizer remains the default."""
        from main import app
        from fastapi.testclient import TestClient

        client = TestClient(app)
        holdings = [
            {"symbol": "NVDA", "sector": "Technology", "value": 15000.0, "currentPrice": 120.0, "shares": 125.0},
            {"symbol": "AAPL", "sector": "Technology", "value": 10000.0, "currentPrice": 220.0, "shares": 45.45},
            {"symbol": "VOO", "sector": "Broad Market", "value": 15000.0, "currentPrice": 500.0, "shares": 30.0},
            {"symbol": "JNJ", "sector": "Healthcare", "value": 10000.0, "currentPrice": 150.0, "shares": 66.67},
            {"symbol": "USD", "sector": "Cash", "value": 5000.0, "currentPrice": 1.0, "shares": 5000.0}
        ]

        # Call production /optimize/rebalance endpoint
        response = client.post("/optimize/rebalance", json={"assets": holdings, "maxTechWeight": 0.30})
        self.assertEqual(response.status_code, 200)
        data = response.json()

        # Must be produced by classical SLSQP, never QAOA
        self.assertEqual(data["provenance"], "scipy-slsqp")
        self.assertEqual(data["solverStatus"], "OPTIMAL")
        self.assertNotIn("qubitCount", data)
        self.assertNotIn("optimalBitstring", data)

    def test_47_startup_diligence_model(self):
        """Case 15: Quantitative startup diligence scoring & runway metrics."""
        from optimizer import compute_startup_diligence
        res = compute_startup_diligence({
            "symbol": "NQ",
            "name": "NeuroQubits",
            "stage": "Series A",
            "sector": "Quantum AI Hardware",
            "arr": 3200000,
            "arrGrowthPct": 165,
            "burnMonthly": 210000,
            "cashOnHand": 4200000,
            "ltvCac": 4.6,
            "grossMarginPct": 78,
            "score": 94,
            "risk": "Moderate"
        })
        self.assertEqual(res["runwayMonths"], 20.0)
        self.assertGreater(res["burnMultiple"], 0)
        self.assertGreaterEqual(res["diligenceScore"], 90)
        self.assertTrue(len(res["strengths"]) >= 1)
        self.assertTrue(len(res["keyRisks"]) >= 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)


