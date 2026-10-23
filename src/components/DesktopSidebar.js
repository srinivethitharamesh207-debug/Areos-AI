// src/components/DesktopSidebar.js – Institutional Landscape Web Navigation Sidebar

export const DesktopSidebar = {
  currentPath: '/overview',

  navItems: [
    { path: '/overview', label: 'Overview', icon: 'ph-house', badge: null },
    { path: '/markets', label: 'Markets & Telemetry', icon: 'ph-chart-line-up', badge: 'LIVE' },
    { path: '/portfolio', label: 'Portfolio Engine', icon: 'ph-chart-pie-slice', badge: null },
    { path: '/ai-intelligence', label: 'Areos AI Copilot', icon: 'ph-sparkle', badge: 'AI', isAI: true },
    { path: '/analytics', label: 'Quantitative Analytics', icon: 'ph-chart-bar', badge: 'v2' },
    { path: '/startups', label: 'Startup Radar', icon: 'ph-rocket-launch', badge: '12' },
    { path: '/watchlist', label: 'Asset Watchlist', icon: 'ph-bookmark-simple', badge: null },
    { path: '/settings', label: 'Settings & API Keys', icon: 'ph-gear-six', badge: null },
  ],

  render(activePath = '/overview') {
    this.currentPath = activePath;

    return `
    <aside id="desktopSidebar" class="hidden md:flex flex-col w-64 lg:w-72 bg-obsidian-sidebar border-r border-obsidian-border flex-shrink-0 h-full select-none justify-between z-30">
      
      <!-- 1. Brand Logo & System Status -->
      <div class="p-5 border-b border-obsidian-border/70 flex flex-col space-y-3">
        <div class="flex items-center justify-between">
          <a href="/overview" data-link class="flex items-center space-x-3 group">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-obsidian-cyan/20 to-obsidian-aiPurple/30 border border-obsidian-cyan/40 flex items-center justify-center shadow-[0_0_15px_rgba(34,211,238,0.25)] group-hover:scale-105 transition-transform">
              <svg class="w-5 h-5 text-obsidian-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
            </div>
            <div>
              <div class="text-sm font-bold tracking-tight text-obsidian-textPrimary font-sans flex items-center space-x-1.5">
                <span>Areos AI</span>
                <span class="text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded bg-obsidian-card text-obsidian-cyan border border-obsidian-border">PRO</span>
              </div>
              <p class="text-[10px] text-obsidian-textSecondary font-mono">Market Intelligence Terminal</p>
            </div>
          </a>
        </div>

        <!-- System Online Badge -->
        <div class="px-3 py-1.5 rounded-lg bg-obsidian-card/80 border border-obsidian-border flex items-center justify-between text-[11px] font-mono">
          <div class="flex items-center space-x-2">
            <span class="w-2 h-2 rounded-full bg-obsidian-positive animate-pulse"></span>
            <span class="text-obsidian-textSecondary">Quantum Engine</span>
          </div>
          <span class="text-obsidian-cyan font-semibold text-[10px]">0.8ms • LIVE</span>
        </div>
      </div>

      <!-- 2. Primary Navigation Links -->
      <div class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div class="px-3 pb-2 text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary">
          Platform Navigation
        </div>

        ${this.navItems.map(item => {
          const isActive = this.currentPath === item.path;
          const isAI = item.isAI;

          let btnClass = '';
          let iconClass = '';
          let textClass = '';

          if (isActive) {
            if (isAI) {
              btnClass = 'bg-gradient-to-r from-obsidian-aiPurple/20 to-obsidian-cyan/15 text-obsidian-textPrimary border border-obsidian-aiPurple/40 shadow-[0_0_12px_rgba(167,139,250,0.25)]';
              iconClass = 'ph-fill ph-sparkle text-obsidian-aiPurple';
              textClass = 'font-semibold text-obsidian-textPrimary';
            } else {
              btnClass = 'bg-obsidian-card text-obsidian-textPrimary border border-obsidian-cyan/30 shadow-[0_0_10px_rgba(34,211,238,0.15)]';
              iconClass = `ph-fill ${item.icon} text-obsidian-cyan`;
              textClass = 'font-semibold text-obsidian-textPrimary';
            }
          } else {
            if (isAI) {
              btnClass = 'text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-card/60 border border-transparent';
              iconClass = `ph ${item.icon} text-obsidian-aiPurple`;
              textClass = 'font-medium text-obsidian-textSecondary hover:text-obsidian-textPrimary';
            } else {
              btnClass = 'text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-card/60 border border-transparent';
              iconClass = `ph ${item.icon} text-obsidian-textSecondary group-hover:text-obsidian-cyan`;
              textClass = 'font-medium text-obsidian-textSecondary hover:text-obsidian-textPrimary';
            }
          }

          return `
          <a href="${item.path}" data-link data-nav-path="${item.path}" class="nav-sidebar-link flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-150 group active:scale-[0.98] ${btnClass}">
            <div class="flex items-center space-x-3">
              <i class="${iconClass} text-lg transition-transform group-hover:scale-110"></i>
              <span class="text-xs ${textClass} font-sans">${item.label}</span>
            </div>
            ${item.badge ? `
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded ${isAI ? 'bg-obsidian-aiPurple/20 text-obsidian-aiPurple border border-obsidian-aiPurple/30' : 'bg-obsidian-card text-obsidian-cyan border border-obsidian-border'} font-semibold">
                ${item.badge}
              </span>
            ` : ''}
          </a>
          `;
        }).join('')}

        <!-- Quick Search Trigger in Sidebar -->
        <div class="pt-4 px-1">
          <button id="btnSidebarQuickSearch" class="w-full px-3 py-2.5 rounded-xl bg-obsidian-card/70 border border-obsidian-border hover:border-obsidian-cyan/40 text-obsidian-textSecondary hover:text-obsidian-textPrimary flex items-center justify-between text-xs font-sans transition-all active:scale-[0.98]">
            <div class="flex items-center space-x-2">
              <i class="ph ph-magnifying-glass text-sm text-obsidian-cyan"></i>
              <span>Quick Search...</span>
            </div>
            <kbd class="px-1.5 py-0.5 rounded bg-obsidian-bg text-[10px] font-mono border border-obsidian-border text-obsidian-textSecondary">⌘K</kbd>
          </button>
        </div>
      </div>

      <!-- 3. Bottom User Profile & Engine Telemetry -->
      <div class="p-4 border-t border-obsidian-border/70 space-y-3 bg-obsidian-sidebar/60">
        <!-- Live Portfolio Snapshot in Sidebar -->
        <div class="p-3 rounded-xl bg-obsidian-card/60 border border-obsidian-border flex flex-col space-y-1">
          <div class="flex items-center justify-between text-[10px] font-mono text-obsidian-textSecondary uppercase">
            <span>Portfolio Value</span>
            <span class="text-obsidian-positive font-semibold">+4.82%</span>
          </div>
          <div class="text-sm font-bold font-mono text-obsidian-textPrimary tracking-tight" id="sidebarPortfolioVal">
            $48,281.42
          </div>
        </div>

        <!-- User Profile Row -->
        <div class="flex items-center justify-between pt-1">
          <a href="/settings" data-link class="flex items-center space-x-2.5 group">
            <div class="w-8 h-8 rounded-full bg-gradient-to-tr from-obsidian-cyan to-obsidian-aiPurple flex items-center justify-center font-mono text-xs font-bold text-black group-hover:scale-105 transition-transform">
              AW
            </div>
            <div class="min-w-0">
              <div class="text-xs font-semibold text-obsidian-textPrimary font-sans truncate">Alexander W.</div>
              <div class="text-[10px] text-obsidian-textSecondary font-mono truncate">Managing Director</div>
            </div>
          </a>
          <a href="/settings" data-link class="w-8 h-8 rounded-lg flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-card transition-colors" title="Settings">
            <i class="ph ph-gear-six text-base"></i>
          </a>
        </div>
      </div>

    </aside>
    `;
  },

  update(path) {
    this.currentPath = path;
    const sidebarContainer = document.getElementById('desktopSidebarContainer');
    if (sidebarContainer) {
      sidebarContainer.innerHTML = this.render(path);
      this.attachListeners();
    }
  },

  attachListeners() {
    const btnSearch = document.getElementById('btnSidebarQuickSearch');
    if (btnSearch) {
      btnSearch.addEventListener('click', () => {
        window.SearchSheet?.open();
      });
    }
  }
};
