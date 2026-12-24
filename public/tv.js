// Orchestrateur TV : salon -> consigne -> 3-2-1 -> jeu -> résultats -> podium.
import { W, H, TOP, TAU, cv, c, COLORS, games, Round, rect, circ, text, emo, face, rnd, pick, shuffle, clamp, sin, cos, floor, min, max, range, round, line } from './engine.js';
import { avatarURL } from './avatars.js';
import { unlock, snd, music } from './audio.js';
import './games/arena.js'; import './games/adresse.js'; import './games/arcade.js'; import './games/tete.js';

const PTS = [10, 8, 6, 5, 4, 3, 2, 1], INTRO = 14, SHOW = 7;
const store = JSON.parse(localStorage.mj || '{}');
const S = { ph: 'lobby', t: 0, queue: [], total: 0, seen: store.seen || [], paused: false };
let saved = Date.now() - (store.at || 0) < 6 * 3600e3 ? store.scores || {} : {};
const save = () => { localStorage.mj = JSON.stringify({ seen: S.seen, at: Date.now(), scores: Object.fromEntries(U.map(u => [u.id, u.score])) }); };
let U = [], g = null, ws, cfg = {}, lost = false;
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const host = () => U.find(u => u.on);
const joinURL = () => cfg.url || location.origin + '/';

// --- joueurs
function faceSprite(u) {
  const s = u.face ??= Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), k = s.getContext('2d'), im = new Image();
  const paint = () => { k.clearRect(0, 0, 160, 160); k.save(); k.beginPath(); k.arc(80, 80, 70, 0, TAU); k.fillStyle = u.color; k.fill(); k.clip(); if (im.naturalWidth) k.drawImage(im, 10, 10, 140, 140); k.restore(); k.lineWidth = 9; k.strokeStyle = u.color; k.stroke(); k.beginPath(); k.arc(80, 80, 75, 0, TAU); k.lineWidth = 3; k.strokeStyle = '#fff'; k.stroke(); };
  paint(); im.onload = paint; im.src = avatarURL(u.av);
}
function roster(list) {
  U = list.map(p => {
    let u = U.find(x => x.id === p.id);
    if (!u) {
      u = { id: p.id, score: saved[p.id] ?? (S.total && U.length ? min(...U.map(x => x.score)) : 0) };
      const slot = range(8).find(i => !U.some(x => x.slot === i) && !list.some(q => q !== p && q.slot === i)); p.slot = u.slot = slot; u.color = COLORS[slot]; snd('win');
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
  if ((S.ph === 'count' || S.ph === 'play') && p) return p.alive ? send({ ...base, k: 'pad', pad: p.pad || d.pad }) : send({ ...base, k: 'wait', msg: 'Éliminé !', emo: 1 });
  send({ ...base, k: 'wait', msg: p || !g ? 'Regarde la TV 👀' : 'Tu entres au prochain jeu !', emo: 1 });
}

// --- déroulé
function go(ph) { S.ph = ph; S.t = 0; if (ph === 'lobby' || ph === 'podium') music('carol', floor(rnd(3))); U.forEach(view); }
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
  g = new Round(def, U.filter(u => u.on).length ? U.filter(u => u.on) : U, send); S.ready = new Set(); makeBg(def);
  music('game', def.idx); go('intro');
}
function finish() {
  const x2 = S.total > 1 && S.done === S.total ? 2 : 1, rk = g.rank();
  S.res = rk.map(r => { const old = r.p.u.score, pts = (g.def.teams ? (r.rank === 1 ? 10 : 4) : PTS[r.rank - 1]) * x2; r.p.u.score += pts; return { ...r, pts, old }; });
  save(); snd('win'); go('res');
}
function cmd(m) {
  if (m.c === 'start' && (S.ph === 'lobby' || S.ph === 'podium')) start(m);
  else if (m.c === 'pause') S.paused = !S.paused;
  else if (m.c === 'skip' && S.total) { S.paused = false; if (S.ph === 'intro') S.t = INTRO; else if (S.ph === 'res') S.t = SHOW; else if (S.ph !== 'lobby' && S.ph !== 'podium') nextGame(); }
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

// --- décors
let bg; const flakes = range(70).map(() => ({ x: rnd(W), y: rnd(H), s: rnd(2, 6), v: rnd(20, 70) })), emotes = [];
function makeBg({ bg: [a, b] = [230, 280], idx = 0 }) {
  bg ??= Object.assign(document.createElement('canvas'), { width: W, height: H }); const k = bg.getContext('2d'), gr = k.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, `hsl(${a} 80% 45%)`); gr.addColorStop(1, `hsl(${b} 80% 34%)`); k.fillStyle = gr; k.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const x = rnd(W), y = rnd(H), r = rnd(12, 90); k.fillStyle = `hsl(${i % 2 ? a : b} 90% ${i % 3 ? 62 : 22}% / .16)`; k.save(); k.translate(x, y); k.rotate(rnd(TAU)); k.beginPath();
    [() => k.arc(0, 0, r, 0, TAU), () => k.rect(-r, -r, 2 * r, 2 * r), () => { for (let j = 0; j < 10; j++) k.lineTo(cos(j * TAU / 10) * (j % 2 ? r : r / 2), sin(j * TAU / 10) * (j % 2 ? r : r / 2)); }, () => k.rect(-r * 4, -r / 4, r * 8, r / 2), () => { k.moveTo(0, -r); k.lineTo(r, r); k.lineTo(-r, r); }][idx % 5](); k.fill(); k.restore();
  }
}
function snow(dt) { for (const f of flakes) { f.y += f.v * dt; if (f.y > H) f.y = -5; circ(f.x + sin(f.y / 40) * 12, f.y, f.s, '#fffb'); } }

// --- écrans
const qr = {}; const qrImg = (k, src) => { if (!qr[k]) { qr[k] = new Image(); qr[k].src = src; } return qr[k]; };
function drawQR(k, src, x, y, s, label) { rect(x - 10, y - 10, s + 20, s + 20, '#fff', 14); const im = qrImg(k, src); if (im.naturalWidth) { c.imageSmoothingEnabled = false; c.drawImage(im, x, y, s, s); c.imageSmoothingEnabled = true; } text(label, x + s / 2, y + s + 34, 22, '#fff', 'center', s + 120); }
const screens = {
  lobby(dt) {
    snow(dt); text('🎄 RÉVEILLON PARTY 🎄', W / 2, 62, 58, '#ffd54a');
    const url = joinURL(); drawQR('join', '/qr?d=' + encodeURIComponent(url), 90, 130, 320, url.replace(/^https?:\/\/|\/$/g, ''));
    if (/localhost|127\.0\.0\.1/.test(url)) text('⚠ Ouvrez cette page via l’IP LAN du serveur', 250, 514, 20, '#ff8');
    if (cfg.ssid) drawQR('wifi', '/qr?wifi', 192, 545, 115, 'Wi-Fi ' + cfg.ssid);
    range(8).forEach(i => { const x = 570 + i % 4 * 175, y = 240 + floor(i / 4) * 200, u = U[i]; if (u) { face({ u, name: u.name, color: u.color }, x, y + sin(S.t * 3 + i) * 6, 58, { a: u.on ? 1 : .4, name: false }); text(u.name, x, y + 88, 24, u.color); if (u === host()) emo('👑', x, y - 78, 40); } else { circ(x, y, 56, '#ffffff18', '#fff5'); text('+', x, y, 50, '#fff8'); } });
    text(U.length ? `${host()?.name ?? '…'} lance la partie depuis son téléphone` : 'Scannez le QR code pour jouer', 830, 580, 30);
    text(`${games.length} jeux · 8 joueurs max`, 830, 630, 24, '#cdf');
  },
  intro() {
    const { def } = g, z = 1 + .06 * sin(S.t * 4);
    text(S.total > 1 ? `Jeu ${S.done} / ${S.total}${S.done === S.total ? ' — POINTS DOUBLÉS !' : ''}` : 'Partie libre', W / 2, 60, 30, '#ffe27a');
    emo(def.icon, W / 2, 210, 170 * z); text(def.name, W / 2, 350, 72, '#fff', 'center', W - 80);
    wrap(def.rule, W / 2, 430, 32, 1050); text('🎮 ' + padHelp(def.pad), W / 2, 540, 26, '#cff', 'center', W - 80);
    if (def.teams) g.P.forEach(p => text(p.team ? 'BLEU' : 'ROUGE', W / 2 + (p.i - (g.N - 1) / 2) * 130, 590, 18, p.tint));
    g.P.forEach(p => { const x = W / 2 + (p.i - (g.N - 1) / 2) * 130; face(p, x, 632, 30); if (S.ready.has(p.id)) emo('✅', x + 26, 608, 26); });
    rect(0, H - 8, W * (1 - S.t / INTRO), 8, '#ffd54a');
    if (S.t > INTRO || S.t > 2 && g.P.every(p => S.ready.has(p.id) || !p.u.on)) go('count');
  },
  count() { play(0); const n = 3 - floor(S.t); if (n > 0) { const f = S.t % 1; c.globalAlpha = 1 - f * .7; text(n, W / 2, H / 2, 260 - f * 120, '#ffd54a'); c.globalAlpha = 1; } if (S.n !== n) { S.n = n; snd(n ? 'tick' : 'go'); } if (n <= 0) { S.ph = 'play'; S.t = 0; } },
  play(dt) { play(dt); if (g.end) go('over'); },
  over(dt) { play(0); g.fxTick(dt); text('TERMINÉ !', W / 2, H / 2, 130 * min(1, S.t * 4), '#ffd54a'); if (S.t > 1.6) finish(); },
  res() {
    text(g.def.icon + ' ' + g.def.name, W / 2, 50, 40, '#ffe27a'); text('Cette manche', 330, 108, 28); text('Classement général', 950, 108, 28);
    const h = 72, k = clamp((S.t - 1.5) / 1.2, 0, 1), col = (rows, x, w) => rows.forEach((r, i) => { const y = 135 + i * h, a = clamp(S.t * 4 - i * .4, 0, 1); c.globalAlpha = a; rect(x, y, w, h - 8, '#0006', 16); rect(x, y, 8, h - 8, r.p.color, 4); text(r.rank < 4 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank, x + 42, y + 32, 30); face(r.p, x + 104, y + 32, 25, { name: false, a }); c.globalAlpha = a; text(r.p.name, x + 146, y + 32, 27, r.p.color, 'left', w - 290); text(r.v, x + w - 20, y + 32, 28, '#fff', 'right'); c.globalAlpha = 1; });
    col(S.res.map(r => ({ ...r, v: '+' + r.pts })), 60, 540);
    const tot = S.res.map(r => ({ p: r.p, s: round(r.old + r.pts * k) })).sort((a, b) => b.s - a.s); tot.forEach(r => { r.rank = 1 + tot.filter(o => o.s > r.s).length; r.v = r.s; }); col(tot, 680, 540);
    if (S.t > SHOW) nextGame();
  },
  podium(dt) {
    snow(dt); text('🏆 CLASSEMENT FINAL 🏆', W / 2, 60, 54, '#ffd54a');
    const s = [...U].sort((a, b) => b.score - a.score);
    if (rnd() < .15) { fw.burst(rnd(100, W - 100), rnd(80, 330), pick(COLORS), 30, 420); } fw.fxTick(dt); fw.fxDraw();
    [[1, 340, 200, '#c9d3e0'], [0, 640, 280, '#ffd54a'], [2, 940, 140, '#e39a5b']].forEach(([i, x, h, col]) => { const u = s[i]; if (!u) return; const y = 600 - h * min(1, S.t); rect(x - 130, y, 260, 640 - y, col, 14); text(i + 1, x, y + 50, 64); face({ u, name: '', color: u.color }, x, y - 74 + (i ? 0 : -abs8(S.t)), 62, { name: false }); if (!i) emo('👑', x, y - 160 - abs8(S.t), 54); text(u.name, x, y + 100, 28, '#fff', 'center', 240); text(u.score + ' pts', x, y + 132, 24); });
    s.slice(3).forEach((u, i, r) => { const x = W / 2 + (i - (r.length - 1) / 2) * 200; face({ u, name: '', color: u.color }, x - 60, 682, 24, { name: false }); text(`${i + 4}. ${u.name} ${u.score}`, x - 28, 682, 20, '#fff', 'left', 130); });
  },
};
const abs8 = t => Math.abs(sin(t * 4)) * 22;
const fw = Object.assign(Object.create(Round.prototype), { fx: [] });
function wrap(s, x, y, size, w) { c.font = `800 ${size}px sans-serif`; let l = ''; for (const word of s.split(' ')) { if (c.measureText(l + word).width > w) { text(l, x, y, size); y += size * 1.25; l = ''; } l += word + ' '; } text(l, x, y, size); }
const padHelp = p => [p.stick && 'Joystick', p.dpad && 'Flèches', p.fling && 'Glisse le doigt dans la direction du tir, puis relâche', p.touch && 'Dessine avec le doigt', p.slider && 'Curseur', p.opts && 'Choisis sur le téléphone', p.wait && 'Réponds sur le téléphone', p.btns && 'Bouton' + (p.btns.length > 1 ? 's ' : ' ') + p.btns.join(' / ')].filter(Boolean).join('  +  ');

let acc = 0;
function play(dt) {
  const { def } = g;
  if (dt) { for (acc = min(acc + dt, .1); acc >= 1 / 60; acc -= 1 / 60) { g.live = true; if (!g.end) g.tick(1 / 60); } g.fxTick(dt); }
  c.save(); if (g.shake > 0) c.translate(rnd(-8, 8) * g.shake * 3, rnd(-8, 8) * g.shake * 3);
  def.draw(g); g.fxDraw(); c.restore();
  // bandeau joueurs + chrono
  rect(0, 0, W, TOP - 6, '#0a0c24');
  const w = min(200, 1160 / g.N), left = Math.ceil(g.T - g.t);
  g.P.forEach((p, i) => {
    const x = 16 + i * w, a = p.alive ? 1 : .35, v = def.hud ? def.hud(p, g) : p.lives || def.lives ? '♥'.repeat(max(0, p.lives)) || '✖' : def.mode === 'last' ? p.alive ? '' : '✖' : round(p.score);
    c.globalAlpha = a; rect(x, 6, w - 8, 60, (p.tint || p.color) + '55', 12); c.globalAlpha = 1; face(p, x + 30, 36, 22, { name: false, a }); text(p.name, x + 58, 24, 16, p.color, 'left', w - 72); text(v, x + 58, 47, 21, '#fff', 'left', w - 72);
    if (g.ph === 'ask' && p.c !== undefined) emo('✅', x + 46, 54, 20);
  });
  if (left <= 5 && left !== g.left && left > 0 && S.ph === 'play') snd('tick'); g.left = left;
  circ(1226, 37, 31, left <= 5 ? '#e22' : '#24306e', '#fff', 3); text(left, 1226, 38, 28);
}

// --- boucle, résolution adaptative
const Q = [1080, 900, 720, 540]; let q = 0, slow = 0, prev = 0;
const resize = () => { cv.height = Q[q]; cv.width = Q[q] * 16 / 9; }; resize();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000, dt = min(.1, raw); prev = now;
  if (raw < .5) { slow = clamp(slow + (raw > .024 ? 1 : -.5), 0, 90); if (slow >= 90 && q < Q.length - 1) { q++; slow = 0; resize(); } }
  const step = S.paused ? 0 : dt * (window.dbg?.speed || 1), z = cv.width / W; c.setTransform(z, 0, 0, z, 0, 0); S.t += step;
  if (bg) c.drawImage(bg, 0, 0, W, H);
  if (S.ph === 'play' && window.dbg) for (let i = 1; i < dbg.speed; i++) if (!g.end) g.tick(1 / 60);
  screens[S.ph](step);
  for (let i = emotes.length; i--;) { const e = emotes[i]; e.y -= 170 * dt; if ((e.l -= dt) <= 0) emotes.splice(i, 1); else { emo(e.ch, e.x + sin(e.y / 40) * 20, e.y, 54); text(e.u.name, e.x, e.y + 44, 16, e.u.color); } }
  if (S.paused) { rect(0, 0, W, H, '#000a'); text('⏸ PAUSE', W / 2, H / 2, 110); }
  if (lost) { rect(0, H - 50, W, 50, '#a00'); text(lost, W / 2, H - 25, 26); }
}
if (location.search.includes('debug')) window.dbg = { speed: 1, S, games, get g() { return g; }, get U() { return U; }, run(id) { S.queue = [games.find(d => d.id === id)]; S.total = 1; S.done = 0; nextGame(); go('count'); } };

fetch('/config').then(r => r.json()).then(j => { cfg = j; });
makeBg({ bg: [225, 285], idx: 2 }); connect(); requestAnimationFrame(frame);
const goBtn = document.getElementById('go');
goBtn.onclick = async () => { goBtn.remove(); try { await unlock(); } catch {} if (S.ph === 'lobby') music('carol', 0); document.documentElement.requestFullscreen?.().catch(() => {}); };
