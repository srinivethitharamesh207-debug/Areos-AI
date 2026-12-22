/**
 * JarvisCore — Amber-Gold Holographic Neural Orb Component
 * Inspired by JARVIS multi-ring telemetry HUD visual language.
 */
export const JarvisCore = {
  /**
   * Render main neural core SVG.
   * @param {'idle'|'listening'|'thinking'|'streaming'} state
   * @param {'sm'|'md'|'lg'} size
   */
  render(state = 'idle', size = 'md') {
    const dimMap = { sm: 44, md: 96, lg: 136 };
    const px = dimMap[size] || 96;
    const isThinking = state === 'thinking';
    const isStreaming = state === 'streaming';
    const isListening = state === 'listening';

    const outerSpeed = isThinking ? '6s' : isStreaming ? '9s' : isListening ? '7s' : '22s';
    const midSpeed = isThinking ? '4s' : isStreaming ? '6s' : isListening ? '5s' : '16s';
    const innerSpeed = isThinking ? '2.5s' : isStreaming ? '3.5s' : '10s';
    const glowColor = isListening ? '#FF6A00' : isStreaming ? '#FCD34D' : '#FFB020';
    const stateLabel = isThinking
      ? 'COMPUTING'
      : isStreaming
        ? 'TRANSMITTING'
        : isListening
          ? 'VOICE INPUT'
          : 'STANDBY';

    return `
      <div class="relative inline-flex flex-col items-center justify-center select-none" data-jarvis-state="${state}">
        <div class="relative flex items-center justify-center" style="width:${px}px;height:${px}px;">
          <div class="absolute inset-0 rounded-full blur-xl opacity-45 pointer-events-none transition-all duration-500"
               style="background: radial-gradient(circle, ${glowColor}55 0%, rgba(255,106,0,0.18) 45%, transparent 75%);"></div>
          <svg viewBox="0 0 120 120" width="${px}" height="${px}" class="overflow-visible relative z-10">
            <defs>
              <radialGradient id="jarvisCoreGlow-${size}" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#FFF7D6" stop-opacity="1"/>
                <stop offset="35%" stop-color="#FFB020" stop-opacity="0.9"/>
                <stop offset="70%" stop-color="#FF6A00" stop-opacity="0.4"/>
                <stop offset="100%" stop-color="#030304" stop-opacity="0"/>
              </radialGradient>
            </defs>

            <!-- Outer Dashed Telemetry Ring -->
            <g style="transform-origin:60px 60px; animation: jarvisSpin ${outerSpeed} linear infinite;">
              <circle cx="60" cy="60" r="54" fill="none" stroke="#FFB020" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="6 4 2 4"/>
              <path d="M 60 4 A 56 56 0 0 1 112 40" fill="none" stroke="#FCD34D" stroke-opacity="0.7" stroke-width="1.6" stroke-linecap="round"/>
              <path d="M 60 116 A 56 56 0 0 1 8 80" fill="none" stroke="#FF6A00" stroke-opacity="0.65" stroke-width="1.6" stroke-linecap="round"/>
            </g>

            <!-- Counter-Rotating Calibration Ring -->
            <g style="transform-origin:60px 60px; animation: jarvisSpinReverse ${midSpeed} linear infinite;">
              <circle cx="60" cy="60" r="42" fill="none" stroke="#FFB020" stroke-opacity="0.42" stroke-width="1.2" stroke-dasharray="14 6 3 6"/>
              <circle cx="60" cy="18" r="2.2" fill="#FCD34D"/>
              <circle cx="60" cy="102" r="2.2" fill="#FF6A00"/>
              <circle cx="18" cy="60" r="1.8" fill="#FFB020"/>
              <circle cx="102" cy="60" r="1.8" fill="#FFB020"/>
            </g>

            <!-- Inner Energy Arcs -->
            <g style="transform-origin:60px 60px; animation: jarvisSpin ${innerSpeed} linear infinite;">
              <path d="M 32 60 A 28 28 0 0 1 60 32" fill="none" stroke="#FCD34D" stroke-width="2" stroke-linecap="round"/>
              <path d="M 88 60 A 28 28 0 0 1 60 88" fill="none" stroke="#FF6A00" stroke-width="2" stroke-linecap="round"/>
              <circle cx="60" cy="60" r="23" fill="none" stroke="#FFB020" stroke-opacity="0.25" stroke-width="0.9"/>
            </g>

            <!-- Neural Core Sphere -->
            <circle cx="60" cy="60" r="21" fill="url(#jarvisCoreGlow-${size})" class="${isThinking || isStreaming || isListening ? 'animate-pulse' : ''}"/>
            <circle cx="60" cy="60" r="11" fill="#FFF7D6" fill-opacity="${isThinking ? '0.95' : '0.82'}"/>
            <circle cx="60" cy="60" r="6" fill="#FFB020"/>
          </svg>
        </div>
        ${size !== 'sm' ? `
          <div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-obsidian-card/90 border border-obsidian-cyan/30 text-[10px] font-mono tracking-[0.18em] text-obsidian-brightCyan uppercase">
            <span class="w-1.5 h-1.5 rounded-full ${isListening ? 'bg-obsidian-aiPurple animate-ping' : 'bg-obsidian-cyan animate-pulse'}"></span>
            ${stateLabel}
          </div>
        ` : ''}
      </div>
    `;
  },

  /**
   * Compact HUD badge for sidebar / header.
   */
  renderMini() {
    return `
      <div class="relative w-8 h-8 flex items-center justify-center shrink-0">
        <div class="absolute inset-0 rounded-full bg-obsidian-cyan/20 blur-md"></div>
        <svg viewBox="0 0 40 40" width="32" height="32" class="relative z-10">
          <g style="transform-origin:20px 20px; animation: jarvisSpin 14s linear infinite;">
            <circle cx="20" cy="20" r="17" fill="none" stroke="#FFB020" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="6 3"/>
          </g>
          <g style="transform-origin:20px 20px; animation: jarvisSpinReverse 9s linear infinite;">
            <path d="M 20 7 A 13 13 0 0 1 33 20" fill="none" stroke="#FCD34D" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M 20 33 A 13 13 0 0 1 7 20" fill="none" stroke="#FF6A00" stroke-width="1.6" stroke-linecap="round"/>
          </g>
          <circle cx="20" cy="20" r="6" fill="#FFB020" fill-opacity="0.35"/>
          <circle cx="20" cy="20" r="3.2" fill="#FCD34D"/>
        </svg>
      </div>
    `;
  }
};
