// Arcade, courses et puzzles d'action.
import { game as reg, W, H, TOP, TAU, PI, c, hypot, sin, cos, atan2, sign, abs, min, max, floor, round, rnd, int, pick, shuffle, clamp, lerp, dist, range, angDiff, rect, circ, oval, line, poly, text, emo, face, hero, still, outline, blob, steer, box, bump, gridMove, maze, COLORS } from '../engine.js';
import { snd } from '../audio.js';
const game = d => reg({ cat: 'Arcade', ...d }), CX = W / 2, CY = (TOP + H) / 2;

const PIECES = [[1, 1, 1, 1], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 0]], [[1, 1, 0], [0, 1, 1]]].map(p => Array.isArray(p[0]) ? p : [p]);
const TX = 8, TY = 20;
game({ id: 'tetris', name: 'Briques en chute', icon: '🧱', rule: 'Complète des lignes. 2 lignes ou plus d’un coup envoient des briques aux voisins !', bg: 'atelier', mu: 'rush', time: 59, pad: { dpad: 1, btns: ['TOURNE', 'CHUTE'] },
  init(g) { g.lanes(300); g.P.forEach(p => { p.m = this.empty(); this.next(p); }); },
  empty: () => range(TY).map(() => Array(TX).fill(0)),
  next(p) { p.k = int(0, 6); p.s = PIECES[p.k]; p.px = 3; p.py = 0; p.f = 0; },
  hit: (p, s, x, y) => s.some((r, j) => r.some((v, i) => v && (x + i < 0 || x + i >= TX || y + j >= TY || p.m[y + j]?.[x + i]))),
  mv(p, d) { if (!this.hit(p, p.s, p.px + d, p.py)) p.px += d; },
  fall(g, p) {
    if (!this.hit(p, p.s, p.px, p.py + 1)) { p.py++; return true; }
    p.s.forEach((r, j) => r.forEach((v, i) => { if (v) p.m[p.py + j][p.px + i] = p.k + 1; }));
    const keep = p.m.filter(r => r.some(v => !v)), n = TY - keep.length;
    if (n) { p.m = [...range(n).map(() => Array(TX).fill(0)), ...keep]; g.add(p, [0, 1, 3, 5, 8][n], p.L.cx, 300); const o = pick(g.P.filter(o => o !== p)); if (n > 1 && o) { for (let i = 1; i < n; i++) { const r = Array(TX).fill(8); r[int(0, TX - 1)] = 0; o.m.shift(); o.m.push(r); if (o.py > 0) o.py--; } g.buzz(o, 150); g.pop('💥', o.L.cx, 500); } } else p.score += .1;
    this.next(p); if (this.hit(p, p.s, p.px, p.py)) { p.m = this.empty(); g.add(p, -min(2, floor(p.score)), p.L.cx, 300); g.pop('PLEIN !', p.L.cx, 260, '#f66'); g.buzz(p, 250); } return false;
  },
  down(g, p, k) { if (k === 'L') this.mv(p, -1); if (k === 'R') this.mv(p, 1); p.rp = .22; if (k === 0 || k === 'U') { const s = p.s[0].map((_, i) => p.s.map(r => r[i]).reverse()); for (const d of [0, -1, 1, -2]) if (!this.hit(p, s, p.px + d, p.py)) { p.s = s; p.px += d; break; } } if (k === 1) { while (this.fall(g, p)); snd('hit'); } },
  tick(g, dt) { for (const p of g.P) { if ((p.rp = (p.rp ?? 0) - dt) < 0 && (p.b.L || p.b.R)) { p.rp = .07; this.mv(p, p.b.L ? -1 : 1); } p.f += dt * (p.b.D ? 18 : 2 + g.t * .05); if (p.f >= 1) { p.f = 0; this.fall(g, p); } } },
  draw(g) {
    const cell = min((g.P[0].L.w - 6) / TX, 33), x0 = p => p.L.cx - cell * TX / 2, y0 = TOP + (H - TOP - cell * TY) / 2, col = [...COLORS.slice(0, 7), '#778'];
    const sq = (x, y, k) => { rect(x + .5, y + .5, cell - 1, cell - 1, col[k], 6); };
    g.P.forEach(p => { const x = x0(p); rect(x - 7, y0 - 7, cell * TX + 14, cell * TY + 14, p.color + 'ff', 12); rect(x, y0, cell * TX, cell * TY, '#0c0f2c'); p.m.forEach((r, j) => r.forEach((v, i) => v && sq(x + i * cell, y0 + j * cell, v - 1))); let gy = p.py; while (!this.hit(p, p.s, p.px, gy + 1)) gy++; p.s.forEach((r, j) => r.forEach((v, i) => { if (v) { rect(x + (p.px + i) * cell + 2, y0 + (gy + j) * cell + 2, cell - 4, cell - 4, '#fff3', 3); sq(x + (p.px + i) * cell, y0 + (p.py + j) * cell, p.k); } })); });
  } });

game({ id: 'flappy', name: 'Rennes volants', icon: '🦌', rule: 'Appuie pour battre des ailes et passer entre les cheminées. 3 vies.', bg: 'toits', mu: 'rush', mode: 'last', lives: 3, time: 55, pad: { btns: ['VOLE'] },
  init(g) { g.P.forEach((p, i) => { p.x = 170 + i * 46; p.y = CY - 60 + i * 12; p.r = 22; }); g.ps = []; g.n = 0; },
  down(g, p) { p.vy = -400; snd('jump'); },
  tick(g, dt) {
    const v = 230 + g.t * 5; if ((g.n -= dt * v) < 0) { g.n = 360; const h = max(165, 265 - g.t * 2.2); g.ps.push({ x: W + 50, y: rnd(TOP + 50, H - 50 - h), h }); }
    g.ps.forEach(q => { q.x -= v * dt; }); g.ps = g.ps.filter(q => q.x > -100);
    for (const p of g.A) { p.vy += 1150 * dt; p.y += p.vy * dt; if (p.y < TOP + 20) { p.y = TOP + 20; p.vy = 0; } if (p.y > H - 24) { p.vy = -520; p.y = H - 24; g.hurt(p); } if (g.ps.some(q => abs(q.x - p.x) < 58 && (p.y - 18 < q.y || p.y + 18 > q.y + q.h))) g.hurt(p); }
  },
  draw(g) { g.ps.forEach(q => { for (const [y, h] of [[TOP, q.y - TOP], [q.y + q.h, H]]) { const y1 = min(H, y + h), b = y === TOP; for (let k = 0; k * 28 < y1 - y; k++) { const yy = b ? y1 - (k + 1) * 28 : y + k * 28; rect(q.x - 40, yy, k % 2 ? 26 : 52, 27, '#b8503a', 5); rect(q.x - 40 + (k % 2 ? 27 : 53), yy, k % 2 ? 53 : 27, 27, '#c8604a', 5); } } rect(q.x - 50, q.y - 22, 100, 24, '#f4f9ff', 11); rect(q.x - 50, q.y + q.h - 2, 100, 24, '#f4f9ff', 11); }); g.A.forEach(p => { emo('🦌', p.x - 4, p.y + 22, 44, clamp(p.vy / 900, -.5, .5), true); face(p, p.x, p.y - 6, 20); }); } });

game({ id: 'haies', name: 'Course aux bûches', icon: '🏃', rule: 'Appuie pour sauter les bûches (appui long = saut plus haut). 3 vies.', bg: 'foret', mu: 'race', mode: 'last', lives: 3, time: 50, pad: { btns: ['SAUTE'] },
  init(g) { g.rows(); g.o = []; g.n = 1.5; g.P.forEach(p => { p.z = 0; p.x = 160; p.r = min(26, p.L.h * .3); }); },
  down(g, p) { if (p.z <= 0) { p.vz = 1; p.hold = .18; snd('jump'); } },
  tick(g, dt) {
    const v = 380 + g.t * 11; if ((g.n -= dt) < 0) { g.n = rnd(.85, 1.7) * 380 / v + .25; g.o.push({ x: W + 40, s: rnd() < .25 ? 1.45 : 1 }); } g.o.forEach(o => { o.x -= v * dt; }); g.o = g.o.filter(o => o.x > -50);
    for (const p of g.A) { const u = p.L.h; p.hold = max(0, (p.hold || 0) - dt); if (p.vz) { if (p.hold && p.b[0]) p.vz = 1; p.z += p.vz * u * 3.4 * dt; p.vz -= dt * 4.6; if (p.z <= 0) { p.z = 0; p.vz = 0; } } p.y = p.L.cy + u * .12 - p.z; if (g.o.some(o => abs(o.x - p.x) < p.r + 8 && p.z < u * .2 * o.s)) g.hurt(p, 1.2); }
  },
  draw(g) { g.P.forEach(p => { const { y, h } = p.L; rect(0, y + 2, W, h - 4, '#e4f0fcfe', 10); rect(0, y + 2, W, h - 4, p.color + '70', 10); rect(-20, y + h * .78, W + 40, h * .2, '#f4f9ff', 8); if (!p.alive) return; g.o.forEach(o => { const k = h * .34 * o.s, b = y + h * .92; rect(o.x - 15, b - k, 30, k, '#8a5230', 8); oval(o.x, b - k * .42, 9, 9, '#e8b880'); rect(o.x - 18, b - k - 4, 36, 10, '#f4f9ff', 5); }); hero(p, p.x, p.y, p.r, { name: false, up: p.z > 0 }); }); } });

game({ id: 'ascension', name: 'Toujours plus haut', icon: '☁️', rule: 'Rebondis de nuage en nuage avec le joystick. Ne tombe pas sous l’écran ! 3 vies.', bg: 'ciel', mu: 'rush', mode: 'last', lives: 3, time: 52,
  init(g) { g.cam = 0; g.top = 0; g.pl = [{ x: CX, y: 660, w: W }]; g.P.forEach((p, i) => { p.x = W * (i + .5) / g.N; p.y = 600; p.r = 22; }); this.gen(g); },
  gen(g) { while (g.top > g.cam - 100) { g.top -= rnd(75, 105); for (let i = 0, n = max(2, 4 - floor(-g.top / 2600)); i < n; i++) g.pl.push({ x: rnd(80, W - 80), y: g.top + 600, w: rnd(95, 150), mv: rnd() < .2 ? rnd(60, 140) : 0, sp: rnd() < .08 }); } },
  tick(g, dt) {
    if (g.t > 2) g.cam -= (45 + g.t * 2.4) * dt; const lead = min(...g.A.map(p => p.y)); if (lead < g.cam + 230) g.cam = lerp(g.cam, lead - 230, dt * 4); this.gen(g); g.pl = g.pl.filter(q => q.y < g.cam + H + 60);
    for (const q of g.pl) if (q.mv) { q.x += q.mv * dt; if (q.x < 80 || q.x > W - 80) q.mv *= -1; }
    for (const p of g.A) {
      const o = p.y; p.vx = lerp(p.vx, p.sx * 430, dt * 8); p.vy += 1250 * dt; p.x = (p.x + p.vx * dt + W) % W; p.y += p.vy * dt;
      if (p.vy > 0) for (const q of g.pl) if (o + p.r <= q.y + 4 && p.y + p.r >= q.y && abs(p.x - q.x) < q.w / 2 + 14) { p.y = q.y - p.r; p.vy = q.sp ? -1150 : -680; snd(q.sp ? 'coin' : 'tap'); break; }
      p.score = max(p.score, (600 - p.y) / 10); if (p.y > g.cam + H + 40) { p.y = g.cam + H; p.inv = 0; g.hurt(p); if (p.alive) { p.y = g.cam + 300; p.vy = -500; } }
    }
  },
  draw(g) { c.save(); c.translate(0, -g.cam); g.pl.forEach(q => { const k = q.sp ? '#ff8ac0' : q.mv ? '#ffe08a' : '#ffffff'; if (q.w < 300) { const n = q.w / 4; oval(q.x - n, q.y + 10, n, 17, k); oval(q.x + n, q.y + 10, n, 17, k); oval(q.x, q.y + 6, n * 1.1, 21, k); } rect(q.x - q.w / 2, q.y, q.w, 20, k, 10); if (q.sp) emo('⬆️', q.x, q.y - 4, 26); }); g.A.forEach(p => hero(p, p.x, p.y, p.r, { up: p.vy < 0 })); c.restore(); } });

game({ id: 'gravite', name: 'Gravité inversée', icon: '🙃', rule: 'Appuie pour basculer du sol au plafond et éviter les stalactites. 3 vies.', bg: 'grotte', mu: 'space', mode: 'last', lives: 3, time: 50, pad: { btns: ['BASCULE'] },
  init(g) { g.o = []; g.n = 1.2; g.last = 1; g.P.forEach((p, i) => { p.x = 150 + i * 56; p.d = 1; p.y = H - 70; }); },
  down(g, p) { if (abs(p.vy) < 5) { p.d *= -1; snd('jump'); } },
  tick(g, dt) {
    const v = 400 + g.t * 9; if ((g.n -= dt) < 0) { const sw = rnd() < .65; g.last = sw ? -g.last : g.last; g.n = (sw ? rnd(.75, 1.25) : .4) * 420 / v + .1; g.o.push({ x: W + 60, d: g.last, h: rnd(120, 300) }); } g.o.forEach(o => { o.x -= v * dt; }); g.o = g.o.filter(o => o.x > -80);
    for (const p of g.A) { p.vy += p.d * 5200 * dt; p.y += p.vy * dt; const lo = TOP + 46, hi = H - 46; if (p.y > hi) { p.y = hi; p.vy = 0; } if (p.y < lo) { p.y = lo; p.vy = 0; } if (g.o.some(o => { const k = 1 - abs(o.x - p.x) / 42; return k > 0 && (o.d > 0 ? H - 20 - p.y : p.y - TOP - 20) < o.h * k + 10; })) g.hurt(p); }
  },
  draw(g) { rect(-20, TOP - 14, W + 40, 34, '#8ac0f0', 8); rect(-20, H - 20, W + 40, 40, '#8ac0f0', 8); g.o.forEach(o => { const y = o.d > 0 ? H - 18 : TOP + 18; poly([[o.x - 42, y], [o.x + 42, y], [o.x, y - o.d * o.h]], '#e8fbff'); poly([[o.x, y], [o.x + 42, y], [o.x, y - o.d * o.h]], '#8fd3ff'); }); g.A.forEach(p => hero(p, p.x, p.y, 25, { rot: p.d < 0 ? PI : 0, name: false })); } });

game({ id: 'tour', name: 'La pile de cadeaux', icon: '🏗️', rule: 'Appuie pour poser le cadeau pile sur la tour. Ce qui dépasse est coupé !', bg: 'salon', mu: 'puzzle', time: 45, pad: { btns: ['POSE'] },
  init(g) { g.lanes(200); g.P.forEach(p => { p.w = p.w0 = p.L.w * .62; p.st = [{ x: 0, w: p.w0 }]; p.ph = rnd(TAU); p.cy = 0; }); },
  off: (g, p) => sin(p.ph) * (p.L.w - p.w0 * .4) * .5,
  down(g, p) {
    if (p.cd) return; const x = this.off(g, p), l = p.st[p.st.length - 1], a = max(x - p.w / 2, l.x - l.w / 2), b = min(x + p.w / 2, l.x + l.w / 2); p.cd = .12;
    if (b - a < 5) { snd('bad'); g.buzz(p, 200); g.pop('RATÉ', p.L.cx, 300, '#f66'); p.st.splice(max(1, p.st.length - 2)); p.score = p.st.length - 1; p.st[p.st.length - 1] = { x: 0, w: p.w0 }; p.cd = .8; return; }
    const ok = abs(x - l.x) < 5; p.st.push(ok ? { x: l.x, w: min(p.w0, l.w + 6) } : { x: (a + b) / 2, w: b - a }); p.score++; snd(ok ? 'coin' : 'tap'); if (ok) g.pop('PARFAIT', p.L.cx, 320, '#ffd54a', 20);
  },
  tick(g, dt) { for (const p of g.P) { p.w = p.st[p.st.length - 1].w; p.ph += dt * (2.2 + p.st.length * .07); p.cy = lerp(p.cy, max(0, p.st.length * 30 - 300), dt * 6); } },
  draw(g) { g.P.forEach(p => { const { x, w, cx } = p.L; c.save(); c.beginPath(); c.rect(x, TOP, w, H); c.clip(); rect(x, TOP, w, H, '#1a0f4566'); const bl = (s, i, a) => { const y = 640 - i * 30 + p.cy; rect(cx + s.x - s.w / 2, y, s.w, 28, `hsl(${i * 24 + p.i * 45} 85% 60%)`, 6); rect(cx + s.x - min(6, s.w / 4), y, min(12, s.w / 2), 28, '#ffe9a0', 2); }; p.st.forEach(bl); if (!p.cd) bl({ x: this.off(g, p), w: p.w || p.w0 }, p.st.length + .6); c.restore(); face(p, cx, 692, 20, { name: false }); }); } });

game({ id: 'ski', name: 'Slalom géant', icon: '⛷️', rule: 'Passe entre les fanions (+1) et évite les sapins (chute).', bg: 'neige', mu: 'race', time: 45,
  init(g) { g.o = []; g.n = 0; g.P.forEach((p, i) => { p.x = W * (i + .5) / g.N; p.y = 210; p.r = 22; }); g.gx = CX; },
  tick(g, dt) {
    const v = 300 + g.t * 6; if ((g.n -= v * dt) < 0) { g.n = 210; g.gx = clamp(g.gx + rnd(-420, 420), 150, W - 150); g.o.push({ x: g.gx, y: H + 40, w: 210, hit: new Set() }); for (let i = 0; i < 3; i++) { const x = rnd(40, W - 40); if (abs(x - g.gx) > 160) g.o.push({ x, y: H + 40 + rnd(-40, 90), tree: 1 }); } }
    for (const o of g.o) { const y = o.y; o.y -= v * dt; for (const p of g.P) { if (o.tree) { if (!p.inv && hypot(o.x - p.x, o.y - p.y - 10) < 36) { p.inv = 1.6; p.dn = .9; snd('hit'); g.buzz(p, 150); g.add(p, -1); } } else if (y > p.y && o.y <= p.y && abs(o.x - p.x) < o.w / 2 && !p.dn) g.add(p, 1); } } g.o = g.o.filter(o => o.y > TOP - 40);
    for (const p of g.P) { p.dn = max(0, (p.dn || 0) - dt); p.vx = p.dn ? 0 : lerp(p.vx, p.sx * 560, dt * 5); p.x = clamp(p.x + p.vx * dt, 25, W - 25); }
  },
  draw(g) { for (let i = 0; i < 9; i++) { const y = H - (g.t * 330 + i * 90) % (H - TOP + 60); line([[i * 131 % 700, y], [i * 131 % 700 + 420, y + 12]], '#ffffff', 6); } g.o.filter(o => !o.tree).forEach(o => { line([[o.x - o.w / 2, o.y], [o.x + o.w / 2, o.y]], '#ff475755', 4); emo('🚩', o.x - o.w / 2 + 12, o.y - 18, 46); emo('🚩', o.x + o.w / 2 + 12, o.y - 18, 46); }); g.P.forEach(p => { const a = p.dn ? p.dn * 14 : -p.vx / 1000; for (const s of [-8, 8]) line([[p.x + s, p.y - 4], [p.x + s + p.vx * .05, p.y + 40]], '#e02c48', 7); hero(p, p.x, p.y, p.r, { rot: a, sad: p.dn > 0 }); }); g.o.filter(o => o.tree).forEach(o => emo('🌲', o.x, o.y - 14, 74)); } });

game({ id: 'soleil', name: '1, 2, 3… Père Noël !', icon: '🎅', rule: 'Maintiens pour avancer. Relâche avant qu’il ne se retourne, sinon tu recules !', bg: 'foret', mu: 'sneaky', time: 55, pad: { btns: ['AVANCE'] },
  init(g) { g.rows(); g.P.forEach(p => { p.x = 60; p.y = p.L.cy; p.r = min(28, p.L.h * .36); }); g.s = 0; g.n = 2.5; g.fin = 0; },
  tick(g, dt) {
    if ((g.n -= dt) < 0) { g.s = (g.s + 1) % 3; g.n = [rnd(1.2, 3.4), .55, rnd(1, 1.8)][g.s]; snd(['go', 'tick', 'bad'][g.s]); }
    for (const p of g.P) { if (p.fi) continue; if (p.b[0] && !p.cd) { if (g.s === 2) { p.back = min(180, p.x - 60); p.cd = 1; g.buzz(p, 250); snd('hit'); g.pop('VU !', p.x, p.y, '#f66'); } else p.x += 118 * dt; } if (p.back > 0) { const d = min(p.back, 400 * dt); p.x -= d; p.back -= d; } p.score = (p.x - 60) / 10.4; if (p.x > 1100) { p.fi = 1; p.score = 200 - g.fin++ * 10; g.burst(p.x, p.y, p.color, 30); snd('win'); } }
    if (g.P.every(p => p.fi)) g.end = true;
  },
  hud: p => p.fi ? '🏁' : max(0, floor(p.score)) + ' m',
  draw(g) { g.P.forEach(p => { rect(20, p.L.y + 3, 1110, p.L.h - 6, '#f4f9fffe', 16); rect(20, p.L.y + 3, 1110, p.L.h - 6, p.color + '55', 16); }); for (let i = 0; i < 40; i++) rect(1100 + i % 2 * 14, TOP + (i >> 1) * 32 + i % 2 * 16, 14, 16, '#1b0f3d'); g.P.forEach(p => hero(p, p.x, p.y, p.r, { name: false, up: p.fi })); circ(1205, CY, 72, ['#2ed573', '#ffc312', '#ff4757'][g.s], '#fff', 6); emo(g.s === 2 ? '🎅' : '🎄', 1205, CY, 100); text(['AVANCEZ', 'ATTENTION', 'STOP !'][g.s], 1205, CY + 105, 24); } });

game({ id: 'sprint', name: 'Sprint des rennes', icon: '🏁', rule: 'Alterne GAUCHE et DROITE le plus vite possible pour galoper !', bg: 'aurore', mu: 'race', time: 35, pad: { btns: ['GAUCHE', 'DROITE'] },
  init(g) { g.rows(); g.P.forEach(p => { p.x = 60; p.v = 0; p.y = p.L.cy; }); g.fin = 0; },
  down(g, p, k) { if (p.k === k) { p.v *= .8; return; } p.k = k; p.v = min(130, p.v + 13); },
  tick(g, dt) { for (const p of g.P) { if (p.fi) continue; p.v *= Math.exp(-1.25 * dt); p.x += p.v * dt; p.score = (p.x - 60) / 11.5; if (p.x > 1210) { p.fi = 1; p.score = 200 - g.fin++ * 10; snd('win'); g.burst(p.x, p.y, p.color, 30); } } if (g.fin >= max(1, g.N - 1)) g.end = true; },
  hud: p => p.fi ? '🏁' : max(0, floor(p.score)) + ' m',
  draw(g) { g.P.forEach(p => { const { y, h } = p.L, s = min(70, h * .8), b = abs(sin(p.x / 14)) * h * .12; rect(0, y + 2, W, h - 4, '#f4f9fffe', 12); rect(0, y + 2, W, h - 4, p.color + '66', 12); for (let i = 1; i < 10; i++) rect(60 + i * 115, y + 2, 3, h - 4, '#fff5'); rect(1210, y, 16, h, '#fff'); emo('🦌', p.x, p.y + 6 - b, s, 0, true); face(p, p.x - 8, p.y - h * .12 - b, h * .22, { name: false }); }); } });

const TRK = [[170, 400], [190, 220], [360, 160], [560, 210], [690, 330], [840, 300], [900, 180], [1070, 160], [1170, 300], [1130, 480], [960, 560], [780, 500], [620, 520], [500, 620], [280, 620]];
const PATH = TRK.flatMap((_, i) => { const [a, b, d, e] = [-1, 0, 1, 2].map(k => TRK.at((i + k) % TRK.length)); return range(14).map(k => { const t = k / 14; return [0, 1].map(j => .5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)); }); });
game({ id: 'circuit', name: 'Grand Prix miniature', icon: '🏎️', rule: 'Oriente le joystick dans la direction voulue. L’herbe ralentit ! Le plus de tours gagne.', bg: 'nuit', mu: 'race', time: 55,
  init(g) { g.P.forEach((p, i) => { const k = PATH.length - 3 - i * 2, q = PATH[k]; p.x = q[0] + (i % 2 ? 16 : -16); p.y = q[1]; p.k = k; p.lap = -1; p.h = -PI / 2; p.v = 0; p.r = 15; }); },
  tick(g, dt) {
    for (const p of g.P) {
      const on = hypot(p.sx, p.sy) > .3; if (on) p.h += clamp(angDiff(atan2(p.sy, p.sx), p.h), -4.2 * dt, 4.2 * dt); let bd = 1e9, bk = p.k;
      for (let j = -6; j < 12; j++) { const k = (p.k + j + PATH.length) % PATH.length, d = hypot(PATH[k][0] - p.x, PATH[k][1] - p.y); if (d < bd) { bd = d; bk = k; } } const df = bk - p.k; if (df < -PATH.length / 2) { p.lap++; if (p.lap > 0) { snd('coin'); g.pop('Tour ' + p.lap, p.x, p.y - 20, p.color); } } else if (df > PATH.length / 2) p.lap--; p.k = bk; p.off = bd > 48;
      p.v = lerp(p.v, on ? p.off ? 95 : 330 : 0, dt * (p.off ? 5 : 1.6)); p.vx = lerp(p.vx, cos(p.h) * p.v, dt * 6); p.vy = lerp(p.vy, sin(p.h) * p.v, dt * 6); p.x += p.vx * dt; p.y += p.vy * dt; box(p); p.score = max(0, p.lap * 100 + p.k / PATH.length * 100);
    }
    bump(g.P, .5);
  },
  hud: p => 'Tour ' + max(0, p.lap + 1),
  draw(g) { still(g, 'piste', () => { c.save(); c.translate(0, 9); line(PATH, '#0a042855', 122, true); c.restore(); line(PATH, '#f4f9ff', 118, true); c.setLineDash([22, 34]); line(PATH, '#e02c48', 106, true); c.setLineDash([]); line(PATH, '#4a4668', 94, true); line(PATH, '#565278', 60, true); c.setLineDash([18, 22]); line(PATH, '#ffffff80', 4, true); c.setLineDash([]); range(20).forEach(i => rect(122 + (i % 10) * 9.6, 394 + floor(i / 10) * 9, 9.6, 9, (i + floor(i / 10)) % 2 ? '#fff' : '#1b0f3d')); [[300, 330, '🌲'], [350, 440, '🎄'], [480, 390, '⛄'], [980, 350, '🎄'], [1010, 420, '🌲'], [60, 640, '🎁'], [660, 150, '🌲'], [1210, 640, '⛄'], [780, 640, '🎄']].forEach(([x, y, e]) => { blob(x, y + 34, 34); emo(e, x, y, 80); }); }); g.P.forEach(p => { c.save(); c.translate(p.x, p.y); c.rotate(p.h); for (const x of [-13, 12]) for (const y of [-15, 9]) rect(x - 6, y, 13, 7, '#2a2145', 3); rect(-24, -12, 48, 24, p.color, 10); c.restore(); face(p, p.x, p.y, 13); }); } });

game({ id: 'grenouille', name: 'Traversée de l’avenue', icon: '🐸', rule: 'Flèches pour avancer case par case. Rejoins l’autre trottoir sans te faire écraser.', bg: 'village', mu: 'rush', pad: { dpad: 1 },
  init(g) { g.lanesY = range(8).map(i => { const d = i % 2 ? 1 : -1, sp = rnd(90, 230), n = int(2, 4); return { d, sp, k: pick(['🚗', '🚕', '🚙', '🚌', '🛷']), xs: range(n).map(j => j * (W + 160) / n + rnd(60)) }; }); g.P.forEach(p => this.home(g, p)); },
  home(g, p) { p.cx = round(1 + p.i * 17 / max(1, g.N - 1) + .4); p.cy = 9; p.x = p.cx * 64 + 32; p.y = TOP + 9 * 64 + 32; },
  down(g, p, k) { if (p.cd > .3) return; const [dx, dy] = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }[k] || [0, 0]; p.cx = clamp(p.cx + dx, 0, 19); p.cy = clamp(p.cy + dy, 0, 9); snd('tap'); if (!p.cy) { g.add(p, 1, p.x, TOP + 60); g.burst(p.x, TOP + 40, p.color); this.home(g, p); } },
  tick(g, dt) {
    g.lanesY.forEach(l => { l.xs = l.xs.map(x => (x + l.d * l.sp * (1 + g.t * .012) * dt + W + 160) % (W + 160)); });
    for (const p of g.P) { p.x = lerp(p.x, p.cx * 64 + 32, dt * 22); p.y = lerp(p.y, TOP + p.cy * 64 + 32, dt * 22); const l = g.lanesY[p.cy - 1]; if (l && !p.inv && l.xs.some(x => abs(x - 80 - p.x) < 50)) { snd('hit'); g.buzz(p, 250); g.burst(p.x, p.y, p.color, 24); this.home(g, p); p.inv = 1; p.cd = 1; } }
  },
  draw(g) { still(g, 'rue', () => { rect(0, TOP, W, H, '#e4f0fc'); range(8).forEach(i => { const y = TOP + (i + 1) * 64; rect(0, y, W, 64, i % 2 ? '#4a4668' : '#535078'); if (i) for (let x = 20; x < W; x += 80) rect(x, y - 2, 40, 4, '#ffffff80'); }); for (const y of [TOP + 58, TOP + 9 * 64 - 6]) rect(-10, y, W + 20, 13, '#f8fbff', 6); range(9).forEach(i => { emo(['🎄', '🌲', '⛄'][i % 3], 70 + i * 143, TOP + 26, 56); }); }); g.lanesY.forEach((l, i) => { const y = TOP + (i + 1) * 64; l.xs.forEach(x => emo(l.k, x - 80, y + 32, 74, 0, l.d > 0)); }); g.P.forEach(p => hero(p, p.x, p.y, 20, { shadow: true })); } });

const MZ = 40, mx = x => 20 + x * MZ + MZ / 2, my = y => TOP + 20 + y * MZ + MZ / 2;
const drawMaze = (g, col, bg) => still(g, 'dedale', () => { rect(20, TOP + 20, 31 * MZ, 15 * MZ, bg, 8); g.m.forEach((r, y) => { for (let x = 0; x < r.length;) { let e = x; while (r[e] === 1) e++; if (e > x) rect(20 + x * MZ, TOP + 20 + y * MZ, (e - x) * MZ, MZ, col, 9); x = max(e, x + 1); } }); });
game({ id: 'labyrinthe', name: 'Labyrinthe express', icon: '🧭', rule: 'Trouve la sortie ⭐ avant les autres. Une nouvelle apparaît ensuite !', bg: 'nuit', mu: 'puzzle', time: 55,
  init(g) { g.m = maze(31, 15, 26); g.P.forEach(p => { p.gx = 15; p.gy = 7; p.r = 16; }); this.star(g); },
  star(g) { const f = []; g.m.forEach((r, y) => r.forEach((v, x) => !v && g.P.every(p => hypot(p.gx - x, p.gy - y) > 9) && f.push([x, y]))); const [x, y] = f.length ? pick(f) : pick([[1, 1], [29, 13], [1, 13], [29, 1]]); g.s = { x, y }; },
  tick(g, dt) { for (const p of g.P) { gridMove(p, (x, y) => g.m[y]?.[x] !== 0, 6.2, dt); p.x = mx(p.gx); p.y = my(p.gy); if (hypot(p.gx - g.s.x, p.gy - g.s.y) < .6) { g.add(p, 1); g.burst(p.x, p.y, '#ffd54a', 30); this.star(g); } } },
  draw(g) { drawMaze(g, '#3f9a5e', '#eef6ff'); emo('⭐', mx(g.s.x), my(g.s.y), 40 + sin(g.t * 6) * 8); g.P.forEach(p => face(p, p.x, p.y, 18)); } });

game({ id: 'pacnoel', name: 'Goinfre et fantômes', icon: '👻', rule: 'Mange les biscuits, évite les fantômes. Le sucre d’orge te permet de les croquer !', bg: 'espace', mu: 'sneaky', time: 50,
  init(g) { g.m = maze(31, 15, 95); g.d = g.m.map(r => r.map(v => v ? 0 : 1)); g.P.forEach((p, i) => { [p.gx, p.gy] = [[1, 1], [29, 13], [29, 1], [1, 13], [15, 1], [15, 13], [1, 7], [29, 7]][i]; p.r = 17; }); g.gh = range(4).map(i => ({ gx: 15, gy: 7, dx: 1, dy: 0, i })); range(5).forEach(() => { const y = pick([3, 5, 9, 11]), x = int(1, 14) * 2 + 1; g.d[y][x] = 2; }); },
  tick(g, dt) {
    const wall = (x, y) => g.m[y]?.[x] !== 0;
    for (const p of g.P) { p.pw = max(0, (p.pw || 0) - dt); if (!p.cd) gridMove(p, wall, p.pw ? 7 : 6, dt); p.x = mx(p.gx); p.y = my(p.gy); const x = round(p.gx), y = round(p.gy), v = g.d[y][x]; if (v) { g.d[y][x] = 0; p.score++; if (v === 2) { p.pw = 6; snd('coin'); } else snd('tap'); } }
    for (const h of g.gh) {
      if (h.w > 0) { h.w -= dt; continue; } h.p = (h.p || 0) + dt * (4 + g.t * .02); if (h.p >= 1) { h.p = 0; h.gx += h.dx; h.gy += h.dy; const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !wall(h.gx + a, h.gy + b)), f = o.filter(([a, b]) => a !== -h.dx || b !== -h.dy), t = g.P[(h.i + floor(g.t / 8)) % g.N], ch = f.length ? f : o; [h.dx, h.dy] = rnd() < .6 ? ch.sort((a, b) => hypot(h.gx + a[0] - t.gx, h.gy + a[1] - t.gy) - hypot(h.gx + b[0] - t.gx, h.gy + b[1] - t.gy))[0] : pick(ch); }
      const x = h.gx + h.dx * h.p, y = h.gy + h.dy * h.p; h.x = mx(x); h.y = my(y); for (const p of g.P) if (hypot(p.x - h.x, p.y - h.y) < 28) { if (p.pw) { g.add(p, 10); h.gx = 15; h.gy = 7; h.p = 0; h.w = 2; h.dx = h.dy = 0; } else if (!p.inv) { p.inv = 2.5; p.cd = 1; g.add(p, -min(10, p.score)); g.buzz(p, 250); } }
    }
    if (!g.d.some(r => r.some(Boolean))) g.d = g.m.map(r => r.map(v => v ? 0 : 1));
  },
  draw(g) { drawMaze(g, '#3f5ae8', '#0c0a34e0'); g.d.forEach((r, y) => r.forEach((v, x) => v === 1 ? circ(mx(x), my(y), 4.5, '#ffd9a0') : v && emo('🍭', mx(x), my(y), 32))); g.P.forEach(p => { if (p.pw) circ(p.x, p.y, 25, '#ffd54acc'); face(p, p.x, p.y, 18); }); g.gh.forEach(h => h.x && !(h.w > 0) && emo('👻', h.x, h.y, 38)); } });

game({ id: 'briques', name: 'Casse-briques', icon: '🏐', rule: 'Déplace la raquette avec le joystick, casse un maximum de briques.', bg: 'sucre', mu: 'rush', time: 50,
  init(g) { g.lanes(320); g.P.forEach(p => { p.px = p.L.cx; this.fill(p); this.ball(p); }); },
  fill(p) { const n = 6, w = p.L.w / n; p.bk = range(42).map(i => ({ x: p.L.x + i % n * w, y: 130 + floor(i / n) * 26, w: w - 3, r: floor(i / n) })); },
  ball(p) { p.bl = { x: p.L.cx, y: 480, vx: rnd(-90, 90), vy: 300, w: .6 }; },
  tick(g, dt) {
    for (const p of g.P) {
      const { x, w } = p.L, pw = w * .3, b = p.bl; p.px = clamp(p.px + p.sx * w * 2.6 * dt, x + pw / 2, x + w - pw / 2); if ((b.w -= dt) > 0) continue; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < x + 7) { b.x = x + 7; b.vx = abs(b.vx); } if (b.x > x + w - 7) { b.x = x + w - 7; b.vx = -abs(b.vx); } if (b.y < TOP + 12) b.vy = abs(b.vy);
      if (b.vy > 0 && b.y > 638 && b.y < 660 && abs(b.x - p.px) < pw / 2 + 8) { const s = min(560, hypot(b.vx, b.vy) * 1.03), a = (b.x - p.px) / pw * 1.9; b.vx = sin(a) * s; b.vy = -cos(a) * s; snd('tap'); }
      const i = p.bk.findIndex(k => b.x > k.x - 6 && b.x < k.x + k.w + 6 && b.y > k.y - 6 && b.y < k.y + 29); if (i >= 0) { const k = p.bk.splice(i, 1)[0]; if (b.x < k.x || b.x > k.x + k.w) b.vx *= -1; else b.vy *= -1; p.score++; snd('coin'); g.burst(b.x, b.y, COLORS[k.r], 6); if (!p.bk.length) { this.fill(p); p.score += 5; } }
      if (b.y > H) { g.add(p, -min(2, p.score), p.px, 620); this.ball(p); }
    }
  },
  draw(g) { g.P.forEach(p => { rect(p.L.x, TOP + 4, p.L.w, H - TOP - 8, '#0b0e2dc0', 10); p.bk.forEach(k => rect(k.x + 1, k.y, k.w, 23, COLORS[k.r], 4)); const w = p.L.w * .3; rect(p.px - w / 2, 645, w, 13, p.color, 6); circ(p.bl.x, p.bl.y, 8, '#fff'); face(p, p.px, 680, 17, { name: false }); }); } });

game({ id: '2048', name: 'Fusion 2048', icon: '🔢', rule: 'Fais glisser les tuiles ; deux identiques fusionnent. Marque le plus de points !', bg: 'cuisine', mu: 'puzzle', time: 55, pad: { dpad: 1 },
  init(g) { const n = g.N > 4 ? 4 : g.N; g.P.forEach((p, i) => { p.x = W / n * (i % n + .5); p.y = g.N > 4 ? 235 + floor(i / 4) * 315 : CY; p.m = range(4).map(() => [0, 0, 0, 0]); this.put(p); this.put(p); }); },
  put(p) { const f = range(16).filter(i => !p.m[i >> 2][i & 3]); if (f.length) { const i = pick(f); p.m[i >> 2][i & 3] = rnd() < .85 ? 2 : 4; } },
  slide(m, k) { let s = 0; const T = m => m[0].map((_, i) => m.map(r => r[i])), F = m => m.map(r => [...r].reverse()), L = m => m.map(r => { r = r.filter(Boolean); for (let i = 0; i < r.length - 1; i++) if (r[i] === r[i + 1]) { r[i] *= 2; s += r[i]; r.splice(i + 1, 1); } return [...r, 0, 0, 0, 0].slice(0, 4); }); const o = { L: () => L(m), R: () => F(L(F(m))), U: () => T(L(T(m))), D: () => T(F(L(F(T(m))))) }[k](); return [o, s]; },
  down(g, p, k) { if (typeof k !== 'string' || !'LRUD'.includes(k)) return; const [m, s] = this.slide(p.m, k); if (m.join() === p.m.join()) return; p.m = m; if (s) g.add(p, s, p.x, p.y - 100); else snd('tap'); this.put(p); if ([...'LRUD'].every(k => this.slide(p.m, k)[0].join() === p.m.join())) { p.m = range(4).map(() => [0, 0, 0, 0]); this.put(p); this.put(p); g.pop('BLOQUÉ', p.x, p.y, '#f66'); } },
  draw(g) { g.P.forEach(p => { rect(p.x - 132, p.y - 132, 264, 264, '#5c4a3d', 16); outline(p.x - 132, p.y - 132, 264, 264, 16, p.color); p.m.forEach((r, j) => r.forEach((v, i) => { const x = p.x - 124 + i * 62, y = p.y - 124 + j * 62; rect(x + 2, y + 2, 58, 58, v ? `hsl(${50 - Math.log2(v) * 24} 90% ${64 - Math.log2(v) * 1.5}%)` : '#7d6757', 9); if (v) text(v, x + 31, y + 32, v > 99 ? 22 : 30); })); face(p, p.x - 120, p.y - 128, 20, { name: false }); }); } });

game({ id: 'invaders', name: 'Envahisseurs givrés', icon: '👾', rule: 'Détruis les envahisseurs avant les autres et esquive leurs bombes.', bg: 'espace', mu: 'battle', pad: { stick: 1, btns: ['FEU'] },
  init(g) { g.P.forEach((p, i) => { p.x = W * (i + .5) / g.N; p.y = 665; p.r = 20; }); g.bs = []; g.bo = []; g.w = 0; this.wave(g); },
  wave(g) { g.w++; g.d = 1; g.e = range(44).map(i => ({ x: 200 + i % 11 * 76, y: 130 + floor(i / 11) * 56, k: ['👾', '👻', '🤖', '🎃'][floor(i / 11)], v: 4 - floor(i / 11) })); },
  down(g, p) { if (!p.cd && !p.inv) { p.cd = .32; g.bs.push({ x: p.x, y: p.y - 24, p }); snd('shoot'); } },
  tick(g, dt) {
    const v = (50 + g.w * 20 + (44 - g.e.length) * 4) * g.d; let ed = false; for (const e of g.e) { e.x += v * dt; if (e.x < 40 || e.x > W - 40) ed = true; } if (ed) { g.d *= -1; g.e.forEach(e => { e.y = min(520, e.y + 16); e.x += g.d * 6; }); }
    if (g.e.length && rnd() < dt * (1.2 + g.w)) { const e = pick(g.e); g.bo.push({ x: e.x, y: e.y }); } for (const p of g.P) p.x = clamp(p.x + p.sx * 480 * dt, 24, W - 24);
    g.bs = g.bs.filter(b => { b.y -= 720 * dt; const i = g.e.findIndex(e => abs(e.x - b.x) < 26 && abs(e.y - b.y) < 24); if (i >= 0) { const e = g.e.splice(i, 1)[0]; g.add(b.p, e.v, e.x, e.y); g.burst(e.x, e.y, '#c6f', 10); return false; } return b.y > TOP; });
    g.bo = g.bo.filter(b => { b.y += 290 * dt; const p = g.P.find(p => !p.inv && hypot(p.x - b.x, p.y - b.y) < 26); if (p) { p.inv = 2; g.add(p, -2); g.buzz(p, 200); return false; } return b.y < H; }); if (!g.e.length) this.wave(g);
  },
  draw(g) { rect(0, TOP, W, H, '#07051cb0'); g.e.forEach(e => emo(e.k, e.x, e.y + sin(g.t * 5 + e.x) * 3, 42)); g.bs.forEach(b => rect(b.x - 3, b.y - 10, 6, 20, b.p.color, 3)); g.bo.forEach(b => emo('💣', b.x, b.y, 24)); g.P.forEach(p => { poly([[p.x - 30, p.y + 26], [p.x, p.y - 34], [p.x + 30, p.y + 26]], p.color); face(p, p.x, p.y + 4, 19); }); } });

game({ id: 'corde', name: 'Tir à la corde', icon: '💪', rule: 'Rouges contre bleus ! Tire quand l’anneau touche le cercle : en rythme, c’est trois fois plus fort.', bg: 'village', mu: 'battle', teams: true, time: 32, min: 2, pad: { btns: ['TIRE !'] },
  init(g) { g.o = 0; g.v = 0; const k = [0, 0]; g.P.forEach(p => { p.k = k[p.team]++; }); g.sz = k; },
  ph: g => g.t * 1.4 % 1,
  down(g, p) { if (p.cd) return; p.cd = .22; const f = this.ph(g), ok = f > .84 || f < .12; g.v += (p.team ? 1 : -1) * (ok ? 34 : 8) / g.sz[p.team]; p.pull = .2; if (ok) { g.pop('HISSE', p.x, p.y - 40, '#ffd54a', 22); snd('coin'); } },
  tick(g, dt) { g.v *= Math.exp(-2.2 * dt); g.o += g.v * dt * 3; for (const p of g.P) { p.pull = max(0, (p.pull || 0) - dt); p.x = CX + g.o + (p.team ? 1 : -1) * (170 + p.k * 105 + (p.pull ? 12 : 0)); p.y = 440 + p.k % 2 * 14; } if (abs(g.o) > 250) g.end = true; g.team = g.o < 0 ? [1, 0] : [0, 1]; g.P.forEach(p => { p.score = g.team[p.team]; }); },
  hud: p => p.team ? 'BLEU' : 'ROUGE',
  draw(g) { const f = this.ph(g); circ(CX, 210, 52, f > .84 || f < .12 ? '#2ed573' : '#0008', '#fff', 6); circ(CX, 210, 52 + (1 - f) * 90, null, '#ffd54a', 7); text('HISSE', CX, 210, 26); rect(-20, 480, W + 40, 260, '#e8f2ff', 20); rect(CX - 258, 500, 16, 130, '#ff4757', 8); rect(CX + 242, 500, 16, 130, '#2e9bff', 8); line([[CX + g.o - 620, 455], [CX + g.o + 620, 455]], '#e8c98a', 14); emo('🎀', CX + g.o, 455, 64); g.P.forEach(p => { circ(p.x, p.y + 30, 30, p.tint + '90'); hero(p, p.x, p.y + 14, 34, { rot: (p.team ? 1 : -1) * (p.pull ? .3 : .1) }); }); } });
