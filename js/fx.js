// Hintergrund-Effekte: Anbindung an die Seite und Auswahl im Panel „Hintergründe“.
import { get, on, settings, updateSettings } from './store.js';
import { h, $ } from './util.js';
import { DEFAULT_FX, EFFECTS, FxPlayer } from './effects.js';
import { tr } from './i18n.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let player = null;
let shownSpeed = null;
let applied = '';
let paused = false;

/** Wettercode (Open-Meteo) → passender Effekt */
function weatherEffect() {
  const c = get('weather')?.data?.current;
  if (!c) return 'none';
  const code = c.weather_code;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code >= 3) return 'clouds';
  return c.is_day ? 'fireflies' : 'stars';
}

function resolved() {
  const fx = settings().fx;
  if (fx.type === 'weather') {
    const type = weatherEffect();
    // Bei Bewölkung ruhige Grautöne statt bunter Farben
    if (type === 'clouds' && fx.autoColor) return { ...fx, type, autoColor: false, color: '#94a3b8', color2: '#64748b' };
    return { ...fx, type };
  }
  return EFFECTS[fx.type] ? fx : { ...fx, type: 'none' };
}

const isActive = (fx) => fx.type !== 'none' || fx.trail;

/**
 * Spielt die Effekte bevorzugt in einem eigenen Thread (siehe fxworker.js) und liefert dieselben
 * Methoden wie FxPlayer. Geht das nicht, wird wie früher auf der Seite selbst gezeichnet.
 */
function createPlayer(canvas, onFallback) {
  const direct = (c) => new FxPlayer(c);
  if (typeof Worker !== 'function' || !canvas.transferControlToOffscreen) return direct(canvas);
  let target = null;
  let worker;
  try {
    worker = new Worker(new URL('./fxworker.js', import.meta.url), { type: 'module' });
    const off = canvas.transferControlToOffscreen();
    worker.postMessage(['init', off], [off]);
  } catch (e) {
    console.warn('Effekte ohne eigenen Thread', e);
    worker?.terminate();
  }
  const fallback = () => {
    if (target) return;
    worker?.terminate();
    // Ein abgegebenes Canvas lässt sich nicht zurückholen → frisches einsetzen
    const old = $('#fx');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);
    target = direct(fresh);
    onFallback();
  };
  if (!worker) { setTimeout(fallback); }
  else {
    let ready = false;
    worker.onmessage = () => { ready = true; };
    worker.onerror = (e) => { if (!ready) { e.preventDefault(); fallback(); } else console.error('Effekt-Fehler', e.message); };
  }
  const api = {};
  for (const m of ['resize', 'set', 'setSpeed', 'warm', 'play', 'stop', 'point', 'click', 'spark']) {
    api[m] = (...a) => { if (target) target[m](...a); else worker?.postMessage([m, ...a]); };
  }
  return api;
}

function run() {
  if (!player) return;
  const fx = resolved();
  if (!isActive(fx) || paused || document.hidden || reduced.matches) player.stop();
  else player.play();
}

function apply(force = false) {
  const fx = resolved();
  const light = document.body.classList.contains('light-bg');
  const canvas = $('#fx');
  canvas.style.opacity = isActive(fx) ? fx.opacity / 100 : 0;
  // Deckkraft und Tempo wirken sofort, nur der Rest braucht neue Partikel
  const { opacity, speed, ...rest } = fx;
  const key = JSON.stringify([rest, light]);
  if (!force && key === applied) {
    if (shownSpeed !== speed) player.setSpeed(speed);
    shownSpeed = speed;
    run();
    return;
  }
  applied = key;
  shownSpeed = speed;
  // Höchstens rund 2,4 Mio. Bildpunkte – mehr sieht man bei weichen Partikeln nicht, es kostet aber viel
  const full = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / Math.max(1, innerWidth * innerHeight)));
  const res = EFFECTS[fx.type]?.res;
  player.resize(innerWidth, innerHeight, res ? Math.min(full, fx.trail ? 0.5 : res) : full);
  player.set(fx, light);
  if (reduced.matches && fx.type !== 'none') player.warm();
  run();
}

/** Während ein Spiel läuft, ruht der Hintergrund. */
export function pauseFx(v) {
  paused = v;
  run();
}

export function initFx() {
  player = createPlayer($('#fx'), () => apply(true));
  apply();
  on('settings', () => apply());
  on('bg', () => apply());
  on('weather', () => { if (settings().fx.type === 'weather') apply(); });
  reduced.addEventListener('change', () => apply(true));
  document.addEventListener('visibilitychange', run);

  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => apply(true), 150); });
  addEventListener('pointermove', (e) => {
    const { type, mouse, trail } = settings().fx;
    if (type !== 'none' && mouse) player.point(e.clientX, e.clientY, true);
    if (trail && !paused && !reduced.matches) { player.spark(e.clientX, e.clientY, 2, 26); run(); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { player.point(0, 0, false); });
  addEventListener('pointerdown', (e) => {
    // nur Klicks auf die freie Fläche, nicht auf Kacheln oder Panels
    if (paused || reduced.matches || !e.target.matches?.('html, body, #main, #tiles, #bg')) return;
    if (settings().fx.mouse) player.click(e.clientX, e.clientY);
    if (settings().fx.trail) { player.spark(e.clientX, e.clientY, 26, 130); run(); }
  });
}

/* ---------- Auswahl im Panel ---------- */

const PV_W = 280;
const PV_H = 150;
// Partikelzahl richtet sich nach der Fläche – kleine Vorschauen brauchen deshalb mehr Dichte
const PV_AMOUNT = { aurora: 100, clouds: 100, waves: 100, code: 130, fireworks: 150, stars: 260, warp: 500, bubbles: 500, network: 600 };

function thumb(type, label, extra) {
  const canvas = h('canvas', { class: 'fx-canvas' });
  const btn = h('button', { type: 'button', class: 'fx-thumb', 'data-fx': type },
    h('span', { class: 'fx-pic' }, type === 'none' || type === 'weather' ? h('span', { class: 'fx-sign' }, extra) : canvas),
    h('span', { class: 'fx-name' }, label));
  if (!EFFECTS[type]) return btn;

  let pv = null;
  const start = () => {
    if (pv) return;
    pv = new FxPlayer(canvas);
    pv.resize(PV_W, PV_H, 0.9);
    // eigene Vorschau, unabhängig von Menge/Tempo der Einstellungen
    pv.set({ ...DEFAULT_FX, type, amount: PV_AMOUNT[type] || 420, size: { warp: 150, network: 45, code: 80, clouds: 80, bubbles: 70 }[type] || 120, mouse: false });
    pv.warm(type === 'fireworks' ? 3 : 1.5);
  };
  // Erst zeichnen, wenn die Vorschau wirklich ins Bild kommt
  const io = new IntersectionObserver((en) => {
    if (en.some((x) => x.isIntersecting)) { io.disconnect(); requestAnimationFrame(start); }
  });
  io.observe(btn);
  if (!reduced.matches) {
    const go = () => { start(); pv.play(); };
    const halt = () => pv?.stop();
    btn.addEventListener('pointerenter', go);
    btn.addEventListener('focus', go);
    btn.addEventListener('pointerleave', halt);
    btn.addEventListener('blur', halt);
  }
  return btn;
}

export function fxChooser() {
  const cur = () => settings().fx;
  const change = (patch) => updateSettings({ fx: patch });

  const grid = h('div', { class: 'fx-grid' },
    thumb('none', tr('Kein Effekt'), '∅'),
    Object.entries(EFFECTS).map(([id, d]) => thumb(id, tr(d.name))),
    thumb('weather', tr('Wie das Wetter'), '⛅'));

  const range = (label, key, min, max, step) => {
    const val = h('span', { class: 'ts-val' }, `${cur()[key]} %`);
    const input = h('input', { type: 'range', class: 'range', min, max, step, value: cur()[key] });
    input.addEventListener('input', () => { val.textContent = `${input.value} %`; change({ [key]: Number(input.value) }); });
    return h('label', { class: 'ts-row' }, h('span', {}, label), input, val);
  };
  const check = (label, key, after) => {
    const cb = h('input', { type: 'checkbox', checked: cur()[key] });
    cb.addEventListener('change', () => { change({ [key]: cb.checked }); after?.(); });
    return h('label', { class: 'check' }, cb, h('span', {}, label));
  };
  const color = (key) => {
    const input = h('input', { type: 'color', value: cur()[key], title: tr('Farbe') });
    input.addEventListener('input', () => change({ [key]: input.value }));
    return input;
  };

  const colors = h('div', { class: 'ts-row' }, h('span', {}, tr('Effektfarben')), h('div', { class: 'ts-colors' }, color('color'), color('color2')), h('span'));
  const noWeather = h('p', { class: 'muted small' }, tr('Dafür brauche ich deinen Ort: einmal das Wetter in der linken Leiste einrichten.'));
  const options = h('div', { class: 'fx-options' });
  const sync = () => {
    const fx = cur();
    grid.querySelectorAll('.fx-thumb').forEach((b) => {
      b.classList.toggle('active', b.dataset.fx === fx.type);
      b.setAttribute('aria-pressed', String(b.dataset.fx === fx.type));
    });
    options.hidden = fx.type === 'none';
    colors.hidden = fx.autoColor;
    noWeather.hidden = fx.type !== 'weather' || !!get('weather')?.data;
  };
  options.append(
    range(tr('Menge'), 'amount', 20, 200, 10),
    range(tr('Tempo'), 'speed', 20, 250, 10),
    range(tr('Größe'), 'size', 50, 200, 10),
    range(tr('Deckkraft'), 'opacity', 10, 100, 5),
    check(tr('Effektfarben automatisch'), 'autoColor', sync),
    colors,
    check(tr('Reagiert auf die Maus'), 'mouse'),
    check(tr('Strom sparen (30 Bilder pro Sekunde)'), 'eco'));

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.fx-thumb');
    if (!b) return;
    change({ type: b.dataset.fx });
    sync();
  });
  sync();
  return h('div', { class: 'fx-chooser' },
    grid,
    reduced.matches ? h('p', { class: 'muted small' }, tr('Dein System ist auf „weniger Bewegung“ gestellt – Effekte werden deshalb als Standbild gezeigt.')) : '',
    noWeather,
    options,
    check(tr('Funken am Mauszeiger'), 'trail'));
}
