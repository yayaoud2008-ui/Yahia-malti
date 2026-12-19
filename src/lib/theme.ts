import { safeHex, type Drop, type DropTheme } from './shared';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Blend color toward text/white for dark backgrounds or darken slightly for light backgrounds */
export function computeSurfaceColor(bgHex: string, textHex: string): string {
  const bg = hexToRgb(bgHex);
  const txt = hexToRgb(textHex);
  const ratio = luminance(bgHex) < 0.35 ? 0.06 : 0.05;
  return rgbToHex(
    bg.r + (txt.r - bg.r) * ratio,
    bg.g + (txt.g - bg.g) * ratio,
    bg.b + (txt.b - bg.b) * ratio,
  );
}

export function getContrastTextOnColor(hex: string): string {
  return luminance(hex) > 0.42 ? '#0B0A08' : '#FAF8F4';
}

export function applyDropThemeToDocument(theme: DropTheme, drop?: Pick<Drop, 'name' | 'tagline'>): void {
  const primary = safeHex(theme.primary, '#D4A33A');
  const secondary = safeHex(theme.secondary, '#8C621F');
  const bg = safeHex(theme.bg, '#0B0A08');
  const text = safeHex(theme.text, '#F6F1E7');

  const primaryRgb = hexToRgb(primary);
  const textRgb = hexToRgb(text);
  const surface = computeSurfaceColor(bg, text);

  const root = document.documentElement;
  root.style.setProperty('--drop-primary', primary);
  root.style.setProperty('--drop-secondary', secondary);
  root.style.setProperty('--drop-bg', bg);
  root.style.setProperty('--drop-text', text);
  root.style.setProperty('--drop-surface', surface);
  root.style.setProperty(
    '--drop-border',
    `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.24)`,
  );
  root.style.setProperty(
    '--drop-muted',
    `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.68)`,
  );
  root.style.setProperty(
    '--drop-glow',
    `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.20)`,
  );

  // Sync mobile browser theme-color meta
  const themeMeta = document.getElementById('theme-color-meta');
  if (themeMeta) {
    themeMeta.setAttribute('content', bg);
  }

  // Sync dynamic SVG favicon accent color
  const favicon = document.getElementById('dynamic-favicon') as HTMLLinkElement | null;
  if (favicon) {
    const encodedBg = encodeURIComponent(bg);
    const encodedPrimary = encodeURIComponent(primary);
    favicon.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='${encodedBg}'/%3E%3Cpath d='M12 46 Q24 20 32 34 T52 18' stroke='${encodedPrimary}' stroke-width='5' fill='none' stroke-dasharray='5 4' stroke-linecap='round'/%3E%3C/svg%3E`;
  }

  if (drop) {
    document.title = `${drop.name} | مسار`;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', `${drop.name} | مسار`);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', drop.tagline);
  }
}

export function buildThemeStyleObject(theme: DropTheme): Record<string, string> {
  const primary = safeHex(theme.primary, '#D4A33A');
  const secondary = safeHex(theme.secondary, '#8C621F');
  const bg = safeHex(theme.bg, '#0B0A08');
  const text = safeHex(theme.text, '#F6F1E7');
  const primaryRgb = hexToRgb(primary);
  const textRgb = hexToRgb(text);
  const surface = computeSurfaceColor(bg, text);

  return {
    '--drop-primary': primary,
    '--drop-secondary': secondary,
    '--drop-bg': bg,
    '--drop-text': text,
    '--drop-surface': surface,
    '--drop-border': `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.24)`,
    '--drop-muted': `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.68)`,
    '--drop-glow': `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.20)`,
  };
}
