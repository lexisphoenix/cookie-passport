/**
 * Authored inline SVG icon system for EU Consent Passport ("Cookie-Free" EU Seal).
 * Crisp 5-pointed EU stars + clean bitten cookie + golden slash. Consistent 1.75px stroke.
 */

function euStarsRing(cx: number, cy: number, r: number, starR: number): string {
  // 8 crisp 5-pointed stars evenly spaced around the emblem (clean even at 32px)
  return Array.from({ length: 8 }, (_, i) => {
    const angle = (i * 45 - 90) * (Math.PI / 180);
    const sx = cx + Math.cos(angle) * r;
    const sy = cy + Math.sin(angle) * r;
    const pts: string[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k * 36 - 90) * (Math.PI / 180);
      const rad = k % 2 === 0 ? starR : starR * 0.44;
      pts.push(`${(sx + Math.cos(a) * rad).toFixed(2)},${(sy + Math.sin(a) * rad).toFixed(2)}`);
    }
    return `<polygon points="${pts.join(" ")}" fill="#F4C430"/>`;
  }).join("");
}

export function cookieFreeSealSvg(size = 48): string {
  return `
<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" aria-hidden="true">
  <rect x="2" y="2" width="60" height="60" rx="16" fill="#08245B" stroke="#F4C430" stroke-width="2"/>
  ${euStarsRing(32, 32, 23.5, 2.7)}
  <path d="M32 17a15 15 0 1 0 14.5 18.8 5.2 5.2 0 0 1-5.7-5.7 5.2 5.2 0 0 1-5-6.7A5.2 5.2 0 0 1 32 17Z" fill="#FFFFFF"/>
  <circle cx="26.2" cy="28.8" r="2.0" fill="#0B3278"/>
  <circle cx="31.5" cy="37.4" r="2.0" fill="#0B3278"/>
  <circle cx="24.2" cy="36.6" r="1.7" fill="#0B3278"/>
  <circle cx="37.6" cy="35.8" r="1.8" fill="#0B3278"/>
  <line x1="18.5" y1="45.5" x2="45.5" y2="18.5" stroke="#F4C430" stroke-width="4.2" stroke-linecap="round"/>
</svg>`;
}

export const COOKIE_FREE_SEAL_SVG = cookieFreeSealSvg(40);
export const COOKIE_FREE_SEAL_LG = cookieFreeSealSvg(62);

export const ICON_CHECK = `
<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
  <path d="M3.2 8.4 6.5 11.7 12.8 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const ICON_BLOCK = `
<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
  <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.8"/>
  <path d="M4.2 11.8 11.8 4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

export const ICON_LOCK = `
<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
  <rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6" stroke="currentColor" stroke-width="1.6"/>
  <path d="M5.4 7.2V5.3a2.6 2.6 0 0 1 5.2 0v1.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

export const ICON_SHIELD = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <path d="M8 1.8 13.2 3.8v4c0 3.2-2.2 5.4-5.2 6.4C5 13.2 2.8 11 2.8 7.8v-4L8 1.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M5.6 8.1 7.3 9.8 10.6 6.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const ICON_STAR = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <path d="M8 2.2 9.7 5.8 13.7 6.3 10.8 9.1 11.5 13 8 11.1 4.5 13 5.2 9.1 2.3 6.3 6.3 5.8 8 2.2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
</svg>`;

export const ICON_STAR_FILLED = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true">
  <path d="M8 2.2 9.7 5.8 13.7 6.3 10.8 9.1 11.5 13 8 11.1 4.5 13 5.2 9.1 2.3 6.3 6.3 5.8 8 2.2Z"/>
</svg>`;

export const ICON_REVOKE = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <path d="M4.2 5.2H2.4V3.4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M2.6 5.2a5.8 5.8 0 1 1-.3 4.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
</svg>`;

export const ICON_SLIDERS = `
<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
  <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="5.5" cy="4.5" r="1.4" fill="currentColor"/>
  <circle cx="10.5" cy="8" r="1.4" fill="currentColor"/>
  <circle cx="6.5" cy="11.5" r="1.4" fill="currentColor"/>
</svg>`;

export const ICON_CHART = `
<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
  <path d="M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
</svg>`;

export const ICON_MEGAPHONE_OFF = `
<svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
  <path d="M3 7v2.5c0 .6.4 1 1 1h1.5l4.8 2.3V3.2L5.5 5.5H4c-.6 0-1 .4-1 1Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M2.2 13.8 13.8 2.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
</svg>`;

export const ICON_SCALE = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <path d="M8 2.5v11M4.5 13.5h7M3 5.2h10M4.5 5.2 2.8 9.2h3.4L4.5 5.2Zm7 0-1.7 4h3.4l-1.7-4Z" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const ICON_NEWSPAPER = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.6" stroke="currentColor" stroke-width="1.6"/>
  <path d="M5 6h6M5 8.8h3.5M5 11h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export const ICON_CLOCK = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <circle cx="8" cy="8" r="5.6" stroke="currentColor" stroke-width="1.6"/>
  <path d="M8 5v3.2l2.2 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const ICON_USERS = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <circle cx="6.2" cy="5.6" r="2.1" stroke="currentColor" stroke-width="1.6"/>
  <path d="M2.4 13a3.8 3.8 0 0 1 7.6 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="11.2" cy="6.2" r="1.6" stroke="currentColor" stroke-width="1.5"/>
  <path d="M11.2 9.6c1.4.2 2.5 1.3 2.7 2.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export const ICON_KEY = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <circle cx="5.5" cy="8" r="2.6" stroke="currentColor" stroke-width="1.6"/>
  <path d="M8.1 8h5.7M11.5 8v2.2M13.5 8v1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

export const ICON_BUBBLE = `
<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
  <path d="M2.4 3.8A1.8 1.8 0 0 1 4.2 2h7.6a1.8 1.8 0 0 1 1.8 1.8v5.8a1.8 1.8 0 0 1-1.8 1.8H6.5L3.4 14v-2.6h-.2a.8.8 0 0 1-.8-.8V3.8Z" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"/>
  <path d="M5.4 5.8h5.2M5.4 8.3h3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;
