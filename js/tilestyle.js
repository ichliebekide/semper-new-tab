// Kachel-Design: Formen, Rahmen, Leuchten, Hover-Effekte und Vorlagen.
// Reine Hilfsfunktionen ohne DOM-Aufbau – genutzt von tiles.js und stylepanel.js.

export const DEFAULT_TILE_STYLE = {
  preset: 'classic',
  shape: 'rounded',
  radius: 17,
  border: 'none',
  borderWidth: 3,
  borderColor: '#ffffff',
  borderColor2: '#a855f7',
  borderOpacity: 100,
  borderAnim: false,
  glow: 'off',
  glowSource: 'border',
  glowColor: '#38bdf8',
  glowSize: 45,
  hover: 'lift',
  shine: false,
  shadow: true,
  labels: true,
};

export const SHAPES = {
  rounded: { name: 'Abgerundet' },
  square: { name: 'Eckig', radius: '5%' },
  circle: { name: 'Kreis', radius: '50%' },
  squircle: { name: 'Squircle', radius: '34%' },
  leaf: { name: 'Blatt', radius: '50% 8% 50% 8%' },
  drop: { name: 'Tropfen', radius: '50% 50% 8% 50%' },
  blob: { name: 'Blob', radius: '42% 58% 63% 37% / 45% 39% 61% 55%' },
  hexagon: { name: 'Sechseck', clip: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)' },
  octagon: { name: 'Achteck', clip: 'polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%)' },
  diamond: { name: 'Raute', clip: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' },
  shield: { name: 'Schild', clip: 'polygon(50% 0%, 100% 14%, 100% 58%, 50% 100%, 0% 58%, 0% 14%)' },
};

export const BORDER_TYPES = [['none', 'Kein'], ['solid', 'Farbe'], ['gradient', 'Verlauf'], ['rainbow', 'Regenbogen']];
export const GLOW_MODES = [['off', 'Aus'], ['hover', 'Beim Darüberfahren'], ['always', 'Immer'], ['pulse', 'Pulsierend']];
export const GLOW_SOURCES = [['border', 'Rahmenfarbe'], ['brand', 'Kachelfarbe'], ['custom', 'Eigene Farbe']];
export const HOVERS = [
  ['lift', 'Anheben'], ['zoom', 'Zoom'], ['tilt', '3D-Kippen'], ['wiggle', 'Wackeln'],
  ['bounce', 'Hüpfen'], ['spin', 'Drehen'], ['float', 'Schweben'], ['none', 'Keiner'],
];

const P = (id, name, style) => ({ id, name, style: { ...DEFAULT_TILE_STYLE, ...style, preset: id } });

export const PRESETS = [
  P('classic', 'Klassisch', {}),
  P('neon', 'Neon', { radius: 24, border: 'solid', borderWidth: 2, borderColor: '#22d3ee', glow: 'pulse', glowSize: 60, hover: 'zoom' }),
  P('rainbow', 'Regenbogen', { shape: 'circle', border: 'rainbow', borderWidth: 4, borderAnim: true, glow: 'hover', glowSize: 65, hover: 'spin' }),
  P('glass', 'Glas', { shape: 'squircle', border: 'solid', borderWidth: 2, borderColor: '#ffffff', borderOpacity: 55, shine: true }),
  P('brand', 'Markenglühen', { radius: 26, glow: 'hover', glowSource: 'brand', glowSize: 75 }),
  P('cyber', 'Cyber', { shape: 'hexagon', border: 'gradient', borderWidth: 4, borderColor: '#f0abfc', borderColor2: '#22d3ee', borderAnim: true, glow: 'always', glowSize: 40, hover: 'tilt' }),
  P('crystal', 'Kristall', { shape: 'octagon', border: 'gradient', borderWidth: 3, borderColor: '#a5f3fc', borderColor2: '#c4b5fd', glow: 'pulse', glowSource: 'brand', glowSize: 50, hover: 'tilt', shine: true }),
  P('dream', 'Traum', { shape: 'blob', border: 'gradient', borderWidth: 3, borderColor: '#fbcfe8', borderColor2: '#bfdbfe', borderAnim: true, glow: 'always', glowSize: 35, hover: 'float' }),
  P('ember', 'Glut', { shape: 'drop', border: 'gradient', borderWidth: 3, borderColor: '#fde047', borderColor2: '#ef4444', borderAnim: true, glow: 'pulse', glowSize: 70, hover: 'wiggle' }),
  P('crest', 'Wappen', { shape: 'shield', border: 'solid', borderWidth: 3, borderColor: '#fbbf24', glow: 'hover', glowSize: 50, shine: true }),
  P('retro', 'Retro', { shape: 'square', border: 'solid', borderWidth: 4, borderColor: '#ffffff', hover: 'bounce' }),
  P('minimal', 'Minimal', { shape: 'circle', shadow: false, hover: 'zoom' }),
];

export function hexToRgba(hex, opacity = 100) {
  const m = /^#?([\da-f]{6})$/i.exec(hex || '');
  if (!m) return hex || 'transparent';
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity / 100})`;
}

/** Womit leuchtet die Kachel: 'solid' (Farbe in --g1), 'gradient' oder 'rainbow' (wie der Rahmen). */
function glowFill(ts) {
  if (ts.glowSource !== 'border') return 'solid';
  return ts.border === 'gradient' || ts.border === 'rainbow' ? ts.border : 'solid';
}

/** Setzt die gemeinsamen Stil-Variablen auf einen Container (Kachelfläche oder Vorschau). */
export function applyStyleVars(el, ts) {
  const shape = SHAPES[ts.shape] || SHAPES.rounded;
  const k = Math.max(0, Math.min(100, ts.glowSize)) / 100;
  el.style.setProperty('--t-radius', shape.clip ? '0' : (shape.radius || `${ts.radius}%`));
  el.style.setProperty('--t-clip', shape.clip || 'none');
  el.style.setProperty('--bw', ts.border === 'none' ? '0px' : `${ts.borderWidth}px`);
  el.style.setProperty('--glow-blur', `${(6 + k * 22).toFixed(1)}px`);
  el.style.setProperty('--glow-scale', (1 + k * 0.18).toFixed(3));
  el.style.setProperty('--glow-op', (0.45 + k * 0.5).toFixed(2));
  el.style.setProperty('--c1', hexToRgba(ts.borderColor, ts.borderOpacity));
  el.style.setProperty('--c2', hexToRgba(ts.borderColor2, ts.borderOpacity));
  Object.assign(el.dataset, {
    tsBorder: ts.border,
    tsGlowfill: glowFill(ts),
    tsGlow: ts.glow,
    tsHover: ts.hover,
    tsShine: ts.shine ? '1' : '0',
    tsShadow: ts.shadow ? '1' : '0',
    tsLabels: ts.labels ? '1' : '0',
    tsBanim: ts.borderAnim ? '1' : '0',
  });
}

/** Setzt die Farben einer einzelnen Kachel (Leuchtfarbe, ggf. eigene Rahmenfarbe). */
export function applyTileVars(el, tile, ts) {
  let glow;
  if (ts.glowSource === 'brand') glow = tile?.bg || '#ffffff';
  else if (ts.glowSource === 'custom') glow = ts.glowColor;
  else glow = tile?.frame || ts.borderColor;
  el.style.setProperty('--g1', glow);
  if (tile?.frame) {
    el.dataset.frame = '1';
    el.style.setProperty('--f1', hexToRgba(tile.frame, ts.borderOpacity));
    if (ts.border === 'none') el.style.setProperty('--bw', `${Math.max(ts.borderWidth, 2)}px`);
  }
}

/** 3D-Kippen: Kachel folgt dem Mauszeiger (nur aktiv, wenn der Hover-Effekt „tilt“ gewählt ist). */
export function enableTilt(container) {
  container.addEventListener('mousemove', (e) => {
    if (container.dataset.tsHover !== 'tilt') return;
    const shape = e.target.closest?.('.tile')?.querySelector('.tile-shape');
    if (!shape) return;
    const r = shape.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    shape.style.setProperty('--rx', `${(-y * 22).toFixed(1)}deg`);
    shape.style.setProperty('--ry', `${(x * 22).toFixed(1)}deg`);
  });
  container.addEventListener('mouseout', (e) => {
    const tile = e.target.closest?.('.tile');
    if (!tile || tile.contains(e.relatedTarget)) return;
    const shape = tile.querySelector('.tile-shape');
    shape?.style.removeProperty('--rx');
    shape?.style.removeProperty('--ry');
  });
}
