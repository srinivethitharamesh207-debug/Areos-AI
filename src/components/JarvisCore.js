/**
 * JarvisCore — Holographic Particle Sphere + Radial Audio Equalizer HUD
 * Combines TechMahawar JARVIS telemetry orb geometry with Areos AI Amber-Gold palette.
 */
export const JarvisCore = {
  /**
   * Render main neural core SVG + optional 3D particle canvas inside.
   * @param {'idle'|'listening'|'thinking'|'streaming'} state
   * @param {'sm'|'md'|'lg'} size
   * @param {string} captionText
   */
  render(state = 'idle', size = 'md', captionText = '') {
    const dimMap = { sm: 44, md: 156, lg: 204 };
    const px = dimMap[size] || 156;
    const isThinking = state === 'thinking';
    const isStreaming = state === 'streaming';
    const isListening = state === 'listening';

    const outerSpeed = isThinking ? '6s' : isStreaming ? '9s' : isListening ? '7s' : '24s';
    const midSpeed = isThinking ? '4s' : isStreaming ? '6s' : isListening ? '5s' : '18s';
    const innerSpeed = isThinking ? '2.5s' : isStreaming ? '3.5s' : '11s';
    const glowColor = isListening ? '#FF6A00' : isStreaming ? '#FCD34D' : '#FFB020';
    const stateLabel = isThinking
      ? 'COMPUTING'
      : isStreaming
        ? 'RESPONDING'
        : isListening
          ? 'LISTENING'
          : 'STANDBY';

    // Build 60 radial equalizer bars around the perimeter
    const barCount = 60;
    let eqBars = '';
    for (let i = 0; i < barCount; i++) {
      const angle = (i * 360) / barCount;
      const baseLen = (i % 5 === 0) ? 10 : (i % 2 === 0 ? 7 : 4);
      const activeBoost = isStreaming || isListening ? ((i * 7) % 6) : (isThinking ? ((i * 3) % 4) : 0);
      const len = baseLen + activeBoost;
      const r1 = 47;
      const r2 = r1 + len;
      const opacity = (i % 5 === 0) ? '0.85' : (isStreaming || isListening ? '0.68' : '0.35');
      const stroke = (i % 6 === 0) ? '#FCD34D' : (isListening ? '#FF6A00' : '#FFB020');
      eqBars += `<line x1="70" y1="${70 - r1}" x2="70" y2="${70 - r2}" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1.35" stroke-linecap="round" transform="rotate(${angle} 70 70)"/>`;
    }

    // Build particle sphere dot lattice inside core
    let particleDots = '';
    const rings = [
      { r: 0, count: 1 },
      { r: 7, count: 8 },
      { r: 14, count: 14 },
      { r: 21, count: 20 }
    ];
    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const theta = (2 * Math.PI * i) / ring.count + rIdx * 0.25;
        const cx = (70 + ring.r * Math.cos(theta)).toFixed(1);
        const cy = (70 + ring.r * Math.sin(theta)).toFixed(1);
        const dotR = rIdx === 0 ? '2.4' : rIdx === 1 ? '1.3' : rIdx === 2 ? '1.05' : '0.85';
        const dotOp = rIdx === 0 ? '1' : rIdx === 1 ? '0.85' : rIdx === 2 ? '0.62' : '0.4';
        particleDots += `<circle cx="${cx}" cy="${cy}" r="${dotR}" fill="#FFF4CC" fill-opacity="${dotOp}"/>`;
      }
    });

    const defaultCaption = isThinking
      ? 'Processing tools and quantitative models, Sir.'
      : isStreaming
        ? 'Transmitting live analysis...'
        : isListening
          ? 'Audio channel active. Speak your command.'
          : 'All systems online, sharp, and standing by.';

    return `
      <div class="relative inline-flex flex-col items-center justify-center select-none" data-jarvis-state="${state}">
        <div class="relative flex items-center justify-center" style="width:${px}px;height:${px}px;">
          <div class="absolute inset-2 rounded-full blur-2xl opacity-50 pointer-events-none transition-all duration-500"
               style="background: radial-gradient(circle, ${glowColor}66 0%, rgba(255,106,0,0.22) 45%, transparent 72%);"></div>
          <svg viewBox="0 0 140 140" width="${px}" height="${px}" class="overflow-visible relative z-10">
            <defs>
              <radialGradient id="jarvisCoreGlow-${size}" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#FFFBEB" stop-opacity="0.98"/>
                <stop offset="32%" stop-color="#FFB020" stop-opacity="0.82"/>
                <stop offset="68%" stop-color="#FF6A00" stop-opacity="0.32"/>
                <stop offset="100%" stop-color="#030304" stop-opacity="0"/>
              </radialGradient>
            </defs>

            <!-- Outer Telemetry Sweep Arc -->
            <g style="transform-origin:70px 70px; animation: jarvisSpin ${outerSpeed} linear infinite;">
              <circle cx="70" cy="70" r="65" fill="none" stroke="#FFB020" stroke-opacity="0.22" stroke-width="0.9" stroke-dasharray="8 6 2 6"/>
              <path d="M 70 5 A 65 65 0 0 1 128 42" fill="none" stroke="#FCD34D" stroke-opacity="0.75" stroke-width="1.5" stroke-linecap="round"/>
              <path d="M 70 135 A 65 65 0 0 1 12 98" fill="none" stroke="#FF6A00" stroke-opacity="0.7" stroke-width="1.5" stroke-linecap="round"/>
            </g>

            <!-- Radial Audio Equalizer Ring -->
            <g class="${isStreaming || isListening ? 'animate-pulse' : ''}" style="transform-origin:70px 70px; animation: jarvisSpinReverse ${midSpeed} linear infinite;">
              ${eqBars}
            </g>

            <!-- Inner Calibration Ring -->
            <g style="transform-origin:70px 70px; animation: jarvisSpin ${innerSpeed} linear infinite;">
              <circle cx="70" cy="70" r="39" fill="none" stroke="#FFB020" stroke-opacity="0.38" stroke-width="1" stroke-dasharray="16 8 4 8"/>
              <path d="M 35 70 A 35 35 0 0 1 70 35" fill="none" stroke="#FCD34D" stroke-width="1.8" stroke-linecap="round"/>
              <path d="M 105 70 A 35 35 0 0 1 70 105" fill="none" stroke="#FF6A00" stroke-width="1.8" stroke-linecap="round"/>
            </g>

            <!-- Core Sphere + Dotted Particle Matrix -->
            <circle cx="70" cy="70" r="28" fill="url(#jarvisCoreGlow-${size})" class="${isThinking || isStreaming || isListening ? 'animate-pulse' : ''}"/>
            <g style="transform-origin:70px 70px; animation: jarvisSpinReverse 28s linear infinite;">
              ${particleDots}
            </g>
          </svg>
        </div>
        ${size !== 'sm' ? `
          <div class="mt-2 flex flex-col items-center text-center space-y-1 max-w-md px-2">
            <div class="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-obsidian-card/90 border border-obsidian-cyan/35 text-[10px] font-mono tracking-[0.28em] text-obsidian-brightCyan uppercase shadow-[0_0_14px_rgba(255,176,32,0.18)]">
              <span class="w-1.5 h-1.5 rounded-full ${isListening ? 'bg-obsidian-aiPurple animate-ping' : 'bg-obsidian-cyan animate-pulse'}"></span>
              <span>${stateLabel}</span>
            </div>
            <p class="text-[11px] text-obsidian-textSecondary font-sans leading-snug line-clamp-2">
              ${captionText || defaultCaption}
            </p>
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
            <circle cx="20" cy="20" r="17" fill="none" stroke="#FFB020" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="4 2"/>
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
