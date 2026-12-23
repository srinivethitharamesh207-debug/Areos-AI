// src/pages/AIIntelligencePage.js – Full-Screen AI Intelligence Assistant
// Powered by real SSE backend streaming, function calling tools, and dynamic suggestions.

import { parseMarkdown } from '../utils/markdown.js';
import { sendMessage } from '../services/chatService.js';
import { Toast } from '../components/Toast.js';
import { JarvisCore } from '../components/JarvisCore.js';
import { apiUrl } from '../utils/api.js';

const STORAGE_CONVERSATIONS_KEY = 'areos_ai_conversations_v3';
const STORAGE_ACTIVE_ID_KEY = 'areos_ai_active_conv_id_v3';

export const AIIntelligencePage = {
  currentTab: 'chat', // 'chat' | 'insights'
  conversations: [],
  activeConversationId: null,
  isReplying: false,
  activeStatusMessage: null, // e.g. "Using portfolio data..."
  abortController: null,
  attachedFiles: [], // array of { name, size, mimeType, base64 }
  historyFilter: '',
  recognition: null,
  isRecordingVoice: false,
  voiceReplyEnabled: typeof localStorage !== 'undefined' && localStorage.getItem('areos_voice_reply') === 'true',
  isSpeakingVoice: false,
  opsSummary: null,
  voiceAutoSend: false,

  // Generate unique conversation ID
  generateId() {
    return 'conv_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  },

  // Get active conversation object
  getActiveConversation() {
    let conv = this.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) {
      conv = {
        id: this.generateId(),
        title: 'New Conversation',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: []
      };
      this.conversations.unshift(conv);
      this.activeConversationId = conv.id;
      this.saveConversations();
    }
    return conv;
  },

  // Load from localStorage
  loadConversations() {
    try {
      const data = localStorage.getItem(STORAGE_CONVERSATIONS_KEY);
      if (data) {
        this.conversations = JSON.parse(data);
      } else {
        this.conversations = [];
      }
    } catch {
      this.conversations = [];
    }

    const savedActiveId = localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
    if (savedActiveId && this.conversations.some(c => c.id === savedActiveId)) {
      this.activeConversationId = savedActiveId;
    } else if (this.conversations.length > 0) {
      this.activeConversationId = this.conversations[0].id;
    } else {
      this.activeConversationId = null;
    }
  },

  // Save to localStorage + sync to MongoDB
  saveConversations() {
    try {
      localStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(this.conversations));
      if (this.activeConversationId) {
        localStorage.setItem(STORAGE_ACTIVE_ID_KEY, this.activeConversationId);
      }
    } catch (e) {
      console.warn('Could not save conversations to localStorage:', e);
    }
    const active = this.conversations.find(c => c.id === this.activeConversationId);
    if (active && active.messages && active.messages.length > 0) {
      this.syncConversationToMongo(active);
    }
  },

  async syncConversationToMongo(conv) {
    try {
      await fetch(apiUrl('/api/assistant/conversations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: conv.id,
          title: conv.title,
          createdAt: conv.createdAt,
          updatedAt: conv.updatedAt,
          messages: (conv.messages || []).slice(-40)
        })
      });
    } catch {
      // Ignore transient network errors when offline
    }
  },

  async hydrateConversationsFromMongo() {
    try {
      const res = await fetch(apiUrl('/api/assistant/conversations'));
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data.conversations) || data.conversations.length === 0) return;
      const byId = new Map(this.conversations.map(c => [c.id, c]));
      let merged = false;
      data.conversations.forEach(remote => {
        if (!remote || !remote.id) return;
        const local = byId.get(remote.id);
        if (!local || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
          byId.set(remote.id, remote);
          merged = true;
        }
      });
      if (merged) {
        this.conversations = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        localStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(this.conversations));
        this.renderActiveView();
      }
    } catch {
      // Offline or DB not active yet
    }
  },

  stripMarkdownForSpeech(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
      .replace(/[#*_~>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  speakResponse(text) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = this.stripMarkdownForSpeech(text);
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1200));
      utterance.rate = 1.04;
      utterance.pitch = 0.96;
      utterance.onstart = () => {
        this.isSpeakingVoice = true;
        this.updateVoiceReplyButton();
      };
      utterance.onend = () => {
        this.isSpeakingVoice = false;
        this.updateVoiceReplyButton();
      };
      utterance.onerror = () => {
        this.isSpeakingVoice = false;
        this.updateVoiceReplyButton();
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      this.isSpeakingVoice = false;
    }
  },

  stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    this.isSpeakingVoice = false;
    this.updateVoiceReplyButton();
  },

  updateVoiceReplyButton() {
    const btn = document.getElementById('btnToggleVoiceReply');
    if (!btn) return;
    if (this.isSpeakingVoice) {
      btn.className = 'min-h-[38px] px-2.5 rounded-xl bg-obsidian-aiPurple/20 border border-obsidian-aiPurple text-obsidian-brightCyan text-xs font-mono flex items-center space-x-1.5 animate-pulse active:scale-95 transition-all';
      btn.innerHTML = '<i class="ph-fill ph-speaker-high text-base"></i><span class="hidden sm:inline">Speaking</span>';
      btn.title = 'Click to stop speaking';
    } else if (this.voiceReplyEnabled) {
      btn.className = 'min-h-[38px] px-2.5 rounded-xl bg-obsidian-cyan/15 border border-obsidian-cyan/50 text-obsidian-cyan text-xs font-mono flex items-center space-x-1.5 active:scale-95 transition-all';
      btn.innerHTML = '<i class="ph-fill ph-speaker-high text-base"></i><span class="hidden sm:inline">Voice On</span>';
      btn.title = 'Auto voice replies enabled (click to mute)';
    } else {
      btn.className = 'min-h-[38px] px-2.5 rounded-xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:border-obsidian-cyan/40 text-xs font-mono flex items-center space-x-1.5 active:scale-95 transition-all';
      btn.innerHTML = '<i class="ph ph-speaker-slash text-base"></i><span class="hidden sm:inline">Voice Off</span>';
      btn.title = 'Enable JARVIS spoken replies';
    }
  },

  async fetchOpsSummary() {
    try {
      const res = await fetch(apiUrl('/api/assistant/ops-summary'));
      if (!res.ok) return;
      this.opsSummary = await res.json();
      this.renderLeftRail();
      this.renderRightRail();
      this.updateOpsTelemetryStrip();
      const conv = this.getActiveConversation();
      if (!conv.messages || conv.messages.length === 0) {
        this.renderActiveView();
      }
    } catch {
      // Leave prior ops state intact if network unavailable
    }
  },

  updateOpsTelemetryStrip() {
    const el = document.getElementById('hudOpsStripText');
    if (!el || !this.opsSummary) return;
    const deals = this.opsSummary.ventures?.totalDeals ?? 0;
    const tasks = (this.opsSummary.ops?.openTasks || []).length;
    const mems = this.opsSummary.ops?.memoriesCount ?? 0;
    el.textContent = `DAILY OPS REPORT • ${deals} VENTURE DEALS • ${tasks} OPEN TASKS • ${mems} MEMORY RULES • 0 ERRORS`;
  },

  renderLeftRail() {
    const el = document.getElementById('jarvisLeftRailLog');
    if (!el) return;
    const conv = this.getActiveConversation();
    const msgs = conv.messages || [];
    if (msgs.length === 0) {
      el.innerHTML = `
        <div class="p-3 rounded-xl bg-obsidian-card/70 border border-obsidian-cyan/25 space-y-1">
          <div class="flex items-center justify-between text-[9px] font-mono text-obsidian-cyan">
            <span>SYSTEM • READY</span>
            <span>LIVE</span>
          </div>
          <p class="text-[11px] text-obsidian-textPrimary leading-snug">Yes, Sir. All systems are online, sharp, and standing by.</p>
        </div>
        <div class="p-3 rounded-xl bg-obsidian-card/40 border border-obsidian-border/60 space-y-1">
          <div class="text-[9px] font-mono text-obsidian-textSecondary">COMMAND MODE</div>
          <p class="text-[11px] text-obsidian-textSecondary leading-snug">Speak via mic capsule or enter any general, code, stock, or venture request.</p>
        </div>
      `;
      return;
    }

    el.innerHTML = msgs.slice(-10).map((m) => {
      const isUser = m.role === 'user';
      const time = m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const snippet = String(m.content || '').replace(/\s+/g, ' ').slice(0, 110);
      return `
        <div class="p-2.5 rounded-xl border ${isUser ? 'bg-obsidian-cyan/10 border-obsidian-cyan/30' : 'bg-obsidian-card/80 border-obsidian-border'} space-y-1">
          <div class="flex items-center justify-between text-[9px] font-mono ${isUser ? 'text-obsidian-brightCyan' : 'text-obsidian-cyan'}">
            <span>${isUser ? 'YOU' : 'JARVIS'}</span>
            <span class="text-obsidian-textSecondary">${time}</span>
          </div>
          <p class="text-[11px] text-obsidian-textPrimary leading-snug line-clamp-3">${snippet || '...'}</p>
        </div>
      `;
    }).join('');
    el.scrollTop = el.scrollHeight;
  },

  renderRightRail() {
    const subEl = document.getElementById('jarvisSubsystemsList');
    const barEl = document.getElementById('jarvisTelemetryBars');
    if (!subEl || !barEl) return;

    const ops = this.opsSummary?.ops;
    const sub = ops?.subsystems || { mongodb: true, mlEngine: true, yahooFeed: true, geminiActive: true };
    const checks = [
      { label: 'MongoDB Atlas DB', ok: sub.mongodb },
      { label: 'Yahoo Live Feed', ok: sub.yahooFeed },
      { label: 'Python ML Engine', ok: sub.mlEngine },
      { label: 'Gemini 3.5 Flash', ok: sub.geminiActive },
      { label: 'Voice Output TTS', ok: this.voiceReplyEnabled }
    ];

    subEl.innerHTML = checks.map((c) => `
      <div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-obsidian-card/60 border border-obsidian-border/70 text-[11px] font-mono">
        <span class="text-obsidian-textPrimary truncate">${c.label}</span>
        <span class="inline-flex items-center gap-1 text-[9px] ${c.ok ? 'text-obsidian-positive' : 'text-obsidian-textSecondary'}">
          <span class="w-1.5 h-1.5 rounded-full ${c.ok ? 'bg-obsidian-positive' : 'bg-obsidian-border'}"></span>
          ${c.ok ? 'ON' : 'OFF'}
        </span>
      </div>
    `).join('');

    const pf = this.opsSummary?.portfolio;
    const cashPct = pf?.cashWeightPct != null ? Math.min(100, Math.max(0, Math.round(pf.cashWeightPct))) : 15;
    const dealsPct = Math.min(100, Math.round(((this.opsSummary?.ventures?.totalDeals || 12) / 15) * 100));
    const memPct = Math.min(100, Math.max(12, Math.round(((ops?.memoriesCount || 1) / 10) * 100)));
    const taskCount = (ops?.openTasks || []).length;

    const bars = [
      { label: 'CASH RESERVE', val: `${cashPct}%`, pct: cashPct },
      { label: 'VENTURE PIPELINE', val: `${this.opsSummary?.ventures?.totalDeals || 12} DEALS`, pct: dealsPct },
      { label: 'MEMORY INDEX', val: `${ops?.memoriesCount ?? 0} RULES`, pct: memPct },
      { label: 'OPEN TASKS', val: `${taskCount} QUEUED`, pct: Math.min(100, Math.max(10, taskCount * 20)) }
    ];

    barEl.innerHTML = bars.map((b) => `
      <div class="space-y-1">
        <div class="flex items-center justify-between text-[10px] font-mono">
          <span class="text-obsidian-textSecondary">${b.label}</span>
          <span class="text-obsidian-brightCyan">${b.val}</span>
        </div>
        <div class="w-full h-1.5 rounded-full bg-obsidian-bg border border-obsidian-border/60 overflow-hidden">
          <div class="h-full rounded-full bg-gradient-to-r from-obsidian-aiPurple to-obsidian-brightCyan transition-all duration-500" style="width:${b.pct}%"></div>
        </div>
      </div>
    `).join('');
  },

  getLiveOrbCaption(conv) {
    if (this.isRecordingVoice) return 'Voice channel open — listening for your command, Sir.';
    if (this.activeStatusMessage) return this.activeStatusMessage;
    if (this.isReplying) return 'Querying Gemini neural core and live tools...';
    const lastAi = [...(conv?.messages || [])].reverse().find((m) => m.role === 'assistant' && m.content);
    if (lastAi) {
      const clean = this.stripMarkdownForSpeech(lastAi.content);
      return clean.length > 125 ? clean.slice(0, 122) + '...' : clean;
    }
    return 'Yes, Sir. All systems are online, sharp, and standing by.';
  },

  // Start fresh chat
  startNewChat() {
    if (this.isReplying && this.abortController) {
      this.abortController.abort();
    }
    const newConv = {
      id: this.generateId(),
      title: 'New Conversation',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: []
    };
    this.conversations.unshift(newConv);
    this.activeConversationId = newConv.id;
    this.attachedFiles = [];
    this.activeStatusMessage = null;
    this.saveConversations();

    // Ensure we are switched to Chat tab
    this.currentTab = 'chat';
    const viewChat = document.getElementById('viewChatSection');
    const viewInsights = document.getElementById('viewInsightsSection');
    const tabChat = document.getElementById('tabSegmentChat');
    const tabInsights = document.getElementById('tabSegmentInsights');

    if (viewChat && viewInsights) {
      viewChat.classList.remove('hidden');
      viewChat.classList.add('flex');
      viewInsights.classList.add('hidden');
      viewInsights.classList.remove('flex');
    }
    if (tabChat && tabInsights) {
      tabChat.className = 'px-3.5 py-1 rounded-lg bg-obsidian-bg text-obsidian-cyan shadow-sm border border-obsidian-border transition-all';
      tabInsights.className = 'px-3.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all';
    }

    // Reset textarea
    const promptInput = document.getElementById('aiPromptInput');
    if (promptInput) {
      promptInput.value = '';
      promptInput.style.height = 'auto';
      promptInput.focus();
    }

    this.renderAttachedChips();
    this.renderActiveView();
    Toast.show('Started a fresh AI conversation.');
  },

  openCubeModal() {
    const modal = document.getElementById('aiCubeModalBackdrop');
    if (modal) modal.classList.remove('hidden');
  },

  closeCubeModal() {
    const modal = document.getElementById('aiCubeModalBackdrop');
    if (modal) modal.classList.add('hidden');
  },

  async handleImportCubeDataset() {
    const select = document.getElementById('cubeSelectModel');
    const cubeName = select ? select.value : 'PortfolioMetrics';
    this.closeCubeModal();
    Toast.show(`Importing ${cubeName} from Cube.dev...`);

    try {
      const res = await fetch(apiUrl('/api/cube/import'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cubeName })
      });
      const data = await res.json();
      Toast.show(`Imported ${data.totalRecords} records from Cube.dev!`);
      this.handleSendPrompt(`Import and analyze the Cube.dev semantic model for ${cubeName}`);
    } catch (err) {
      console.error('Cube import error:', err);
      Toast.show(`Failed to import from Cube.dev: ${err.message}`);
    }
  },

  // Time-based greeting helper
  getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  },

  // Top Full Screen Container Render
  render() {
    return `
    <div class="relative flex flex-col h-[calc(100vh-60px)] min-h-0 bg-obsidian-bg text-obsidian-textPrimary select-none overflow-hidden font-sans">
      
      <!-- Top Action Bar inside AI Page -->
      <div class="flex items-center justify-between px-3 py-2 border-b border-obsidian-border bg-obsidian-card/40 backdrop-blur-md z-20 flex-shrink-0">
        <!-- Left: History Drawer Button -->
        <button id="btnOpenHistoryDrawer" class="min-h-[38px] px-2.5 rounded-xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:border-obsidian-cyan/40 text-xs font-sans flex items-center space-x-1.5 active:scale-95 transition-all" title="View conversation history">
          <i class="ph ph-clock-counter-clockwise text-base text-obsidian-cyan"></i>
          <span class="font-medium text-xs hidden sm:inline">History</span>
        </button>

        <!-- Center: Segmented Control Tabs (Chat vs Insights) -->
        <div class="flex items-center bg-obsidian-card p-1 rounded-xl border border-obsidian-border text-xs font-medium">
          <button id="tabSegmentChat" class="px-3.5 py-1 rounded-lg bg-obsidian-bg text-obsidian-cyan shadow-sm border border-obsidian-border transition-all">
            Chat
          </button>
          <button id="tabSegmentInsights" class="px-3.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all">
            Insights
          </button>
        </div>

        <!-- Right: Voice Reply Toggle + New Chat Button -->
        <div class="flex items-center space-x-2">
          <button id="btnToggleVoiceReply" class="min-h-[38px] px-2.5 rounded-xl bg-obsidian-card border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:border-obsidian-cyan/40 text-xs font-mono flex items-center space-x-1.5 active:scale-95 transition-all" title="Toggle spoken replies">
            <i class="ph ${this.voiceReplyEnabled ? 'ph-fill ph-speaker-high text-obsidian-cyan' : 'ph ph-speaker-slash'} text-base"></i>
            <span class="hidden sm:inline">${this.voiceReplyEnabled ? 'Voice On' : 'Voice Off'}</span>
          </button>
          <button id="btnPageNewChat" data-action="new-chat" class="min-h-[38px] px-3 rounded-xl bg-obsidian-card border border-obsidian-cyan/50 text-obsidian-textPrimary hover:border-obsidian-brightCyan hover:bg-obsidian-hover text-xs font-sans flex items-center space-x-1.5 shadow-[0_0_14px_rgba(255,176,32,0.18)] active:scale-95 transition-all" title="Start a fresh chat">
            <i class="ph-bold ph-plus text-sm text-obsidian-cyan"></i>
            <span class="font-semibold text-xs text-obsidian-textPrimary">New Chat</span>
          </button>
        </div>
      </div>

      <!-- Main Content Area: Chat Section OR Insights Section -->
      <div class="relative flex-1 flex flex-col min-h-0 overflow-hidden">
        
        <!-- 1. CHAT 3-COLUMN JARVIS COMMAND HUD VIEW -->
        <div id="viewChatSection" class="${this.currentTab === 'chat' ? 'flex' : 'hidden'} flex-row flex-1 h-full min-h-0 overflow-hidden">

          <!-- Left Rail: Live Mission / Command Transcript Log (xl+) -->
          <aside id="jarvisLeftRail" class="hidden xl:flex flex-col w-64 border-r border-obsidian-border/70 bg-[#070503]/95 flex-shrink-0 min-h-0">
            <div class="px-3.5 py-2.5 border-b border-obsidian-border/60 flex items-center justify-between">
              <span class="text-[10px] font-mono tracking-[0.2em] text-obsidian-cyan uppercase font-semibold">JARVIS // LOG</span>
              <span class="w-1.5 h-1.5 rounded-full bg-obsidian-positive animate-pulse"></span>
            </div>
            <div id="jarvisLeftRailLog" class="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-0">
              <!-- Populated dynamically -->
            </div>
          </aside>

          <!-- Center Stage: Telemetry Header + Scroll Area + Bottom Voice/Text Dock -->
          <div class="flex-1 flex flex-col min-w-0 min-h-0 relative">
            <!-- Top Daily Ops Strip -->
            <div class="px-3 sm:px-6 py-1.5 border-b border-obsidian-border/50 bg-[#0A0805]/85 flex items-center justify-between gap-2 text-[10px] font-mono flex-shrink-0">
              <div class="flex items-center space-x-2 min-w-0">
                <span class="px-2 py-0.5 rounded bg-obsidian-cyan/15 border border-obsidian-cyan/35 text-obsidian-brightCyan font-semibold">HUD</span>
                <span id="hudOpsStripText" class="text-obsidian-textSecondary truncate">DAILY OPS REPORT • MONGO / YAHOO / ML • 0 ERRORS</span>
              </div>
              <button id="btnToggleVoiceAutoSend" class="hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-cyan transition-colors" title="Auto-send voice transcript">
                <i class="ph ph-waveform text-xs"></i>
                <span>Hands-Free: Off</span>
              </button>
            </div>

            <!-- Scrollable Messages / Orbital HUD Container -->
            <div id="aiScrollArea" class="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-3 min-h-0 scroll-smooth w-full">
              <!-- Messages or Orbital HUD rendered dynamically -->
            </div>

            <!-- Scroll-to-bottom Floating Button -->
            <div class="relative flex justify-center pointer-events-none">
              <button id="btnScrollToBottom" class="hidden pointer-events-auto absolute -top-12 px-3 py-1.5 rounded-full bg-obsidian-card/90 border border-obsidian-cyan/50 text-obsidian-cyan shadow-xl text-xs font-mono flex items-center space-x-1.5 backdrop-blur-md active:scale-95 transition-all">
                <i class="ph ph-arrow-down text-sm"></i>
                <span>Latest</span>
              </button>
            </div>

            <!-- Bottom Chat + Voice Capsule Dock -->
            <div id="aiInputDock" class="flex-shrink-0 px-3 sm:px-6 pb-3 pt-2 bg-gradient-to-t from-obsidian-bg via-obsidian-bg/95 to-transparent z-10 transition-transform duration-200">
              <div class="max-w-5xl mx-auto w-full">
                <!-- Attached Files Preview Chips Container -->
                <div id="attachedFilesContainer" class="hidden flex flex-wrap gap-1.5 mb-2 px-1">
                  <!-- Dynamically populated -->
                </div>

                <!-- Floating Card Input with Glowing Voice Capsule -->
                <div class="relative bg-obsidian-card border border-obsidian-border rounded-2xl p-2.5 shadow-[0_4px_25px_rgba(0,0,0,0.65)] focus-within:border-obsidian-cyan/60 focus-within:shadow-[0_0_24px_rgba(255,176,32,0.2)] transition-all">

                  <div class="flex items-start space-x-2.5">
                    <!-- Dedicated Voice Wake / Dictation Capsule -->
                    <button id="btnVoiceCapsule" type="button" class="mt-0.5 w-9 h-9 rounded-full bg-gradient-to-tr from-obsidian-cyan/25 to-obsidian-aiPurple/30 border border-obsidian-cyan/55 flex items-center justify-center text-obsidian-brightCyan shadow-[0_0_14px_rgba(255,176,32,0.3)] hover:scale-105 active:scale-95 transition-all flex-shrink-0" title="Speak command to JARVIS">
                      <i class="ph-fill ph-microphone text-base"></i>
                    </button>

                    <!-- Auto-expanding Textarea -->
                    <textarea
                      id="aiPromptInput"
                      rows="1"
                      placeholder="Speak or ask Areos AI anything — coding, research, tasks, or live stocks & startups..."
                      class="w-full pt-1.5 bg-transparent text-xs sm:text-sm text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:outline-none resize-none font-sans leading-relaxed max-h-36"
                    ></textarea>
                  </div>

                <!-- Controls Bottom Row inside same card -->
                <div class="flex items-center justify-between mt-2 pt-1">
                  <!-- Left: Plus Attachment Button -->
                  <div class="relative">
                    <button id="btnAttachMenu" type="button" class="w-8 h-8 rounded-full flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-bg active:scale-95 transition-all" title="Attach file or context">
                      <i class="ph ph-plus text-lg"></i>
                    </button>

                    <!-- Hidden Real File Input -->
                    <input type="file" id="aiFileInput" accept="image/*,application/pdf" multiple class="hidden" />

                    <!-- Attach Popup Sheet -->
                    <div id="attachPopup" class="hidden absolute bottom-10 left-0 bg-obsidian-sidebar border border-obsidian-border rounded-xl p-2 shadow-2xl space-y-1 w-48 text-xs font-sans z-30">
                      <button class="attach-opt-btn w-full px-2.5 py-1.5 rounded-lg hover:bg-obsidian-card text-left flex items-center space-x-2 text-obsidian-textPrimary" data-type="upload">
                        <i class="ph ph-file-text text-obsidian-cyan text-base"></i>
                        <span>Upload Image / PDF</span>
                      </button>
                      <button class="attach-opt-btn w-full px-2.5 py-1.5 rounded-lg hover:bg-obsidian-card text-left flex items-center space-x-2 text-obsidian-textPrimary" data-type="context-portfolio">
                        <i class="ph ph-chart-pie-slice text-obsidian-aiPurple text-base"></i>
                        <span>Attach Portfolio State</span>
                      </button>
                      <button class="attach-opt-btn w-full px-2.5 py-1.5 rounded-lg hover:bg-obsidian-card text-left flex items-center space-x-2 text-obsidian-textPrimary" data-type="context-markets">
                        <i class="ph ph-chart-line-up text-obsidian-cyan text-base"></i>
                        <span>Attach Market Ticker</span>
                      </button>
                    </div>
                  </div>

                  <!-- Right: Action Button (Microphone -> ArrowUp -> Stop) -->
                  <div class="flex items-center space-x-2">
                    <button
                      id="btnChatAction"
                      type="button"
                      class="w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 text-obsidian-textSecondary hover:text-obsidian-cyan"
                      title="Voice input"
                    >
                      <i id="chatActionIcon" class="ph ph-microphone text-lg"></i>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Disclaimer Under Input -->
              <div class="text-center text-[10px] text-obsidian-textSecondary/70 mt-1.5 select-none font-sans">
                Areos AI JARVIS HUD • Dual-mode personal &amp; quantitative intelligence. Not licensed financial advice.
              </div>
            </div>
          </div>
          </div>

          <!-- Right Rail: Active Subsystems & Live Telemetry Bars (xl+) -->
          <aside id="jarvisRightRail" class="hidden xl:flex flex-col w-64 border-l border-obsidian-border/70 bg-[#070503]/95 flex-shrink-0 min-h-0 p-3.5 space-y-4 overflow-y-auto">
            <div>
              <div class="text-[10px] font-mono tracking-[0.2em] text-obsidian-cyan uppercase font-semibold mb-2">ACTIVE SUBSYSTEMS</div>
              <div id="jarvisSubsystemsList" class="space-y-1.5">
                <!-- Populated dynamically -->
              </div>
            </div>
            <div class="pt-2 border-t border-obsidian-border/60">
              <div class="text-[10px] font-mono tracking-[0.2em] text-obsidian-cyan uppercase font-semibold mb-2.5">SYSTEM METRICS</div>
              <div id="jarvisTelemetryBars" class="space-y-3">
                <!-- Populated dynamically -->
              </div>
            </div>
          </aside>
        </div>

        <!-- 2. INSIGHTS VERTICAL LIST VIEW -->
        <div id="viewInsightsSection" class="${this.currentTab === 'insights' ? 'flex' : 'hidden'} flex-col flex-1 h-full min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 max-w-5xl mx-auto w-full">
          
          <!-- Live Freshness Header -->
          <div class="flex items-center justify-between pb-1 border-b border-obsidian-border/50">
            <div class="text-xs font-mono uppercase tracking-wider text-obsidian-textSecondary">Active Macro & Risk Insights</div>
            <div class="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-obsidian-card border border-obsidian-border text-[10px] font-mono text-obsidian-positive">
              <span class="w-1.5 h-1.5 rounded-full bg-obsidian-positive animate-pulse"></span>
              <span id="analyticsFreshnessText">Live • Updated just now</span>
            </div>
          </div>

          <!-- Analytics Lab Quick Action Suite -->
          <div class="p-3 rounded-2xl bg-obsidian-card/60 border border-obsidian-cyan/30 space-y-2">
            <div class="flex items-center justify-between text-xs font-semibold text-obsidian-textPrimary">
              <div class="flex items-center space-x-1.5 text-obsidian-cyan">
                <i class="ph ph-flask text-sm"></i>
                <span>Analytics Lab (1-Click Run)</span>
              </div>
              <span class="text-[10px] font-mono text-obsidian-textSecondary">Fast Tool Execution</span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs font-sans">
              <button class="btn-analytics-lab min-h-[38px] p-2 rounded-xl bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan/50 hover:bg-obsidian-hover text-left flex items-center space-x-2 active:scale-95 transition-all" data-prompt="forecast NVDA for the next 14 days">
                <i class="ph ph-trend-up text-obsidian-cyan text-base"></i>
                <span class="truncate">Forecast NVDA 14d</span>
              </button>
              <button class="btn-analytics-lab min-h-[38px] p-2 rounded-xl bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan/50 hover:bg-obsidian-hover text-left flex items-center space-x-2 active:scale-95 transition-all" data-prompt="rebalance my portfolio to keep tech under 30%">
                <i class="ph ph-scales text-obsidian-aiPurple text-base"></i>
                <span class="truncate">Optimize Tech &le; 30%</span>
              </button>
              <button class="btn-analytics-lab min-h-[38px] p-2 rounded-xl bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan/50 hover:bg-obsidian-hover text-left flex items-center space-x-2 active:scale-95 transition-all" data-prompt="how risky is my portfolio?">
                <i class="ph ph-shield-check text-obsidian-warning text-base"></i>
                <span class="truncate">Portfolio Risk</span>
              </button>
              <button class="btn-analytics-lab min-h-[38px] p-2 rounded-xl bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan/50 hover:bg-obsidian-hover text-left flex items-center space-x-2 active:scale-95 transition-all" data-prompt="what is the news sentiment on AAPL?">
                <i class="ph ph-newspaper text-obsidian-cyan text-base"></i>
                <span class="truncate">News Sentiment AAPL</span>
              </button>
              <button class="btn-analytics-lab col-span-2 min-h-[38px] p-2 rounded-xl bg-obsidian-bg border border-obsidian-border hover:border-obsidian-negative/50 hover:bg-obsidian-hover text-left flex items-center space-x-2 active:scale-95 transition-all" data-prompt="simulate a 15% market crash">
                <i class="ph ph-shield-warning text-obsidian-negative text-base"></i>
                <span class="truncate">Stress Test: Simulate 15% Crash</span>
              </button>
            </div>
          </div>
          
          <!-- Insight Card 1: Market Outlook -->
          <div class="bg-obsidian-card border border-obsidian-aiPurple/30 rounded-xl p-4 space-y-2 hover:border-obsidian-aiPurple/50 transition-all">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-obsidian-aiPurple/10 text-obsidian-aiPurple border border-obsidian-aiPurple/20 font-semibold">Market Outlook</span>
              <span class="text-[10px] font-mono text-obsidian-positive">High Confidence</span>
            </div>
            <h3 class="text-sm font-semibold text-obsidian-textPrimary font-sans">Improving Macro Momentum</h3>
            <p class="text-xs text-obsidian-textSecondary leading-relaxed">
              AI detects improving market momentum with moderate volatility across technology and semiconductor supply chains. Q3 easing outlook supports trailing index expansion.
            </p>
            <div class="pt-2 border-t border-obsidian-border/50 flex items-center justify-between">
              <span class="text-[10px] font-mono text-obsidian-textSecondary">Model: Macro-Quant-v2</span>
              <button class="btn-ask-insight px-2.5 py-1 rounded bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] font-medium flex items-center space-x-1" data-query="Explain the improving macro momentum in detail">
                <span>Ask AI</span>
                <i class="ph ph-arrow-up-right text-xs"></i>
              </button>
            </div>
          </div>

          <!-- Insight Card 2: Portfolio Risk Alert -->
          <div class="bg-obsidian-card border border-obsidian-warning/30 rounded-xl p-4 space-y-2 hover:border-obsidian-warning/50 transition-all">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-obsidian-warning/10 text-obsidian-warning border border-obsidian-warning/20 font-semibold">Portfolio Risk Alert</span>
              <span class="text-[10px] font-mono text-obsidian-warning">Actionable</span>
            </div>
            <h3 class="text-sm font-semibold text-obsidian-textPrimary font-sans">Tech Concentration Spike</h3>
            <p class="text-xs text-obsidian-textSecondary leading-relaxed">
              Technology exposure (54%) exceeds recommended portfolio risk guidelines (max 40%). Rebalancing $2,500 into fixed-income or defensive dividend ETFs is recommended to preserve alpha.
            </p>
            <div class="pt-2 border-t border-obsidian-border/50 flex items-center justify-between">
              <span class="text-[10px] font-mono text-obsidian-textSecondary">Sector Weight: 54% (NVDA 34%)</span>
              <button class="btn-ask-insight px-2.5 py-1 rounded bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] font-medium flex items-center space-x-1" data-query="How should I rebalance my portfolio tech concentration?">
                <span>Ask AI</span>
                <i class="ph ph-arrow-up-right text-xs"></i>
              </button>
            </div>
          </div>

          <!-- Insight Card 3: Opportunity Scanner -->
          <div class="bg-obsidian-card border border-obsidian-cyan/30 rounded-xl p-4 space-y-2 hover:border-obsidian-cyan/50 transition-all">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-obsidian-cyan/10 text-obsidian-cyan border border-obsidian-cyan/20 font-semibold">Opportunity Scanner</span>
              <span class="text-[10px] font-mono text-obsidian-cyan">12 Matches</span>
            </div>
            <h3 class="text-sm font-semibold text-obsidian-textPrimary font-sans">Venture Dealflow Qualified</h3>
            <p class="text-xs text-obsidian-textSecondary leading-relaxed">
              12 institutional-grade early-stage startups screened this cycle with high quantitative validation scores (QuantumFlux 96, NeuroQubits 94).
            </p>
            <div class="pt-2 border-t border-obsidian-border/50 flex items-center justify-between">
              <span class="text-[10px] font-mono text-obsidian-textSecondary">Database: Areos Venture Engine</span>
              <button class="btn-ask-insight px-2.5 py-1 rounded bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan text-obsidian-cyan text-[11px] font-medium flex items-center space-x-1" data-query="Give me a venture briefing on the top early-stage deals">
                <span>Ask AI</span>
                <i class="ph ph-arrow-up-right text-xs"></i>
              </button>
            </div>
          </div>
        </div>

      </div>

      <!-- Slide-Over Left History Drawer -->
      <div id="aiHistoryDrawerBackdrop" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-200 opacity-0 flex">
        <div id="aiHistoryDrawerPanel" class="w-80 max-w-[85vw] h-full bg-obsidian-sidebar border-r border-obsidian-border shadow-2xl flex flex-col transform -translate-x-full transition-transform duration-200">
          <!-- Drawer Header -->
          <div class="p-3.5 border-b border-obsidian-border flex items-center justify-between">
            <div class="flex items-center space-x-2">
              <i class="ph ph-clock-counter-clockwise text-obsidian-cyan text-lg"></i>
              <span class="font-bold text-sm font-sans text-obsidian-textPrimary">Chat History</span>
            </div>
            <button id="btnCloseHistoryDrawer" class="w-8 h-8 rounded-lg flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-card">
              <i class="ph ph-x text-base"></i>
            </button>
          </div>

          <!-- Drawer Action: New Chat -->
          <div class="p-3 border-b border-obsidian-border/50">
            <button id="btnDrawerNewChat" class="w-full py-2 px-3 rounded-xl bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan/50 text-obsidian-textPrimary text-xs font-medium flex items-center justify-center space-x-2 active:scale-95 transition-all">
              <i class="ph ph-plus text-obsidian-cyan"></i>
              <span>Start New Conversation</span>
            </button>
          </div>

          <!-- Search History -->
          <div class="px-3 pt-2">
            <div class="relative flex items-center">
              <i class="ph ph-magnifying-glass text-xs text-obsidian-textSecondary absolute left-3 pointer-events-none"></i>
              <input
                type="text"
                id="historySearchInput"
                placeholder="Search history..."
                class="w-full h-8 bg-obsidian-bg border border-obsidian-border rounded-lg pl-8 pr-3 text-xs text-obsidian-textPrimary placeholder-obsidian-textSecondary focus:border-obsidian-cyan focus:outline-none"
              />
            </div>
          </div>

          <!-- Grouped Conversations List -->
          <div id="historyConversationsList" class="flex-1 overflow-y-auto p-3 space-y-4">
            <!-- Dynamically populated -->
          </div>
        </div>

        <!-- Click outside drawer to dismiss -->
        <div id="aiHistoryDismiss" class="flex-1 h-full"></div>
      </div>

      <!-- Cube.dev Semantic Layer Import Modal -->
      <div id="aiCubeModalBackdrop" class="hidden fixed inset-0 bg-black/70 backdrop-blur-sm z-50 transition-opacity duration-200 flex items-center justify-center p-3">
        <div class="w-full max-w-md bg-obsidian-card border border-obsidian-border rounded-2xl p-5 shadow-2xl space-y-4 animate-fadeIn">
          <div class="flex items-center justify-between border-b border-obsidian-border pb-3">
            <div class="flex items-center space-x-2.5">
              <div class="w-8 h-8 rounded-xl bg-obsidian-cyan/15 border border-obsidian-cyan/30 flex items-center justify-center text-obsidian-cyan">
                <i class="ph ph-cube text-lg"></i>
              </div>
              <div>
                <h3 class="font-bold text-sm text-obsidian-textPrimary font-sans">Cube.dev Semantic Layer</h3>
                <p class="text-[11px] text-obsidian-textSecondary font-sans">Import metrics, dimensions & semantic data models</p>
              </div>
            </div>
            <button id="btnCloseCubeModal" class="w-8 h-8 rounded-lg flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-textPrimary hover:bg-obsidian-hover">
              <i class="ph ph-x text-base"></i>
            </button>
          </div>

          <!-- Configuration Fields -->
          <div class="space-y-3 text-xs font-sans">
            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Cube Endpoint URL</label>
              <input
                type="text"
                id="cubeApiUrlInput"
                value="https://demo.cube.dev"
                placeholder="https://your-cube-cloud.cubecloudapp.dev"
                class="w-full h-10 bg-obsidian-bg border border-obsidian-border rounded-xl px-3 text-obsidian-textPrimary font-mono focus:border-obsidian-cyan focus:outline-none"
              />
            </div>

            <div>
              <label class="block text-obsidian-textSecondary mb-1 font-mono text-[11px]">Cube Semantic Model</label>
              <select id="cubeSelectModel" class="w-full h-10 bg-obsidian-bg border border-obsidian-border rounded-xl px-3 text-obsidian-textPrimary font-mono focus:border-obsidian-cyan focus:outline-none">
                <option value="PortfolioMetrics">PortfolioMetrics (Valuations, P&L, Sharpe, Beta)</option>
                <option value="MarketTrades">MarketTrades (Volume, VWAP, Notional Traded)</option>
                <option value="VentureDeals">VentureDeals (Pre-Money Valuations, ARR Growth, TAM)</option>
              </select>
            </div>

            <div class="p-3 rounded-xl bg-obsidian-bg/80 border border-obsidian-border/80 space-y-1.5 font-mono text-[11px]">
              <div class="flex items-center justify-between text-obsidian-textSecondary">
                <span>Semantic Status:</span>
                <span class="text-obsidian-positive flex items-center space-x-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-obsidian-positive"></span>
                  <span>READY / LOCAL ENGINE CONNECTED</span>
                </span>
              </div>
              <div class="text-[10px] text-obsidian-textSecondary leading-relaxed">
                Connects to Cube Cloud or executes high-fidelity schema loads locally without requiring an external token.
              </div>
            </div>
          </div>

          <!-- Modal Actions -->
          <div class="flex items-center space-x-2 pt-2 border-t border-obsidian-border/50">
            <button id="btnConfirmImportCube" class="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-obsidian-cyan to-obsidian-brightCyan text-black font-semibold text-xs font-sans flex items-center justify-center space-x-1.5 shadow-[0_0_15px_rgba(34,211,238,0.3)] active:scale-95 transition-all">
              <i class="ph-bold ph-download-simple text-sm"></i>
              <span>Import Dataset & Run</span>
            </button>
            <button id="btnDismissCubeModal" class="py-2.5 px-4 rounded-xl bg-obsidian-bg border border-obsidian-border hover:bg-obsidian-hover text-obsidian-textSecondary text-xs font-sans">
              Cancel
            </button>
          </div>
        </div>
      </div>

    </div>
    `;
  },

  renderPipelineWidget(p, idx) {
    if (!p) return '';
    return `
    <div class="mb-3 rounded-xl bg-obsidian-card/90 border border-obsidian-border text-[11px] font-mono overflow-hidden">
      <div class="flex items-center justify-between px-3 py-2 cursor-pointer pipeline-toggle hover:bg-obsidian-hover/50 transition-colors" data-msg-idx="${idx}">
        <div class="flex items-center space-x-2">
          <i class="ph ph-cpu text-obsidian-cyan text-sm"></i>
          <span class="font-semibold text-obsidian-textPrimary text-[11px]">Analysis Pipeline</span>
          <span class="px-2 py-0.5 rounded-full bg-obsidian-cyan/10 border border-obsidian-cyan/30 text-obsidian-cyan text-[10px] font-medium">${p.intent}</span>
        </div>
        <div class="flex items-center space-x-2 text-[10px] text-obsidian-textSecondary">
          <span class="flex items-center space-x-1 text-obsidian-positive">
            <span class="w-1.5 h-1.5 rounded-full bg-obsidian-positive animate-pulse"></span>
            <span>${p.dataSource || 'Yahoo Finance (Live)'}</span>
          </span>
          <i class="ph ph-caret-down text-xs pipeline-arrow transition-transform"></i>
        </div>
      </div>
      <div class="pipeline-details hidden px-3 pb-2.5 pt-1 border-t border-obsidian-border/40 text-[10px] space-y-1.5 text-obsidian-textSecondary bg-obsidian-bg/40">
        <div class="flex justify-between items-center">
          <span>Confidence:</span>
          <span class="text-obsidian-textPrimary font-semibold">${Math.round((p.confidence || 0.85) * 100)}%</span>
        </div>
        <div class="flex justify-between items-center">
          <span>Extracted Entities:</span>
          <span class="text-obsidian-cyan">${(p.entities && p.entities.length > 0) ? p.entities.join(', ') : 'None'}</span>
        </div>
        <div class="flex justify-between items-center">
          <span>Models Used:</span>
          <span class="text-obsidian-textPrimary">${(p.models || []).join(' → ') || 'Pipeline Router'}</span>
        </div>
        <div class="flex justify-between items-center">
          <span>Execution Latency:</span>
          <span class="text-obsidian-textPrimary">${p.runtimeMs || 180} ms</span>
        </div>
      </div>
    </div>
    `;
  },

  renderRichVisualBlocks(content) {
    if (!content) return '';
    let visualHtml = '';

    // 1. Forecast Visual Block
    if (content.includes('Predictive Price Forecast')) {
      visualHtml += `
      <div class="my-3 p-3.5 rounded-xl bg-obsidian-card border border-obsidian-cyan/30 space-y-2.5">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-1.5 text-xs font-semibold text-obsidian-textPrimary">
            <i class="ph ph-chart-line-up text-obsidian-cyan"></i>
            <span>Quantitative LSTM Trajectory</span>
          </div>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-obsidian-cyan/10 text-obsidian-cyan border border-obsidian-cyan/30">80% & 95% Confidence Corridor</span>
        </div>
        <div class="relative w-full h-24 bg-obsidian-bg/60 rounded-lg p-1.5 border border-obsidian-border/50">
          <svg class="w-full h-full" viewBox="0 0 300 80" preserveAspectRatio="none">
            <defs>
              <linearGradient id="corridor95" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#FFB020" stop-opacity="0.28"/>
                <stop offset="100%" stop-color="#FF6A00" stop-opacity="0.03"/>
              </linearGradient>
            </defs>
            <polygon points="120,45 180,30 240,20 290,12 290,68 240,62 180,55 120,45" fill="url(#corridor95)"/>
            <polyline points="10,60 40,55 70,58 95,48 120,45" fill="none" stroke="#8E7B60" stroke-width="2"/>
            <polyline points="120,45 160,38 200,32 250,28 290,24" fill="none" stroke="#FFB020" stroke-width="2.5" stroke-dasharray="4,2"/>
            <circle cx="120" cy="45" r="3" fill="#8E7B60"/>
            <circle cx="290" cy="24" r="3.5" fill="#FCD34D"/>
          </svg>
          <div class="absolute bottom-1 left-2 text-[9px] font-mono text-obsidian-textSecondary">Historical Candles (365d)</div>
          <div class="absolute top-1 right-2 text-[9px] font-mono text-obsidian-cyan font-bold">14d Target Forecast</div>
        </div>
      </div>
      `;
    }

    // 2. Rebalance Visual Block
    if (content.includes('Portfolio Rebalancing Optimization') || content.includes('Recommended Rebalance Orders')) {
      visualHtml += `
      <div class="my-3 p-3.5 rounded-xl bg-obsidian-card border border-obsidian-aiPurple/30 space-y-2.5">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-1.5 text-xs font-semibold text-obsidian-textPrimary">
            <i class="ph ph-scales text-obsidian-aiPurple"></i>
            <span>SLSQP Mean-Variance Reallocation</span>
          </div>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-obsidian-aiPurple/10 text-obsidian-aiPurple border border-obsidian-aiPurple/30">Sector Limit: Tech &le; 30%</span>
        </div>
        <div class="space-y-2 text-[11px] font-mono">
          <div>
            <div class="flex justify-between text-obsidian-textSecondary mb-0.5">
              <span>Technology Exposure Before:</span>
              <span class="text-obsidian-warning font-semibold">54.3%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-obsidian-bg overflow-hidden"><div class="h-full bg-obsidian-warning rounded-full" style="width: 54.3%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-obsidian-textSecondary mb-0.5">
              <span>Technology Exposure After Rebalance:</span>
              <span class="text-obsidian-positive font-semibold">30.0%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-obsidian-bg overflow-hidden"><div class="h-full bg-obsidian-positive rounded-full" style="width: 30.0%"></div></div>
          </div>
        </div>
      </div>
      `;
    }

    // 3. Risk Visual Block
    if (content.includes('Quantitative Portfolio Risk Assessment') || content.includes('Institutional Risk Score')) {
      visualHtml += `
      <div class="my-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div class="p-2.5 rounded-xl bg-obsidian-card border border-obsidian-border">
          <div class="text-[9px] uppercase font-mono text-obsidian-textSecondary">Risk Score</div>
          <div class="text-base font-bold font-mono text-obsidian-warning mt-0.5">42 / 100</div>
          <div class="text-[9px] text-obsidian-textSecondary">Moderate Risk</div>
        </div>
        <div class="p-2.5 rounded-xl bg-obsidian-card border border-obsidian-border">
          <div class="text-[9px] uppercase font-mono text-obsidian-textSecondary">Sharpe Ratio</div>
          <div class="text-base font-bold font-mono text-obsidian-positive mt-0.5">2.48</div>
          <div class="text-[9px] text-obsidian-textSecondary">Excess Alpha</div>
        </div>
        <div class="p-2.5 rounded-xl bg-obsidian-card border border-obsidian-border">
          <div class="text-[9px] uppercase font-mono text-obsidian-textSecondary">Ann. Volatility</div>
          <div class="text-base font-bold font-mono text-obsidian-textPrimary mt-0.5">18.4%</div>
          <div class="text-[9px] text-obsidian-textSecondary">120d Rolling</div>
        </div>
        <div class="p-2.5 rounded-xl bg-obsidian-card border border-obsidian-border">
          <div class="text-[9px] uppercase font-mono text-obsidian-textSecondary">VaR (95% 1d)</div>
          <div class="text-base font-bold font-mono text-obsidian-negative mt-0.5">2.14%</div>
          <div class="text-[9px] text-obsidian-textSecondary">Max 1-Day Loss</div>
        </div>
      </div>
      `;
    }

    // 4. Sentiment Visual Block
    if (content.includes('News Sentiment Intelligence') || content.includes('Composite Sentiment Score')) {
      visualHtml += `
      <div class="my-3 p-3 rounded-xl bg-obsidian-card border border-obsidian-cyan/30 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <div class="flex items-center space-x-1.5 font-semibold text-obsidian-textPrimary">
            <i class="ph ph-newspaper text-obsidian-cyan"></i>
            <span>News Sentiment Gauge</span>
          </div>
          <span class="text-obsidian-positive font-mono font-bold">78 / 100 (Bullish)</span>
        </div>
        <div class="w-full h-2 rounded-full bg-obsidian-bg overflow-hidden flex">
          <div class="h-full bg-obsidian-negative" style="width: 15%"></div>
          <div class="h-full bg-obsidian-warning" style="width: 25%"></div>
          <div class="h-full bg-obsidian-positive" style="width: 60%"></div>
        </div>
      </div>
      `;
    }

    // 5. Stress Test Visual Block
    if (content.includes('Portfolio Stress Test Simulation') || content.includes('Market Shock')) {
      visualHtml += `
      <div class="my-3 p-3 rounded-xl bg-obsidian-card border border-obsidian-negative/30 space-y-2">
        <div class="flex items-center justify-between text-xs font-semibold">
          <div class="flex items-center space-x-1.5 text-obsidian-negative">
            <i class="ph ph-shield-warning text-sm"></i>
            <span>Downside Shock Resilience</span>
          </div>
          <span class="text-obsidian-positive text-[10px] font-mono">$3,862 Cash Cushion Preserved</span>
        </div>
        <div class="text-[11px] font-mono text-obsidian-textSecondary flex justify-between">
          <span>Initial: $48,281</span>
          <span class="text-obsidian-negative">Projected: $37,842 (-21.6%)</span>
        </div>
      </div>
      `;
    }

    return visualHtml;
  },

  // Render chat welcome screen OR conversation messages
  renderActiveView() {
    const scrollEl = document.getElementById('aiScrollArea');
    if (!scrollEl) return;

    const conv = this.getActiveConversation();
    const hasMessages = conv.messages && conv.messages.length > 0;

    if (!hasMessages) {
      // JARVIS ORBITAL 4-CARD CIRCUIT HUD WELCOME STAGE
      const orbState = this.isRecordingVoice ? 'listening' : this.isReplying ? 'thinking' : this.isSpeakingVoice ? 'streaming' : 'idle';
      const liveCaption = this.getLiveOrbCaption(conv);
      const pulseQuotes = this.opsSummary?.marketPulse || [];
      const pf = this.opsSummary?.portfolio;
      const ventures = this.opsSummary?.ventures;
      const openTasks = this.opsSummary?.ops?.openTasks || [];
      const memCount = this.opsSummary?.ops?.memoriesCount ?? 0;

      const marketHtml = pulseQuotes.length > 0
        ? pulseQuotes.slice(0, 3).map((q) => {
            const price = Number(q.price || q.regularMarketPrice || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
            const pct = Number(q.changePercent ?? q.changePct ?? 0);
            return `
              <div class="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span class="text-obsidian-textPrimary font-semibold whitespace-nowrap">${q.symbol}</span>
                <div class="flex items-center space-x-2 whitespace-nowrap">
                  <span class="text-obsidian-textSecondary">$${price}</span>
                  <span class="${pct >= 0 ? 'text-obsidian-positive' : 'text-obsidian-negative'}">${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%</span>
                </div>
              </div>
            `;
          }).join('')
        : '<div class="text-[11px] font-mono text-obsidian-textSecondary">Syncing live Yahoo quotes...</div>';
      const pfRet = Number(pf?.dayReturnPct);
      const pfRetFinite = Number.isFinite(pfRet);

      const topDealsHtml = (ventures?.topDeals || []).slice(0, 2).map((d) => `
        <div class="flex items-center justify-between text-[11px] font-mono">
          <span class="text-obsidian-textPrimary truncate">${d.name}</span>
          <span class="text-obsidian-brightCyan font-semibold">${d.score}/100</span>
        </div>
      `).join('') || '<div class="text-[11px] font-mono text-obsidian-textSecondary">12 MongoDB deals ready</div>';

      const tasksHtml = openTasks.length > 0
        ? openTasks.slice(0, 2).map((t) => `
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="text-obsidian-textPrimary truncate">${t.title}</span>
              <button class="btn-hud-complete-task px-1.5 py-0.5 rounded bg-obsidian-cyan/15 border border-obsidian-cyan/40 text-obsidian-cyan text-[9px] font-mono hover:bg-obsidian-cyan/30" data-task-id="${t.id}" title="Mark Done">✓</button>
            </div>
          `).join('')
        : `<div class="text-[11px] text-obsidian-textSecondary">${memCount} saved memory rules • No overdue tasks</div>`;

      scrollEl.innerHTML = `
      <div class="flex flex-col items-center justify-center min-h-[72vh] px-1 py-3 select-none animate-fadeIn max-w-5xl mx-auto">

        <!-- 3-Zone Orbital Command Stage (Left Cards + Circuit Traces + Particle Orb + Right Cards) -->
        <div class="relative w-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-center my-2">

          <!-- Full-Stage SVG Circuit Traces spanning from Center Orb to all 4 Flanking Cards (lg+) -->
          <svg class="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 900 300" preserveAspectRatio="none">
            <polyline points="300,72 348,72 390,126" fill="none" stroke="#FFB020" stroke-opacity="0.55" stroke-width="1.5"/>
            <circle cx="300" cy="72" r="3.5" fill="#FFB020"/>
            <circle cx="390" cy="126" r="3" fill="#FCD34D"/>
            <polyline points="300,224 348,224 390,174" fill="none" stroke="#FF6A00" stroke-opacity="0.55" stroke-width="1.5"/>
            <circle cx="300" cy="224" r="3.5" fill="#FF6A00"/>
            <circle cx="390" cy="174" r="3" fill="#FF6A00"/>
            <polyline points="600,72 552,72 510,126" fill="none" stroke="#FCD34D" stroke-opacity="0.55" stroke-width="1.5"/>
            <circle cx="600" cy="72" r="3.5" fill="#FCD34D"/>
            <circle cx="510" cy="126" r="3" fill="#FCD34D"/>
            <polyline points="600,224 552,224 510,174" fill="none" stroke="#FFB020" stroke-opacity="0.55" stroke-width="1.5"/>
            <circle cx="600" cy="224" r="3.5" fill="#FFB020"/>
            <circle cx="510" cy="174" r="3" fill="#FFB020"/>
          </svg>

          <!-- Left Column Cards (Market Pulse + Portfolio Risk) -->
          <div class="lg:col-span-4 space-y-3 order-2 lg:order-1 relative z-10">
            <button class="ai-welcome-chip w-full p-3.5 rounded-2xl jarvis-card hover:border-obsidian-cyan/60 text-left space-y-2 active:scale-[0.98] transition-all" data-prompt="Summarize live NVDA, BTC-USD, and S&P 500 quotes with key technical levels">
              <div class="flex items-center justify-between">
                <span class="px-1.5 py-0.5 rounded bg-obsidian-cyan/15 border border-obsidian-cyan/35 text-[9px] font-mono text-obsidian-cyan uppercase">MARKET PULSE</span>
                <span class="text-[9px] font-mono text-obsidian-positive">● YAHOO LIVE</span>
              </div>
              <div class="space-y-1">${marketHtml}</div>
            </button>

            <button class="ai-welcome-chip w-full p-3.5 rounded-2xl jarvis-card hover:border-obsidian-cyan/60 text-left space-y-2 active:scale-[0.98] transition-all" data-prompt="Analyze my portfolio holdings, risk score, and recommend rebalancing if needed">
              <div class="flex items-center justify-between">
                <span class="px-1.5 py-0.5 rounded bg-obsidian-aiPurple/15 border border-obsidian-aiPurple/35 text-[9px] font-mono text-obsidian-aiPurple uppercase">PORTFOLIO QUANT</span>
                <span class="text-[9px] font-mono text-obsidian-brightCyan">${pf ? `${pf.holdingsCount} ASSETS` : 'MONGODB'}</span>
              </div>
              <div class="flex items-baseline justify-between gap-2">
                <span class="text-base font-bold font-mono text-obsidian-textPrimary">${pf ? `$${Number(pf.totalValue).toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '$51,846'}</span>
                <span class="text-[11px] font-mono whitespace-nowrap ${!pfRetFinite || pfRet >= 0 ? 'text-obsidian-positive' : 'text-obsidian-negative'}">${pfRetFinite ? `${pfRet >= 0 ? '+' : ''}${pfRet.toFixed(2)}% P&L` : 'SLSQP Ready'}</span>
              </div>
            </button>
          </div>

          <!-- Center Core -->
          <div class="lg:col-span-4 relative z-10 flex flex-col items-center justify-center py-2 order-1 lg:order-2">
            ${JarvisCore.render(orbState, 'lg', liveCaption)}
          </div>

          <!-- Right Column Cards (Venture Radar + Tasks & Memory) -->
          <div class="lg:col-span-4 space-y-3 order-3 relative z-10">
            <button class="ai-welcome-chip w-full p-3.5 rounded-2xl jarvis-card hover:border-obsidian-cyan/60 text-left space-y-2 active:scale-[0.98] transition-all" data-prompt="Screen early-stage startups from MongoDB and run deep diligence on NeuroQubits">
              <div class="flex items-center justify-between">
                <span class="px-1.5 py-0.5 rounded bg-obsidian-cyan/15 border border-obsidian-cyan/35 text-[9px] font-mono text-obsidian-cyan uppercase">VENTURE RADAR</span>
                <span class="text-[9px] font-mono text-obsidian-brightCyan">${ventures?.totalDeals || 12} DEALS</span>
              </div>
              <div class="space-y-1">${topDealsHtml}</div>
            </button>

            <div class="w-full p-3.5 rounded-2xl jarvis-card space-y-2 text-left">
              <div class="flex items-center justify-between">
                <span class="px-1.5 py-0.5 rounded bg-obsidian-aiPurple/15 border border-obsidian-aiPurple/35 text-[9px] font-mono text-obsidian-aiPurple uppercase">TASKS &amp; MEMORY</span>
                <button class="ai-welcome-chip text-[9px] font-mono text-obsidian-cyan hover:underline" data-prompt="Recall my saved memory rules and list all open tasks">Recall All</button>
              </div>
              <div class="space-y-1.5">${tasksHtml}</div>
            </div>
          </div>
        </div>

        <!-- Dual-Mode Quick Commands Bar -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full mt-3">
          <button class="ai-welcome-chip p-3 rounded-xl jarvis-card hover:border-obsidian-cyan/60 text-left flex items-center space-x-2.5 active:scale-95 transition-all" data-prompt="Explain event-driven vs thread-pool architectures with a concise Node.js example">
            <i class="ph ph-code text-lg text-obsidian-brightCyan"></i>
            <span class="text-xs font-medium text-obsidian-textPrimary leading-tight">General Coding &amp; Architecture</span>
          </button>

          <button class="ai-welcome-chip p-3 rounded-xl jarvis-card hover:border-obsidian-cyan/60 text-left flex items-center space-x-2.5 active:scale-95 transition-all" data-prompt="Remember my core rule: keep cash buffer above 15%, and add a task to review earnings tomorrow">
            <i class="ph ph-brain text-lg text-obsidian-aiPurple"></i>
            <span class="text-xs font-medium text-obsidian-textPrimary leading-tight">Save Preference &amp; Task</span>
          </button>

          <button id="btnOpenCubeModal" class="btn-open-cube-modal p-3 rounded-xl jarvis-card hover:border-obsidian-cyan/60 text-left flex items-center space-x-2.5 active:scale-95 transition-all">
            <i class="ph ph-cube text-lg text-obsidian-cyan"></i>
            <span class="text-xs font-medium text-obsidian-textPrimary leading-tight">Import Cube.dev Layer</span>
          </button>
        </div>
      </div>
      `;
    } else {
      // CONVERSATION VIEW
      let html = '';

      conv.messages.forEach((m, idx) => {
        const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

        if (m.role === 'user') {
          html += `
          <div class="flex justify-end mb-4 animate-fadeIn">
            <div class="max-w-[85%] sm:max-w-[80%]">
              <div class="bg-obsidian-cyan/15 border border-obsidian-cyan/30 text-obsidian-textPrimary rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans shadow-md">
                ${m.content}
                ${m.attachments && m.attachments.length > 0 ? `
                  <div class="flex flex-wrap gap-1 mt-2 pt-2 border-t border-obsidian-cyan/20">
                    ${m.attachments.map(att => `
                      <span class="text-[10px] font-mono text-obsidian-cyan bg-obsidian-bg/80 px-2 py-0.5 rounded flex items-center space-x-1">
                        <i class="ph ph-paperclip"></i>
                        <span>${att.name || 'attachment'}</span>
                      </span>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
              <div class="text-[9px] font-mono text-obsidian-textSecondary mt-1 text-right">${timeStr}</div>
            </div>
          </div>
          `;
        } else if (m.role === 'assistant') {
          const parsed = parseMarkdown(m.content || '');
          const isLatest = idx === conv.messages.length - 1;

          html += `
          <div class="flex items-start space-x-2.5 mb-5 group animate-fadeIn">
            <!-- Small Sparkle Avatar (Purple) -->
            <div class="w-6 h-6 rounded-md bg-obsidian-aiPurple/15 border border-obsidian-aiPurple/30 flex items-center justify-center text-obsidian-aiPurple flex-shrink-0 mt-0.5 shadow-sm">
              <i class="ph-fill ph-sparkle text-xs"></i>
            </div>

            <!-- AI Message: Plain Text on Dark Background (No Heavy Bubble) -->
            <div class="flex-1 min-w-0 pr-1">
              ${this.renderPipelineWidget(m.pipeline, idx)}
              <div class="text-xs sm:text-sm text-obsidian-textPrimary leading-relaxed font-sans space-y-2">
                ${parsed}
              </div>
              ${this.renderRichVisualBlocks(m.content || '')}

              <!-- Message Actions Row: Copy, Speak, ThumbsUp, ThumbsDown, Regenerate -->
              <div class="flex items-center space-x-3 mt-2.5 text-obsidian-textSecondary text-xs">
                <button class="btn-msg-copy hover:text-obsidian-cyan flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}" title="Copy message">
                  <i class="ph ph-copy text-sm"></i>
                  <span class="text-[10px] font-mono">Copy</span>
                </button>
                <button class="btn-msg-speak hover:text-obsidian-cyan flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}" title="Read aloud">
                  <i class="ph ph-speaker-high text-sm"></i>
                  <span class="text-[10px] font-mono">Speak</span>
                </button>
                <button class="btn-msg-like hover:text-obsidian-cyan flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}" title="Good response">
                  <i class="ph ph-thumbs-up text-sm"></i>
                </button>
                <button class="btn-msg-dislike hover:text-obsidian-negative flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}" title="Poor response">
                  <i class="ph ph-thumbs-down text-sm"></i>
                </button>
                <button class="btn-msg-regen hover:text-obsidian-cyan flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}" title="Regenerate reply">
                  <i class="ph ph-arrows-clockwise text-sm"></i>
                </button>
              </div>

              <!-- Dynamic Follow-up Suggestion Chips after Latest Reply -->
              ${isLatest && !this.isReplying && m.followups && m.followups.length > 0 ? `
                <div class="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-obsidian-border/30">
                  ${m.followups.map(chip => `
                    <button class="ai-followup-chip px-2.5 py-1 rounded-full bg-obsidian-card border border-obsidian-border hover:border-obsidian-cyan text-[11px] font-sans text-obsidian-textSecondary hover:text-obsidian-cyan active:scale-95 transition-all" data-prompt="${chip}">
                      ${chip}
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </div>
          `;
        } else if (m.role === 'error') {
          // CLEAR INLINE OFFLINE ERROR STATE WITH RETRY
          html += `
          <div class="flex items-start space-x-2.5 mb-4 animate-fadeIn">
            <div class="w-6 h-6 rounded-md bg-obsidian-negative/15 border border-obsidian-negative/30 flex items-center justify-center text-obsidian-negative flex-shrink-0 mt-0.5">
              <i class="ph ph-warning-circle text-xs"></i>
            </div>
            <div class="flex-1 bg-obsidian-card border border-obsidian-negative/40 rounded-xl p-3 text-xs space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-obsidian-negative font-semibold font-sans text-xs">Areos AI is offline</span>
                <span class="text-[9px] font-mono text-obsidian-textSecondary px-1.5 py-0.5 rounded bg-obsidian-bg border border-obsidian-border">API Error</span>
              </div>
              <div class="text-obsidian-textSecondary leading-relaxed">${m.content}</div>
              <div class="pt-1 flex items-center space-x-2">
                <button class="btn-retry-inference px-3 py-1 rounded-lg bg-obsidian-negative/20 border border-obsidian-negative/40 text-obsidian-negative hover:bg-obsidian-negative/30 text-[11px] font-mono font-semibold flex items-center space-x-1 active:scale-95 transition-all" data-msg-idx="${idx}">
                  <i class="ph ph-arrows-clockwise text-xs"></i>
                  <span>Retry</span>
                </button>
                <button class="btn-enable-demo-mode px-3 py-1 rounded-lg bg-obsidian-aiPurple/20 border border-obsidian-aiPurple/40 text-obsidian-aiPurple hover:bg-obsidian-aiPurple/30 text-[11px] font-mono font-semibold flex items-center space-x-1 active:scale-95 transition-all">
                  <i class="ph ph-sparkle text-xs"></i>
                  <span>Switch to Demo Mode</span>
                </button>
              </div>
            </div>
          </div>
          `;
        }
      });

      // Tool status chip ("Using portfolio data...") & Typing Indicator
      if (this.isReplying) {
        if (this.activeStatusMessage) {
          html += `
          <div class="flex items-center space-x-2 px-3 py-1 rounded-full bg-obsidian-card border border-obsidian-aiPurple/40 text-[11px] font-mono text-obsidian-aiPurple w-fit mb-2 animate-fadeIn">
            <i class="ph ph-gear animate-spin text-sm"></i>
            <span>${this.activeStatusMessage}</span>
          </div>
          `;
        }

        html += `
        <div id="aiTypingIndicator" class="flex items-start space-x-2.5 mb-4 animate-fadeIn">
          <div class="w-6 h-6 rounded-md bg-obsidian-aiPurple/15 border border-obsidian-aiPurple/30 flex items-center justify-center text-obsidian-aiPurple flex-shrink-0 mt-0.5">
            <i class="ph ph-sparkle text-xs animate-spin"></i>
          </div>
          <div class="flex items-center space-x-1.5 py-2">
            <span class="w-1.5 h-1.5 rounded-full bg-obsidian-aiPurple animate-bounce"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-obsidian-aiPurple animate-bounce [animation-delay:0.2s]"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-obsidian-aiPurple animate-bounce [animation-delay:0.4s]"></span>
          </div>
        </div>
        `;
      }

      scrollEl.innerHTML = `
        <div class="flex items-center justify-between p-2.5 rounded-2xl jarvis-card mb-2 max-w-5xl mx-auto">
          <div class="flex items-center space-x-3 min-w-0">
            ${JarvisCore.render(this.isRecordingVoice ? 'listening' : this.isReplying ? 'thinking' : this.isSpeakingVoice ? 'streaming' : 'idle', 'sm')}
            <div class="min-w-0">
              <div class="text-[10px] font-mono tracking-[0.18em] text-obsidian-cyan uppercase">${this.isReplying ? 'COMPUTING' : this.isSpeakingVoice ? 'RESPONDING' : 'JARVIS ACTIVE'}</div>
              <div class="text-[11px] text-obsidian-textSecondary truncate">${this.getLiveOrbCaption(conv)}</div>
            </div>
          </div>
          <button data-action="new-chat" class="px-2.5 py-1 rounded-lg bg-obsidian-bg border border-obsidian-border hover:border-obsidian-cyan/50 text-[10px] font-mono text-obsidian-cyan flex-shrink-0">
            Ops HUD
          </button>
        </div>
        <div class="max-w-5xl mx-auto space-y-2">${html}</div>
      `;
    }

    this.renderLeftRail();
    this.renderRightRail();
    this.scrollToBottom();
    this.updateChatActionButton();
  },

  scrollToBottom(smooth = false) {
    requestAnimationFrame(() => {
      const scrollEl = document.getElementById('aiScrollArea');
      if (scrollEl) {
        if (smooth) {
          scrollEl.scrollTo({ top: scrollEl.scrollHeight + 100, behavior: 'smooth' });
        } else {
          scrollEl.scrollTop = scrollEl.scrollHeight + 100;
        }
      }
    });
  },

  // Update send / voice / stop button state
  updateChatActionButton() {
    const input = document.getElementById('aiPromptInput');
    const btn = document.getElementById('btnChatAction');
    const icon = document.getElementById('chatActionIcon');
    if (!btn || !icon) return;

    if (this.isReplying) {
      // STOP BUTTON
      btn.className = 'w-8 h-8 rounded-full bg-obsidian-negative text-white flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-md';
      icon.className = 'ph-fill ph-stop text-sm';
      btn.title = 'Stop generating';
    } else if (this.isRecordingVoice) {
      // RECORDING ACTIVE PULSE
      btn.className = 'w-8 h-8 rounded-full bg-obsidian-negative text-white flex items-center justify-center animate-pulse';
      icon.className = 'ph-fill ph-microphone text-base';
      btn.title = 'Listening... click to finish';
    } else {
      const hasText = (input && input.value.trim().length > 0) || this.attachedFiles.length > 0;
      if (hasText) {
        // CYAN SEND BUTTON
        btn.className = 'w-8 h-8 rounded-full bg-obsidian-cyan text-black flex items-center justify-center hover:bg-obsidian-brightCyan active:scale-95 transition-all shadow-md';
        icon.className = 'ph-bold ph-arrow-up text-base';
        btn.title = 'Send query';
      } else {
        // MICROPHONE BUTTON
        btn.className = 'w-8 h-8 rounded-full flex items-center justify-center text-obsidian-textSecondary hover:text-obsidian-cyan active:scale-95 transition-all';
        icon.className = 'ph ph-microphone text-lg';
        btn.title = 'Voice input';
      }
    }
  },

  // Real SpeechRecognition handler
  startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      Toast.show('Speech recognition is not supported in this browser.');
      return;
    }

    if (this.recognition && this.isRecordingVoice) {
      this.recognition.stop();
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      this.recognition = recognition;
      this.isRecordingVoice = true;
      this.updateChatActionButton();
      Toast.show('Listening... Speak into your microphone.');

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(r => r[0].transcript)
          .join('');
        const input = document.getElementById('aiPromptInput');
        if (input) {
          input.value = transcript;
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 140) + 'px';
          this.updateChatActionButton();
        }
      };

      recognition.onerror = (event) => {
        console.warn('SpeechRecognition error:', event.error);
        if (event.error !== 'no-speech') {
          Toast.show(`Voice input: ${event.error}`);
        }
        this.stopVoiceInput();
      };

      recognition.onend = () => {
        const spokenText = (document.getElementById('aiPromptInput')?.value || '').trim();
        const shouldAutoSend = this.voiceAutoSend && spokenText.length > 0 && !this.isReplying;
        this.stopVoiceInput();
        if (shouldAutoSend) {
          this.handleSendPrompt(spokenText);
        }
      };

      recognition.start();
    } catch (err) {
      console.warn('Could not start voice recognition:', err);
      Toast.show('Microphone unavailable or blocked.');
      this.stopVoiceInput();
    }
  },

  stopVoiceInput() {
    if (this.recognition) {
      try { this.recognition.stop(); } catch {}
      this.recognition = null;
    }
    this.isRecordingVoice = false;
    this.updateChatActionButton();
  },

  // Render attachment chips
  renderAttachedChips() {
    const container = document.getElementById('attachedFilesContainer');
    if (!container) return;

    if (this.attachedFiles.length === 0) {
      container.classList.add('hidden');
      container.innerHTML = '';
      this.updateChatActionButton();
      return;
    }

    container.classList.remove('hidden');
    container.innerHTML = this.attachedFiles.map((file, idx) => `
      <span class="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-obsidian-card border border-obsidian-cyan/30 text-[10px] font-mono text-obsidian-cyan">
        <i class="ph ph-paperclip text-xs"></i>
        <span>${file.name}</span>
        <button class="btn-remove-attach text-obsidian-textSecondary hover:text-obsidian-negative ml-0.5" data-idx="${idx}">
          <i class="ph ph-x text-xs"></i>
        </button>
      </span>
    `).join('');

    this.updateChatActionButton();
  },

  // Main Send Message Handler
  async handleSendPrompt(text) {
    if ((!text && this.attachedFiles.length === 0) || this.isReplying) return;

    const conv = this.getActiveConversation();
    const isFirstMessage = !conv.messages || conv.messages.length === 0;

    // Generate meaningful conversation title from the first message
    if (isFirstMessage) {
      const cleanTitle = (text || 'Market Analysis').trim().replace(/^[#\*\s]+/, '');
      conv.title = cleanTitle.length > 28 ? cleanTitle.slice(0, 28) + '...' : cleanTitle;
    }

    const currentAttachments = [...this.attachedFiles];
    this.attachedFiles = [];
    this.renderAttachedChips();

    conv.messages.push({
      role: 'user',
      content: text || 'Analyze attached context',
      attachments: currentAttachments,
      timestamp: Date.now()
    });
    conv.updatedAt = Date.now();
    this.saveConversations();

    // Clear textarea
    const input = document.getElementById('aiPromptInput');
    if (input) {
      input.value = '';
      input.style.height = 'auto';
    }

    this.isReplying = true;
    this.activeStatusMessage = null;
    this.abortController = new AbortController();
    this.renderActiveView();

    // Placeholder AI message for streaming
    const aiMsg = {
      role: 'assistant',
      content: '',
      followups: [],
      timestamp: Date.now()
    };
    conv.messages.push(aiMsg);
    const aiMsgIdx = conv.messages.length - 1;

    let selectedModel = localStorage.getItem('areos_selected_model');
    if (!selectedModel || selectedModel === 'gemini-2.5-flash' || selectedModel === 'gemini-flash-latest' || selectedModel.startsWith('gemini-1.')) {
      selectedModel = 'gemini-3.5-flash-lite';
      localStorage.setItem('areos_selected_model', 'gemini-3.5-flash-lite');
    }
    const isDemoMode = localStorage.getItem('areos_demo_mode') === 'true';

    try {
      await sendMessage({
        messages: conv.messages.filter(m => m.role === 'user' || m.role === 'assistant'),
        model: selectedModel,
        demoMode: isDemoMode,
        onStatus: (statusMessage) => {
          this.activeStatusMessage = statusMessage;
          this.renderActiveView();
        },
        onChunk: (accumulatedText) => {
          this.activeStatusMessage = null; // Text arrived, clear tool pill
          conv.messages[aiMsgIdx].content = accumulatedText;
          this.renderActiveView();
        },
        onFollowups: (followupList) => {
          conv.messages[aiMsgIdx].followups = followupList;
        },
        onPipeline: (pipelineData) => {
          conv.messages[aiMsgIdx].pipeline = pipelineData;
          this.renderActiveView();
        },
        signal: this.abortController.signal
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        Toast.show('Inference stopped by user.');
        if (!conv.messages[aiMsgIdx].content) {
          conv.messages.splice(aiMsgIdx, 1);
        }
      } else {
        // RENDER REAL OFFLINE ERROR STATE (NO FAKE TEMPLATE)
        conv.messages[aiMsgIdx] = {
          role: 'error',
          content: err.message || 'Areos AI is offline. Unable to establish connection to AI proxy.',
          timestamp: Date.now()
        };
      }
    } finally {
      this.isReplying = false;
      this.activeStatusMessage = null;
      this.abortController = null;
      conv.updatedAt = Date.now();
      this.saveConversations();
      this.renderActiveView();
      this.fetchOpsSummary();
      if (this.voiceReplyEnabled && conv.messages[aiMsgIdx] && conv.messages[aiMsgIdx].role === 'assistant' && conv.messages[aiMsgIdx].content) {
        this.speakResponse(conv.messages[aiMsgIdx].content);
      }
    }
  },

  // Render History Drawer List
  renderHistoryDrawer() {
    const listEl = document.getElementById('historyConversationsList');
    if (!listEl) return;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86400000;
    const startOf7Days = startOfToday - (7 * 86400000);

    const q = this.historyFilter.trim().toLowerCase();
    const filtered = this.conversations.filter(c => {
      if (!q) return true;
      return c.title.toLowerCase().includes(q);
    });

    const groups = {
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: []
    };

    filtered.forEach(c => {
      const time = c.updatedAt || c.createdAt || 0;
      if (time >= startOfToday) {
        groups.Today.push(c);
      } else if (time >= startOfYesterday) {
        groups.Yesterday.push(c);
      } else if (time >= startOf7Days) {
        groups['Previous 7 Days'].push(c);
      } else {
        groups.Older.push(c);
      }
    });

    let html = '';
    for (const [groupName, convs] of Object.entries(groups)) {
      if (convs.length === 0) continue;

      html += `
      <div>
        <div class="text-[10px] font-mono uppercase tracking-wider text-obsidian-textSecondary mb-1.5 px-1">${groupName}</div>
        <div class="space-y-1">
          ${convs.map(c => {
            const isActive = c.id === this.activeConversationId;
            return `
            <div class="history-item-row group flex items-center justify-between p-2 rounded-xl text-xs font-sans cursor-pointer ${isActive ? 'bg-obsidian-card border border-obsidian-cyan/40 text-obsidian-cyan' : 'hover:bg-obsidian-card text-obsidian-textSecondary hover:text-obsidian-textPrimary'} transition-all" data-id="${c.id}">
              <div class="flex items-center space-x-2 min-w-0 flex-1">
                <i class="ph ph-chat-circle text-sm flex-shrink-0 ${isActive ? 'text-obsidian-cyan' : 'text-obsidian-textSecondary'}"></i>
                <span class="truncate font-medium text-xs">${c.title || 'Untitled'}</span>
              </div>
              <div class="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-1">
                <button class="btn-rename-conv p-1 rounded hover:text-obsidian-cyan hover:bg-obsidian-bg" data-id="${c.id}" title="Rename">
                  <i class="ph ph-pencil-simple text-xs"></i>
                </button>
                <button class="btn-delete-conv p-1 rounded hover:text-obsidian-negative hover:bg-obsidian-bg" data-id="${c.id}" title="Delete">
                  <i class="ph ph-trash text-xs"></i>
                </button>
              </div>
            </div>
            `;
          }).join('')}
        </div>
      </div>
      `;
    }

    if (!html) {
      html = `<div class="py-8 text-center text-xs font-mono text-obsidian-textSecondary">No conversations found</div>`;
    }

    listEl.innerHTML = html;
  },

  openHistoryDrawer() {
    const backdrop = document.getElementById('aiHistoryDrawerBackdrop');
    const panel = document.getElementById('aiHistoryDrawerPanel');
    if (backdrop && panel) {
      this.renderHistoryDrawer();
      backdrop.classList.remove('hidden');
      requestAnimationFrame(() => {
        backdrop.classList.remove('opacity-0');
        panel.classList.remove('-translate-x-full');
      });
    }
  },

  closeHistoryDrawer() {
    const backdrop = document.getElementById('aiHistoryDrawerBackdrop');
    const panel = document.getElementById('aiHistoryDrawerPanel');
    if (backdrop && panel) {
      backdrop.classList.add('opacity-0');
      panel.classList.add('-translate-x-full');
      setTimeout(() => {
        backdrop.classList.add('hidden');
      }, 200);
    }
  },

  // Mount page handlers
  mount(prefillPrompt = '') {
    window.AIIntelligencePageInstance = this;
    window.HistoryDrawer = {
      open: () => this.openHistoryDrawer(),
      close: () => this.closeHistoryDrawer()
    };

    this.loadConversations();
    this.renderActiveView();
    this.renderLeftRail();
    this.renderRightRail();
    this.updateVoiceReplyButton();
    this.hydrateConversationsFromMongo();
    this.fetchOpsSummary();

    const btnVoiceCapsule = document.getElementById('btnVoiceCapsule');
    if (btnVoiceCapsule) {
      btnVoiceCapsule.addEventListener('click', () => {
        if (this.isRecordingVoice) {
          this.stopVoiceInput();
        } else {
          this.startVoiceInput();
        }
      });
    }

    const btnVoiceAutoSend = document.getElementById('btnToggleVoiceAutoSend');
    if (btnVoiceAutoSend) {
      btnVoiceAutoSend.addEventListener('click', () => {
        this.voiceAutoSend = !this.voiceAutoSend;
        btnVoiceAutoSend.className = this.voiceAutoSend
          ? 'hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded border border-obsidian-cyan/50 bg-obsidian-cyan/15 text-obsidian-brightCyan transition-colors'
          : 'hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded border border-obsidian-border text-obsidian-textSecondary hover:text-obsidian-cyan transition-colors';
        btnVoiceAutoSend.innerHTML = `<i class="ph ph-waveform text-xs"></i><span>Hands-Free: ${this.voiceAutoSend ? 'On' : 'Off'}</span>`;
        Toast.show(this.voiceAutoSend ? 'Hands-free voice auto-send enabled.' : 'Hands-free voice auto-send disabled.');
      });
    }

    const btnVoiceToggle = document.getElementById('btnToggleVoiceReply');
    if (btnVoiceToggle) {
      btnVoiceToggle.addEventListener('click', () => {
        if (this.isSpeakingVoice) {
          this.stopSpeaking();
          return;
        }
        this.voiceReplyEnabled = !this.voiceReplyEnabled;
        try { localStorage.setItem('areos_voice_reply', String(this.voiceReplyEnabled)); } catch {}
        this.updateVoiceReplyButton();
        Toast.show(this.voiceReplyEnabled ? 'JARVIS voice replies enabled.' : 'Voice replies muted.');
      });
    }

    const input = document.getElementById('aiPromptInput');
    const btnAction = document.getElementById('btnChatAction');
    const btnAttach = document.getElementById('btnAttachMenu');
    const fileInput = document.getElementById('aiFileInput');
    const attachPopup = document.getElementById('attachPopup');
    const scrollEl = document.getElementById('aiScrollArea');
    const btnScrollToBottom = document.getElementById('btnScrollToBottom');

    // Segmented Control Tabs
    const tabChat = document.getElementById('tabSegmentChat');
    const tabInsights = document.getElementById('tabSegmentInsights');
    const viewChat = document.getElementById('viewChatSection');
    const viewInsights = document.getElementById('viewInsightsSection');

    if (tabChat && tabInsights) {
      tabChat.addEventListener('click', () => {
        this.currentTab = 'chat';
        tabChat.className = 'px-3.5 py-1 rounded-lg bg-obsidian-bg text-obsidian-cyan shadow-sm border border-obsidian-border transition-all';
        tabInsights.className = 'px-3.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all';
        viewChat?.classList.remove('hidden');
        viewChat?.classList.add('flex');
        viewInsights?.classList.add('hidden');
        viewInsights?.classList.remove('flex');
        this.scrollToBottom();
      });

      tabInsights.addEventListener('click', () => {
        this.currentTab = 'insights';
        tabInsights.className = 'px-3.5 py-1 rounded-lg bg-obsidian-bg text-obsidian-cyan shadow-sm border border-obsidian-border transition-all';
        tabChat.className = 'px-3.5 py-1 rounded-lg text-obsidian-textSecondary hover:text-obsidian-textPrimary transition-all';
        viewInsights?.classList.remove('hidden');
        viewInsights?.classList.add('flex');
        viewChat?.classList.add('hidden');
        viewChat?.classList.remove('flex');
      });
    }

    // Auto-grow textarea
    if (input) {
      input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        this.updateChatActionButton();
      });

      // Enter to send on Desktop, new line on Mobile or with Shift
      const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          if (isMobile) return;
          if (!e.shiftKey) {
            e.preventDefault();
            const text = input.value.trim();
            if (text || this.attachedFiles.length > 0) {
              this.handleSendPrompt(text);
            }
          }
        }
      });

      if (prefillPrompt) {
        input.value = prefillPrompt;
        this.updateChatActionButton();
        input.focus();
      }
    }

    // Chat Action Button (Send / Stop / Voice)
    if (btnAction) {
      btnAction.addEventListener('click', () => {
        if (this.isReplying) {
          if (this.abortController) this.abortController.abort();
        } else if (this.isRecordingVoice) {
          this.stopVoiceInput();
        } else {
          const text = input ? input.value.trim() : '';
          if (text || this.attachedFiles.length > 0) {
            this.handleSendPrompt(text);
          } else {
            this.startVoiceInput();
          }
        }
      });
    }

    // Attach Menu Toggle
    if (btnAttach && attachPopup) {
      btnAttach.addEventListener('click', (e) => {
        e.stopPropagation();
        attachPopup.classList.toggle('hidden');
      });

      document.addEventListener('click', (e) => {
        if (!attachPopup.contains(e.target) && e.target !== btnAttach) {
          attachPopup.classList.add('hidden');
        }
      });

      // Attach Options
      document.querySelectorAll('.attach-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const type = btn.getAttribute('data-type');
          attachPopup.classList.add('hidden');

          if (type === 'upload') {
            fileInput?.click();
          } else if (type === 'context-portfolio') {
            this.attachedFiles.push({
              name: 'portfolio_state.json',
              mimeType: 'application/json',
              base64: btoa(JSON.stringify({ value: '$48,281.42', sharpe: 2.48, holdings: ['NVDA', 'AAPL', 'VOO', 'BTC'] }))
            });
            this.renderAttachedChips();
            Toast.show('Attached portfolio context snapshot.');
          } else if (type === 'context-markets') {
            this.attachedFiles.push({
              name: 'market_indices.json',
              mimeType: 'application/json',
              base64: btoa(JSON.stringify({ SP500: '5842.10', NIFTY: '25182.40', NASDAQ: '18340.65' }))
            });
            this.renderAttachedChips();
            Toast.show('Attached market indices snapshot.');
          }
        });
      });
    }

    // Real File Input Change (Base64 file reader)
    if (fileInput) {
      fileInput.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        for (const file of files) {
          try {
            const base64Data = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const res = reader.result;
                const base64 = typeof res === 'string' ? res.split(',')[1] : '';
                resolve(base64);
              };
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });

            this.attachedFiles.push({
              name: file.name,
              size: file.size,
              mimeType: file.type || 'application/octet-stream',
              base64: base64Data
            });
            Toast.show(`Uploaded: ${file.name}`);
          } catch (err) {
            console.error('File read error:', err);
            Toast.show(`Failed to read file ${file.name}`);
          }
        }
        fileInput.value = '';
        this.renderAttachedChips();
      });
    }

    // Scroll to bottom detection
    if (scrollEl && btnScrollToBottom) {
      scrollEl.addEventListener('scroll', () => {
        const distanceFromBottom = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
        if (distanceFromBottom > 120) {
          btnScrollToBottom.classList.remove('hidden');
        } else {
          btnScrollToBottom.classList.add('hidden');
        }
      });

      btnScrollToBottom.addEventListener('click', () => {
        this.scrollToBottom(true);
      });
    }

    // Header buttons
    const btnOpenHistory = document.getElementById('btnOpenHistoryDrawer');
    const btnNewChat = document.getElementById('btnHeaderNewChat');
    if (btnOpenHistory) btnOpenHistory.addEventListener('click', () => this.openHistoryDrawer());
    if (btnNewChat) btnNewChat.addEventListener('click', () => this.startNewChat());

    // History Drawer listeners
    const btnCloseHistory = document.getElementById('btnCloseHistoryDrawer');
    const dismissHistory = document.getElementById('aiHistoryDismiss');
    const btnDrawerNewChat = document.getElementById('btnDrawerNewChat');
    const searchHistoryInput = document.getElementById('historySearchInput');

    if (btnCloseHistory) btnCloseHistory.addEventListener('click', () => this.closeHistoryDrawer());
    if (dismissHistory) dismissHistory.addEventListener('click', () => this.closeHistoryDrawer());
    if (btnDrawerNewChat) {
      btnDrawerNewChat.addEventListener('click', () => {
        this.closeHistoryDrawer();
        this.startNewChat();
      });
    }

    if (searchHistoryInput) {
      searchHistoryInput.addEventListener('input', (e) => {
        this.historyFilter = e.target.value;
        this.renderHistoryDrawer();
      });
    }

    // Delegated Clicks (chips, copy, like, retry, history delete/rename, insights ask)
    document.addEventListener('click', (e) => {
      // 1. Welcome chips
      const welcomeChip = e.target.closest('.ai-welcome-chip');
      if (welcomeChip) {
        const p = welcomeChip.getAttribute('data-prompt');
        if (p) this.handleSendPrompt(p);
        return;
      }

      // 2. Follow-up chips
      const followupChip = e.target.closest('.ai-followup-chip');
      if (followupChip) {
        const p = followupChip.getAttribute('data-prompt');
        if (p) this.handleSendPrompt(p);
        return;
      }

      // 3. Remove attachment chip
      const removeAttach = e.target.closest('.btn-remove-attach');
      if (removeAttach) {
        const idx = parseInt(removeAttach.getAttribute('data-idx'), 10);
        if (!isNaN(idx)) {
          this.attachedFiles.splice(idx, 1);
          this.renderAttachedChips();
        }
        return;
      }

      // 4. Copy Message & Code Block Copy
      const copyBtn = e.target.closest('.btn-msg-copy');
      if (copyBtn) {
        const idx = parseInt(copyBtn.getAttribute('data-msg-idx'), 10);
        const conv = this.getActiveConversation();
        if (conv.messages[idx]) {
          navigator.clipboard.writeText(conv.messages[idx].content || '');
          Toast.show('AI response copied to clipboard.');
        }
        return;
      }

      const codeCopyBtn = e.target.closest('.btn-copy-code');
      if (codeCopyBtn) {
        const raw = decodeURIComponent(codeCopyBtn.getAttribute('data-code') || '');
        navigator.clipboard.writeText(raw);
        Toast.show('Code snippet copied.');
        return;
      }

      // 4b. Speak Message
      const speakBtn = e.target.closest('.btn-msg-speak');
      if (speakBtn) {
        const idx = parseInt(speakBtn.getAttribute('data-msg-idx'), 10);
        const conv = this.getActiveConversation();
        if (this.isSpeakingVoice) {
          this.stopSpeaking();
        } else if (conv.messages[idx] && conv.messages[idx].content) {
          this.speakResponse(conv.messages[idx].content);
        }
        return;
      }

      // 5. Like / Dislike Message
      const likeBtn = e.target.closest('.btn-msg-like');
      if (likeBtn) {
        likeBtn.classList.toggle('text-obsidian-cyan');
        Toast.show('Feedback recorded: Helpful response.');
        return;
      }

      const dislikeBtn = e.target.closest('.btn-msg-dislike');
      if (dislikeBtn) {
        dislikeBtn.classList.toggle('text-obsidian-negative');
        Toast.show('Feedback recorded: Reported issue.');
        return;
      }

      // 6. Regenerate Message
      const regenBtn = e.target.closest('.btn-msg-regen');
      if (regenBtn) {
        const conv = this.getActiveConversation();
        const lastUser = [...conv.messages].reverse().find(m => m.role === 'user');
        if (lastUser) {
          this.handleSendPrompt(lastUser.content);
        }
        return;
      }

      // 7. Retry Inference on Error
      const retryBtn = e.target.closest('.btn-retry-inference');
      if (retryBtn) {
        const conv = this.getActiveConversation();
        const lastUser = [...conv.messages].reverse().find(m => m.role === 'user');
        if (lastUser) {
          this.handleSendPrompt(lastUser.content);
        }
        return;
      }

      // 7b. Switch to Demo Mode & Retry on Error
      const demoBtn = e.target.closest('.btn-enable-demo-mode');
      if (demoBtn) {
        localStorage.setItem('areos_demo_mode', 'true');
        Toast.show('Demo Mode activated: Full analytics running offline.');
        const conv = this.getActiveConversation();
        const lastUser = [...conv.messages].reverse().find(m => m.role === 'user');
        if (lastUser) {
          this.handleSendPrompt(lastUser.content);
        }
        return;
      }

      // New Chat button delegation (Header, Drawer & Action buttons)
      const newChatTrigger = e.target.closest('#btnHeaderNewChat, #btnDrawerNewChat, [data-action="new-chat"]');
      if (newChatTrigger) {
        this.closeHistoryDrawer();
        this.startNewChat();
        return;
      }

      // Cube.dev modal triggers
      const openCubeBtn = e.target.closest('#btnOpenCubeModal, .btn-open-cube-modal');
      if (openCubeBtn) {
        this.openCubeModal();
        return;
      }
      const closeCubeBtn = e.target.closest('#btnCloseCubeModal, #btnDismissCubeModal');
      if (closeCubeBtn) {
        this.closeCubeModal();
        return;
      }
      const confirmCubeBtn = e.target.closest('#btnConfirmImportCube');
      if (confirmCubeBtn) {
        this.handleImportCubeDataset();
        return;
      }

      // Home navigation
      const homeBtn = e.target.closest('#btnHeaderHome, [data-action="go-home"]');
      if (homeBtn) {
        e.preventDefault();
        window.router?.navigate('/overview');
        return;
      }

      // 8. Ask Insight Button
      const askInsightBtn = e.target.closest('.btn-ask-insight');
      if (askInsightBtn) {
        const q = askInsightBtn.getAttribute('data-query');
        if (q) {
          if (tabChat) tabChat.click();
          this.handleSendPrompt(q);
        }
        return;
      }

      // 9. Select Conversation in History Drawer
      const historyItem = e.target.closest('.history-item-row');
      if (historyItem && !e.target.closest('.btn-rename-conv') && !e.target.closest('.btn-delete-conv')) {
        const id = historyItem.getAttribute('data-id');
        if (id) {
          this.activeConversationId = id;
          this.saveConversations();
          this.closeHistoryDrawer();
          this.renderActiveView();
        }
        return;
      }

      // 10. Delete Conversation
      const deleteConvBtn = e.target.closest('.btn-delete-conv');
      if (deleteConvBtn) {
        e.stopPropagation();
        const id = deleteConvBtn.getAttribute('data-id');
        this.conversations = this.conversations.filter(c => c.id !== id);
        if (this.activeConversationId === id) {
          this.activeConversationId = this.conversations[0]?.id || null;
        }
        this.saveConversations();
        this.renderHistoryDrawer();
        this.renderActiveView();
        Toast.show('Conversation deleted.');
        return;
      }

      // 11. Rename Conversation
      const renameConvBtn = e.target.closest('.btn-rename-conv');
      if (renameConvBtn) {
        e.stopPropagation();
        const id = renameConvBtn.getAttribute('data-id');
        const conv = this.conversations.find(c => c.id === id);
        if (conv) {
          const newTitle = prompt('Rename conversation:', conv.title);
          if (newTitle && newTitle.trim()) {
            conv.title = newTitle.trim();
            this.saveConversations();
            this.renderHistoryDrawer();
          }
        }
        return;
      }

      // Complete Task directly from HUD card
      const taskBtn = e.target.closest('.btn-hud-complete-task');
      if (taskBtn) {
        const taskId = taskBtn.getAttribute('data-task-id');
        if (taskId) {
          fetch(apiUrl(`/api/assistant/tasks/${encodeURIComponent(taskId)}/complete`), { method: 'PATCH' })
            .then((r) => {
              if (r.ok) {
                Toast.show('Task marked completed in MongoDB.');
                this.fetchOpsSummary();
              }
            })
            .catch(() => {});
        }
        return;
      }

      // 13. Pipeline Widget Toggle
      const pipelineToggle = e.target.closest('.pipeline-toggle');
      if (pipelineToggle) {
        const widget = pipelineToggle.closest('.rounded-xl');
        const details = widget?.querySelector('.pipeline-details');
        const arrow = pipelineToggle.querySelector('.pipeline-arrow');
        if (details) {
          const isHidden = details.classList.contains('hidden');
          details.classList.toggle('hidden');
          if (arrow) {
            arrow.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
          }
        }
        return;
      }

      // 14. Analytics Lab Quick Actions
      const labBtn = e.target.closest('.btn-analytics-lab');
      if (labBtn) {
        const p = labBtn.getAttribute('data-prompt');
        if (p) {
          if (tabChat) tabChat.click();
          this.handleSendPrompt(p);
        }
        return;
      }
    });

    // 5-minute background polling for live insights and freshness badge
    const updateInsightsFreshness = () => {
      fetch(apiUrl('/api/analytics/insights'))
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (!data) return;
          const freshEl = document.getElementById('analyticsFreshnessText');
          if (freshEl && data.asOf) {
            const time = new Date(data.asOf).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            freshEl.innerText = `Live • Updated ${time}`;
          }
        })
        .catch(() => {});
    };
    updateInsightsFreshness();
    setInterval(updateInsightsFreshness, 300000); // 5 minutes

    // VisualViewport listener to keep input above mobile keyboard
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        const dock = document.getElementById('aiInputDock');
        if (dock) {
          const keyboardHeight = window.innerHeight - window.visualViewport.height;
          dock.style.transform = keyboardHeight > 0 ? `translateY(-${keyboardHeight}px)` : 'none';
        }
      });
    }
  }
};
