import { api } from './util.js';
import { DEFAULT_TILE_STYLE } from './tilestyle.js';
import { DEFAULT_CLOCK } from './clockstyle.js';
import { DEFAULT_FX } from './effects.js';
import { tr } from './i18n.js';

export const DEFAULT_SETTINGS = {
  language: 'auto',
  timeFormat: '24h',
  showSeconds: false,
  tempUnit: 'C',
  fetchInterval: 15,
  openAppTab: 'current',
  darkerAtNight: false,
  tileSize: 'm',
  bgFit: 'cover',
  bgShadow: true,
  bgFade: true,
  bgDaily: false,
  searchEngine: 'default',
  notifyReminders: true,
  timerSound: true,
  focusMode: false,
  tileStyle: DEFAULT_TILE_STYLE,
  clock: DEFAULT_CLOCK,
  fx: DEFAULT_FX,
  show: {
    help: true,
    review: true,
    bookmarks: true,
    notifications: true,
    notes: true,
    weather: true,
    focus: true,
    wallpapers: true,
    datetime: true,
    recent: true,
    dailyTodo: true,
    search: true,
    style: true,
    games: true,
  },
};

const DEFAULTS = {
  settings: DEFAULT_SETTINGS,
  tiles: null,
  notes: '',
  todos: { date: '', items: [] },
  reminders: [],
  bg: null,
  clockFont: null,
  games: { sound: true, scores: {} },
  weather: null,
  timer: null,
};

// Der laufende Fokus-Timer ist nur ein Momentzustand und gehört nicht in die Sicherung.
export const BACKUP_KEYS = Object.keys(DEFAULTS).filter((k) => k !== 'timer');

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const VALID = {
  settings: isObj,
  tiles: (v) => v === null || Array.isArray(v),
  notes: (v) => typeof v === 'string',
  todos: (v) => isObj(v) && Array.isArray(v.items),
  reminders: (v) => Array.isArray(v),
  bg: (v) => v === null || isObj(v),
  weather: (v) => v === null || isObj(v),
  games: (v) => isObj(v) && isObj(v.scores),
  clockFont: (v) => v === null || (isObj(v) && typeof v.data === 'string'),
};

const state = {};
const listeners = new Map();

function mergeSettings(s) {
  return {
    ...DEFAULT_SETTINGS,
    ...(s || {}),
    show: { ...DEFAULT_SETTINGS.show, ...(s?.show || {}) },
    tileStyle: { ...DEFAULT_TILE_STYLE, ...(s?.tileStyle || {}) },
    clock: {
      ...DEFAULT_CLOCK,
      // ältere Version: nur „clockStyle“ (Kontur/Gefüllt)
      ...(!s?.clock && s?.clockStyle === 'solid' ? { style: 'solid', weight: 200, preset: 'custom' } : {}),
      ...(s?.clock || {}),
    },
    fx: { ...DEFAULT_FX, ...(s?.fx || {}) },
  };
}

function normalize(key, value) {
  if (key === 'settings') return mergeSettings(value);
  return value ?? structuredClone(DEFAULTS[key]);
}

export async function initStore() {
  const all = await api.storage.local.get(null);
  for (const k of Object.keys(DEFAULTS)) state[k] = normalize(k, all[k]);
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const [k, { newValue }] of Object.entries(changes)) {
      if (!(k in DEFAULTS)) continue;
      const next = normalize(k, newValue);
      // eigene Schreibvorgänge ignorieren, nur Änderungen aus anderen Tabs übernehmen
      if (JSON.stringify(next) === JSON.stringify(state[k])) continue;
      state[k] = next;
      emit(k);
    }
  });
  return all;
}

export const get = (key) => state[key];
export const settings = () => state.settings;

export async function set(key, value) {
  state[key] = normalize(key, value);
  emit(key);
  try {
    await api.storage.local.set({ [key]: state[key] });
  } catch (e) {
    console.error('Speichern fehlgeschlagen', key, e);
  }
}

export function updateSettings(patch) {
  const s = state.settings;
  return set('settings', {
    ...s,
    ...patch,
    show: { ...s.show, ...(patch.show || {}) },
    tileStyle: { ...s.tileStyle, ...(patch.tileStyle || {}) },
    clock: { ...s.clock, ...(patch.clock || {}) },
    fx: { ...s.fx, ...(patch.fx || {}) },
  });
}

export function on(key, fn) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
}

function emit(key) {
  listeners.get(key)?.forEach((fn) => {
    try { fn(state[key]); } catch (e) { console.error(e); }
  });
}

export async function exportAll() {
  const all = await api.storage.local.get(BACKUP_KEYS);
  return { app: 'semper-new-tab', version: 1, exported: new Date().toISOString(), data: all };
}

export async function importAll(json) {
  if (!json || json.app !== 'semper-new-tab' || typeof json.data !== 'object') {
    throw new Error(tr('Keine gültige Semper-Sicherung'));
  }
  // erst alles prüfen, dann schreiben – eine kaputte Datei ändert nichts
  const data = {};
  const missing = [];
  for (const k of BACKUP_KEYS) {
    if (!(k in json.data) || json.data[k] === undefined) { missing.push(k); continue; }
    if (!VALID[k](json.data[k])) throw new Error(tr('Die Sicherung ist beschädigt ({key}).', { key: k }));
    data[k] = json.data[k];
  }
  await api.storage.local.set(data);
  // Was nicht in der Sicherung steht, war damals leer bzw. Standard → zurücksetzen
  if (missing.length) await api.storage.local.remove(missing);
  for (const k of BACKUP_KEYS) { state[k] = normalize(k, data[k]); emit(k); }
}
