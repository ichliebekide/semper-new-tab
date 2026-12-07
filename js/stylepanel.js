import { get, settings, updateSettings } from './store.js';
import { h, toast } from './util.js';
import { registerPanel, refreshPanel } from './panel.js';
import { buildShape } from './tiles.js';
import { currentBgCss } from './wallpaper.js';
import {
  DEFAULT_TILE_STYLE, SHAPES, PRESETS, BORDER_TYPES, GLOW_MODES, GLOW_SOURCES, HOVERS,
  applyStyleVars, applyTileVars, enableTilt,
} from './tilestyle.js';
import { tr } from './i18n.js';

const FALLBACK_SAMPLES = [
  { id: 's1', name: 'A', bg: '#ef4444' },
  { id: 's2', name: 'B', bg: '#3b82f6' },
  { id: 's3', name: 'C', bg: '#22c55e' },
];

function samples(n) {
  const tiles = (get('tiles') || []).slice(0, n);
  return tiles.length ? tiles : FALLBACK_SAMPLES.slice(0, n);
}

/** Vorschau-Kasten mit Beispielkacheln im angegebenen Stil. */
function previewBox(ts, tiles) {
  const box = h('div', { class: 'ts-preview', style: { backgroundImage: currentBgCss() } });
  applyStyleVars(box, ts);
  tiles.forEach((t, i) => {
    const tile = h('div', { class: 'tile' }, buildShape(t));
    applyTileVars(tile, t, ts);
    tile.style.setProperty('--i', i);
    box.append(tile);
  });
  enableTilt(box);
  return box;
}

const ts = () => settings().tileStyle;

function render(el) {
  const live = h('div', { class: 'ts-live' });
  const groups = {};
  const refreshLive = () => {
    live.textContent = '';
    live.append(previewBox(ts(), samples(3)));
    const s = ts();
    groups.radius.hidden = !!SHAPES[s.shape]?.clip || s.shape !== 'rounded';
    groups.border.hidden = s.border === 'none';
    groups.color2.hidden = s.border !== 'gradient';
    groups.color1.hidden = s.border === 'rainbow';
    groups.glow.hidden = s.glow === 'off';
    groups.glowColor.hidden = s.glowSource !== 'custom';
    el.querySelectorAll('.ts-preset').forEach((b) => b.classList.toggle('active', b.dataset.id === s.preset));
  };
  // Eigene Änderung → Vorlage wird „Eigene“, Kacheln & Vorschau aktualisieren sich live
  const change = (patch) => {
    updateSettings({ tileStyle: { ...ts(), ...patch, preset: 'custom' } });
    refreshLive();
  };

  /* Bausteine */
  const seg = (options, key) => {
    const wrap = h('div', { class: 'ts-seg' });
    for (const [v, label] of options) {
      const b = h('button', { type: 'button', class: ts()[key] === v ? 'active' : '' }, tr(label));
      b.addEventListener('click', () => {
        wrap.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
        change({ [key]: v });
      });
      wrap.append(b);
    }
    return wrap;
  };
  const range = (label, key, min, max, step, unit = '') => {
    const val = h('span', { class: 'ts-val' }, `${ts()[key]}${unit}`);
    const input = h('input', { type: 'range', class: 'range', min, max, step, value: ts()[key] });
    input.addEventListener('input', () => { val.textContent = `${input.value}${unit}`; change({ [key]: Number(input.value) }); });
    return h('label', { class: 'ts-row' }, h('span', {}, label), input, val);
  };
  const color = (key) => {
    const input = h('input', { type: 'color', value: ts()[key] });
    input.addEventListener('input', () => change({ [key]: input.value }));
    return input;
  };
  const check = (label, key) => {
    const cb = h('input', { type: 'checkbox', checked: ts()[key] });
    cb.addEventListener('change', () => change({ [key]: cb.checked }));
    return h('label', { class: 'check' }, cb, h('span', {}, label));
  };

  /* Vorlagen */
  const presets = h('div', { class: 'ts-presets' });
  const sample = samples(1);
  for (const p of PRESETS) {
    const b = h('button', { type: 'button', class: 'ts-preset', 'data-id': p.id, title: tr('Vorlage „{name}“ verwenden', { name: tr(p.name) }) },
      previewBox(p.style, sample), h('span', {}, tr(p.name)));
    b.addEventListener('click', () => {
      updateSettings({ tileStyle: { ...p.style } });
      refreshPanel('tilestyle');
    });
    presets.append(b);
  }

  /* Formen */
  const shapes = h('div', { class: 'ts-shapes' });
  for (const [id, sh] of Object.entries(SHAPES)) {
    const swatch = h('span', { class: 'ts-swatch', style: { borderRadius: sh.clip ? '0' : (sh.radius || '22%'), clipPath: sh.clip || 'none' } });
    const b = h('button', { type: 'button', class: 'ts-shape' + (ts().shape === id ? ' active' : '') }, swatch, h('span', {}, tr(sh.name)));
    b.addEventListener('click', () => {
      shapes.querySelectorAll('.ts-shape').forEach((x) => x.classList.toggle('active', x === b));
      change({ shape: id });
    });
    shapes.append(b);
  }
  groups.radius = h('div', { class: 'ts-group' }, range(tr('Eckenradius'), 'radius', 0, 50, 1, ' %'));

  /* Rahmen */
  groups.color1 = h('label', { class: 'ts-row' }, h('span', {}, tr('Farbe')), h('div', { class: 'ts-colors' }, color('borderColor')), h('span'));
  groups.color2 = h('label', { class: 'ts-row' }, h('span', {}, tr('Zweite Farbe')), h('div', { class: 'ts-colors' }, color('borderColor2')), h('span'));
  groups.border = h('div', { class: 'ts-group' },
    range(tr('Breite'), 'borderWidth', 1, 10, 1, ' px'),
    groups.color1,
    groups.color2,
    range(tr('Deckkraft'), 'borderOpacity', 10, 100, 5, ' %'),
    check(tr('Rahmen animieren (Verlauf dreht sich)'), 'borderAnim'));

  /* Leuchten */
  const sourceSel = h('select', { class: 'select' },
    GLOW_SOURCES.map(([v, l]) => h('option', { value: v, selected: ts().glowSource === v }, tr(l))));
  sourceSel.addEventListener('change', () => change({ glowSource: sourceSel.value }));
  groups.glowColor = h('div', { class: 'ts-colors' }, color('glowColor'));
  groups.glow = h('div', { class: 'ts-group' },
    h('label', { class: 'ts-row' }, h('span', {}, tr('Leuchtfarbe')), sourceSel, groups.glowColor),
    range(tr('Stärke'), 'glowSize', 0, 100, 5, ' %'));

  el.append(
    live,
    h('h3', {}, tr('Vorlagen')),
    presets,
    h('h3', {}, tr('Form')),
    shapes,
    groups.radius,
    h('h3', {}, tr('Rahmen')),
    seg(BORDER_TYPES, 'border'),
    groups.border,
    h('h3', {}, tr('Leuchten')),
    seg(GLOW_MODES, 'glow'),
    groups.glow,
    h('h3', {}, tr('Hover-Effekt')),
    seg(HOVERS, 'hover'),
    check(tr('Glanz-Effekt beim Darüberfahren'), 'shine'),
    check(tr('Schatten'), 'shadow'),
    check(tr('Beschriftung anzeigen'), 'labels'),
    h('p', { class: 'muted small' }, tr('Tipp: Jede Kachel kann zusätzlich eine eigene Rahmenfarbe bekommen – Stift an der Kachel → „Eigene Rahmenfarbe“.')),
    h('button', {
      class: 'btn btn-block',
      onclick: () => { updateSettings({ tileStyle: { ...DEFAULT_TILE_STYLE } }); refreshPanel('tilestyle'); toast(tr('Kachel-Design zurückgesetzt')); },
    }, tr('Auf Standard zurücksetzen')),
  );
  refreshLive();
}

export function initStylePanel() {
  registerPanel('tilestyle', { title: tr('Kachel-Design'), render });
}
