// Zeichnet die Hintergrund-Effekte in einem eigenen Thread. Alle Firefox-Erweiterungen teilen sich
// einen Hauptthread – ist eine andere gerade beschäftigt, würden die Effekte sonst mitruckeln.
import { FxPlayer } from './effects.js';

let player = null;

onmessage = ({ data: [cmd, ...args] }) => {
  if (cmd === 'init') {
    if (typeof requestAnimationFrame !== 'function') throw new Error('kein requestAnimationFrame im Worker');
    player = new FxPlayer(args[0]);
    postMessage('ready');
  } else player[cmd](...args);
};
