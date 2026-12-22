// src/components/AppHeader.js – Landscape-Ready Institutional App Header

export const AppHeader = {
  currentPath: '/overview',

  titles: {
    '/overview': { title: 'Executive Overview', icon: 'ph-house' },
    '/markets': { title: 'Global Market Telemetry', icon: 'ph-chart-line-up' },
    '/portfolio': { title: 'Portfolio Intelligence Engine', icon: 'ph-chart-pie-slice' },
    '/startups': { title: 'Venture & Startup Radar', icon: 'ph-rocket-launch' },
    '/analytics': { title: 'Quantitative Risk Analytics', icon: 'ph-chart-bar' },
    '/watchlist': { title: 'Asset Watchlist', icon: 'ph-bookmark-simple' },
    '/settings': { title: 'System & Security Settings', icon: 'ph-gear-six' },
    '/ai-intelligence': { title: 'Areos AI Copilot', icon: 'ph-sparkle' }
  },

  render(path = '/overview') {
    this.currentPath = path;
    const isAI = path === '/ai-intelligence';
    const pageMeta = this.titles[path] || { title: 'Areos AI', icon: 'ph-sparkle' };

    if (isAI) {
      return `
      <header id="appHeader" class="h-14 sm:h-16 flex-shrink-0 bg-obsidian-sidebar/95 backdrop-blur-md border-b border-obsidian-border px-3 sm:px-6 flex items-center justify-between z-20 select-none">
        <!-- Left: Drawer Button + Title -->
        <div class="flex items-center space-x-3">
          <button id="btnOpenHistoryDrawer" class="w-10 h-10 rounded-xl bg-obsidian-card border border-obsidian-border flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:border-obsidian-cyan/40 active:scale-95 transition-all" title="Chat History">
            <i class="ph ph-clock-counter-clockwise text-lg text-obsidian-cyan"></i>
          </button>
          
          <div class="flex items-center space-x-2.5">
            <div class="w-7 h-7 rounded-lg bg-gradient-to-tr from-obsidian-cyan to-obsidian-aiPurple flex items-center justify-center shadow-[0_0_12px_rgba(255,176,32,0.35)]">
              <i class="ph-fill ph-sparkle text-black text-xs"></i>
            </div>
            <div>
              <div class="flex items-center space-x-1.5">
                <span class="text-sm font-bold tracking-tight text-obsidian-textPrimary font-sans">Areos AI Copilot</span>
                <span class="w-1.5 h-1.5 rounded-full bg-obsidian-positive animate-pulse" title="System Online"></span>
              </div>
              <span class="text-[10px] text-obsidian-textSecondary font-mono hidden sm:inline">JARVIS Dual-Mode HUD • Gemini 3.5 Flash Lite</span>
            </div>
          </div>
        </div>

        <!-- Center: Live Inference Mode Badge on Widescreen -->
        <div class="hidden lg:flex items-center space-x-2 px-3 py-1 rounded-full bg-obsidian-card border border-obsidian-border text-xs font-mono text-obsidian-textSecondary">
          <span class="text-obsidian-aiPurple font-semibold">LLM + SSE Stream</span>
          <span>•</span>
          <span class="text-obsidian-cyan">Multi-Asset Optimizer Active</span>
        </div>

        <!-- Right: New Chat & Return Home -->
        <div class="flex items-center space-x-2">
          <button id="btnHeaderNewChat" class="px-3 py-2 rounded-xl bg-obsidian-card border border-obsidian-aiPurple/40 text-obsidian-textPrimary hover:border-obsidian-cyan text-xs font-sans flex items-center space-x-1.5 active:scale-95 transition-all" title="New Conversation">
            <i class="ph-bold ph-plus text-xs text-obsidian-aiPurple"></i>
            <span class="hidden sm:inline font-semibold">New Chat</span>
          </button>

          <a href="/overview" data-link id="btnHeaderHome" class="w-10 h-10 rounded-xl bg-obsidian-card border border-obsidian-border flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-cyan active:scale-95 transition-all" title="Back to Overview">
            <i class="ph ph-house text-lg"></i>
          </a>
        </div>
      </header>
      `;
    }

    return `
    <header id="appHeader" class="h-14 sm:h-16 flex-shrink-0 bg-obsidian-sidebar/95 backdrop-blur-md border-b border-obsidian-border px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 overflow-hidden z-20 select-none">
      
      <!-- Left: Mobile Menu / Brand & Breadcrumb Title -->
      <div class="flex items-center space-x-2.5 min-w-0">
        <!-- Mobile Sidebar Toggle / Home link -->
        <a href="/overview" data-link class="md:hidden w-8 h-8 rounded-lg bg-obsidian-card border border-obsidian-border flex items-center justify-center text-obsidian-cyan shrink-0">
          <i class="ph ph-polygon text-base"></i>
        </a>

        <!-- Breadcrumbs Title -->
        <div class="min-w-0">
          <div class="flex items-center space-x-2 whitespace-nowrap">
            <i class="ph ${pageMeta.icon} text-sm text-obsidian-cyan hidden sm:inline shrink-0"></i>
            <h1 class="text-sm sm:text-base font-bold tracking-tight text-obsidian-textPrimary font-sans whitespace-nowrap truncate" id="headerTitleText">
              ${pageMeta.title}
            </h1>
          </div>
          <p class="text-[10px] text-obsidian-textSecondary font-mono hidden md:block whitespace-nowrap truncate">
            Terminal / <span class="text-obsidian-cyan">${path.replace('/', '')}</span><span class="hidden 2xl:inline"> • High-Fidelity Market Stream</span>
          </p>
        </div>
      </div>

      <!-- Center: Real-Time Market Indices Ticker Banner (Visible on xl & up without wrapping) -->
      <div class="hidden xl:flex items-center space-x-2.5 px-3 py-1.5 rounded-xl bg-obsidian-card/80 border border-obsidian-border/80 text-[11px] font-mono whitespace-nowrap shrink-0">
        <!-- S&P 500 -->
        <a href="/markets" data-link class="flex items-center space-x-1.5 hover:text-obsidian-cyan transition-colors whitespace-nowrap">
          <span class="text-obsidian-textSecondary font-semibold">S&P 500</span>
          <span class="text-obsidian-textPrimary font-bold">5,842.10</span>
          <span class="text-obsidian-positive text-[10px]">+1.24%</span>
        </a>
        <span class="text-obsidian-border">•</span>
        <!-- NASDAQ -->
        <a href="/markets" data-link class="flex items-center space-x-1.5 hover:text-obsidian-cyan transition-colors whitespace-nowrap">
          <span class="text-obsidian-textSecondary font-semibold">NASDAQ</span>
          <span class="text-obsidian-textPrimary font-bold">18,340.65</span>
          <span class="text-obsidian-positive text-[10px]">+1.92%</span>
        </a>
        <span class="text-obsidian-border hidden 2xl:inline">•</span>
        <!-- NIFTY 50 -->
        <a href="/markets" data-link class="hidden 2xl:flex items-center space-x-1.5 hover:text-obsidian-cyan transition-colors whitespace-nowrap">
          <span class="text-obsidian-textSecondary font-semibold">NIFTY 50</span>
          <span class="text-obsidian-textPrimary font-bold">25,182.40</span>
          <span class="text-obsidian-positive text-[10px]">+0.86%</span>
        </a>
        <span class="text-obsidian-border">•</span>
        <!-- BTC -->
        <a href="/markets" data-link class="flex items-center space-x-1.5 hover:text-obsidian-cyan transition-colors whitespace-nowrap">
          <span class="text-obsidian-textSecondary font-semibold">BTC</span>
          <span class="text-obsidian-textPrimary font-bold">$68,412</span>
          <span class="text-obsidian-positive text-[10px]">+3.45%</span>
        </a>
      </div>

      <!-- Right: Action Bar (Search, Ask AI, Notifications, Profile) -->
      <div class="flex items-center space-x-2 sm:space-x-2.5 shrink-0 whitespace-nowrap">
        
        <!-- Global Search Command Trigger -->
        <button id="btnHeaderSearch" class="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/40 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center space-x-2 active:scale-95 transition-all" title="Search Everything (⌘K)">
          <i class="ph ph-magnifying-glass text-base text-obsidian-cyan"></i>
          <span class="text-xs font-sans hidden sm:inline text-obsidian-textSecondary">Search</span>
          <kbd class="hidden md:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-bg text-obsidian-textSecondary border border-obsidian-border">⌘K</kbd>
        </button>

        <!-- Direct Ask AI Button -->
        <a href="/ai-intelligence" data-link class="h-9 sm:h-10 px-3 rounded-xl bg-gradient-to-r from-obsidian-cyan/20 to-obsidian-aiPurple/20 border border-obsidian-cyan/40 text-obsidian-textPrimary hover:border-obsidian-brightCyan flex items-center space-x-2 shadow-[0_0_12px_rgba(255,176,32,0.22)] active:scale-95 transition-all text-xs font-sans">
          <i class="ph-fill ph-sparkle text-obsidian-aiPurple text-sm"></i>
          <span class="font-semibold hidden lg:inline">Ask AI</span>
        </a>

        <!-- Notification Bell -->
        <button id="btnHeaderNotif" class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-obsidian-card border border-obsidian-border flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-hover relative active:scale-95 transition-all" title="Notifications">
          <i class="ph ph-bell text-lg"></i>
          <span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-obsidian-cyan ring-2 ring-obsidian-sidebar animate-pulse"></span>
        </button>

        <!-- User Profile Avatar (Mobile visible, links to settings) -->
        <a href="/settings" data-link class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-obsidian-cyan to-obsidian-aiPurple p-[1px] flex items-center justify-center font-mono text-xs font-bold text-black hover:scale-105 active:scale-95 transition-transform" title="Profile Settings">
          <div class="w-full h-full bg-obsidian-card rounded-[11px] flex items-center justify-center text-obsidian-cyan font-bold text-xs">
            AW
          </div>
        </a>

      </div>
    </header>
    `;
  },

  update(path) {
    this.currentPath = path;
    const headerContainer = document.getElementById('appHeaderContainer');
    if (headerContainer) {
      headerContainer.innerHTML = this.render(path);
      this.attachListeners();
    }
  },

  attachListeners() {
    const btnSearch = document.getElementById('btnHeaderSearch');
    const btnNotif = document.getElementById('btnHeaderNotif');
    const btnOpenHistory = document.getElementById('btnOpenHistoryDrawer');
    const btnNewChat = document.getElementById('btnHeaderNewChat');
    const btnHome = document.getElementById('btnHeaderHome');

    if (btnSearch) {
      btnSearch.addEventListener('click', () => {
        window.SearchSheet?.open();
      });
    }

    if (btnNotif) {
      btnNotif.addEventListener('click', () => {
        window.Toast?.show('3 Market alerts: NVDA +4.82%, Fed Rate Probabilities 92%, 12 Venture Deals Screened.');
      });
    }

    if (btnOpenHistory) {
      btnOpenHistory.addEventListener('click', () => {
        window.HistoryDrawer?.open();
      });
    }

    if (btnHome) {
      btnHome.addEventListener('click', (e) => {
        e.preventDefault();
        window.router?.navigate('/overview');
      });
    }

    if (btnNewChat) {
      btnNewChat.addEventListener('click', () => {
        window.AIIntelligencePageInstance?.startNewChat();
      });
    }
  }
};
