import { initStore, settings, on } from './store.js';
import { $, $$, markup, setMarkup } from './util.js';
import { ICONS } from './icons.js';
import { initBackground, renderWallpaperPanel } from './wallpaper.js';
import { initFx } from './fx.js';
import { initGames } from './games.js';
import { initClock } from './clock.js';
import { initClockPanel } from './clockpanel.js';
import { initSearch } from './search.js';
import { initTiles, ensureDefaultTiles } from './tiles.js';
import { initAddPanel, isAddOpen, closeAdd } from './addpanel.js';
import { registerPanel, togglePanel, closePanel, currentPanel } from './panel.js';
import { initSettings } from './settings.js';
import { initWidgets } from './widgets.js';
import { initWeather } from './weather.js';
import { initFocus, toggleFocus } from './focus.js';
import { initRecent } from './recent.js';
import { initStylePanel } from './stylepanel.js';
import { setLang, resolveLang, tr, getLang } from './i18n.js';

const TOOLBAR_ICONS = {
  'tb-help': ICONS.help,
  'tb-about': ICONS.star,
  'tb-settings': ICONS.gear,
  'tb-bookmarks': ICONS.bookmark,
  'tb-reminders': ICONS.bell,
  'tb-notes': ICONS.notes,
  'tb-focus': ICONS.focus,
  'tb-wallpapers': ICONS.picture,
  'tb-games': ICONS.gamepad,
  'tb-style': ICONS.palette,
};

// Einstellung „show.x“ → Element
const VISIBILITY = {
  help: '#tb-help',
  review: '#tb-about',
  bookmarks: '#tb-bookmarks',
  notifications: '#tb-reminders',
  notes: '#tb-notes',
  weather: '#tb-weather',
  focus: '#tb-focus',
  wallpapers: '#tb-wallpapers',
  style: '#tb-style',
  games: '#tb-games',
  datetime: '#clock-wrap',
  recent: '#recent',
  dailyTodo: '#focus-todo',
  search: '#search',
};

/** Übersetzt die festen Texte aus newtab.html (Titel, Platzhalter, Beschriftungen). */
function translateStatic() {
  document.title = tr(document.title);
  for (const el of document.querySelectorAll('[title], [placeholder], [aria-label]')) {
    for (const a of ['title', 'placeholder', 'aria-label']) {
      if (el.hasAttribute(a)) el.setAttribute(a, tr(el.getAttribute(a)));
    }
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.nodeValue.trim();
    if (text) n.nodeValue = n.nodeValue.replace(text, tr(text));
  }
}

function applySettings() {
  const s = settings();
  for (const [key, sel] of Object.entries(VISIBILITY)) {
    const el = $(sel);
    if (el) el.hidden = !s.show[key];
  }
  document.body.dataset.tiles = s.tileSize;
}

function initToolbar() {
  for (const [id, svg] of Object.entries(TOOLBAR_ICONS)) $(`#${id}`).prepend(...markup(svg));
  $$('#toolbar [data-panel]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePanel(b.dataset.panel);
  }));
  setMarkup($('#side-close'), ICONS.close);
  $('#side-close').addEventListener('click', closePanel);
  registerPanel('wallpapers', { title: tr('Hintergründe'), render: renderWallpaperPanel });
}

function initGlobalEvents() {
  // Klick außerhalb schließt Panels
  document.addEventListener('mousedown', (e) => {
    const t = e.target;
    if ($('#toast').contains(t)) return;
    if (currentPanel() && !$('#side-panel').contains(t) && !$('#toolbar').contains(t) && !$('#clock').contains(t)) closePanel();
    if (isAddOpen() && !$('#add-panel').contains(t) && !$('#add-btn').contains(t) && !t.closest?.('.tile-act')) closeAdd();
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (e.key === 'Escape') {
      closePanel();
      closeAdd();
      $('#engine-menu').hidden = true;
      $('#recent-list') && ($('#recent-list').hidden = true);
      if (typing) document.activeElement.blur();
      return;
    }
    if (e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFocus(); return; }
    if (typing) return;
    if (e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
      const input = $('#search-input');
      if (!input.closest('[hidden]')) { e.preventDefault(); input.focus(); }
    }
  });
}

async function main() {
  await initStore();
  setLang(resolveLang(settings().language));
  translateStatic();
  // Sprachwechsel (auch aus einem anderen Tab) → Seite neu aufbauen
  on('settings', (s) => { if (resolveLang(s.language) !== getLang()) location.reload(); });
  initBackground();
  initFx();
  applySettings();
  on('settings', applySettings);
  initClock();
  initToolbar();
  initTiles();
  initAddPanel();
  initSettings();
  initStylePanel();
  initClockPanel();
  initWidgets();
  initWeather();
  initFocus();
  initGames();
  initRecent();
  initGlobalEvents();
  document.body.classList.remove('loading');
  await initSearch();
  ensureDefaultTiles();
}

main().catch((e) => {
  console.error(e);
  document.body.classList.remove('loading');
});
