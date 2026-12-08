import { get, set } from './store.js';
import { api, h, $, $$, uid, hostOf, faviconFor, looksLikeUrl, normalizeUrl, downscale, toast, setMarkup } from './util.js';
import { ICONS } from './icons.js';
import { POPULAR } from './sites.js';
import { fetchGlyph, paintFace, tileFromSite, tileFromUrl, siteForUrl, nameFromUrl, addTile } from './tiles.js';
import { tr } from './i18n.js';

const panel = () => $('#add-panel');
const body = () => $('#add-body');
let currentTab = 'popular';
let editing = null;

export function isAddOpen() {
  return panel().classList.contains('open');
}

export function openAdd(tab = 'popular', tile = null) {
  editing = tile;
  currentTab = tab;
  panel().classList.add('open');
  panel().setAttribute('aria-hidden', 'false');
  document.body.classList.add('add-open');
  render();
}

export function closeAdd() {
  panel().classList.remove('open');
  panel().setAttribute('aria-hidden', 'true');
  document.body.classList.remove('add-open');
  editing = null;
}

function render() {
  $$('#add-panel .seg button').forEach((b) => b.classList.toggle('active', b.dataset.tab === currentTab));
  const el = body();
  el.textContent = '';
  el.scrollTop = 0;
  if (currentTab === 'popular') renderPopular(el);
  else if (currentTab === 'custom') renderCustom(el);
  else renderFirefox(el);
}

const isAdded = (url) => (get('tiles') || []).some((t) => hostOf(t.url) === hostOf(url));

/* ---------- Beliebt ---------- */

function siteCard(site) {
  const face = h('div');
  paintFace(face, { name: site.name, url: site.url, bg: site.bg, icon: null });
  if (site.si) {
    fetchGlyph(site.si, site.fg || '#fff').then((g) =>
      paintFace(face, { name: site.name, url: site.url, bg: site.bg, icon: g || faviconFor(site.url), zoom: g ? 55 : 50 }));
  } else {
    paintFace(face, { name: site.name, url: site.url, bg: site.bg, icon: faviconFor(site.url), zoom: 50 });
  }
  const added = isAdded(site.url);
  const btn = h('button', { class: 'card-add', disabled: added }, added ? tr('✓ Hinzugefügt') : tr('+ Hinzufügen'));
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = '…';
    const tile = site.si ? await tileFromSite(site) : await tileFromUrl(site.url, site.name);
    if (!site.si) { tile.name = site.name; tile.bg = site.bg; }
    await addTile(tile);
    btn.textContent = tr('✓ Hinzugefügt');
    toast(tr('„{name}“ hinzugefügt', { name: site.name }));
  });
  return h('div', { class: 'card' },
    face,
    h('strong', { class: 'card-name' }, site.name),
    h('span', { class: 'card-host' }, hostOf(site.url)),
    btn);
}

function renderPopular(el) {
  const input = h('input', { class: 'field', type: 'search', placeholder: tr('Seitenname oder Adresse eingeben'), 'aria-label': tr('Seite suchen') });
  const heading = h('p', { class: 'section-label center' }, tr('Beliebt'));
  const grid = h('div', { class: 'card-grid' });
  const fill = () => {
    const term = input.value.trim().toLowerCase();
    const list = POPULAR.filter((s) => !term || s.name.toLowerCase().includes(term) || hostOf(s.url).includes(term));
    grid.textContent = '';
    heading.textContent = term ? tr('Ergebnisse') : tr('Beliebt');
    if (term && looksLikeUrl(term)) {
      const url = normalizeUrl(term);
      if (!list.some((s) => hostOf(s.url) === hostOf(url))) {
        grid.append(siteCard({ name: nameFromUrl(url), url, bg: '#ffffff' }));
      }
    }
    list.forEach((s) => grid.append(siteCard(s)));
    if (!grid.children.length) {
      grid.append(h('p', { class: 'muted span-all' }, tr('Nichts gefunden. Gib eine Adresse ein (z. B. spiegel.de) oder nutze den Reiter „Eigene“.')));
    }
  };
  input.addEventListener('input', fill);
  el.append(h('div', { class: 'search-row' }, input, h('span', { class: 'search-row-icon', html: ICONS.search })), heading, grid);
  fill();
  setTimeout(() => input.focus(), 50);
}

/* ---------- Eigene ---------- */

function renderCustom(el) {
  const draft = editing
    ? { ...editing }
    : { id: uid(), name: '', url: '', bg: '#ffffff', icon: null, zoom: 100 };
  let iconTouched = !!editing;

  const preview = h('div', { class: 'custom-preview' });
  const update = () => paintFace(preview, draft);

  const urlIn = h('input', { class: 'field', type: 'text', placeholder: tr('Adresse der Seite (z. B. spiegel.de)'), value: draft.url, required: true });
  const nameIn = h('input', { class: 'field', type: 'text', placeholder: tr('Name (kurz und knackig)'), value: draft.name, maxlength: 30 });
  const iconUrlIn = h('input', { class: 'field small', type: 'text', placeholder: tr('Bild per direkter URL'), value: draft.icon && !draft.icon.startsWith('data:') ? draft.icon : '' });
  const fileIn = h('input', { type: 'file', accept: 'image/*', class: 'file-input' });
  const colorIn = h('input', { type: 'color', value: /^#[\da-f]{6}$/i.test(draft.bg) ? draft.bg : '#ffffff', title: tr('Hintergrundfarbe') });
  const zoomIn = h('input', { type: 'range', min: 20, max: 200, value: draft.zoom ?? 100, class: 'range' });
  const frameCb = h('input', { type: 'checkbox', checked: !!draft.frame });
  const frameIn = h('input', { type: 'color', value: draft.frame || '#22d3ee', title: tr('Rahmenfarbe dieser Kachel') });
  const syncFrame = () => { draft.frame = frameCb.checked ? frameIn.value : null; };
  frameCb.addEventListener('change', syncFrame);
  frameIn.addEventListener('input', () => { frameCb.checked = true; syncFrame(); });
  const zoomVal = h('span', { class: 'zoom-label' }, `[ Zoom ${draft.zoom ?? 100}% ]`);

  async function autoIcon() {
    if (!draft.url) return;
    const known = siteForUrl(draft.url);
    if (known?.si) {
      const g = await fetchGlyph(known.si, known.fg || '#fff');
      if (g) { Object.assign(draft, { icon: g, bg: known.bg, zoom: 55 }); }
    } else {
      Object.assign(draft, { icon: faviconFor(draft.url), bg: known?.bg || '#ffffff', zoom: 50 });
    }
    colorIn.value = draft.bg;
    zoomIn.value = draft.zoom;
    zoomVal.textContent = `[ Zoom ${draft.zoom}% ]`;
    iconUrlIn.value = '';
    update();
  }

  urlIn.addEventListener('change', async () => {
    if (!urlIn.value.trim()) return;
    draft.url = normalizeUrl(urlIn.value);
    if (!nameIn.value.trim()) {
      draft.name = siteForUrl(draft.url)?.name || nameFromUrl(draft.url);
      nameIn.value = draft.name;
    }
    if (!iconTouched) await autoIcon();
    update();
  });
  nameIn.addEventListener('input', () => { draft.name = nameIn.value; update(); });
  iconUrlIn.addEventListener('change', () => {
    const v = iconUrlIn.value.trim();
    iconTouched = true;
    draft.icon = v || null;
    if (v) { draft.zoom = 100; zoomIn.value = 100; zoomVal.textContent = '[ Zoom 100% ]'; }
    update();
  });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    if (!f) return;
    iconTouched = true;
    draft.icon = await downscale(f, 256, 'image/png');
    draft.zoom = 100;
    zoomIn.value = 100;
    zoomVal.textContent = '[ Zoom 100% ]';
    iconUrlIn.value = '';
    update();
  });
  colorIn.addEventListener('input', () => { draft.bg = colorIn.value; update(); });
  zoomIn.addEventListener('input', () => { draft.zoom = +zoomIn.value; zoomVal.textContent = `[ Zoom ${draft.zoom}% ]`; update(); });

  const form = h('form', { class: 'custom-card' },
    urlIn, nameIn,
    h('div', { class: 'custom-row' },
      preview,
      h('div', { class: 'custom-side' },
        h('span', { class: 'label' }, tr('Symbol:')),
        iconUrlIn,
        h('label', { class: 'btn btn-small file-btn' }, tr('Datei wählen…'), fileIn),
        h('div', { class: 'color-row' }, colorIn, h('span', {}, tr('Hintergrund'))),
        h('label', { class: 'color-row' }, frameCb, frameIn, h('span', {}, tr('Eigene Rahmenfarbe'))),
        h('button', { type: 'button', class: 'link-btn', onclick: () => { iconTouched = false; autoIcon(); } }, tr('Symbol automatisch')))),
    h('div', { class: 'zoom-row' }, zoomIn, zoomVal),
    h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, editing ? tr('Speichern') : tr('App hinzufügen')),
    editing && h('button', { type: 'button', class: 'btn btn-block', onclick: closeAdd }, tr('Abbrechen')));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = urlIn.value.trim();
    if (!raw) { urlIn.focus(); return; }
    draft.url = normalizeUrl(raw);
    try { new URL(draft.url); } catch { toast(tr('Ungültige Adresse')); return; }
    draft.name = nameIn.value.trim() || nameFromUrl(draft.url);
    if (!iconTouched && !draft.icon) await autoIcon();
    const tiles = get('tiles') || [];
    if (editing) {
      await set('tiles', tiles.map((t) => (t.id === draft.id ? draft : t)));
      toast(tr('Gespeichert'));
      closeAdd();
    } else {
      await addTile({ ...draft });
      toast(tr('„{name}“ hinzugefügt', { name: draft.name }));
      openAdd('custom');
    }
  });

  el.append(form);
  update();
  setTimeout(() => (editing ? nameIn : urlIn).focus(), 50);
}

/* ---------- Firefox (meistbesuchte Seiten) ---------- */

async function renderFirefox(el) {
  el.append(h('p', { class: 'section-label center' }, tr('Meistbesucht in Firefox')));
  if (!api.topSites?.get) {
    el.append(h('p', { class: 'muted' }, tr('Nur in Firefox verfügbar.')));
    return;
  }
  let sites = [];
  try {
    sites = await api.topSites.get({ limit: 40, includeFavicon: true, onePerDomain: true, newtab: false });
  } catch (e) {
    console.warn(e);
  }
  const list = h('div', { class: 'row-list' });
  sites.filter((s) => /^https?:/.test(s.url)).forEach((s) => {
    const added = isAdded(s.url);
    const btn = h('button', { class: 'card-add small', disabled: added }, added ? '✓' : tr('+ Hinzufügen'));
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const tile = await tileFromUrl(s.url, null, s.favicon);
      await addTile(tile);
      btn.textContent = '✓';
      toast(tr('„{name}“ hinzugefügt', { name: tile.name }));
    });
    const icon = h('img', { class: 'row-icon', src: s.favicon || faviconFor(s.url), alt: '' });
    icon.addEventListener('error', () => { icon.replaceWith(h('span', { class: 'row-icon', html: ICONS.globe })); }, { once: true });
    list.append(h('div', { class: 'row-item' },
      icon,
      h('div', { class: 'row-text' }, h('strong', {}, s.title || nameFromUrl(s.url)), h('span', {}, hostOf(s.url))),
      btn));
  });
  if (!list.children.length) list.append(h('p', { class: 'muted' }, tr('Noch keine besuchten Seiten.')));
  el.append(list);
}

export function initAddPanel() {
  const btn = $('#add-btn');
  setMarkup(btn, ICONS.plus);
  btn.addEventListener('click', (e) => { e.stopPropagation(); isAddOpen() ? closeAdd() : openAdd(); });
  $$('#add-panel .seg button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.tab !== 'custom') editing = null;
    currentTab = b.dataset.tab;
    render();
  }));
  document.addEventListener('semper:edit-tile', (e) => openAdd('custom', e.detail));
  document.addEventListener('semper:open-add', () => openAdd());
}
