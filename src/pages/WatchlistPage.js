// src/pages/WatchlistPage.js – Route: /watchlist (MongoDB + Live Yahoo Quotes)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

export const WatchlistPage = {
  items: [],

  render() {
    return `
    <div class="space-y-4 pb-20 select-none">

      <!-- Top Title & Add Button -->
      <div class="flex items-center justify-between pt-1">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-obsidian-textPrimary font-sans">
            Monitored Watchlist
          </h2>
          <p id="watchlistSubtitle" class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            Live tracked assets persisted in MongoDB Atlas
          </p>
        </div>
        <button id="btnAddWatchlist" class="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-obsidian-cyan/20 to-obsidian-aiPurple/20 border border-obsidian-cyan/40 text-obsidian-cyan text-xs font-mono font-semibold flex items-center space-x-1.5 active:scale-95 transition-all">
          <i class="ph ph-plus text-base"></i>
          <span>Add Asset</span>
        </button>
      </div>

      <!-- Collapsible Add Watchlist Form -->
      <form id="addWatchlistForm" class="hidden p-4 rounded-2xl jarvis-card space-y-3 animate-fadeIn">
        <div class="flex items-center justify-between">
          <span class="text-xs font-mono uppercase tracking-wider text-obsidian-cyan font-semibold">Track New Ticker</span>
          <button type="button" id="btnCancelWatchlist" class="text-xs text-obsidian-textSecondary hover:text-obsidian-textPrimary">Close</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <input name="symbol" required placeholder="Symbol (e.g. MSFT)" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono uppercase"/>
          <input name="name" placeholder="Name (e.g. Microsoft)" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none"/>
          <input name="sector" placeholder="Sector (e.g. Cloud AI)" value="Equities" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none"/>
          <input name="target" placeholder="Target (e.g. $410.00)" value="Watch" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono"/>
        </div>
        <div class="flex justify-end">
          <button type="submit" class="px-4 py-2 rounded-xl bg-gradient-to-r from-obsidian-cyan to-obsidian-aiPurple text-black font-semibold text-xs hover:brightness-110 active:scale-95 transition-all">
            Add to Watchlist
          </button>
        </div>
      </form>

      <!-- Watchlist Cards Grid -->
      <div id="watchlistGrid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div class="col-span-full p-6 rounded-2xl bg-obsidian-card border border-obsidian-border text-center text-xs font-mono text-obsidian-textSecondary">
          Loading live watchlist quotes...
        </div>
      </div>

    </div>
    `;
  },

  renderGrid() {
    const grid = document.getElementById('watchlistGrid');
    const sub = document.getElementById('watchlistSubtitle');
    if (!grid) return;

    if (sub) {
      sub.textContent = `${this.items.length} tracked assets • Live Yahoo + MongoDB`;
    }

    if (this.items.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-6 rounded-2xl bg-obsidian-card border border-obsidian-border text-center text-xs text-obsidian-textSecondary">Watchlist is empty. Click "Add Asset" to track a ticker.</div>`;
      return;
    }

    grid.innerHTML = this.items.map((item) => `
      <div class="watchlist-item-row p-4 rounded-2xl jarvis-card hover:border-obsidian-cyan/50 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer space-y-3" data-symbol="${item.symbol}">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-obsidian-bg border border-obsidian-cyan/30 flex items-center justify-center font-mono text-xs font-bold text-obsidian-cyan flex-shrink-0">
              ${item.symbol}
            </div>
            <div class="min-w-0">
              <div class="text-sm font-semibold text-obsidian-textPrimary font-sans truncate">${item.name}</div>
              <div class="text-[11px] text-obsidian-textSecondary font-sans mt-0.5">${item.sector}</div>
            </div>
          </div>

          <div class="flex items-center space-x-1.5">
            <span class="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold ${item.isPositive ? 'bg-obsidian-positive/10 text-obsidian-positive border border-obsidian-positive/20' : 'bg-obsidian-negative/10 text-obsidian-negative border border-obsidian-negative/20'}">
              ${item.change}
            </span>
            <button class="btn-remove-watch w-7 h-7 rounded-lg bg-obsidian-bg border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-negative hover:border-obsidian-negative/40 flex items-center justify-center" data-symbol="${item.symbol}" title="Remove from watchlist">
              <i class="ph ph-x text-xs"></i>
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-obsidian-border/50 text-xs font-mono">
          <div>
            <span class="text-[10px] text-obsidian-textSecondary uppercase block">Entry Target</span>
            <span class="font-bold text-obsidian-cyan">${item.target}</span>
          </div>
          <div class="text-right">
            <span class="text-[10px] text-obsidian-textSecondary uppercase block">Live Quote</span>
            <span class="font-bold text-obsidian-textPrimary text-sm">${item.price}</span>
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('.btn-remove-watch').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sym = btn.getAttribute('data-symbol');
        try {
          const res = await fetch(apiUrl('/api/watchlist'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'remove', symbol: sym })
          });
          if (!res.ok) throw new Error('Failed to remove asset');
          Toast.show(`Removed ${sym} from watchlist`);
          await this.fetchWatchlist();
        } catch (err) {
          Toast.show(`Error: ${err.message}`);
        }
      });
    });

    grid.querySelectorAll('.watchlist-item-row').forEach((row) => {
      row.addEventListener('click', () => {
        const sym = row.getAttribute('data-symbol');
        Toast.show(`Viewing live alerts for ${sym}`);
      });
    });
  },

  async fetchWatchlist() {
    const grid = document.getElementById('watchlistGrid');
    try {
      const res = await fetch(apiUrl('/api/watchlist'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load watchlist');
      this.items = data.items || [];
      this.renderGrid();
    } catch (err) {
      if (grid) {
        grid.innerHTML = `<div class="col-span-full p-5 rounded-2xl bg-obsidian-card border border-obsidian-negative/40 text-xs text-obsidian-negative">Error loading watchlist: ${err.message}</div>`;
      }
    }
  },

  mount() {
    this.fetchWatchlist();

    const btn = document.getElementById('btnAddWatchlist');
    const form = document.getElementById('addWatchlistForm');
    const cancelBtn = document.getElementById('btnCancelWatchlist');
    if (btn && form) {
      btn.addEventListener('click', () => form.classList.toggle('hidden'));
    }
    if (cancelBtn && form) {
      cancelBtn.addEventListener('click', () => form.classList.add('hidden'));
    }
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const payload = { action: 'add', ...Object.fromEntries(fd.entries()) };
        try {
          const res = await fetch(apiUrl('/api/watchlist'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Failed to save asset');
          Toast.show(`Added ${payload.symbol.toUpperCase()} to watchlist`);
          form.reset();
          form.classList.add('hidden');
          await this.fetchWatchlist();
        } catch (err) {
          Toast.show(`Error: ${err.message}`);
        }
      });
    }
  }
};
