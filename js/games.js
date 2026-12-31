// Spiele: Panel mit der Auswahl und der gemeinsame Rahmen (Start, Pause, Ton, Rekorde).
// Jedes Spiel liegt in js/games/ und wird erst beim Öffnen geladen.
import { get, set, on } from './store.js';
import { h, $, setMarkup } from './util.js';
import { ICONS } from './icons.js';
import { registerPanel, refreshPanel, closePanel } from './panel.js';
import { closeAdd } from './addpanel.js';
import { pauseFx } from './fx.js';
import { hexRgb } from './effects.js';
import { tr } from './i18n.js';

const W = 960;
const H = 600;
const TAU = Math.PI * 2;

const art = (body) => `<svg viewBox="0 0 96 60" aria-hidden="true">${body}</svg>`;

const GAMES = [
  {
    id: 'pilot', name: 'Sternenpilot', load: () => import('./games/pilot.js'),
    text: 'Weiche Felsbrocken und Drohnen aus, schieß dir den Weg frei und sammle Verstärkungen.',
    keys: 'Maus oder Pfeiltasten/WASD: fliegen · geschossen wird von selbst',
    art: art('<rect width="96" height="60" fill="#0b1026"/><g fill="#fff"><circle cx="12" cy="10" r=".9"/><circle cx="30" cy="22" r=".7"/><circle cx="83" cy="30" r=".9"/><circle cx="60" cy="8" r=".7"/><circle cx="20" cy="46" r=".7"/></g><path d="M48 33l8 17-8-4-8 4z" fill="#38bdf8"/><path d="M48 28v-7M48 16v-5" stroke="#fde047" stroke-width="2" stroke-linecap="round"/><path d="M66 9l9 1 4 8-6 7-9-2-3-8z" fill="#64748b"/><path d="M20 27l6-3 6 4-2 7-8 1z" fill="#475569"/>'),
  },
  {
    id: 'snake', name: 'Neon-Schlange', load: () => import('./games/snake.js'),
    text: 'Friss Lichter und werde länger. Durch den Rand kommst du auf die andere Seite, Felsen dagegen beenden die Runde.',
    keys: 'Pfeiltasten/WASD oder mit der Maus in eine Richtung klicken',
    art: art('<rect width="96" height="60" fill="#07130f"/><path d="M16 44h22V24h22v12" fill="none" stroke="#34d399" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="58.5" cy="36" r="1.2" fill="#07130f"/><circle cx="61.5" cy="36" r="1.2" fill="#07130f"/><circle cx="78" cy="18" r="5" fill="#f472b6"/>'),
  },
  {
    id: 'crystals', name: 'Kristallbrecher', load: () => import('./games/crystals.js'),
    text: 'Zerlege Wabenfelder aus Kristallen. Je mehr Treffer ohne Bodenkontakt, desto höher der Bonus.',
    keys: 'Maus oder Pfeiltasten: Schild bewegen · Klick/Leertaste: Kugel starten',
    art: art('<rect width="96" height="60" fill="#160b26"/><g stroke="#160b26" stroke-width="1.5"><path d="M24 6l7 4v8l-7 4-7-4v-8z" fill="#f472b6"/><path d="M40 6l7 4v8l-7 4-7-4v-8z" fill="#a78bfa"/><path d="M56 6l7 4v8l-7 4-7-4v-8z" fill="#60a5fa"/><path d="M72 6l7 4v8l-7 4-7-4v-8z" fill="#34d399"/><path d="M48 19l7 4v8l-7 4-7-4v-8z" fill="#fbbf24"/></g><circle cx="58" cy="42" r="3" fill="#fff"/><rect x="38" y="51" width="26" height="4" rx="2" fill="#e2e8f0"/>'),
  },
  {
    id: 'orbit', name: 'Orbitwechsel', load: () => import('./games/orbit.js'),
    text: 'Ein Knopf, zwei Bahnen: Wechsle im richtigen Moment die Umlaufbahn und weiche den Splittern aus.',
    keys: 'Leertaste oder Klick: Bahn wechseln',
    art: art('<rect width="96" height="60" fill="#0c0f1f"/><g fill="none" stroke="#334155" stroke-width="1.5"><circle cx="48" cy="30" r="15"/><circle cx="48" cy="30" r="24"/></g><circle cx="48" cy="30" r="6" fill="#fb923c"/><circle cx="63" cy="30" r="3.5" fill="#7dd3fc"/><path d="M48 2l4 7h-8z" fill="#f87171"/><circle cx="31" cy="47" r="2.5" fill="#fde047"/>'),
  },
  {
    id: 'pairs', name: 'Kachel-Paare', load: () => import('./games/pairs.js'), dom: true,
    text: 'Finde die Paare – mit den Symbolen deiner eigenen Kacheln. Jede Runde kommen Karten dazu.',
    keys: 'Klick oder Tab + Eingabetaste: Karte umdrehen',
    art: art('<rect width="96" height="60" fill="#1b1a2e"/><g><rect x="14" y="9" width="19" height="19" rx="4" fill="#6366f1"/><rect x="39" y="9" width="19" height="19" rx="4" fill="#312e5a"/><rect x="64" y="9" width="19" height="19" rx="4" fill="#312e5a"/><rect x="14" y="33" width="19" height="19" rx="4" fill="#312e5a"/><rect x="39" y="33" width="19" height="19" rx="4" fill="#6366f1"/><rect x="64" y="33" width="19" height="19" rx="4" fill="#312e5a"/></g><g fill="#fff"><circle cx="23.5" cy="18.5" r="4.5"/><circle cx="48.5" cy="42.5" r="4.5"/></g>'),
  },
];

const store = () => get('games');
const best = (id) => store().scores[id] || 0;

/* ---------- Ton ---------- */

let audio = null;
// [Startfrequenz, Endfrequenz, Dauer, Wellenform, Lautstärke]
const SOUNDS = {
  shoot: [720, 380, 0.06, 'square', 0.018],
  hit: [240, 120, 0.09, 'triangle', 0.12],
  boom: [160, 40, 0.28, 'sawtooth', 0.09],
  pick: [520, 1040, 0.12, 'sine', 0.13],
  power: [380, 1320, 0.3, 'triangle', 0.13],
  bounce: [440, 460, 0.04, 'sine', 0.09],
  tick: [600, 500, 0.04, 'triangle', 0.07],
  bad: [300, 90, 0.25, 'square', 0.05],
  over: [420, 70, 0.7, 'sawtooth', 0.08],
  win: [520, 1560, 0.45, 'sine', 0.13],
};

function sfx(name) {
  const s = SOUNDS[name];
  if (!s || !store().sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const [from, to, len, type, vol] = s;
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  } catch { /* kein Ton verfügbar */ }
}

// Leuchten einmal je Farbe vorzeichnen statt in jedem Bild neue Verläufe anzulegen
const halos = new Map();
function halo(color) {
  let c = halos.get(color);
  if (!c) {
    c = h('canvas', { width: 128, height: 128 });
    const g = c.getContext('2d');
    const rgb = hexRgb(color).join(',');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    halos.set(color, c);
  }
  return c;
}

/* ---------- Spielrahmen ---------- */

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'fire', Enter: 'fire', NumpadEnter: 'fire',
};

let session = null;

async function openGame(def) {
  if (session) return;
  const lock = {};
  session = lock;
  let mod;
  try {
    mod = await def.load();
  } catch (e) {
    console.error(e);
    session = null;
    return;
  }
  closePanel();
  closeAdd();
  document.activeElement?.blur();
  pauseFx(true);

  let state = 'ready'; // ready → run ⇄ pause → over
  let score = 0;
  let game = null;
  let raf = 0;
  let last = 0;
  let shake = 0;
  let bits = [];
  let texts = [];
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Aufbau */
  const scoreEl = h('strong', {}, '0');
  const bestEl = h('strong', {}, String(best(def.id)));
  const infoEl = h('span', { class: 'gm-info' });
  const icon = (svg, title, fn) => h('button', { type: 'button', class: 'gm-btn', title, 'aria-label': title, html: svg, onclick: fn });
  const pauseBtn = icon(ICONS.pause, tr('Pause (P)'), () => (state === 'run' ? pause() : state === 'pause' && resume()));
  const soundBtn = icon(store().sound ? ICONS.sound : ICONS.mute, tr('Ton an/aus (M)'), toggleSound);
  const canvas = def.dom ? null : h('canvas', { class: 'gm-canvas' });
  const board = def.dom ? h('div', { class: 'gm-board' }) : null;
  const card = h('div', { class: 'gm-card' });
  const veil = h('div', { class: 'gm-veil' }, card);
  const stage = h('div', { class: 'gm-stage' }, canvas || board, veil);
  const root = h('div', { id: 'game', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr(def.name), tabindex: '-1' },
    h('div', { class: 'gm-box' },
      h('header', { class: 'gm-head' },
        h('h2', {}, tr(def.name)),
        infoEl,
        h('span', { class: 'gm-score' }, tr('Punkte'), ' ', scoreEl),
        h('span', { class: 'gm-score' }, tr('Rekord'), ' ', bestEl),
        soundBtn, pauseBtn,
        icon(ICONS.refresh, tr('Neu starten (R)'), () => start()),
        icon(ICONS.close, tr('Schließen'), close)),
      stage));
  // Seite dahinter ist währenddessen nicht bedienbar
  const behind = [...document.body.children].filter((n) => !n.inert && n.id !== 'toast' && n.tagName !== 'SCRIPT');
  behind.forEach((n) => { n.inert = true; });
  document.body.append(root);
  const ctx = canvas?.getContext('2d');

  /* Schnittstelle für die Spiele */
  const g = {
    W, H, sfx, keys: new Set(), pointer: { x: W / 2, y: H / 2, fresh: false }, board,
    add(n, x, y, color = '#fff') {
      score += n;
      scoreEl.textContent = String(score);
      if (x != null) g.say(`+${n}`, x, y, color);
    },
    info(t) { if (infoEl.textContent !== t) infoEl.textContent = t; },
    say(text, x, y, color = '#fff', size = 18) { texts.push({ text, x, y, color, size, l: 1 }); },
    burst(x, y, color, n = 14, v = 190) {
      for (let i = 0; i < n && bits.length < 500; i++) {
        const a = Math.random() * TAU, s = v * (0.25 + Math.random() * 0.75);
        bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, d: 1.2 + Math.random() * 1.6, r: 1.5 + Math.random() * 2.8, color });
      }
    },
    shake(n) { if (!quiet) shake = Math.max(shake, n); },
    over: finish,
    glow(x, y, r, color, a = 0.5) {
      const old = ctx.globalAlpha;
      ctx.globalAlpha = old * a;
      ctx.drawImage(halo(color), x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = old;
    },
  };

  function fit() {
    if (!canvas) return;
    const k = Math.min(devicePixelRatio || 1, 2) * (canvas.clientWidth / W || 1);
    canvas.width = Math.max(1, Math.round(W * k));
    canvas.height = Math.max(1, Math.round(H * k));
    paint();
  }

  function paint() {
    if (!ctx) return;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    game?.draw(ctx);
    ctx.restore();
    ctx.globalAlpha = 1;
    for (const b of bits) {
      ctx.globalAlpha = Math.max(0, b.l);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * b.l + 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.l * 1.6));
      ctx.fillStyle = t.color;
      ctx.font = `700 ${t.size}px system-ui, sans-serif`;
      ctx.fillText(t.text, t.x, t.y - (1 - t.l) * 34);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    // Der erste Zeitstempel kann in Firefox knapp vor performance.now() liegen → nie negativ
    const dt = Math.max(0, Math.min(0.04, (now - last) / 1000));
    last = now;
    if (state === 'run') game.update(dt);
    // Funken fliegen nach dem Ende noch kurz weiter
    if (state !== 'pause') {
      shake *= 1 - Math.min(1, dt * 9);
      bits = bits.filter((b) => { b.l -= b.d * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 2; b.vy *= 1 - dt * 2; return b.l > 0; });
      texts = texts.filter((t) => (t.l -= dt * 1.1) > 0);
    }
    paint();
    if (state !== 'run' && !(state === 'over' && (bits.length || texts.length))) stopLoop();
  }
  function startLoop() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  function show(title, lines, label, action) {
    const btn = h('button', { type: 'button', class: 'btn btn-primary gm-go', onclick: action }, label);
    card.replaceChildren(h('h3', {}, title), ...lines.map((l) => (l instanceof Node ? l : h('p', {}, l))), btn);
    veil.hidden = false;
    if (board) board.inert = true;
    pauseBtn.disabled = state !== 'pause';
    btn.focus({ preventScroll: true });
  }

  /** Rekord sichern – auch wenn mitten im Spiel geschlossen oder neu gestartet wird. */
  function keepBest() {
    if (score <= best(def.id)) return false;
    const s = store();
    set('games', { ...s, scores: { ...s.scores, [def.id]: score } });
    return true;
  }
  function prepare() {
    keepBest();
    score = 0;
    scoreEl.textContent = '0';
    bestEl.textContent = String(best(def.id));
    infoEl.textContent = '';
    bits = [];
    texts = [];
    shake = 0;
    g.keys.clear();
    g.pointer.fresh = false;
    game?.destroy?.();
    game = mod.create(g);
  }
  function start() {
    prepare();
    state = 'pause';
    resume();
  }
  function resume() {
    state = 'run';
    veil.hidden = true;
    pauseBtn.disabled = false;
    setMarkup(pauseBtn, ICONS.pause);
    if (board) board.inert = false;
    root.focus({ preventScroll: true });
    game.resume?.();
    startLoop();
  }
  function pause() {
    if (state !== 'run') return;
    state = 'pause';
    g.keys.clear();
    setMarkup(pauseBtn, ICONS.play);
    show(tr('Pause'), [tr(def.keys)], tr('Weiter'), resume);
  }
  function finish() {
    if (state !== 'run') return;
    state = 'over';
    const record = keepBest();
    sfx(record ? 'win' : 'over');
    if (record) bestEl.textContent = String(score);
    show(record ? tr('Neuer Rekord!') : tr('Vorbei!'),
      [h('p', { class: 'gm-big' }, String(score)), record ? tr('So viele Punkte hattest du noch nie.') : tr('Dein Rekord: {n}', { n: best(def.id) })],
      tr('Nochmal'), start);
    // kurz sperren, damit ein letzter Tastendruck nicht sofort neu startet
    const btn = card.querySelector('.gm-go');
    btn.disabled = true;
    setTimeout(() => { btn.disabled = false; if (state === 'over' && root.isConnected) btn.focus({ preventScroll: true }); }, 600);
  }
  function toggleSound() {
    set('games', { ...store(), sound: !store().sound });
    setMarkup(soundBtn, store().sound ? ICONS.sound : ICONS.mute);
    sfx('pick');
  }

  /* Eingaben: Tasten gehören dem Spiel, nicht der Seite oder der Firefox-Schnellsuche */
  function onKey(e) {
    const down = e.type === 'keydown';
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopPropagation();
    const code = KEYMAP[e.code];
    const onButton = document.activeElement?.tagName === 'BUTTON' && root.contains(document.activeElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      if (down && !e.repeat) state === 'run' ? pause() : close();
      return;
    }
    // Leertaste/Eingabe auf einem Knopf (Start, Karten) bedient den Knopf
    if (code === 'fire' && onButton) return;
    if (code || e.key === '/' || e.key === "'") e.preventDefault();
    if (down && !e.repeat) {
      const k = e.key.toLowerCase();
      if (k === 'p') { state === 'run' ? pause() : state === 'pause' && resume(); return; }
      if (k === 'm') { toggleSound(); return; }
      if (k === 'r' && state !== 'ready') { start(); return; }
    }
    if (!code) return;
    if (down) {
      if (!e.repeat && state === 'run') { g.pointer.fresh = false; game.press?.(code); }
      g.keys.add(code);
    } else g.keys.delete(code);
  }
  function toStage(e) {
    const r = canvas.getBoundingClientRect();
    g.pointer.x = Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W));
    g.pointer.y = Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H));
    g.pointer.fresh = true;
  }
  const onMove = (e) => { if (canvas && state === 'run') toStage(e); };
  const onDown = (e) => {
    if (!canvas || state !== 'run' || e.button > 0 || !stage.contains(e.target)) return;
    e.preventDefault();
    toStage(e);
    game.click?.(g.pointer.x, g.pointer.y);
  };
  const onAway = () => pause();
  const onVis = () => { if (document.hidden) pause(); };

  function close() {
    keepBest();
    stopLoop();
    game?.destroy?.();
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    removeEventListener('pointermove', onMove);
    removeEventListener('blur', onAway);
    removeEventListener('resize', fit);
    document.removeEventListener('visibilitychange', onVis);
    behind.forEach((n) => { n.inert = false; });
    root.remove();
    session = null;
    pauseFx(false);
    $('#tb-games')?.focus({ preventScroll: true });
  }

  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  addEventListener('pointermove', onMove);
  addEventListener('blur', onAway);
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', onVis);
  root.addEventListener('pointerdown', onDown);
  // Klicks im Spiel sollen keine Panels der Seite beeinflussen
  root.addEventListener('mousedown', (e) => e.stopPropagation());

  prepare();
  fit();
  show(tr(def.name), [tr(def.text), h('p', { class: 'gm-keys' }, tr(def.keys))], tr('Spielen'), start);
}

/* ---------- Panel ---------- */

function render(el) {
  for (const def of GAMES) {
    const top = best(def.id);
    el.append(h('button', { type: 'button', class: 'gm-item', 'data-game': def.id, onclick: () => openGame(def) },
      h('span', { class: 'gm-art', html: def.art }),
      h('span', { class: 'gm-desc' },
        h('strong', {}, tr(def.name)),
        h('small', {}, tr(def.text)),
        h('span', { class: 'gm-best' }, top ? tr('Rekord: {n}', { n: top }) : tr('Noch nicht gespielt')))));
  }
  const sound = h('input', { type: 'checkbox', checked: store().sound });
  sound.addEventListener('change', () => set('games', { ...store(), sound: sound.checked }));
  el.append(
    h('label', { class: 'check' }, sound, h('span', {}, tr('Töne in Spielen'))),
    h('p', { class: 'muted small' }, tr('P: Pause · R: neu starten · M: Ton · Esc: Pause bzw. schließen')));
  if (Object.keys(store().scores).length) {
    el.append(h('button', { class: 'link-btn', onclick: () => set('games', { ...store(), scores: {} }) }, tr('Rekorde zurücksetzen')));
  }
}

export function initGames() {
  registerPanel('games', { title: tr('Spiele'), render });
  on('games', () => refreshPanel('games'));
}
