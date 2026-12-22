// src/pages/MarketsPage.js – Route: /markets (Institutional Landscape Market Cockpit)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

const marketSets = {
  SP500: {
    name: "S&P 500 Index (SPX)",
    val: "$5,842.10",
    chg: "+1.24% today",
    low: "$5,738.20",
    high: "$5,892.40",
    points: "0,240 0,170 120,155 240,165 360,115 480,135 600,85 750,55 900,30 900,240",
    path: "M0,170 Q120,150 240,165 T480,135 T750,55 T900,30",
    dotY: 30
  },
  NIFTY: {
    name: "NIFTY 50 Index (NSE)",
    val: "25,182.40",
    chg: "+0.86% today",
    low: "24,980.10",
    high: "25,240.00",
    points: "0,240 0,190 120,175 240,155 360,135 480,115 600,125 750,85 900,45 900,240",
    path: "M0,190 Q120,175 240,155 T480,115 T750,85 T900,45",
    dotY: 45
  },
  NASDAQ: {
    name: "NASDAQ Composite (IXIC)",
    val: "$18,340.65",
    chg: "+1.92% today",
    low: "$17,990.50",
    high: "$18,410.20",
    points: "0,240 0,210 120,170 240,160 360,120 480,140 600,65 750,50 900,20 900,240",
    path: "M0,210 Q120,170 240,160 T480,140 T750,50 T900,20",
    dotY: 20
  },
  BTC: {
    name: "Bitcoin Vault (BTC-USD)",
    val: "$68,412.00",
    chg: "+3.45% today",
    low: "$65,820.00",
    high: "$69,100.00",
    points: "0,240 0,180 120,190 240,140 360,150 480,95 600,115 750,75 900,25 900,240",
    path: "M0,180 Q120,190 240,140 T480,95 T750,75 T900,25",
    dotY: 25
  }
};

const topMovers = [
  { symbol: 'NVDA', name: 'NVIDIA Corp', price: '$138.45', change: '+4.82%', signal: 'Strong Buy', isPositive: true },
  { symbol: 'TSLA', name: 'Tesla Inc', price: '$248.90', change: '+6.14%', signal: 'Breakout Momentum', isPositive: true },
  { symbol: 'AAPL', name: 'Apple Inc', price: '$228.12', change: '+0.94%', signal: 'Accumulate', isPositive: true },
  { symbol: 'MSFT', name: 'Microsoft Corp', price: '$442.80', change: '-0.65%', signal: 'Consolidating', isPositive: false }
];

export const MarketsPage = {
  activeSymbol: 'SP500',
  activeTimeframe: '1M',

  render() {
    return `
    <div class="space-y-5 pb-12 select-none">
      
      <!-- Top Title & Global Status Bar -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-b border-obsidian-border/50 pb-4">
        <div>
          <div class="flex items-center space-x-2.5">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-obsidian-textPrimary font-sans">
              Global Markets & Telemetry
            </h2>
            <span class="px-2 py-0.5 rounded-full bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20 text-[10px] font-mono font-semibold">
              LIVE SESSIONS
            </span>
          </div>
          <p class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            Institutional cross-asset streaming: US Equities, Indian NSE, Digital Assets & Macro Rates
          </p>
        </div>

        <div class="flex items-center space-x-2">
          <div class="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-obsidian-card border border-obsidian-border text-[11px] font-mono text-obsidian-positive">
            <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
            <span>NYSE / NASDAQ OPEN • VOL $142B</span>
          </div>
        </div>
      </div>

      <!-- Main Landscape Cockpit: Left 7 cols (Chart + Indices), Right 5 cols (Movers + Sectors) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        <!-- ================= LEFT COLUMN (7 cols): Main Chart & Index Selectors ================= -->
        <div class="lg:col-span-7 space-y-5">
          
          <!-- Index Switcher Grid (4 interactive index cards) -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button id="chip-SP500" class="market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-cyan text-obsidian-cyan text-left active:scale-95 transition-all shadow-md group" data-id="SP500">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono uppercase text-obsidian-textSecondary">US Equities</span>
                <i class="ph ph-chart-line-up text-sm"></i>
              </div>
              <div class="font-bold text-sm text-obsidian-textPrimary mt-1">S&P 500</div>
              <div class="text-[11px] font-mono text-obsidian-positive mt-0.5">+1.24%</div>
            </button>

            <button id="chip-NIFTY" class="market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary text-left active:scale-95 transition-all group" data-id="NIFTY">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono uppercase text-obsidian-textSecondary">India NSE</span>
                <i class="ph ph-chart-line-up text-sm"></i>
              </div>
              <div class="font-bold text-sm text-obsidian-textPrimary mt-1">NIFTY 50</div>
              <div class="text-[11px] font-mono text-obsidian-positive mt-0.5">+0.86%</div>
            </button>

            <button id="chip-NASDAQ" class="market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary text-left active:scale-95 transition-all group" data-id="NASDAQ">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono uppercase text-obsidian-textSecondary">Tech Focus</span>
                <i class="ph ph-chart-line-up text-sm"></i>
              </div>
              <div class="font-bold text-sm text-obsidian-textPrimary mt-1">NASDAQ</div>
              <div class="text-[11px] font-mono text-obsidian-positive mt-0.5">+1.92%</div>
            </button>

            <button id="chip-BTC" class="market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary text-left active:scale-95 transition-all group" data-id="BTC">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono uppercase text-obsidian-textSecondary">Crypto Vault</span>
                <i class="ph ph-currency-btc text-sm"></i>
              </div>
              <div class="font-bold text-sm text-obsidian-textPrimary mt-1">Bitcoin</div>
              <div class="text-[11px] font-mono text-obsidian-positive mt-0.5">+3.45%</div>
            </button>
          </div>

          <!-- Main Interactive Chart Card -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-4">
            
            <!-- Chart Header with active index and timeframes -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-obsidian-border/60 gap-3">
              <div>
                <div id="marketIndexName" class="text-xs font-mono font-semibold uppercase tracking-wider text-obsidian-textSecondary">
                  S&P 500 Index (SPX)
                </div>
                <div class="flex items-baseline space-x-3 mt-1">
                  <span id="marketValueDisplay" class="text-2xl sm:text-3xl font-bold font-mono text-obsidian-textPrimary">$5,842.10</span>
                  <span id="marketChangeDisplay" class="text-xs sm:text-sm font-mono text-obsidian-positive flex items-center font-semibold">
                    <i class="ph ph-arrow-up-right text-sm mr-0.5"></i> +1.24% today
                  </span>
                </div>
              </div>

              <!-- Timeframe Switcher -->
              <div class="flex items-center space-x-1 bg-obsidian-bg p-1 rounded-xl border border-obsidian-border text-xs font-mono">
                <button class="market-tf-chip px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary active:scale-95 transition-all" data-tf="1D">1D</button>
                <button class="market-tf-chip px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary active:scale-95 transition-all" data-tf="1W">1W</button>
                <button class="market-tf-chip px-2.5 py-1 rounded-lg bg-obsidian-card text-obsidian-cyan font-bold border border-obsidian-border shadow-sm active:scale-95 transition-all" data-tf="1M">1M</button>
                <button class="market-tf-chip px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary active:scale-95 transition-all" data-tf="1Y">1Y</button>
                <button class="market-tf-chip px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary active:scale-95 transition-all" data-tf="ALL">ALL</button>
              </div>
            </div>

            <!-- SVG Chart Area -->
            <div class="relative w-full h-64 sm:h-72" id="marketChartArea">
              <svg id="chartSvg" class="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 900 240">
                <defs>
                  <linearGradient id="cyanGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#FFB020" stop-opacity="0.28"/>
                    <stop offset="100%" stop-color="#FF6A00" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <line x1="0" y1="60" x2="900" y2="60" stroke="#2E2212" stroke-dasharray="4 4" stroke-width="1"/>
                <line x1="0" y1="120" x2="900" y2="120" stroke="#2E2212" stroke-dasharray="4 4" stroke-width="1"/>
                <line x1="0" y1="180" x2="900" y2="180" stroke="#2E2212" stroke-dasharray="4 4" stroke-width="1"/>

                <polygon id="svgArea" points="0,240 0,170 120,155 240,165 360,115 480,135 600,85 750,55 900,30 900,240" fill="url(#cyanGradient)"/>
                <path id="svgLine" d="M0,170 Q120,150 240,165 T480,135 T750,55 T900,30" fill="none" stroke="#FFB020" stroke-width="2.75" stroke-linecap="round"/>
                <circle id="svgDot" cx="900" cy="30" r="5" fill="#FCD34D" stroke="#030304" stroke-width="2.5"/>
              </svg>
            </div>

            <!-- Range Metrics Bottom Bar -->
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-obsidian-border/60 text-xs font-mono">
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">Day Low</div>
                <div class="font-bold text-obsidian-textPrimary mt-0.5" id="rangeLow">$5,738.20</div>
              </div>
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50">
                <div class="text-[10px] text-obsidian-textSecondary">Day High</div>
                <div class="font-bold text-obsidian-textPrimary mt-0.5" id="rangeHigh">$5,892.40</div>
              </div>
              <div class="p-2.5 rounded-xl bg-obsidian-bg/60 border border-obsidian-border/50 col-span-2 sm:col-span-1">
                <div class="text-[10px] text-obsidian-textSecondary">Inference Engine</div>
                <div class="font-bold text-obsidian-cyan mt-0.5">Continuous Telemetry</div>
              </div>
            </div>
          </div>

        </div>

        <!-- ================= RIGHT COLUMN (5 cols): Movers, Heatmap & Macro ================= -->
        <div class="lg:col-span-5 space-y-5">
          
          <!-- Top Market Movers List -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <div>
                <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Institutional Top Movers</h3>
                <p class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">Volume & Momentum Attribution</p>
              </div>
              <span class="text-[10px] font-mono text-obsidian-cyan font-semibold">24H DELTA</span>
            </div>

            <div class="space-y-2">
              ${topMovers.map(item => `
                <div class="market-mover-row p-3 rounded-xl bg-obsidian-bg/70 border border-obsidian-border hover:border-obsidian-cyan/40 hover:bg-obsidian-hover flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer" data-symbol="${item.symbol}">
                  <div class="flex items-center space-x-3 min-w-0">
                    <div class="w-9 h-9 rounded-xl bg-obsidian-card border border-obsidian-border flex items-center justify-center font-mono text-xs font-bold text-obsidian-cyan flex-shrink-0">
                      ${item.symbol}
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-obsidian-textPrimary font-sans truncate">${item.name}</div>
                      <div class="text-[10px] text-obsidian-textSecondary font-mono mt-0.5">${item.signal}</div>
                    </div>
                  </div>

                  <div class="flex items-center space-x-2.5 flex-shrink-0 text-right">
                    <div class="font-mono text-xs font-bold text-obsidian-textPrimary">${item.price}</div>
                    <span class="px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold ${item.isPositive ? 'bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20' : 'bg-obsidian-negative/10 text-obsidian-negative border border-obsidian-negative/20'}">
                      ${item.change}
                    </span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Sector Performance Heatmap -->
          <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-xl space-y-3">
            <div class="flex items-center justify-between pb-2 border-b border-obsidian-border/60">
              <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Sector Performance Heatmap</h3>
              <span class="text-[10px] font-mono text-obsidian-textSecondary">S&P Sectors</span>
            </div>

            <div class="space-y-2.5 text-xs font-mono">
              <div>
                <div class="flex justify-between text-obsidian-textSecondary mb-1">
                  <span>Technology</span>
                  <span class="text-obsidian-positive font-semibold">+3.2%</span>
                </div>
                <div class="w-full h-2 rounded-full bg-obsidian-bg"><div class="h-full rounded-full bg-obsidian-cyan w-[88%]"></div></div>
              </div>

              <div>
                <div class="flex justify-between text-obsidian-textSecondary mb-1">
                  <span>Healthcare</span>
                  <span class="text-obsidian-positive font-semibold">+1.1%</span>
                </div>
                <div class="w-full h-2 rounded-full bg-obsidian-bg"><div class="h-full rounded-full bg-obsidian-aiPurple w-[58%]"></div></div>
              </div>

              <div>
                <div class="flex justify-between text-obsidian-textSecondary mb-1">
                  <span>Financials</span>
                  <span class="text-obsidian-positive font-semibold">+0.8%</span>
                </div>
                <div class="w-full h-2 rounded-full bg-obsidian-bg"><div class="h-full rounded-full bg-obsidian-cyan w-[64%]"></div></div>
              </div>

              <div>
                <div class="flex justify-between text-obsidian-textSecondary mb-1">
                  <span>Energy & Commodities</span>
                  <span class="text-obsidian-negative font-semibold">-0.8%</span>
                </div>
                <div class="w-full h-2 rounded-full bg-obsidian-bg"><div class="h-full rounded-full bg-rose-500 w-[32%]"></div></div>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
    `;
  },

  mount() {
    const setMarket = (symbol) => {
      this.activeSymbol = symbol;
      const data = marketSets[symbol];
      if (!data) return;

      const nameEl = document.getElementById('marketIndexName');
      const valEl = document.getElementById('marketValueDisplay');
      const chgEl = document.getElementById('marketChangeDisplay');
      const lowEl = document.getElementById('rangeLow');
      const highEl = document.getElementById('rangeHigh');

      if (nameEl) nameEl.innerText = data.name;
      if (valEl) valEl.innerText = data.val;
      if (chgEl) chgEl.innerHTML = `<i class="ph ph-arrow-up-right text-xs mr-0.5"></i> ${data.chg}`;
      if (lowEl) lowEl.innerText = data.low;
      if (highEl) highEl.innerText = data.high;

      const svgArea = document.getElementById('svgArea');
      const svgLine = document.getElementById('svgLine');
      const svgDot = document.getElementById('svgDot');

      if (svgArea) svgArea.setAttribute('points', data.points);
      if (svgLine) svgLine.setAttribute('d', data.path);
      if (svgDot) svgDot.setAttribute('cy', data.dotY);

      document.querySelectorAll('.market-index-chip').forEach(chip => {
        const id = chip.getAttribute('data-id');
        if (id === symbol) {
          chip.className = 'market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-cyan text-obsidian-cyan text-left active:scale-95 transition-all shadow-md group';
        } else {
          chip.className = 'market-index-chip p-3 rounded-2xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary text-left active:scale-95 transition-all group';
        }
      });
    };

    document.querySelectorAll('.market-index-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const id = chip.getAttribute('data-id');
        if (id) setMarket(id);
      });
    });

    document.querySelectorAll('.market-tf-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.market-tf-chip').forEach(c => {
          c.className = 'market-tf-chip px-2.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary active:scale-95 transition-all';
        });
        chip.className = 'market-tf-chip px-2.5 py-1 rounded-lg bg-obsidian-card text-obsidian-cyan font-bold border border-obsidian-border shadow-sm active:scale-95 transition-all';
        Toast.show(`Timeframe set to ${chip.getAttribute('data-tf')}`);
      });
    });

    document.querySelectorAll('.market-mover-row').forEach(row => {
      row.addEventListener('click', () => {
        const sym = row.getAttribute('data-symbol');
        Toast.show(`Viewing quote & metrics for ${sym}`);
      });
    });

    // Fetch live quotes for indices and top movers
    fetch(apiUrl('/api/market/quotes?symbols=^GSPC,^NSEI,^IXIC,BTC-USD,NVDA,AAPL,MSFT,TSLA'))
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || !data.quotes) return;
        const q = data.quotes;

        if (q['^GSPC']) {
          marketSets.SP500.val = '$' + q['^GSPC'].price.toLocaleString();
          marketSets.SP500.chg = q['^GSPC'].changeStr + ' today';
          marketSets.SP500.low = '$' + q['^GSPC'].dayLow.toLocaleString();
          marketSets.SP500.high = '$' + q['^GSPC'].dayHigh.toLocaleString();
        }
        if (q['^NSEI']) {
          marketSets.NIFTY.val = q['^NSEI'].price.toLocaleString();
          marketSets.NIFTY.chg = q['^NSEI'].changeStr + ' today';
          marketSets.NIFTY.low = q['^NSEI'].dayLow.toLocaleString();
          marketSets.NIFTY.high = q['^NSEI'].dayHigh.toLocaleString();
        }
        if (q['^IXIC']) {
          marketSets.NASDAQ.val = '$' + q['^IXIC'].price.toLocaleString();
          marketSets.NASDAQ.chg = q['^IXIC'].changeStr + ' today';
          marketSets.NASDAQ.low = '$' + q['^IXIC'].dayLow.toLocaleString();
          marketSets.NASDAQ.high = '$' + q['^IXIC'].dayHigh.toLocaleString();
        }
        if (q['BTC-USD']) {
          marketSets.BTC.val = '$' + q['BTC-USD'].price.toLocaleString();
          marketSets.BTC.chg = q['BTC-USD'].changeStr + ' today';
          marketSets.BTC.low = '$' + q['BTC-USD'].dayLow.toLocaleString();
          marketSets.BTC.high = '$' + q['BTC-USD'].dayHigh.toLocaleString();
        }

        // Refresh currently active index display with live numbers
        setMarket(this.activeSymbol);

        // Update top movers live prices in the DOM
        ['NVDA', 'AAPL', 'MSFT', 'TSLA'].forEach(sym => {
          if (q[sym]) {
            const row = document.querySelector(`.market-mover-row[data-symbol="${sym}"]`);
            if (row) {
              const priceEl = row.querySelector('.font-bold');
              const chgEl = row.querySelector('span:last-child');
              if (priceEl) priceEl.innerText = '$' + q[sym].price.toLocaleString();
              if (chgEl) {
                chgEl.innerText = q[sym].changeStr;
                const isPos = q[sym].changePercent >= 0;
                chgEl.className = `px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold ${isPos ? 'bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20' : 'bg-obsidian-negative/10 text-obsidian-negative border border-obsidian-negative/20'}`;
              }
            }
          }
        });
      })
      .catch(() => {});
  }
};
