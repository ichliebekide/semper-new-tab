// Animierte Hintergrund-Effekte (Canvas 2D). Dieses Modul zeichnet nur –
// Einstellungen, Auswahl und Seitenanbindung liegen in fx.js.

export const DEFAULT_FX = {
  type: 'none',
  amount: 100,
  speed: 100,
  size: 100,
  opacity: 90,
  autoColor: true,
  color: '#7dd3fc',
  color2: '#c084fc',
  mouse: true,
  trail: false,
  eco: false,
};

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function hexRgb(hex) {
  const n = parseInt(String(hex).slice(1), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex, a) => `rgba(${hexRgb(hex).join(',')},${a})`;

/* ---------- Vorgerenderte Bilder (viel schneller als Verläufe pro Partikel) ---------- */

// Läuft auch im Worker (fxworker.js), dort gibt es kein document
function newCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const sprites = new Map();
function sprite(key, w, h, paint) {
  let c = sprites.get(key);
  if (!c) {
    // Beim Ziehen am Farbregler entstehen viele Farben → Speicher begrenzen
    if (sprites.size > 120) sprites.clear();
    c = newCanvas(w, h);
    paint(c.getContext('2d'));
    sprites.set(key, c);
  }
  return c;
}

const glow = (color) => sprite(`glow${color}`, 64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, rgba(color, 1));
  r.addColorStop(0.18, rgba(color, 0.75));
  r.addColorStop(0.45, rgba(color, 0.22));
  r.addColorStop(1, rgba(color, 0));
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const soft = (color) => sprite(`soft${color}`, 128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, rgba(color, 0.9));
  r.addColorStop(0.5, rgba(color, 0.35));
  r.addColorStop(1, rgba(color, 0));
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

function dot(ctx, img, x, y, r, a) {
  if (a <= 0.003) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
}

/* ---------- Effekte ----------
   make(e) liefert { draw(dt, t), click?(x, y) }.
   e: ctx, w, h, amount/speed/size (1 = normal), pal (Farben), light, mouse {x, y, on} */

function stars(e) {
  const n = Math.round(e.area / 2600 * e.amount);
  const list = Array.from({ length: n }, () => ({
    x: Math.random(), y: Math.random(), z: rnd(0.15, 1) ** 2, c: pick(e.pal), p: rnd(0, TAU), f: rnd(0.6, 2.4),
  }));
  let px = 0, py = 0, shoot = null, next = rnd(1.5, 5);
  return {
    draw(dt, t) {
      const { ctx, w, h } = e;
      px += ((e.mouse.on ? e.mouse.x / w - 0.5 : 0) - px) * Math.min(1, dt * 3);
      py += ((e.mouse.on ? e.mouse.y / h - 0.5 : 0) - py) * Math.min(1, dt * 3);
      for (const s of list) {
        s.x -= dt * 0.006 * s.z * e.speed;
        if (s.x < -0.02) { s.x = 1.02; s.y = Math.random(); }
        const tw = 0.6 + 0.4 * Math.sin(t * s.f + s.p);
        dot(ctx, glow(s.c), s.x * w - px * 50 * s.z, s.y * h - py * 50 * s.z, (1.3 + 4.4 * s.z) * e.size, tw * (0.4 + 0.6 * s.z));
      }
      next -= dt * e.speed;
      if (next < 0) {
        shoot = { x: rnd(0.1, 0.9) * w, y: rnd(0, 0.4) * h, a: rnd(0.35, 0.8), dir: Math.random() < 0.5 ? 1 : -1, life: 1 };
        next = rnd(4, 10);
      }
      if (shoot) {
        const vx = Math.cos(shoot.a) * shoot.dir, vy = Math.sin(shoot.a);
        shoot.x += vx * 820 * dt;
        shoot.y += vy * 820 * dt;
        shoot.life -= dt * 1.3;
        if (shoot.life <= 0) { shoot = null; return; }
        const len = 150 * e.size;
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - vx * len, shoot.y - vy * len);
        g.addColorStop(0, rgba(e.pal[0], shoot.life));
        g.addColorStop(1, rgba(e.pal[0], 0));
        ctx.globalAlpha = 1;
        ctx.strokeStyle = g;
        ctx.lineWidth = 2 * e.size;
        ctx.beginPath();
        ctx.moveTo(shoot.x, shoot.y);
        ctx.lineTo(shoot.x - vx * len, shoot.y - vy * len);
        ctx.stroke();
      }
    },
  };
}

function warp(e) {
  const n = Math.round(Math.min(900, e.area / 3200) * e.amount);
  const spawn = (s, z = 1) => Object.assign(s, { x: rnd(-1, 1), y: rnd(-1, 1), z, c: pick(e.pal) });
  const list = Array.from({ length: n }, () => spawn({}, rnd(0.05, 1)));
  let cx = 0.5, cy = 0.5;
  return {
    draw(dt) {
      const { ctx, w, h } = e;
      const k = Math.min(1, dt * 2);
      cx += ((e.mouse.on ? 0.5 + (e.mouse.x / w - 0.5) * 0.35 : 0.5) - cx) * k;
      cy += ((e.mouse.on ? 0.5 + (e.mouse.y / h - 0.5) * 0.35 : 0.5) - cy) * k;
      const f = Math.max(w, h) * 0.5;
      ctx.lineCap = 'round';
      for (const s of list) {
        s.z -= dt * 0.28 * e.speed;
        if (s.z < 0.03) { spawn(s); continue; }
        const x = cx * w + (s.x / s.z) * f, y = cy * h + (s.y / s.z) * f;
        if (x < -80 || x > w + 80 || y < -80 || y > h + 80) { spawn(s); continue; }
        const z2 = s.z + 0.035 * Math.max(0.5, e.speed);
        ctx.globalAlpha = Math.min(1, (1 - s.z) * 1.4);
        ctx.strokeStyle = s.c;
        ctx.lineWidth = (0.5 + (1 - s.z) * 2.2) * e.size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cx * w + (s.x / z2) * f, cy * h + (s.y / z2) * f);
        ctx.stroke();
      }
    },
  };
}

function network(e) {
  const n = Math.min(190, Math.round(e.area / 12500 * e.amount));
  const reach = 135 * Math.sqrt(e.size);
  const list = Array.from({ length: n }, () => ({
    x: rnd(0, e.w), y: rnd(0, e.h), vx: rnd(-22, 22), vy: rnd(-22, 22), r: rnd(1.4, 3), c: pick(e.pal),
  }));
  return {
    draw(dt) {
      const { ctx, w, h, mouse } = e;
      ctx.lineWidth = 1;
      for (const p of list) {
        p.x += p.vx * dt * e.speed;
        p.y += p.vy * dt * e.speed;
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;
      }
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        ctx.strokeStyle = p.c;
        for (let j = i + 1; j < list.length; j++) {
          const q = list[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          const d = dx * dx + dy * dy;
          if (d > reach * reach) continue;
          ctx.globalAlpha = (1 - Math.sqrt(d) / reach) * 0.5;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
        if (mouse.on) {
          const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
          if (d < reach * 1.5) {
            ctx.globalAlpha = (1 - d / (reach * 1.5)) * 0.9;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
        dot(ctx, glow(p.c), p.x, p.y, p.r * 3 * e.size, 1);
      }
    },
  };
}

function aurora(e) {
  const strip = (c) => sprite(`strip${c}`, 1, 128, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, rgba(c, 0));
    l.addColorStop(0.62, rgba(c, 0.55));
    l.addColorStop(0.85, rgba(c, 0.95));
    l.addColorStop(1, rgba(c, 0));
    g.fillStyle = l;
    g.fillRect(0, 0, 1, 128);
  });
  // klein zeichnen und weich hochskalieren – das ergibt den fließenden Look fast gratis
  // höchstens 200 Spalten, sonst wird es auf breiten Monitoren teuer
  const S = Math.max(9, e.w / 200);
  const buf = newCanvas(Math.max(1, Math.ceil(e.w / S)), Math.max(1, Math.ceil(e.h / S)));
  const g = buf.getContext('2d');
  const bands = Array.from({ length: Math.max(1, Math.round(4 * e.amount)) }, (_, i) => ({
    c: e.pal[i % e.pal.length], y: 0.34 + (i % 4) * 0.09, p: i * 1.9, f: 1 + i * 0.23,
  }));
  return {
    draw(dt, t0) {
      const t = t0 * 0.35 * e.speed;
      g.clearRect(0, 0, buf.width, buf.height);
      g.globalCompositeOperation = e.light ? 'source-over' : 'lighter';
      const shift = e.mouse.on ? (e.mouse.x / e.w - 0.5) * 0.6 : 0;
      for (const b of bands) {
        const img = strip(b.c);
        for (let x = 0; x < buf.width; x++) {
          const u = x / buf.width;
          const wave = Math.sin(u * 4.2 * b.f + t + b.p + shift) * 0.09 + Math.sin(u * 9.1 - t * 1.4 + b.p) * 0.035;
          const len = (0.34 + 0.14 * Math.sin(u * 6.3 + t * 0.8 + b.p * 2)) * e.size;
          const a = 0.32 + 0.24 * Math.sin(u * 15 + t * 2.1 + b.p) + 0.14 * Math.sin(u * 41 - t * 3);
          if (a <= 0) continue;
          g.globalAlpha = Math.min(0.8, a);
          g.drawImage(img, x, (b.y + wave - len + 0.12) * buf.height, 1, len * buf.height);
        }
      }
      e.ctx.globalAlpha = 1;
      e.ctx.imageSmoothingEnabled = true;
      e.ctx.imageSmoothingQuality = 'high';
      e.ctx.drawImage(buf, 0, 0, e.w, e.h);
    },
  };
}

function clouds(e) {
  const list = Array.from({ length: Math.max(3, Math.round(8 * e.amount)) }, (_, i) => ({
    c: e.pal[i % e.pal.length], a: rnd(0, TAU), b: rnd(0, TAU), fa: rnd(0.12, 0.3), fb: rnd(0.12, 0.3), r: rnd(0.28, 0.5),
  }));
  return {
    draw(dt, t0) {
      const t = t0 * e.speed;
      const m = Math.max(e.w, e.h);
      list.forEach((b, i) => {
        let x = (0.5 + 0.52 * Math.sin(t * b.fa + b.a)) * e.w;
        let y = (0.5 + 0.52 * Math.cos(t * b.fb + b.b)) * e.h;
        if (e.mouse.on && i % 3 === 0) { x += (e.mouse.x - x) * 0.3; y += (e.mouse.y - y) * 0.3; }
        dot(e.ctx, soft(b.c), x, y, b.r * m * e.size * (1 + 0.12 * Math.sin(t * 0.5 + b.a)), 0.55);
      });
    },
  };
}

function snow(e) {
  const n = Math.round(Math.min(700, e.area / 5200) * e.amount);
  const list = Array.from({ length: n }, () => ({
    x: rnd(0, e.w), y: rnd(0, e.h), z: rnd(0.25, 1), p: rnd(0, TAU), c: pick(e.pal), vx: 0,
  }));
  return {
    draw(dt, t) {
      const { ctx, w, h, mouse } = e;
      const wind = Math.sin(t * 0.13) * 16;
      for (const s of list) {
        if (mouse.on) {
          const dx = s.x - mouse.x, dy = s.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 110) s.vx += (dx / (d || 1)) * (110 - d) * 5 * dt;
        }
        s.vx *= 1 - Math.min(1, dt * 1.6);
        s.x += (wind * s.z + Math.sin(t * 0.9 + s.p) * 14 + s.vx) * dt * e.speed;
        s.y += (22 + 58 * s.z) * dt * e.speed;
        if (s.y > h + 12) { s.y = -12; s.x = rnd(0, w); }
        if (s.x < -12) s.x = w + 12; else if (s.x > w + 12) s.x = -12;
        dot(ctx, glow(s.c), s.x, s.y, (2.4 + 6.2 * s.z) * e.size, 0.4 + 0.6 * s.z);
      }
    },
  };
}

function rain(e) {
  const n = Math.round(Math.min(650, e.area / 4600) * e.amount);
  const list = Array.from({ length: n }, () => ({ x: rnd(0, e.w), y: rnd(0, e.h), z: rnd(0.3, 1), c: pick(e.pal) }));
  const splash = [];
  let lean = 0.12;
  return {
    draw(dt) {
      const { ctx, w, h } = e;
      const goal = e.mouse.on ? (e.mouse.x / w - 0.5) * 0.7 : 0.12;
      lean += (goal - lean) * Math.min(1, dt * 2);
      ctx.lineCap = 'round';
      for (const p of list) {
        const v = (520 + 620 * p.z) * e.speed;
        p.y += v * dt;
        p.x += v * lean * dt;
        if (p.y > h) {
          if (p.z > 0.65 && splash.length < 160) splash.push({ x: p.x, y: h - rnd(0, 14), l: 1, c: p.c });
          p.y = rnd(-80, -10);
          p.x = rnd(-0.4, 1.4) * w;
        }
        const len = (10 + 20 * p.z) * e.size;
        ctx.globalAlpha = 0.18 + 0.4 * p.z;
        ctx.strokeStyle = p.c;
        ctx.lineWidth = (0.6 + p.z) * e.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - len * lean, p.y - len);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (let i = splash.length - 1; i >= 0; i--) {
        const s = splash[i];
        s.l -= dt * 3.2;
        if (s.l <= 0) { splash.splice(i, 1); continue; }
        ctx.globalAlpha = s.l * 0.6;
        ctx.strokeStyle = s.c;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, (1 - s.l) * 13 * e.size, (1 - s.l) * 4 * e.size, 0, 0, TAU);
        ctx.stroke();
      }
    },
  };
}

function fireflies(e) {
  const n = Math.round(Math.min(130, e.area / 19000) * e.amount);
  const list = Array.from({ length: n }, () => ({
    x: rnd(0, e.w), y: rnd(0, e.h), a: rnd(0, TAU), p: rnd(0, TAU), f: rnd(0.5, 1.4), r: rnd(9, 22), c: pick(e.pal),
  }));
  return {
    draw(dt, t) {
      const { ctx, w, h, mouse } = e;
      for (const s of list) {
        s.a += rnd(-2.6, 2.6) * dt * 2;
        if (mouse.on) {
          const dx = mouse.x - s.x, dy = mouse.y - s.y, d = Math.hypot(dx, dy);
          if (d < 260 && d > 40) {
            const turn = Math.atan2(dy, dx) - s.a;
            s.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * dt * 2.2;
          }
        }
        s.x += Math.cos(s.a) * 30 * dt * e.speed;
        s.y += Math.sin(s.a) * 30 * dt * e.speed;
        if (s.x < -20) s.x = w + 20; else if (s.x > w + 20) s.x = -20;
        if (s.y < -20) s.y = h + 20; else if (s.y > h + 20) s.y = -20;
        const a = Math.max(0, Math.sin(t * s.f + s.p)) ** 1.5;
        dot(ctx, glow(s.c), s.x, s.y, s.r * e.size * (0.7 + 0.5 * a), 0.08 + 0.92 * a);
      }
    },
  };
}

function bubbles(e) {
  const n = Math.round(Math.min(90, e.area / 26000) * e.amount);
  const spawn = (b, y) => Object.assign(b, { x: rnd(0, e.w), y, r: rnd(7, 34) * e.size, p: rnd(0, TAU), c: pick(e.pal) });
  const list = Array.from({ length: n }, () => spawn({}, rnd(0, e.h)));
  const pops = [];
  const pop = (b) => { pops.push({ x: b.x, y: b.y, r: b.r, l: 1, c: b.c }); spawn(b, e.h + 50); };
  const body = (c) => sprite(`bubble${c}`, 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 30, 64, 64, 62);
    r.addColorStop(0, rgba(c, 0.03));
    r.addColorStop(0.75, rgba(c, 0.14));
    r.addColorStop(0.96, rgba(c, 0.75));
    r.addColorStop(1, rgba(c, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    g.ellipse(43, 38, 13, 7, -0.75, 0, TAU);
    g.fill();
  });
  return {
    draw(dt, t) {
      const { ctx, mouse } = e;
      for (const b of list) {
        b.y -= (16 + 700 / b.r) * dt * e.speed;
        b.x += Math.sin(t * 0.8 + b.p) * 14 * dt * e.speed;
        if (b.y < -b.r) spawn(b, e.h + b.r);
        if (mouse.on && Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r) { pop(b); continue; }
        dot(ctx, body(b.c), b.x, b.y, b.r, 0.85);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.l -= dt * 2.8;
        if (p.l <= 0) { pops.splice(i, 1); continue; }
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU, d = p.r * (1 + (1 - p.l) * 0.9);
          dot(ctx, glow(p.c), p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 5 * p.l + 1, p.l);
        }
      }
    },
  };
}

const GLYPHS = 'SEMPER0123456789<>{}[]/=+*#%&?~^ΣΔΩλπ';
function code(e) {
  const cell = 17 * e.size;
  const cols = Math.ceil(e.w / cell);
  const rows = Math.ceil(e.h / cell);
  const atlas = (c) => sprite(`glyphs${c}`, GLYPHS.length * 32, 32, (g) => {
    g.font = '600 25px ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c;
    [...GLYPHS].forEach((ch, i) => g.fillText(ch, i * 32 + 16, 17));
  });
  const rand = () => Math.floor(Math.random() * GLYPHS.length);
  const make = (s, first) => Object.assign(s, {
    col: Math.floor(rnd(0, cols)), y: first ? rnd(-rows * 0.3, rows * 1.3) : rnd(-rows * 0.5, 0),
    v: rnd(6, 17), len: Math.round(rnd(8, 22)), g: Array.from({ length: 24 }, rand), c: pick(e.pal),
  });
  const list = Array.from({ length: Math.max(3, Math.round(cols * 0.75 * e.amount)) }, () => make({}, true));
  const head = e.light ? '#0f172a' : '#ffffff';
  return {
    draw(dt) {
      const { ctx } = e;
      for (const s of list) {
        s.y += s.v * dt * e.speed;
        if (s.y - s.len > rows) make(s, false);
        if (Math.random() < dt * 6) s.g[Math.floor(rnd(0, 24))] = rand();
        const top = Math.floor(s.y);
        for (let k = 0; k < s.len; k++) {
          const row = top - k;
          if (row < 0 || row > rows) continue;
          ctx.globalAlpha = k === 0 ? 1 : (1 - k / s.len) * 0.75;
          const img = atlas(k === 0 ? head : s.c);
          ctx.drawImage(img, s.g[((row % 24) + 24) % 24] * 32, 0, 32, 32, s.col * cell, row * cell, cell, cell);
        }
      }
    },
  };
}

function waves(e) {
  const n = Math.max(2, Math.round(5 * e.amount));
  return {
    draw(dt, t0) {
      const { ctx, w, h } = e;
      const t = t0 * e.speed;
      const lift = e.mouse.on ? (0.5 - e.mouse.y / h) * 0.08 : 0;
      for (let i = 0; i < n; i++) {
        const k = i / Math.max(1, n - 1);
        const base = h * (1 - (0.36 - 0.24 * k) * e.size - lift * (1 - k));
        const amp = h * (0.045 - 0.02 * k) * e.size;
        const y = (x) => base + Math.sin((x / w) * (4 + i * 1.3) + t * (0.32 + 0.16 * i) * (i % 2 ? -1 : 1) + i * 2) * amp
          + Math.sin((x / w) * (9 + i) - t * 0.42 + i) * amp * 0.35;
        const c = e.pal[i % e.pal.length];
        const g = ctx.createLinearGradient(0, base - amp, 0, h);
        g.addColorStop(0, rgba(c, 0.42));
        g.addColorStop(1, rgba(c, 0.08));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, y(x));
        ctx.lineTo(w + 12, h);
        ctx.fill();
        ctx.strokeStyle = rgba(c, 0.8);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x <= w + 12; x += 12) x ? ctx.lineTo(x, y(x)) : ctx.moveTo(x, y(x));
        ctx.stroke();
      }
    },
  };
}

function fireworks(e) {
  const rockets = [], sparks = [];
  let next = 0.2;
  const boom = (x, y) => {
    const c = pick(e.pal), c2 = pick(e.pal), ring = Math.random() < 0.35, n = Math.round(70 * Math.min(1.6, 0.6 + e.amount * 0.4));
    if (sparks.length > 1400) return;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = (ring ? 190 : 210 * Math.sqrt(Math.random())) * e.size;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: rnd(0.55, 0.95), c: i % 3 ? c : c2 });
    }
  };
  return {
    click: boom,
    draw(dt) {
      const { ctx, w, h } = e;
      const s = dt * e.speed;
      next -= s * e.amount;
      if (next < 0) {
        rockets.push({ x: rnd(0.12, 0.88) * w, y: h, ty: rnd(0.12, 0.5) * h, vx: rnd(-25, 25), c: pick(e.pal) });
        next = rnd(0.5, 1.7);
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y -= (h * 0.55 + (r.y - r.ty) * 0.6) * s;
        r.x += r.vx * s;
        for (let k = 0; k < 5; k++) dot(ctx, glow(r.c), r.x - r.vx * k * 0.012, r.y + k * 7, 5 - k * 0.8, 0.8 - k * 0.15);
        if (r.y <= r.ty) { boom(r.x, r.y); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.l -= p.d * s;
        if (p.l <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
        const drag = 1 - Math.min(1, 1.5 * s);
        p.vx *= drag;
        p.vy = p.vy * drag + 62 * s;
        p.x += p.vx * s;
        p.y += p.vy * s;
        dot(ctx, glow(p.c), p.x, p.y, (2.6 + 5 * p.l) * e.size, p.l);
      }
    },
  };
}

function embers(e) {
  const n = Math.round(Math.min(260, e.area / 9500) * e.amount);
  const spawn = (p, y) => Object.assign(p, { x: rnd(0, e.w), y, r: rnd(3, 10), v: rnd(30, 105), p: rnd(0, TAU), c: pick(e.pal), top: rnd(-0.1, 0.55) * e.h });
  const list = Array.from({ length: n }, () => spawn({}, rnd(0, e.h)));
  return {
    draw(dt, t) {
      const { ctx, w, h, mouse } = e;
      dot(ctx, soft(e.pal[0]), w / 2, h * 1.12, Math.max(w * 0.6, h * 0.5), 0.22 + 0.04 * Math.sin(t * 2.3));
      for (const p of list) {
        p.y -= p.v * dt * e.speed;
        p.x += (Math.sin(t * 1.4 + p.p) * 26 + Math.sin(t * 0.3) * 16) * dt * e.speed;
        if (mouse.on) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 120) { p.x += (dx / (d || 1)) * (120 - d) * 2 * dt; p.y += (dy / (d || 1)) * (120 - d) * 2 * dt; }
        }
        const fade = Math.min(1, (p.y - p.top) / (h * 0.3));
        if (fade <= 0) { spawn(p, h + 10); continue; }
        dot(ctx, glow(p.c), p.x, p.y, p.r * e.size, fade * (0.65 + 0.35 * Math.sin(t * 9 + p.p)));
      }
    },
  };
}

function petals(e) {
  const n = Math.round(Math.min(120, e.area / 20000) * e.amount);
  const list = Array.from({ length: n }, () => ({
    x: rnd(0, e.w), y: rnd(0, e.h), z: rnd(0.45, 1), a: rnd(0, TAU), s: rnd(-1.4, 1.4), p: rnd(0, TAU), c: pick(e.pal), vx: 0,
  }));
  const img = (c) => sprite(`petal${c}`, 48, 48, (g) => {
    const l = g.createLinearGradient(24, 4, 24, 44);
    l.addColorStop(0, rgba(c, 0.75));
    l.addColorStop(1, rgba(c, 1));
    g.fillStyle = l;
    g.beginPath();
    g.moveTo(24, 45);
    g.bezierCurveTo(2, 30, 6, 6, 20, 4);
    g.lineTo(24, 10);
    g.lineTo(28, 4);
    g.bezierCurveTo(42, 6, 46, 30, 24, 45);
    g.fill();
  });
  return {
    draw(dt, t) {
      const { ctx, w, h, mouse } = e;
      for (const p of list) {
        if (mouse.on) {
          const dx = p.x - mouse.x, d = Math.hypot(dx, p.y - mouse.y);
          if (d < 130) p.vx += Math.sign(dx || 1) * (130 - d) * 4 * dt;
        }
        p.vx *= 1 - Math.min(1, dt * 1.4);
        p.x += (24 * p.z + Math.sin(t * 0.8 + p.p) * 26 + p.vx) * dt * e.speed;
        p.y += (24 + 34 * p.z) * dt * e.speed;
        p.a += p.s * dt * e.speed;
        if (p.y > h + 20) { p.y = -20; p.x = rnd(-0.1, 1) * w; }
        if (p.x > w + 20) p.x = -20; else if (p.x < -20) p.x = w + 20;
        const r = 9 * p.z * e.size;
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.4 * p.z;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.1 + p.p)));
        ctx.drawImage(img(p.c), -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    },
  };
}

// pal: Farben auf dunklem, light: Farben auf hellem Hintergrund; add: Licht addieren;
// res: weiche Effekte brauchen keine volle Auflösung – der Browser skaliert sie hoch
export const EFFECTS = {
  stars: { name: 'Sternenhimmel', make: stars, add: true, pal: ['#ffffff', '#cfe3ff', '#ffe9c9'], light: ['#475569', '#4f46e5', '#0369a1'] },
  warp: { name: 'Lichtsprung', make: warp, add: true, pal: ['#ffffff', '#93c5fd', '#c4b5fd'], light: ['#334155', '#2563eb', '#7c3aed'] },
  aurora: { name: 'Polarlicht', make: aurora, add: true, res: 0.34, pal: ['#34d399', '#22d3ee', '#818cf8', '#e879f9'], light: ['#10b981', '#06b6d4', '#6366f1', '#d946ef'] },
  clouds: { name: 'Farbnebel', make: clouds, add: true, res: 0.2, pal: ['#6366f1', '#db2777', '#0891b2', '#7c3aed'], light: ['#a5b4fc', '#f9a8d4', '#67e8f9', '#c4b5fd'] },
  network: { name: 'Netzwerk', make: network, pal: ['#7dd3fc', '#a5b4fc', '#ffffff'], light: ['#0369a1', '#4338ca', '#334155'] },
  code: { name: 'Zeichenregen', make: code, pal: ['#38bdf8', '#2dd4bf', '#818cf8'], light: ['#0369a1', '#0f766e', '#4338ca'] },
  snow: { name: 'Schnee', make: snow, pal: ['#ffffff', '#e0f2fe'], light: ['#60a5fa', '#94a3b8'] },
  rain: { name: 'Regen', make: rain, pal: ['#bae6fd', '#e0f2fe', '#93c5fd'], light: ['#2563eb', '#475569', '#0284c7'] },
  petals: { name: 'Blütenblätter', make: petals, pal: ['#fbcfe8', '#f9a8d4', '#fda4af'], light: ['#ec4899', '#f472b6', '#fb7185'] },
  fireflies: { name: 'Glühwürmchen', make: fireflies, add: true, pal: ['#fde047', '#bef264', '#fcd34d'], light: ['#ca8a04', '#65a30d', '#d97706'] },
  embers: { name: 'Glut', make: embers, add: true, pal: ['#fb923c', '#f97316', '#fbbf24', '#ef4444'], light: ['#ea580c', '#dc2626', '#d97706'] },
  fireworks: { name: 'Feuerwerk', make: fireworks, add: true, pal: ['#f87171', '#fbbf24', '#4ade80', '#60a5fa', '#e879f9', '#ffffff'], light: ['#dc2626', '#d97706', '#16a34a', '#2563eb', '#c026d3'] },
  bubbles: { name: 'Seifenblasen', make: bubbles, pal: ['#bae6fd', '#fbcfe8', '#ddd6fe', '#bbf7d0'], light: ['#0ea5e9', '#ec4899', '#8b5cf6', '#22c55e'] },
  waves: { name: 'Wellen', make: waves, pal: ['#38bdf8', '#6366f1', '#22d3ee', '#a78bfa'], light: ['#0ea5e9', '#6366f1', '#06b6d4', '#8b5cf6'] },
};

const FULL_HD = 1920 * 1080;

/** Spielt einen Effekt auf einem Canvas ab. Zeichenfläche ist w×h „virtuelle“ Pixel. */
export class FxPlayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mouse = { x: 0, y: 0, on: false };
    this.sparks = [];
    this.fx = null;
    this.t = 0;
    this.raf = 0;
    this.tick = this.tick.bind(this);
  }

  resize(w, h, scale) {
    this.w = w;
    this.h = h;
    this.scale = scale;
    this.canvas.width = Math.max(1, Math.round(w * scale));
    this.canvas.height = Math.max(1, Math.round(h * scale));
  }

  /** o: Einstellungen wie DEFAULT_FX, light: heller Hintergrund */
  set(o, light = false) {
    const def = EFFECTS[o.type];
    this.opts = o;
    this.add = !!def?.add && !light;
    this.env = {
      ctx: this.ctx, w: this.w, h: this.h, light,
      // Fläche für die Partikelzahl: über Full HD hinaus nur noch langsam mehr
      area: Math.min(this.w * this.h, FULL_HD + Math.max(0, this.w * this.h - FULL_HD) * 0.3),
      amount: o.amount / 100, speed: o.speed / 100, size: o.size / 100,
      pal: !o.autoColor ? [o.color, o.color2] : def ? (light ? def.light : def.pal) : ['#ffffff'],
      mouse: o.mouse ? this.mouse : { x: 0, y: 0, on: false },
    };
    this.trailPal = !o.autoColor ? [o.color, o.color2] : light ? ['#7c3aed', '#2563eb', '#db2777'] : ['#fde68a', '#a5f3fc', '#f5d0fe'];
    this.fx = def ? def.make(this.env) : null;
  }

  /** Tempo ohne Neuaufbau ändern (Partikel bleiben, wo sie sind). */
  setSpeed(speed) {
    this.opts = { ...this.opts, speed };
    if (this.env) this.env.speed = speed / 100;
  }

  frame(dt) {
    const { ctx } = this;
    this.t += dt;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (this.add) ctx.globalCompositeOperation = 'lighter';
    this.fx?.draw(dt, this.t);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.l -= dt * 1.5;
      if (s.l <= 0) { this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 60 * dt;
      dot(ctx, glow(s.c), s.x, s.y, 2 + 6 * s.l * s.r, s.l);
    }
    ctx.globalAlpha = 1;
  }

  /** Einige Sekunden vorspulen, damit Standbilder nicht leer sind. */
  warm(seconds = 2) {
    for (let i = 0; i < seconds * 30; i++) this.frame(1 / 30);
  }

  /** Mausposition; on = false, wenn sie die Seite verlässt. */
  point(x, y, on) { Object.assign(this.mouse, { x, y, on }); }

  click(x, y) { this.fx?.click?.(x, y); }

  spark(x, y, n, spread) {
    for (let i = 0; i < n && this.sparks.length < 220; i++) {
      this.sparks.push({ x, y, vx: rnd(-spread, spread), vy: rnd(-spread, spread), l: rnd(0.6, 1), r: rnd(0.5, 1), c: pick(this.trailPal) });
    }
  }

  tick(now) {
    // Ohne Effekt und ohne Funken gibt es nichts zu tun → Schleife schläft, bis die Maus sich bewegt
    if (!this.fx && !this.sparks.length) { this.raf = 0; this.frame(0); return; }
    this.raf = requestAnimationFrame(this.tick);
    const gap = now - this.last;
    // Auf 120–240-Hz-Monitoren nicht jedes Bild zeichnen: 60–90 pro Sekunde reichen (sparsam: 30)
    if (gap < (this.opts?.eco ? 31 : 10)) return;
    this.last = now;
    // Der erste Zeitstempel kann knapp vor performance.now() liegen → nie negativ
    this.frame(Math.max(0, Math.min(0.05, gap / 1000)));
  }

  play() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
