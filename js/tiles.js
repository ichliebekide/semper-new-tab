import { get, set, on, settings } from './store.js';
import { h, $, uid, hostOf, faviconFor, contrastColor, escapeCssUrl, toast, safeUrl } from './util.js';
import { ICONS } from './icons.js';
import { POPULAR, DEFAULT_TILE_NAMES } from './sites.js';
import { applyStyleVars, applyTileVars, enableTilt } from './tilestyle.js';
import { tr } from './i18n.js';

const SI_VERSION = '15.0.0';
const glyphCache = new Map();

/** Lädt ein einfarbiges Markensymbol von Simple Icons und färbt es ein. Ergebnis: Data-URL oder null. */
export function fetchGlyph(si, color = '#fff') {
  const [slug, ver = SI_VERSION] = si.split('@');
  const key = `${slug}@${ver}:${color}`;
  if (!glyphCache.has(key)) {
    glyphCache.set(key, fetch(`https://cdn.jsdelivr.net/npm/simple-icons@${encodeURIComponent(ver)}/icons/${encodeURIComponent(slug)}.svg`)
      .then((r) => (r.ok ? r.text() : null))
      .then((txt) => txt && txt.includes('<svg')
        ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt.replace('<svg ', `<svg fill="${color}" `))
        : null)
      .catch(() => null));
  }
  return glyphCache.get(key);
}

export function siteForUrl(url) {
  const host = hostOf(url);
  return host ? POPULAR.find((s) => hostOf(s.url) === host) : undefined;
}

export function nameFromUrl(url) {
  const host = hostOf(url);
  if (!host) return url;
  const parts = host.split('.');
  const main = parts.length > 2 && parts[parts.length - 2].length <= 3 ? parts[parts.length - 3] : parts[parts.length - 2] ?? parts[0];
  return main.charAt(0).toUpperCase() + main.slice(1);
}

/** Erzeugt eine fertige Kachel aus einem Eintrag der Beliebt-Liste. */
export async function tileFromSite(site, url = site.url) {
  const glyph = site.si ? await fetchGlyph(site.si, site.fg || '#fff') : null;
  return {
    id: uid(),
    name: site.name,
    url,
    bg: site.bg,
    icon: glyph || faviconFor(url),
    zoom: glyph ? 55 : 50,
  };
}

/** Kachel aus einer beliebigen Adresse (Bekannte Seiten bekommen ihr Markensymbol). */
export async function tileFromUrl(url, name, favicon) {
  const known = siteForUrl(url);
  if (known) return tileFromSite(known, url);
  return { id: uid(), name: name || nameFromUrl(url), url, bg: '#ffffff', icon: favicon || faviconFor(url), zoom: 50 };
}

export function initialOf(t) {
  return ((t.name || hostOf(t.url) || '?').trim().charAt(0) || '?').toUpperCase();
}

/** Zeichnet die Kachelfläche (Hintergrundfarbe + Symbol oder Anfangsbuchstabe). */
export function paintFace(el, t) {
  el.classList.add('tile-face');
  el.textContent = '';
  el.style.backgroundColor = t.bg || '#ffffff';
  const letter = () => {
    el.style.backgroundImage = 'none';
    el.textContent = '';
    el.append(h('span', { class: 'tile-letter', style: { color: contrastColor(t.bg || '#ffffff') } }, initialOf(t)));
  };
  if (!t.icon) return letter();
  el.style.backgroundImage = `url("${escapeCssUrl(t.icon)}")`;
  el.style.backgroundSize = `${t.zoom ?? 100}%`;
  if (!t.icon.startsWith('data:')) {
    const probe = new Image();
    probe.onerror = letter;
    probe.src = t.icon;
  }
}

/** Kachelkörper: Leuchten + Rahmen + Fläche + Glanz. */
export function buildShape(t) {
  const face = h('div');
  paintFace(face, t);
  return h('div', { class: 'tile-shape' },
    h('div', { class: 'tile-glow' }, h('div', { class: 'glow-in' })),
    h('div', { class: 'tile-frame' }, face, h('div', { class: 'tile-shine' })));
}

export async function addTile(tile) {
  await set('tiles', [...(get('tiles') || []), tile]);
}

export async function ensureDefaultTiles() {
  if (get('tiles') !== null) return;
  const sites = DEFAULT_TILE_NAMES.map((n) => POPULAR.find((s) => s.name === n)).filter(Boolean);
  const timeout = new Promise((r) => setTimeout(() => r(null), 4000));
  const tiles = await Promise.all(sites.map((s) => Promise.race([tileFromSite(s), timeout])
    .then((t) => t || { id: uid(), name: s.name, url: s.url, bg: s.bg, icon: null, zoom: 55 })));
  await set('tiles', tiles);
}

const root = () => $('#tiles');

function editTile(t) {
  document.dispatchEvent(new CustomEvent('semper:edit-tile', { detail: t }));
}

function deleteTile(t) {
  const before = get('tiles');
  set('tiles', before.filter((x) => x.id !== t.id));
  toast(tr('„{name}“ entfernt', { name: t.name }), { label: tr('Rückgängig'), run: () => set('tiles', before) });
}

export function renderTiles() {
  const el = root();
  const tiles = get('tiles') || [];
  const newTab = settings().openAppTab === 'new';
  const ts = settings().tileStyle;
  applyStyleVars(el, ts);
  el.textContent = '';
  tiles.forEach((t, i) => {
    const a = h('a', {
      class: 'tile', href: safeUrl(t.url), draggable: 'true', 'data-id': t.id, title: t.url,
      target: newTab ? '_blank' : null, rel: 'noopener',
    },
    buildShape(t),
    h('span', { class: 'tile-label' }, t.name),
    h('button', {
      class: 'tile-act tile-edit', title: tr('Bearbeiten'), 'aria-label': tr('{name} bearbeiten', { name: t.name }), html: ICONS.pencil,
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); editTile(t); },
    }),
    h('button', {
      class: 'tile-act tile-del', title: tr('Entfernen'), 'aria-label': tr('{name} entfernen', { name: t.name }), html: ICONS.close,
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); deleteTile(t); },
    }));
    applyTileVars(a, t, ts);
    a.style.setProperty('--i', i);
    el.append(a);
  });
  if (!tiles.length) {
    el.append(h('button', {
      class: 'tiles-empty',
      onclick: () => document.dispatchEvent(new CustomEvent('semper:open-add')),
    }, tr('Noch keine Apps – klicke hier oder auf + rechts, um welche hinzuzufügen.')));
  }
}

function initDrag() {
  const el = root();
  let dragId = null;
  const clear = () => el.querySelectorAll('.drop-before, .drop-after').forEach((n) => n.classList.remove('drop-before', 'drop-after'));
  const end = () => {
    dragId = null;
    clear();
    el.querySelector('.dragging')?.classList.remove('dragging');
    el.classList.remove('drop-target');
  };

  el.addEventListener('dragstart', (e) => {
    const a = e.target.closest?.('.tile');
    if (!a) return;
    dragId = a.dataset.id;
    a.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/x-semper-tile', dragId);
    e.dataTransfer.setData('text/uri-list', a.href);
    e.dataTransfer.setData('text/plain', a.href);
  });

  el.addEventListener('dragover', (e) => {
    const external = !dragId && e.dataTransfer.types.includes('text/uri-list');
    if (!dragId && !external) return;
    e.preventDefault();
    if (external) { el.classList.add('drop-target'); return; }
    clear();
    const a = e.target.closest?.('.tile');
    if (!a || a.dataset.id === dragId) return;
    const r = a.getBoundingClientRect();
    a.classList.add(e.clientX > r.left + r.width / 2 ? 'drop-after' : 'drop-before');
  });

  el.addEventListener('dragleave', (e) => {
    if (!el.contains(e.relatedTarget)) el.classList.remove('drop-target');
  });

  el.addEventListener('drop', async (e) => {
    e.preventDefault();
    if (dragId) {
      const target = el.querySelector('.drop-before, .drop-after');
      if (target) {
        const tiles = [...get('tiles')];
        const [moved] = tiles.splice(tiles.findIndex((t) => t.id === dragId), 1);
        let to = tiles.findIndex((t) => t.id === target.dataset.id);
        if (target.classList.contains('drop-after')) to++;
        tiles.splice(to, 0, moved);
        set('tiles', tiles);
      }
    } else {
      const url = (e.dataTransfer.getData('text/uri-list') || '').split('\n').find((l) => l && !l.startsWith('#'));
      if (url && /^https?:/i.test(url)) {
        const tile = await tileFromUrl(url.trim());
        await addTile(tile);
        toast(tr('„{name}“ hinzugefügt', { name: tile.name }));
      }
    }
    end();
  });

  el.addEventListener('dragend', end);
}

export function initTiles() {
  initDrag();
  enableTilt(root());
  renderTiles();
  on('tiles', renderTiles);
  on('settings', renderTiles);
}
