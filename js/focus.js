import { get, set, on, settings, updateSettings } from './store.js';
import { api, h, $, uid, todayKey, toast } from './util.js';
import { ICONS } from './icons.js';
import { greeting } from './clock.js';
import { closePanel } from './panel.js';
import { closeAdd } from './addpanel.js';
import { tr } from './i18n.js';

/* ---------- Fokusmodus ---------- */

function applyFocus() {
  const on_ = settings().focusMode;
  document.body.classList.toggle('focus', on_);
  $('#focus-view').hidden = !on_;
  $('#tb-focus').classList.toggle('active', on_);
  $('#tb-focus').title = on_ ? tr('Fokusmodus beenden') : tr('Fokusmodus');
  $('#focus-greeting').textContent = greeting();
  if (on_) { closePanel(); closeAdd(); }
}

export function toggleFocus() {
  updateSettings({ focusMode: !settings().focusMode });
}

/* ---------- Tagesaufgaben ---------- */

function todos() {
  const t = get('todos');
  if (t.date === todayKey()) return t;
  // neuer Tag: unerledigte Aufgaben mitnehmen, erledigte verwerfen
  const fresh = { date: todayKey(), items: (t.items || []).filter((i) => !i.done) };
  set('todos', fresh);
  return fresh;
}

const saveItems = (items) => set('todos', { date: todayKey(), items });

function renderTodos() {
  const list = $('#todo-list');
  const { items } = todos();
  list.textContent = '';
  for (const it of items) {
    const cb = h('input', { type: 'checkbox', checked: it.done });
    cb.addEventListener('change', () => saveItems(todos().items.map((x) => (x.id === it.id ? { ...x, done: cb.checked } : x))));
    list.append(h('li', { class: it.done ? 'done' : '' },
      h('label', {}, cb, h('span', {}, it.text)),
      h('button', { class: 'icon-btn', title: tr('Entfernen'), html: ICONS.close, onclick: () => saveItems(todos().items.filter((x) => x.id !== it.id)) })));
  }
  $('#todo-clear').hidden = !items.some((i) => i.done);
}

/* ---------- Timer ---------- */

let tickTimer = null;

function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
  } catch { /* kein Audio */ }
}

function paintTimer() {
  const t = get('timer');
  const disp = $('#timer-display');
  const stop = $('#timer-stop');
  clearTimeout(tickTimer);
  if (!t) {
    disp.classList.remove('running');
    disp.textContent = tr('Timer');
    stop.hidden = true;
    return;
  }
  const left = Math.max(0, t.end - Date.now());
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  disp.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  disp.classList.add('running');
  stop.hidden = false;
  if (left <= 0) {
    if (!document.hidden && Date.now() - t.end < 5000) {
      if (settings().timerSound) beep();
      toast(t.label === 'Pause' ? tr('Pause vorbei – weiter geht’s!') : tr('Fokuszeit vorbei – Zeit für eine Pause!'));
    }
    set('timer', null);
    return;
  }
  tickTimer = setTimeout(paintTimer, 1000 - (Date.now() % 1000) + 5);
}

function startTimer(min) {
  const end = Date.now() + min * 60000;
  set('timer', { end, label: min <= 10 ? 'Pause' : 'Fokus' });
  api.alarms?.create('focus-timer', { when: end });
}

function stopTimer() {
  set('timer', null);
  api.alarms?.clear('focus-timer');
}

export function initFocus() {
  $('#tb-focus').addEventListener('click', toggleFocus);
  $('#todo-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#todo-input');
    const text = input.value.trim();
    if (!text) return;
    saveItems([...todos().items, { id: uid(), text, done: false }]);
    input.value = '';
  });
  $('#todo-clear').addEventListener('click', () => saveItems(todos().items.filter((i) => !i.done)));
  document.querySelectorAll('#focus-timer [data-min]').forEach((b) =>
    b.addEventListener('click', () => startTimer(Number(b.dataset.min))));
  $('#timer-stop').addEventListener('click', stopTimer);

  applyFocus();
  renderTodos();
  paintTimer();
  on('settings', applyFocus);
  on('todos', renderTodos);
  on('timer', paintTimer);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderTodos(); paintTimer(); } });
}
