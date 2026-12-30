// Kachel-Paare: Gedächtnisspiel mit den Symbolen der eigenen Kacheln.
import { get, settings } from '../store.js';
import { h } from '../util.js';
import { buildShape } from '../tiles.js';
import { applyStyleVars, applyTileVars } from '../tilestyle.js';
import { tr } from '../i18n.js';

const FILL = [
  ['▲', '#ef4444'], ['●', '#f59e0b'], ['■', '#22c55e'], ['★', '#3b82f6'], ['♥', '#ec4899'], ['♦', '#8b5cf6'],
  ['♣', '#14b8a6'], ['☾', '#6366f1'], ['☀', '#eab308'], ['♪', '#0ea5e9'], ['✿', '#d946ef'], ['✚', '#84cc16'],
];

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function create(g) {
  let round = 0, misses = 0, combo = 0, open = [], found = 0, pairs = 0, busy = false;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const hud = () => g.info(`${tr('Runde {n}', { n: round })} · ${tr('Fehlversuche übrig: {n}', { n: misses })}`);

  function deal() {
    round++;
    pairs = Math.min(12, 4 + round * 2);
    // ab der vollen Kartenzahl wird es über weniger Fehlversuche schwerer
    misses = Math.max(6, Math.round(pairs * 1.5) + 2 - Math.max(0, round - 4) * 2);
    found = 0;
    combo = 0;
    open = [];
    busy = false;
    const style = settings().tileStyle;
    const seen = new Set();
    const own = shuffle([...(get('tiles') || [])]).filter((t) => !seen.has(t.url) && seen.add(t.url)).map((t) => ({ tile: t }));
    const extra = shuffle(FILL.map(([sign, bg]) => ({ sign, bg })));
    const set = [...own, ...extra].slice(0, pairs);
    const grid = h('div', { class: 'gm-pairs' });
    grid.style.setProperty('--n', { 6: 4, 8: 4, 10: 5, 12: 6 }[pairs]);
    grid.dataset.rows = { 6: 3, 8: 4, 10: 4, 12: 4 }[pairs];
    shuffle([...set, ...set]).forEach((s, i) => {
      const name = s.tile?.name || s.sign;
      const face = s.tile ? h('span', { class: 'tile' }, buildShape(s.tile)) : h('span', { class: 'gm-sign', style: { background: s.bg } }, s.sign);
      if (s.tile) { applyStyleVars(face, { ...style, glow: 'off', hover: 'none', borderAnim: false }); applyTileVars(face, s.tile, style); }
      const label = tr('Karte {n}', { n: i + 1 });
      const card = h('button', { type: 'button', class: 'gm-pair', 'aria-label': label },
        h('span', { class: 'gm-flip' }, h('span', { class: 'gm-back' }), h('span', { class: 'gm-front' }, face)));
      card.addEventListener('click', () => flip(card, s, name, label));
      grid.append(card);
    });
    g.board.replaceChildren(grid);
    hud();
  }

  function flip(card, s, name, label) {
    if (busy || card.classList.contains('up')) return;
    card.classList.add('up');
    card.setAttribute('aria-label', `${label}: ${name}`);
    g.sfx('tick');
    open.push({ card, s, label });
    if (open.length < 2) return;
    const [a, b] = open;
    open = [];
    if (a.s === b.s) {
      combo++;
      found++;
      g.add(10 * combo);
      g.sfx('pick');
      [a, b].forEach((o) => { o.card.classList.add('done'); });
      if (found === pairs) {
        busy = true;
        g.add(misses * 5);
        later(() => { g.sfx('win'); deal(); }, 1000);
      }
    } else {
      combo = 0;
      misses--;
      busy = true;
      later(() => {
        [a, b].forEach((o) => { o.card.classList.remove('up'); o.card.setAttribute('aria-label', o.label); });
        busy = false;
        if (misses <= 0) g.over();
      }, 850);
    }
    hud();
  }

  deal();
  return {
    update() {},
    draw() {},
    // wurde genau beim letzten Fehlversuch pausiert, endet die Runde beim Weiterspielen
    resume: () => { if (misses <= 0 && !busy) g.over(); },
    destroy: () => timers.forEach(clearTimeout),
  };
}
