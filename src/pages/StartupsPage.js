// src/pages/StartupsPage.js – Route: /startups (MongoDB Venture Dealflow & ML Diligence)

import { Toast } from '../components/Toast.js';
import { apiUrl } from '../utils/api.js';

function getRiskColorClass(risk) {
  if (risk === 'Low') return 'bg-obsidian-positive/10 text-obsidian-positive border-obsidian-positive/20';
  if (risk === 'High') return 'bg-obsidian-negative/10 text-obsidian-negative border-obsidian-negative/20';
  return 'bg-obsidian-warning/10 text-obsidian-warning border-obsidian-warning/20';
}

export const StartupsPage = {
  deals: [],

  render() {
    return `
    <div class="space-y-4 pb-20 select-none">

      <!-- Top Title & Actions -->
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-obsidian-textPrimary font-sans">
            Startup Dealflow &amp; Diligence
          </h2>
          <p class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            MongoDB venture pipeline scored with Python quantitative diligence
          </p>
        </div>
        <div class="flex items-center space-x-2">
          <div id="startupsCountBadge" class="px-2.5 py-1 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-cyan font-semibold">
            Loading Deals...
          </div>
          <button id="btnToggleAddStartup" class="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-obsidian-cyan/20 to-obsidian-aiPurple/20 border border-obsidian-cyan/40 text-obsidian-cyan hover:border-obsidian-brightCyan text-xs font-mono font-semibold flex items-center space-x-1.5 active:scale-95 transition-all">
            <i class="ph-bold ph-plus text-sm"></i>
            <span>Add Deal</span>
          </button>
        </div>
      </div>

      <!-- Collapsible Add Custom Startup Form -->
      <form id="addStartupForm" class="hidden p-4 rounded-2xl jarvis-card space-y-3 animate-fadeIn">
        <div class="flex items-center justify-between">
          <span class="text-xs font-mono uppercase tracking-wider text-obsidian-cyan font-semibold">Register Custom Startup Deal</span>
          <button type="button" id="btnCancelAddStartup" class="text-xs text-obsidian-textSecondary hover:text-obsidian-textPrimary">Close</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <input name="symbol" required maxlength="8" placeholder="Code (e.g. AQ)" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono uppercase"/>
          <input name="name" required placeholder="Company Name (e.g. AeroQuant)" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none"/>
          <select name="stage" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary focus:border-obsidian-cyan focus:outline-none">
            <option value="Pre-Seed">Pre-Seed</option>
            <option value="Seed" selected>Seed</option>
            <option value="Series A">Series A</option>
            <option value="Series B">Series B</option>
            <option value="Series C">Series C</option>
          </select>
          <input name="sector" required placeholder="Sector (e.g. Edge AI Silicon)" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none"/>
          <input name="tam" placeholder="TAM (e.g. $14.0B)" value="$12.0B" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono"/>
          <select name="risk" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary focus:border-obsidian-cyan focus:outline-none">
            <option value="Low">Low Risk</option>
            <option value="Moderate" selected>Moderate Risk</option>
            <option value="High">High Risk</option>
          </select>
          <input name="arr" type="number" placeholder="ARR USD (e.g. 1200000)" value="1200000" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono"/>
          <input name="burnMonthly" type="number" placeholder="Monthly Burn (e.g. 95000)" value="95000" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono"/>
          <input name="cashOnHand" type="number" placeholder="Cash Balance (e.g. 2100000)" value="2100000" class="h-10 px-3 rounded-xl bg-obsidian-bg border border-obsidian-border text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-mono"/>
        </div>
        <div class="flex justify-end">
          <button type="submit" class="px-4 py-2 rounded-xl bg-gradient-to-r from-obsidian-cyan to-obsidian-aiPurple text-black font-semibold text-xs hover:brightness-110 active:scale-95 transition-all">
            Save to MongoDB
          </button>
        </div>
      </form>

      <!-- Filter Search Input (44px min height) -->
      <div class="relative flex items-center">
        <i class="ph ph-magnifying-glass text-base text-obsidian-textSecondary absolute left-3 pointer-events-none"></i>
        <input
          type="text"
          id="startupSearch"
          placeholder="Filter by sector, stage, or name..."
          class="w-full h-11 bg-obsidian-card border border-obsidian-border rounded-xl pl-9 pr-3 text-xs text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none font-sans"
        />
      </div>

      <!-- Startups Responsive Deal Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5" id="startupsRowList">
        <div class="col-span-full p-6 rounded-2xl bg-obsidian-card border border-obsidian-border text-center text-xs font-mono text-obsidian-textSecondary">
          Syncing venture deals from MongoDB Atlas...
        </div>
      </div>

      <!-- Diligence Memo Modal -->
      <div id="startupDiligenceModal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div class="w-full max-w-lg rounded-2xl jarvis-card p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
          <div class="flex items-start justify-between border-b border-obsidian-border pb-3">
            <div>
              <div id="memoTitle" class="text-base font-bold text-obsidian-textPrimary font-sans">Venture Diligence</div>
              <div id="memoSubtitle" class="text-[11px] font-mono text-obsidian-cyan mt-0.5">Python Quant Engine + MongoDB</div>
            </div>
            <button id="btnCloseMemoModal" class="w-8 h-8 rounded-lg bg-obsidian-bg border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center justify-center">
              <i class="ph ph-x text-base"></i>
            </button>
          </div>
          <div id="memoBody" class="space-y-3 text-xs text-obsidian-textPrimary font-sans">
            Running quantitative diligence...
          </div>
        </div>
      </div>

    </div>
    `;
  },

  renderDealsGrid(filterText = '') {
    const grid = document.getElementById('startupsRowList');
    const badge = document.getElementById('startupsCountBadge');
    if (!grid) return;

    const q = filterText.trim().toLowerCase();
    const filtered = this.deals.filter((d) =>
      !q || `${d.symbol} ${d.name} ${d.stage} ${d.sector}`.toLowerCase().includes(q)
    );

    if (badge) badge.textContent = `${this.deals.length} Active Deals`;

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-6 rounded-2xl bg-obsidian-card border border-obsidian-border text-center text-xs text-obsidian-textSecondary">No venture deals match "${filterText}".</div>`;
      return;
    }

    grid.innerHTML = filtered.map((s) => `
      <div class="startup-item-row p-4 rounded-2xl jarvis-card hover:border-obsidian-cyan/50 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer space-y-3" data-symbol="${s.symbol}" data-name="${s.name}">
        <div class="flex items-start justify-between">
          <div class="flex items-center space-x-3">
            <div class="w-10 h-10 rounded-xl bg-obsidian-bg border border-obsidian-cyan/30 flex items-center justify-center font-mono text-xs font-bold text-obsidian-cyan flex-shrink-0">
              ${s.symbol}
            </div>
            <div>
              <div class="flex items-center space-x-1.5">
                <span class="text-sm font-semibold text-obsidian-textPrimary font-sans">${s.name}</span>
                <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-obsidian-bg border border-obsidian-border text-obsidian-textSecondary">${s.stage}</span>
              </div>
              <div class="text-[11px] text-obsidian-textSecondary font-sans mt-0.5">${s.sector}</div>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold border ${getRiskColorClass(s.risk)}">
            ${s.risk}
          </span>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-obsidian-border/50 text-xs font-mono">
          <div>
            <span class="text-[10px] text-obsidian-textSecondary uppercase block">TAM</span>
            <span class="font-bold text-obsidian-textPrimary">${s.tam}</span>
          </div>
          <div class="text-center">
            <span class="text-[10px] text-obsidian-textSecondary uppercase block">Diligence</span>
            <span class="text-[10px] text-obsidian-cyan underline">Run ML Memo</span>
          </div>
          <div class="text-right">
            <span class="text-[10px] text-obsidian-textSecondary uppercase block">AI Score</span>
            <span class="font-bold text-obsidian-brightCyan text-sm">${s.score}/100</span>
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('.startup-item-row').forEach((row) => {
      row.addEventListener('click', () => {
        const sym = row.getAttribute('data-symbol');
        const name = row.getAttribute('data-name');
        this.openDiligenceModal(sym, name);
      });
    });
  },

  async fetchDeals() {
    const grid = document.getElementById('startupsRowList');
    try {
      const res = await fetch(apiUrl('/api/startups'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load venture deals');
      this.deals = data.deals || [];
      const searchVal = document.getElementById('startupSearch')?.value || '';
      this.renderDealsGrid(searchVal);
    } catch (err) {
      if (grid) {
        grid.innerHTML = `<div class="col-span-full p-5 rounded-2xl bg-obsidian-card border border-obsidian-negative/40 text-xs text-obsidian-negative">Error loading MongoDB venture deals: ${err.message}</div>`;
      }
    }
  },

  async openDiligenceModal(symbol, name) {
    const modal = document.getElementById('startupDiligenceModal');
    const titleEl = document.getElementById('memoTitle');
    const subEl = document.getElementById('memoSubtitle');
    const bodyEl = document.getElementById('memoBody');
    if (!modal || !bodyEl) return;

    if (titleEl) titleEl.textContent = `${name} (${symbol}) — Diligence Memo`;
    if (subEl) subEl.textContent = 'Running Python ML financial model + persisting to MongoDB...';
    bodyEl.innerHTML = `<div class="py-6 text-center text-xs font-mono text-obsidian-cyan animate-pulse">Computing runway, burn multiple, Rule of 40 &amp; moat risk...</div>`;
    modal.classList.remove('hidden');

    try {
      const res = await fetch(apiUrl(`/api/startups/${encodeURIComponent(symbol)}/diligence`), { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Diligence calculation failed');
      const m = data.memo;
      if (subEl) subEl.textContent = `${m.stage} • ${m.sector} • Verdict: ${m.verdict}`;
      bodyEl.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono">
          <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border">
            <div class="text-[10px] text-obsidian-textSecondary">SCORE</div>
            <div class="text-sm font-bold text-obsidian-brightCyan">${m.diligenceScore}/100</div>
          </div>
          <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border">
            <div class="text-[10px] text-obsidian-textSecondary">RUNWAY</div>
            <div class="text-sm font-bold text-obsidian-textPrimary">${m.runwayMonths} mo</div>
          </div>
          <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border">
            <div class="text-[10px] text-obsidian-textSecondary">BURN MULT</div>
            <div class="text-sm font-bold text-obsidian-textPrimary">${m.burnMultiple}x</div>
          </div>
          <div class="p-2.5 rounded-xl bg-obsidian-bg border border-obsidian-border">
            <div class="text-[10px] text-obsidian-textSecondary">RULE OF 40</div>
            <div class="text-sm font-bold text-obsidian-positive">${m.ruleOf40}%</div>
          </div>
        </div>
        <div class="space-y-1.5">
          <div class="text-[11px] font-mono uppercase text-obsidian-positive">Key Strengths</div>
          <ul class="list-disc pl-4 space-y-1 text-xs text-obsidian-textPrimary">
            ${(m.strengths || []).map((s) => `<li>${s}</li>`).join('')}
          </ul>
        </div>
        <div class="space-y-1.5">
          <div class="text-[11px] font-mono uppercase text-obsidian-warning">Key Risks</div>
          <ul class="list-disc pl-4 space-y-1 text-xs text-obsidian-textSecondary">
            ${(m.keyRisks || []).map((r) => `<li>${r}</li>`).join('')}
          </ul>
        </div>
        <div class="pt-2 flex justify-end">
          <a href="/ai-intelligence?prompt=${encodeURIComponent(`Review diligence memo for ${name} (${symbol}) and compare vs top venture deals`)}" data-link class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-obsidian-cyan to-obsidian-aiPurple text-black font-semibold text-xs">
            Discuss with Areos AI
          </a>
        </div>
      `;
    } catch (err) {
      bodyEl.innerHTML = `<div class="p-4 rounded-xl bg-obsidian-bg border border-obsidian-negative/40 text-xs text-obsidian-negative">${err.message}</div>`;
    }
  },

  mount() {
    this.fetchDeals();

    const search = document.getElementById('startupSearch');
    if (search) {
      search.addEventListener('input', (e) => {
        this.renderDealsGrid(e.target.value);
      });
    }

    const form = document.getElementById('addStartupForm');
    const toggleBtn = document.getElementById('btnToggleAddStartup');
    const cancelBtn = document.getElementById('btnCancelAddStartup');
    if (toggleBtn && form) {
      toggleBtn.addEventListener('click', () => form.classList.toggle('hidden'));
    }
    if (cancelBtn && form) {
      cancelBtn.addEventListener('click', () => form.classList.add('hidden'));
    }
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const payload = Object.fromEntries(fd.entries());
        try {
          const res = await fetch(apiUrl('/api/startups'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Failed to save startup deal');
          Toast.show(`Saved ${data.deal.name} to MongoDB!`);
          form.reset();
          form.classList.add('hidden');
          await this.fetchDeals();
        } catch (err) {
          Toast.show(`Error: ${err.message}`);
        }
      });
    }

    const closeBtn = document.getElementById('btnCloseMemoModal');
    const modal = document.getElementById('startupDiligenceModal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    }
  }
};
