// src/pages/SettingsPage.js – Route: /settings (Mobile-First System & AI Configuration)

import { Toast } from '../components/Toast.js';
import { apiUrl, getApiBaseUrl, setApiBaseUrl } from '../utils/api.js';

const STORAGE_MODEL_KEY = 'areos_selected_model';
const STORAGE_DEMO_KEY = 'areos_demo_mode';

export const SettingsPage = {
  healthData: null,

  async fetchHealth() {
    try {
      const [healthRes, dbRes] = await Promise.all([
        fetch(apiUrl('/api/health')),
        fetch(apiUrl('/api/db/status')).catch(() => null)
      ]);
      if (healthRes.ok) {
        this.healthData = await healthRes.json();
      }
      if (dbRes && dbRes.ok) {
        this.dbStatusData = await dbRes.json();
      }
    } catch {
      this.healthData = { status: 'offline', configured: false, model: 'unknown' };
    }
  },

  render() {
    let selectedModel = localStorage.getItem(STORAGE_MODEL_KEY);
    if (!selectedModel || selectedModel === 'gemini-2.5-flash' || selectedModel.startsWith('gemini-1.')) {
      selectedModel = 'gemini-3.5-flash-lite';
      localStorage.setItem(STORAGE_MODEL_KEY, 'gemini-3.5-flash-lite');
    }
    const isDemoMode = localStorage.getItem(STORAGE_DEMO_KEY) === 'true';
    const isConfigured = this.healthData?.configured;
    const apiBaseUrl = getApiBaseUrl();

    return `
    <div class="space-y-4 pb-20 select-none">
      
      <!-- Top Title -->
      <div class="flex items-center justify-between pt-1">
        <div>
          <h2 class="text-lg font-bold tracking-tight text-obsidian-textPrimary font-sans">
            Settings & Security
          </h2>
          <p class="text-xs text-obsidian-textSecondary mt-0.5 font-sans">
            User profile, AI model engine & proxy integration
          </p>
        </div>
        <div class="px-2.5 py-1 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-cyan font-semibold">
          AES-256
        </div>
      </div>

      <!-- 2-Column Landscape Settings Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        
        <!-- Left: User Profile Card -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 space-y-4 shadow-xl">
          <div class="flex items-center space-x-2 border-b border-obsidian-border/60 pb-2">
            <i class="ph ph-user text-obsidian-cyan text-base"></i>
            <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">User Profile & Terminal Seat</h3>
          </div>
          <div class="space-y-3 text-xs font-sans">
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Full Name</label>
              <input
                type="text"
                id="profileFullName"
                value="Alexander Wright"
                class="w-full h-11 bg-obsidian-bg border border-obsidian-border rounded-xl px-3.5 text-obsidian-textPrimary font-sans focus:border-obsidian-cyan focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Institutional Account Tier</label>
              <div class="h-11 bg-obsidian-bg border border-obsidian-border rounded-xl px-3.5 flex items-center justify-between font-mono text-xs text-obsidian-textSecondary">
                <span>Institutional Managing Director Seat</span>
                <span class="text-obsidian-positive text-[10px] font-bold">VERIFIED</span>
              </div>
            </div>
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Security Encryption</label>
              <div class="h-11 bg-obsidian-bg border border-obsidian-border rounded-xl px-3.5 flex items-center justify-between font-mono text-xs text-obsidian-textSecondary">
                <span>AES-256 Cloud Session Cipher</span>
                <span class="text-obsidian-cyan text-[10px]">ACTIVE</span>
              </div>
            </div>
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">MongoDB Atlas & Kaggle Store</label>
              <div id="mongoDbStatusBox" class="p-3 rounded-xl bg-obsidian-bg border border-obsidian-border space-y-1.5 font-mono text-xs">
                <div class="flex items-center justify-between">
                  <span class="flex items-center space-x-2">
                    <span id="mongoStatusDot" class="w-2 h-2 rounded-full bg-obsidian-warning"></span>
                    <span id="mongoStatusText" class="text-obsidian-textPrimary">CHECKING ATLAS...</span>
                  </span>
                  <span id="mongoDbNameBadge" class="text-[10px] text-obsidian-cyan">areos_ai</span>
                </div>
                <div id="mongoCountsText" class="text-[10px] text-obsidian-textSecondary">
                  Loading historical Kaggle & live quote metrics...
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Gemini AI Integration Card -->
        <div class="bg-obsidian-card border border-obsidian-border rounded-2xl p-5 space-y-4 shadow-xl">
          <div class="flex items-center space-x-2 border-b border-obsidian-border/60 pb-2">
            <i class="ph-fill ph-sparkle text-obsidian-aiPurple text-base"></i>
            <h3 class="text-sm font-bold text-obsidian-textPrimary font-sans">Gemini AI Engine & Model Settings</h3>
          </div>
          <div class="space-y-3.5 text-xs font-sans">
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Backend Proxy Connection</label>
              <div id="proxyConnectionStatus" class="p-3 rounded-xl bg-obsidian-bg border border-obsidian-border flex items-center justify-between font-mono text-xs">
                <span class="flex items-center space-x-2">
                  <span class="w-2 h-2 rounded-full ${isConfigured ? 'bg-obsidian-positive' : 'bg-obsidian-warning'}"></span>
                  <span class="text-obsidian-textPrimary">${isConfigured ? 'CONNECTED TO GEMINI' : 'STANDBY / KEY PENDING'}</span>
                </span>
                <span class="text-[10px] text-obsidian-textSecondary">/api/chat</span>
              </div>
            </div>

            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Backend API Endpoint (Optional for Static Hosting)</label>
              <input
                type="url"
                id="inputApiBaseUrl"
                value="${apiBaseUrl}"
                placeholder="https://your-areos-backend.onrender.com (blank for local /api)"
                class="w-full h-11 bg-obsidian-bg border border-obsidian-border rounded-xl px-3.5 text-obsidian-textPrimary font-mono text-xs focus:border-obsidian-cyan focus:outline-none"
              />
            </div>

            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Model Selection</label>
              <select id="selectModelEngine" class="w-full h-11 bg-obsidian-bg border border-obsidian-border rounded-xl px-3 text-obsidian-textPrimary font-mono focus:border-obsidian-cyan focus:outline-none">
                <option value="gemini-3.5-flash-lite" ${selectedModel === 'gemini-3.5-flash-lite' ? 'selected' : ''}>Gemini 3.5 Flash Lite (Recommended, Fast & Reliable)</option>
                <option value="gemini-3.8-flash" ${selectedModel === 'gemini-3.8-flash' ? 'selected' : ''}>Gemini 3.8 Flash (Low Latency Tool Execution)</option>
                <option value="gemini-flash-latest" ${selectedModel === 'gemini-flash-latest' ? 'selected' : ''}>Gemini Flash Latest (Auto Alias)</option>
                <option value="gemini-pro-latest" ${selectedModel === 'gemini-pro-latest' ? 'selected' : ''}>Gemini Pro Latest (Deep Macro Reasoning)</option>
              </select>
              <p class="text-[10px] text-obsidian-textSecondary mt-1 font-mono">
                Active model: ${selectedModel}. Streaming SSE with tool execution.
              </p>
            </div>

            <!-- Demo Mode Switch -->
            <div class="pt-2 border-t border-obsidian-border/50 flex items-center justify-between">
              <div>
                <div class="text-xs font-medium text-obsidian-textPrimary font-sans">Demo Fallback Mode</div>
                <div class="text-[10px] text-obsidian-textSecondary font-sans mt-0.5 max-w-[280px]">
                  Simulate intelligent responses with offline quantitative tools when cloud API key is unavailable.
                </div>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" id="toggleDemoMode" class="sr-only peer" ${isDemoMode ? 'checked' : ''}>
                <div class="w-11 h-6 bg-obsidian-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-obsidian-aiPurple"></div>
              </label>
            </div>

            <!-- Save Button -->
            <div class="pt-2">
              <button id="btnSaveSettings" class="w-full h-11 rounded-xl bg-obsidian-cyan text-black font-semibold text-xs hover:bg-obsidian-brightCyan active:scale-95 transition-all shadow-md">
                Save Preferences
              </button>
            </div>
          </div>
        </div>

      </div>

    </div>
    `;
  },

  async mount() {
    await this.fetchHealth();

    // Hydrate proxy & MongoDB status indicators with live /api/health & /api/db/status data
    const proxyBox = document.getElementById('proxyConnectionStatus');
    if (proxyBox && this.healthData) {
      const ok = Boolean(this.healthData.configured);
      proxyBox.innerHTML = `
        <span class="flex items-center space-x-2">
          <span class="w-2 h-2 rounded-full ${ok ? 'bg-obsidian-positive' : 'bg-obsidian-warning'}"></span>
          <span class="text-obsidian-textPrimary">${ok ? 'CONNECTED TO GEMINI' : 'STANDBY / KEY PENDING'}</span>
        </span>
        <span class="text-[10px] text-obsidian-textSecondary">/api/chat</span>
      `;
    }

    const mongoDot = document.getElementById('mongoStatusDot');
    const mongoText = document.getElementById('mongoStatusText');
    const mongoDbBadge = document.getElementById('mongoDbNameBadge');
    const mongoCounts = document.getElementById('mongoCountsText');
    const mongo = this.dbStatusData?.mongodb || this.healthData?.mongodb;
    if (mongo && mongoText && mongoDot) {
      if (mongo.connected) {
        mongoDot.className = 'w-2 h-2 rounded-full bg-obsidian-positive';
        mongoText.innerText = 'CONNECTED (MONGODB ATLAS)';
        if (mongoDbBadge) mongoDbBadge.innerText = `${mongo.dbName} • ${mongo.dataSizeMB ?? 0} MB`;
        const c = mongo.counts || {};
        const dsCount = this.dbStatusData?.datasets?.length ?? 0;
        if (mongoCounts) {
          mongoCounts.innerText = `Kaggle datasets: ${dsCount} • Historical: ${(c.historical_prices || 0).toLocaleString()} • Sentiment: ${(c.market_sentiment || 0).toLocaleString()} • Live quotes: ${c.live_quotes || 0}`;
        }
      } else {
        mongoDot.className = 'w-2 h-2 rounded-full bg-obsidian-negative';
        mongoText.innerText = 'DISCONNECTED';
        if (mongoCounts) mongoCounts.innerText = mongo.error || mongo.reason || 'MongoDB unavailable';
      }
    }

    const select = document.getElementById('selectModelEngine');
    const demoToggle = document.getElementById('toggleDemoMode');
    const apiInput = document.getElementById('inputApiBaseUrl');
    const btn = document.getElementById('btnSaveSettings');

    if (btn) {
      btn.addEventListener('click', () => {
        if (select) {
          localStorage.setItem(STORAGE_MODEL_KEY, select.value);
        }
        if (demoToggle) {
          localStorage.setItem(STORAGE_DEMO_KEY, demoToggle.checked ? 'true' : 'false');
        }
        if (apiInput) {
          setApiBaseUrl(apiInput.value);
        }
        Toast.show('Settings and AI preferences saved.');
      });
    }
  }
};
