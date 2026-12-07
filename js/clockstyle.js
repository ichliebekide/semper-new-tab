// Uhr-Design: Standardwerte, Schriften, Vorlagen und das Übertragen auf ein Uhr-Element.
// Bewusst ohne Abhängigkeit zu store.js (wird von dort importiert).

export const DEFAULT_CLOCK = {
  preset: 'classic',
  font: 'system',
  customFont: '',
  weight: 300,
  size: 100,
  spacing: 2,
  style: 'outline',
  stroke: 2,
  autoColor: true,
  color: '#ffffff',
  color2: '#a855f7',
  glow: 0,
  shadow: true,
  opacity: 100,
  blink: false,
  position: 'bottom',
  offset: 32,
  showDate: true,
  dateFormat: 'long',
};

/** Schriften: nur System-Schriften (keine Downloads), jeweils mit Ausweichschriften. */
export const FONTS = {
  system: { name: 'Standard', css: 'system-ui, "Noto Sans", "Segoe UI", Roboto, Ubuntu, sans-serif' },
  serif: { name: 'Serif', css: 'Georgia, "Noto Serif", "DejaVu Serif", "Times New Roman", serif' },
  mono: { name: 'Monospace', css: '"JetBrains Mono", "Cascadia Code", "Fira Code", "DejaVu Sans Mono", Consolas, monospace' },
  rounded: { name: 'Rund', css: 'ui-rounded, "SF Pro Rounded", Nunito, Quicksand, "Varela Round", Comfortaa, "Arial Rounded MT Bold", system-ui, sans-serif' },
  condensed: { name: 'Schmal', css: '"Bahnschrift Condensed", "Roboto Condensed", "Noto Sans Condensed", "Ubuntu Condensed", "Arial Narrow", "DejaVu Sans Condensed", sans-serif', stretch: 'condensed' },
  slab: { name: 'Slab', css: 'Rockwell, "Roboto Slab", "Zilla Slab", "Noto Serif", "DejaVu Serif", serif' },
  display: { name: 'Plakativ', css: 'Impact, Anton, Oswald, Haettenschweiler, "Arial Black", "DejaVu Sans", sans-serif' },
  script: { name: 'Handschrift', css: '"Segoe Script", "Brush Script MT", "Lucida Handwriting", "Comic Neue", "Z003", cursive' },
  custom: { name: 'Installierte Schrift', css: null },
  file: { name: 'Schriftdatei', css: null },
};

export const CLOCK_STYLES = [['outline', 'Kontur'], ['solid', 'Gefüllt'], ['gradient', 'Verlauf']];

export const POSITIONS = [
  ['top-left', 'Oben links'], ['top', 'Über der Suche'], ['top-right', 'Oben rechts'],
  ['middle', 'Zwischen Suche und Kacheln'],
  ['bottom-left', 'Unten links'], ['bottom', 'Unten Mitte'], ['bottom-right', 'Unten rechts'],
];

export const DATE_FORMATS = [
  ['long', 'Montag, 7. Dezember', { weekday: 'long', day: 'numeric', month: 'long' }],
  ['longYear', 'Montag, 7. Dezember 2026', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }],
  ['short', 'Mo., 7. Dez.', { weekday: 'short', day: 'numeric', month: 'short' }],
  ['numeric', '07.12.2026', { day: '2-digit', month: '2-digit', year: 'numeric' }],
  ['weekday', 'Nur Wochentag', { weekday: 'long' }],
];

const P = (id, name, style) => ({ id, name, style: { ...DEFAULT_CLOCK, ...style, preset: id } });
export const CLOCK_PRESETS = [
  P('classic', 'Klassisch', {}),
  P('thin', 'Hauchdünn', { style: 'solid', weight: 100, spacing: 4 }),
  P('bold', 'Kräftig', { style: 'solid', font: 'condensed', weight: 800, spacing: 0 }),
  P('neon', 'Neon', { style: 'outline', weight: 400, stroke: 2, autoColor: false, color: '#22d3ee', glow: 60, shadow: false }),
  P('elegant', 'Elegant', { style: 'solid', font: 'serif', weight: 400, spacing: 1, autoColor: false, color: '#f5d68a', shadow: true }),
  P('terminal', 'Terminal', { style: 'solid', font: 'mono', weight: 500, spacing: 0, autoColor: false, color: '#4ade80', glow: 35, blink: true, shadow: false }),
  P('sunset', 'Abendrot', { style: 'gradient', font: 'rounded', weight: 800, color: '#fb923c', color2: '#ec4899', glow: 20 }),
  P('aurora', 'Polarlicht', { style: 'gradient', weight: 200, color: '#5eead4', color2: '#a855f7', glow: 30 }),
  P('poster', 'Plakat', { style: 'solid', font: 'display', weight: 400, spacing: 1, size: 115 }),
  P('ink', 'Tinte', { style: 'solid', font: 'script', weight: 400, spacing: 0, size: 110 }),
];

/** Name für eine hochgeladene Schriftdatei (FontFace). */
export const FILE_FONT = 'SemperClockFont';

export function fontCss(c) {
  if (c.font === 'custom' && c.customFont.trim()) {
    return `"${c.customFont.replace(/["\\;{}]/g, '').trim()}", ${FONTS.system.css}`;
  }
  if (c.font === 'file') return `"${FILE_FONT}", ${FONTS.system.css}`;
  return FONTS[c.font]?.css || FONTS.system.css;
}

/** Überträgt das Uhr-Design als CSS-Variablen und data-Attribute auf ein .clock-wrap-Element. */
export function applyClockVars(el, c) {
  const st = el.style;
  st.setProperty('--ck-font', fontCss(c));
  st.setProperty('--ck-stretch', FONTS[c.font]?.stretch || 'normal');
  st.setProperty('--ck-weight', c.weight);
  st.setProperty('--ck-size', c.size / 100);
  st.setProperty('--ck-spacing', `${c.spacing / 100}em`);
  st.setProperty('--ck-color', c.color);
  st.setProperty('--ck-color2', c.color2);
  st.setProperty('--ck-stroke', `${c.stroke}px`);
  st.setProperty('--ck-glow', `${(c.glow / 100) * 28}px`);
  st.setProperty('--ck-op', c.opacity / 100);
  st.setProperty('--ck-offset', `${c.offset}px`);
  el.dataset.style = c.style;
  el.toggleAttribute('data-auto', c.autoColor && c.style !== 'gradient');
  el.toggleAttribute('data-glow', c.glow > 0);
  el.toggleAttribute('data-shadow', c.shadow);
  el.toggleAttribute('data-blink', c.blink);
}
