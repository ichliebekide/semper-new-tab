import { settings, get, on } from './store.js';
import { $, h } from './util.js';
import { tr, locale } from './i18n.js';
import { openPanel } from './panel.js';
import { applyClockVars, DATE_FORMATS, FILE_FONT } from './clockstyle.js';

const pad = (n) => String(n).padStart(2, '0');

/** Schreibt Uhrzeit und Datum in die beiden Elemente (auch für die Vorschau im Panel). */
export function fillClock(timeEl, dateEl, s = settings(), now = new Date()) {
  let hours = now.getHours();
  let suffix = '';
  if (s.timeFormat === '12h') {
    suffix = hours < 12 ? 'AM' : 'PM';
    hours = hours % 12 || 12;
  }
  timeEl.textContent = '';
  timeEl.append(
    s.timeFormat === '12h' ? String(hours) : pad(hours),
    h('span', { class: 'colon' }, ':'),
    pad(now.getMinutes()),
  );
  if (s.showSeconds) timeEl.append(h('span', { class: 'secs' }, pad(now.getSeconds())));
  if (suffix) timeEl.append(h('span', { class: 'ampm' }, suffix));
  const fmt = DATE_FORMATS.find(([id]) => id === s.clock.dateFormat) || DATE_FORMATS[0];
  dateEl.textContent = now.toLocaleDateString(locale(), fmt[2]);
  dateEl.hidden = !s.clock.showDate;
}

function paint() {
  const s = settings();
  fillClock($('#clock'), $('#date'), s);
  const hr = new Date().getHours();
  document.body.classList.toggle('night', s.darkerAtNight && (hr >= 20 || hr < 6));
}

/** Position: oben/Mitte im Seitenfluss (in #main), sonst fest am Rand. */
function place() {
  const c = settings().clock;
  const wrap = $('#clock-wrap');
  const main = $('#main');
  document.body.dataset.clockPos = c.position;
  document.body.style.setProperty('--ck-offset', `${c.offset}px`);
  applyClockVars(wrap, c);
  if (c.position === 'top') {
    if (main.firstElementChild !== wrap) main.prepend(wrap);
  } else if (c.position === 'middle') {
    if (wrap.nextElementSibling !== $('#tiles')) main.insertBefore(wrap, $('#tiles'));
  } else if (wrap.parentElement !== document.body) {
    document.body.insertBefore(wrap, $('#add-btn'));
  }
}

/** Hochgeladene Schriftdatei registrieren. */
let loadedFont = null;
export async function loadClockFont() {
  const f = get('clockFont');
  if (loadedFont) { document.fonts.delete(loadedFont); loadedFont = null; }
  if (!f?.data) return;
  try {
    loadedFont = new FontFace(FILE_FONT, `url(${f.data})`);
    await loadedFont.load();
    document.fonts.add(loadedFont);
  } catch (e) {
    console.warn('Schrift konnte nicht geladen werden', e);
    loadedFont = null;
  }
}

export function greeting() {
  const hr = new Date().getHours();
  if (hr < 5) return tr('Gute Nacht');
  if (hr < 11) return tr('Guten Morgen');
  if (hr < 14) return tr('Mahlzeit');
  if (hr < 18) return tr('Guten Tag');
  return tr('Guten Abend');
}

export function initClock() {
  const wrap = $('#clock-wrap');
  let timer;
  const schedule = () => {
    clearTimeout(timer);
    const ms = settings().showSeconds ? 1000 - (Date.now() % 1000) : 60000 - (Date.now() % 60000);
    timer = setTimeout(() => { paint(); schedule(); }, ms + 5);
  };
  // Platz für die Uhr freihalten (Höhe hängt von Schrift und Größe ab)
  const measure = () => document.body.style.setProperty('--clock-h', `${Math.ceil(wrap.offsetHeight)}px`);
  new ResizeObserver(measure).observe(wrap);

  place();
  paint();
  measure();
  schedule();
  loadClockFont().then(measure);
  on('settings', () => { place(); paint(); measure(); schedule(); });
  on('clockFont', () => loadClockFont().then(measure));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });

  const time = $('#clock');
  time.title = tr('Uhr anpassen');
  time.addEventListener('click', () => openPanel('clock'));
}
