export const api = globalThis.browser;

const parser = new DOMParser();

/** Statisches Markup (die eigenen SVG-Symbole aus icons.js) in DOM-Knoten umwandeln – ohne innerHTML. */
export function markup(str) {
  return [...parser.parseFromString(String(str), 'text/html').body.childNodes];
}

/** Inhalt eines Elements durch statisches Markup ersetzen. */
export function setMarkup(el, str) {
  el.replaceChildren(...markup(str));
}

/** Kleiner DOM-Helfer: h('div', {class: 'x', onclick: fn}, 'Text', kind) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') setMarkup(el, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function debounce(fn, ms = 300) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function looksLikeUrl(text) {
  const t = text.trim();
  if (!t || /\s/.test(t)) return false;
  if (/^(https?|ftp|file):\/\//i.test(t)) return true;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(t)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(t)) return true;
  return /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(t);
}

export function normalizeUrl(text) {
  const t = text.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^localhost:/i.test(t)) return t;
  return (/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(t) ? 'http://' : 'https://') + t;
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'ftp:', 'file:']);

/** Nur echte Web-Adressen zulassen – kein javascript:, data: usw. Gibt die Adresse oder null zurück. */
export function safeUrl(url) {
  try {
    const u = new URL(url);
    return SAFE_PROTOCOLS.has(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function faviconFor(url) {
  const host = hostOf(url);
  return host ? `https://icons.duckduckgo.com/ip3/${host}.ico` : null;
}

export function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

/** Bild verkleinern und als Data-URL zurückgeben (spart Speicher und lädt schneller). */
export async function downscale(blob, maxSide, type = 'image/jpeg', quality = 0.9) {
  if (blob.type === 'image/svg+xml' || blob.type === 'image/gif') return blobToDataURL(blob);
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL(type, quality);
  } catch {
    return blobToDataURL(blob);
  }
}

/** Liefert '#000' oder '#fff' – je nachdem, was auf der Hintergrundfarbe besser lesbar ist. */
export function contrastColor(hex) {
  const m = /^#?([\da-f]{6})$/i.exec(hex || '');
  if (!m) return '#333';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#222' : '#fff';
}

let toastTimer;
export function toast(msg, action) {
  const el = document.getElementById('toast');
  el.textContent = '';
  el.append(h('span', {}, msg));
  if (action) {
    el.append(h('button', { onclick: () => { action.run(); el.classList.remove('show'); } }, action.label));
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 6000 : 3000);
}

export function go(url, newTab = false) {
  url = safeUrl(url);
  if (!url) return;
  if (newTab) {
    if (api.tabs?.create) api.tabs.create({ url });
    else window.open(url, '_blank', 'noopener');
  } else {
    location.href = url;
  }
}

export function escapeCssUrl(u) {
  return String(u).replace(/["\\\n]/g, (c) => encodeURIComponent(c));
}
