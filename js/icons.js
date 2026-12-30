import { tr } from './i18n.js';

// Linien-Symbole (24×24, currentColor)
const s = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICONS = {
  help: s('<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.8v.6"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>'),
  star: s('<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z" fill="currentColor" stroke="none"/>'),
  gear: s('<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
  bookmark: s('<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>'),
  bell: s('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  notes: s('<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h5"/>'),
  focus: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" fill="currentColor" stroke="none"/>'),
  palette: s('<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11.5" r="1.3" fill="currentColor"/><circle cx="9.8" cy="7.4" r="1.3" fill="currentColor"/><circle cx="14.4" cy="7.2" r="1.3" fill="currentColor"/><circle cx="17.2" cy="10.6" r="1.3" fill="currentColor"/>'),
  picture: s('<path d="M3 20l6.5-8.5 4.5 5.5 2.5-3 4.5 6z"/><circle cx="17.5" cy="6.5" r="2"/>'),
  gamepad: s('<path d="M7.5 7h9a4.8 4.8 0 0 1 4.7 3.9l.9 4.6a2.6 2.6 0 0 1-4.5 2.2L15.5 15.5h-7l-2.1 2.2a2.6 2.6 0 0 1-4.5-2.2l.9-4.6A4.8 4.8 0 0 1 7.5 7z"/><path d="M8.5 9.8v3.4M6.8 11.5h3.4"/><circle cx="15.2" cy="12.6" r=".8" fill="currentColor"/><circle cx="17.3" cy="10.5" r=".8" fill="currentColor"/>'),
  play: s('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  pause: s('<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>'),
  sound: s('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'),
  mute: s('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
  plus: s('<path d="M12 4v16M4 12h16"/>', 'stroke-width="2.6"'),
  close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  pencil: s('<path d="M15.5 4.5l4 4L8 20H4v-4z"/>'),
  trash: s('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  search: s('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
  chevron: s('<path d="M9 6l6 6-6 6"/>'),
  folder: s('<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2h9A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>'),
  globe: s('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>'),
  pin: s('<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  refresh: s('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
  sparkle: s('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  check: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  upload: s('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
  download: s('<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>'),
};

// Wetter-Symbole (farbig)
const w = (body) => `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">${body}</svg>`;
const SUN = '<circle cx="16" cy="16" r="6" fill="#FFC93C"/><g stroke="#FFC93C" stroke-width="2.2" stroke-linecap="round"><path d="M16 3v3M16 26v3M3 16h3M26 16h3M6.8 6.8l2.1 2.1M23.1 23.1l2.1 2.1M6.8 25.2l2.1-2.1M23.1 8.9l2.1-2.1"/></g>';
const MOON = '<path d="M20.5 5.5a10.5 10.5 0 1 0 6 18.5A11 11 0 0 1 20.5 5.5z" fill="#F4E7B5"/>';
const CLOUD = (y = 0, fill = '#F3F6FA') => `<path transform="translate(0 ${y})" d="M9 26h15a5.5 5.5 0 0 0 .8-10.9A7.5 7.5 0 0 0 10.4 13 6.5 6.5 0 0 0 9 26z" fill="${fill}" stroke="#B9C4D3" stroke-width="1"/>`;
const SMALL_SUN = '<g transform="translate(-4 -5) scale(.8)">' + SUN + '</g>';
const SMALL_MOON = '<g transform="translate(-3 -3) scale(.75)">' + MOON + '</g>';
const DROPS = '<g stroke="#4AA3F0" stroke-width="2" stroke-linecap="round"><path d="M11 27l-1 3M16 27l-1 3M21 27l-1 3"/></g>';
const FLAKES = '<g fill="#fff" stroke="#8FB8E6" stroke-width=".8"><circle cx="11" cy="28.5" r="1.6"/><circle cx="16.5" cy="29.5" r="1.6"/><circle cx="22" cy="28.5" r="1.6"/></g>';
const BOLT = '<path d="M17 22l-4 6h3l-1.5 4 5-6.5h-3l2-3.5z" fill="#FFC93C"/>';
const FOG = '<g stroke="#C9D2DE" stroke-width="2.2" stroke-linecap="round"><path d="M6 12h20M4 17h22M7 22h19"/></g>';

export function weatherIcon(code, isDay = true) {
  const sky = isDay ? SMALL_SUN : SMALL_MOON;
  if (code === 0) return w(isDay ? SUN : MOON);
  if (code === 1 || code === 2) return w(sky + CLOUD(1));
  if (code === 3) return w(CLOUD(-3, '#E4E9F0'));
  if (code === 45 || code === 48) return w(FOG);
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return w(CLOUD(-5) + DROPS);
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return w(CLOUD(-5) + FLAKES);
  if (code >= 95) return w(CLOUD(-6, '#D5DCE6') + BOLT);
  return w(CLOUD(-3));
}

export function weatherText(code) {
  const map = {
    0: 'Klar', 1: 'Überwiegend klar', 2: 'Teilweise bewölkt', 3: 'Bedeckt',
    45: 'Nebel', 48: 'Raureifnebel',
    51: 'Leichter Nieselregen', 53: 'Nieselregen', 55: 'Starker Nieselregen',
    56: 'Gefrierender Niesel', 57: 'Gefrierender Niesel',
    61: 'Leichter Regen', 63: 'Regen', 65: 'Starker Regen',
    66: 'Gefrierender Regen', 67: 'Gefrierender Regen',
    71: 'Leichter Schneefall', 73: 'Schneefall', 75: 'Starker Schneefall', 77: 'Schneegriesel',
    80: 'Regenschauer', 81: 'Regenschauer', 82: 'Heftige Schauer',
    85: 'Schneeschauer', 86: 'Schneeschauer',
    95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'Gewitter mit Hagel',
  };
  return tr(map[code] ?? '–');
}
