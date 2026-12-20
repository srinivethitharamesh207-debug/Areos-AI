// src/pages/OverviewPage.js – Route: /overview (Institutional Landscape Dashboard)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

export const OverviewPage = {
  getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning, Alexander';
    if (hour < 18) return 'Good afternoon, Alexander';
    return 'Good evening, Alexander';
  },

  render() {
    return `
    <div class="space-y-5 pb-12 select-none">
      
      <!-- 1. Executive Header & Quick Actions Bar -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-b border-obsidian-border/50 pb-4">
        <div>
          <div class="flex items-center space-x-2.5">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-obsidian-textPrimary font-sans">
              ${this.getGreeting()}
            </h1>
            <span class="px-2 py-0.5 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-cyan font-semibold">
              INSTITUTIONAL TERMINAL
            </span>
          </div>
          <p class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            Continuous quantitative telemetry, risk attribution, and real-time market stream
          </p>
        </div>

        <div class="flex items-center space-x-2 flex-wrap">
          <div class="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-obsidian-card border border-obsidian-border text-[11px] font-mono text-obsidian-textSecondary">
            <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
            <span id="overviewDate">Oct 4 • LIVE STREAM</span>
          </div>

          <a href="/ai-intelligence" data-link class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-obsidian-cyan to-obsidian-aiPurple text-black font-semibold text-xs flex items-center space-x-1.5 shadow-[0_0_12px_rgba(34,211,238,0.25)] hover:brightness-110 active:scale-95 transition-all">
            <i class="ph-fill ph-sparkle text-sm"></i>
            <span>Ask Copilot</span>
          </a>
        </div>
      </div>

      <!-- 2. Top Quick Navigation Chips Row -->
      <div class="flex items-center space-x-2 overflow-x-auto no-scrollbar py-1 text-xs font-sans">
        <a href="/portfolio" data-link class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all whitespace-nowrap flex-shrink-0 group">
          <i class="ph ph-chart-pie-slice text-base text-obsidian-cyan group-hover:scale-110 transition-transform"></i>
          <span class="font-medium">Portfolio Engine</span>
        </a>
        <a href="/markets" data-link class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all whitespace-nowrap flex-shrink-0 group">
          <i class="ph ph-chart-line-up text-base text-obsidian-cyan group-hover:scale-110 transition-transform"></i>
          <span class="font-medium">Global Markets</span>
        </a>
        <a href="/analytics" data-link class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all whitespace-nowrap flex-shrink-0 group">
          <i class="ph ph-chart-bar text-base text-obsidian-cyan group-hover:scale-110 transition-transform"></i>
          <span class="font-medium">Quant Analytics</span>
        </a>
        <a href="/startups" data-link class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all whitespace-nowrap flex-shrink-0 group">
          <i class="ph ph-rocket-launch text-base text-obsidian-cyan group-hover:scale-110 transition-transform"></i>
          <span class="font-medium">Startup Radar (12)</span>
        </a>
        <a href="/watchlist" data-link class="px-4 py-2 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all whitespace-nowrap flex-shrink-0 group">
          <i class="ph ph-bookmark-simple text-base text-obsidian-cyan group-hover:scale-110 transition-transform"></i>
          <span class="font-medium">Watchlist</span>
        </a>
      </div>

      <!-- 3. KPI Stat Cards Row (Responsive: 2 cols on mobile, 4 cols on desktop landscape) -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <!-- Card 1: Portfolio Value -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 hover:border-obsidian-cyan/40 transition-all flex flex-col justify-between group shadow-lg">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span class="flex items-center space-x-1.5">
              <i class="ph ph-wallet text-obsidian-cyan text-xs"></i>
              <span>Portfolio Value</span>
            </span>
            <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
          </div>
          <div id="overviewPortfolioVal" class="mt-2 text-xl sm:text-2xl font-bold font-mono tracking-tight text-obsidian-textPrimary">$48,281.42</div>
          <div id="overviewPortfolioChg" class="mt-1 flex items-center justify-between text-[11px] font-mono">
            <span class="text-obsidian-positive flex items-center space-x-0.5">
              <i class="ph ph-arrow-up-right text-xs"></i>
              <span id="overviewPortfolioPct">+4.82%</span>
            </span>
            <span class="text-obsidian-textSecondary text-[10px]">$2,228.14 (24h)</span>
          </div>
        </div>

        <!-- Card 2: Market Sentiment -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 hover:border-obsidian-cyan/40 transition-all flex flex-col justify-between group shadow-lg">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span class="flex items-center space-x-1.5">
              <i class="ph ph-gauge text-obsidian-cyan text-xs"></i>
              <span>Market Sentiment</span>
            </span>
            <span class="text-[10px] font-mono text-obsidian-cyan font-semibold">NLP NLP</span>
          </div>
          <div id="overviewSentimentVal" class="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-obsidian-textPrimary">Bullish</div>
          <div class="mt-1 flex items-center justify-between text-[11px] font-mono">
            <span class="text-obsidian-cyan font-semibold" id="overviewSentimentScore">78 / 100</span>
            <span class="text-obsidian-textSecondary text-[10px]">Macro Optimism</span>
          </div>
        </div>

        <!-- Card 3: Portfolio Risk -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 hover:border-obsidian-warning/40 transition-all flex flex-col justify-between group shadow-lg">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span class="flex items-center space-x-1.5">
              <i class="ph ph-shield-check text-obsidian-warning text-xs"></i>
              <span>Risk & Volatility</span>
            </span>
            <span class="text-[10px] font-mono text-obsidian-warning font-semibold">VaR 95%</span>
          </div>
          <div id="overviewRiskVal" class="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-obsidian-textPrimary">Moderate</div>
          <div class="mt-1 flex items-center justify-between text-[11px] font-mono">
            <span class="text-obsidian-warning font-semibold" id="overviewRiskScore">42 / 100</span>
            <span class="text-obsidian-textSecondary text-[10px]">Beta 0.86 • Safe</span>
          </div>
        </div>

        <!-- Card 4: AI Insights -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-4 hover:border-obsidian-aiPurple/50 transition-all flex flex-col justify-between group shadow-lg">
          <div class="text-[10px] text-obsidian-textSecondary uppercase font-mono tracking-wider flex items-center justify-between">
            <span class="flex items-center space-x-1.5">
              <i class="ph-fill ph-sparkle text-obsidian-aiPurple text-xs"></i>
              <span>Active Signals</span>
            </span>
            <span class="px-1.5 py-0.5 rounded bg-obsidian-aiPurple/20 text-obsidian-aiPurple font-semibold text-[9px] font-mono">HIGH PRIORITY</span>
          </div>
          <div class="mt-2 text-xl sm:text-2xl font-bold font-mono tracking-tight text-obsidian-textPrimary">
            08 <span class="text-xs text-obsidian-textSecondary font-normal">Active Signals</span>
          </div>
          <div class="mt-1 flex items-center justify-between text-[11px] font-mono text-obsidian-aiPurple">
            <span>3 Actions Needed</span>
            <a href="/ai-intelligence" data-link class="text-[10px] hover:underline flex items-center space-x-0.5">
              <span>View</span>
              <i class="ph ph-caret-right text-[10px]"></i>
            </a>
          </div>
        </div>
      </div>

      <!-- 4. Main Multi-Column Landscape Grid (Left: 8 cols, Right: 4 cols) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        <!-- ================= LEFT COLUMN (8 cols): Charts & Market Tables ================= -->
        <div class="lg:col-span-8 space-y-5">
          
          <!-- S&P 500 Real-Time Telemetry Chart Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-4">
            
            <!-- Chart Header with timeframe chips -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-obsidian-border/60 gap-3">
              <div>
                <div class="flex items-center space-x-2">
                  <span class="text-xs font-mono font-semibold uppercase tracking-wider text-obsidian-textSecondary">S&P 500 Index (SPX)</span>
                  <span class="px-2 py-0.5 rounded bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20 text-[10px] font-mono font-semibold">MARKET OPEN</span>
                </div>
                <div class="flex items-baseline space-x-3 mt-1">
                  <span class="text-2xl sm:text-3xl font-bold font-mono text-obsidian-textPrimary">$5,842.10</span>
                  <span class="text-xs sm:text-sm font-mono text-obsidian-positive flex items-center font-semibold">
                    <i class="ph ph-arrow-up-right text-sm mr-0.5"></i> +71.45 (+1.24%)
                  </span>
                </div>
              </div>

              <!-- Timeframe Selectors -->
              <div class="flex items-center space-x-1 bg-obsidian-bg/80 p-1 rounded-xl border border-obsidian-border text-xs font-mono">
                <button class="px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all">1D</button>
                <button class="px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all">1W</button>
                <button class="px-2.5 py-1 rounded-lg bg-obsidian-card text-obsidian-cyan border border-obsidian-border font-semibold shadow-sm">1M</button>
                <button class="px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all">1Y</button>
                <button class="px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all">ALL</button>
              </div>
            </div>

            <!-- SVG Widescreen Wave Chart -->
            <div class="relative w-full h-56 sm:h-64">
              <svg class="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 900 240">
                <defs>
                  <linearGradient id="ovGradientWide" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.25"/>
                    <stop offset="60%" stop-color="#22D3EE" stop-opacity="0.08"/>
                    <stop offset="100%" stop-color="#22D3EE" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <!-- Grid Lines -->
                <line x1="0" y1="60" x2="900" y2="60" stroke="#202A35" stroke-dasharray="4 4" stroke-width="1"/>
                <line x1="0" y1="120" x2="900" y2="120" stroke="#202A35" stroke-dasharray="4 4" stroke-width="1"/>
                <line x1="0" y1="180" x2="900" y2="180" stroke="#202A35" stroke-dasharray="4 4" stroke-width="1"/>

                <!-- Area Fill -->
                <polygon points="0,240 0,170 120,155 240,165 360,115 480,135 600,85 750,55 900,30 900,240" fill="url(#ovGradientWide)"/>
                
                <!-- Trend Curve Line -->
                <path d="M0,170 Q120,150 240,165 T480,135 T750,55 T900,30" fill="none" stroke="#22D3EE" stroke-width="2.75" stroke-linecap="round"/>
                
                <!-- Peak Indicator Circle with Ring Pulse -->
                <circle cx="900" cy="30" r="5" fill="#67E8F9" stroke="#080B10" stroke-width="2.5"/>
              </svg>

              <!-- Floating Tooltip Box -->
              <div class="absolute top-4 right-4 px-3 py-1.5 rounded-xl bg-obsidian-bg/90 border border-obsidian-cyan/30 text-xs font-mono backdrop-blur-md shadow-lg pointer-events-none">
                <span class="text-obsidian-textSecondary text-[10px]">ATH Peak: </span>
                <span class="text-obsidian-cyan font-bold">$5,892.40</span>
              </div>
            </div>

            <!-- Deep Market Metrics Bar -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-obsidian-border/60 text-xs font-mono">
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">Day Range</div>
                <div class="font-semibold text-obsidian-textPrimary mt-0.5">$5,738 — $5,892</div>
              </div>
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">52-Week Range</div>
                <div class="font-semibold text-obsidian-textPrimary mt-0.5">$4,682 — $5,892</div>
              </div>
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">Volatility (VIX)</div>
                <div class="font-semibold text-obsidian-positive mt-0.5">14.28 (-3.4%)</div>
              </div>
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">Volume (24h)</div>
                <div class="font-semibold text-obsidian-textPrimary mt-0.5">3.82B Shares</div>
              </div>
            </div>
          </div>

          <!-- Market Movers & Real-Time Ticker Table -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div class="flex items-center space-x-2">
                <i class="ph ph-trend-up text-obsidian-cyan text-base"></i>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Institutional Top Movers & Telemetry</h3>
              </div>
              <a href="/markets" data-link class="text-xs font-mono text-obsidian-cyan hover:underline flex items-center space-x-1">
                <span>View All Markets</span>
                <i class="ph ph-caret-right text-xs"></i>
              </a>
            </div>

            <!-- Responsive Table View -->
            <div class="overflow-x-auto no-scrollbar">
              <table class="w-full text-left text-xs font-sans">
                <thead>
                  <tr class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary border-b border-obsidian-border/40">
                    <th class="py-2.5 px-3">Asset</th>
                    <th class="py-2.5 px-3">Price</th>
                    <th class="py-2.5 px-3">24h Change</th>
                    <th class="py-2.5 px-3 hidden sm:table-cell">AI Signal</th>
                    <th class="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-obsidian-border/30 font-mono">
                  <tr class="hover:bg-obsidian-hover/50 transition-colors">
                    <td class="py-3 px-3">
                      <div class="flex items-center space-x-2.5">
                        <div class="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400 text-xs font-sans">
                          NV
                        </div>
                        <div>
                          <div class="font-bold text-obsidian-textPrimary">NVDA</div>
                          <div class="text-[10px] text-obsidian-textSecondary font-sans">NVIDIA Corp</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-3 font-semibold text-obsidian-textPrimary">$138.45</td>
                    <td class="py-3 px-3 text-obsidian-positive font-semibold">+4.82%</td>
                    <td class="py-3 px-3 hidden sm:table-cell">
                      <span class="px-2 py-0.5 rounded-full bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20 text-[10px] font-semibold">
                        Strong Buy (0.92)
                      </span>
                    </td>
                    <td class="py-3 px-3 text-right">
                      <a href="/markets" data-link class="px-2.5 py-1 rounded-lg bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] inline-flex items-center space-x-1 active:scale-95 transition-all">
                        <span>Trade</span>
                      </a>
                    </td>
                  </tr>

                  <tr class="hover:bg-obsidian-hover/50 transition-colors">
                    <td class="py-3 px-3">
                      <div class="flex items-center space-x-2.5">
                        <div class="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center font-bold text-amber-400 text-xs font-sans">
                          TS
                        </div>
                        <div>
                          <div class="font-bold text-obsidian-textPrimary">TSLA</div>
                          <div class="text-[10px] text-obsidian-textSecondary font-sans">Tesla Inc</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-3 font-semibold text-obsidian-textPrimary">$248.90</td>
                    <td class="py-3 px-3 text-obsidian-positive font-semibold">+6.14%</td>
                    <td class="py-3 px-3 hidden sm:table-cell">
                      <span class="px-2 py-0.5 rounded-full bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20 text-[10px] font-semibold">
                        Breakout Momentum
                      </span>
                    </td>
                    <td class="py-3 px-3 text-right">
                      <a href="/markets" data-link class="px-2.5 py-1 rounded-lg bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] inline-flex items-center space-x-1 active:scale-95 transition-all">
                        <span>Trade</span>
                      </a>
                    </td>
                  </tr>

                  <tr class="hover:bg-obsidian-hover/50 transition-colors">
                    <td class="py-3 px-3">
                      <div class="flex items-center space-x-2.5">
                        <div class="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center font-bold text-cyan-400 text-xs font-sans">
                          AP
                        </div>
                        <div>
                          <div class="font-bold text-obsidian-textPrimary">AAPL</div>
                          <div class="text-[10px] text-obsidian-textSecondary font-sans">Apple Inc</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-3 font-semibold text-obsidian-textPrimary">$228.12</td>
                    <td class="py-3 px-3 text-obsidian-positive font-semibold">+0.94%</td>
                    <td class="py-3 px-3 hidden sm:table-cell">
                      <span class="px-2 py-0.5 rounded-full bg-obsidian-card text-obsidian-cyan border border-obsidian-border text-[10px] font-semibold">
                        Accumulate
                      </span>
                    </td>
                    <td class="py-3 px-3 text-right">
                      <a href="/markets" data-link class="px-2.5 py-1 rounded-lg bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] inline-flex items-center space-x-1 active:scale-95 transition-all">
                        <span>Trade</span>
                      </a>
                    </td>
                  </tr>

                  <tr class="hover:bg-obsidian-hover/50 transition-colors">
                    <td class="py-3 px-3">
                      <div class="flex items-center space-x-2.5">
                        <div class="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center font-bold text-purple-400 text-xs font-sans">
                          BT
                        </div>
                        <div>
                          <div class="font-bold text-obsidian-textPrimary">BTC-USD</div>
                          <div class="text-[10px] text-obsidian-textSecondary font-sans">Bitcoin Vault</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3 px-3 font-semibold text-obsidian-textPrimary">$68,412.00</td>
                    <td class="py-3 px-3 text-obsidian-positive font-semibold">+3.45%</td>
                    <td class="py-3 px-3 hidden sm:table-cell">
                      <span class="px-2 py-0.5 rounded-full bg-obsidian-aiPurple/15 text-obsidian-aiPurple border border-obsidian-aiPurple/30 text-[10px] font-semibold">
                        Macro Hedge
                      </span>
                    </td>
                    <td class="py-3 px-3 text-right">
                      <a href="/markets" data-link class="px-2.5 py-1 rounded-lg bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] inline-flex items-center space-x-1 active:scale-95 transition-all">
                        <span>Trade</span>
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <!-- ================= RIGHT COLUMN (4 cols): Allocation, Signals & Activity ================= -->
        <div class="lg:col-span-4 space-y-5">
          
          <!-- Asset Allocation Donut Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-4">
            <div class="flex items-center justify-between pb-2.5 border-b border-obsidian-border/60">
              <div>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Portfolio Allocation</h3>
                <p class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">Dynamic Risk Balancing</p>
              </div>
              <a href="/portfolio" data-link class="text-xs font-mono text-obsidian-cyan hover:underline flex items-center space-x-1">
                <span>Simulator</span>
                <i class="ph ph-caret-right text-xs"></i>
              </a>
            </div>

            <!-- Donut Visual & Breakdown -->
            <div class="flex flex-col items-center py-2 space-y-4">
              <div class="relative w-36 h-36 flex items-center justify-center flex-shrink-0">
                <svg class="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#161D26" stroke-width="12"></circle>
                  <!-- Equities 54% -->
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#22D3EE" stroke-width="12" stroke-dasharray="169.5 314" stroke-dashoffset="0"></circle>
                  <!-- ETFs 22% -->
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#A78BFA" stroke-width="12" stroke-dasharray="69.1 314" stroke-dashoffset="-169.5"></circle>
                  <!-- Crypto 12% -->
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#64748B" stroke-width="12" stroke-dasharray="37.7 314" stroke-dashoffset="-238.6"></circle>
                  <!-- Cash 8% -->
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#334155" stroke-width="12" stroke-dasharray="25.1 314" stroke-dashoffset="-276.3"></circle>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span class="text-[9px] font-mono text-obsidian-textSecondary uppercase tracking-widest">TOTAL</span>
                  <span class="text-base font-bold font-mono text-obsidian-textPrimary">$48.2k</span>
                  <span class="text-[9px] font-mono text-obsidian-positive">+4.82%</span>
                </div>
              </div>

              <!-- Allocation Legend -->
              <div class="w-full grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                <div class="p-2 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-obsidian-cyan flex-shrink-0"></span>
                    <span class="text-obsidian-textSecondary">Equities</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">54%</span>
                </div>

                <div class="p-2 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-obsidian-aiPurple flex-shrink-0"></span>
                    <span class="text-obsidian-textSecondary">ETFs</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">22%</span>
                </div>

                <div class="p-2 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-slate-500 flex-shrink-0"></span>
                    <span class="text-obsidian-textSecondary">Crypto</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">12%</span>
                </div>

                <div class="p-2 rounded-xl bg-obsidian-bg/70 border border-obsidian-border/50 flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-slate-700 flex-shrink-0"></span>
                    <span class="text-obsidian-textSecondary">Cash</span>
                  </div>
                  <span class="text-obsidian-textPrimary font-bold">8%</span>
                </div>
              </div>

              <a href="/portfolio" data-link class="w-full py-2.5 rounded-xl bg-obsidian-card border border-obsidian-cyan/30 hover:border-obsidian-cyan text-obsidian-cyan text-xs font-mono font-semibold flex items-center justify-center space-x-2 shadow-sm active:scale-95 transition-all">
                <i class="ph ph-arrows-clockwise text-sm"></i>
                <span>Execute Portfolio Rebalance</span>
              </a>
            </div>
          </div>

          <!-- Active AI Copilot Insights Feed -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div class="flex items-center space-x-2">
                <div class="w-5 h-5 rounded-md bg-obsidian-aiPurple/20 border border-obsidian-aiPurple/40 flex items-center justify-center text-obsidian-aiPurple">
                  <i class="ph-fill ph-sparkle text-xs"></i>
                </div>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Active AI Intelligence</h3>
              </div>
              <span class="text-[10px] font-mono text-obsidian-cyan">REAL-TIME</span>
            </div>

            <div class="space-y-2.5 text-xs font-sans">
              <!-- Insight 1 -->
              <div class="p-3 rounded-xl bg-obsidian-bg/80 border border-obsidian-border hover:border-obsidian-cyan/40 transition-all flex flex-col space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20 font-semibold">
                    OPPORTUNITY
                  </span>
                  <span class="text-[10px] font-mono text-obsidian-textSecondary">5m ago</span>
                </div>
                <p class="font-medium text-obsidian-textPrimary leading-snug">
                  NVDA broke resistance at $136.20 with institutional accumulation volume +42%.
                </p>
                <div class="flex items-center justify-between pt-1">
                  <span class="text-[10px] font-mono text-obsidian-textSecondary">Suggested Action: Hold Target $145</span>
                  <a href="/ai-intelligence" data-link class="text-[11px] font-mono text-obsidian-cyan hover:underline">
                    Analyze →
                  </a>
                </div>
              </div>

              <!-- Insight 2 -->
              <div class="p-3 rounded-xl bg-obsidian-bg/80 border border-obsidian-border hover:border-obsidian-warning/40 transition-all flex flex-col space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-warning/10 text-obsidian-warning border border-obsidian-warning/20 font-semibold">
                    RISK DRIFT
                  </span>
                  <span class="text-[10px] font-mono text-obsidian-textSecondary">18m ago</span>
                </div>
                <p class="font-medium text-obsidian-textPrimary leading-snug">
                  Tech sector weight reached 34.4% (exceeds benchmark cap of 30.0%).
                </p>
                <div class="flex items-center justify-between pt-1">
                  <span class="text-[10px] font-mono text-obsidian-textSecondary">Rebalance recommended</span>
                  <a href="/portfolio" data-link class="text-[11px] font-mono text-obsidian-warning hover:underline">
                    Rebalance →
                  </a>
                </div>
              </div>
            </div>
          </div>

          <!-- Recent Activity Log -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary flex items-center justify-between pb-1 border-b border-obsidian-border/50">
              <span>System & Trading Audit Log</span>
              <span>v4.8</span>
            </div>

            <div class="space-y-2 text-xs font-sans">
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/60 flex items-center justify-between">
                <div class="flex items-center space-x-2.5">
                  <div class="w-7 h-7 rounded-lg bg-obsidian-cyan/10 border border-obsidian-cyan/20 flex items-center justify-center text-obsidian-cyan">
                    <i class="ph ph-arrows-clockwise text-sm"></i>
                  </div>
                  <div>
                    <div class="font-medium text-obsidian-textPrimary">SLSQP Optimizer Executed</div>
                    <div class="text-[10px] text-obsidian-textSecondary font-mono">+1.5 NVDA • Sharpe 2.48</div>
                  </div>
                </div>
                <span class="text-[10px] font-mono text-obsidian-textSecondary">10m ago</span>
              </div>

              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/60 flex items-center justify-between">
                <div class="flex items-center space-x-2.5">
                  <div class="w-7 h-7 rounded-lg bg-obsidian-aiPurple/10 border border-obsidian-aiPurple/20 flex items-center justify-center text-obsidian-aiPurple">
                    <i class="ph-fill ph-sparkle text-sm"></i>
                  </div>
                  <div>
                    <div class="font-medium text-obsidian-textPrimary">Venture Radar Updated</div>
                    <div class="text-[10px] text-obsidian-textSecondary font-mono">12 Pre-Seed Deals Screened</div>
                  </div>
                </div>
                <span class="text-[10px] font-mono text-obsidian-textSecondary">42m ago</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
    `;
  },

  mount() {
    // Mount clock
    const dateEl = document.getElementById('overviewDate');
    if (dateEl) {
      const now = new Date();
      dateEl.innerText = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' • LIVE STREAM';
    }

    // Fetch live portfolio valuation
    fetch(apiUrl('/api/portfolio/live'))
      .then(r => r.ok ? r.json() : null)
      .then(pf => {
        if (!pf) return;
        const valEl = document.getElementById('overviewPortfolioVal');
        const pctEl = document.getElementById('overviewPortfolioPct');
        const sidebarValEl = document.getElementById('sidebarPortfolioVal');

        if (valEl && pf.totalValue) {
          const formatted = '$' + pf.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          valEl.innerText = formatted;
          if (sidebarValEl) sidebarValEl.innerText = formatted;
        }
        if (pctEl && pf.unrealizedPnLPercent) {
          pctEl.innerText = pf.unrealizedPnLPercent;
        }
      })
      .catch(() => {});

    // Fetch live analytics insights
    fetch(apiUrl('/api/analytics/insights'))
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        if (data.sentiment) {
          const sentVal = document.getElementById('overviewSentimentVal');
          const sentScore = document.getElementById('overviewSentimentScore');
          if (sentVal) sentVal.innerText = data.sentiment.sentimentLabel || 'Bullish';
          if (sentScore) sentScore.innerText = `${data.sentiment.overallScore} / 100`;
        }
        if (data.regime) {
          const riskVal = document.getElementById('overviewRiskVal');
          if (riskVal) riskVal.innerText = data.regime.regimeLabel || 'Moderate';
        }
      })
      .catch(() => {});
  }
};
