// Orchestrateur TV : salon -> consigne -> 3-2-1 -> jeu -> résultats -> podium.
import { W, H, TOP, TAU, PI, cv, c, COLORS, COLNAMES, games, Round, spots, shrink, warm, rect, circ, oval, line, poly, text, width, outline, emo, face, hero, load, blob, bake, cache, grad, rnd, pick, shuffle, clamp, lerp, sin, cos, floor, min, max, range, round } from './engine.js';
import { setScene, drawScene, snowfall } from './scenes.js';
import { avatarURL } from './avatars.js';
import { unlock, snd, music, preload } from './audio.js';
import './games/arena.js'; import './games/melee.js'; import './games/adresse.js'; import './games/doigte.js'; import './games/arcade.js'; import './games/tete.js'; import './games/culture.js'; import './games/bluff.js';

const PTS = [10, 8, 6, 5, 4, 3, 2, 1], INTRO = 35, SPOT = 25, SHOW = 11;
const store = JSON.parse(localStorage.mj || '{}');
const S = { ph: 'lobby', t: 0, queue: [], total: 0, seen: store.seen || [], paused: false };
let saved = Date.now() - (store.at || 0) < 6 * 3600e3 ? store.scores || {} : {};
const save = () => { localStorage.mj = JSON.stringify({ seen: S.seen, at: Date.now(), scores: Object.fromEntries(U.map(u => [u.id, u.score])) }); };
let U = [], g = null, ws, cfg = {}, lost = false;
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const host = () => U.find(u => u.on);
const joinURL = () => cfg.url || location.origin + '/';

// --- joueurs
const image = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
async function faceSprite(u) {
  const { av, color } = u, photo = typeof av === 'string';
  const medal = im => bake(256, 256, k => {
    const disc = (r, f) => { k.beginPath(); k.arc(128, 128, r, 0, TAU); k.fillStyle = f; k.fill(); };
    disc(125, '#1b0f3d55'); disc(121, '#fff'); disc(115, color); disc(115, grad(k, 0, 10, 0, 246, [0, '#ffffff70'], [.5, '#ffffff00'], [1, '#14063066'])); disc(100, color);
    k.save(); k.beginPath(); k.arc(128, 128, 99, 0, TAU); k.clip(); if (im) k.drawImage(im, 27, 27, 202, 202); k.fillStyle = grad(k, 0, 28, 0, 90, [0, '#ffffff66'], [1, '#ffffff00']); k.beginPath(); k.ellipse(128, 50, 74, 34, 0, 0, TAU); k.fill(); k.restore();
  }, 1);
  const wear = im => { u.face = medal(im); u.mini = shrink(u.face, 128, 128); };
  u.photo = photo; u.head = null; wear(); const im = await image(avatarURL(av)); if (u.av !== av) return; wear(im);
  if (photo) { const h = bake(220, 236, k => { k.beginPath(); k.arc(110, 124, 92, 0, TAU); k.fillStyle = color; k.fill(); k.lineWidth = 7; k.strokeStyle = '#fff'; k.stroke(); k.beginPath(); k.arc(110, 124, 83, 0, TAU); k.clip(); if (im) k.drawImage(im, 27, 41, 166, 166); }, 1); u.head = { ok: [h, h] }; return; }
  const l = await Promise.all(['ok', 'blink', 'ouch'].map(async m => { const i = await image(avatarURL(av, m)); return [m, i && [shrink(i, 150, 161), i]]; }));   // [petite, grande]
  if (u.av === av) u.head = Object.fromEntries(l);
}
const pawn = u => Object.assign(u.pawn ??= { u, inv: 0 }, { name: u.name, color: u.color });
function roster(list) {
  U = list.map(p => {
    let u = U.find(x => x.id === p.id);
    if (!u) {
      u = { id: p.id, score: saved[p.id] ?? (S.total && U.length ? min(...U.map(x => x.score)) : 0) };
      const slot = range(8).find(i => !U.some(x => x.slot === i) && !list.some(q => q !== p && q.slot === i)); p.slot = u.slot = slot; u.color = COLORS[slot]; snd('star');
    }
    const redraw = u.av !== p.av; Object.assign(u, { name: p.name, av: p.av, on: p.on }); if (redraw) faceSprite(u);
    return u;
  });
  // les menus dépendent de l'effectif et du chef
  if (['lobby', 'podium'].includes(S.ph)) U.forEach(view); else { const h = host(); if (h && h.id !== S.host) view(h); }
  S.host = host()?.id;
}
function view(u) {
  const isHost = host() === u, to = u.id, base = { to, t: 'v', color: u.color, host: isHost };
  if (S.ph === 'lobby' || S.ph === 'podium') return send({ ...base, k: 'lobby', n: U.length, players: isHost ? U.map(({ id, name }) => ({ id, name })) : undefined, games: isHost ? games.map(({ id, name, icon, cat }) => ({ id, name, icon, cat })) : undefined });
  const p = g?.P.find(x => x.id === u.id), d = g?.def;
  if (S.ph === 'intro') return send({ ...base, k: 'intro', name: d.name, icon: d.icon, rule: d.rule });
  if (S.ph === 'spot' && p) return send({ ...base, k: 'spot', col: COLNAMES[u.slot], team: p.team === undefined ? '' : ['ROUGE', 'BLEUE'][p.team] });
  if ((S.ph === 'count' || S.ph === 'play') && p) return p.alive ? send({ ...base, k: 'pad', pad: p.pad || d.pad }) : send({ ...base, k: 'wait', msg: 'Éliminé !', emo: 1 });
  send({ ...base, k: 'wait', msg: p || !g ? 'Regarde la TV' : 'Tu entres au prochain jeu !', emo: 1 });
}

// --- déroulé
function go(ph) {
  S.ph = ph; S.t = 0; if (!['over', 'count', 'spot'].includes(ph) || S.from === 'intro') S.tr = .55; S.from = ph;
  if (ph === 'spot') { S.ready = new Set(); g.P.forEach(p => { p.at = null; }); if (!g.def.keepPad) g.tick(1 / 60); }     // un pas de simulation : certains jeux n'y placent les joueurs qu'à ce moment
  if (ph === 'lobby') { music('carols'); setScene('village'); } if (ph === 'podium') { music('podium'); setScene('aurore'); } if (ph === 'intro' || ph === 'res') music('intro'); if (ph === 'count') music(g.def.mu ?? null); if (ph === 'over') { music(null); snd('end'); }
  U.forEach(view);
}
function start(m) {
  const ok = games.filter(d => d.min <= U.length), sel = Array.isArray(m.list) && m.list.length ? ok.filter(d => m.list.includes(d.id)) : null;
  if (sel) S.queue = shuffle(sel);
  else {                                       // jeux jamais vus d'abord, familles alternées
    const n = clamp(+m.n || 10, 1, ok.length); let fresh = ok.filter(d => !S.seen.includes(d.id));
    if (fresh.length < n) { S.seen = []; fresh = shuffle(ok).sort((a, b) => fresh.includes(b) - fresh.includes(a)); } else fresh = shuffle(fresh);
    const by = Object.values(Object.groupBy ? Object.groupBy(fresh, d => d.cat) : fresh.reduce((o, d) => ((o[d.cat] ??= []).push(d), o), {})); S.queue = [];
    for (let i = 0; S.queue.length < n; i++) { const d = by[i % by.length].shift(); if (d) S.queue.push(d); }
  }
  if (!S.queue.length) return;
  S.total = S.queue.length; S.done = 0; U.forEach(u => { u.score = 0; }); save(); nextGame();
}
function nextGame() {
  const def = S.queue.shift(); if (!def) return go('podium');
  S.done++; if (!S.seen.includes(def.id)) S.seen.push(def.id);
  g = new Round(def, U.filter(u => u.on).length ? U.filter(u => u.on) : U, send); S.ready = new Set(); S.n = null; setScene(def.bg); load(def.icon); if (def.mu) preload(def.mu); go('intro');
}
function finish() {
  const x2 = S.total > 1 && S.done === S.total ? 2 : 1, rk = g.rank();
  S.res = rk.map(r => { const old = r.p.u.score, pts = (g.def.teams ? (r.rank === 1 ? 10 : 4) : PTS[r.rank - 1]) * x2; r.p.u.score += pts; return { ...r, pts, old }; });
  save(); go('res');
}
function cmd(m) {
  if (m.c === 'start' && (S.ph === 'lobby' || S.ph === 'podium')) start(m);
  else if (m.c === 'pause') S.paused = !S.paused;
  else if (m.c === 'skip' && S.total) { S.paused = false; if (S.ph === 'intro') S.t = INTRO; else if (S.ph === 'spot') S.t = SPOT; else if (S.ph === 'res') S.t = SHOW; else if (S.ph !== 'lobby' && S.ph !== 'podium') nextGame(); }
  else if (m.c === 'quit') { S.paused = false; S.queue = []; S.total = 0; g = null; go('lobby'); }
  else if (m.c === 'reset') { U = []; saved = {}; save(); cmd({ c: 'quit' }); send({ t: 'kick' }); }
  else if (m.c === 'kick' && m.id) send({ t: 'kick', id: m.id });
}

// --- réseau
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=tv`);
  ws.onopen = () => { lost = false; };
  ws.onmessage = e => {
    const m = JSON.parse(e.data), u = U.find(x => x.id === m.id);
    if (m.t === 'players') return roster(m.list);
    if (!u) return;
    if (m.t === 'hello') view(u);
    else if (m.t === 'cmd') { if (u === host()) cmd(m); }
    else if (m.t === 'ready') { S.ready?.add(u.id); snd('tap'); }
    else if (m.t === 'emo') emotes.length < 40 && emotes.push({ ch: String(m.e).slice(0, 4), u, x: rnd(80, W - 80), y: H + 20, l: 3.5 });
    else if (m.t === 'i' && g && !S.paused) { const p = g.P.find(x => x.id === u.id); if (p) { g.live = S.ph === 'play'; g.input(p, m); } }
  };
  ws.onclose = e => { lost = e.code === 4000 ? 'Un autre écran a pris la main' : 'Connexion au serveur…'; if (e.code !== 4000) setTimeout(connect, 1000); };
}

// --- écrans
const emotes = [], qr = {}; const qrImg = (k, src) => { if (!qr[k]) { qr[k] = new Image(); qr[k].src = src; } return qr[k]; };
const allReady = () => g.P.every(p => S.ready.has(p.id) || !p.u.on);
const panel = (x, y, w, h, r = 28) => { rect(x, y, w, h, '#1a0f45c8', r); outline(x + 2, y + 2, w - 4, h - 4, r - 2, '#ffffff38', 3); };
const ease = t => { t = clamp(t, 0, 1); return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; };       // dépassement puis retour
function drawQR(k, src, x, y, s, label) { rect(x - 14, y - 14, s + 28, s + 28, '#ffffff', 22); const im = qrImg(k, src); if (im.naturalWidth) { c.imageSmoothingEnabled = false; c.drawImage(im, x, y, s, s); c.imageSmoothingEnabled = true; } text(label, x + s / 2, y + s + 40, 26, '#fff', 'center', s + 110); }
function ribbon(s, x, y, size, col = '#e02c48') { const w = width(s, size) + size * 1.6, h = size * 1.55; for (const d of [-1, 1]) poly([[x + d * (w / 2 - 14), y - h / 2 + 10], [x + d * (w / 2 + size), y - h / 2 + 10], [x + d * (w / 2 + size * .6), y + 7], [x + d * (w / 2 + size), y + h / 2 + 10], [x + d * (w / 2 - 14), y + h / 2 + 10]], '#a3162f'); rect(x - w / 2, y - h / 2, w, h, col, 12); text(s, x, y, size); }
function logo(x, y, s) {
  const L = 'RÉVEILLON', z = 96 * s, ws = [...L].map(l => width(l, z) + 3 * s); let q = x - ws.reduce((a, b) => a + b) / 2;
  [...L].forEach((l, i) => { const k = ease(S.t * 2 - i * .12); if (k > 0) text(l, q + ws[i] / 2, y + sin(S.t * 2.2 + i * .6) * 5 * s - (1 - k) * 90, z * k, ['#ff5a5f', '#ffd54a', '#4be08a', '#5cc8ff'][i % 4]); q += ws[i]; });
  if (S.t > .9) ribbon('PARTY', x, y + 76 * s, 42 * s); emo('🎄', x - 330 * s, y + 6, 104 * s); emo('🎁', x + 330 * s, y + 10, 96 * s);
}
function stage(x, y, w, col) { oval(x, y + 12, w, w * .3, '#1b0f3d66'); oval(x, y + 9, w, w * .28, '#c9d8f5fe'); oval(x, y, w, w * .28, '#f6fbfffe'); oval(x, y, w * .78, w * .2, col); }
const screens = {
  lobby() {
    logo(820, 96, .92); panel(34, 96, 440, 560, 34); const url = joinURL(); text('Rejoins la fête !', 254, 142, 36, '#ffd54a');
    drawQR('join', '/qr?d=' + encodeURIComponent(url), 109, cfg.ssid ? 184 : 200, cfg.ssid ? 252 : 290, url.replace(/^https?:\/\/|\/$/g, ''));
    if (/localhost|127\.0\.0\.1/.test(url)) text('⚠️ Ouvrez cette page via l’IP LAN du serveur', 254, cfg.ssid ? 640 : 586, 18, '#ffd98a', 'center', 400);
    else if (!cfg.ssid) text('Scanne avec l’appareil photo', 254, 592, 24, '#d8ccff');
    if (cfg.ssid) { drawQR('wifi', '/qr?wifi', 74, 528, 92, ''); text('D’abord le Wi-Fi', 194, 556, 24, '#d8ccff', 'left'); text(cfg.ssid, 194, 592, 28, '#fff', 'left', 260); }
    range(8).forEach(i => {
      const x = 578 + i % 4 * 178, y = 352 + floor(i / 4) * 196, u = U[i]; stage(x, y, 70, u ? u.color : '#ffffff55');
      if (!u) return text('?', x, y - 34, 62, '#ffffff66');
      const e = u.in = min(1, (u.in || 0) + .04); hero(pawn(u), x, y - 44 - (1 - ease(e)) * 120 - (u.hop = max(0, (u.hop || 0) - .02)) * 30, 42, { a: u.on ? 1 : .4, name: false }); text(u.name, x, y + 38, 24, u.color, 'center', 168); if (u === host()) emo('👑', x + 48, y - 116 + sin(S.t * 3) * 4, 40);
    });
    panel(500, 618, 740, 64, 32); text(U.length ? `${host()?.name ?? '…'} lance la partie depuis son téléphone` : `${games.length} mini-jeux · jusqu’à 8 joueurs`, 870, 651, 28, '#fff', 'center', 700);
  },
  intro() {
    const { def } = g, k = ease(S.t * 2.2), bonus = S.total > 1 && S.done === S.total;
    panel(70, 150, W - 140, 392, 44); ribbon(S.total > 1 ? bonus ? 'DERNIER JEU : POINTS DOUBLÉS !' : `JEU ${S.done} / ${S.total}` : 'PARTIE LIBRE', W / 2, 76, 38, bonus ? '#d99a1c' : '#e02c48');
    oval(250, 480, 120 * k, 24, '#1b0f3d66'); circ(250, 338, 136 * k, '#ffffff1f', '#ffffff55', 4); emo(def.icon, 250, 332 + sin(S.t * 3) * 8, 226 * k, sin(S.t * 2) * .06);
    text(def.name, 420, 218, 64, '#ffd54a', 'left', 760); wrap(def.rule, 420, 290, 33, 760);
    rect(420, 446, 760, 62, '#ffffff1c', 20); emo('🎮', 460, 477, 44); text(padHelp(def.pad), 496, 478, 25, '#c9f2ff', 'left', 670);
    g.P.forEach(p => { const x = W / 2 + (p.i - (g.N - 1) / 2) * 148, ok = S.ready.has(p.id); stage(x, 672, 50, p.tint || p.color); hero(p, x, 640 - (ok ? Math.abs(sin(S.t * 7 + p.i)) * 12 : 0), 29, { up: ok, name: false }); if (ok) emo('✅', x + 40, 600, 34); else if (def.teams) text(p.team ? 'BLEU' : 'ROUGE', x, 582, 20, p.tint); text(p.name, x, 706, 19, p.color, 'center', 140); });
    rect(100, 554, (W - 200) * clamp(1 - S.t / INTRO, 0, 1), 12, '#ffd54a', 6);
    if (S.t > INTRO || S.t > 2 && allReady()) go('spot');
  },
  spot() {                                                                       // terrain figé : chacun repère son personnage, puis confirme
    spots.on = true; try { play(0); } finally { spots.on = false; }
    const l = g.P.filter(p => p.at && !g.def.secret); if (!l.length || S.t > SPOT || S.t > 1 && allReady()) return go('count');
    const tags = l.map(({ at }) => ({ x: at.x, y: at.y - at.r * .3, w: at.r * 3, h: at.r * 3 })), k = ease(S.t * 2.5), beat = Math.abs(sin(S.t * 4));
    const hit = a => tags.reduce((n, b) => n + max(0, min(a.x + a.w / 2, b.x + b.w / 2) - max(a.x - a.w / 2, b.x - b.w / 2)) * max(0, min(a.y + a.h / 2, b.y + b.h / 2) - max(a.y - a.h / 2, b.y - b.h / 2)), 0);
    for (const p of l) {                                                          // étiquette du côté le plus dégagé
      const { x, y: yy, r } = p.at, y = yy - r * .3, ok = S.ready.has(p.id), col = p.tint || p.color, w = width(p.name, 28) + (ok ? 74 : 36), R = r * 1.65 + 8 + (ok ? 0 : beat * 9), v = r * 1.65 + 50, u = r * 1.65 + 32 + w / 2;
      const q = [[0, -v], [0, v], [u, 0], [-u, 0], [u, -54], [u, 54], [-u, -54], [-u, 54], [0, -v - 54], [0, v + 54]].map(([a, b]) => { const o = { x: x + a, y: y + b, w: w + 8, h: 50, a, b }; return [hit(o) + (o.y < 99 || o.y > H - 26 || o.x < w / 2 + 6 || o.x > W - w / 2 - 6 ? 1e5 : 0), o]; }).reduce((m, e) => e[0] < m[0] ? e : m)[1]; tags.push(q);
      const X = clamp(q.x, w / 2 + 6, W - w / 2 - 6), Y = clamp(q.y, 99, H - 26), n = q.b ? [15, 0] : [0, 13], d = q.b ? [0, 23] : [w / 2, 0], g_ = [q.a ? Math.sign(q.a) : 0, Math.sign(q.b)], bx = X - g_[0] * (d[0] - 4), by = Y - g_[1] * (d[1] - 4);
      for (const [cl, lw] of [['#fff', 11], [col, 6]]) circ(x, y, R * k, null, cl, lw);
      poly([[bx - n[0], by - n[1]], [bx + n[0], by + n[1]], [x + g_[0] * R, y + g_[1] * R]], '#fff'); rect(X - w / 2, Y - 23, w, 46, col, 23); outline(X - w / 2, Y - 23, w, 46, 23, '#fff', 4); text(p.name, X - (ok ? 18 : 0), Y, 28); if (ok) emo('✅', X + w / 2 - 28, Y, 34);
    }
    rect(0, 0, W, 78, '#1a1145', 0); rect(0, 74, W * clamp(1 - S.t / SPOT, 0, 1), 8, '#ffd54a'); emo('🔍', 60, 37, 54, sin(S.t * 3) * .2); text('Repère ton personnage, puis appuie sur PRÊT !', W / 2, 38, 38, '#ffe27a'); text(`${g.P.filter(p => S.ready.has(p.id)).length} / ${g.N}`, W - 66, 38, 36);
  },
  count() { play(0); const n = 3 - floor(S.t); if (n > 0) { const f = S.t % 1, k = ease(f * 3.5); c.globalAlpha = 1 - max(0, f - .7) * 3; circ(W / 2, H / 2 + 20, 130 + f * 60, ['', '#2ecc7199', '#ffb30099', '#ff475799'][n], '#fff', 10); text(n, W / 2, H / 2 + 20, 230 * k, '#fff'); c.globalAlpha = 1; } if (S.n !== n) { S.n = n; snd(n > 0 ? 'tick' : 'go'); } if (n <= 0) { S.ph = 'play'; S.t = 0; } },
  play(dt) { play(dt); if (S.t < .7) text('C’EST PARTI !', W / 2, H / 2, 120 * ease(S.t * 5) * (S.t > .55 ? (0.7 - S.t) / .15 : 1), '#4be08a'); if (g.end) go('over'); },
  over(dt) { play(0); g.fxTick(dt); if (S.t < dt * 2) range(5).forEach(i => g.burst(W * (i + .5) / 5, H / 2, COLORS[i], 26, 520)); rect(0, H / 2 - 90, W, 180 * min(1, S.t * 6), '#1a0f45b0'); text('TERMINÉ !', W / 2, H / 2, 140 * ease(S.t * 3), '#ffd54a'); if (S.t > 1.7) finish(); },
  res() {
    emo(g.def.icon, W / 2 - width(g.def.name, 44) / 2 - 46, 56, 74); text(g.def.name, W / 2 + 10, 56, 44, '#ffd54a'); ribbon('Cette manche', 330, 120, 28); ribbon('Classement général', 950, 120, 28, '#2a7fd8');
    const h = 68, k = clamp((S.t - 1.5) / 1.2, 0, 1), col = (rows, x, w) => rows.forEach((r, i) => {
      const e = ease(S.t * 3 - i * .22); if (e <= 0) return; const o = r.p.res_ ??= {}, key = x < 600 ? 'a' : 'b', yy = 158 + i * h; o[key] = o[key] === undefined || S.t < 1.4 ? yy : o[key] + (yy - o[key]) * .14; const y = o[key], X = x + (1 - e) * (x < 600 ? -300 : 300);
      rect(X, y, w, h - 10, r.rank === 1 ? '#f0a81e' : '#4a3a9a', 20); rect(X, y, 74, h - 10, r.p.color, 20); if (r.rank < 4) emo(['🥇', '🥈', '🥉'][r.rank - 1], X + 37, y + 29, 50); else text(r.rank, X + 37, y + 29, 32);
      face(r.p, X + 112, y + 28, 26, { name: false }); text(r.p.name, X + 152, y + 30, 29, '#fff', 'left', w - 290); text(r.v, X + w - 26, y + 30, 34, '#fff3c4', 'right');
    });
    col(S.res.map(r => ({ ...r, v: '+' + r.pts })), 60, 540);
    const tot = S.res.map(r => ({ p: r.p, s: round(r.old + r.pts * k) })).sort((a, b) => b.s - a.s); tot.forEach(r => { r.rank = 1 + tot.filter(o => o.s > r.s).length; r.v = r.s; }); col(tot, 680, 540);
    if (S.t > SHOW) nextGame();
  },
  podium(dt) {
    ribbon('CLASSEMENT FINAL', W / 2, 62, 46); emo('🏆', W / 2 - 330, 60, 84); emo('🏆', W / 2 + 330, 60, 84);
    const s = [...U].sort((a, b) => b.score - a.score);
    if (rnd() < dt * 5) { fw.burst(rnd(100, W - 100), rnd(110, 330), pick(COLORS), 34, 460); if (S.t < 9) snd('pop'); } fw.fxTick(dt); fw.fxDraw();
    [[1, 370, 190, '#aebbd4', '🥈'], [0, 640, 270, '#ffb81e', '🥇'], [2, 910, 130, '#d07f42', '🥉']].forEach(([i, x, h, col, m]) => { const u = s[i]; if (!u) return; const e = clamp(S.t * 1.6 - (2 - i) * .5, 0, 1), y = 612 - h * (1 - (1 - e) ** 3), J = e < 1 ? 0 : Math.abs(sin(S.t * (i ? 2.6 : 4) + i)) * (i ? 10 : 26); if (e <= 0) return; rect(x - 124, y, 248, 650 - y, col, 18); rect(x - 134, y - 6, 268, 26, '#f4f8ff', 13); emo(m, x, y + 62, 76); text(u.name, x, y + 118, 32, '#fff', 'center', 230); if (h > 150) text(u.score + ' pts', x, y + 154, 26, '#fff3c4'); hero(pawn(u), x, y - 66 - J, 62, { name: false, up: e >= 1 }); if (!i) emo('👑', x, y - 206 - J, 66); });
    s.slice(3).forEach((u, i, r) => { const x = W / 2 + (i - (r.length - 1) / 2) * 236; rect(x - 112, 660, 224, 50, '#4a3a9a', 25); face(pawn(u), x - 84, 684, 20, { name: false }); text(`${i + 4}. ${u.name}`, x - 56, 685, 21, '#fff', 'left', 108); text(u.score, x + 98, 685, 23, '#ffd54a', 'right'); });
  },
};
const fw = Object.assign(Object.create(Round.prototype), { fx: [] });
function wrap(s, x, y, size, w) { let l = ''; for (const word of s.split(' ')) { if (width(l + word, size) > w) { text(l, x, y, size, '#fff', 'left'); y += size * 1.24; l = ''; } l += word + ' '; } text(l, x, y, size, '#fff', 'left'); }
const padHelp = p => [p.stick && 'Joystick', p.dpad && 'Flèches', p.fling && 'Glisse dans la direction du tir, puis relâche', p.touch && 'Dessine avec le doigt', p.slider && 'Curseur', p.opts && 'Choisis sur le téléphone', p.wait && 'Réponds sur le téléphone', p.btns && 'Bouton' + (p.btns.length > 1 ? 's ' : ' ') + p.btns.join(' / ')].filter(Boolean).join('  +  ');

let acc = 0;
function hud() {
  c.drawImage(cache.use('hud', () => bake(W, 84, k => { k.shadowColor = '#0a042888'; k.shadowBlur = 10; k.shadowOffsetY = 4; k.fillStyle = grad(k, 0, 0, 0, 72, [0, '#3a2a86'], [1, '#1c1250']); k.fillRect(-20, -20, W + 40, 92); k.shadowColor = '#0000'; k.fillStyle = grad(k, 0, 69, 0, 74, [0, '#ffe9a0'], [1, '#d8901c']); k.fillRect(0, 69, W, 4); })), 0, 0, W, 84);
  const { def } = g, w = min(200, 1166 / g.N), left = max(0, Math.ceil(g.T - g.t));
  g.P.forEach((p, i) => {
    const x = 14 + i * w, a = p.alive ? 1 : .4, v = def.hud ? def.hud(p, g) : p.lives || def.lives ? '♥'.repeat(max(0, p.lives)) || '❌' : def.mode === 'last' ? p.alive ? '' : '❌' : round(p.score);
    if (v !== p.hv) { p.hv = v; p.hk = 1; } p.hk = max(0, (p.hk || 0) - .06);
    c.globalAlpha = a; rect(x, 7, w - 8, 54, p.tint || p.color, 18); c.globalAlpha = 1; face(p, x + 27, 34, 22, { name: false, a }); c.globalAlpha = a; text(p.name, x + 56, 20, 16, '#fff', 'left', w - 70); if (v !== '') { rect(x + 51, 31, w - 66, 25, '#1b0f3dc0', 12); text(v, x + 60, 44, 21 * (1 + p.hk * .25), '#fff6d0', 'left', w - 82); } c.globalAlpha = 1;
    if (g.ph === 'ask' && p.c !== undefined) emo('✅', x + 44, 52, 24);
  });
  if (left <= 5 && left !== g.left && left > 0 && S.ph === 'play') snd('tick'); g.left = left;
  const hot = left <= 5, z = hot ? 1 + .1 * Math.abs(sin(g.t * PI)) : 1; circ(1232, 40, 35 * z, hot ? '#e02c48' : '#4a3a9a', '#1b0f3d', 5); c.beginPath(); c.arc(1232, 40, 35 * z, -PI / 2, -PI / 2 + TAU * clamp(1 - g.t / g.T, .001, 1)); c.strokeStyle = hot ? '#fff' : '#ffd54a'; c.lineWidth = 6; c.lineCap = 'round'; c.stroke(); text(left, 1232, 41, 32 * z);
}
function play(dt) {
  if (dt) { for (acc = min(acc + dt, .1); acc >= 1 / 60; acc -= 1 / 60) { g.live = true; if (!g.end) g.tick(1 / 60); } g.fxTick(dt); }
  c.save(); if (g.shake > 0) c.translate(rnd(-8, 8) * g.shake * 3, rnd(-8, 8) * g.shake * 3);
  g.def.draw(g); spots.on = false; g.fxDraw(); c.restore(); hud();
}
function curtain(k) { for (let i = -2; i < 14; i++) { const x = i * 116, w = 60 * k; c.fillStyle = i % 2 ? '#fff6f6' : '#e02c48'; c.beginPath(); c.moveTo(x + 58 - w, 0); c.lineTo(x + 58 + w, 0); c.lineTo(x - 142 + w, H); c.lineTo(x - 142 - w, H); c.fill(); } }

// --- boucle, résolution adaptative
const Q = [1080, 900, 720, 540]; let q = 0, slow = 0, prev = 0, bugs = 0;
const resize = () => { cv.height = Q[q]; cv.width = Q[q] * 16 / 9; }; resize();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000, dt = min(.1, raw); prev = now;
  if (raw < .5) { slow = clamp(slow + (raw > .024 ? 1 : -.5), 0, 90); if (slow >= 90 && q < Q.length - 1) { q++; slow = 0; resize(); } }
  const step = S.paused ? 0 : dt * (window.dbg?.speed || 1), z = cv.width / W; c.setTransform(z, 0, 0, z, 0, 0); S.t += step;
  drawScene(now / 1000, dt);
  if (S.ph === 'play' && window.dbg) for (let i = 1; i < dbg.speed; i++) if (!g.end) g.tick(1 / 60);
  try { screens[S.ph](step); bugs = 0; } catch (e) { console.error(e); resize(); if (++bugs > 20 && g && S.total) { bugs = 0; nextGame(); } return; }     // un jeu défaillant est passé, jamais bloquant
  for (let i = emotes.length; i--;) { const e = emotes[i]; e.y -= 170 * dt; if ((e.l -= dt) <= 0) emotes.splice(i, 1); else { emo(e.ch, e.x + sin(e.y / 40) * 20, e.y, 54); text(e.u.name, e.x, e.y + 44, 16, e.u.color); } }
  if ((S.tr = max(0, (S.tr || 0) - dt)) > 0) curtain((S.tr / .55) ** 1.6);
  if (S.paused) { rect(0, 0, W, H, '#120a34b0'); ribbon('PAUSE', W / 2, H / 2, 110); }
  if (lost) { rect(0, H - 50, W, 50, '#a00'); text(lost, W / 2, H - 25, 26); }
}
if (location.search.includes('debug')) window.dbg = { speed: 1, S, games, setScene, go, get g() { return g; }, get U() { return U; }, run(id) { S.queue = [games.find(d => d.id === id)]; S.total = 1; S.done = 0; nextGame(); go('count'); } };

const goBtn = document.getElementById('go');
goBtn.onclick = async () => { goBtn.remove(); try { await unlock(); } catch {} document.documentElement.requestFullscreen?.().catch(() => {}); };
await Promise.allSettled([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 20px Fredoka'), fetch('/config').then(r => r.json()).then(j => { cfg = j; })]);   // les textes mis en cache exigent les polices
go('lobby'); connect(); warm(); requestAnimationFrame(frame);
