import { get, set, on, settings } from './store.js';
import { api, h, $, uid, debounce, faviconFor, toast } from './util.js';
import { ICONS } from './icons.js';
import { registerPanel, refreshPanel, openPanel } from './panel.js';
import { tr, locale } from './i18n.js';

/* ---------- Hilfe ---------- */

function renderHelp(el) {
  const item = (title, text) => h('div', { class: 'help-item' }, h('strong', {}, title), h('p', {}, text));
  el.append(
    item(tr('Apps hinzufügen'), tr('Klicke auf das + am rechten Rand. Unter „Beliebt“ findest du bekannte Seiten, unter „Eigene“ legst du jede Adresse mit eigenem Symbol an, unter „Firefox“ deine meistbesuchten Seiten. Du kannst auch einen Link direkt auf die Kachelfläche ziehen.')),
    item(tr('Apps ordnen & bearbeiten'), tr('Kacheln per Drag & Drop verschieben. Beim Darüberfahren erscheinen Stift (bearbeiten) und × (entfernen).')),
    item(tr('Suche'), tr('Sucht mit deiner Firefox-Suchmaschine. Über das Symbol links wählst du eine andere Suchmaschine oder eine KI (Claude, ChatGPT …). Adressen werden direkt geöffnet.')),
    item(tr('Kachel-Design'), tr('Die Palette in der linken Leiste: Vorlagen wie Neon, Regenbogen oder Glas – oder alles selbst einstellen: Form, Rahmen (Farbe, Verlauf, Regenbogen, animiert), Leuchten und Hover-Effekte. Beim Bearbeiten einer Kachel kannst du ihr eine eigene Rahmenfarbe geben.')),
    item(tr('Hintergrund-Effekte'), tr('Im Panel „Hintergründe“: Sterne, Polarlicht, Schnee, Feuerwerk und mehr – mit eigener Menge, Farbe und Geschwindigkeit. „Wie das Wetter“ richtet sich nach deinem Ort.')),
    item(tr('Spiele'), tr('Der Controller in der linken Leiste: fünf kleine Spiele für zwischendurch. Deine Rekorde werden gespeichert und sind Teil der Sicherung.')),
    item(tr('Fokusmodus'), tr('Der Kreis-Button blendet alles außer Uhr, Tagesaufgaben und Timer aus.')),
    item(tr('Erinnerungen'), tr('Die Glocke: Erinnerung mit Uhrzeit anlegen – Firefox zeigt zur Zeit eine Desktop-Benachrichtigung.')),
    item(tr('Tastenkürzel'), tr('/ oder Strg+K: Suchfeld · Esc: Panels schließen · Alt+F: Fokusmodus')),
    item(tr('Sicherung'), tr('In den Einstellungen kannst du alles (Apps, Notizen, Hintergrund …) als Datei exportieren und wieder importieren.')),
  );
}

/* ---------- Über ---------- */

function renderAbout(el) {
  const version = api.runtime?.getManifest?.().version ?? '';
  const url = api.runtime?.getURL ? api.runtime.getURL('newtab.html') : location.href;
  const urlField = h('input', { class: 'field small', readOnly: true, value: url });
  el.append(
    h('div', { class: 'about-head' },
      h('img', { src: 'icons/icon-96.png', alt: '', width: 56, height: 56 }),
      h('div', {}, h('strong', {}, 'Semper New Tab'), h('span', { class: 'muted' }, ` Version ${version}`))),
    h('p', {}, tr('Ein schneller, schöner neuer Tab mit deinen Apps, Suche, Uhr, Wetter, Notizen, Erinnerungen und Fokusmodus.')),
    h('h3', {}, tr('Als Startseite verwenden')),
    h('p', { class: 'small' }, tr('Firefox-Einstellungen → Startseite → „Startseite und neue Fenster“ → „Benutzerdefinierte Adressen“ und diese Adresse einfügen:')),
    urlField,
    h('button', { class: 'btn btn-small', onclick: () => { navigator.clipboard.writeText(url).then(() => toast(tr('Adresse kopiert'))); } }, tr('Kopieren')),
    h('h3', {}, tr('Datenschutz')),
    h('p', { class: 'small' }, tr('Alle Daten bleiben lokal in Firefox. Externe Abrufe gibt es nur für: Wetter (open-meteo.com, nur mit deinem gewählten Ort), Hintergrund-Galerie (picsum.photos), Markensymbole (cdn.jsdelivr.net) und Favicons (icons.duckduckgo.com).')),
  );
}

/* ---------- Lesezeichen ---------- */

function bmLink(node) {
  const newTab = settings().openAppTab === 'new';
  const icon = h('img', { class: 'bm-icon', src: faviconFor(node.url), alt: '', loading: 'lazy' });
  icon.addEventListener('error', () => icon.replaceWith(h('span', { class: 'bm-icon', html: ICONS.globe })), { once: true });
  return h('a', { class: 'bm-link', href: node.url, title: node.url, target: newTab ? '_blank' : null, rel: 'noopener' },
    icon, h('span', {}, node.title || node.url));
}

const usable = (n) => n.url && /^(https?|file|ftp):/i.test(n.url);

function bmFolder(node, open = false) {
  const kids = (node.children || []).filter((c) => c.children || usable(c));
  if (!kids.length) return null;
  const details = h('details', { class: 'bm-folder', open },
    h('summary', {}, h('span', { class: 'bm-icon', html: ICONS.folder }), h('span', {}, node.title || tr('Ordner'))));
  const box = h('div', { class: 'bm-children' });
  for (const c of kids) {
    const child = c.children ? bmFolder(c) : bmLink(c);
    if (child) box.append(child);
  }
  details.append(box);
  return details;
}

async function renderBookmarks(el) {
  if (!api.bookmarks) {
    el.append(h('p', { class: 'muted' }, tr('Lesezeichen sind nur in Firefox verfügbar.')));
    return;
  }
  const input = h('input', { class: 'field', type: 'search', placeholder: tr('Lesezeichen durchsuchen') });
  const out = h('div', { class: 'bm-tree' });
  el.append(input, out);

  const showTree = async () => {
    const [root] = await api.bookmarks.getTree();
    out.textContent = '';
    for (const top of root.children || []) {
      const f = bmFolder(top, top.id === 'toolbar_____');
      if (f) out.append(f);
    }
    if (!out.children.length) out.append(h('p', { class: 'muted' }, tr('Keine Lesezeichen gefunden.')));
  };
  input.addEventListener('input', debounce(async () => {
    const q = input.value.trim();
    if (!q) return showTree();
    const res = (await api.bookmarks.search(q)).filter(usable).slice(0, 80);
    out.textContent = '';
    res.forEach((n) => out.append(bmLink(n)));
    if (!res.length) out.append(h('p', { class: 'muted' }, tr('Keine Treffer.')));
  }, 200));
  showTree();
  setTimeout(() => input.focus(), 50);
}

/* ---------- Notizen ---------- */

function renderNotes(el) {
  const ta = h('textarea', { class: 'notes', placeholder: tr('Schnelle Notizen … (werden automatisch gespeichert)'), spellcheck: true });
  ta.value = get('notes') || '';
  const status = h('span', { class: 'muted small' }, '');
  const save = debounce(() => { set('notes', ta.value); status.textContent = tr('Gespeichert'); }, 400);
  ta.addEventListener('input', () => { status.textContent = '…'; save(); });
  el.append(ta, h('div', { class: 'notes-foot' }, status, h('span', { class: 'muted small', id: 'notes-count' })));
  const count = () => { $('#notes-count').textContent = tr('{n} Zeichen', { n: ta.value.length }); };
  ta.addEventListener('input', count);
  count();
  setTimeout(() => ta.focus(), 50);
}

/* ---------- Erinnerungen ---------- */

function localInputValue(d) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

const fmtWhen = (ts) => new Date(ts).toLocaleString(locale(), {
  weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

async function addReminder(text, when) {
  const r = { id: uid(), text, when, done: false };
  await set('reminders', [...get('reminders'), r]);
  if (when > Date.now()) api.alarms?.create(`rem:${r.id}`, { when });
  return r;
}

function updateReminder(id, patch) {
  set('reminders', get('reminders').map((r) => (r.id === id ? { ...r, ...patch } : r)));
  if (patch.done) api.alarms?.clear(`rem:${id}`);
}

function removeReminder(id) {
  set('reminders', get('reminders').filter((r) => r.id !== id));
  api.alarms?.clear(`rem:${id}`);
}

function renderReminders(el) {
  const text = h('input', { class: 'field', placeholder: tr('Woran soll ich dich erinnern?'), maxlength: 200, required: true });
  const soon = new Date(Date.now() + 3600000);
  soon.setMinutes(Math.ceil(soon.getMinutes() / 15) * 15, 0, 0);
  const when = h('input', { class: 'field', type: 'datetime-local', value: localInputValue(soon), required: true });
  const quick = (label, fn) => h('button', { type: 'button', class: 'chip', onclick: () => { when.value = localInputValue(fn()); } }, label);
  const form = h('form', { class: 'rem-form' },
    text, when,
    h('div', { class: 'chips' },
      quick('+15 min', () => new Date(Date.now() + 15 * 60000)),
      quick(tr('+1 Std'), () => new Date(Date.now() + 3600000)),
      quick(tr('Heute 18:00'), () => { const d = new Date(); d.setHours(18, 0, 0, 0); return d; }),
      quick(tr('Morgen 9:00'), () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; })),
    h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, tr('Erinnerung anlegen')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ts = new Date(when.value).getTime();
    if (!text.value.trim() || Number.isNaN(ts)) return;
    if (ts < Date.now() - 60000) { toast(tr('Dieser Zeitpunkt liegt in der Vergangenheit')); return; }
    await addReminder(text.value.trim(), ts);
    toast(tr('Erinnerung gespeichert'));
  });

  const list = h('ul', { class: 'rem-list' });
  const now = Date.now();
  const items = [...get('reminders')].sort((a, b) => a.done - b.done || a.when - b.when);
  for (const r of items) {
    const cb = h('input', { type: 'checkbox', checked: r.done, title: tr('Erledigt') });
    cb.addEventListener('change', () => updateReminder(r.id, { done: cb.checked }));
    list.append(h('li', { class: 'rem-item' + (r.done ? ' done' : r.when <= now ? ' due' : '') },
      cb,
      h('div', { class: 'rem-text' }, h('span', {}, r.text), h('small', {}, (r.when <= now && !r.done ? tr('Fällig · ') : '') + fmtWhen(r.when))),
      h('button', { class: 'icon-btn', title: tr('Löschen'), html: ICONS.trash, onclick: () => removeReminder(r.id) })));
  }
  if (!items.length) list.append(h('li', { class: 'muted' }, tr('Keine Erinnerungen.')));
  const doneCount = items.filter((r) => r.done).length;

  el.append(form, h('p', { class: 'section-label' }, tr('Deine Erinnerungen')), list,
    doneCount ? h('button', { class: 'link-btn', onclick: () => set('reminders', get('reminders').filter((r) => !r.done)) }, tr('{n} erledigte entfernen', { n: doneCount })) : '',
    !settings().notifyReminders ? h('p', { class: 'muted small' }, tr('Desktop-Benachrichtigungen sind in den Einstellungen ausgeschaltet.')) : '');
}

function updateBadge() {
  const due = get('reminders').filter((r) => !r.done && r.when <= Date.now()).length;
  const badge = $('#tb-reminders .badge');
  badge.hidden = !due;
  badge.textContent = due > 9 ? '9+' : String(due);
}

export function initWidgets() {
  registerPanel('help', { title: tr('Hilfe'), render: renderHelp });
  registerPanel('about', { title: tr('Über Semper'), render: renderAbout });
  registerPanel('bookmarks', { title: tr('Lesezeichen'), render: renderBookmarks });
  registerPanel('notes', { title: tr('Notizen'), render: renderNotes });
  registerPanel('reminders', { title: tr('Erinnerungen'), render: renderReminders });

  on('reminders', () => { updateBadge(); refreshPanel('reminders'); });
  on('notes', (v) => {
    const ta = document.querySelector('#side-body textarea.notes');
    if (ta && document.activeElement !== ta) ta.value = v || '';
  });
  updateBadge();
  setInterval(updateBadge, 30000);
  $('#tb-reminders .badge').addEventListener('click', (e) => { e.stopPropagation(); openPanel('reminders'); });
}
