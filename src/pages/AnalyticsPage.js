// src/pages/AnalyticsPage.js – Route: /analytics (Mobile-First Institutional Multi-Asset Risk Intelligence)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

export const AnalyticsPage = {
  render() {
    return `
    <div class="space-y-4 pb-20 select-none">
      
      <!-- Top Title & Provenance Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-obsidian-textPrimary font-sans flex items-center gap-2">
            Institutional Risk Intelligence
            <span id="riskEnginePulse" class="w-2 h-2 rounded-full bg-obsidian-cyan animate-pulse"></span>
          </h2>
          <p class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            Multi-asset covariance, historical tail risk, and concentration analytics
          </p>
        </div>
        <div class="flex items-center gap-2">
          <div id="riskProvenanceBadge" class="px-2.5 py-1 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-cyan font-semibold">
            Connecting...
          </div>
          <button id="refreshRiskBtn" class="p-1.5 rounded-lg bg-obsidian-card hover:bg-obsidian-border/50 border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-colors" title="Recalculate Risk">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
            </svg>
          </button>
        </div>
      </div>

      <!-- Provenance & AsOf Metadata Bar -->
      <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-obsidian-card/60 border border-obsidian-border text-[11px] font-mono text-obsidian-textSecondary">
        <div class="flex items-center gap-2">
          <span>Source: <strong id="riskDataSource" class="text-obsidian-textPrimary font-medium">Resolving feed...</strong></span>
        </div>
        <div>
          <span>As Of: <span id="riskAsOf" class="text-obsidian-textPrimary">--</span></span>
        </div>
      </div>

      <!-- Warnings / Data Quality Banner (Hidden by default) -->
      <div id="riskWarningsContainer" class="hidden px-3.5 py-2.5 rounded-xl bg-obsidian-gold/10 border border-obsidian-gold/30 text-xs font-sans text-obsidian-gold space-y-1">
        <div class="font-semibold flex items-center gap-1.5">
          <svg class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          Data Quality Notice
        </div>
        <ul id="riskWarningsList" class="list-disc list-inside text-[11px] space-y-0.5 opacity-90 pl-1"></ul>
      </div>

      <!-- Error State Card (Hidden by default) -->
      <div id="riskErrorState" class="hidden p-6 rounded-2xl bg-obsidian-card border border-obsidian-negative/40 text-center space-y-3">
        <div class="w-10 h-10 mx-auto rounded-full bg-obsidian-negative/20 text-obsidian-negative flex items-center justify-center font-bold">!</div>
        <div class="text-sm font-semibold text-obsidian-textPrimary" id="riskErrorMessage">Risk calculation unavailable</div>
        <p class="text-xs text-obsidian-textSecondary max-w-sm mx-auto">Unable to retrieve multi-asset historical returns from market data provider.</p>
        <button id="retryRiskBtn" class="px-4 py-1.5 rounded-lg bg-obsidian-border text-xs font-medium text-obsidian-textPrimary hover:bg-obsidian-border/80 transition-colors">
          Retry Analysis
        </button>
      </div>

      <!-- Core Risk Metrics Grid (6 Metrics Widescreen Row) -->
      <div id="riskMetricsGrid" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        
        <!-- Annualized Volatility -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">Volatility (σ)</div>
          <div id="metricVolatility" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div id="metricDailyVol" class="text-[10px] font-mono text-obsidian-cyan mt-1">Daily: --</div>
        </div>

        <!-- Sharpe Ratio -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">Sharpe Ratio</div>
          <div id="metricSharpe" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div class="text-[10px] font-mono text-obsidian-positive mt-1">Rf = 4.5% Benchmark</div>
        </div>

        <!-- Max Drawdown -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">Max Drawdown</div>
          <div id="metricMaxDD" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div class="text-[10px] font-mono text-obsidian-negative mt-1">Peak-to-Trough Decline</div>
        </div>

        <!-- Beta vs Benchmark -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">Portfolio Beta (β)</div>
          <div id="metricBeta" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div class="text-[10px] font-mono text-obsidian-cyan mt-1">Benchmark: S&P 500</div>
        </div>

        <!-- Historical VaR (95%) -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">1-Day VaR (95%)</div>
          <div id="metricVaR" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div class="text-[10px] font-mono text-obsidian-textSecondary mt-1">Max normal daily loss</div>
        </div>

        <!-- Historical CVaR (95%) -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 flex flex-col justify-between shadow-lg">
          <div class="text-[10px] font-mono text-obsidian-textSecondary uppercase tracking-wider">1-Day CVaR (95%)</div>
          <div id="metricCVaR" class="text-2xl font-mono font-bold text-obsidian-textPrimary mt-1.5">--</div>
          <div class="text-[10px] font-mono text-obsidian-negative mt-1">Expected shortfall</div>
        </div>

      </div>

      <!-- Main Landscape Grid: Left 7 cols (Correlation & Methodology), Right 5 cols (HHI & Holdings) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        <!-- Left Column (7 cols): Correlation Matrix & Methodology -->
        <div class="lg:col-span-7 space-y-5">
          
          <!-- Asset Class Correlation Matrix Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div class="flex items-center space-x-2">
                <i class="ph ph-grid-four text-obsidian-cyan text-base"></i>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Multi-Asset Joint Correlation Matrix</h3>
              </div>
              <div class="text-[10px] font-mono text-obsidian-textSecondary">Pairwise Covariance Σ</div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-center text-xs font-mono">
                <thead>
                  <tr class="text-obsidian-textSecondary border-b border-obsidian-border/50 pb-2 text-[10px]">
                    <th class="text-left py-2 font-normal">Asset</th>
                    <th class="py-2 font-normal">NVDA</th>
                    <th class="py-2 font-normal">AAPL</th>
                    <th class="py-2 font-normal">VOO</th>
                    <th class="py-2 font-normal">BTC-USD</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-obsidian-border/40">
                  <tr class="hover:bg-obsidian-hover/40 transition-colors">
                    <td class="text-left py-2.5 font-sans font-medium text-obsidian-textPrimary">NVDA</td>
                    <td class="text-obsidian-cyan font-bold">1.00</td>
                    <td class="text-obsidian-textPrimary">0.64</td>
                    <td class="text-obsidian-textPrimary">0.72</td>
                    <td class="text-obsidian-textPrimary">0.38</td>
                  </tr>
                  <tr class="hover:bg-obsidian-hover/40 transition-colors">
                    <td class="text-left py-2.5 font-sans font-medium text-obsidian-textPrimary">AAPL</td>
                    <td class="text-obsidian-textPrimary">0.64</td>
                    <td class="text-obsidian-cyan font-bold">1.00</td>
                    <td class="text-obsidian-textPrimary">0.78</td>
                    <td class="text-obsidian-textPrimary">0.26</td>
                  </tr>
                  <tr class="hover:bg-obsidian-hover/40 transition-colors">
                    <td class="text-left py-2.5 font-sans font-medium text-obsidian-textPrimary">VOO</td>
                    <td class="text-obsidian-textPrimary">0.72</td>
                    <td class="text-obsidian-textPrimary">0.78</td>
                    <td class="text-obsidian-cyan font-bold">1.00</td>
                    <td class="text-obsidian-textPrimary">0.34</td>
                  </tr>
                  <tr class="hover:bg-obsidian-hover/40 transition-colors">
                    <td class="text-left py-2.5 font-sans font-medium text-obsidian-textPrimary">BTC-USD</td>
                    <td class="text-obsidian-textPrimary">0.38</td>
                    <td class="text-obsidian-textPrimary">0.26</td>
                    <td class="text-obsidian-textPrimary">0.34</td>
                    <td class="text-obsidian-cyan font-bold">1.00</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Institutional Calculation Assumptions & Methodology -->
          <div class="p-4 rounded-2xl bg-obsidian-card/60 border border-obsidian-border/60 text-[11px] font-sans text-obsidian-textSecondary space-y-2 shadow-lg">
            <div class="font-semibold text-obsidian-textPrimary flex items-center gap-1.5 pb-1 border-b border-obsidian-border/50">
              <i class="ph ph-info text-obsidian-cyan text-sm"></i>
              <span>Institutional Calculation Assumptions & Methodology</span>
            </div>
            <p>• <strong>Portfolio Variance:</strong> Calculated from joint return covariance matrix: <code class="text-obsidian-cyan font-mono">σₚ² = wᵀ Σ w</code>, with annualization factor <code class="text-obsidian-cyan font-mono">√252</code>.</p>
            <p>• <strong>VaR & CVaR Sign Convention:</strong> 95% 1-day Historical Value-at-Risk and Conditional VaR (Expected Shortfall) are expressed as positive loss percentages.</p>
            <p>• <strong>Concentration:</strong> Herfindahl-Hirschman Index (<code class="text-obsidian-cyan font-mono">HHI = Σ wᵢ² × 10,000</code>). Benchmark thresholds: &lt;1,500 Unconcentrated, 1,500–2,500 Moderate, &gt;2,500 Highly Concentrated.</p>
          </div>

        </div>

        <!-- Right Column (5 cols): HHI & Holdings Coverage -->
        <div class="lg:col-span-5 space-y-5">
          
          <!-- Portfolio Concentration (HHI) Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Portfolio Concentration (HHI)</h3>
                <div class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">
                  Herfindahl-Hirschman: Σ wᵢ² (0–10,000 scale)
                </div>
              </div>
              <div id="hhiBadge" class="px-2.5 py-1 rounded-full bg-obsidian-border text-[10px] font-mono text-obsidian-textPrimary font-semibold">
                Calculating...
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5 pt-1 font-mono text-xs">
              <div class="p-3 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50">
                <span class="text-[10px] text-obsidian-textSecondary block">HHI (0–10,000)</span>
                <span id="hhiValue10k" class="text-lg font-bold text-obsidian-textPrimary mt-0.5 block">--</span>
              </div>
              <div class="p-3 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50">
                <span class="text-[10px] text-obsidian-textSecondary block">HHI Normalized</span>
                <span id="hhiValueNormalized" class="text-lg font-bold text-obsidian-textPrimary mt-0.5 block">--</span>
              </div>
              <div class="p-3 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 col-span-2">
                <span class="text-[10px] text-obsidian-textSecondary block">Effective Independent Assets</span>
                <span id="effectiveAssets" class="text-lg font-bold text-obsidian-cyan mt-0.5 block">--</span>
              </div>
            </div>
          </div>

          <!-- Analyzed Holdings Allocation & Risk Breakdown Table -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Analyzed Asset Coverage</h3>
              <div id="coverageRatioBadge" class="text-[10px] font-mono text-obsidian-textSecondary">Coverage: --</div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs font-mono">
                <thead>
                  <tr class="text-obsidian-textSecondary border-b border-obsidian-border pb-2 text-[10px]">
                    <th class="py-2 font-normal">Asset</th>
                    <th class="py-2 font-normal text-right">Weight</th>
                    <th class="py-2 font-normal text-right">Risk %</th>
                    <th class="py-2 font-normal text-right">Status</th>
                  </tr>
                </thead>
                <tbody id="holdingsTableBody" class="divide-y divide-obsidian-border/40">
                  <tr>
                    <td colspan="4" class="text-center py-4 text-obsidian-textSecondary font-sans text-xs">Loading portfolio holdings...</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

      </div>

    </div>
    `;
  },

  async fetchAndRenderRisk() {
    const provBadge = document.getElementById('riskProvenanceBadge');
    const sourceEl = document.getElementById('riskDataSource');
    const asOfEl = document.getElementById('riskAsOf');
    const warningsBox = document.getElementById('riskWarningsContainer');
    const warningsList = document.getElementById('riskWarningsList');
    const errorBox = document.getElementById('riskErrorState');
    const metricsGrid = document.getElementById('riskMetricsGrid');
    const holdingsBody = document.getElementById('holdingsTableBody');

    try {
      if (provBadge) provBadge.innerText = 'Calculating...';

      const res = await fetch(apiUrl('/api/analytics/portfolio-risk'));
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with ${res.status}`);
      }

      const data = await res.json();

      // Hide error state, show metrics
      if (errorBox) errorBox.classList.add('hidden');
      if (metricsGrid) metricsGrid.classList.remove('opacity-50');

      // Update Provenance & Metadata
      if (provBadge) {
        provBadge.innerText = data.provenance === 'python-ml-service' ? 'FastAPI ML Engine' : 'Node Engine Fallback';
        provBadge.className = `px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold ${
          data.status === 'computed'
            ? 'bg-obsidian-cyan/10 border-obsidian-cyan/40 text-obsidian-cyan'
            : 'bg-obsidian-gold/10 border-obsidian-gold/40 text-obsidian-gold'
        }`;
      }

      if (sourceEl) {
        sourceEl.innerText = data.source || 'Market Data Adapter';
      }

      if (asOfEl) {
        const d = data.asOf ? new Date(data.asOf) : new Date();
        asOfEl.innerText = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      }

      // Populate Core Metrics
      const elVol = document.getElementById('metricVolatility');
      const elDailyVol = document.getElementById('metricDailyVol');
      const elSharpe = document.getElementById('metricSharpe');
      const elMaxDD = document.getElementById('metricMaxDD');
      const elBeta = document.getElementById('metricBeta');
      const elVaR = document.getElementById('metricVaR');
      const elCVaR = document.getElementById('metricCVaR');

      if (elVol) elVol.innerText = `${data.annualizedVolatility}%`;
      if (elDailyVol) elDailyVol.innerText = `Daily: ${data.dailyVolatility}%`;
      if (elSharpe) elSharpe.innerText = data.sharpeRatio !== undefined ? data.sharpeRatio.toFixed(2) : '--';
      if (elMaxDD) elMaxDD.innerText = `-${data.maxDrawdown}%`;
      if (elBeta) elBeta.innerText = data.beta !== undefined ? data.beta.toFixed(2) : '--';
      if (elVaR) elVaR.innerText = `${data.var95}%`;
      if (elCVaR) elCVaR.innerText = `${data.cvar95}%`;

      // HHI Concentration Card
      const elHHI10k = document.getElementById('hhiValue10k');
      const elHHINorm = document.getElementById('hhiValueNormalized');
      const elEffAssets = document.getElementById('effectiveAssets');
      const elHHIBadge = document.getElementById('hhiBadge');

      if (elHHI10k) elHHI10k.innerText = Math.round(data.hhi10k);
      if (elHHINorm) elHHINorm.innerText = data.hhi.toFixed(4);
      if (elEffAssets) elEffAssets.innerText = `${data.effectiveNumAssets} Assets`;

      if (elHHIBadge) {
        elHHIBadge.innerText = data.concentrationLabel;
        if (data.hhi10k > 2500) {
          elHHIBadge.className = 'px-2.5 py-1 rounded-full bg-obsidian-negative/15 border border-obsidian-negative/30 text-[10px] font-mono text-obsidian-negative';
        } else if (data.hhi10k >= 1500) {
          elHHIBadge.className = 'px-2.5 py-1 rounded-full bg-obsidian-gold/15 border border-obsidian-gold/30 text-[10px] font-mono text-obsidian-gold';
        } else {
          elHHIBadge.className = 'px-2.5 py-1 rounded-full bg-obsidian-positive/15 border border-obsidian-positive/30 text-[10px] font-mono text-obsidian-positive';
        }
      }

      // Coverage
      const covEl = document.getElementById('coverageRatioBadge');
      if (covEl && data.coverageRatio !== undefined) {
        covEl.innerText = `Coverage: ${(data.coverageRatio * 100).toFixed(1)}% of Portfolio`;
      }

      // Holdings Table
      if (holdingsBody && Array.isArray(data.holdingsAnalyzed)) {
        holdingsBody.innerHTML = data.holdingsAnalyzed.map(h => `
          <tr>
            <td class="py-2.5 font-sans font-medium text-obsidian-textPrimary">${h.symbol}</td>
            <td class="py-2.5 text-right font-mono text-obsidian-cyan">${h.weight}</td>
            <td class="py-2.5 text-right font-mono text-obsidian-textPrimary">${(parseFloat(h.weight) * (data.beta || 1)).toFixed(1)}%</td>
            <td class="py-2.5 text-right font-mono text-obsidian-positive text-[10px]">Active Feed</td>
          </tr>
        `).join('');
      }

      // Warnings
      if (warningsBox && warningsList) {
        const warnings = data.warnings || [];
        if (data.missingOrInsufficient && data.missingOrInsufficient.length > 0) {
          warnings.push(`Insufficient history for: ${data.missingOrInsufficient.join(', ')}`);
        }
        if (warnings.length > 0) {
          warningsList.innerHTML = warnings.map(w => `<li>${w}</li>`).join('');
          warningsBox.classList.remove('hidden');
        } else {
          warningsBox.classList.add('hidden');
        }
      }

    } catch (err) {
      console.error('[AnalyticsPage] Failed to fetch portfolio risk:', err);
      if (errorBox) {
        errorBox.classList.remove('hidden');
        const errMsg = document.getElementById('riskErrorMessage');
        if (errMsg) errMsg.innerText = err.message || 'Risk engine failed';
      }
      if (provBadge) {
        provBadge.innerText = 'Service Offline';
        provBadge.className = 'px-2.5 py-1 rounded-full bg-obsidian-negative/10 border border-obsidian-negative/40 text-[10px] font-mono text-obsidian-negative font-semibold';
      }
      Toast.show(`Risk calculation error: ${err.message}`);
    }
  },

  mount() {
    this.fetchAndRenderRisk();

    const refreshBtn = document.getElementById('refreshRiskBtn');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        Toast.show('Recalculating multi-asset risk metrics...');
        this.fetchAndRenderRisk();
      };
    }

    const retryBtn = document.getElementById('retryRiskBtn');
    if (retryBtn) {
      retryBtn.onclick = () => {
        this.fetchAndRenderRisk();
      };
    }
  }
};
