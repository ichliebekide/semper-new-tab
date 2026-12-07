import { get, set, on, settings } from './store.js';
import { api, h, $, debounce, toast } from './util.js';
import { ICONS, weatherIcon, weatherText } from './icons.js';
import { registerPanel, refreshPanel } from './panel.js';
import { tr, locale } from './i18n.js';

let loading = false;

const unitParam = () => (settings().tempUnit === 'F' ? 'fahrenheit' : 'celsius');
const deg = (v) => `${Math.round(v)}°`;

async function fetchWeather(loc) {
  const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: loc.lat,
    longitude: loc.lon,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: unitParam(),
  });
  const r = await fetch(url);
  if (!r.ok) throw new Error(tr('Wetterdienst nicht erreichbar'));
  return r.json();
}

export async function refreshWeather(force = false) {
  const w = get('weather');
  if (!w?.location || loading) return;
  const stale = !w.ts || Date.now() - w.ts > settings().fetchInterval * 60000 || w.unit !== unitParam();
  if (!force && !stale) return;
  loading = true;
  try {
    const data = await fetchWeather(w.location);
    await set('weather', { ...get('weather'), data, ts: Date.now(), unit: unitParam() });
  } catch (e) {
    console.warn(e);
    if (force) toast(tr('Wetter konnte nicht geladen werden'));
  } finally {
    loading = false;
  }
}

async function setLocation(location) {
  await set('weather', { location, data: null, ts: 0 });
  await refreshWeather(true);
}

function paintButton() {
  const btn = $('#tb-weather');
  const w = get('weather');
  btn.textContent = '';
  if (w?.data?.current) {
    const c = w.data.current;
    btn.append(h('span', { class: 'wx-icon', html: weatherIcon(c.weather_code, !!c.is_day) }), h('span', { class: 'wx-temp' }, deg(c.temperature_2m)));
    btn.title = `${w.location.name}: ${weatherText(c.weather_code)}, ${deg(c.temperature_2m)}`;
  } else {
    btn.append(h('span', { class: 'wx-icon', html: weatherIcon(2, true) }));
    btn.title = tr('Wetter – Ort festlegen');
  }
}

function locationSearch(el) {
  const input = h('input', { class: 'field', type: 'search', placeholder: tr('Ort suchen (z. B. Berlin)') });
  const results = h('div', { class: 'row-list' });
  const geoBtn = h('button', { class: 'btn btn-small' }, h('span', { class: 'btn-ic', html: ICONS.pin }), tr('Meinen Standort verwenden'));

  input.addEventListener('input', debounce(async () => {
    const q = input.value.trim();
    results.textContent = '';
    if (q.length < 2) return;
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q, count: 6, language: locale().slice(0, 2), format: 'json' }));
      const data = await r.json();
      for (const p of data.results || []) {
        const sub = [p.admin1, p.country].filter(Boolean).join(', ');
        results.append(h('button', {
          class: 'row-item clickable',
          onclick: () => setLocation({ name: p.name, sub, lat: p.latitude, lon: p.longitude }),
        }, h('span', { class: 'row-icon', html: ICONS.pin }), h('div', { class: 'row-text' }, h('strong', {}, p.name), h('span', {}, sub))));
      }
      if (!results.children.length) results.append(h('p', { class: 'muted' }, tr('Kein Ort gefunden.')));
    } catch {
      results.append(h('p', { class: 'muted' }, tr('Ortssuche nicht erreichbar.')));
    }
  }, 300));

  geoBtn.addEventListener('click', async () => {
    try {
      if (api.permissions?.request) await api.permissions.request({ permissions: ['geolocation'] });
    } catch { /* Berechtigung optional – Firefox fragt notfalls selbst */ }
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation({ name: tr('Mein Standort'), sub: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`, lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => toast(tr('Standort nicht verfügbar – bitte Ort suchen')),
      { timeout: 10000, maximumAge: 3600000 });
  });

  el.append(input, results, geoBtn);
  return input;
}

function render(el) {
  const w = get('weather');
  if (!w?.location) {
    el.append(h('p', {}, tr('Für welchen Ort möchtest du das Wetter sehen?')));
    const input = locationSearch(el);
    setTimeout(() => input.focus(), 50);
    return;
  }
  el.append(h('div', { class: 'wx-loc' },
    h('div', {}, h('strong', {}, w.location.name), h('span', { class: 'muted small' }, w.location.sub || '')),
    h('button', { class: 'link-btn', onclick: () => { set('weather', null); refreshPanel('weather'); } }, tr('Ort ändern'))));

  const d = w.data;
  if (!d?.current) {
    el.append(h('p', { class: 'muted' }, tr('Lade Wetter …')));
    return;
  }
  const c = d.current;
  el.append(h('div', { class: 'wx-now' },
    h('span', { class: 'wx-big-icon', html: weatherIcon(c.weather_code, !!c.is_day) }),
    h('div', {},
      h('div', { class: 'wx-big-temp' }, deg(c.temperature_2m)),
      h('div', {}, weatherText(c.weather_code))),
    h('ul', { class: 'wx-facts' },
      h('li', {}, tr('Gefühlt {v}', { v: deg(c.apparent_temperature) })),
      h('li', {}, tr('Luftfeuchte {v} %', { v: Math.round(c.relative_humidity_2m) })),
      h('li', {}, tr('Wind {v} km/h', { v: Math.round(c.wind_speed_10m) })))));

  const days = h('div', { class: 'wx-days' });
  d.daily.time.forEach((t, i) => {
    const date = new Date(t + 'T12:00');
    days.append(h('div', { class: 'wx-day' },
      h('span', { class: 'wx-dname' }, i === 0 ? tr('Heute') : date.toLocaleDateString(locale(), { weekday: 'short' })),
      h('span', { html: weatherIcon(d.daily.weather_code[i], true) }),
      h('span', { class: 'wx-max' }, deg(d.daily.temperature_2m_max[i])),
      h('span', { class: 'wx-min' }, deg(d.daily.temperature_2m_min[i])),
      d.daily.precipitation_probability_max?.[i] != null
        ? h('span', { class: 'wx-rain' }, `${d.daily.precipitation_probability_max[i]} %`) : null));
  });
  el.append(days, h('div', { class: 'wx-foot' },
    h('span', { class: 'muted small' }, tr('Aktualisiert {time} · Daten: Open-Meteo.com', { time: new Date(w.ts).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) })),
    h('button', { class: 'icon-btn', title: tr('Aktualisieren'), html: ICONS.refresh, onclick: () => refreshWeather(true) })));
}

export function initWeather() {
  registerPanel('weather', { title: tr('Wetter'), render });
  paintButton();
  on('weather', () => { paintButton(); refreshPanel('weather'); });
  on('settings', () => refreshWeather());
  refreshWeather();
  setInterval(() => { if (!document.hidden) refreshWeather(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWeather(); });
}
