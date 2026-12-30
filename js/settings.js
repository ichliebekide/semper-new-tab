import { settings, updateSettings, on, exportAll, importAll } from './store.js';
import { h, todayKey, toast } from './util.js';
import { registerPanel, openPanel, refreshPanel } from './panel.js';
import { tr } from './i18n.js';

function selectRow(label, key, options) {
  const s = settings();
  const sel = h('select', { class: 'select' },
    options.map(([v, l]) => h('option', { value: String(v), selected: String(s[key]) === String(v) }, l)));
  sel.addEventListener('change', () => {
    const v = typeof s[key] === 'number' ? Number(sel.value) : typeof s[key] === 'boolean' ? sel.value === 'true' : sel.value;
    updateSettings({ [key]: v });
  });
  return h('label', { class: 'set-row' }, h('span', {}, label), sel);
}

function check(label, key, inShow = false) {
  const s = settings();
  const cb = h('input', { type: 'checkbox', checked: inShow ? s.show[key] : s[key] });
  cb.addEventListener('change', () => updateSettings(inShow ? { show: { [key]: cb.checked } } : { [key]: cb.checked }));
  return h('label', { class: 'check' }, cb, h('span', {}, label));
}

function exportBackup() {
  exportAll().then((data) => {
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `semper-backup-${todayKey()}.json` });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
}

function importButton() {
  const input = h('input', { type: 'file', accept: 'application/json,.json', class: 'file-input' });
  input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    input.value = '';
    let json;
    try {
      json = JSON.parse(await f.text());
    } catch {
      toast(tr('Die Datei ist keine gültige Sicherung.'));
      return;
    }
    try {
      await importAll(json);
      toast(tr('Sicherung importiert'));
    } catch (e) {
      toast(tr('Import fehlgeschlagen: {msg}', { msg: e.message }));
    }
  });
  return h('label', { class: 'btn file-btn' }, tr('Aus Datei importieren'), input);
}

function render(el) {
  el.append(
    h('h3', {}, tr('Allgemein')),
    selectRow(tr('Sprache'), 'language', [['auto', tr('Automatisch')], ['de', 'Deutsch'], ['en', 'English']]),
    selectRow(tr('Temperatur'), 'tempUnit', [['C', '°C'], ['F', '°F']]),
    selectRow(tr('Wetter-Abruf'), 'fetchInterval', [[5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '60 min']]),
    selectRow(tr('Apps öffnen'), 'openAppTab', [['current', tr('Im aktuellen Tab')], ['new', tr('In neuem Tab')]]),
    selectRow(tr('Nachts abdunkeln'), 'darkerAtNight', [[false, tr('Nein')], [true, tr('Ja (20–6 Uhr)')]]),
    selectRow(tr('Kachelgröße'), 'tileSize', [['s', tr('Klein')], ['m', tr('Mittel')], ['l', tr('Groß')]]),
    h('button', { class: 'link-btn block', onclick: () => openPanel('clock') }, tr('Uhr anpassen (Schrift, Position, Farbe …) →')),
    h('button', { class: 'link-btn block', onclick: () => openPanel('tilestyle') }, tr('Kachel-Design anpassen (Form, Rahmen, Leuchten …) →')),

    h('h3', {}, tr('Sicherung')),
    h('div', { class: 'btn-row two' },
      h('button', { class: 'btn', onclick: exportBackup }, tr('In Datei exportieren')),
      importButton()),

    h('h3', {}, tr('Darstellung')),
    h('p', { class: 'section-label' }, tr('Linke Leiste')),
    check(tr('Hilfe-Button'), 'help', true),
    check(tr('Über-Button'), 'review', true),
    h('hr'),
    check(tr('Lesezeichen'), 'bookmarks', true),
    check(tr('Erinnerungen'), 'notifications', true),
    check(tr('Notizen'), 'notes', true),
    check(tr('Wetter'), 'weather', true),
    check(tr('Fokus-Button'), 'focus', true),
    check(tr('Hintergründe-Button'), 'wallpapers', true),
    check(tr('Design-Button'), 'style', true),
    check(tr('Spiele-Button'), 'games', true),
    h('p', { class: 'section-label' }, tr('Sonstiges')),
    check(tr('Datum & Uhrzeit'), 'datetime', true),
    check(tr('Kürzlich geschlossen'), 'recent', true),
    check(tr('Tagesaufgaben (im Fokus)'), 'dailyTodo', true),
    check(tr('Suchleiste'), 'search', true),

    h('h3', {}, tr('Benachrichtigungen')),
    check(tr('Desktop-Benachrichtigung bei Erinnerungen'), 'notifyReminders'),
    check(tr('Ton am Ende des Fokus-Timers'), 'timerSound'),

    h('p', { class: 'muted small center saved-note' }, tr('(Alle Änderungen werden automatisch gespeichert)')),
  );
}

export function initSettings() {
  registerPanel('settings', { title: tr('Einstellungen'), render });
  on('settings', () => refreshPanel('settings'));
}
