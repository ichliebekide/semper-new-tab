import { get, set, on, settings, updateSettings } from './store.js';
import { h, $, downscale, blobToDataURL, escapeCssUrl, todayKey, toast, contrastColor, safeUrl } from './util.js';
import { fxChooser } from './fx.js';
import { tr } from './i18n.js';

export const DEFAULT_BG = 'img/default.svg';
const FIT = {
  cover: ['cover', 'no-repeat'],
  stretch: ['100% 100%', 'no-repeat'],
  contain: ['contain', 'no-repeat'],
  center: ['auto', 'no-repeat'],
  tile: ['auto', 'repeat'],
};

let shownSrc = null;

// Farbfelder für einfarbige Hintergründe und Verläufe
export const COLOR_SWATCHES = [
  ['#0f172a'], ['#1e293b'], ['#334155'], ['#1e3a8a'], ['#4c1d95'], ['#831843'],
  ['#14532d'], ['#7c2d12'], ['#000000'], ['#f1f5f9'], ['#fde68a'], ['#bae6fd'],
  ['#0f2027', '#2c5364'], ['#41295a', '#2f0743'], ['#1e3c72', '#2a5298'], ['#134e5e', '#71b280'],
  ['#ff7e5f', '#feb47b'], ['#ee9ca7', '#ffdde1'], ['#8e2de2', '#4a00e0'], ['#fc466b', '#3f5efb'],
];

export const colorCss = (c1, c2) => (c2 ? `linear-gradient(135deg, ${c1}, ${c2})` : `linear-gradient(${c1}, ${c1})`);

export function currentBgSrc() {
  return get('bg')?.data || DEFAULT_BG;
}

/** Wert für background-image (Bild oder Farbe/Verlauf) – auch für Vorschauen. */
export function currentBgCss() {
  const bg = get('bg');
  if (bg?.type === 'color') return colorCss(bg.color, bg.color2);
  return `url("${escapeCssUrl(currentBgSrc())}")`;
}

export async function useColor(color, color2 = null) {
  await set('bg', { type: 'color', color, color2, date: todayKey() });
  if (settings().bgDaily) await updateSettings({ bgDaily: false });
}

export function applyBackground() {
  const s = settings();
  const el = $('#bg');
  const bg = get('bg');
  const [size, repeat] = FIT[s.bgFit] || FIT.cover;
  el.style.backgroundSize = bg?.type === 'color' ? '100% 100%' : size;
  el.style.backgroundRepeat = bg?.type === 'color' ? 'no-repeat' : repeat;
  document.body.classList.toggle('bg-shadow', s.bgShadow);
  document.body.classList.toggle('bg-fade', s.bgFade);
  // helle Farbe → dunkle Schrift für Uhr, Leiste und Beschriftungen
  const light = bg?.type === 'color' && [bg.color, bg.color2 || bg.color].every((c) => contrastColor(c) === '#222');
  document.body.classList.toggle('light-bg', light);

  if (bg?.type === 'color') {
    const css = colorCss(bg.color, bg.color2);
    if (css === shownSrc) return;
    shownSrc = css;
    el.style.backgroundImage = css;
    el.classList.add('ready');
    return;
  }

  const src = currentBgSrc();
  if (src === shownSrc) return;
  shownSrc = src;
  const img = new Image();
  const show = () => {
    if (shownSrc !== src) return;
    el.style.backgroundImage = `url("${escapeCssUrl(src)}")`;
    setTimeout(() => el.classList.add('ready'), 30);
  };
  img.onload = show;
  img.onerror = () => { if (src !== DEFAULT_BG) { shownSrc = null; set('bg', null); } else show(); };
  img.src = src;
}

/* ---------- Galerie (Lorem Picsum / Unsplash-Fotos) ---------- */

function targetSize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.min(2560, Math.round(screen.width * dpr)) || 1920;
  const hgt = Math.round(w * (screen.height / screen.width || 9 / 16));
  return [w, hgt];
}

async function fetchList(page) {
  const r = await fetch(`https://picsum.photos/v2/list?page=${page}&limit=30`);
  if (!r.ok) throw new Error(tr('Galerie nicht erreichbar'));
  return (await r.json()).filter((p) => p.width > p.height);
}

export async function useGalleryPhoto(photo, daily = false) {
  const [w, hgt] = targetSize();
  const r = await fetch(`https://picsum.photos/id/${photo.id}/${w}/${hgt}`);
  if (!r.ok) throw new Error(tr('Bild konnte nicht geladen werden'));
  const data = await blobToDataURL(await r.blob());
  await set('bg', { type: daily ? 'daily' : 'gallery', data, id: photo.id, author: photo.author, link: photo.url, date: todayKey() });
}

let rotating = false;
export async function dailyRotate(force = false) {
  const bg = get('bg');
  if (rotating) return;
  if (!force && (!settings().bgDaily || (bg?.type === 'daily' && bg.date === todayKey()))) return;
  rotating = true;
  try {
    const list = await fetchList(1 + Math.floor(Math.random() * 30));
    const photo = list[Math.floor(Math.random() * list.length)];
    if (photo) await useGalleryPhoto(photo, true);
  } catch (e) {
    console.warn('Tagesbild fehlgeschlagen', e);
  } finally {
    rotating = false;
  }
}

export async function useCustomFile(file) {
  if (!file || !file.type.startsWith('image/')) { toast(tr('Bitte eine Bilddatei wählen')); return; }
  const data = await downscale(file, 3200, 'image/jpeg', 0.9);
  await set('bg', { type: 'custom', data, date: todayKey() });
  if (settings().bgDaily) updateSettings({ bgDaily: false });
  toast(tr('Hintergrund gesetzt'));
}

export async function resetBackground() {
  await set('bg', null);
  if (settings().bgDaily) await updateSettings({ bgDaily: false });
}

export function fileButton(label) {
  const input = h('input', { type: 'file', accept: 'image/*', class: 'file-input' });
  input.addEventListener('change', () => useCustomFile(input.files[0]));
  return h('label', { class: 'btn btn-small file-btn' }, label, input);
}

/** Farbauswahl: Farbfelder + eigene Farbe + optionaler Verlauf. */
export function colorChooser() {
  const bg = get('bg');
  const isColor = bg?.type === 'color';
  const c1 = h('input', { type: 'color', value: isColor ? bg.color : '#1e293b', title: tr('Farbe') });
  const c2 = h('input', { type: 'color', value: isColor && bg.color2 ? bg.color2 : '#7c3aed', title: tr('Zweite Farbe') });
  const grad = h('input', { type: 'checkbox', checked: isColor && !!bg.color2 });
  const applyCustom = () => useColor(c1.value, grad.checked ? c2.value : null);
  c1.addEventListener('change', applyCustom);
  c2.addEventListener('change', () => { grad.checked = true; applyCustom(); });
  grad.addEventListener('change', applyCustom);

  const swatches = h('div', { class: 'swatches' });
  for (const [a, b] of COLOR_SWATCHES) {
    const sw = h('button', {
      type: 'button',
      class: 'swatch' + (isColor && bg.color === a && (bg.color2 || null) === (b || null) ? ' current' : ''),
      title: b ? `${tr('Verlauf')} ${a} → ${b}` : a,
      style: { backgroundImage: colorCss(a, b) },
    });
    sw.addEventListener('click', () => {
      swatches.querySelectorAll('.current').forEach((n) => n.classList.remove('current'));
      sw.classList.add('current');
      c1.value = a;
      if (b) c2.value = b;
      grad.checked = !!b;
      useColor(a, b || null);
    });
    swatches.append(sw);
  }
  return h('div', { class: 'color-chooser' },
    swatches,
    h('div', { class: 'ts-colors' },
      h('span', { class: 'small' }, tr('Eigene Farbe')), c1,
      h('label', { class: 'check inline' }, grad, h('span', {}, tr('Verlauf mit'))), c2));
}

/** Wie der Hintergrund dargestellt wird: Bildanpassung, Schatten, Einblenden. */
function displayOptions() {
  const s = settings();
  const fit = h('select', { class: 'select' },
    [['cover', tr('Füllen')], ['stretch', tr('Strecken')], ['contain', tr('Einpassen')], ['center', tr('Zentriert')], ['tile', tr('Kacheln')]]
      .map(([v, l]) => h('option', { value: v, selected: s.bgFit === v }, l)));
  fit.addEventListener('change', () => updateSettings({ bgFit: fit.value }));
  const check = (label, key) => {
    const cb = h('input', { type: 'checkbox', checked: s[key] });
    cb.addEventListener('change', () => updateSettings({ [key]: cb.checked }));
    return h('label', { class: 'check' }, cb, h('span', {}, label));
  };
  return h('div', {},
    h('label', { class: 'set-row' }, h('span', {}, tr('Bild anpassen')), fit),
    check(tr('Schatteneffekt'), 'bgShadow'),
    check(tr('Einblend-Animation'), 'bgFade'));
}

export function renderWallpaperPanel(el) {
  const bg = get('bg');
  const daily = h('input', { type: 'checkbox', checked: settings().bgDaily });
  daily.addEventListener('change', async () => {
    if (daily.checked) toast(tr('Lade Tagesbild …'));
    await updateSettings({ bgDaily: daily.checked });
  });

  el.append(
    h('div', { class: 'btn-row' },
      fileButton(tr('Eigenes Bild …')),
      h('button', { class: 'btn btn-small', onclick: resetBackground }, tr('Standard')),
      h('button', { class: 'btn btn-small', title: tr('Zufälliges Bild'), onclick: () => dailyRotate(true) }, tr('Zufall'))),
    h('label', { class: 'check' }, daily, h('span', {}, tr('Jeden Tag ein neues Bild'))),
    bg?.author
      ? h('p', { class: 'muted small' }, tr('Aktuelles Foto: '), h('a', { href: safeUrl(bg.link), target: '_blank', rel: 'noopener' }, bg.author), ' (Unsplash)')
      : '',
    h('p', { class: 'section-label' }, tr('Farbe & Verlauf')),
    colorChooser(),
    h('p', { class: 'section-label' }, tr('Effekte')),
    fxChooser(),
    h('p', { class: 'section-label' }, tr('Anzeige')),
    displayOptions(),
  );

  const grid = h('div', { class: 'wall-grid' });
  const more = h('button', { class: 'btn btn-block' }, tr('Mehr laden'));
  let page = 1 + Math.floor(Math.random() * 10);

  const load = async () => {
    more.disabled = true;
    more.textContent = tr('Lade …');
    try {
      const list = await fetchList(page++);
      for (const p of list) {
        const thumb = h('button', {
          class: 'wall-thumb' + (get('bg')?.id === p.id ? ' current' : ''),
          title: `${tr('Foto')}: ${p.author}`,
          style: { backgroundImage: `url("https://picsum.photos/id/${p.id}/360/220")` },
        }, h('span', {}, p.author));
        thumb.addEventListener('click', async () => {
          grid.querySelectorAll('.current').forEach((n) => n.classList.remove('current'));
          thumb.classList.add('current', 'busy');
          try {
            await useGalleryPhoto(p);
            if (settings().bgDaily) await updateSettings({ bgDaily: false });
          } catch (e) {
            toast(e.message);
          }
          thumb.classList.remove('busy');
        });
        grid.append(thumb);
      }
    } catch (e) {
      grid.append(h('p', { class: 'muted span-all' }, tr('Galerie gerade nicht erreichbar.')));
    }
    more.disabled = false;
    more.textContent = tr('Mehr laden');
  };
  more.addEventListener('click', load);
  el.append(h('p', { class: 'section-label' }, tr('Galerie')), grid, more,
    h('p', { class: 'muted small center' }, tr('Fotos von Unsplash über Lorem Picsum')));
  load();
}

export function initBackground() {
  applyBackground();
  on('bg', applyBackground);
  on('settings', () => { applyBackground(); dailyRotate(); });
  dailyRotate();
}

