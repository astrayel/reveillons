// Enregistre l'extrait vidéo de chaque jeu (public/video/<id>.webm) : node tools/film.mjs [id,id…|i/n|manquants]
// Quatre joueurs simulés jouent dans le vrai moteur : chacun essaie plusieurs plans sur une copie de la partie et garde le meilleur.
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire('/')('playwright'), root = path.join(import.meta.dirname, '..'), out = path.join(root, 'public/video'), arg = process.argv[2], PORT = process.env.PORT || 8390, FPS = 20, SECS = 10;
mkdirSync(out, { recursive: true }); const srv = spawn('node', ['server.js'], { cwd: root, env: { ...process.env, PORT } }); await new Promise(r => setTimeout(r, 700));
const br = await chromium.launch(), tv = await br.newPage({ viewport: { width: 1280, height: 720 } }); tv.on('pageerror', e => console.log('ERREUR', e.message));
await tv.goto(`http://127.0.0.1:${PORT}/tv?debug`); await tv.waitForFunction(() => window.dbg);

/** Dans la page : installe window.demo(id), qui prépare la partie, et window.next(n), qui avance de n pas et rend une image. */
await tv.evaluate(async () => {
  const E = await import('/engine.js'), { mute } = await import('/audio.js'), { rnd, pick, range, Round } = E, TAU = Math.PI * 2;
  dbg.film = true; const cv = document.getElementById('c'); await E.warm(); await new Promise(r => setTimeout(r, 1500));
  dbg.roster([['Alice', 2], ['Bruno', 55], ['Chloé', 13], ['David', 93]].map(([name, av], i) => ({ id: 'd' + i, name, av, on: true }))); dbg.U.forEach((u, i) => { u.slot = i; }); await new Promise(r => setTimeout(r, 1500));
  const inert = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : inert, apply: () => inert, construct: () => inert, set: () => true });
  const copy = (v, seen) => {                                                    // copie profonde ; images, joueurs réels et décors restent partagés
    if (typeof v !== 'object' || v === null) return v; if (seen.has(v)) return seen.get(v); if (v instanceof Node || v instanceof CanvasRenderingContext2D || v instanceof OffscreenCanvas) return v instanceof CanvasRenderingContext2D ? inert : v;
    if (ArrayBuffer.isView(v)) return v.slice(); let o; if (v instanceof Set) { seen.set(v, o = new Set()); v.forEach(x => o.add(copy(x, seen))); return o; } if (v instanceof Map) { seen.set(v, o = new Map()); v.forEach((x, k) => o.set(copy(k, seen), copy(x, seen))); return o; }
    seen.set(v, o = Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v))); for (const k of Object.keys(v)) o[k] = k === 'u' || k === 'def' || k === 'stills' || k === 'h_' ? v[k] : k === 'fx' ? [] : copy(v[k], seen); return o;
  };
  // un plan : { s: [instant, x, y][], e: [instant, entrée][] } sur HORIZON secondes
  const HORIZON = 1.7, STEP = 1 / 30;
  const plan = (pad, p) => {
    const o = { s: [], e: [] }, press = (code, t, d) => { o.e.push([t, { d: code }], [t + d, { u: code }]); };
    if (pad.stick) { let a = rnd(TAU); for (let t = 0; t < HORIZON; t += rnd(.35, .9)) { o.s.push([t, Math.cos(a), Math.sin(a)]); a += rnd(-1.6, 1.6); } if (rnd() < .08) o.s = [[0, 0, 0]]; }
    if (pad.dpad) { let t = rnd(.05, .3); while (t < HORIZON) { press(pick(['U', 'D', 'L', 'R']), t, .1); t += rnd(.16, .7); } }
    pad.btns?.forEach((_, i) => { const m = rnd(), n = pad.btns.length; if (m < .3 && !(n === 1 && !pad.stick)) return; if (m < .75) press(i, rnd(0, HORIZON), rnd(.05, .5)); else if (m < .88) for (let t = rnd(.2); t < HORIZON; t += rnd(.14, .5)) press(i, t, .07); else press(i, 0, rnd(.3, HORIZON)); });
    if (pad.fling && rnd() < .8) { const a = rnd(TAU), m = rnd(.3, 1), t = rnd(0, .8); o.e.push([t, { m: [Math.cos(a) * m, Math.sin(a) * m] }], [t + .25, { f: [Math.cos(a) * m, Math.sin(a) * m] }]); }
    if (pad.opts) o.e.push([rnd(.1, 1), { c: Math.floor(rnd(pad.opts.length)) }]); if (pad.slider) o.e.push([rnd(.2), { n: Math.round(rnd(pad.slider.min, pad.slider.max)) }]);
    if (pad.touch) { const k = rnd(), t0 = rnd(.4), a = rnd(TAU), x = rnd(-.7, .7), y = rnd(-.6, .6), n = 22; for (let i = 0; i <= n; i++) { const q = i / n, m = k < .4 ? [Math.cos(q * TAU * 1.02 + a) * .7 + rnd(-.02, .02), Math.sin(q * TAU * 1.02 + a) * .7 + rnd(-.02, .02)] : [x + Math.cos(a) * (q - .5) * 1.5, y + Math.sin(a) * (q - .5) * 1.5]; o.e.push([t0 + q * (k < .4 ? 1 : .3), { m, p: i ? i === n ? 'end' : 1 : 'start' }]); } }
    return o;
  };
  const feed = (g, p, o, a, b) => { for (const [t, x, y] of o.s) if (t >= a && t < b) g.input(p, { s: [x, y] }); for (const [t, m] of o.e) if (t >= a && t < b) g.input(p, m); };
  const shift = (o, d) => ({ s: o.s.map(([t, ...r]) => [t - d, ...r]), e: o.e.map(([t, m]) => [t - d, m]) });
  const value = (g, p) => { const q = g.P[p.i], team = g.team && q.team !== undefined ? g.team[q.team] - g.team[1 - q.team] : 0; const but = BUT[g.def.id]; return ((q.score || 0) + team * 2) * (but ? 40 : 1) + (q.lives || 0) * 6 + (q.alive ? 30 : 0) + (q.fin ? 8 : 0) + (but?.(g, q) || 0); };   // ×40 : marquer déplace souvent la cible
  let g, plans, T, quiz;
  // but propre à certains jeux, ajouté au score pour comparer les plans : plus c'est grand, mieux c'est
  const d = (a, x, y) => Math.hypot(a.x - x, a.y - y), side = q => q.team ? -1 : 1;
  const ball = k => (g, q) => { const b = g[k]; return side(q) * b.x / 60 - d(q, b.x - side(q) * 30, b.y) / 90; };
  const maze = (g, q) => { const [sx, sy] = [g.s.x, g.s.y], D = new Map([[sx + ',' + sy, 0]]), l = [[sx, sy]]; for (const [x, y] of l) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = x + a + ',' + (y + b); if (g.m[y + b]?.[x + a] === 0 && !D.has(k)) { D.set(k, D.get(x + ',' + y) + 1); l.push([x + a, y + b]); } } return -(D.get(Math.round(q.gx) + ',' + Math.round(q.gy)) ?? 60) / 3; };
  const BUT = {
    foot: ball('ball'), hockey: ball('b'), volley: (g, q) => (g.b.x > 640) === !!q.team ? -Math.abs(q.x - g.b.x) / 60 : 0, labyrinthe: maze,
    capture: (g, q) => { const f = g.F[1 - q.team], me = f.p?.i === q.i, t = me === !q.team ? 90 : 1190; return (me ? 12 : 0) - d(q, t, 400) / 100; },
    parking: (g, q) => -d(q, q.sl.x, q.sl.y) / 40 - Math.abs(Math.sin(q.a - q.sl.a)) * 2 + q.ok * 4, golf: (g, q) => -d(q, g.h.x, g.h.y) / 60, grenouille: (g, q) => -q.cy * 2,
    equilibre: (g, q) => -Math.abs(q.a) * 20 - Math.abs(q.w) * 8, ordre: (g, q) => { const o = g.o[q.nx - 1]; return o ? -d(q, o.x, o.y) / 40 : 0; },
    glissade: (g, q) => -Math.hypot(q.gx - g.sx, q.gy - g.sy) / 3, berger: (g, q) => g.s.reduce((a, s) => a + side(q) * s.x, 0) / 200 - Math.min(...g.s.map(s => d(q, s.x - side(q) * 80, s.y))) / 90,
  };
  // jeux de lecture ou de geste : la main est tenue directement
  const HAND = {
    alunissage: (g, p) => { const [x, y, w] = g.pads[[0, 1, 2, 4][p.i]], dx = x + w / 2 - p.x, on = p.vy > (y - p.y > 200 ? 150 : 75); g.input(p, { s: [Math.max(-1, Math.min(1, dx / 60 - p.vx / 50)), 0] }); if (on !== !!p.b[0]) g.input(p, on ? { d: 0 } : { u: 0 }); },
    flash: (g, p) => { if (g.s === 1 && rnd() < .03) g.input(p, { c: pick(g.on.filter(i => !p.sel.has(i))) ?? 0 }); }, reflexe: (g, p) => { if (g.s === 1 && g.e > .22 + p.i * .07) g.input(p, { d: 0 }); }, chrono: (g, p) => { if (g.e > g.x + [-.1, .25, -.4, .05][p.i]) g.input(p, { d: 0 }); },
    dessin: (g, p) => { const m = g.d[g.k][1], q = (T * .32 + p.i * .23) % 1.25, i = Math.floor(q * 60); if (p.q_ === i || g.s) return; const w = Math.min(1, q), j = Math.min(m.length - 2, Math.floor(w * (m.length - 1))), f = w * (m.length - 1) - j; if (i <= 60) g.input(p, { m: [0, 1].map(k => (m[j][k] * (1 - f) + m[j + 1][k] * f) * 1.3 + rnd(-.03, .03)), p: i < (p.q_ ?? 99) ? 'start' : i === 60 ? 'end' : 1 }); p.q_ = i; },
  };
  const near = (g, p) => { let m = 900; for (const k in g) { const l = g[k]; if (Array.isArray(l) && l !== g.P && l !== g.fx) for (const o of l) if (o && Number.isFinite(o.x) && Number.isFinite(o.y) && o.e !== '💣') m = Math.min(m, Math.hypot(o.x - p.x, o.y - p.y)); else if (Array.isArray(o) && o.length === 2 && Number.isFinite(o[0]) && o[0] > 20) m = Math.min(m, Math.hypot(o[0] - p.x, o[1] - p.y)); } return m; };
  const think = (p, dt) => {
    const pad = p.pad || g.def.pad, old = plans[p.i] && shift(plans[p.i], dt), n = 9, l = range(n).map(() => plan(pad, p)); if (old && old.s.length + old.e.length) l.push(old);
    let best = -1e9, res = l[0]; for (const o of l) {
      const k = copy(g, new Map()); k.send = () => {}; k.live = true; const q = k.P[p.i], v0 = value(k, p), d0 = near(k, q), x0 = q.x, y0 = q.y; let v;
      try { mute(() => { for (let t = 0; t < HORIZON && !k.end; t += STEP) { feed(k, q, o, t < STEP ? -9 : t, t + STEP); k.P.forEach(r => { if (r !== q && plans[r.i]) feed(k, r, plans[r.i], t, t + STEP); }); k.tick(STEP); } }); v = value(k, p) - v0; } catch { continue; }
      if (pad.stick) v += (d0 - near(k, k.P[p.i])) * .006 + Math.min(200, Math.hypot(q.x - x0, q.y - y0)) * .002; v += rnd(.05); if (Number.isFinite(v) && v > best) { best = v; res = o; }
    }
    plans[p.i] = res;
  };
  window.demo = id => {
    const def = dbg.games.find(d => d.id === id); g = dbg.make(def); g.live = true; dbg.setScene(def.bg); plans = []; T = 0; quiz = {}; return new Promise(r => setTimeout(r, 400));
  };
  window.score = () => Math.round(g.P.reduce((a, p) => a + Math.abs(p.score || 0), 0) * 10) / 10;
  window.next = n => {
    for (let i = 0; i < n; i++) {
      const ask = g.ph === 'ask' && g.Q; if (ask) { if (quiz.k !== g.k) quiz = { k: g.k, at: g.P.map(() => rnd(.9, 2.4)), t: 0 }; quiz.t += 1 / 60; g.P.forEach(p => { if (quiz.t > quiz.at[p.i] && p.c === undefined) g.input(p, { c: rnd() < .72 ? g.Q.ok : Math.floor(rnd(g.Q.opts.length)) }); }); }
      else if (g.ph === undefined || !g.Q) g.P.forEach(p => { if (!p.alive || g.end) return; const hand = HAND[g.def.id]; if (hand) return hand(g, p); if (Math.round(T * 60) % 21 === p.i * 5) { think(p, .35); p.pt_ = 0; } if (plans[p.i]) { feed(g, p, plans[p.i], p.pt_ || -9, (p.pt_ || 0) + 1 / 60); p.pt_ = (p.pt_ || 0) + 1 / 60; } });
      T += 1 / 60; if (!g.end) mute(() => g.tick(1 / 60)); g.fxTick(1 / 60);
    }
    dbg.shoot(T, 0); const s = window.small ??= Object.assign(document.createElement('canvas'), { width: 576, height: 324 }), k = s.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(cv, 0, 0, 576, 324); return s.toDataURL('image/jpeg', .93).slice(23);
  };
});
const ids = await tv.evaluate(() => dbg.games.map(d => d.id)), [sh, of] = arg?.includes('/') ? arg.split('/').map(Number) : [], todo = ids.filter((id, i) => of ? i % of === sh : !arg || arg === 'manquants' || arg.split(',').includes(id)).filter(id => !(of || arg === 'manquants') || !existsSync(path.join(out, id + '.webm')));
for (const id of todo) {
  const t0 = Date.now(); await tv.evaluate(id => demo(id), id);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '43', '-row-mt', '1', '-threads', '2', '-deadline', 'good', '-cpu-used', '3', '-g', '200', '-pix_fmt', 'yuv420p', '-an', path.join(out, id + '.webm')], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise(r => ff.on('close', r));
  try { for (let i = 0; i < SECS * FPS; i++) ff.stdin.write(Buffer.from(await tv.evaluate(() => next(3)), 'base64')); } catch (e) { console.log('ECHEC', id, e.message.split('\n')[0]); }
  ff.stdin.end(); await done; const n = await tv.evaluate(() => score()); console.log(id.padEnd(12), String(n).padStart(6), ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
await br.close(); srv.kill(); process.exit(0);
