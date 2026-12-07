import { get, set, settings, updateSettings } from './store.js';
import { h, toast, blobToDataURL } from './util.js';
import { registerPanel, refreshPanel } from './panel.js';
import { currentBgCss } from './wallpaper.js';
import { fillClock } from './clock.js';
import {
  DEFAULT_CLOCK, FONTS, CLOCK_STYLES, POSITIONS, DATE_FORMATS, CLOCK_PRESETS,
  applyClockVars, fontCss,
} from './clockstyle.js';
import { tr, locale } from './i18n.js';

const ck = () => settings().clock;
const MAX_FONT_BYTES = 3 * 1024 * 1024;

/** Kleine Uhr über dem aktuellen Hintergrund. */
function previewClock(c, extra = {}) {
  const time = h('div', { class: 'clock-time' });
  const date = h('div', { class: 'clock-date' });
  const wrap = h('div', { class: 'clock-wrap clock-preview' }, time, date);
  applyClockVars(wrap, c);
  fillClock(time, date, { ...settings(), ...extra, clock: c });
  return wrap;
}

function render(el) {
  const live = h('div', { class: 'ck-live', style: { backgroundImage: currentBgCss() } });
  const groups = {};
  const refreshLive = () => {
    const c = ck();
    live.textContent = '';
    live.append(previewClock(c));
    groups.stroke.hidden = c.style !== 'outline';
    groups.color2.hidden = c.style !== 'gradient';
    groups.auto.hidden = c.style === 'gradient';
    groups.color1.hidden = c.autoColor && c.style !== 'gradient';
    groups.custom.hidden = c.font !== 'custom';
    groups.file.hidden = c.font !== 'file';
    groups.date.hidden = !c.showDate;
    el.querySelectorAll('.ck-preset').forEach((b) => b.classList.toggle('active', b.dataset.id === c.preset));
  };
  const change = (patch) => {
    updateSettings({ clock: { ...ck(), ...patch, preset: 'custom' } });
    refreshLive();
  };
  // Einstellungen außerhalb des Uhr-Designs (Zeitformat, Sekunden)
  const changeRoot = (patch) => { updateSettings(patch); refreshLive(); };

  /* Bausteine */
  const seg = (options, value, onPick) => {
    const wrap = h('div', { class: 'ts-seg' });
    for (const [v, label] of options) {
      const b = h('button', { type: 'button', class: value === v ? 'active' : '' }, tr(label));
      b.addEventListener('click', () => {
        wrap.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
        onPick(v);
      });
      wrap.append(b);
    }
    return wrap;
  };
  const range = (label, key, min, max, step, unit = '') => {
    const val = h('span', { class: 'ts-val' }, `${ck()[key]}${unit}`);
    const input = h('input', { type: 'range', class: 'range', min, max, step, value: ck()[key] });
    input.addEventListener('input', () => { val.textContent = `${input.value}${unit}`; change({ [key]: Number(input.value) }); });
    return h('label', { class: 'ts-row' }, h('span', {}, label), input, val);
  };
  const color = (key) => {
    const input = h('input', { type: 'color', value: ck()[key] });
    input.addEventListener('input', () => change({ [key]: input.value }));
    return input;
  };
  const check = (label, checked, onToggle) => {
    const cb = h('input', { type: 'checkbox', checked });
    cb.addEventListener('change', () => onToggle(cb.checked));
    return h('label', { class: 'check' }, cb, h('span', {}, label));
  };

  /* Vorlagen */
  const presets = h('div', { class: 'ck-presets' });
  for (const p of CLOCK_PRESETS) {
    const b = h('button', { type: 'button', class: 'ck-preset', 'data-id': p.id, title: tr('Vorlage „{name}“ verwenden', { name: tr(p.name) }) },
      h('div', { class: 'ck-mini', style: { backgroundImage: currentBgCss() } }, previewClock(p.style, { showSeconds: false })),
      h('span', {}, tr(p.name)));
    b.addEventListener('click', () => {
      // Position, Abstand und Datum bleiben wie eingestellt
      const keep = (({ position, offset, showDate, dateFormat }) => ({ position, offset, showDate, dateFormat }))(ck());
      updateSettings({ clock: { ...p.style, ...keep } });
      refreshPanel('clock');
    });
    presets.append(b);
  }

  /* Schrift */
  const fonts = h('div', { class: 'ck-fonts' });
  for (const [id, f] of Object.entries(FONTS)) {
    const sample = id === 'custom' || id === 'file' ? '' : '12:34';
    const b = h('button', { type: 'button', class: 'ck-font' + (ck().font === id ? ' active' : '') },
      sample ? h('span', { class: 'ck-font-sample', style: { fontFamily: fontCss({ ...ck(), font: id }), fontStretch: f.stretch || 'normal' } }, sample) : h('span', { class: 'ck-font-sample' }, '…'),
      h('span', { class: 'ck-font-name' }, tr(f.name)));
    b.addEventListener('click', () => {
      fonts.querySelectorAll('.ck-font').forEach((x) => x.classList.toggle('active', x === b));
      change({ font: id });
    });
    fonts.append(b);
  }
  const customInput = h('input', { class: 'field', type: 'text', placeholder: tr('Name, z. B. Ubuntu oder Arial'), value: ck().customFont, maxlength: 80 });
  customInput.addEventListener('input', () => change({ customFont: customInput.value }));
  groups.custom = h('div', { class: 'ts-group' },
    customInput,
    h('p', { class: 'muted small' }, tr('Jede auf deinem Rechner installierte Schrift. Ist sie nicht vorhanden, wird die Standardschrift genutzt.')));

  const fontFile = get('clockFont');
  const fileInput = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2,font/*', class: 'file-input' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    if (f.size > MAX_FONT_BYTES) { toast(tr('Die Schriftdatei ist zu groß (max. 3 MB).')); return; }
    try {
      const data = await blobToDataURL(f);
      // prüfen, ob die Datei wirklich eine Schrift ist
      await new FontFace('SemperFontCheck', `url(${data})`).load();
      await set('clockFont', { name: f.name, data });
      updateSettings({ clock: { ...ck(), font: 'file', preset: 'custom' } });
      refreshPanel('clock');
      toast(tr('Schrift „{name}“ geladen', { name: f.name }));
    } catch {
      toast(tr('Die Datei konnte nicht als Schrift gelesen werden.'));
    }
  });
  groups.file = h('div', { class: 'ts-group' },
    h('div', { class: 'btn-row two' },
      h('label', { class: 'btn file-btn' }, fontFile ? tr('Andere Datei …') : tr('Schriftdatei wählen …'), fileInput),
      fontFile ? h('button', {
        class: 'btn',
        onclick: async () => { await set('clockFont', null); change({ font: 'system' }); refreshPanel('clock'); },
      }, tr('Entfernen')) : null),
    h('p', { class: 'muted small' }, fontFile
      ? tr('Geladen: {name}', { name: fontFile.name })
      : tr('TTF, OTF, WOFF oder WOFF2 – z. B. von Google Fonts heruntergeladen. Bleibt nur in dieser Erweiterung gespeichert.')));

  /* Farbe */
  groups.auto = check(tr('Farbe automatisch (passend zum Hintergrund)'), ck().autoColor, (v) => change({ autoColor: v }));
  groups.color1 = h('label', { class: 'ts-row' }, h('span', {}, tr('Farbe')), h('div', { class: 'ts-colors' }, color('color')), h('span'));
  groups.color2 = h('label', { class: 'ts-row' }, h('span', {}, tr('Zweite Farbe')), h('div', { class: 'ts-colors' }, color('color2')), h('span'));
  groups.stroke = h('div', { class: 'ts-group' }, range(tr('Linienstärke'), 'stroke', 1, 6, 0.5, ' px'));

  /* Position */
  const screen = h('div', { class: 'ck-screen', role: 'radiogroup', 'aria-label': tr('Position') },
    h('span', { class: 'ck-screen-search' }),
    h('span', { class: 'ck-screen-tiles' }));
  for (const [id, label] of POSITIONS) {
    const b = h('button', {
      type: 'button',
      class: 'ck-spot' + (ck().position === id ? ' active' : ''),
      'data-pos': id,
      title: tr(label),
      'aria-label': tr(label),
    });
    b.addEventListener('click', () => {
      screen.querySelectorAll('.ck-spot').forEach((x) => x.classList.toggle('active', x === b));
      posLabel.textContent = tr(label);
      change({ position: id });
    });
    screen.append(b);
  }
  const posLabel = h('p', { class: 'muted small center' }, tr(POSITIONS.find(([id]) => id === ck().position)?.[1] || ''));

  /* Datum */
  const now = new Date();
  const dateSel = h('select', { class: 'select' },
    DATE_FORMATS.map(([id, , opts]) => h('option', { value: id, selected: ck().dateFormat === id }, now.toLocaleDateString(locale(), opts))));
  dateSel.addEventListener('change', () => change({ dateFormat: dateSel.value }));
  groups.date = h('label', { class: 'ts-row' }, h('span', {}, tr('Format')), dateSel, h('span'));

  el.append(
    live,
    h('h3', {}, tr('Vorlagen')),
    presets,

    h('h3', {}, tr('Schrift')),
    fonts,
    groups.custom,
    groups.file,
    range(tr('Schriftstärke'), 'weight', 100, 900, 100),
    range(tr('Größe'), 'size', 40, 200, 5, ' %'),
    range(tr('Zeichenabstand'), 'spacing', -8, 30, 1),

    h('h3', {}, tr('Stil')),
    seg(CLOCK_STYLES, ck().style, (v) => change({ style: v })),
    groups.stroke,
    groups.auto,
    groups.color1,
    groups.color2,
    range(tr('Leuchten'), 'glow', 0, 100, 5, ' %'),
    range(tr('Deckkraft'), 'opacity', 20, 100, 5, ' %'),
    check(tr('Schatten'), ck().shadow, (v) => change({ shadow: v })),
    check(tr('Doppelpunkt blinkt'), ck().blink, (v) => change({ blink: v })),

    h('h3', {}, tr('Position')),
    screen,
    posLabel,
    range(tr('Abstand'), 'offset', 0, 160, 4, ' px'),

    h('h3', {}, tr('Anzeige')),
    seg([['24h', '24h'], ['12h', '12h']], settings().timeFormat, (v) => changeRoot({ timeFormat: v })),
    check(tr('Sekunden anzeigen'), settings().showSeconds, (v) => changeRoot({ showSeconds: v })),
    check(tr('Datum anzeigen'), ck().showDate, (v) => change({ showDate: v })),
    groups.date,

    h('p', { class: 'muted small' }, tr('Tipp: Ein Klick auf die Uhr öffnet dieses Panel.')),
    h('button', {
      class: 'btn btn-block',
      onclick: () => { updateSettings({ clock: { ...DEFAULT_CLOCK } }); refreshPanel('clock'); toast(tr('Uhr zurückgesetzt')); },
    }, tr('Auf Standard zurücksetzen')),
  );
  refreshLive();
}

export function initClockPanel() {
  registerPanel('clock', { title: tr('Uhr anpassen'), render });
}
