import { api, h, $, faviconFor, hostOf } from './util.js';
import { ICONS } from './icons.js';
import { tr } from './i18n.js';

async function load() {
  const list = $('#recent-list');
  list.textContent = '';
  let items = [];
  try {
    items = await api.sessions.getRecentlyClosed({ maxResults: 25 });
  } catch (e) {
    console.warn(e);
  }
  let count = 0;
  for (const it of items) {
    if (count >= 12) break;
    if (it.tab) {
      const t = it.tab;
      if (!t.url || /^(moz-extension|about):/.test(t.url)) continue;
      const icon = h('img', { src: t.favIconUrl || faviconFor(t.url), alt: '' });
      icon.addEventListener('error', () => icon.replaceWith(h('span', { class: 'mi-icon', html: ICONS.globe })), { once: true });
      list.append(h('button', {
        class: 'menu-item', title: t.url,
        onclick: () => api.sessions.restore(t.sessionId),
      }, icon, h('span', {}, t.title || hostOf(t.url))));
      count++;
    } else if (it.window) {
      const n = it.window.tabs?.length || 0;
      list.append(h('button', {
        class: 'menu-item',
        onclick: () => api.sessions.restore(it.window.sessionId),
      }, h('span', { class: 'mi-icon', html: ICONS.folder }), h('span', {}, tr(n === 1 ? 'Fenster mit {n} Tab' : 'Fenster mit {n} Tabs', { n }))));
      count++;
    }
  }
  if (!count) list.append(h('p', { class: 'menu-empty' }, tr('Keine kürzlich geschlossenen Tabs')));
}

export function initRecent() {
  const wrap = $('#recent');
  if (!api.sessions?.getRecentlyClosed) { wrap.remove(); return; }
  const list = $('#recent-list');
  const btn = $('#recent-btn');
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (list.hidden) await load();
    list.hidden = !list.hidden;
  });
  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) list.hidden = true; });
  api.sessions.onChanged?.addListener(() => { if (!list.hidden) load(); });
}
