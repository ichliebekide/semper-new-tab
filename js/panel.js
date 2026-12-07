import { $, $$ } from './util.js';

const registry = {};
let current = null;

export function registerPanel(name, def) {
  registry[name] = def;
}

export const currentPanel = () => current;

function paint(name, keepScroll = false) {
  const def = registry[name];
  const body = $('#side-body');
  const scroll = body.scrollTop;
  $('#side-title').textContent = def.title;
  body.textContent = '';
  def.render(body);
  body.scrollTop = keepScroll ? scroll : 0;
}

export function openPanel(name) {
  if (!registry[name]) return;
  if (current && current !== name) registry[current].onClose?.();
  current = name;
  paint(name);
  const panel = $('#side-panel');
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  document.body.classList.add('side-open');
  $$('#toolbar .tb-btn').forEach((b) => b.classList.toggle('active', b.dataset.panel === name));
}

export function closePanel() {
  if (!current) return;
  registry[current].onClose?.();
  current = null;
  const panel = $('#side-panel');
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('side-open');
  $$('#toolbar .tb-btn').forEach((b) => b.classList.remove('active'));
}

export function togglePanel(name) {
  current === name ? closePanel() : openPanel(name);
}

/** Panel neu zeichnen, falls es gerade offen ist (z. B. nach Datenänderung in einem anderen Tab). */
export function refreshPanel(name) {
  if (current === name) paint(name, true);
}
