// Boîte à outils commune : dessin, physique, manche (Round), registre des jeux.
import { snd } from './audio.js';
export const W = 1280, H = 720, TOP = 80, TAU = Math.PI * 2, FONT = '"Arial Rounded MT Bold","Nunito",system-ui,sans-serif';
export const cv = document.getElementById('c');
export const c = cv.getContext('2d', { alpha: false });
export const COLORS = ['#ff4757', '#2e9bff', '#2ed573', '#ffc312', '#c56cf0', '#ff8c1a', '#18dcff', '#ff7ac6'];
export const COLNAMES = ['rouge', 'bleu', 'vert', 'jaune', 'violet', 'orange', 'cyan', 'rose'];

export const { hypot, sin, cos, atan2, sign, abs, min, max, floor, round, PI, sqrt } = Math;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const int = (a, b) => floor(rnd(a, b + 1));
export const pick = a => a[floor(rnd(a.length))];
export const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = floor(rnd(i--)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
export const range = n => Array.from({ length: n }, (_, i) => i);
export const angDiff = (a, b) => atan2(sin(a - b), cos(a - b));

// --- dessin
export const rect = (x, y, w, h, col, r = 0) => { c.fillStyle = col; if (r) { c.beginPath(); c.roundRect(x, y, max(0, w), max(0, h), r); c.fill(); } else c.fillRect(x, y, w, h); };
export const circ = (x, y, r, col, stroke, lw = 3) => { c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); if (col) { c.fillStyle = col; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
export const oval = (x, y, rx, ry, col) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = col; c.fill(); };
export const line = (pts, col, lw = 4, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
export const poly = (pts, col) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fillStyle = col; c.fill(); };
export function text(s, x, y, size = 24, col = '#fff', align = 'center', maxW) {
  c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
  if (col !== '#222') { c.lineJoin = 'round'; c.strokeStyle = '#0009'; c.lineWidth = size / 6; c.strokeText(s, x, y, maxW); }
  c.fillStyle = col; c.fillText(s, x, y, maxW);
}
const sprites = new Map();
export function sprite(key, w, h, draw) {
  let s = sprites.get(key);
  if (!s) { s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d')); sprites.set(key, s); }
  return s;
}
export function emo(ch, x, y, size = 40, rot = 0, flip = false) {
  const q = min(256, max(16, 2 ** Math.ceil(Math.log2(size * 1.5)))), s = sprite(ch + q, q * 1.3, q * 1.3, k => { k.font = `${q}px "Noto Color Emoji","Apple Color Emoji",sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(ch, q * .65, q * .7); });
  const d = size * 1.3;
  if (rot || flip) { c.save(); c.translate(x, y); c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(s, -d / 2, -d / 2, d, d); c.restore(); } else c.drawImage(s, x - d / 2, y - d / 2, d, d);
}
export function face(p, x = p.x, y = p.y, r = p.r, { rot = 0, name = true, a = 1 } = {}) {
  if (p.inv > 0 && floor(p.inv * 10) % 2) a *= .35;
  c.globalAlpha = a;
  const s = p.u.face;
  if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(s, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3); c.restore(); } else c.drawImage(s, x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
  if (name) text(p.name, x, y + r + 12, 15, p.color);
  c.globalAlpha = 1;
}
export const blob = (x, y, r) => oval(x, y, r, r * .35, '#0004');

// --- physique
export function steer(p, dt, acc = 1500, fric = 5) {
  p.vx += p.sx * acc * dt; p.vy += p.sy * acc * dt;
  const f = Math.exp(-fric * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt;
  const m = hypot(p.sx, p.sy); if (m > .25) { p.fx = p.sx / m; p.fy = p.sy / m; }
}
export function box(p, e = 0, x0 = 0, y0 = TOP, x1 = W, y1 = H) {
  let hit = false;
  if (p.x < x0 + p.r) { p.x = x0 + p.r; p.vx = abs(p.vx) * e; hit = true; } else if (p.x > x1 - p.r) { p.x = x1 - p.r; p.vx = -abs(p.vx) * e; hit = true; }
  if (p.y < y0 + p.r) { p.y = y0 + p.r; p.vy = abs(p.vy) * e; hit = true; } else if (p.y > y1 - p.r) { p.y = y1 - p.r; p.vy = -abs(p.vy) * e; hit = true; }
  return hit;
}
export function bump(list, e = 1, cb) {     // collisions élastiques cercle/cercle, masse p.m (défaut 1)
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || .01, o = a.r + b.r - d;
    if (o <= 0) continue;
    const nx = dx / d, ny = dy / d, ia = 1 / (a.m || 1), ib = 1 / (b.m || 1), s = ia + ib, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    a.x -= nx * o * ia / s; a.y -= ny * o * ia / s; b.x += nx * o * ib / s; b.y += ny * o * ib / s;
    if (v > 0) { const k = (1 + e) * v / s; a.vx -= k * nx * ia; a.vy -= k * ny * ia; b.vx += k * nx * ib; b.vy += k * ny * ib; }
    cb?.(a, b, v);
  }
}
export function walls(p, rs, e = 0) {       // cercle / rectangles [x,y,w,h] ; renvoie true si contact
  let hit = false;
  for (const [x, y, w, h] of rs) {
    let nx = p.x - clamp(p.x, x, x + w), ny = p.y - clamp(p.y, y, y + h), d = hypot(nx, ny);
    if (d >= p.r) continue;
    if (!d) { const l = p.x - x, r = x + w - p.x, t = p.y - y, b = y + h - p.y, k = min(l, r, t, b); [nx, ny] = k === l ? [-1, 0] : k === r ? [1, 0] : k === t ? [0, -1] : [0, 1]; p.x += nx * (k + p.r); p.y += ny * (k + p.r); } else { nx /= d; ny /= d; p.x += nx * (p.r - d); p.y += ny * (p.r - d); }
    const v = p.vx * nx + p.vy * ny; if (v < 0) { p.vx -= (1 + e) * v * nx; p.vy -= (1 + e) * v * ny; }
    hit = true;
  }
  return hit;
}
export function gridMove(p, solid, v, dt) { // déplacement case par case (p.gx, p.gy) avec aide aux virages
  const cx = round(p.gx), cy = round(p.gy), s = v * dt, ax = abs(p.sx), ay = abs(p.sy);
  const go = (dx, dy) => {
    const k = dx ? 'gx' : 'gy', o = dx ? 'gy' : 'gx', cen = dx ? cx : cy, oc = dx ? cy : cx, d = dx + dy, off = (p[k] - cen) * d, off2 = p[o] - oc;
    const lim = solid(cx + dx, cy + dy) ? max(0, -off) : Infinity;
    if (!lim) return false;
    p[k] += d * min(s, lim); p[o] -= sign(off2) * min(abs(off2), s); p.fx = dx; p.fy = dy; return true;
  };
  const h = () => ax > .3 && go(sign(p.sx), 0), w = () => ay > .3 && go(0, sign(p.sy));
  return ax > ay ? h() || w() : w() || h();
}
export function maze(cols, rows, holes = 0) { // 1 = mur ; dimensions impaires
  const g = range(rows).map(() => Array(cols).fill(1)), st = [[1, 1]]; g[1][1] = 0;
  while (st.length) {
    const [x, y] = st[st.length - 1], n = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]).find(([a, b]) => g[y + b]?.[x + a] === 1);
    if (!n) { st.pop(); continue; }
    g[y + n[1] / 2][x + n[0] / 2] = 0; g[y + n[1]][x + n[0]] = 0; st.push([x + n[0], y + n[1]]);
  }
  while (holes-- > 0) { const x = int(1, cols - 2), y = int(1, rows - 2); if ((x + y) % 2) g[y][x] = 0; }
  return g;
}

// --- registre
export const games = [];
export const game = d => { d.idx = games.length; games.push({ time: 45, mode: 'score', pad: { stick: 1 }, min: 1, ...d }); };

// --- manche
export class Round {
  constructor(def, users, send) {
    this.def = def; this.send = send; this.t = 0; this.T = def.time; this.end = false; this.fx = []; this.shake = 0;
    this.P = shuffle(users).map((u, i) => ({ u, i, id: u.id, name: u.name, color: u.color, x: W / 2, y: H / 2, vx: 0, vy: 0, sx: 0, sy: 0, fx: 1, fy: 0, r: 26, b: {}, alive: true, score: 0, out: 0, inv: 0, cd: 0, lives: def.lives || 0 }));
    this.N = this.P.length; this.solo = this.N < 2;
    if (def.teams) this.P.forEach((p, i) => { p.team = i % 2; p.tint = ['#ff4757', '#2e9bff'][p.team]; });
    if (def.teams) this.team = [0, 0];
    def.init?.(this);
  }
  get A() { return this.P.filter(p => p.alive); }
  ring(r, cx = W / 2, cy = (TOP + H) / 2) { this.P.forEach((p, i) => { const a = i / this.N * TAU - PI / 2; p.x = cx + cos(a) * r; p.y = cy + sin(a) * r; p.a = a; }); }
  lanes(maxW = 300) { const w = min(maxW, (W - 20) / this.N), x0 = (W - w * this.N) / 2; this.P.forEach((p, i) => { p.L = { x: x0 + i * w + 4, w: w - 8, cx: x0 + (i + .5) * w }; }); return w - 8; }
  rows(maxH = 110) { const h = min(maxH, (H - TOP - 10) / this.N), y0 = TOP + (H - TOP - h * this.N) / 2; this.P.forEach((p, i) => { p.L = { y: y0 + i * h, h, cy: y0 + (i + .5) * h }; }); return h; }
  pad(p, pad) { p.pad = pad; this.send({ to: p.id, t: 'v', k: 'pad', pad }); }
  ask(opts, o = {}, who = this.P) { for (const p of who) { p.c = undefined; this.pad(p, { opts, once: 1, ...o }); } }
  buzz(p, ms = 60) { this.send({ to: p.id, t: 'buzz', ms }); }
  add(p, n, x = p.x, y = p.y - 30) { if (!n) return; p.score += n; this.pop((n > 0 ? '+' : '') + round(n), x, y, p.color); snd(n > 0 ? 'coin' : 'bad'); }
  goal(t, n = 1) { this.team[t] += n; for (const p of this.P) if (p.team === t) p.score += n; }
  pop(s, x, y, col = '#fff', size = 30) { this.fx.push({ s, x, y, vx: 0, vy: -60, l: 1, col, size }); }
  burst(x, y, col = '#fff', n = 14, v = 260) { for (let i = 0; i < n && this.fx.length < 220; i++) { const a = rnd(TAU), s = rnd(v * .3, v); this.fx.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, l: rnd(.3, .8), col, size: rnd(3, 8) }); } }
  kill(p, silent) { if (!p.alive) return; p.alive = false; p.out = this.t; this.burst(p.x, p.y, p.color, 24, 380); this.buzz(p, 250); if (!silent) { snd('out'); this.shake = .3; } if (!this.def.keepPad) this.send({ to: p.id, t: 'v', k: 'wait', msg: 'Éliminé ! Regarde la TV 👀', emo: 1 }); }
  hurt(p, inv = 1.6) { if (p.inv > 0 || !p.alive) return false; p.lives--; p.inv = inv; this.buzz(p, 120); snd('hit'); this.burst(p.x, p.y, p.color); if (p.lives <= 0) this.kill(p); return true; }
  input(p, m) {
    const { def } = this;
    if (m.s) { p.sx = clamp(+m.s[0] || 0, -1, 1); p.sy = clamp(+m.s[1] || 0, -1, 1); }
    if (!this.live) return;
    if (m.m) { p.mx = clamp(+m.m[0] || 0, -1, 1); p.my = clamp(+m.m[1] || 0, -1, 1); def.touch?.(this, p, p.mx, p.my, m.p); }
    if (!p.alive) return;
    if (m.d !== undefined) { p.b[m.d] = true; def.down?.(this, p, m.d); }
    if (m.u !== undefined) { p.b[m.u] = false; def.up?.(this, p, m.u); }
    if (m.c !== undefined && (def.open?.(this) ?? true)) { p.c = m.c; def.choose?.(this, p, m.c); }
    if (m.f) { p.mx = undefined; def.fling?.(this, p, clamp(+m.f[0] || 0, -1, 1), clamp(+m.f[1] || 0, -1, 1)); }
    if (m.n !== undefined) { p.n = +m.n || 0; }
  }
  tick(dt) {
    this.t += dt; this.shake = max(0, this.shake - dt);
    for (const p of this.P) { p.inv = max(0, p.inv - dt); p.cd = max(0, p.cd - dt); }
    this.def.tick?.(this, dt);
    if (this.t >= this.T) this.end = true;
    if (this.def.mode === 'last' && this.A.length <= (this.solo ? 0 : 1)) this.end = true;
  }
  fxTick(dt) { this.fx = this.fx.filter(f => { f.x += f.vx * dt; f.y += f.vy * dt; if (!f.s) f.vy += 500 * dt; return (f.l -= dt) > 0; }); }
  fxDraw() { for (const f of this.fx) { c.globalAlpha = min(1, f.l * 2); if (f.s) text(f.s, f.x, f.y, f.size, f.col); else rect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size, f.col); } c.globalAlpha = 1; }
  rank() {
    const last = this.def.mode === 'last', key = p => last ? p.alive ? 1e9 + p.lives * 1e6 + round(p.score) : round(p.out * 4) : round(p.score * 10);
    const ks = this.P.map(key);
    return this.P.map((p, i) => ({ p, rank: 1 + ks.filter(k => k > ks[i]).length })).sort((a, b) => a.rank - b.rank);
  }
}

// --- squelette commun des jeux à questions. gen(g,k) -> { q, opts, ok, draw?, cols?, colors? }
export const qcm = ({ n = 5, pre = 0, think = 8, show = 2.3, gen, draw, preTick }) => ({
  time: min(59, n * (pre + think + show) + 1), keepPad: true, pad: { wait: 'Regarde la TV…' },
  init(g) { g.k = -1; g.ph = 'rev'; g.pt = 0; },
  tick(g, dt) {
    g.pt -= dt;
    if (g.ph === 'pre') preTick?.(g, dt);
    if (g.ph === 'ask' && g.P.every(p => p.c !== undefined || !p.u.on)) g.pt = min(g.pt, .3);
    if (g.pt > 0) return;
    if (g.ph === 'rev') {
      if (++g.k >= n) { g.end = true; return; }
      g.Q = gen(g, g.k); g.ph = 'pre'; g.pt = pre; for (const p of g.P) p.c = undefined;
      if (pre) for (const p of g.P) g.pad(p, { wait: 'Regarde la TV…' });
    } else if (g.ph === 'pre') { g.ph = 'ask'; g.pt = think; g.ask(g.Q.opts, { cols: g.Q.cols || 2, colors: g.Q.colors }); snd('go'); }
    else {
      g.ph = 'rev'; g.pt = show; snd('win');
      for (const p of g.P) { const ok = p.c === g.Q.ok; if (ok) p.score += p.pts; g.buzz(p, ok ? 40 : 200); }
    }
  },
  open: g => g.ph === 'ask',
  choose(g, p) { p.pts = 50 + round(50 * max(0, g.pt) / think); snd('tap'); },
  draw(g) {
    const { Q } = g; if (!Q) return;
    draw?.(g, Q); Q.draw?.(g, Q);
    if (g.ph === 'pre') return;
    if (Q.q) text(Q.q, W / 2, 125, 38, '#fff', 'center', W - 60);
    const n4 = Q.opts.length, cols = n4 > 4 ? 4 : 2, rowsN = Math.ceil(n4 / cols), bw = (W - 80) / cols, bh = rowsN > 1 ? 88 : 110;
    Q.opts.forEach((o, i) => {
      const x = 40 + i % cols * bw, y = H - 20 - (rowsN - floor(i / cols)) * bh, rev = g.ph === 'rev';
      c.globalAlpha = rev && i !== Q.ok ? .35 : 1;
      rect(x + 6, y + 5, bw - 12, bh - 10, Q.colors?.[i] || COLORS[i % 8], 18); if (rev && i === Q.ok) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); }
      text(o, x + bw / 2, y + bh / 2, min(38, 60 - n4 * 3), '#fff', 'center', bw - 40); c.globalAlpha = 1;
      if (rev) g.P.filter(p => p.c === i).forEach((p, j) => face(p, x + 34 + j * 38, y + 8, 18, { name: false }));
    });
    if (g.ph === 'ask') rect(40, 158, (W - 80) * g.pt / think, 10, '#fff', 5);
  },
});
