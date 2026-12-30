// Neon-Schlange: Lichter fressen, Felsen meiden, durch den Rand auf die andere Seite.
import { tr } from '../i18n.js';

const TAU = Math.PI * 2;
const C = 30;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function create(g) {
  const COLS = g.W / C, ROWS = g.H / C;
  const wrap = (v, n) => (v + n) % n;
  let snake = Array.from({ length: 5 }, (_, i) => ({ x: 10 - i, y: 10 }));
  let prev = snake.map((s) => ({ ...s }));
  let dir = 'right', queue = [], acc = 0, time = 0, eaten = 0, grow = 0;
  let rocks = [], gold = null, nextGold = 12;
  let food = null;
  food = spot();

  function spot() {
    for (let i = 0; i < 500; i++) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      const taken = [...snake, ...rocks, food, gold].some((o) => o && o.x === p.x && o.y === p.y);
      // nicht direkt vor der Nase
      const head = snake[0];
      if (!taken && Math.abs(p.x - head.x) + Math.abs(p.y - head.y) > 4) return p;
    }
    return { x: 0, y: 0 };
  }
  const interval = () => Math.max(0.062, 0.135 - eaten * 0.0016);
  const mid = (p) => [p.x * C + C / 2, p.y * C + C / 2];

  function turn(d) {
    const cur = queue.at(-1) || dir;
    const [ax, ay] = DIRS[cur], [bx, by] = DIRS[d];
    if (queue.length < 3 && ax * bx + ay * by === 0) queue.push(d);
  }

  function step() {
    dir = queue.shift() || dir;
    const [dx, dy] = DIRS[dir];
    const head = { x: wrap(snake[0].x + dx, COLS), y: wrap(snake[0].y + dy, ROWS) };
    prev = snake.map((s) => ({ ...s }));
    const body = grow > 0 ? snake : snake.slice(0, -1);
    if ([...body, ...rocks].some((o) => o.x === head.x && o.y === head.y)) {
      snake.forEach((s, i) => { if (i % 2 === 0) g.burst(...mid(s), '#34d399', 5); });
      g.shake(14);
      g.over();
      return;
    }
    if (grow > 0) { grow--; prev.push({ ...snake.at(-1) }); }
    snake = [head, ...body];
    if (head.x === food.x && head.y === food.y) {
      eaten++;
      grow += 1;
      g.add(10, ...mid(food), '#f9a8d4');
      g.burst(...mid(food), '#f472b6', 16);
      g.sfx('pick');
      food = spot();
      if (eaten % 4 === 0 && rocks.length < 40) rocks.push(spot());
    }
    if (gold && head.x === gold.x && head.y === gold.y) {
      const n = 20 + Math.ceil(gold.l) * 10;
      g.add(n, ...mid(gold), '#fde047');
      g.burst(...mid(gold), '#fde047', 34, 260);
      g.sfx('power');
      gold = null;
      // Belohnung: ein Stück kürzer
      if (snake.length > 8) { snake.splice(-3); prev.splice(-3); }
    }
  }

  return {
    press: (k) => { if (DIRS[k]) turn(k); },
    click(x, y) {
      const [hx, hy] = mid(snake[0]);
      const horizontal = DIRS[queue.at(-1) || dir][0] !== 0;
      turn(horizontal ? (y < hy ? 'up' : 'down') : (x < hx ? 'left' : 'right'));
    },
    update(dt) {
      time += dt;
      if (gold && (gold.l -= dt) <= 0) gold = null;
      if (!gold && (nextGold -= dt) <= 0) { gold = { ...spot(), l: 7 }; nextGold = 14 + Math.random() * 8; }
      acc += dt;
      while (acc >= interval()) { acc -= interval(); step(); }
      g.info(tr('Länge {n}', { n: snake.length }));
    },
    draw(c) {
      c.fillStyle = '#07130f';
      c.fillRect(-20, -20, g.W + 40, g.H + 40);
      c.strokeStyle = 'rgba(52,211,153,0.07)';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= COLS; x++) { c.moveTo(x * C, 0); c.lineTo(x * C, g.H); }
      for (let y = 0; y <= ROWS; y++) { c.moveTo(0, y * C); c.lineTo(g.W, y * C); }
      c.stroke();

      for (const r of rocks) {
        c.fillStyle = '#475569';
        c.beginPath();
        c.roundRect(r.x * C + 3, r.y * C + 3, C - 6, C - 6, 7);
        c.fill();
        c.fillStyle = '#64748b';
        c.beginPath();
        c.roundRect(r.x * C + 6, r.y * C + 5, C - 14, 7, 4);
        c.fill();
      }
      const orb = (p, color, r) => {
        const [x, y] = mid(p);
        g.glow(x, y, r * 3.4, color, 0.55);
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.75)';
        c.beginPath();
        c.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, TAU);
        c.fill();
      };
      orb(food, '#f472b6', 8.5 + Math.sin(time * 5) * 1.3);
      if (gold && (gold.l > 2 || Math.floor(gold.l * 6) % 2)) orb(gold, '#fde047', 10.5 + Math.sin(time * 9) * 1.6);

      // Zwischen zwei Schritten weich gleiten; am Rand springt das Glied hinüber
      const k = Math.min(1, acc / interval());
      const pts = snake.map((s, i) => {
        const p = prev[i] || s;
        const jump = Math.abs(p.x - s.x) + Math.abs(p.y - s.y) > 1;
        const f = jump ? 1 : k;
        return [(p.x + (s.x - p.x) * f) * C + C / 2, (p.y + (s.y - p.y) * f) * C + C / 2];
      });
      c.lineCap = 'round';
      for (let i = pts.length - 1; i > 0; i--) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i - 1];
        if (Math.abs(x1 - x2) + Math.abs(y1 - y2) > C * 2.2) continue;
        const f = 1 - i / pts.length;
        c.strokeStyle = `hsl(${165 + i * 4} 75% ${42 + 16 * f}%)`;
        c.lineWidth = 11 + 9 * f;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
      const [hx, hy] = pts[0];
      const [dx, dy] = DIRS[dir];
      g.glow(hx, hy, 46, '#34d399', 0.4);
      c.fillStyle = '#6ee7b7';
      c.beginPath();
      c.arc(hx, hy, 12.5, 0, TAU);
      c.fill();
      c.fillStyle = '#052e22';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(hx + dx * 5 - dy * 5 * s, hy + dy * 5 + dx * 5 * s, 2.6, 0, TAU);
        c.fill();
      }
    },
  };
}
