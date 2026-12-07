// Tactile 3D-inspired SVG motifs & icons matching the bright Nexora studio aesthetic

export function nexoraStarSvg(size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`;
}

export function heroSparksSvg() {
  return `<svg width="46" height="42" viewBox="0 0 46 42" fill="none" aria-hidden="true">
    <path d="M14 4L20 18M4 22L18 24M10 37L21 30" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`;
}

// 3 Hero Sculptural Collage Cards (matching lime blocks, cobalt orange knot, peach origami wave)
export function heroCardLeftSvg() {
  return `<svg viewBox="0 0 200 210" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="limeBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e5f0b5"/>
        <stop offset="100%" stop-color="#c9dc7e"/>
      </linearGradient>
      <linearGradient id="orangeArch" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff7a2f"/>
        <stop offset="100%" stop-color="#e04300"/>
      </linearGradient>
      <linearGradient id="indigoArch" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#5863a8"/>
        <stop offset="100%" stop-color="#323b75"/>
      </linearGradient>
    </defs>
    <rect width="200" height="210" fill="url(#limeBg)"/>
    <rect x="28" y="142" width="106" height="48" rx="4" fill="#dfd3bc"/>
    <path d="M46 142 A34 34 0 0 1 114 142 Z" fill="url(#indigoArch)"/>
    <path d="M48 106 A32 32 0 0 1 112 106 Z" fill="url(#orangeArch)" transform="rotate(-10 80 106)"/>
    <circle cx="152" cy="158" r="22" fill="#f7c93b"/>
    <circle cx="145" cy="150" r="6" fill="#fff6c7" opacity="0.55"/>
  </svg>`;
}

export function heroCardCenterSvg() {
  return `<svg viewBox="0 0 250 275" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="cobaltBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#5389ea"/>
        <stop offset="100%" stop-color="#2c5ec4"/>
      </linearGradient>
      <radialGradient id="knotGlow" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ff9340"/>
        <stop offset="55%" stop-color="#ff5a0a"/>
        <stop offset="100%" stop-color="#ba2f00"/>
      </radialGradient>
    </defs>
    <rect width="250" height="275" fill="url(#cobaltBg)"/>
    <polygon points="10,275 180,210 250,235 250,275" fill="#e6ddd2"/>
    <polygon points="10,275 180,210 180,275" fill="#cbbcae"/>
    <ellipse cx="132" cy="222" rx="60" ry="12" fill="rgba(21,21,21,0.18)"/>
    <path d="M72 135 C52 75, 130 22, 178 65 C220 105, 195 190, 128 205 C78 215, 48 170, 88 122 C122 82, 176 92, 165 140 C156 178, 108 182, 92 146"
          fill="none" stroke="url(#knotGlow)" stroke-width="40" stroke-linecap="round"/>
    <path d="M84 115 C106 72, 158 72, 170 112"
          fill="none" stroke="#ffab66" stroke-width="10" stroke-linecap="round" opacity="0.45"/>
  </svg>`;
}

export function heroCardRightSvg() {
  return `<svg viewBox="0 0 210 220" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="peachBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f7b7aa"/>
        <stop offset="100%" stop-color="#ed9383"/>
      </linearGradient>
    </defs>
    <rect width="210" height="220" fill="url(#peachBg)"/>
    <polygon points="22,190 66,68 106,185" fill="#f7f1e7"/>
    <polygon points="66,68 106,185 138,84" fill="#d9ccbc"/>
    <polygon points="106,185 138,84 176,172" fill="#fbf7f0"/>
    <polygon points="138,84 176,172 204,102" fill="#cfc1b0"/>
    <polygon points="176,172 204,102 215,165" fill="#f4ece0"/>
  </svg>`;
}

// Square Project Card Thumbnails (matching blue arch, orange ripple, sage cylinders)
const PROJECT_THUMBS = [
  `<svg viewBox="0 0 100 106" aria-hidden="true">
    <rect width="100" height="106" fill="#dce8f9"/>
    <path d="M12 106 A48 48 0 0 1 92 106 Z" fill="#6f9ee8"/>
    <path d="M26 106 A30 30 0 0 1 78 106 Z" fill="#9bc0f5"/>
    <circle cx="52" cy="96" r="14" fill="#dce8f9"/>
  </svg>`,
  `<svg viewBox="0 0 100 106" aria-hidden="true">
    <rect width="100" height="106" fill="#ffd8c7"/>
    <path d="M0 24 Q60 30 78 106 L0 106 Z" fill="#ff7324"/>
    <path d="M0 44 Q46 50 58 106 L0 106 Z" fill="#ff9452"/>
    <path d="M0 64 Q34 70 40 106 L0 106 Z" fill="#ff570a"/>
  </svg>`,
  `<svg viewBox="0 0 100 106" aria-hidden="true">
    <rect width="100" height="106" fill="#ebefe0"/>
    <ellipse cx="64" cy="40" rx="22" ry="9" fill="#c0cc8f"/>
    <rect x="42" y="40" width="44" height="16" fill="#a5b46e"/>
    <ellipse cx="64" cy="56" rx="22" ry="9" fill="#a5b46e"/>
    <ellipse cx="38" cy="70" rx="24" ry="10" fill="#c7d397"/>
    <rect x="14" y="70" width="48" height="20" fill="#98a760"/>
    <ellipse cx="38" cy="90" rx="24" ry="10" fill="#98a760"/>
  </svg>`
];

export function projectThumbSvg(index = 0) {
  return PROJECT_THUMBS[Math.abs(Number(index)) % PROJECT_THUMBS.length];
}

// Service Strip Outline Icons
export function serviceIconSvg(index = 0) {
  const icons = [
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3L3 8l9 5 9-5-9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 16l9 5 9-5"/></svg>`,
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/></svg>`,
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15l3-3 3 3 4-4 2 2"/><circle cx="8.5" cy="9" r="1.2"/></svg>`,
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V14M10 20V8M16 20V11M22 20V4"/></svg>`
  ];
  return icons[Math.abs(Number(index)) % icons.length];
}

export function motifSvg(index = 0) {
  return `<div style="width:44px;height:44px;border-radius:10px;overflow:hidden;flex-shrink:0;">${projectThumbSvg(index)}</div>`;
}
