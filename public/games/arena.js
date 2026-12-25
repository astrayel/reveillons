// Arènes vues de dessus (ou de côté) : tout le monde sur le même terrain.
import { game as reg, W, H, TOP, TAU, PI, c, hypot, sin, cos, atan2, sign, abs, min, max, floor, round, rnd, int, pick, shuffle, clamp, lerp, dist, range, angDiff, rect, circ, ink, oval, line, poly, text, emo, face, hero, still, outline, blob, steer, box, bump, walls, gridMove } from '../engine.js';
import { snd, music } from '../audio.js';
const game = d => reg({ cat: 'Arène', ...d }), CX = W / 2, CY = (TOP + H) / 2;
const drawP = g => [...g.P].filter(p => p.alive).sort((a, b) => a.y - b.y).forEach(p => hero(p, p.x, p.y, p.r, { shadow: true, sad: p.fz > 0 }));

game({ id: 'sumo', name: 'Sumo sur banquise', icon: '🐧', rule: 'Pousse les autres à l’eau ! La banquise fond. Le bouton CHARGE te propulse.', bg: 'mer', mu: 'battle', mode: 'last', pad: { stick: 1, btns: ['CHARGE'] },
  init(g) { g.R = 300; g.ring(200); },
  down(g, p) { if (p.cd) return; p.cd = 1.1; p.vx += p.fx * 400; p.vy += p.fy * 400; p.m = 2.2; p.dash = .35; snd('jump'); },
  tick(g, dt) {
    g.R = max(70, 300 - g.t * 5.2);
    for (const p of g.A) { p.dash = max(0, (p.dash || 0) - dt); if (!p.dash) p.m = 1; steer(p, dt, 850, 2.4); if (hypot(p.x - CX, p.y - CY) > g.R + 4) g.kill(p); }
    bump(g.A, 1, (a, b, v) => v > 80 && snd('hit'));
  },
  draw(g) {
    const k = g.R / 300; c.save(); c.translate(CX, CY); c.scale(k, k);
    still(g, 'ice', () => { const f = (r, y, col) => { c.beginPath(); range(48).forEach(i => { const a = i * TAU / 48, q = r + sin(i * 2.6) * 5 + sin(i * 5.1) * 4; c.lineTo(cos(a) * q, sin(a) * q + y); }); c.closePath(); c.fillStyle = ink(col); c.fill(); }; f(322, 22, '#0b4a8a70'); f(306, 18, '#7ab8e4'); f(306, 10, '#a8d8f5'); f(304, 0, '#e4f5ff'); f(290, -3, '@neige'); circ(0, 0, 165, null, '#c4e6fa', 8); circ(0, 0, 60, null, '#ffb8c4', 8); c.strokeStyle = '#b8dcf4'; c.lineWidth = 3; range(9).forEach(i => { const a = i * 2.4; c.beginPath(); c.moveTo(cos(a) * 100, sin(a) * 200); c.lineTo(cos(a) * 100 + 40, sin(a) * 200 + 18); c.lineTo(cos(a) * 100 + 60, sin(a) * 200 - 6); c.stroke(); }); }, -330, -330, 660, 680);
    c.restore(); drawP(g); g.A.forEach(p => p.cd && circ(p.x, p.y, p.r + 7, null, '#0006', 3)); } });

const PLAT = [[240, 560, 800, 40], [330, 420, 210, 16], [740, 420, 210, 16], [535, 290, 210, 16]];
game({ id: 'smash', name: 'Baston de toit', icon: '🥊', rule: 'Éjecte les autres de la plate-forme ! Plus on a de %, plus on vole loin.', bg: 'toits', mu: 'battle', mode: 'last', lives: 3, time: 58, pad: { stick: 1, btns: ['SAUT', 'COUP'] },
  init(g) { g.P.forEach((p, i) => { p.x = 300 + 680 * (i + .5) / g.N; p.y = 520; p.pc = 0; p.fx = p.x < CX ? 1 : -1; }); },
  down(g, p, k) {
    if (k === 0 && p.jumps > 0) { p.jumps--; p.vy = -640; p.gnd = false; snd('jump'); }
    if (k === 1 && !p.cd) {
      p.cd = .38; p.hit = .15; snd('shoot'); const d = sign(p.fx) || 1;
      for (const o of g.A) if (o !== p && !o.inv && (o.x - p.x) * d > -15 && abs(o.x - p.x) < 82 && abs(o.y - p.y) < 55) { o.pc += int(9, 15); const k2 = 260 + o.pc * 8; o.vx = d * k2; o.vy = -k2 * .65; o.stun = .3; o.by = p; g.burst(o.x, o.y, '#fff', 10); g.buzz(o, 60); snd('hit'); }
    }
  },
  tick(g, dt) {
    for (const p of g.A) {
      p.stun = max(0, (p.stun || 0) - dt); p.hit = max(0, (p.hit || 0) - dt); const py = p.y;
      if (!p.stun) { p.vx = lerp(p.vx, p.sx * 330, min(1, dt * (p.gnd ? 14 : 5))); if (abs(p.sx) > .3) p.fx = sign(p.sx); }
      p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.gnd = false;
      for (const [x, y, w] of PLAT) if (p.vy >= 0 && p.x > x - 12 && p.x < x + w + 12 && py + p.r <= y + 3 && p.y + p.r >= y && !(p.sy > .8 && y !== 560)) { p.y = y - p.r; p.vy = 0; p.gnd = true; p.jumps = 2; }
      if (p.x < -70 || p.x > W + 70 || p.y > H + 60 || p.y < -260) {
        g.burst(clamp(p.x, 20, W - 20), clamp(p.y, TOP, H - 20), p.color, 40, 600); if (p.by) p.by.score++; p.inv = 0; g.hurt(p, 2); g.shake = .3;
        if (p.alive) Object.assign(p, { x: CX + rnd(-150, 150), y: 150, vx: 0, vy: 0, pc: 0, by: null, stun: 0, jumps: 2 });
      }
    }
  },
  hud: p => '♥'.repeat(p.lives) + ' ' + p.pc + '%',
  draw(g) { PLAT.forEach(([x, y, w, h]) => { rect(x, y, w, h + 14, w > 300 ? '@brique' : '#7a4a9a', 10); rect(x - 8, y - 3, w + 16, 14, '@neige', 7); }); for (const p of g.A) { hero(p); if (p.hit) emo('👊', p.x + p.fx * 48, p.y, 42, 0, p.fx < 0); text(p.pc + '%', p.x, p.y - p.r - 38, 18, p.pc > 80 ? '#f66' : '#fff'); } } });

const TC = 8, TW = W / TC, TH = (H - TOP) / TC, DIR = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
game({ id: 'tron', name: 'Motos lumière', icon: '🏍️', rule: 'Ne touche aucun mur ni aucune traînée. Enferme les autres !', bg: 'espace', mu: 'space', mode: 'last', pad: { dpad: 1 },
  init(g) { g.grid = new Uint8Array(TW * TH); g.P.forEach((p, i) => { const a = i / g.N * TAU; p.gx = round(TW / 2 + cos(a) * TW * .38); p.gy = round(TH / 2 + sin(a) * TH * .38); p.x = p.gx * TC + 4; p.y = p.gy * TC + 4 + TOP; p.d = p.nd = abs(cos(a)) > .7 ? [-sign(cos(a)), 0] : [0, -sign(sin(a))]; p.cells = []; }); g.st = 0; g.cv = Object.assign(document.createElement('canvas'), { width: W, height: H - TOP }); g.k = g.cv.getContext('2d'); },
  down(g, p, k) { const d = DIR[k]; if (d && (d[0] + p.d[0] || d[1] + p.d[1])) p.nd = d; },
  tick(g, dt) {
    for (g.st += dt * (20 + g.t * .4); g.st >= 1; g.st--) for (const p of g.A) {
      p.d = p.nd; p.gx += p.d[0]; p.gy += p.d[1]; const i = p.gy * TW + p.gx; p.x = p.gx * TC + 4; p.y = p.gy * TC + 4 + TOP;
      if (p.gx < 0 || p.gy < 0 || p.gx >= TW || p.gy >= TH || g.grid[i]) { g.kill(p); continue; }
      g.grid[i] = 1; g.k.fillStyle = p.color; g.k.fillRect(p.gx * TC, p.gy * TC, TC, TC);
    }
  },
  draw(g) { still(g, 'grid', () => { rect(0, TOP, W, H - TOP, '#0a0a34c0'); for (let x = 0; x < W; x += 64) rect(x, TOP, 2, H, '#5a6aff55'); for (let y = TOP; y < H; y += 64) rect(0, y, W, 2, '#5a6aff55'); }); c.globalAlpha = .4; c.drawImage(g.cv, 0, TOP + 4); c.globalAlpha = 1; c.drawImage(g.cv, 0, TOP); g.A.forEach(p => { circ(p.x, p.y, 12, '#fff8'); face(p, p.x, p.y, 17); }); } });

const BC = 64, BW = 19, BH = 9, bx = gx => 64 + gx * BC, by = gy => TOP + 64 + gy * BC;
game({ id: 'bombes', name: 'Pétards et cadeaux', icon: '💣', rule: 'Pose des bombes, casse les caisses, piège les autres. Ramasse les bonus !', bg: 'neige', mu: 'sneaky', mode: 'last', time: 59, pad: { stick: 1, btns: ['BOMBE'] },
  init(g) {
    g.m = range(BH).map(y => range(BW).map(x => x % 2 && y % 2 ? 2 : rnd() < .5 ? 1 : 0)); g.bombs = []; g.fl = []; g.it = [];
    const s = [[0, 0], [18, 8], [18, 0], [0, 8], [9, 0], [9, 8], [0, 4], [18, 4]];
    g.P.forEach((p, i) => { [p.gx, p.gy] = s[i]; p.rg = 2; p.cap = 1; p.sp = 3.6; p.r = 24; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = g.m[p.gy + b]; if (r && r[p.gx + a] === 1) r[p.gx + a] = 0; } });
  },
  down(g, p) { const x = round(p.gx), y = round(p.gy); if (g.bombs.filter(b => b.p === p).length < p.cap && !g.bombs.some(b => b.x === x && b.y === y)) { g.bombs.push({ x, y, p, t: 2.1 }); snd('tap'); } },
  tick(g, dt) {
    for (const p of g.A) {
      const cx = round(p.gx), cy = round(p.gy); gridMove(p, (x, y) => (g.m[y]?.[x] ?? 2) > 0 || g.bombs.some(b => b.x === x && b.y === y && (x !== cx || y !== cy)), p.sp, dt); p.x = bx(p.gx); p.y = by(p.gy);
      g.it = g.it.filter(i => i.x !== round(p.gx) || i.y !== round(p.gy) || (snd('coin'), i.k === '🔥' ? p.rg++ : i.k === '💣' ? p.cap++ : p.sp = min(6, p.sp + .7), g.pop(i.k, p.x, p.y - 30), false));
    }
    const boom = b => {
      b.done = 1; snd('boom'); g.shake = .15;
      const put = (x, y) => { const v = g.m[y]?.[x] ?? 2; if (v === 2) return false; g.fl.push({ x, y, t: .45 }); g.it = g.it.filter(i => i.x !== x || i.y !== y); if (v === 1) { g.m[y][x] = 0; b.p.score++; if (rnd() < .4) g.nit.push({ x, y, k: pick(['🔥', '💣', '⚡']) }); return false; } g.bombs.forEach(o => o.x === x && o.y === y && !o.done && boom(o)); return true; };
      put(b.x, b.y); for (const [dx, dy] of Object.values(DIR)) for (let i = 1; i <= b.p.rg && put(b.x + dx * i, b.y + dy * i); i++);
    };
    g.nit = []; g.bombs.forEach(b => (b.t -= dt) <= 0 && !b.done && boom(b)); g.bombs = g.bombs.filter(b => !b.done); g.it.push(...g.nit);
    g.fl = g.fl.filter(f => (f.t -= dt) > 0); for (const p of g.A) if (g.fl.some(f => abs(f.x - p.gx) < .6 && abs(f.y - p.gy) < .6)) g.kill(p);
  },
  draw(g) {
    still(g, 'sol', () => { rect(bx(-.5) - 12, by(-.5) - 8, BW * BC + 24, BH * BC + 16, '#6a4a9a', 18); c.save(); c.beginPath(); c.roundRect(bx(-.5), by(-.5), BW * BC, BH * BC, 10); c.clip(); g.m.forEach((r, y) => r.forEach((v, x) => { rect(bx(x) - 32, by(y) - 32, 64, 64, (x + y) % 2 ? '#dcecfb' : '#c9def5'); if (v === 2) { rect(bx(x) - 29, by(y) - 27, 58, 56, '#5a86c8', 12); rect(bx(x) - 29, by(y) - 31, 58, 44, '@glace', 12); } })); c.restore(); });
    g.m.forEach((r, y) => r.forEach((v, x) => v === 1 && emo('📦', bx(x), by(y), 54)));
    g.it.forEach(i => { circ(bx(i.x), by(i.y), 24, '#fff'); emo(i.k, bx(i.x), by(i.y), 30); }); g.bombs.forEach(b => emo('💣', bx(b.x), by(b.y), 46 + sin(b.t * 14) * 6)); g.fl.forEach(f => { circ(bx(f.x), by(f.y), 34 * min(1, f.t * 5), '#ff7a00'); circ(bx(f.x), by(f.y), 20 * min(1, f.t * 5), '#fff07a'); }); drawP(g);
  } });

game({ id: 'patate', name: 'Patate chaude', icon: '🥔', rule: 'Touche quelqu’un pour refiler la patate avant qu’elle n’explose !', bg: 'parquet', mu: 'tension', mode: 'last', time: 59, min: 2,
  init(g) { g.ring(230); this.give(g); },
  give(g) { g.h = pick(g.A); g.f = rnd(5, 9.5) + (8 - g.N) * .2; g.nc = .6; },
  tick(g, dt) {
    g.nc -= dt; g.f -= dt; for (const p of g.A) { steer(p, dt, p === g.h ? 1900 : 1600, 5); box(p, .5); }
    bump(g.A, .6, (a, b) => { if (g.nc <= 0 && (a === g.h || b === g.h)) { g.h = a === g.h ? b : a; g.nc = .5; snd('hit'); g.buzz(g.h, 150); } });
    if (floor(g.f * 4) !== g.lt) { g.lt = floor(g.f * 4); if (g.f < 3 || g.lt % 4 === 0) snd('tick'); }
    if (g.f <= 0) { snd('boom'); g.burst(g.h.x, g.h.y, '#ff0', 40, 600); g.kill(g.h); if (g.A.length > 1) this.give(g); }
  },
  draw(g) { drawP(g); if (g.h?.alive) { circ(g.h.x, g.h.y, g.h.r + 10, null, '#ff3', 6); emo('🥔', g.h.x, g.h.y - 48, 44 + sin(g.t * (g.f < 3 ? 30 : 10)) * 7); } } });

game({ id: 'chaises', name: 'Chaises musicales', icon: '💺', rule: 'Bouge tant que la musique joue. Au silence, fonce sur une chaise libre !', bg: 'parquet', mu: 'waltz', mode: 'last', time: 59, min: 2,
  init(g) { g.ring(250); g.ph = 0; g.pt = 3; g.ch = []; },
  tick(g, dt) {
    g.pt -= dt; for (const p of g.A) if (!p.seat) { steer(p, dt, 1500, 5); box(p, .4); if (!g.ph) { const d = hypot(p.x - CX, p.y - CY); if (d < 210) { p.x += (p.x - CX) / (d || 1) * (210 - d); p.y += (p.y - CY) / (d || 1) * (210 - d); } } }
    bump(g.A.filter(p => !p.seat), .8);
    if (!g.ph && g.pt <= 0) { g.ph = 1; g.pt = 5; music(null); snd('go'); g.ch = range(max(1, g.A.length - 1)).map(i => { const a = i / max(1, g.A.length - 1) * TAU + rnd(.3); return { x: CX + cos(a) * 110, y: CY + sin(a) * 110, p: null }; }); }
    else if (g.ph) {
      for (const s of g.ch) if (!s.p) { const p = g.A.find(p => !p.seat && dist(p, s) < 32); if (p) { s.p = p; p.seat = s; p.x = s.x; p.y = s.y; p.vx = p.vy = 0; snd('coin'); g.buzz(p); } }
      if (g.pt <= 0 || g.ch.every(s => s.p)) { g.A.filter(p => !p.seat).forEach(p => g.kill(p)); g.P.forEach(p => { p.seat = null; }); g.ch = []; g.ph = 0; g.pt = rnd(1.5, 4); music(g.def.mu); }
    }
  },
  draw(g) { circ(CX, CY, 180, g.ph ? '#e02c48b0' : '#2f9e6ab0', '#ffd54a', 8); text(g.ph ? 'ASSIS !' : '♪ ♫ ♪', CX, CY, g.ph ? 40 : 60 + sin(g.t * 8) * 8); g.ch.forEach(s => emo('💺', s.x, s.y, 58)); drawP(g); } });

game({ id: 'dalles', name: 'Sol fragile', icon: '🕳️', rule: 'Les dalles se brisent sous tes pas. Reste le dernier debout !', bg: 'espace', mu: 'tension', mode: 'last',
  init(g) { g.k = g.N > 4 ? 3 : 2; g.m = range(10).map(() => Array(20).fill(g.k)); g.ring(210); g.on = new Map(); },
  tick(g, dt) {
    for (const p of g.A) {
      steer(p, dt, 1300, 5.5); box(p); const x = clamp(floor(p.x / 64), 0, 19), y = clamp(floor((p.y - TOP) / 64), 0, 9), k = y * 20 + x;
      if (g.m[y][x] <= 0) { g.kill(p); continue; }
      if (p.k !== k || (p.st += dt) > .7) { if (p.k !== undefined) { const q = p.k; g.m[floor(q / 20)][q % 20] -= 1; } p.k = k; p.st = 0; }
    }
    bump(g.A, .6);
  },
  draw(g) { rect(0, TOP, W, H, '#0a0428a0'); g.m.forEach((r, y) => r.forEach((v, x) => { if (v > 0) { rect(x * 64 + 2, TOP + y * 64 + 2, 60, 58, ['', '#ff5a6e', '#ffc048', '#7ad8ff'][v], 11); } })); drawP(g); } });

game({ id: 'meteores', name: 'Pluie de météores', icon: '☄️', rule: 'Fuis les ombres : quelque chose tombe du ciel. 2 vies.', bg: 'neige', mu: 'battle', mode: 'last', lives: 2, time: 50,
  init(g) { g.ring(200); g.ms = []; g.nx = 0; },
  tick(g, dt) {
    if ((g.nx -= dt) <= 0) { g.nx = max(.13, .75 - g.t * .017); const t = rnd() < .35 ? pick(g.A) : null; g.ms.push({ x: t ? t.x : rnd(50, W - 50), y: t ? t.y : rnd(TOP + 40, H - 40), r: rnd(45, 95), t: 1.25, T: 1.25 }); }
    for (const p of g.A) { steer(p, dt, 1700, 5); box(p); } bump(g.A, .5);
    g.ms = g.ms.filter(m => { if ((m.t -= dt) > 0) return true; snd('boom'); g.shake = .12; g.burst(m.x, m.y, '#ff8a3c', 16, 400); g.A.forEach(p => dist(p, m) < m.r + 10 && g.hurt(p)); return false; });
  },
  draw(g) { g.ms.forEach(m => { const k = 1 - m.t / m.T; oval(m.x, m.y, m.r * k, m.r * k, '#000a'); circ(m.x, m.y, m.r, null, '#ff4', 3); }); drawP(g); g.ms.forEach(m => m.t < .45 && emo('☄️', m.x + m.t * 300, m.y - m.t * 1300, m.r * 1.6)); } });

game({ id: 'barre', name: 'La barre infernale', icon: '🌀', rule: 'Saute par-dessus la barre tournante. Elle accélère… 3 vies.', bg: 'marche', mu: 'fair', mode: 'last', lives: 3, time: 50, pad: { btns: ['SAUTE'] },
  init(g) { g.ring(1); g.P.forEach(p => { p.z = 0; p.vz = 0; }); g.bars = [{ a: PI / 2 + PI / g.N, w: 1.5 }]; },
  down(g, p) { if (p.z <= 0) { p.vz = 560; snd('jump'); } },
  tick(g, dt) {
    if (g.t > 22 && g.bars.length < 2) g.bars.push({ a: g.bars[0].a, w: -1.2 });
    for (const p of g.A) { p.vz -= 1700 * dt; p.z = max(0, p.z + p.vz * dt); if (!p.z && p.vz < 0) p.vz = 0; p.x = CX + cos(p.a) * 420; p.y = CY + 20 + sin(p.a) * 210 - p.z; }
    for (const b of g.bars) { const o = b.a; b.a += b.w * dt; b.w += sign(b.w) * dt * .062; for (const p of g.A) { const d0 = angDiff(p.a, o), d1 = angDiff(p.a, b.a); if (d0 * d1 <= 0 && abs(d0) < 1 && p.z < 26) g.hurt(p, .8); } }
  },
  draw(g) { still(g, 'piste', () => { oval(CX, CY + 72, 520, 272, '#0a042866'); oval(CX, CY + 56, 508, 268, '#8a1a30'); range(40).forEach(i => { const a = i / 40 * PI; oval(CX + cos(a) * 500, CY + 46 + sin(a) * 262, 7, 7, i % 2 ? '#ffd54a' : '#fff'); }); oval(CX, CY + 30, 508, 268, '#f4f8ff'); oval(CX, CY + 30, 484, 252, '#e02c48'); range(8).forEach(i => { c.beginPath(); c.moveTo(CX, CY + 30); c.ellipse(CX, CY + 30, 484, 252, 0, i * PI / 4, (i + .5) * PI / 4); c.fillStyle = '#fff4e4'; c.fill(); }); oval(CX, CY + 30, 190, 98, '#ffc83c'); }); g.bars.forEach(b => { line([[CX, CY + 24], [CX + cos(b.a) * 490, CY + 34 + sin(b.a) * 258]], '#222', 24); line([[CX, CY + 16], [CX + cos(b.a) * 490, CY + 26 + sin(b.a) * 258]], '#ff3355', 18); }); oval(CX, CY + 16, 50, 34, '#ffc83c'); emo('⭐', CX, CY - 6, 60); g.A.forEach(p => { blob(p.x, p.y + p.z + p.r, p.r); hero(p, p.x, p.y, p.r, { up: p.z > 0 }); }); } });

game({ id: 'peinture', name: 'Guerre de peinture', icon: '🎨', rule: 'Recouvre le sol de ta couleur. L’étoile fait une grosse éclaboussure !', bg: 'parquet', mu: 'rush', time: 40,
  init(g) { g.m = range(16).map(() => Array(32).fill(-1)); g.ring(230); g.st = null; g.ns = 4; },
  paint(g, p, r) { const x0 = p.x / 40, y0 = (p.y - TOP) / 40; for (let y = max(0, floor(y0 - r)); y < min(16, y0 + r); y++) for (let x = max(0, floor(x0 - r)); x < min(32, x0 + r); x++) if (hypot(x + .5 - x0, y + .5 - y0) < r) g.m[y][x] = p.i; },
  tick(g, dt) {
    for (const p of g.A) { steer(p, dt, 1700, 5); box(p, .3); this.paint(g, p, 1.05); if (g.st && dist(p, g.st) < 50) { this.paint(g, p, 4.2); g.st = null; g.ns = 4; snd('boom'); g.burst(p.x, p.y, p.color, 40, 500); } }
    bump(g.A, 1); if (!g.st && (g.ns -= dt) < 0) g.st = { x: rnd(100, W - 100), y: rnd(160, H - 80) };
    g.P.forEach(p => { p.score = 0; }); g.m.forEach(r => r.forEach(v => v >= 0 && g.P[v].score++));
  },
  hud: p => round(p.score / 5.12) + '%',
  draw(g) { rect(0, TOP, W, H - TOP, '@neige'); g.m.forEach((r, y) => { for (let x = 0; x < 32;) { let e = x; while (e < 32 && r[e] === r[x]) e++; if (r[x] >= 0) rect(x * 40, TOP + y * 40, (e - x) * 40 + .5, 40.5, g.P[r[x]].color); x = e; } }); if (g.st) emo('🌟', g.st.x, g.st.y, 60 + sin(g.t * 6) * 8); drawP(g); } });

const TWALL = [[300, 200, 40, 160], [300, 460, 40, 160], [940, 200, 40, 160], [940, 460, 40, 160], [560, 270, 160, 40], [560, 510, 160, 40], [120, 385, 90, 40], [1070, 385, 90, 40]];
game({ id: 'tanks', name: 'Tanks en folie', icon: '🚀', rule: 'Tire sur les autres ! Les obus rebondissent une fois. Un tir au but = 1 point.', bg: 'neige', mu: 'battle', pad: { stick: 1, btns: ['FEU'] },
  init(g) { g.ring(285); g.P.forEach(p => { p.x = CX + (p.x - CX) * 1.8; p.r = 24; }); g.bs = []; },
  down(g, p) { if (p.cd || p.ko > 0) return; p.cd = .55; g.bs.push({ x: p.x + p.fx * 36, y: p.y + p.fy * 36, vx: p.fx * 560, vy: p.fy * 560, r: 8, p, n: 0, l: 2.5 }); snd('shoot'); },
  tick(g, dt) {
    for (const p of g.P) { if (p.ko > 0) { if ((p.ko -= dt) <= 0) { p.x = pick([60, W - 60]); p.y = rnd(140, H - 60); p.inv = 1.5; } continue; } steer(p, dt, 1300, 6); walls(p, TWALL); box(p); }
    bump(g.P.filter(p => !(p.ko > 0)), .2);
    g.bs = g.bs.filter(b => {
      b.x += b.vx * dt; b.y += b.vy * dt; if (walls(b, TWALL, 1) | box(b, 1)) { if (b.n++) return false; }
      const o = g.P.find(p => !(p.ko > 0) && !p.inv && dist(p, b) < p.r + b.r && (p !== b.p || b.n)); if (o) { o.ko = 1.3; g.burst(o.x, o.y, o.color, 26, 400); g.buzz(o, 200); snd('boom'); g.add(b.p, o === b.p ? -1 : 1); return false; }
      return (b.l -= dt) > 0;
    });
  },
  draw(g) { still(g, 'murs', () => TWALL.forEach(([x, y, w, h]) => { const v = h > w, n = (v ? h : w) / 40; range(floor(n)).forEach(i => { const [a, b, q, r] = v ? [x, y + i * h / floor(n), w, h / floor(n)] : [x + i * w / floor(n), y, w / floor(n), h]; rect(a, b, q, r, i % 2 ? '#e8f4ff' : '#c8def5', 9); }); })); g.bs.forEach(b => circ(b.x, b.y, b.r, '#fff', b.p.color, 4)); g.P.forEach(p => { if (p.ko > 0) return; blob(p.x, p.y + 22, 34); c.save(); c.translate(p.x, p.y); c.rotate(atan2(p.fy, p.fx)); rect(-30, -28, 60, 15, '@metal', 6); rect(-30, 13, 60, 15, '@metal', 6); rect(-27, -20, 54, 40, p.color, 12); line([[0, 0], [44, 0]], '#dfe8ff', 14); c.restore(); face(p, p.x, p.y, 21, { name: false }); text(p.name, p.x, p.y + 42, 15, p.color); }); } });

game({ id: 'neige', name: 'Bataille de boules de neige', icon: '❄️', rule: 'Maintiens LANCER pour viser plus loin, relâche pour tirer. Touché = gelé !', bg: 'neige', mu: 'rush', pad: { stick: 1, btns: ['LANCER'] },
  init(g) { g.ring(260); g.bs = []; },
  down(g, p) { if (!(p.fz > 0) && !p.cd) p.ch = .15; },
  up(g, p) { if (!p.ch) return; const d = 120 + p.ch * 480; g.bs.push({ p, x0: p.x, y0: p.y, x1: p.x + p.fx * d, y1: p.y + p.fy * d, t: 0, T: .3 + d / 1100 }); p.ch = 0; p.cd = .4; snd('jump'); },
  tick(g, dt) {
    for (const p of g.P) { p.fz = max(0, (p.fz || 0) - dt); if (p.fz) { p.ch = 0; continue; } if (p.ch) p.ch = min(1, p.ch + dt * 1.1); steer(p, dt, p.ch ? 700 : 1400, 5); box(p); }
    bump(g.P, .4);
    g.bs = g.bs.filter(b => { if ((b.t += dt) < b.T) return true; g.burst(b.x1, b.y1, '#fff', 14, 250); g.P.forEach(o => { if (o !== b.p && !o.fz && hypot(o.x - b.x1, o.y - b.y1) < 58) { o.fz = 1.2; o.vx = o.vy = 0; g.buzz(o, 150); snd('hit'); g.add(b.p, 1, o.x, o.y - 40); } }); return false; });
  },
  draw(g) { drawP(g); g.P.forEach(p => { if (p.fz) circ(p.x, p.y, p.r + 6, '#8edcffb0', '#fff', 4); if (p.ch) { const d = 120 + p.ch * 480; circ(p.x + p.fx * d, p.y + p.fy * d, 26, null, p.color, 5); } }); g.bs.forEach(b => { const k = b.t / b.T, x = lerp(b.x0, b.x1, k), y = lerp(b.y0, b.y1, k); blob(x, y, 12); circ(x, y - sin(k * PI) * 130, 14, '#fff', '#9cf', 3); }); } });

game({ id: 'foot', name: 'Foot des lutins', icon: '⚽', rule: 'Rouges contre bleus : marque dans le but adverse ! TIR frappe le ballon.', bg: 'nuit', mu: 'race', teams: true, time: 55, min: 2, pad: { stick: 1, btns: ['TIR'] },
  init(g) { this.kick(g); },
  kick(g) { g.ball = { x: CX, y: CY, vx: 0, vy: 0, r: 20, m: .3 }; const k = [0, 0], n = [Math.ceil(g.N / 2), floor(g.N / 2)]; g.P.forEach(p => { p.x = p.team ? 960 : 320; p.y = TOP + (H - TOP) * (++k[p.team]) / (n[p.team] + 1); p.vx = p.vy = 0; }); },
  down(g, p) { const b = g.ball, d = dist(p, b); if (d < 72 && !p.cd) { p.cd = .3; const dx = (b.x - p.x) / d + p.fx, dy = (b.y - p.y) / d + p.fy, l = hypot(dx, dy) || 1; b.vx = dx / l * 820; b.vy = dy / l * 820; snd('hit'); } },
  tick(g, dt) {
    const b = g.ball; for (const p of g.P) { steer(p, dt, 1500, 5); box(p); } bump([...g.P, b], .6);
    const f = Math.exp(-.9 * dt); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; const inGoal = abs(b.y - CY) < 105;
    if (inGoal && (b.x < 10 || b.x > W - 10)) { const t = b.x < CX ? 1 : 0; g.goal(t); snd('win'); g.pop('BUT !!!', CX, CY, ['#ff4757', '#2e9bff'][t], 110); g.burst(b.x, b.y, '#fff', 50, 600); this.kick(g); } else if (!inGoal || b.y < TOP + 20) box(b, .8);
  },
  draw(g) { still(g, 'terrain', () => { rect(8, TOP + 4, W - 16, H - TOP - 14, '@neige', 20); c.save(); c.beginPath(); c.roundRect(20, TOP + 14, W - 40, H - TOP - 34, 14); c.clip(); range(12).forEach(i => rect(20 + i * 103.4, TOP, 104, H, i % 2 ? '#3fae5e' : '#4abf6a')); c.restore(); outline(30, TOP + 24, W - 60, H - TOP - 54, 6, '#ffffffd0', 5); line([[CX, TOP + 24], [CX, H - 30]], '#ffffffd0', 5); circ(CX, CY, 90, null, '#ffffffd0', 5); emo('❄️', CX, CY, 110); [[0, '#ff4757'], [W - 46, '#2e9bff']].forEach(([x, k]) => { outline(x + 30 - (x ? 0 : 30), CY - 150, 16 + 60, 300, 4, '#ffffff90', 4); rect(x, CY - 112, 46, 224, k, 12); range(6).forEach(i => rect(x + 4, CY - 98 + i * 34, 38, 3, '#ffffff70')); range(4).forEach(i => rect(x + 6 + i * 11, CY - 104, 3, 208, '#ffffff70')); }); }); text(g.team.join(' - '), CX, TOP + 46, 54); g.P.forEach(p => circ(p.x, p.y + 14, p.r + 4, p.tint + '90', '#fff', 3)); drawP(g); blob(g.ball.x, g.ball.y + 18, 18); emo('⚽', g.ball.x, g.ball.y, 38, g.ball.x / 30); } });

game({ id: 'colline', name: 'Roi de la colline', icon: '👑', rule: 'Reste dans la zone dorée. Seul dedans, tu gagnes trois fois plus !', bg: 'neige', mu: 'battle', pad: { stick: 1, btns: ['CHARGE'] },
  init(g) { g.ring(260); g.z = { x: CX, y: CY, r: 120 }; g.nz = 9; },
  down(g, p) { if (!p.cd) { p.cd = 1.2; p.vx += p.fx * 800; p.vy += p.fy * 800; p.m = 3; snd('jump'); } },
  tick(g, dt) {
    if ((g.nz -= dt) < 0) { g.nz = 8; g.to = { x: rnd(180, W - 180), y: rnd(TOP + 140, H - 140) }; snd('go'); } if (g.to) { g.z.x = lerp(g.z.x, g.to.x, dt * 2); g.z.y = lerp(g.z.y, g.to.y, dt * 2); }
    for (const p of g.P) { if (p.cd < .8) p.m = 1; steer(p, dt, 1400, 3.5); box(p, .6); } bump(g.P, 1, (a, b, v) => v > 100 && snd('hit'));
    g.in = g.P.filter(p => dist(p, g.z) < g.z.r); g.in.forEach(p => { p.score += dt * (g.in.length === 1 ? 3 : 1); });
  },
  draw(g) { const { x, y, r } = g.z; circ(x, y, r + 14 + sin(g.t * 5) * 5, '#ffe06677'); circ(x, y, r, '#ffc312fe', '#fff', 7); circ(x, y, r * .78, null, '#fff3b0', 5); emo('👑', x, y, 80); drawP(g); } });

game({ id: 'hotte', name: 'La hotte du Père Noël', icon: '🎁', rule: 'Rapporte les cadeaux à ta base (5 max). Percute les autres pour leur en voler !', bg: 'neige', mu: 'deck', time: 50,
  init(g) { g.ring(255); g.P.forEach(p => { p.x = CX + (p.x - CX) * 2; p.bx = p.x; p.by = p.y; p.n = 0; }); g.gs = []; },
  tick(g, dt) {
    if (g.gs.length < 6 + g.N * 2) g.gs.push({ x: CX + rnd(-380, 380), y: rnd(TOP + 60, H - 60), k: pick(['🎁', '🍭', '🎁', '🧸', '🎁']) });
    for (const p of g.P) {
      steer(p, dt, 1600 - p.n * 170, 5); box(p, .4);
      g.gs = g.gs.filter(o => p.n >= 5 || dist(o, p) > 40 || (p.n++, snd('tap'), false));
      if (p.n && hypot(p.x - p.bx, p.y - p.by) < 58) { g.add(p, p.n); p.n = 0; }
    }
    bump(g.P, .8, (a, b, v) => { if (v < 160) return; const [t, o] = hypot(a.vx, a.vy) > hypot(b.vx, b.vy) ? [a, b] : [b, a]; if (o.n && t.n < 5 && !o.inv) { o.n--; t.n++; o.inv = .6; snd('hit'); g.buzz(o); } });
  },
  draw(g) { g.P.forEach(p => { circ(p.bx, p.by, 58, p.color + '99', '#fff', 5); emo('🏠', p.bx, p.by, 50); }); g.gs.forEach(o => emo(o.k, o.x, o.y, 38)); drawP(g); g.P.forEach(p => range(p.n).forEach(i => emo('🎁', p.x, p.y - 38 - i * 17, 26))); } });

game({ id: 'serpents', name: 'Guirlandes gourmandes', icon: '🐍', rule: 'Mange pour t’allonger. Si ta tête touche une autre guirlande, tu en perds la moitié.', bg: 'bonbon', mu: 'sneaky', time: 50,
  init(g) { g.ring(230); g.P.forEach(p => { p.h = p.a + PI; p.tr = []; p.len = 12; p.r = 16; }); g.f = []; },
  tick(g, dt) {
    while (g.f.length < 26) g.f.push({ x: rnd(30, W - 30), y: rnd(TOP + 30, H - 30), k: pick(['🍪', '🍬', '🍓', '🍩', '🍒']) });
    for (const p of g.P) {
      if (hypot(p.sx, p.sy) > .25) p.h += clamp(angDiff(atan2(p.sy, p.sx), p.h), -5 * dt, 5 * dt); p.vx = p.vy = 0; p.x += cos(p.h) * 215 * dt; p.y += sin(p.h) * 215 * dt;
      if (box(p)) p.h += dt * 6; const l = p.tr[0]; if (!l || dist(l, p) > 9) p.tr.unshift({ x: p.x, y: p.y }); p.tr.length = min(p.tr.length, floor(p.len));
      g.f = g.f.filter(o => dist(o, p) > 32 || (p.len += o.big ? 2 : 3, snd('tap'), false)); p.score = floor(p.len);
      if (!p.inv && g.P.some(o => o !== p && o.tr.some((s, i) => i > 1 && abs(s.x - p.x) < 24 && dist(s, p) < 23))) { const cut = p.tr.splice(floor(p.tr.length / 2)); cut.forEach((s, i) => i % 5 === 0 && g.f.push({ ...s, k: '🍬', big: 1 })); p.len = max(6, p.len / 2); p.inv = 2; snd('bad'); g.buzz(p, 200); g.burst(p.x, p.y, p.color); }
    }
  },
  draw(g) { g.f.forEach(o => emo(o.k, o.x, o.y, 28)); g.P.forEach(p => { for (let i = p.tr.length; i--;) circ(p.tr[i].x, p.tr[i].y, i % 3 ? 11 : 14, i % 3 ? p.color : '#fff'); face(p, p.x, p.y, 23); }); } });

game({ id: 'pong', name: 'Pong en rond', icon: '🏓', rule: 'Défends ta portion du cercle avec le joystick. 3 vies ; il y a de plus en plus de balles.', bg: 'espace', mu: 'space', mode: 'last', lives: 3, time: 58,
  init(g) { g.R = 300; g.bs = []; g.nb = 0; g.P.forEach((p, i) => { p.a = -PI / 2 + i / g.N * TAU; p.h = PI / g.N; p.o = 0; p.w = min(.3, p.h * .42); }); },
  tick(g, dt) {
    if ((g.nb -= dt) < 0 && g.bs.length < 5) { g.nb = 7; const a = rnd(TAU); g.bs.push({ x: CX, y: CY, vx: cos(a) * 210, vy: sin(a) * 210, r: 13 }); }
    for (const p of g.P) { const m = p.h - p.w; p.o = clamp(p.o + (-sin(p.a + p.o) * p.sx + cos(p.a + p.o) * p.sy) * 2.6 * dt, -m, m); }
    for (const b of g.bs) {
      b.x += b.vx * dt; b.y += b.vy * dt; const dx = b.x - CX, dy = b.y - CY, d = hypot(dx, dy), a = atan2(dy, dx), vr = (b.vx * dx + b.vy * dy) / (d || 1);
      if (d < g.R - b.r || vr < 0) continue; const p = g.P.find(p => abs(angDiff(a, p.a)) <= p.h + .001) || g.P[0], off = angDiff(a, p.a + p.o);
      if (!p.alive || abs(off) < p.w + .05) { const s = min(520, hypot(b.vx, b.vy) * 1.05), n = a + PI + (p.alive ? clamp(-off / p.w, -1, 1) * -.8 : rnd(-.6, .6)); b.vx = cos(n) * s; b.vy = sin(n) * s; snd('tap'); }
      else if (d > g.R + 26) { p.inv = 0; p.x = b.x; p.y = b.y; g.hurt(p, .5); const n = rnd(TAU); Object.assign(b, { x: CX, y: CY, vx: cos(n) * 210, vy: sin(n) * 210 }); }
    }
  },
  draw(g) { circ(CX, CY, g.R + 6, '#0b1030b0'); const arc = (a, b, r, col, w) => { c.beginPath(); c.arc(CX, CY, r, a, b); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.stroke(); }; g.P.forEach(p => { arc(p.a - p.h, p.a + p.h, g.R + 10, p.alive ? p.color + '66' : '#999', p.alive ? 5 : 16); if (p.alive) arc(p.a + p.o - p.w, p.a + p.o + p.w, g.R + 4, p.color, 18); const f = g.R + (abs(sin(p.a)) > .8 ? -48 : 60); face(p, CX + cos(p.a) * f, CY + sin(p.a) * f, 26, { a: p.alive ? .9 : .3, name: false }); }); g.bs.forEach(b => circ(b.x, b.y, b.r, '#fff', '#ffd54a', 4)); } });

game({ id: 'trappe', name: 'Vrai ou faux : la trappe', icon: '⚖️', rule: 'Va à gauche si c’est VRAI, à droite si c’est FAUX. La mauvaise moitié s’ouvre !', bg: 'marche', mu: 'quiz', mode: 'last', lives: 2, time: 58,
  Q: [['Les ours polaires vivent au pôle Sud', 0], ['Une pieuvre a trois cœurs', 1], ['La tour Eiffel est plus haute que l’Empire State Building', 0], ['Le miel se conserve des années', 1], ['Le Père Noël est fêté en été en Australie', 1], ['La tomate est un fruit au sens botanique', 1], ['La Lune est plus grande que la Terre', 0], ['Le Sahara est le plus grand désert de glace du monde', 0], ['Le renne femelle porte des bois en hiver', 1], ['Venise est en Espagne', 0], ['Le sang contient du fer', 1], ['Un marathon fait 50 km', 0], ['Les koalas sont des ours', 0], ['Mozart était autrichien', 1], ['La chauve-souris est un mammifère', 1], ['L’eau bout à 100 °C au sommet de l’Everest', 0], ['Le bambou est une herbe', 1], ['Le Portugal a une frontière avec la France', 0], ['Vénus est plus chaude que Mercure', 1], ['Le violon a six cordes', 0], ['Les araignées ont huit pattes', 1], ['Napoléon est né en Corse', 1]],
  init(g) { g.ring(180); g.q = shuffle(this.Q); g.pt = 6; g.op = 0; },
  tick(g, dt) {
    g.pt -= dt; for (const p of g.A) { steer(p, dt, 1700, 5); box(p, .3, 0, 190); } bump(g.A, .5);
    if (g.pt <= 0) { if (!g.op) { g.op = 1; g.pt = 1.6; const ok = g.q[0][1]; snd('boom'); g.A.forEach(p => { if ((p.x < CX) !== !!ok) { p.inv = 0; g.hurt(p, 1.6); if (p.alive) p.x = W - p.x; } else p.score++; }); } else { g.op = 0; g.pt = 5; g.q.push(g.q.shift()); } }
  },
  draw(g) { const [q, ok] = g.q[0]; [['VRAI', 0, '#1fae5c', 1], ['FAUX', CX, '#e0443e', 0]].forEach(([s, x, col, v]) => { rect(x + 10, 200, CX - 20, H - 210, g.op && v !== ok ? '#0a0612' : col, 20); text(s, x + CX / 2, 440, 110, '#ffffff66'); }); drawP(g); rect(40, 90, W - 80, 92, '#000b', 18); text(q, CX, 126, 36, '#fff', 'center', W - 140); if (!g.op) rect(60, 162, (W - 120) * g.pt / 6, 8, '#ffd54a', 4); } });
