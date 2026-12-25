// Adresse : viser, doser, équilibrer.
import { game as reg, W, H, TOP, TAU, PI, c, hypot, sin, cos, atan2, sign, abs, min, max, floor, round, rnd, int, pick, shuffle, clamp, lerp, dist, range, angDiff, rect, circ, oval, line, poly, text, emo, face, hero, still, outline, grad, blob, steer, box, bump, walls } from '../engine.js';
import { snd } from '../audio.js';
const game = d => reg({ cat: 'Adresse', ...d }), CX = W / 2, CY = (TOP + H) / 2;
const spread = (g, y, m = 120) => g.P.forEach((p, i) => { p.x = m + (W - 2 * m) * (i + .5) / g.N; p.y = y; });
const aimLine = (p, x, y) => { const n = 9; range(n).forEach(i => circ(lerp(p.x, x, (i + 1) / n), lerp(p.y, y, (i + 1) / n), 4 + i * .4, p.color)); };

game({ id: 'chamboule', name: 'Chamboule-tout', icon: '🥫', rule: 'Fais tomber les boîtes ! Glisse vers le haut, plus long = plus haut. Les dorées valent 3.', bg: 'marche', mu: 'fair', pad: { fling: 1 },
  init(g) { spread(g, 672); g.bs = []; this.stack(g); },
  stack(g) { g.cans = []; for (const x of [260, 640, 1020]) for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) g.cans.push({ x: x + (i - (3 - l) / 2) * 60, y: 440 - l * 66, l, au: rnd() < .13, vx: 0, vy: 0, a: 0 }); },
  aim: (p, x, y) => ({ x: p.x + x * 900, y: 650 + y * 560 }),
  fling(g, p, x, y) { if (p.cd || y > 0) return; p.cd = .75; const t = this.aim(p, x, y); g.bs.push({ p, x0: p.x, y0: p.y, x1: t.x, y1: t.y, t: 0 }); snd('jump'); },
  knock(g, k, p, vx) { if (k.dn) return; k.dn = 1; k.vx = vx + rnd(-90, 90); k.vy = rnd(-330, -120); g.add(p, k.au ? 3 : 1, k.x, k.y); },
  tick(g, dt) {
    g.bs = g.bs.filter(b => {
      if ((b.t += dt / .5) < 1) return true; const hit = g.cans.filter(k => !k.dn && hypot(k.x - b.x1, k.y - b.y1) < 46);
      if (hit.length) { snd('boom'); hit.forEach(k => this.knock(g, k, b.p, (k.x - b.x1) * 6 + (b.x1 - b.x0) * .3)); for (let again = true; again;) { again = false; for (const k of g.cans) if (!k.dn && k.l && g.cans.filter(o => !o.dn && o.l === k.l - 1 && abs(o.x - k.x) < 35).length < 2) { this.knock(g, k, b.p, rnd(-120, 120)); again = true; } } } else g.burst(b.x1, b.y1, '#ddd', 5);
      return false;
    });
    g.cans = g.cans.filter(k => { if (k.dn) { k.vy += 1100 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.vx * dt * .04; } return k.y < H + 60; });
    if (!g.cans.some(k => !k.dn)) this.stack(g);
  },
  draw(g) {
    still(g, 'stand', () => { rect(0, TOP, W, H, '#1a0f4570'); rect(60, 500, W - 120, 104, '@bois', 10); range(9).forEach(i => rect(74 + i * 126, 516, 118, 74, '@bois', 8)); rect(44, 473, W - 88, 36, '@bois', 10); range(16).forEach(i => { c.fillStyle = i % 2 ? '#fff8ee' : '#e8344e'; c.beginPath(); c.roundRect(i * 80, TOP - 10, 80.5, 78, [0, 0, 40, 40]); c.fill(); }); c.fillStyle = '#0a042830'; c.fillRect(0, TOP - 10, W, 14); });
    g.cans.forEach((k, i) => { c.save(); c.translate(k.x, k.y); c.rotate(k.a); const col = k.au ? '#ffc312' : ['#2e9bff', '#2ed573', '#c56cf0', '#ff8c1a'][k.l]; rect(-26, -32, 52, 64, col, 7); rect(-26, -14, 52, 22, '#ffffffe8'); emo(k.au ? '⭐' : '❄️', 0, -3, 20); c.restore(); });
    g.P.forEach(p => { if (p.mx !== undefined && p.my < 0) { const t = this.aim(p, p.mx, p.my); aimLine(p, t.x, t.y); circ(t.x, t.y, 16, null, p.color, 5); } hero(p); });
    g.bs.forEach(b => circ(lerp(b.x0, b.x1, b.t), lerp(b.y0, b.y1, b.t) - sin(b.t * PI) * 90, 22 - b.t * 9, '#fff', b.p.color, 5));
  } });

game({ id: 'canards', name: 'Tir aux canards', icon: '🦆', rule: 'Vise au joystick et tire. Canard 1, oie dorée 5… mais jamais le Père Noël (−3) !', bg: 'foret', mu: 'fair', pad: { stick: 1, btns: ['FEU'] },
  init(g) { spread(g, 400); g.o = []; g.n = 0; },
  down(g, p) { if (p.cd) return; p.cd = .28; p.fl = .1; snd('shoot'); const o = g.o.filter(o => !o.dn && hypot(o.x - p.x, o.y - p.y) < o.s * .62)[0]; if (o) { o.dn = 1; o.vy = -200; g.add(p, o.v, o.x, o.y); g.burst(o.x, o.y, '#ffe', 10); } },
  tick(g, dt) {
    if ((g.n -= dt) < 0) { g.n = rnd(.2, .55); const row = int(0, 3), d = row % 2 ? 1 : -1, [k, v, sp] = rnd() < .13 ? ['🎅', -3, 170] : rnd() < .1 ? ['🦢', 5, 380] : ['🦆', 1, 150]; g.o.push({ k, v, x: d > 0 ? -50 : W + 50, row, y: 0, d, sp: sp + rnd(80), s: 78 - row * 6 + 10, ph: rnd(9) }); }
    g.o = g.o.filter(o => { if (o.dn) { o.vy += 900 * dt; o.y += o.vy * dt; return o.y < H + 80; } o.x += o.d * o.sp * dt; o.y = 190 + o.row * 125 + sin(g.t * 3 + o.ph) * 16; return o.x > -80 && o.x < W + 80; });
    for (const p of g.P) { p.x = clamp(p.x + p.sx * abs(p.sx) * 780 * dt, 10, W - 10); p.y = clamp(p.y + p.sy * abs(p.sy) * 640 * dt, TOP + 10, H - 10); p.fl = max(0, (p.fl || 0) - dt); }
  },
  draw(g) { for (let r = 0; r < 4; r++) { g.o.filter(o => o.row === r).forEach(o => emo(o.k, o.x, o.y, o.s, o.dn ? 3 : 0, o.d > 0)); const wy = 246 + r * 125, wx = sin(g.t * 2 + r) * 30; c.beginPath(); c.moveTo(-60, wy + 70); for (let x = -80; x < W + 80; x += 80) c.quadraticCurveTo(x + wx, wy - 26, x + 40 + wx, wy), c.quadraticCurveTo(x + 60 + wx, wy + 12, x + 80 + wx, wy); c.lineTo(W + 80, H); c.lineTo(-60, H); c.closePath(); c.fillStyle = ['#6fd0fa', '#3fb4f0', '#1f92dc', '#1470b8'][r]; c.fill(); c.strokeStyle = '#ffffffb0'; c.lineWidth = 4; c.stroke(); } g.P.forEach(p => { circ(p.x, p.y, 26, p.fl ? '#fffc' : null, p.color, 6); line([[p.x - 38, p.y], [p.x + 38, p.y]], p.color, 3); line([[p.x, p.y - 38], [p.x, p.y + 38]], p.color, 3); face(p, p.x + 32, p.y + 32, 15, { name: false }); }); } });

game({ id: 'basket', name: 'Panier de Noël', icon: '🏀', rule: 'Glisse pour lancer le ballon dans le panier mobile. De loin : 3 points !', bg: 'atelier', mu: 'race', pad: { fling: 1 },
  init(g) { spread(g, 650, 60); g.bs = []; g.h = { x: CX, y: 270 }; },
  fling(g, p, x, y) { if (p.cd || y > -.05) return; p.cd = .6; g.bs.push({ p, x: p.x, y: p.y - 20, vx: x * 1150, vy: y * 1300, r: 20, far: abs(p.x - g.h.x) > 330 }); snd('jump'); },
  tick(g, dt) {
    g.h.x = CX + sin(g.t * .8) * 380; g.h.y = 270 + sin(g.t * 1.3) * 50;
    g.bs = g.bs.filter(b => { const oy = b.y; b.vy += 1250 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < 20 || b.x > W - 20) b.vx *= -.8, b.x = clamp(b.x, 20, W - 20);
      for (const s of [-1, 1]) { const rx = g.h.x + s * 58, d = hypot(b.x - rx, b.y - g.h.y); if (d < 26) { const nx = (b.x - rx) / d, ny = (b.y - g.h.y) / d, v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= 1.6 * v * nx; b.vy -= 1.6 * v * ny; } } }
      if (!b.ok && b.vy > 0 && oy <= g.h.y && b.y > g.h.y && abs(b.x - g.h.x) < 48) { b.ok = 1; b.vx *= .2; g.add(b.p, b.far ? 3 : 2, g.h.x, g.h.y - 40); g.burst(g.h.x, g.h.y + 30, '#ffd54a', 16); } return b.y < H + 40; });
  },
  draw(g) { const { x, y } = g.h; rect(x - 90, y - 120, 180, 110, '#fff', 10); outline(x - 35, y - 75, 70, 50, 6, '#e02c48', 6); g.bs.forEach(b => emo('🏀', b.x, b.y, 42, b.x / 40)); for (let i = 0; i <= 6; i++) line([[x - 55 + i * 18, y], [x - 34 + i * 11.5, y + 62]], '#fffc', 3); line([[x - 58, y], [x + 58, y]], '#ff5a1f', 11); g.P.forEach(p => { if (p.my < -.05 && p.mx !== undefined) range(9).forEach(i => { const t = i * .07; circ(p.x + p.mx * 1150 * t, p.y - 20 + p.my * 1300 * t + 625 * t * t, 5, p.color); }); hero(p); }); } });

game({ id: 'archer', name: 'Archers du village', icon: '🎯', rule: 'Ton viseur tourne tout seul : appuie quand il passe au centre. 6 flèches.', bg: 'foret', mu: 'sneaky', time: 40, pad: { btns: ['TIRE'] },
  init(g) { g.P.forEach((p, i) => { p.f = [rnd(1.6, 2.1), rnd(2.2, 2.9), rnd(TAU), rnd(TAU)]; p.n = 6; p.ar = []; }); },
  down(g, p) { if (p.cd || !p.n) return; p.cd = .8; p.n--; const d = hypot(p.x - CX, p.y - CY), v = max(0, 10 - floor(d / 28)); p.ar.push([p.x, p.y]); snd('hit'); v ? g.add(p, v) : g.pop('Raté', p.x, p.y, p.color); if (g.P.every(o => !o.n)) g.T = min(g.T, g.t + 1.2); },
  tick(g) { for (const p of g.P) { const k = 1 + g.t * .012, [a, b, u, v] = p.f; p.x = CX + sin(g.t * a * k + u) * 250; p.y = CY + sin(g.t * b * k + v) * 250; } },
  hud: p => round(p.score) + ' 🏹' + p.n,
  draw(g) { still(g, 'cible', () => { line([[CX - 120, H], [CX - 60, CY]], '#8a5434', 26); line([[CX + 120, H], [CX + 60, CY]], '#8a5434', 26); circ(CX, CY + 10, 300, '#0a042866'); circ(CX, CY, 298, '#d8a25a'); for (let i = 10; i > 0; i--) circ(CX, CY, i * 28, ['#ffd54a', '#ffc83c', '#ff5a6e', '#f04458', '#4aa8ff', '#2e8ae8', '#4a4470', '#3a3458', '#ffffff', '#eef2ff'][i - 1] + 'fe', '#14063033', 2); c.fillStyle = '#ffffff26'; c.beginPath(); c.ellipse(CX - 80, CY - 130, 150, 80, -.5, 0, TAU); c.fill(); }); g.P.forEach(p => p.ar.forEach(([x, y]) => { circ(x, y, 9, p.color, '#fff', 3); })); g.P.forEach(p => { if (p.n) { circ(p.x, p.y, 24, null, p.color, 6); face(p, p.x, p.y - 42, 17, { name: false }); circ(p.x, p.y, 4, p.color); } }); } });

game({ id: 'peche', name: 'Pêche au gros', icon: '🎣', rule: 'Maintiens pour descendre l’hameçon, relâche pour remonter ta prise. Évite les bottes !', bg: 'aurore', mu: 'waltz', pad: { btns: ['DESCENDRE'] },
  init(g) { spread(g, 190, 60); g.P.forEach(p => { p.d = 0; }); g.fs = range(16).map(() => this.fish()); },
  fish() { const [k, v, y, s] = pick([['🐟', 2, 340, 40], ['🐟', 2, 400, 40], ['🐠', 3, 460, 44], ['🐡', 4, 530, 48], ['🐙', 6, 610, 54], ['🦀', 5, 680, 44], ['👢', -2, 480, 44], ['👢', -2, 350, 44], ['💎', 10, 685, 36]]); const d = rnd() < .5 ? 1 : -1; return { k, v, s, y: y + rnd(-25, 20), x: rnd(W), d, sp: k === '💎' ? 25 : rnd(60, 170) }; },
  tick(g, dt) {
    for (const f of g.fs) { f.x += f.d * f.sp * dt; if (f.x < -40) f.x = W + 40; if (f.x > W + 40) f.x = -40; }
    for (const p of g.P) {
      if (p.b[0] && !p.got) p.d = min(490, p.d + 330 * dt); else p.d = max(0, p.d - (p.got ? 420 : 480) * dt); const hy = 215 + p.d;
      if (!p.got && p.d > 40) { const i = g.fs.findIndex(f => abs(f.x - p.x) < 28 && abs(f.y - hy) < 26); if (i >= 0) { p.got = g.fs.splice(i, 1)[0]; snd('tap'); g.buzz(p); g.fs.push({ ...this.fish(), x: rnd() < .5 ? -40 : W + 40 }); } }
      if (p.got && !p.d) { g.add(p, p.got.v); p.got = null; }
    }
  },
  draw(g) { still(g, 'mer', () => { c.fillStyle = grad(c, 0, 220, 0, H, [0, '#2aa0e0'], [.4, '#1468b0'], [1, '#0a2a66']); c.fillRect(0, 220, W, H); range(9).forEach(i => { c.fillStyle = '#ffffff0c'; c.beginPath(); c.moveTo(60 + i * 150, 220); c.lineTo(110 + i * 150, 220); c.lineTo(40 + i * 150, H); c.lineTo(-60 + i * 150, H); c.fill(); }); range(26).forEach(i => { const x = i * 51 + 10, h = 24 + i * 37 % 50; line([[x, H], [x + 6, H - h * .5], [x - 4, H - h]], i % 2 ? '#1f8a7a' : '#c84a7a', 7); }); range(30).forEach(i => circ(i * 173 % W, 260 + i * 97 % 440, 3 + i % 4, null, '#ffffff40', 2)); }); c.beginPath(); c.moveTo(0, 240); for (let x = 0; x <= W; x += 20) c.lineTo(x, 218 + sin(x / 38 + g.t * 2.4) * 6); c.lineTo(W, 240); c.fillStyle = '#2aa0e0'; c.fill(); c.strokeStyle = '#ffffffc0'; c.lineWidth = 4; c.stroke(); g.fs.forEach(f => emo(f.k, f.x, f.y, f.s, 0, f.d > 0)); g.P.forEach(p => { const y = 215 + p.d; poly([[p.x - 48, 200], [p.x + 48, 200], [p.x + 30, 232], [p.x - 30, 232]], p.color); face(p, p.x, 168, 27); line([[p.x, 210], [p.x, y]], '#fff', 2); emo('⚓', p.x, y + 6, 26); if (p.got) emo(p.got.k, p.x, y + 16, p.got.s); }); } });

game({ id: 'ballon', name: 'Ballon gourmand', icon: '🎈', rule: 'Maintiens pour gonfler, relâche pour encaisser. S’il éclate, tu perds tout l’air !', bg: 'marche', mu: 'fair', time: 40, pad: { btns: ['GONFLER'] },
  init(g) { g.lanes(200); g.P.forEach(p => { p.x = p.L.cx; p.y = 600; p.s = 0; p.lim = this.lim(); }); }, lim: () => 25 + 75 * rnd() ** .8,
  up(g, p) { if (p.s > 4) { g.add(p, round(p.s), p.x, 300); } p.s = 0; p.lim = this.lim(); },
  tick(g, dt) { for (const p of g.P) if (p.b[0] && !p.cd) { p.s += dt * 32; if (p.s > p.lim) { p.s = 0; p.cd = 1.3; p.b[0] = false; p.lim = this.lim(); snd('boom'); g.buzz(p, 250); g.burst(p.x, 440, p.color, 30, 450); g.pop('POP !', p.x, 420, p.color); } } },
  draw(g) { g.P.forEach(p => { const r = 14 + p.s * .78, y = 550 - r; line([[p.x, 575], [p.x, y + r]], '#fff', 3); oval(p.x, y, r, r * 1.12, p.color); oval(p.x - r * .35, y - r * .4, r * .18, r * .28, '#fff9'); if (p.s > 4) text(round(p.s), p.x, y, 20 + r * .3); hero(p, p.x, 620, 30); }); } });

game({ id: 'equilibre', name: 'Funambules', icon: '🤹', rule: 'Appuie du côté opposé à la chute pour rester debout. Le vent se lève…', bg: 'toits', mu: 'tension', mode: 'last', time: 50, pad: { btns: ['◀', '▶'] },
  init(g) { g.lanes(200); g.P.forEach(p => { p.a = rnd(-.05, .05); p.w = 0; p.x = p.L.cx; p.y = 440; }); g.wd = 0; g.nw = 3; },
  tick(g, dt) { if ((g.nw -= dt) < 0) { g.nw = rnd(1.5, 3); g.wd = rnd(-1, 1) * (.5 + g.t * .07); } for (const p of g.A) { p.w += (p.a * (1.4 + g.t * .06) + g.wd * .6 + rnd(-1, 1) + ((p.b[1] | 0) - (p.b[0] | 0)) * (2.4 + g.t * .06)) * dt; p.w *= 1 - .5 * dt; p.a += p.w * dt; if (abs(p.a) > 1.15) g.kill(p); } },
  draw(g) { line([[0, 588], [W, 588]], '#e8d0a0', 12); text((g.wd < 0 ? '⬅ ' : '') + '💨'.repeat(1 + min(4, floor(abs(g.wd) * 1.5))) + (g.wd > 0 ? ' ➡' : ''), CX, 130, 40); g.P.forEach(p => { if (!p.alive) return; const s = sin(p.a), k = -cos(p.a), x = p.L.cx, f = d => [x + s * d, 580 + k * d]; const [mx, my] = f(56), q = min(82, p.L.w / 2); hero(p, ...f(48), 44, { rot: p.a, name: false, sad: abs(p.a) > .6 }); line([[mx - q * cos(p.a), my - q * s], [mx + q * cos(p.a), my + q * s]], '#ffd54a', 9); text(p.name, x, 620, 18, p.color); }); } });

game({ id: 'golf', name: 'Mini-golf glacé', icon: '⛳', rule: 'Glisse pour frapper ta balle. Chaque trou réussi rapporte 1 point et le drapeau bouge.', bg: 'nuit', mu: 'puzzle', time: 55, pad: { fling: 1 },
  init(g) { g.w = [[380, 200, 30, 260], [620, 420, 30, 260], [860, 180, 30, 280], [200, 560, 200, 30], [1000, 540, 140, 30], [560, 200, 150, 30]]; g.P.forEach((p, i) => { p.x = 80; p.y = TOP + 60 + i * 70; p.r = 14; }); this.hole(g); },
  hole(g) { let h; do h = { x: rnd(450, W - 80), y: rnd(TOP + 60, H - 60), r: 24 }; while (g.w.some(([x, y, w, k]) => h.x > x - 50 && h.x < x + w + 50 && h.y > y - 50 && h.y < y + k + 50) || g.h && dist(h, g.h) < 300); g.h = h; },
  fling(g, p, x, y) { if (hypot(p.vx, p.vy) > 60 || p.cd) return; p.cd = .3; p.vx = x * 1150; p.vy = y * 1150; snd('hit'); },
  tick(g, dt) { for (const p of g.P) { const f = Math.exp(-1.25 * dt); p.vx *= f; p.vy *= f; if (hypot(p.vx, p.vy) < 12) p.vx = p.vy = 0; p.x += p.vx * dt; p.y += p.vy * dt; walls(p, g.w, .8); box(p, .8, 20, TOP + 16, W - 20, H - 16); if (!g.win && dist(p, g.h) < 25 && hypot(p.vx, p.vy) < 620) { g.add(p, 1); g.burst(g.h.x, g.h.y, '#ffd54a', 30); snd('win'); p.vx = p.vy = 0; g.win = 1; } } if (g.win) { g.win = 0; this.hole(g); } },
  draw(g) { still(g, 'green', () => { rect(8, TOP + 4, W - 16, H - TOP - 14, '@bois', 30); c.save(); c.beginPath(); c.roundRect(20, TOP + 16, W - 40, H - TOP - 32, 22); c.clip(); range(21).forEach(i => range(11).forEach(j => rect(i * 64, TOP + j * 64, 64, 64, (i + j) % 2 ? '@glace' : '#bce6fc'))); c.fillStyle = '#ffffff40'; range(7).forEach(i => { c.beginPath(); c.moveTo(i * 210, TOP); c.lineTo(i * 210 + 50, TOP); c.lineTo(i * 210 - 150, H); c.lineTo(i * 210 - 200, H); c.fill(); }); c.restore(); g.w.forEach(([x, y, w, h]) => rect(x, y, w, h, '@bois', 10)); }); circ(g.h.x, g.h.y, 23, '#123', '#fff', 3); emo('🚩', g.h.x + 14, g.h.y - 34, 58); g.P.forEach(p => { if (p.mx !== undefined && hypot(p.vx, p.vy) < 60) aimLine(p, p.x + p.mx * 220, p.y + p.my * 220); circ(p.x, p.y, 13, '#fff', p.color, 5); face(p, p.x, p.y - 32, 16); }); } });

game({ id: 'curling', name: 'Curling', icon: '🥌', rule: '4 pierres. Glisse vers la droite pour lancer ; le plus près du centre marque, et tu peux chasser les autres.', bg: 'nuit', mu: 'waltz', time: 48, pad: { fling: 1 },
  init(g) { g.rows(); g.st = []; g.P.forEach(p => { p.n = 4; p.x = 60; p.y = p.L.cy; }); g.c = { x: 1000, y: CY }; },
  fling(g, p, x, y) { if (!p.n || p.cd || x < .05) return; p.n--; p.cd = 1.4; g.st.push({ x: p.x + 40, y: p.y, vx: x * 980, vy: y * 980, r: 22, p }); snd('jump'); },
  tick(g, dt) {
    for (const s of g.st) { const f = Math.exp(-.62 * dt), v = hypot(s.vx, s.vy), k = max(0, 1 - 26 * dt / (v || 1)) * f; s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; } bump(g.st, .9, (a, b, v) => v > 30 && snd('hit')); g.st = g.st.filter(s => s.x < W + 30 && s.y > TOP && s.y < H + 20);
    g.P.forEach(p => { p.score = 0; }); g.st.forEach(s => { const d = dist(s, g.c); s.v = d < 50 ? 10 : d < 115 ? 5 : d < 185 ? 3 : d < 255 ? 1 : 0; s.p.score += s.v; });
    if (g.P.every(p => !p.n) && g.st.every(s => hypot(s.vx, s.vy) < 3)) g.T = min(g.T, g.t + 1);
  },
  hud: p => round(p.score) + ' 🥌' + p.n,
  draw(g) { still(g, 'piste', () => { rect(10, TOP + 6, W - 20, H - TOP - 18, '@neige', 24); c.fillStyle = '#ffffff90'; range(8).forEach(i => { c.beginPath(); c.moveTo(60 + i * 170, TOP + 8); c.lineTo(100 + i * 170, TOP + 8); c.lineTo(-40 + i * 170, H - 14); c.lineTo(-80 + i * 170, H - 14); c.fill(); }); line([[150, TOP + 20], [150, H - 26]], '#ff5a6e', 7); [[255, '#4aa8ff'], [185, '#ffffff'], [115, '#ff5a6e'], [50, '#ffffff']].forEach(([r, k]) => circ(g.c.x, g.c.y, r, k + 'e8', '#14063022', 3)); [[25, 10], [82, 5], [150, 3], [220, 1]].forEach(([d, v]) => text(v, g.c.x, g.c.y - d, 24, '#222')); }); g.P.forEach(p => { face(p, p.x, p.y, 28); if (p.n && p.mx > .05) aimLine(p, p.x + p.mx * 420, p.y + p.my * 420); }); g.st.forEach(s => { blob(s.x, s.y + 14, 22); circ(s.x, s.y, 22, '#667', s.p.color, 6); face(s.p, s.x, s.y, 15, { name: false }); }); } });

game({ id: 'taupes', name: 'Tape-lutins', icon: '🔨', rule: 'Tape la bonne case sur ton téléphone ! Le premier marque. Pas la bombe (−3) !', bg: 'nuit', mu: 'sneaky', pad: { opts: range(9).map(i => i + 1), cols: 3 },
  init(g) { g.h = range(9).map(() => null); g.n = .5; },
  tick(g, dt) { if ((g.n -= dt) < 0) { g.n = rnd(.35, .85) - min(.25, g.t * .006); const f = range(9).filter(i => !g.h[i]); if (f.length > 3) { const r = rnd(), [k, v] = r < .22 ? ['💣', -3] : r < .34 ? ['🎅', 5] : ['🐹', 1]; g.h[pick(f)] = { k, v, t: 0, T: rnd(1.1, 1.9) }; } } g.h = g.h.map(o => o && (o.t += dt) < o.T ? o : null); },
  choose(g, p, i) { const o = g.h[i], x = CX + (i % 3 - 1) * 270, y = 210 + floor(i / 3) * 190; if (!o || p.cd) { p.cd = max(p.cd, .25); return; } g.h[i] = null; g.add(p, o.v, x, y - 30); g.burst(x, y, p.color, 18); face(p, x, y); if (o.v < 0) { snd('boom'); g.buzz(p, 250); } },
  draw(g) { range(9).forEach(i => { const x = CX + (i % 3 - 1) * 270, y = 230 + floor(i / 3) * 190, o = g.h[i]; oval(x, y + 28, 122, 50, '#f4f9ff'); oval(x, y + 25, 104, 39, '#2a1a4afe'); if (o) { const k = min(1, o.t * 7, (o.T - o.t) * 7); c.save(); c.beginPath(); c.rect(x - 110, y - 140, 220, 172); c.clip(); emo(o.k, x, y - 25 + (1 - k) * 100, 100); c.restore(); } text(i + 1, x + 95, y + 45, 26, '#ffe27a'); }); } });

game({ id: 'cercle', name: 'Le cercle parfait', icon: '⭕', rule: 'Dessine un cercle d’un seul trait, le plus parfait possible. Ton meilleur essai compte.', bg: 'biblio', mu: 'puzzle', time: 32, pad: { touch: 1 },
  init(g) { const n = g.N > 4 ? 4 : g.N; g.P.forEach((p, i) => { p.x = W / n * (i % n + .5); p.y = g.N > 4 ? 240 + floor(i / 4) * 310 : CY; p.pt = []; p.R = g.N > 4 ? 125 : min(150, W / n / 2 - 10); }); },
  touch(g, p, x, y, ph) {
    if (ph === 'start') p.pt = []; p.pt.push([x, y]); if (ph !== 'end' || p.pt.length < 12) return;
    const n = p.pt.length, L = p.pt.reduce((s, q, i) => s + (i ? hypot(q[0] - p.pt[i - 1][0], q[1] - p.pt[i - 1][1]) : 0), 0);
    let mx = 0, my = 0; p.pt.forEach((q, i) => { const w = i ? hypot(q[0] - p.pt[i - 1][0], q[1] - p.pt[i - 1][1]) / L : 0; mx += q[0] * w; my += q[1] * w; });
    const rs = p.pt.map(q => hypot(q[0] - mx, q[1] - my)), m = rs.reduce((a, b) => a + b) / n, dv = Math.sqrt(rs.reduce((s, r) => s + (r - m) ** 2, 0) / n) / m; let turn = 0; p.pt.forEach((q, i) => { if (i) turn += angDiff(atan2(q[1] - my, q[0] - mx), atan2(p.pt[i - 1][1] - my, p.pt[i - 1][0] - mx)); });
    const gap = abs(abs(turn) - TAU) / TAU, v = m < .2 ? 0 : clamp(100 - dv * 260 - gap * 120, 0, 100); p.last = m < .2 ? 'Trop petit' : v.toFixed(1) + ' %'; if (v > p.score) { p.score = v; snd('win'); } else snd('tap');
  },
  hud: p => p.score.toFixed(1) + '%',
  draw(g) { g.P.forEach(p => { rect(p.x - p.R - 8, p.y - p.R - 8, p.R * 2 + 16, p.R * 2 + 16, '#0b1030b0', 22); if (p.pt.length > 1) line(p.pt.map(([x, y]) => [p.x + x * p.R, p.y + y * p.R]), p.color, 8); face(p, p.x - p.R + 20, p.y - p.R + 20, 22, { name: false }); if (p.last) text(p.last, p.x, p.y + p.R - 14, 28); }); } });

game({ id: 'coffre', name: 'Perceurs de coffres', icon: '🔐', rule: 'Tourne le joystick pour trouver l’angle le plus chaud, puis appuie sur OUVRIR.', bg: 'atelier', mu: 'sneaky', pad: { stick: 1, btns: ['OUVRIR'] },
  init(g) { const n = g.N > 4 ? 4 : g.N; g.P.forEach((p, i) => { p.x = W / n * (i % n + .5); p.y = g.N > 4 ? 235 + floor(i / 4) * 310 : CY; p.k = rnd(TAU); p.a = 0; }); },
  tick(g, dt) { for (const p of g.P) { if (hypot(p.sx, p.sy) > .5) p.a += angDiff(atan2(p.sy, p.sx), p.a) * min(1, dt * 8); p.ht = 1 - abs(angDiff(p.a, p.k)) / PI; if (p.ht > .94 && !p.hot) g.buzz(p, 40); p.hot = p.ht > .94; } },
  down(g, p) { if (p.cd) return; if (p.ht > .94) { g.add(p, 1); g.burst(p.x, p.y, '#ffd54a', 30, 400); p.k += rnd(1.2, 5); p.cd = .4; } else { p.cd = 1.5; snd('bad'); g.buzz(p, 200); } },
  draw(g) { g.P.forEach(p => { const h = p.ht || 0, col = `hsl(${220 - 220 * h ** 2} 95% 55%)`; rect(p.x - 128, p.y - 128, 256, 256, '@metal', 22); rect(p.x - 116, p.y - 116, 232, 232, '@metal', 18); circ(p.x, p.y, 84, '#2b3350', col, 14); for (let i = 0; i < 24; i++) { const a = i * TAU / 24; line([[p.x + cos(a) * 66, p.y + sin(a) * 66], [p.x + cos(a) * 74, p.y + sin(a) * 74]], '#fff', 3); } line([[p.x, p.y], [p.x + cos(p.a) * 60, p.y + sin(p.a) * 60]], col, 12); face(p, p.x, p.y, 28, { name: false }); text(p.cd > .4 ? 'BLOQUÉ' : h > .94 ? 'BRÛLANT !' : h > .8 ? 'Chaud' : h > .55 ? 'Tiède' : 'Froid', p.x, p.y + 105, 24, col); }); } });

game({ id: 'alunissage', name: 'Alunissage', icon: '🛸', rule: 'Pose-toi en douceur sur une plate-forme. Petite plate-forme = plus de points. Trop vite, ça casse !', bg: 'espace', mu: 'space', time: 50, pad: { stick: 1, btns: ['GAZ'] },
  init(g) { g.pads = [[90, 610, 190, 1], [380, 520, 100, 3], [600, 640, 150, 2], [840, 470, 70, 5], [1030, 590, 170, 1]]; g.gr = [[0, 560], [90, 610], [280, 610], [330, 560], [380, 520], [480, 520], [540, 600], [600, 640], [750, 640], [800, 540], [840, 470], [910, 470], [970, 560], [1030, 590], [1200, 590], [1280, 500]]; g.P.forEach((p, i) => this.re(g, p)); },
  re(g, p) { Object.assign(p, { x: W * (p.i + .5) / g.N, y: 140, vx: 0, vy: 0, r: 20, w: .5 }); },
  tick(g, dt) {
    for (const p of g.P) {
      if (p.w > 0) { if ((p.w -= dt) <= 0 && p.rs) { p.rs = 0; this.re(g, p); } continue; }
      p.vy += 130 * dt; p.vx += p.sx * 210 * dt; if (p.b[0]) { p.vy -= 330 * dt; if (rnd() < .4) g.fx.push({ x: p.x, y: p.y + 20, vx: rnd(-40, 40), vy: 160, l: .3, col: '#ffb13c', size: 7 }); } p.vx *= 1 - .4 * dt; p.x += p.vx * dt; p.y = max(TOP + 20, p.y + p.vy * dt); if (p.y === TOP + 20) p.vy = max(0, p.vy); p.x = (p.x + W) % W;
      const i = g.gr.findIndex((q, j) => j && q[0] >= p.x), [x0, y0] = g.gr[i - 1], [x1, y1] = g.gr[i], gy = lerp(y0, y1, (p.x - x0) / (x1 - x0)); if (p.y + p.r < gy) continue;
      const q = g.pads.find(q => p.x > q[0] && p.x < q[0] + q[2]); p.y = gy - p.r; p.rs = 1; p.w = 1; if (q && p.vy < 105 && abs(p.vx) < 95) { g.add(p, q[3]); g.burst(p.x, p.y, '#6f6', 16); } else { snd('boom'); g.buzz(p, 200); g.burst(p.x, p.y, p.color, 34, 420); g.pop('CRASH', p.x, p.y - 30, '#f66'); p.boom = 1; }
    }
    g.P.forEach(p => { if (p.w <= 0) p.boom = 0; });
  },
  draw(g) { still(g, 'lune', () => { poly([[0, H + 9], ...g.gr, [W, H + 9]], '@pierre'); c.save(); c.beginPath(); c.moveTo(0, H); g.gr.forEach(q => c.lineTo(...q)); c.lineTo(W, H); c.clip(); c.fillStyle = grad(c, 0, 470, 0, H, [0, '#ffffff30'], [1, '#2a205a90']); c.fillRect(0, 400, W, H); range(22).forEach(i => { const x = i * 137 % W, y = 600 + i * 53 % 130, r = 12 + i * 7 % 26; oval(x, y, r, r * .45, '#6a6f98fe'); oval(x, y + 4, r * .85, r * .34, '#8a90b8fe'); }); c.restore(); }); g.pads.forEach(([x, y, w, v]) => { rect(x, y - 6, w, 12, '#2ed573', 6); text('×' + v, x + w / 2, y + 26, 26); }); g.P.forEach(p => { if (p.boom && p.w > 0) return; face(p, p.x, p.y - 4, 21); oval(p.x, p.y + 12, 38, 13, p.color); range(3).forEach(i => circ(p.x - 20 + i * 20, p.y + 14, 4, '#ffe9a0')); text(p.vy > 105 ? '⚠' : '', p.x + 40, p.y, 24, '#f55'); }); } });

game({ id: 'sautski', name: 'Saut à ski', icon: '🎿', rule: 'Appuie juste au bout du tremplin… puis de nouveau juste avant de toucher la neige ! 3 sauts.', bg: 'aurore', mu: 'race', time: 36, pad: { btns: ['SAUTE'] },
  init(g) { g.k = 0; this.run(g); }, run(g) { g.s = 0; g.v = rnd(.32, .6); g.P.forEach(p => { p.q = null; p.tl = 0; p.f = 0; p.land = 0; }); },
  LIP: [560, 420], pos: s => [60 + 500 * s, 170 + 250 * (1 - (1 - s) ** 2)],
  down(g, p) { if (p.q === null && g.s < 1.12 && g.s > .5) { p.q = max(0, 1 - abs(g.s - 1) * 9); g.pop(p.q > .8 ? 'PARFAIT' : p.q > .4 ? 'Bien' : 'Bof', 560, 380 - p.i * 24, p.color, 22); snd('jump'); } else if (p.f > .3 && !p.land && !p.tl) p.tl = p.f; },
  tick(g, dt) {
    g.s += dt * g.v * (.5 + min(1, g.s) * .9);
    for (const p of g.P) {
      if (g.s < 1) { [p.x, p.y] = this.pos(g.s); continue; } if (g.s > 1.12 && p.q === null) p.q = 0; if (p.land) continue;
      p.f += dt; const D = 180 + (p.q ?? .5) * 420, T = 1.3 + (p.q ?? .5) * .9, k = min(1, p.f / T); p.x = 560 + D * k; p.y = lerp(420, 640, k) - sin(k * PI) * 110;
      if (k >= 1 && p.q !== null) { p.land = 1; const b = p.tl && T - p.tl < .35 ? 20 : 0; g.add(p, round(D / 6) + b); if (b) g.pop('Télémark +20', p.x, p.y - 70, '#ffd54a', 22); }
    }
    if (g.P.every(p => p.land)) { g.w = (g.w || 0) + dt; if (g.w > 1.3) { g.w = 0; if (++g.k >= 3) g.end = true; else this.run(g); } }
  },
  draw(g) { poly([[0, H], [0, 170], ...range(21).map(i => { const [x, y] = this.pos(i / 20); return [x, y + 28]; }), [560, H]], '@neige'); [[60, '#9cbfe428'], [120, '#6a98d038'], [200, '#3a68b048']].forEach(([d, k]) => poly([[0, H], [0, 170 + d], ...range(21).map(i => { const [x, y] = this.pos(i / 20); return [x, y + 28 + d]; }), [560, H]], k)); range(6).forEach(i => { const [x, y] = this.pos((i + .5) / 6); emo('🌲', x - 20, y + 110 + i % 2 * 40, 70); }); poly([[560, H], [560, 560], [700, 640], [W, 668], [W, H]], '@neige'); line([[548, 442], [566, 454]], '#e02c48', 16); range(6).forEach(i => text(60 + i * 20 + ' m', 700 + i * 110, 700, 18, '#222')); text(`Saut ${min(3, g.k + 1)} / 3`, CX, 120, 34); g.P.forEach((p, i) => { const o = g.s < 1 ? -i * 5 : 0; line([[p.x - 26 + o, p.y + 24 + o], [p.x + 30 + o, p.y + (g.s < 1 ? 34 : 14) + o]], p.color, 6); hero(p, p.x + o, p.y + o, 22, { name: g.s >= 1, up: g.s >= 1 && !p.land }); }); } });

game({ id: 'artillerie', name: 'Artillerie des neiges', icon: '🏹', rule: 'Glisse pour tirer au canon par-dessus les collines. 3 vies, attention au vent !', bg: 'foret', mu: 'battle', mode: 'last', lives: 3, time: 58, pad: { fling: 1 },
  init(g) { const a = rnd(9), b = rnd(9); g.gr = range(161).map(i => 500 + sin(i * .06 + a) * 75 + sin(i * .15 + b) * 38); g.P.forEach((p, i) => { p.x = W * (i + .5) / g.N; p.r = 22; p.vy = 0; p.y = this.gy(g, p.x) - p.r; }); g.bs = []; g.wd = rnd(-90, 90); },
  gy: (g, x) => { const i = clamp(x / 8, 0, 159.9), k = floor(i); return lerp(g.gr[k], g.gr[k + 1], i - k); },
  fling(g, p, x, y) { if (p.cd) return; p.cd = 1.5; g.bs.push({ p, x: p.x + x * 30, y: p.y - 14 + y * 30, vx: x * 980, vy: y * 980 }); snd('boom'); },
  tick(g, dt) {
    for (const p of g.A) { const y = this.gy(g, p.x) - p.r; p.vy = p.y < y ? p.vy + 900 * dt : 0; p.y = min(y, p.y + p.vy * dt); if (p.y > H - 30) g.kill(p); }
    g.bs = g.bs.filter(b => {
      b.vy += 620 * dt; b.vx += g.wd * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < -100 || b.x > W + 100) return false; const h = g.A.find(p => hypot(p.x - b.x, p.y - b.y) < p.r + 8 && p !== b.p); if (!h && b.y < this.gy(g, b.x)) return true;
      snd('boom'); g.shake = .2; g.burst(b.x, b.y, '#ffb13c', 26, 420); g.gr = g.gr.map((y, i) => { const d = abs(i * 8 - b.x); return d < 55 ? min(H + 40, y + Math.sqrt(55 * 55 - d * d) * .8) : y; }); g.A.forEach(p => { if (hypot(p.x - b.x, p.y - b.y) < 66 && g.hurt(p, .8) && p !== b.p) b.p.score++; }); return false;
    });
  },
  draw(g) { poly([[0, H + 9], ...g.gr.map((y, i) => [i * 8, y]), [W, H + 9]], '@neige'); [[20, '#9cbfe428'], [60, '#6a98d040'], [120, '#3a68b050']].forEach(([d, k]) => poly([[0, H], ...g.gr.map((y, i) => [i * 8, y + d + sin(i * .3 + d) * 5]), [W, H]], k)); text('Vent ' + (g.wd < 0 ? '⬅' : '➡') + ' ' + abs(round(g.wd / 9)), CX, 112, 26); g.A.forEach(p => { if (p.mx !== undefined) range(8).forEach(i => { const t = i * .08; circ(p.x + p.mx * 980 * t, p.y - 14 + p.my * 980 * t + 310 * t * t, 5, p.color); }); hero(p); }); g.bs.forEach(b => circ(b.x, b.y, 9, '#222', b.p.color, 4)); } });
