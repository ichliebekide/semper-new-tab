// Sternenpilot: ausweichen, schießen, Verstärkungen sammeln.
import { tr } from '../i18n.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const ROCK = ['#64748b', '#78716c', '#6b7280'];
const POWER = {
  double: ['#fde047', '»', 'Doppelschuss'],
  shield: ['#38bdf8', '◯', 'Schutzschild'],
  life: ['#4ade80', '+', 'Extraleben'],
  blast: ['#f472b6', '✺', 'Druckwelle'],
};

export function create(g) {
  const { W, H } = g;
  const stars = Array.from({ length: 90 }, () => ({ x: rnd(0, W), y: rnd(0, H), z: rnd(0.2, 1) }));
  const ship = { x: W / 2, y: H - 90, vx: 0, inv: 1.5, cool: 0, double: 0, shield: false };
  let lives = 3, time = 0, nextRock = 0.6, nextDrone = 9, kills = 0, wave = 0;
  let shots = [], rocks = [], drones = [], bolts = [], items = [];

  const rock = (x, y, r, vx, vy) => ({
    x, y, r, vx, vy, hp: Math.ceil(r / 14), a: rnd(0, TAU), s: rnd(-1.5, 1.5), c: ROCK[Math.floor(rnd(0, 3))], flash: 0,
    pts: Array.from({ length: 10 }, (_, i) => [(i / 10) * TAU, rnd(0.76, 1.08)]),
  });
  const near = (a, b, d) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < d * d;

  function drop(x, y, chance) {
    if (Math.random() > chance) return;
    const r = Math.random();
    items.push({ x, y, t: r < 0.4 ? 'double' : r < 0.72 ? 'shield' : r < 0.9 ? 'blast' : 'life' });
  }
  function breakRock(k) {
    g.burst(k.x, k.y, k.c, 12);
    g.sfx('boom');
    g.add(k.r > 32 ? 20 : 10, k.x, k.y, '#fde68a');
    if (k.r > 32) for (const d of [-1, 1]) rocks.push(rock(k.x + d * k.r * 0.4, k.y, k.r * 0.55, k.vx + d * rnd(40, 90), k.vy * 1.05));
    drop(k.x, k.y, 0.09);
    kills++;
  }
  function breakDrone(d) {
    g.burst(d.x, d.y, '#fb7185', 22, 240);
    g.sfx('boom');
    g.add(50, d.x, d.y, '#fda4af');
    drop(d.x, d.y, 0.3);
    kills++;
  }
  function hurt() {
    if (ship.inv > 0) return;
    if (ship.shield) {
      ship.shield = false;
      ship.inv = 1;
      g.burst(ship.x, ship.y, '#38bdf8', 26, 260);
      g.sfx('bad');
      return;
    }
    lives--;
    ship.inv = 2;
    ship.double = 0;
    g.shake(18);
    g.burst(ship.x, ship.y, '#f87171', 34, 280);
    g.sfx('boom');
    if (lives <= 0) g.over();
  }
  function take(it) {
    const [color, , name] = POWER[it.t];
    g.sfx('power');
    g.say(tr(name), it.x, it.y, color, 20);
    if (it.t === 'double') ship.double = 10;
    else if (it.t === 'shield') ship.shield = true;
    else if (it.t === 'life') lives = Math.min(5, lives + 1);
    else {
      g.shake(10);
      g.burst(ship.x, ship.y, '#f472b6', 60, 620);
      const all = rocks;
      rocks = [];
      all.forEach((k) => { g.burst(k.x, k.y, k.c, 10); g.add(10); });
      drones.splice(0).forEach(breakDrone);
      bolts = [];
    }
  }

  return {
    update(dt) {
      time += dt;
      const hard = Math.min(1, time / 150);
      for (const s of stars) { s.y += (40 + 190 * s.z) * dt; if (s.y > H) { s.y = 0; s.x = rnd(0, W); } }

      // Steuerung: zuletzt benutztes Gerät gewinnt
      const ox = ship.x;
      if (g.pointer.fresh) {
        const k = Math.min(1, dt * 13);
        ship.x += (g.pointer.x - ship.x) * k;
        ship.y += (g.pointer.y - ship.y) * k;
      } else {
        const dx = g.keys.has('right') - g.keys.has('left'), dy = g.keys.has('down') - g.keys.has('up');
        const v = 440 / (dx && dy ? Math.SQRT2 : 1);
        ship.x += dx * v * dt;
        ship.y += dy * v * dt;
      }
      ship.x = Math.max(22, Math.min(W - 22, ship.x));
      ship.y = Math.max(60, Math.min(H - 26, ship.y));
      ship.vx += ((ship.x - ox) / Math.max(dt, 0.001) - ship.vx) * Math.min(1, dt * 10);
      ship.inv -= dt;
      ship.double -= dt;
      ship.cool -= dt;
      if (ship.cool <= 0) {
        ship.cool = 0.17;
        for (const o of ship.double > 0 ? [-11, 11] : [0]) shots.push({ x: ship.x + o, y: ship.y - 22 });
        g.sfx('shoot');
      }

      nextRock -= dt;
      if (nextRock <= 0) {
        const r = rnd(15, 24 + 26 * Math.min(1, 0.3 + hard));
        rocks.push(rock(rnd(30, W - 30), -r, r, rnd(-55, 55) * (1 + hard), rnd(95, 165) * (1 + hard * 0.9)));
        nextRock = rnd(0.45, 0.95) * (1 - 0.6 * hard);
      }
      nextDrone -= dt;
      if (nextDrone <= 0) {
        const n = 1 + Math.floor(hard * 3);
        const x = rnd(180, W - 180);
        for (let i = 0; i < n; i++) drones.push({ x0: x, x, y: -30 - i * 58, p: i * 0.6, hp: 3, cool: rnd(0.8, 2), flash: 0 });
        nextDrone = rnd(6, 10) * (1 - 0.4 * hard);
      }

      shots.forEach((s) => { s.y -= 760 * dt; });
      for (const k of rocks) {
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.a += k.s * dt;
        k.flash -= dt;
        if ((k.x < k.r && k.vx < 0) || (k.x > W - k.r && k.vx > 0)) k.vx *= -1;
      }
      for (const d of drones) {
        d.y += 74 * dt;
        d.x = d.x0 + Math.sin(d.y / 62 + d.p) * 130;
        d.flash -= dt;
        d.cool -= dt;
        if (d.cool <= 0 && d.y > 0 && d.y < H * 0.6) {
          const a = Math.atan2(ship.y - d.y, ship.x - d.x);
          bolts.push({ x: d.x, y: d.y, vx: Math.cos(a) * 225, vy: Math.sin(a) * 225 });
          d.cool = rnd(1.6, 2.8);
        }
      }
      bolts.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; });
      items.forEach((i) => { i.y += 95 * dt; });

      const dead = new Set();
      for (const s of shots) {
        const k = rocks.find((r) => !dead.has(r) && near(s, r, r.r + 4));
        const d = !k && drones.find((r) => !dead.has(r) && near(s, r, 22));
        const t = k || d;
        if (!t) continue;
        s.y = -99;
        t.hp--;
        t.flash = 0.07;
        if (t.hp <= 0) dead.add(t);
      }
      const goneRocks = rocks.filter((k) => dead.has(k));
      const goneDrones = drones.filter((d) => dead.has(d));
      rocks = rocks.filter((k) => !dead.has(k) && k.y < H + 60);
      drones = drones.filter((d) => !dead.has(d) && d.y < H + 60);
      goneRocks.forEach(breakRock);
      goneDrones.forEach(breakDrone);
      shots = shots.filter((s) => s.y > -20);
      bolts = bolts.filter((b) => b.y < H + 20 && b.y > -20 && b.x > -20 && b.x < W + 20);

      const crashed = rocks.find((k) => near(k, ship, k.r + 11));
      if (crashed && ship.inv <= 0) { rocks.splice(rocks.indexOf(crashed), 1); g.burst(crashed.x, crashed.y, crashed.c, 14); hurt(); }
      const ram = drones.find((d) => near(d, ship, 32));
      if (ram && ship.inv <= 0) { drones.splice(drones.indexOf(ram), 1); g.burst(ram.x, ram.y, '#fb7185', 14); hurt(); }
      const bolt = bolts.find((b) => near(b, ship, 15));
      if (bolt && ship.inv <= 0) { bolts.splice(bolts.indexOf(bolt), 1); hurt(); }
      items = items.filter((i) => {
        if (near(i, ship, 36)) { take(i); return false; }
        return i.y < H + 30;
      });

      const w = Math.floor(time / 30);
      if (w > wave) { wave = w; g.add(100); g.say(tr('30 Sekunden überlebt! +100'), W / 2, H / 2, '#a5f3fc', 26); g.sfx('win'); }
      g.info(`${'♥'.repeat(Math.max(0, lives))}`);
    },

    draw(c) {
      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070b1d');
      bg.addColorStop(1, '#141a3a');
      c.fillStyle = bg;
      c.fillRect(-20, -20, W + 40, H + 40);
      c.fillStyle = '#fff';
      for (const s of stars) { c.globalAlpha = 0.2 + 0.7 * s.z; c.fillRect(s.x, s.y, 1 + s.z, 2 + s.z * 5); }
      c.globalAlpha = 1;

      for (const i of items) {
        const [color, sign] = POWER[i.t];
        g.glow(i.x, i.y, 34, color, 0.5);
        c.fillStyle = '#0b1026';
        c.strokeStyle = color;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(i.x, i.y, 14, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = color;
        c.font = '700 17px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(sign, i.x, i.y + 1);
      }
      c.strokeStyle = '#fde047';
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      for (const s of shots) { c.moveTo(s.x, s.y); c.lineTo(s.x, s.y + 13); }
      c.stroke();

      for (const k of rocks) {
        c.save();
        c.translate(k.x, k.y);
        c.rotate(k.a);
        c.fillStyle = k.flash > 0 ? '#e2e8f0' : k.c;
        c.strokeStyle = 'rgba(255,255,255,0.28)';
        c.lineWidth = 2;
        c.beginPath();
        for (const [a, r] of k.pts) c.lineTo(Math.cos(a) * r * k.r, Math.sin(a) * r * k.r);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(0,0,0,0.2)';
        c.beginPath();
        c.arc(k.r * 0.25, -k.r * 0.2, k.r * 0.22, 0, TAU);
        c.arc(-k.r * 0.35, k.r * 0.25, k.r * 0.15, 0, TAU);
        c.fill();
        c.restore();
      }
      for (const d of drones) {
        g.glow(d.x, d.y, 40, '#fb7185', 0.35);
        c.fillStyle = d.flash > 0 ? '#fff' : '#9f1239';
        c.beginPath();
        c.moveTo(d.x, d.y + 18);
        c.lineTo(d.x + 22, d.y - 6);
        c.lineTo(d.x + 9, d.y - 15);
        c.lineTo(d.x - 9, d.y - 15);
        c.lineTo(d.x - 22, d.y - 6);
        c.fill();
        c.fillStyle = '#fecdd3';
        c.beginPath();
        c.arc(d.x, d.y - 2, 5, 0, TAU);
        c.fill();
      }
      for (const b of bolts) {
        g.glow(b.x, b.y, 16, '#fb7185', 0.8);
        c.fillStyle = '#fff1f2';
        c.beginPath();
        c.arc(b.x, b.y, 4, 0, TAU);
        c.fill();
      }

      if (lives <= 0) return;
      if (ship.inv > 0 && Math.floor(ship.inv * 10) % 2) c.globalAlpha = 0.35;
      c.save();
      c.translate(ship.x, ship.y);
      c.rotate(Math.max(-0.4, Math.min(0.4, ship.vx / 1500)));
      c.fillStyle = '#fb923c';
      c.beginPath();
      c.moveTo(-6, 13);
      c.lineTo(0, 25 + Math.random() * 11);
      c.lineTo(6, 13);
      c.fill();
      c.fillStyle = '#38bdf8';
      c.beginPath();
      c.moveTo(0, -23);
      c.lineTo(19, 17);
      c.lineTo(0, 9);
      c.lineTo(-19, 17);
      c.fill();
      c.fillStyle = '#e0f2fe';
      c.beginPath();
      c.ellipse(0, -4, 3.6, 8, 0, 0, TAU);
      c.fill();
      c.restore();
      if (ship.shield) {
        c.strokeStyle = 'rgba(125,211,252,0.9)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(ship.x, ship.y, 31, 0, TAU);
        c.stroke();
        g.glow(ship.x, ship.y, 42, '#38bdf8', 0.3);
      }
      c.globalAlpha = 1;
      if (ship.double > 0) {
        c.fillStyle = '#fde047';
        c.fillRect(ship.x - 20, ship.y + 38, 4 * ship.double, 3);
      }
    },
  };
}
