// Hintergrundskript: Erinnerungen und Fokus-Timer als Desktop-Benachrichtigung.
const api = browser;
const ICON = 'icons/icon-96.png';

const TEXT = {
  de: {
    reminder: 'Erinnerung', missed: 'Verpasste Erinnerung',
    breakOver: 'Pause vorbei', breakMsg: 'Weiter geht’s!',
    focusOver: 'Fokuszeit vorbei', focusMsg: 'Zeit für eine kurze Pause.',
  },
  en: {
    reminder: 'Reminder', missed: 'Missed reminder',
    breakOver: 'Break is over', breakMsg: 'Let’s go!',
    focusOver: 'Focus time is over', focusMsg: 'Time for a short break.',
  },
};

function text(settings) {
  const l = settings.language === 'de' || settings.language === 'en'
    ? settings.language
    : (navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en';
  return TEXT[l];
}

async function markNotified(ids) {
  const { reminders = [] } = await api.storage.local.get('reminders');
  await api.storage.local.set({ reminders: reminders.map((r) => (ids.includes(r.id) ? { ...r, notified: true } : r)) });
}

async function getData() {
  const { reminders = [], settings = {}, timer = null } = await api.storage.local.get(['reminders', 'settings', 'timer']);
  return { reminders, settings, timer };
}

api.alarms.onAlarm.addListener(async (alarm) => {
  const { reminders, settings, timer } = await getData();

  if (alarm.name.startsWith('rem:')) {
    const r = reminders.find((x) => `rem:${x.id}` === alarm.name);
    if (!r || r.done || settings.notifyReminders === false) return;
    api.notifications.create(alarm.name, { type: 'basic', iconUrl: ICON, title: text(settings).reminder, message: r.text });
    await markNotified([r.id]);
  }

  if (alarm.name === 'focus-timer' && timer) {
    api.notifications.create('focus-timer', {
      type: 'basic',
      iconUrl: ICON,
      title: timer.label === 'Pause' ? text(settings).breakOver : text(settings).focusOver,
      message: timer.label === 'Pause' ? text(settings).breakMsg : text(settings).focusMsg,
    });
  }
});

// Erinnerungen geändert (z. B. durch Import einer Sicherung) → Alarme abgleichen
async function syncReminderAlarms(reminders) {
  const now = Date.now();
  const wanted = new Map(reminders.filter((r) => !r.done && r.when > now).map((r) => [`rem:${r.id}`, r.when]));
  const alarms = await api.alarms.getAll();
  for (const a of alarms) if (a.name.startsWith('rem:') && !wanted.has(a.name)) api.alarms.clear(a.name);
  const existing = new Map(alarms.map((a) => [a.name, a.scheduledTime]));
  for (const [name, when] of wanted) if (existing.get(name) !== when) api.alarms.create(name, { when });
}

api.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.reminders) syncReminderAlarms(changes.reminders.newValue || []);
});

api.notifications.onClicked.addListener(() => {
  api.tabs.create({});
});

// Firefox speichert Alarme nicht über Neustarts hinweg → beim Start neu planen.
async function reschedule() {
  const { reminders, settings, timer } = await getData();
  const now = Date.now();
  const existing = new Set((await api.alarms.getAll()).map((a) => a.name));
  const missed = [];
  for (const r of reminders) {
    if (r.done) continue;
    const name = `rem:${r.id}`;
    if (r.when > now) {
      if (!existing.has(name)) api.alarms.create(name, { when: r.when });
    } else if (!r.notified && settings.notifyReminders !== false && now - r.when < 24 * 3600000 && !existing.has(name)) {
      // während Firefox geschlossen war fällig geworden
      api.notifications.create(name, { type: 'basic', iconUrl: ICON, title: text(settings).missed, message: r.text });
      missed.push(r.id);
    }
  }
  if (missed.length) await markNotified(missed);
  if (timer && timer.end > now && !existing.has('focus-timer')) api.alarms.create('focus-timer', { when: timer.end });
}

api.runtime.onStartup.addListener(reschedule);
api.runtime.onInstalled.addListener(reschedule);
