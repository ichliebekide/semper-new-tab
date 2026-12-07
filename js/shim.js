// Nur für die Vorschau außerhalb von Firefox (z. B. per lokalem Webserver).
// In der echten Erweiterung existiert `browser` bereits und dieses Skript tut nichts.
(function () {
  if (globalThis.browser && globalThis.browser.storage) return;
  const KEY = 'semper-dev-store';
  const listeners = [];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { console.warn('Dev-Speicher voll', e); } };
  globalThis.browser = {
    __shim: true,
    storage: {
      local: {
        async get(keys) {
          const d = read();
          if (keys == null) return d;
          const list = Array.isArray(keys) ? keys : typeof keys === 'string' ? [keys] : Object.keys(keys);
          const out = {};
          for (const k of list) if (k in d) out[k] = d[k];
          return out;
        },
        async set(obj) {
          const d = read();
          const changes = {};
          for (const [k, v] of Object.entries(obj)) { changes[k] = { oldValue: d[k], newValue: v }; d[k] = v; }
          write(d);
          listeners.forEach((fn) => fn(changes, 'local'));
        },
        async remove(keys) {
          const d = read();
          for (const k of [].concat(keys)) delete d[k];
          write(d);
        },
        async clear() { write({}); },
      },
      onChanged: { addListener: (fn) => listeners.push(fn) },
    },
    runtime: { getManifest: () => ({ version: 'dev' }) },
  };
})();
