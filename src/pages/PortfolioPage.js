// src/pages/PortfolioPage.js – Route: /portfolio (Mobile-First Portfolio Intelligence)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

const holdings = [
  { symbol: 'NVDA', name: 'NVIDIA Corp', shares: '120.0', avgPrice: '$112.50', value: '$16,614.00', change: '+4.82%', isPositive: true },
  { symbol: 'AAPL', name: 'Apple Inc', shares: '42.0', avgPrice: '$210.00', value: '$9,581.04', change: '+0.94%', isPositive: true },
  { symbol: 'VOO', name: 'Vanguard S&P 500', shares: '20.0', avgPrice: '$490.20', value: '$10,621.00', change: '+1.24%', isPositive: true },
  { symbol: 'BTC', name: 'Bitcoin (Vault)', shares: '0.084', avgPrice: '$62,400', value: '$5,793.00', change: '+3.45%', isPositive: true },
  { symbol: 'USD', name: 'Cash Reserves', shares: '—', avgPrice: '$1.00', value: '$3,862.00', change: '0.00%', isPositive: true }
];

export const PortfolioPage = {
  render() {
    return `
    <div class="space-y-5 pb-12 select-none">
      
      <!-- Top Title & Controls Bar -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-b border-obsidian-border/50 pb-4">
        <div>
          <div class="flex items-center space-x-2.5">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-obsidian-textPrimary font-sans">
              Portfolio Intelligence & Risk Engine
            </h2>
            <span class="px-2 py-0.5 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-cyan font-semibold">
              MEAN-VARIANCE SLSQP
            </span>
          </div>
          <p id="portfolioValuationSub" class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            Valuation: $48,281.42 • Sharpe 2.48 • Low Volatility Allocation
          </p>
        </div>

        <div class="flex items-center space-x-2">
          <button id="btnRebalance" class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-cyan/40 text-obsidian-cyan text-xs font-mono font-semibold flex items-center space-x-2 active:scale-95 transition-all shadow-md hover:border-obsidian-cyan">
            <i class="ph ph-arrows-clockwise text-base"></i>
            <span>Rebalance Simulator</span>
          </button>
        </div>
      </div>

      <!-- Portfolio Summary Metric Cards Row (3 widescreen cards) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span>Total Valuation</span>
            <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
          </div>
          <div class="mt-2 text-2xl font-bold font-mono text-obsidian-textPrimary">$48,281.42</div>
          <div class="mt-1 text-xs font-mono text-obsidian-positive flex items-center space-x-1">
            <i class="ph ph-arrow-up-right text-xs"></i>
            <span>+$2,228.14 (+4.82% 24h)</span>
          </div>
        </div>

        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span>Risk-Adjusted Ratio</span>
            <span class="text-obsidian-cyan font-semibold text-[10px] font-mono">TOP DECILE</span>
          </div>
          <div class="mt-2 text-2xl font-bold font-mono text-obsidian-textPrimary">Sharpe 2.48</div>
          <div class="mt-1 text-xs font-mono text-obsidian-textSecondary">
            Beta 0.86 vs S&P 500 Benchmark
          </div>
        </div>

        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 shadow-lg flex flex-col justify-between">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span>Portfolio Quality</span>
            <span class="text-obsidian-positive font-semibold text-[10px] font-mono">GRADE A</span>
          </div>
          <div class="mt-2 text-2xl font-bold font-mono text-obsidian-textPrimary">94 / 100</div>
          <div class="mt-1 text-xs font-mono text-obsidian-cyan">
            Diversification Ratio: 1.84x
          </div>
        </div>
      </div>

      <!-- Main Landscape Grid: Left 7 cols (Holdings & Optimizer), Right 5 cols (Donut & Target Weights) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        <!-- ================= LEFT COLUMN (7 cols): Holdings & Rebalance Engine ================= -->
        <div class="lg:col-span-7 space-y-5">
          
          <!-- Rebalance & Optimization Intelligence Card (Collapsible) -->
          <div id="rebalanceSection" class="hidden bg-obsidian-card border border-obsidian-cyan/40 rounded-2xl p-5 space-y-4 shadow-2xl transition-all">
            <div class="flex items-center justify-between border-b border-obsidian-border pb-3">
              <div class="flex items-center space-x-2.5">
                <div class="w-8 h-8 rounded-xl bg-obsidian-cyan/10 border border-obsidian-cyan/30 flex items-center justify-center text-obsidian-cyan">
                  <i class="ph ph-sliders text-base"></i>
                </div>
                <div>
                  <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Mean-Variance SLSQP Portfolio Optimizer</h3>
                  <p class="text-[10px] text-obsidian-textSecondary font-mono">Constrained Quadratic Program with Guaranteed Cash Buffers</p>
                </div>
              </div>
              <button id="btnCloseRebalance" class="text-obsidian-textSecondary hover:text-obsidian-textPrimary p-1 text-base">
                <i class="ph ph-x"></i>
              </button>
            </div>

            <!-- Controls: Tech Cap, Single Asset Cap, Cash Reserve -->
            <div class="grid grid-cols-3 gap-2 bg-obsidian-bg/70 p-3 rounded-xl border border-obsidian-border text-[11px] font-mono">
              <div class="flex flex-col space-y-1">
                <label class="text-[10px] uppercase tracking-wider text-obsidian-textSecondary">Tech Sector Cap</label>
                <div class="flex items-center space-x-1">
                  <input id="optMaxTech" type="number" min="10" max="100" value="30" class="w-14 bg-obsidian-card border border-obsidian-border rounded px-2 py-1 text-obsidian-cyan text-center font-bold">
                  <span class="text-obsidian-textSecondary">%</span>
                </div>
              </div>
              <div class="flex flex-col space-y-1">
                <label class="text-[10px] uppercase tracking-wider text-obsidian-textSecondary">Max Single Asset</label>
                <div class="flex items-center space-x-1">
                  <input id="optMaxSingle" type="number" min="10" max="100" value="40" class="w-14 bg-obsidian-card border border-obsidian-border rounded px-2 py-1 text-obsidian-cyan text-center font-bold">
                  <span class="text-obsidian-textSecondary">%</span>
                </div>
              </div>
              <div class="flex flex-col space-y-1">
                <label class="text-[10px] uppercase tracking-wider text-obsidian-textSecondary">Min Cash Reserve</label>
                <div class="flex items-center space-x-1">
                  <input id="optMinCash" type="number" min="0" max="50" value="5" class="w-14 bg-obsidian-card border border-obsidian-border rounded px-2 py-1 text-obsidian-cyan text-center font-bold">
                  <span class="text-obsidian-textSecondary">%</span>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between">
              <div id="solverStatusBadge" class="flex items-center space-x-1 text-[10px] font-mono">
                <span class="w-2 h-2 rounded-full bg-slate-500 animate-pulse"></span>
                <span class="text-obsidian-textSecondary">Ready to solve</span>
              </div>
              <button id="btnRunOptimizer" class="px-3.5 py-2 rounded-xl bg-obsidian-cyan text-obsidian-bg text-xs font-mono font-bold hover:bg-cyan-300 active:scale-95 transition-all flex items-center space-x-1.5 shadow-md">
                <i class="ph ph-lightning"></i>
                <span>Solve Optimal Weights</span>
              </button>
            </div>

            <!-- Optimization Results Output -->
            <div id="optResultContent" class="space-y-3 pt-1">
              <div class="p-4 rounded-xl bg-obsidian-bg/40 border border-dashed border-obsidian-border text-center text-xs text-obsidian-textSecondary font-mono">
                Click "Solve Optimal Weights" to compute risk-optimal weights using SLSQP.
              </div>
            </div>

            <!-- Notice -->
            <div class="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800 text-[10px] text-obsidian-textSecondary font-sans leading-relaxed">
              <span class="font-semibold text-slate-300">Analytical Simulation Notice:</span> Proposed trade deltas are calculated from historical risk-return covariance matrices for research only.
            </div>
          </div>

          <!-- Active Holdings Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div class="flex items-center space-x-2">
                <i class="ph ph-briefcase text-obsidian-cyan text-base"></i>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Active Portfolio Holdings (${holdings.length})</h3>
              </div>
              <span class="text-[10px] font-mono text-obsidian-textSecondary uppercase">Value & Unrealized P&L</span>
            </div>

            <div id="portfolioHoldingsContainer" class="space-y-2">
              ${holdings.map(h => `
                <div class="holding-row-item p-3.5 rounded-xl bg-obsidian-bg/70 border border-obsidian-border hover:border-obsidian-cyan/40 hover:bg-obsidian-hover flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer" data-symbol="${h.symbol}">
                  <div class="flex items-center space-x-3.5 min-w-0">
                    <div class="w-10 h-10 rounded-xl bg-obsidian-card border border-obsidian-border flex items-center justify-center font-mono text-xs font-bold text-obsidian-cyan flex-shrink-0">
                      ${h.symbol}
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-obsidian-textPrimary font-sans truncate">${h.name}</div>
                      <div class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">${h.shares} Shares • Avg Cost: ${h.avgPrice}</div>
                    </div>
                  </div>

                  <div class="flex items-center space-x-3 flex-shrink-0 text-right">
                    <div class="font-mono text-xs font-bold text-obsidian-textPrimary">${h.value}</div>
                    <span class="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold ${h.isPositive ? 'bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20' : 'bg-obsidian-negative/10 text-obsidian-negative border border-obsidian-negative/20'}">
                      ${h.change}
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

        </div>

        <!-- ================= RIGHT COLUMN (5 cols): Donut Allocation & Target Weights ================= -->
        <div class="lg:col-span-5 space-y-5">
          
          <!-- Donut Allocation Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-4">
            <div class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <span class="font-semibold text-obsidian-textPrimary">Asset Class Distribution</span>
              <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
            </div>
            
            <div class="flex flex-col items-center py-2 space-y-4">
              <div class="relative w-40 h-40 flex items-center justify-center flex-shrink-0">
                <svg class="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#161D26" stroke-width="12"></circle>
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#22D3EE" stroke-width="12" stroke-dasharray="169.5 314" stroke-dashoffset="0"></circle>
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#A78BFA" stroke-width="12" stroke-dasharray="69.1 314" stroke-dashoffset="-169.5"></circle>
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#64748B" stroke-width="12" stroke-dasharray="37.7 314" stroke-dashoffset="-238.6"></circle>
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#334155" stroke-width="12" stroke-dasharray="25.1 314" stroke-dashoffset="-276.3"></circle>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span class="text-[9px] font-mono text-obsidian-textSecondary uppercase tracking-widest">TOTAL</span>
                  <span id="portfolioTotalDonut" class="text-base font-bold font-mono text-obsidian-textPrimary">$48.2k</span>
                </div>
              </div>

              <!-- Breakdown Rows -->
              <div class="w-full space-y-2 text-xs font-mono pt-1">
                <div class="p-2.5 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-obsidian-cyan"></span>
                    <span class="text-obsidian-textSecondary">Equities</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">54% ($26,195)</span>
                </div>

                <div class="p-2.5 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-obsidian-aiPurple"></span>
                    <span class="text-obsidian-textSecondary">ETFs (S&P 500)</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">22% ($10,621)</span>
                </div>

                <div class="p-2.5 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-slate-500"></span>
                    <span class="text-obsidian-textSecondary">Crypto Vault</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">12% ($5,793)</span>
                </div>

                <div class="p-2.5 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-slate-600"></span>
                    <span class="text-obsidian-textSecondary">Cash Reserves</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">8% ($3,862)</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Risk Allocation Audit -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary pb-1 border-b border-obsidian-border/50">
              Risk Bounds Compliance
            </div>
            <div class="space-y-2 text-xs font-mono">
              <div class="flex items-center justify-between text-obsidian-textSecondary">
                <span>Concentration Constraint</span>
                <span class="text-obsidian-positive font-semibold">PASS (Max 34%)</span>
              </div>
              <div class="flex items-center justify-between text-obsidian-textSecondary">
                <span>Cash Buffer Minimum</span>
                <span class="text-obsidian-positive font-semibold">PASS (8.0% > 5%)</span>
              </div>
              <div class="flex items-center justify-between text-obsidian-textSecondary">
                <span>Leverage Bound</span>
                <span class="text-obsidian-positive font-semibold">100% Long Only</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
    `;
  },

  mount() {
    const btnRebalance = document.getElementById('btnRebalance');
    const rebalanceSection = document.getElementById('rebalanceSection');
    const btnCloseRebalance = document.getElementById('btnCloseRebalance');
    const btnRunOptimizer = document.getElementById('btnRunOptimizer');

    const runOptimization = () => {
      const maxTech = (parseFloat(document.getElementById('optMaxTech')?.value) || 30) / 100;
      const maxSingle = (parseFloat(document.getElementById('optMaxSingle')?.value) || 40) / 100;
      const minCash = (parseFloat(document.getElementById('optMinCash')?.value) || 5) / 100;

      const badge = document.getElementById('solverStatusBadge');
      const content = document.getElementById('optResultContent');
      if (badge) {
        badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-obsidian-cyan animate-ping"></span><span class="text-obsidian-cyan">Solving SLSQP...</span>`;
      }
      if (content) {
        content.innerHTML = `
          <div class="py-8 flex flex-col items-center justify-center space-y-2 text-obsidian-cyan">
            <i class="ph ph-circle-notch animate-spin text-2xl"></i>
            <span class="text-xs font-mono">Optimizing portfolio risk-adjusted return...</span>
          </div>
        `;
      }

      fetch(apiUrl(`/api/portfolio/optimize?maxTechWeight=${maxTech}&maxSingleWeight=${maxSingle}&minCashBuffer=${minCash}`))
        .then(r => r.json())
        .then(res => {
          if (!res) throw new Error('Empty response from optimizer');

          // Render Solver Status Badge
          let statusBadgeHtml = '';
          if (res.solverStatus === 'OPTIMAL') {
            statusBadgeHtml = `
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
                <i class="ph ph-check-circle"></i>
                <span>SLSQP Optimal (${res.provenance || 'scipy-slsqp'})</span>
              </span>`;
          } else if (res.solverStatus === 'FEASIBLE_FALLBACK') {
            statusBadgeHtml = `
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center space-x-1">
                <i class="ph ph-warning"></i>
                <span>Feasible Fallback (${res.provenance})</span>
              </span>`;
          } else {
            statusBadgeHtml = `
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center space-x-1">
                <i class="ph ph-x-circle"></i>
                <span>${res.solverStatus || 'Infeasible'}</span>
              </span>`;
          }
          if (badge) badge.innerHTML = statusBadgeHtml;

          // Render Allocation Comparison & Trades
          const trades = res.trades || [];
          const allocs = res.allocationComparison || [];
          const cashCompliant = res.cashBufferCompliant ? 'COMPLIANT' : 'NON_COMPLIANT';
          const cashColor = res.cashBufferCompliant ? 'text-emerald-400' : 'text-amber-400';

          const rowsHtml = allocs.map(a => {
            const beforeW = typeof a.beforeWeight === 'number' ? a.beforeWeight : 0;
            const afterW = typeof a.afterWeight === 'number' ? a.afterWeight : 0;
            const delta = afterW - beforeW;
            const deltaSign = delta > 0 ? '+' : '';
            const deltaColor = delta > 0.5 ? 'text-emerald-400' : (delta < -0.5 ? 'text-rose-400' : 'text-slate-400');

            return `
              <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border flex items-center justify-between text-xs font-mono">
                <div>
                  <span class="font-bold text-obsidian-textPrimary">${a.symbol}</span>
                  <span class="text-[10px] text-obsidian-textSecondary ml-1.5">${a.sector || ''}</span>
                </div>
                <div class="flex items-center space-x-3 text-right">
                  <span class="text-obsidian-textSecondary">${beforeW.toFixed(1)}%</span>
                  <i class="ph ph-arrow-right text-[10px] text-obsidian-textSecondary"></i>
                  <span class="font-semibold text-obsidian-cyan">${afterW.toFixed(1)}%</span>
                  <span class="${deltaColor} font-bold text-[11px] w-14 text-right">${deltaSign}${delta.toFixed(1)}%</span>
                </div>
              </div>
            `;
          }).join('');

          const tradesHtml = trades.map(t => {
            const isBuy = t.action === 'BUY';
            const isSell = t.action === 'SELL';
            const actionClass = isBuy
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              : (isSell ? 'bg-rose-500/15 text-rose-400 border-rose-500/30' : 'bg-slate-500/15 text-slate-400 border-slate-500/30');

            return `
              <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border space-y-1">
                <div class="flex items-center justify-between text-xs font-mono">
                  <div class="flex items-center space-x-2">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold border ${actionClass}">${t.action}</span>
                    <span class="font-bold text-obsidian-textPrimary">${t.symbol}</span>
                    <span class="text-[10px] text-obsidian-textSecondary">${t.currentWeight} → ${t.targetWeight}</span>
                  </div>
                  <div class="text-right">
                    <span class="font-bold text-obsidian-textPrimary">$${t.amountDollar ? t.amountDollar.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</span>
                    ${t.estimatedShares ? `<span class="text-[10px] text-obsidian-textSecondary block">~${t.estimatedShares} shs</span>` : ''}
                  </div>
                </div>
                <div class="text-[10px] text-obsidian-textSecondary font-sans pl-1">
                  ${t.rationale || 'Target alignment'}
                </div>
              </div>
            `;
          }).join('');

          if (content) {
            content.innerHTML = `
              <!-- Metrics Before vs After -->
              <div class="grid grid-cols-2 gap-2 text-xs font-mono">
                <div class="p-2 rounded-xl bg-obsidian-bg/80 border border-obsidian-border space-y-0.5">
                  <span class="text-[9px] uppercase tracking-wider text-obsidian-textSecondary block">Expected Return</span>
                  <div class="flex items-center space-x-2">
                    <span class="text-obsidian-textSecondary line-through">${res.metricsBefore?.expectedReturn || '—'}</span>
                    <i class="ph ph-arrow-right text-[10px] text-obsidian-textSecondary"></i>
                    <span class="font-bold text-emerald-400">${res.metricsAfter?.expectedReturn || '—'}</span>
                  </div>
                </div>
                <div class="p-2 rounded-xl bg-obsidian-bg/80 border border-obsidian-border space-y-0.5">
                  <span class="text-[9px] uppercase tracking-wider text-obsidian-textSecondary block">Sharpe Ratio</span>
                  <div class="flex items-center space-x-2">
                    <span class="text-obsidian-textSecondary line-through">${res.metricsBefore?.sharpeRatio || '—'}</span>
                    <i class="ph ph-arrow-right text-[10px] text-obsidian-textSecondary"></i>
                    <span class="font-bold text-obsidian-cyan">${res.metricsAfter?.sharpeRatio || '—'}</span>
                  </div>
                </div>
              </div>

              <!-- Cash Buffer Compliance -->
              <div class="p-2.5 rounded-xl bg-obsidian-bg/80 border border-obsidian-border flex items-center justify-between text-xs font-mono">
                <div class="flex items-center space-x-2">
                  <i class="ph ph-vault text-obsidian-cyan"></i>
                  <span class="text-obsidian-textSecondary">Cash Reserve Buffer:</span>
                  <span class="font-bold text-obsidian-textPrimary">${((res.cashAllocation || 0) * 100).toFixed(1)}%</span>
                </div>
                <span class="text-[10px] font-bold ${cashColor}">${cashCompliant}</span>
              </div>

              <!-- Target Allocation List -->
              <div class="space-y-1.5">
                <span class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary block">Target Allocation Weights</span>
                ${rowsHtml}
              </div>

              <!-- Proposed Trades -->
              <div class="space-y-1.5 pt-1">
                <span class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary block">Proposed Trade Deltas (${trades.length})</span>
                ${tradesHtml}
              </div>

              <!-- Provenance and Timestamp -->
              <div class="pt-1 flex items-center justify-between text-[9px] font-mono text-obsidian-textSecondary">
                <span>Provenance: ${res.provenance || 'scipy-slsqp'}</span>
                <span>As of: ${new Date(res.asOf || Date.now()).toLocaleTimeString()}</span>
              </div>
            `;
          }
        })
        .catch(err => {
          if (badge) {
            badge.innerHTML = `<span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">Optimization Error</span>`;
          }
          if (content) {
            content.innerHTML = `
              <div class="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 font-mono space-y-2">
                <div class="font-bold flex items-center space-x-1.5">
                  <i class="ph ph-warning-circle text-base"></i>
                  <span>Optimization Engine Error</span>
                </div>
                <p class="text-[11px] text-rose-200/80">${err.message}</p>
                <button id="btnRetryOpt" class="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold text-[10px]">Retry</button>
              </div>
            `;
            document.getElementById('btnRetryOpt')?.addEventListener('click', runOptimization);
          }
        });
    };

    if (btnRebalance) {
      btnRebalance.addEventListener('click', () => {
        if (rebalanceSection) {
          const isHidden = rebalanceSection.classList.contains('hidden');
          if (isHidden) {
            rebalanceSection.classList.remove('hidden');
            runOptimization();
          } else {
            rebalanceSection.classList.add('hidden');
          }
        }
      });
    }

    if (btnCloseRebalance) {
      btnCloseRebalance.addEventListener('click', () => {
        if (rebalanceSection) rebalanceSection.classList.add('hidden');
      });
    }

    if (btnRunOptimizer) {
      btnRunOptimizer.addEventListener('click', runOptimization);
    }

    // Fetch live portfolio data from /api/portfolio/live
    fetch(apiUrl('/api/portfolio/live'))
      .then(r => r.ok ? r.json() : null)
      .then(pf => {
        if (!pf || !pf.holdings) return;
        const sub = document.getElementById('portfolioValuationSub');
        const donut = document.getElementById('portfolioTotalDonut');
        if (sub && pf.totalValue) {
          const pnlSign = pf.unrealizedPnL >= 0 ? '+' : '';
          const pnlPctStr = typeof pf.unrealizedPnLPercent === 'number'
            ? `${pnlSign}${pf.unrealizedPnLPercent.toFixed(2)}%`
            : String(pf.unrealizedPnLPercent || '');
          sub.innerText = `Valuation: $${pf.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} • P&L: ${pnlSign}$${Math.abs(pf.unrealizedPnL).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${pnlPctStr})`;
        }
        if (donut && pf.totalValue) {
          donut.innerText = `$${(pf.totalValue / 1000).toFixed(1)}k`;
        }

        const container = document.getElementById('portfolioHoldingsContainer');
        if (container && pf.holdings.length > 0) {
          const rows = pf.holdings.map(h => {
            const isPos = (h.pnl || 0) >= 0;
            const holdingVal = typeof h.value === 'number' ? h.value : (Number(h.currentPrice || 0) * Number(h.shares || 0));
            const pnlStr = typeof h.pnl === 'number'
              ? `${isPos ? '+' : '-'}$${Math.abs(h.pnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : (h.changeToday || '0.00%');

            return `
            <div class="holding-row-item min-h-[54px] p-3 rounded-2xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/40 hover:bg-obsidian-hover flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer" data-symbol="${h.symbol}">
              <div class="flex items-center space-x-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-obsidian-bg border border-obsidian-border flex items-center justify-center font-mono text-xs font-bold text-obsidian-cyan flex-shrink-0">
                  ${h.symbol}
                </div>
                <div class="min-w-0">
                  <div class="text-xs font-semibold text-obsidian-textPrimary font-sans truncate">${h.name}</div>
                  <div class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">${h.shares} Shares • Live: $${Number(h.currentPrice || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
              </div>

              <div class="flex items-center space-x-2 flex-shrink-0 text-right">
                <div class="font-mono text-xs font-bold text-obsidian-textPrimary">$${holdingVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <span class="px-2 py-1 rounded-lg text-[11px] font-mono font-semibold ${isPos ? 'bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20' : 'bg-obsidian-negative/10 text-obsidian-negative border border-obsidian-negative/20'}">
                  ${pnlStr}
                </span>
              </div>
            </div>
            `;
          }).join('');
          container.innerHTML = rows;
        }
      })
      .catch((err) => {
        console.warn('[PortfolioPage] Could not load live portfolio data:', err);
      });
  }
};
