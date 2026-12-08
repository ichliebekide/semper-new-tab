import { settings, updateSettings, on } from './store.js';
import { api, h, $, looksLikeUrl, normalizeUrl, go, setMarkup } from './util.js';
import { ICONS } from './icons.js';
import { tr } from './i18n.js';

export const AI_ENGINES = {
  'ai:claude': { name: 'Claude fragen', url: 'https://claude.ai/new?q=' },
  'ai:chatgpt': { name: 'ChatGPT fragen', url: 'https://chatgpt.com/?q=' },
  'ai:perplexity': { name: 'Perplexity fragen', url: 'https://www.perplexity.ai/search?q=' },
  'ai:mistral': { name: 'Le Chat (Mistral) fragen', url: 'https://chat.mistral.ai/chat?q=' },
};

let engines = [];

async function loadEngines() {
  if (!api.search?.get) return [];
  try { return await api.search.get(); } catch { return []; }
}

function currentEngineIcon() {
  const sel = settings().searchEngine;
  if (sel.startsWith('ai:')) return { html: ICONS.sparkle };
  const e = sel.startsWith('engine:')
    ? engines.find((x) => x.name === sel.slice(7))
    : engines.find((x) => x.isDefault);
  return e?.favIconUrl ? { src: e.favIconUrl, title: e.name } : { html: ICONS.globe };
}

function paintEngineButton() {
  const btn = $('#engine-btn');
  const ic = currentEngineIcon();
  btn.textContent = '';
  if (ic.src) btn.append(h('img', { src: ic.src, alt: '' }));
  else setMarkup(btn, ic.html);
  const sel = settings().searchEngine;
  btn.title = sel.startsWith('ai:') ? tr(AI_ENGINES[sel]?.name) : `${tr('Suchmaschine')}: ${ic.title || tr('Standard')}`;
}

function renderMenu() {
  const menu = $('#engine-menu');
  const sel = settings().searchEngine;
  menu.textContent = '';
  const item = (key, label, icon) => {
    const b = h('button', { type: 'button', class: 'menu-item' + (sel === key ? ' active' : '') });
    if (icon?.src) b.append(h('img', { src: icon.src, alt: '' }));
    else b.append(h('span', { class: 'mi-icon', html: icon?.html || ICONS.globe }));
    b.append(h('span', {}, label));
    b.addEventListener('click', () => { updateSettings({ searchEngine: key }); menu.hidden = true; $('#search-input').focus(); });
    menu.append(b);
  };
  const def = engines.find((e) => e.isDefault);
  item('default', `${tr('Standard')}${def ? ` (${def.name})` : ''}`, def?.favIconUrl ? { src: def.favIconUrl } : null);
  engines.filter((e) => !e.isDefault).forEach((e) => item(`engine:${e.name}`, e.name, e.favIconUrl ? { src: e.favIconUrl } : null));
  menu.append(h('div', { class: 'menu-sep' }, tr('KI')));
  Object.entries(AI_ENGINES).forEach(([k, v]) => item(k, tr(v.name), { html: ICONS.sparkle }));
}

async function runSearch(text) {
  const q = text.trim();
  if (!q) return;
  if (looksLikeUrl(q)) return go(normalizeUrl(q));
  const sel = settings().searchEngine;
  if (sel.startsWith('ai:') && AI_ENGINES[sel]) return go(AI_ENGINES[sel].url + encodeURIComponent(q));
  const engine = sel.startsWith('engine:') ? sel.slice(7) : undefined;
  try {
    if (!engine && api.search?.query) return await api.search.query({ text: q, disposition: 'CURRENT_TAB' });
    if (api.search?.search) {
      const tab = await api.tabs?.getCurrent?.();
      return await api.search.search({ query: q, engine, tabId: tab?.id });
    }
  } catch (e) {
    console.warn('Suche über Firefox fehlgeschlagen', e);
  }
  go('https://duckduckgo.com/?q=' + encodeURIComponent(q));
}

export async function initSearch() {
  const form = $('#search');
  const input = $('#search-input');
  const menu = $('#engine-menu');
  setMarkup($('#search-submit'), ICONS.search);
  engines = await loadEngines();
  paintEngineButton();
  on('settings', paintEngineButton);

  form.addEventListener('submit', (e) => { e.preventDefault(); runSearch(input.value); });
  $('#engine-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) renderMenu();
    menu.hidden = !menu.hidden;
  });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.hidden = true; });
}
