// Kristallbrecher: Wabenfelder abräumen, Serien ohne Bodenkontakt geben mehr Punkte.
import { tr } from '../i18n.js';

const TAU = Math.PI * 2;
const R = 25; // Wabenradius
const COLORS = ['#60a5fa', '#34d399', '#a78bfa', '#f472b6', '#fbbf24'];
const POWER = { wide: ['#4ade80', '↔', 'Breiter Schild'], multi: ['#fbbf24', '⁂', 'Mehr Kugeln'], slow: ['#38bdf8', '◷', 'Zeitlupe'], life: ['#f472b6', '+', 'Extraleben'] };

export function create(g) {
  const { W, H } = g;
  const pad = { x: W / 2, y: H - 34, w: 128, wide: 0 };
  let balls = [], cells = [], items = [], level = 0, lives = 3, combo = 0, slow = 0, time = 0;

  function build() {
    level++;
    const dx = R * Math.sqrt(3), dy = R * 1.5;
    const rows = Math.min(8, 4 + Math.floor(level / 2));
    const half = 9;
    cells = [];
    const seed = Math.random() * 10;
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q <= half; q++) {
        // spiegelsymmetrisches Muster, jede Ebene anders
        const v = Math.sin(q * (0.7 + (level % 4) * 0.35) + seed) + Math.cos(r * (0.9 + (level % 3) * 0.4) + seed * 1.7);
        if (v < -0.55) continue;
        const off = r % 2 ? 0.5 : 0;
        const hp = 1 + (level > 1 && v > 1.25 ? 1 : 0) + (level > 4 && v > 1.6 ? 1 : 0);
        const c = COLORS[(r + level) % COLORS.length];
        const xs = q + off === 0 ? [W / 2] : [W / 2 + (q + off) * dx, W / 2 - (q + off) * dx];
        for (const x of xs) if (x > R + 8 && x < W - R - 8) cells.push({ x, y: 64 + r * dy, hp, max: hp, c, flash: 0 });
      }
    }
    items = [];
    serve();
    g.say(tr('Ebene {n}', { n: level }), W / 2, H * 0.62, '#e9d5ff', 30);
  }
  function serve() {
    balls = [{ x: pad.x, y: pad.y - 18, vx: 0, vy: 0, stuck: true, trail: [] }];
    combo = 0;
  }
  const speed = () => Math.min(620, 365 + level * 22 + time * 0.8) * (slow > 0 ? 0.6 : 1);
  function launch() {
    for (const b of balls) if (b.stuck) {
      b.stuck = false;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      b.vx = Math.cos(a);
      b.vy = Math.sin(a);
      g.sfx('bounce');
    }
  }
  // Richtung normieren und zu flache Bahnen vermeiden
  function tidy(b) {
    let n = Math.hypot(b.vx, b.vy) || 1;
    b.vx /= n;
    b.vy /= n;
    if (Math.abs(b.vy) < 0.24) {
      b.vy = b.vy < 0 ? -0.24 : 0.24;
      n = Math.hypot(b.vx, b.vy);
      b.vx /= n;
      b.vy /= n;
    }
  }
  function strike(cell) {
    cell.hp--;
    cell.flash = 0.1;
    combo++;
    const mult = 1 + Math.floor(combo / 5);
    if (cell.hp > 0) { g.sfx('hit'); return; }
    g.add(10 * mult, cell.x, cell.y, mult > 1 ? '#fde047' : '#fff');
    g.burst(cell.x, cell.y, cell.c, 14);
    g.sfx('pick');
    if (Math.random() < 0.13) {
      const r = Math.random();
      items.push({ x: cell.x, y: cell.y, t: r < 0.36 ? 'wide' : r < 0.7 ? 'multi' : r < 0.92 ? 'slow' : 'life' });
    }
  }
  function take(t) {
    const [color, , name] = POWER[t];
    g.sfx('power');
    g.say(tr(name), pad.x, pad.y - 34, color, 20);
    if (t === 'wide') pad.wide = 14;
    else if (t === 'slow') slow = 9;
    else if (t === 'life') lives = Math.min(5, lives + 1);
    else {
      const free = balls.filter((b) => !b.stuck);
      for (const b of free.slice(0, 3)) {
        for (const s of [-0.45, 0.45]) {
          if (balls.length >= 9) break;
          const a = Math.atan2(b.vy, b.vx) + s;
          const n = { x: b.x, y: b.y, vx: Math.cos(a), vy: Math.sin(a), stuck: false, trail: [] };
          tidy(n);
          balls.push(n);
        }
      }
    }
  }

  function move(b, dist) {
    b.x += b.vx * dist;
    b.y += b.vy * dist;
    if (b.x < 9) { b.x = 9; b.vx = Math.abs(b.vx); g.sfx('bounce'); }
    if (b.x > W - 9) { b.x = W - 9; b.vx = -Math.abs(b.vx); g.sfx('bounce'); }
    if (b.y < 9) { b.y = 9; b.vy = Math.abs(b.vy); g.sfx('bounce'); }
    if (b.vy > 0 && b.y > pad.y - 16 && b.y < pad.y + 10 && Math.abs(b.x - pad.x) < pad.w / 2 + 8) {
      const f = Math.max(-1, Math.min(1, (b.x - pad.x) / (pad.w / 2)));
      const a = -Math.PI / 2 + f * 1.08;
      b.vx = Math.cos(a);
      b.vy = Math.sin(a);
      b.y = pad.y - 16;
      combo = 0;
      g.sfx('bounce');
    }
    for (const cell of cells) {
      const dx = b.x - cell.x, dy = b.y - cell.y;
      const d = Math.hypot(dx, dy);
      if (cell.hp <= 0 || d > R + 6) continue;
      const nx = dx / (d || 1), ny = dy / (d || 1);
      const dot = b.vx * nx + b.vy * ny;
      if (dot >= 0) continue;
      b.vx -= 2 * dot * nx;
      b.vy -= 2 * dot * ny;
      tidy(b);
      strike(cell);
      break;
    }
  }

  build();
  return {
    press: (k) => { if (k === 'fire' || k === 'up') launch(); },
    click: launch,
    update(dt) {
      if (balls.some((b) => !b.stuck)) time += dt;
      pad.wide -= dt;
      slow -= dt;
      pad.w += ((pad.wide > 0 ? 196 : 128) - pad.w) * Math.min(1, dt * 8);
      if (g.pointer.fresh) pad.x += (g.pointer.x - pad.x) * Math.min(1, dt * 26);
      else pad.x += (g.keys.has('right') - g.keys.has('left')) * 720 * dt;
      pad.x = Math.max(pad.w / 2 + 4, Math.min(W - pad.w / 2 - 4, pad.x));

      for (const b of balls) {
        if (b.stuck) { b.x = pad.x; b.y = pad.y - 18; continue; }
        b.trail.push([b.x, b.y]);
        if (b.trail.length > 10) b.trail.shift();
        // kleine Teilschritte, damit schnelle Kugeln nichts durchdringen
        const dist = speed() * dt, n = Math.ceil(dist / 6);
        for (let i = 0; i < n; i++) move(b, dist / n);
      }
      cells.forEach((c) => { c.flash -= dt; });
      cells = cells.filter((c) => c.hp > 0);
      items = items.filter((i) => {
        i.y += 150 * dt;
        if (Math.abs(i.y - pad.y) < 20 && Math.abs(i.x - pad.x) < pad.w / 2 + 14) { take(i.t); return false; }
        return i.y < H + 20;
      });
      balls = balls.filter((b) => b.y < H + 14);
      if (!cells.length) {
        g.add(100 * level);
        g.sfx('win');
        build();
      } else if (!balls.length) {
        lives--;
        g.shake(14);
        g.sfx('bad');
        if (lives <= 0) { g.over(); return; }
        serve();
      }
      const mult = 1 + Math.floor(combo / 5);
      g.info(`${'♥'.repeat(lives)}  ${tr('Ebene {n}', { n: level })}${mult > 1 ? `  ×${mult}` : ''}`);
    },
    draw(c) {
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1b0f30');
      bg.addColorStop(1, '#0c0817');
      c.fillStyle = bg;
      c.fillRect(-20, -20, W + 40, H + 40);
      for (const k of cells) {
        c.globalAlpha = 0.45 + 0.55 * (k.hp / k.max);
        c.fillStyle = k.flash > 0 ? '#fff' : k.c;
        c.beginPath();
        for (let i = 0; i < 6; i++) c.lineTo(k.x + Math.sin((i / 6) * TAU) * (R - 2), k.y + Math.cos((i / 6) * TAU) * (R - 2));
        c.fill();
        // Facetten für den Kristall-Look
        c.globalAlpha = 0.28;
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(k.x, k.y);
        for (const i of [2, 3, 4]) c.lineTo(k.x + Math.sin((i / 6) * TAU) * (R - 2), k.y + Math.cos((i / 6) * TAU) * (R - 2));
        c.fill();
        c.globalAlpha = 1;
        if (k.max > 1) {
          c.strokeStyle = 'rgba(255,255,255,0.85)';
          c.lineWidth = k.hp;
          c.beginPath();
          c.arc(k.x, k.y, 9, 0, TAU);
          c.stroke();
        }
      }
      for (const i of items) {
        const [color, sign] = POWER[i.t];
        g.glow(i.x, i.y, 32, color, 0.5);
        c.fillStyle = color;
        c.beginPath();
        c.arc(i.x, i.y, 13, 0, TAU);
        c.fill();
        c.fillStyle = '#160b26';
        c.font = '700 17px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(sign, i.x, i.y + 1);
      }
      for (const b of balls) {
        b.trail.forEach(([x, y], i) => {
          c.globalAlpha = (i / b.trail.length) * 0.35;
          c.fillStyle = slow > 0 ? '#7dd3fc' : '#e9d5ff';
          c.beginPath();
          c.arc(x, y, 3 + i * 0.4, 0, TAU);
          c.fill();
        });
        c.globalAlpha = 1;
        g.glow(b.x, b.y, 28, '#c4b5fd', 0.6);
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(b.x, b.y, 8, 0, TAU);
        c.fill();
      }
      g.glow(pad.x, pad.y, pad.w * 0.7, '#a78bfa', 0.25);
      c.fillStyle = pad.wide > 0 && (pad.wide > 3 || Math.floor(pad.wide * 5) % 2) ? '#86efac' : '#e2e8f0';
      c.beginPath();
      c.roundRect(pad.x - pad.w / 2, pad.y - 7, pad.w, 14, 7);
      c.fill();
      if (balls[0]?.stuck) {
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.font = '500 17px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('Klick oder Leertaste zum Starten'), W / 2, H * 0.74);
      }
    },
  };
}
