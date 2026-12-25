/**
 * Generates crisp Mastercard-palette SVG data-URI step cards (zero external assets).
 */
export function buildStepCardSvg({ step, title, subtitle, detail, badge }) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1F1916"/>
        <stop offset="100%" stop-color="#141413"/>
      </linearGradient>
      <radialGradient id="glowA" cx="30%" cy="22%" r="55%">
        <stop offset="0%" stop-color="#cf4500" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#cf4500" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glowB" cx="72%" cy="34%" r="50%">
        <stop offset="0%" stop-color="#f38b00" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#f38b00" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="600" height="720" rx="32" fill="url(#bg)"/>
    <rect width="600" height="720" rx="32" fill="url(#glowA)"/>
    <rect width="600" height="720" rx="32" fill="url(#glowB)"/>
    <rect x="24" y="24" width="552" height="672" rx="22" fill="none" stroke="#cf4500" stroke-opacity="0.48" stroke-width="1.5"/>
    <text x="58" y="88" fill="#f38b00" font-family="ui-monospace, monospace" font-size="22" font-weight="600" letter-spacing="3">STEP ${esc(step)}</text>
    <rect x="406" y="60" width="136" height="38" rx="19" fill="#cf4500" fill-opacity="0.24" stroke="#f37338" stroke-opacity="0.6"/>
    <text x="474" y="85" text-anchor="middle" fill="#FFFFFF" font-family="ui-monospace, monospace" font-size="14" font-weight="700">${esc(badge)}</text>
    <line x1="58" y1="122" x2="542" y2="122" stroke="#cf4500" stroke-opacity="0.32" stroke-width="1"/>
    <circle cx="300" cy="288" r="96" fill="none" stroke="#cf4500" stroke-opacity="0.6" stroke-width="1.5"/>
    <circle cx="300" cy="288" r="64" fill="none" stroke="#f38b00" stroke-opacity="0.4" stroke-width="1"/>
    <text x="300" y="310" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="68" font-weight="700">${esc(step)}</text>
    <line x1="58" y1="454" x2="542" y2="454" stroke="#cf4500" stroke-opacity="0.32" stroke-width="1"/>
    <text x="58" y="514" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="40" font-weight="700">${esc(title)}</text>
    <text x="58" y="564" fill="#e8e5e1" font-family="system-ui, sans-serif" font-size="22">${esc(subtitle)}</text>
    <text x="58" y="636" fill="#f38b00" font-family="ui-monospace, monospace" font-size="17">${esc(detail)}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
