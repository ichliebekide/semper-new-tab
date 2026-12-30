// Orbitwechsel: ein Knopf, zwei Umlaufbahnen, immer schneller.
import { tr } from '../i18n.js';

const TAU = Math.PI * 2;
const RINGS = [135, 215];
const HUES = ['#7dd3fc', '#a78bfa', '#34d399', '#f472b6', '#fbbf24'];

export function create(g) {
  const cx = g.W / 2, cy = g.H / 2;
  let total = 0, base = -Math.PI / 2, dir = 1, ring = 0, r = RINGS[0];
  let time = 0, cursor = 1.6, passed = 0, combo = 0, things = [], trail = [], lastTurn = 0;
  const stars = Array.from({ length: 70 }, () => [Math.random() * g.W, Math.random() * g.H, Math.random()]);

  const speed = () => Math.min(3.3, 1.45 + time * 0.021);
  const at = (s, rad) => [cx + Math.cos(base + dir * s) * rad, cy + Math.sin(base + dir * s) * rad];
  const color = () => HUES[Math.floor(passed / 25) % HUES.length];

  function spawn() {
    // Abstand wächst mit dem Tempo – die Zeit zum Reagieren bleibt immer fair
    cursor += speed() * (0.36 + Math.random() * 0.3);
    const lane = Math.random() < 0.62 ? (things.findLast((t) => t.kind === 'spike')?.lane ?? 0) ^ 1 : Math.floor(Math.random() * 2);
    things.push({ kind: 'spike', lane, s: cursor, age: 0 });
    if (Math.random() < 0.42) things.push({ kind: 'light', lane: lane ^ 1, s: cursor, age: 0 });
    else if (passed > 12 && time - lastTurn > 14 && Math.random() < 0.3) {
      lastTurn = time;
      things.push({ kind: 'turn', lane: lane ^ 1, s: cursor, age: 0 });
    }
  }
  function flip() {
    ring ^= 1;
    g.sfx('tick');
  }

  return {
    press: (k) => { if (k !== 'left' && k !== 'right') flip(); },
    click: flip,
    update(dt) {
      time += dt;
      total += speed() * dt;
      r += (RINGS[ring] - r) * Math.min(1, dt * 17);
      while (cursor < total + Math.PI * 1.25) spawn();
      const [px, py] = at(total, r);
      trail.push([px, py]);
      if (trail.length > 26) trail.shift();

      let reverse = false;
      things = things.filter((t) => {
        t.age += dt;
        const [x, y] = at(t.s, RINGS[t.lane]);
        const d = Math.hypot(x - px, y - py);
        if (t.kind === 'spike') {
          if (d < 21) {
            g.burst(px, py, color(), 44, 300);
            g.shake(18);
            g.over();
            return true;
          }
          if (total > t.s + 0.32) { passed++; g.add(1); return false; }
          return true;
        }
        if (d < 28) {
          if (t.kind === 'light') {
            combo++;
            const n = Math.min(10, 4 + combo);
            g.add(n, x, y, '#fde047');
            g.burst(x, y, '#fde047', 14);
            g.sfx('pick');
          } else reverse = true;
          return false;
        }
        if (total > t.s + 0.32) { if (t.kind === 'light') combo = 0; return false; }
        return true;
      });
      if (reverse) {
        // gleiche Stelle, andere Richtung; die Bahn vor uns ist wieder frei
        base += 2 * dir * total;
        dir *= -1;
        things.forEach((t) => { if (t.kind === 'spike') passed++; });
        things = [];
        cursor = total + 0.9;
        g.add(15, px, py - 20, '#7dd3fc');
        g.say(tr('Kehrtwende!'), cx, cy - 60, '#7dd3fc', 24);
        g.burst(px, py, '#7dd3fc', 30, 260);
        g.sfx('power');
      }
      g.info(combo > 1 ? tr('Lichterserie ×{n}', { n: combo }) : '');
    },
    draw(c) {
      c.fillStyle = '#0a0d1c';
      c.fillRect(-20, -20, g.W + 40, g.H + 40);
      c.fillStyle = '#fff';
      for (const [x, y, z] of stars) { c.globalAlpha = 0.15 + 0.5 * z; c.fillRect(x, y, 1 + z, 1 + z); }
      c.globalAlpha = 1;
      const main = color();
      g.glow(cx, cy, 290, main, 0.13);
      RINGS.forEach((rad, i) => {
        c.strokeStyle = i === ring ? main : '#475569';
        c.globalAlpha = i === ring ? 0.75 : 0.5;
        c.lineWidth = i === ring ? 2.5 : 1.5;
        c.beginPath();
        c.arc(cx, cy, rad, 0, TAU);
        c.stroke();
      });
      c.globalAlpha = 1;
      const pulse = 38 + Math.sin(time * 4) * 3;
      g.glow(cx, cy, pulse * 2.6, '#fb923c', 0.6);
      c.fillStyle = '#fb923c';
      c.beginPath();
      c.arc(cx, cy, pulse, 0, TAU);
      c.fill();
      c.fillStyle = '#431407';
      c.font = '800 26px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(passed), cx, cy + 1);

      for (const t of things) {
        const [x, y] = at(t.s, RINGS[t.lane]);
        const k = Math.min(1, t.age * 4);
        if (t.kind === 'spike') {
          c.save();
          c.translate(x, y);
          c.rotate(base + dir * t.s + time * 1.5);
          c.scale(k, k);
          c.fillStyle = '#f87171';
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const rr = i % 2 ? 7 : 16;
            c.lineTo(Math.cos((i / 10) * TAU) * rr, Math.sin((i / 10) * TAU) * rr);
          }
          c.fill();
          c.restore();
        } else {
          const col = t.kind === 'light' ? '#fde047' : '#38bdf8';
          g.glow(x, y, 26 * k, col, 0.7);
          c.fillStyle = col;
          c.beginPath();
          c.arc(x, y, (t.kind === 'light' ? 7 : 12) * k, 0, TAU);
          c.fill();
          if (t.kind === 'turn') {
            c.fillStyle = '#082f49';
            c.font = '700 17px system-ui, sans-serif';
            c.fillText('⇄', x, y + 1);
          }
        }
      }
      trail.forEach(([x, y], i) => {
        c.globalAlpha = (i / trail.length) * 0.4;
        c.fillStyle = main;
        c.beginPath();
        c.arc(x, y, 3 + (i / trail.length) * 7, 0, TAU);
        c.fill();
      });
      c.globalAlpha = 1;
      const [px, py] = at(total, r);
      g.glow(px, py, 38, main, 0.7);
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(px, py, 10, 0, TAU);
      c.fill();
    },
  };
}
