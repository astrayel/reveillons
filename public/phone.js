import { AVATARS, avatarURL } from './avatars.js';
import { runs, emojiURL } from './icons.js';
const app = document.getElementById('app'), bar = document.getElementById('bar');
const me = JSON.parse(localStorage.me || 'null') ?? { id: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''), name: '', av: Math.random() * AVATARS.length | 0 };
let ws, editing = !me.name, dead = false, last, chef = false;
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const inp = m => send({ t: 'i', ...m });
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const rich = s => runs(s).map(q => q.e ? h('img', { className: 'ico', src: emojiURL(q.s), alt: q.s, draggable: false }) : q.s);
const T = (tag, s, props) => h(tag, props, ...rich(s));
const show = (...k) => app.replaceChildren(...k);
const center = (...k) => show(h('div', { className: 'center' }, ...k));
const buzz = ms => navigator.vibrate?.(ms);

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { if (!editing) join(true); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'buzz') buzz(m.ms);
    else if (m.t === 'joined') { if (!m.tv) render({ k: 'wait', msg: 'En attente de la TV…' }); }
    else if (m.t === 'full') { editing = true; joinPage('Partie complète (10 joueurs) — réessaie plus tard'); }
    else if (m.t === 'kicked') { editing = true; joinPage('La partie est terminée pour toi — appuie sur JOUER pour revenir'); }
    else if (m.t === 'v') render(m);
  };
  ws.onclose = e => { if (e.code === 4000) { dead = true; bar.hidden = true; return center(T('p', 'Partie ouverte dans un autre onglet'), T('button', 'Jouer ici', { onclick: () => location.reload() })); } if (!editing) center(T('p', 'Reconnexion…')); setTimeout(connect, 1000); };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !dead && ws.readyState > 1) location.reload(); });
const join = auto => { localStorage.me = JSON.stringify(me); send({ t: 'join', ...me, auto }); };

// --- profil
let blinking;
function alive(img, av) {                                  // l'avatar cligne et réagit au toucher
  clearInterval(blinking); img.src = avatarURL(av, 'ok'); if (typeof av === 'string') return; const mood = (m, ms) => { img.src = avatarURL(av, m); setTimeout(() => { if (img.isConnected) img.src = avatarURL(img.av, 'ok'); }, ms); };
  img.av = av; img.onclick = () => mood('ouch', 500); blinking = setInterval(() => img.isConnected ? mood('blink', 140) : clearInterval(blinking), 2900);
}
function joinPage(msg) {
  bar.hidden = true; let imgs = [];
  const name = h('input', { type: 'text', maxLength: 32, placeholder: 'Ton prénom', value: me.name, autocomplete: 'off' }), preview = h('img', { className: 'preview' }), label = h('b', { className: 'who' }), grid = h('div', { className: 'grid' }), tabs = h('div', { className: 'tabs' });
  const choose = av => { me.av = av; alive(preview, av); preview.classList.remove('pop'); void preview.offsetWidth; preview.classList.add('pop'); label.textContent = AVATARS[av]?.name ?? 'Ma photo'; imgs.forEach(([i, im]) => im.classList.toggle('on', i === av)); };
  const cats = [...new Set(AVATARS.map(a => a.cat))], open = cat => { [...tabs.children].forEach(t => t.classList.toggle('on', t.textContent === cat)); imgs = AVATARS.flatMap((a, i) => a.cat === cat ? [[i, h('img', { src: avatarURL(i), alt: a.name, title: a.name, loading: 'lazy', className: i === me.av ? 'on' : '', onclick: () => { buzz(10); choose(i); } })]] : []); grid.replaceChildren(...imgs.map(x => x[1])); };
  tabs.append(...cats.map(cat => h('button', { textContent: cat, onclick: () => open(cat) })));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => file.files[0] && selfie(file.files[0]).then(choose, () => alert('Photo illisible')) });
  file.setAttribute('capture', 'user');
  const go = () => { me.name = name.value.trim(); if (!me.name) return name.focus(); editing = false; center(T('p', 'Connexion…')); join(); };
  show(h('div', { className: 'page join' }, h('div', { className: 'logo' }, 'RÉVEILLON', h('span', { textContent: 'PARTY' })), msg && h('p', { className: 'note', textContent: msg }), h('div', { className: 'card' }, preview, h('div', {}, label, name, h('div', { className: 'row' }, h('label', { className: 'btn' }, ...rich('📸 Selfie'), file), T('button', '🎲 Hasard', { onclick: () => { const i = Math.random() * AVATARS.length | 0; open(AVATARS[i].cat); choose(i); } })))),
    tabs, grid, h('div', { className: 'sticky' }, T('button', 'JOUER', { className: 'main', onclick: go }))));
  open(AVATARS[me.av]?.cat ?? cats[0]); choose(me.av);
}
async function selfie(f) {
  const im = new Image(), url = URL.createObjectURL(f); im.src = url; await im.decode();
  const s = Math.min(im.naturalWidth, im.naturalHeight), k = h('canvas', { width: 200, height: 200 });
  k.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 200, 200); URL.revokeObjectURL(url);
  return k.toDataURL('image/jpeg', .75);
}

// --- vues pilotées par la TV
const REACT = ['😂', '😍', '😎', '🥳', '😜', '😇', '😈', '🤯', '😱', '😭', '😡', '🤢', '🥶', '😴', '💩', '👻', '👍', '👎', '👏', '❤️', '🔥', '🎉', '🎅', '👑'];
const emos = () => h('div', { className: 'emos' }, ...REACT.map(e => T('button', e, { onclick: () => send({ t: 'emo', e }) })));
const ready = s => h('button', { className: 'main', textContent: s, onclick: e => { e.target.disabled = true; e.target.replaceChildren(...rich('✅ Prêt')); buzz(20); send({ t: 'ready' }); } });
const cmd = (c, o) => send({ t: 'cmd', c, ...o });
function render(m) {
  if (editing) return;
  last = m; if ('host' in m) chef = m.host; if (m.color) document.documentElement.style.setProperty('--me', m.color);
  const inGame = m.k !== 'lobby';
  bar.hidden = false; bar.replaceChildren(h('img', { src: avatarURL(me.av) }), h('b', { textContent: me.name, className: me.name.length > 14 ? 'long' : '' }),
    ...(chef && inGame ? [T('button', '⏯', { title: 'Pause', onclick: () => cmd('pause') }), T('button', '⏭', { title: 'Passer', onclick: () => confirm('Passer ce jeu ?') && cmd('skip') }), T('button', '⏹', { title: 'Arrêter', className: 'warn', onclick: () => confirm('Arrêter la partie ?') && cmd('quit') })] : []),
    ...(inGame ? [] : [T('button', '✏️', { onclick: () => { editing = true; joinPage(); } })]));
  if (m.k === 'lobby') lobby(m);
  else if (m.k === 'spot') { pad(m.pad); app.prepend(h('div', { className: 'spot' }, h('b', { textContent: m.team ? `Équipe ${m.team}` : m.col ? `Tu es en ${m.col.toUpperCase()}` : 'À toi de jouer' }), 'Voici tes commandes. Tu y es ?')); app.append(h('div', { className: 'spot' }, ready('PRÊT, ON JOUE !'))); }
  else if (m.k === 'intro') center(h('div', { className: 'big' }, ...rich(m.icon)), T('h1', m.name), T('p', m.rule), ready('J’AI COMPRIS !'));
  else if (m.k === 'pad') pad(m.pad);
  else center(T('h1', m.msg), m.emo && emos());
}
function free(max) {                                       // nombre de jeux au choix
  const f = h('input', { type: 'number', inputMode: 'numeric', min: 1, max, value: Math.min(max, +localStorage.nb || 20) }), val = () => Math.max(1, Math.min(max, Math.round(+f.value) || 1)), step = d => T('button', d > 0 ? '+' : '−', { onclick: () => { f.value = Math.max(1, Math.min(max, val() + d)); } });
  f.onchange = () => { f.value = val(); }; f.onfocus = () => f.select();
  return h('form', { className: 'free', onsubmit: e => { e.preventDefault(); localStorage.nb = f.value = val(); cmd('start', { n: val() }); } }, h('div', { className: 'row' }, step(-1), f, step(1)), h('button', { className: 'main', textContent: `Lancer ce nombre de jeux (max ${max})` }));
}
function lobby(m) {
  if (!m.host) return center(T('h1', 'Tu es dans la partie !'), T('p', 'Le chef 👑 lance le jeu.'), emos());
  const sel = new Set(), btn = h('button', { className: 'main', style: 'width:100%', hidden: true, onclick: () => cmd('start', { list: [...sel] }) });
  const chips = m.games.map(g => { const b = T('button', `${g.icon} ${g.name}`, { className: 'chip', onclick: () => { b.classList.toggle('on', !sel.delete(g.id) && !!sel.add(g.id)); btn.hidden = !sel.size; btn.textContent = `Lancer la sélection (${sel.size})`; } }); b.cat = g.cat; return b; });
  show(h('div', { className: 'page' }, T('h1', `👑 Tu es le chef — ${m.n} joueur${m.n > 1 ? 's' : ''}`), T('h2', 'Tournoi surprise'),
    h('div', { className: 'row' }, ...[5, 10, 15, 25].map(n => h('button', { className: 'main', textContent: n + ' jeux', onclick: () => cmd('start', { n }) }))), free(m.games.length), emos(),
    ...[...new Set(m.games.map(g => g.cat))].flatMap(cat => [T('h2', cat), h('div', { className: 'row' }, ...chips.filter(b => b.cat === cat).map(b => (b.style.flexGrow = 0, b)))]),
    T('h2', 'Retirer un joueur'), h('div', { className: 'row' }, ...m.players.filter(p => p.id !== me.id).map(p => h('button', { className: 'chip warn', textContent: p.name, onclick: () => confirm(`Retirer ${p.name} ?`) && cmd('kick', { id: p.id }) }))),
    T('button', '🔄 Réinitialiser : faire quitter tout le monde', { className: 'warn', onclick: () => confirm('Faire quitter tous les joueurs et effacer les scores ?') && cmd('reset') }),
    h('div', { className: 'sticky' }, btn)));
}

// --- manettes : déplacement toujours à gauche (en haut), actions toujours à droite (en bas), mêmes couleurs partout
const KEYS = ['#1fae5c', '#2e7fe8', '#f07800'], ARROW = { '◀': 'L', '▶': 'R' };
const hold = (e, down, move, up) => {
  let id = null;
  e.onpointerdown = ev => { if (id !== null) return; ev.preventDefault(); id = ev.pointerId; e.setPointerCapture(id); down?.(ev); };
  e.onpointermove = ev => ev.pointerId === id && move?.(ev);
  e.onpointerup = e.onpointercancel = ev => { if (ev.pointerId === id) { id = null; up?.(ev); } };
  return e;
};
const key = (label, code, color) => { const b = h('div', { className: 'key' }, ...rich(label)); if (color) b.style.setProperty('--k', color); return hold(b, () => { b.classList.add('on'); buzz(12); inp({ d: code }); }, null, () => { b.classList.remove('on'); inp({ u: code }); }); };
const arrow = (d, code = d) => { const e = key('', code, '#4a5ae0'); e.classList.add('arrow', d); e.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 12 92 60H67V88H33V60H8Z"/></svg>'; return e; };
// au plus un envoi par 25 ms, mais la dernière position part toujours (doigt vif puis immobile)
const throttle = f => { let t = 0, q; return (force, ...a) => { clearTimeout(q); const go = () => { t = performance.now(); f(...a); }, w = t + 25 - performance.now(); if (force || w <= 0) go(); else q = setTimeout(go, w); }; };
function zone(label, draw) { const cv = h('canvas'), z = h('div', { className: 'zone' }, cv, h('small', { textContent: label })); z.paint = o => { const b = z.getBoundingClientRect(); if (cv.width !== (b.width | 0)) { cv.width = b.width; cv.height = b.height; } const k = cv.getContext('2d'); k.clearRect(0, 0, cv.width, cv.height); if (o) draw(k, o); }; z.at = ev => { const b = z.getBoundingClientRect(); return [ev.clientX - b.x, ev.clientY - b.y, b]; }; return z; }
const dot = (k, x, y, r, col) => { k.fillStyle = col; k.beginPath(); k.arc(x, y, r, 0, 7); k.fill(); if (r > 20 && col[0] === '#' && col.length < 8 && col !== '#fff3') { const g = k.createRadialGradient(x - r * .3, y - r * .4, 0, x, y, r); g.addColorStop(0, '#ffffffcc'); g.addColorStop(.5, '#ffffff00'); g.addColorStop(1, '#14063066'); k.fillStyle = g; k.fill(); } };
function stick() {
  let o; const R = 62, tx = throttle((x, y) => inp({ s: [+x.toFixed(2), +y.toFixed(2)] }));
  const z = zone('Joystick : pose le pouce et glisse', (k, [x, y]) => { dot(k, ...o, R + 14, '#fff3'); dot(k, x, y, 36, '#ffd54a'); });
  const mv = (ev, f) => { const [x, y] = z.at(ev); let dx = x - o[0], dy = y - o[1]; const d = Math.hypot(dx, dy) || 1, s = Math.min(1, R / d); dx *= s; dy *= s; tx(f, dx / R, dy / R); z.paint([o[0] + dx, o[1] + dy]); };
  return hold(z, ev => { const [x, y] = z.at(ev); o = [x, y]; mv(ev, 1); }, mv, () => { tx(1, 0, 0); z.paint(); });
}
function fling() {
  let o, v; const tx = throttle((k, x, y) => inp({ [k]: [+x.toFixed(3), +y.toFixed(3)] }));
  const z = zone('Glisse vers la cible puis relâche — longueur = puissance', (k, [x, y]) => { k.strokeStyle = '#fff'; k.lineWidth = 10; k.lineCap = 'round'; k.beginPath(); k.moveTo(...o); k.lineTo(x, y); k.stroke(); dot(k, ...o, 16, '#fff8'); dot(k, x, y, 26, '#ffd54a'); });
  const mv = ev => { const [x, y, b] = z.at(ev), R = Math.min(b.width, b.height) * .6; let dx = (x - o[0]) / R, dy = (y - o[1]) / R; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } v = [dx, dy]; tx(0, 'm', dx, dy); z.paint([o[0] + dx * R, o[1] + dy * R]); };
  return hold(z, ev => { const [x, y] = z.at(ev); o = [x, y]; v = [0, 0]; }, mv, () => { if (Math.hypot(...v) > .08) { tx(1, 'f', ...v); buzz(20); } z.paint(); });
}
function touch() {
  let pts = []; const tx = throttle((x, y, p) => inp({ m: [x, y], p }));
  const z = zone('Dessine ici, sans lever le doigt', (k, p) => { k.strokeStyle = '#ffd54a'; k.lineWidth = 10; k.lineJoin = k.lineCap = 'round'; k.beginPath(); p.forEach(q => k.lineTo(...q)); k.stroke(); });
  const mv = (ev, ph) => { const [x, y, b] = z.at(ev), s = Math.min(b.width, b.height) / 2; pts.push([x, y]); tx(ph, (x - b.width / 2) / s, (y - b.height / 2) / s, ph || 1); z.paint(pts); };
  return hold(z, ev => { pts = []; mv(ev, 'start'); }, ev => mv(ev), ev => mv(ev, 'end'));
}
function pad(p) {
  if (p.wait) return center(T('h1', p.wait));
  if (p.opts) {
    const box = h('div', { className: 'opts', style: `grid-template-columns:repeat(${p.cols || 2},1fr)` }), col = ['#ff4757', '#2e9bff', '#1fae5c', '#e0a500', '#a44fd6', '#f07800', '#0fa9c9', '#e8559f'];
    p.opts.forEach((o, i) => { const b = h('div', { className: 'key' }, ...rich(o)); b.style.setProperty('--k', p.colors?.[i] || col[i % 8]); if (p.opts.length > 6 || String(o).length > 10) b.style.fontSize = 'clamp(16px,5vw,30px)'; hold(b, () => { if (p.once && box.classList.contains('done')) return; buzz(15); inp({ c: i }); if (p.once) { box.classList.add('done'); b.classList.add('pick'); } else b.classList.add('on'); }, null, () => b.classList.remove('on')); box.append(b); });
    return show(h('div', { className: 'pad' }, box));
  }
  if (p.slider) {
    const { min, max, step = 1, unit = '' } = p.slider, out = h('div', { className: 'big' }), r = h('input', { type: 'range', min, max, step, value: (min + max) / 2 }), upd = () => { out.textContent = r.value + unit; inp({ n: +r.value }); };
    r.oninput = upd; const nudge = s => T('button', s > 0 ? '+' : '−', { style: 'font-size:34px;min-width:80px', onclick: () => { r.value = +r.value + s * step; upd(); } });
    center(out, r, h('div', { className: 'row' }, nudge(-1), nudge(1)), T('p', 'La dernière valeur affichée est prise en compte')); return upd();
  }
  const btns = p.btns && h('div', { className: 'btns' + (p.stick || p.dpad ? '' : ' h') }, ...p.btns.map((b, i) => ARROW[b] ? arrow(ARROW[b], i) : key(b, i, p.colors?.[i] || KEYS[i])));
  const dp = p.dpad && h('div', { className: 'dpad' }, ...['U', 'L', 'R', 'D'].map(k => arrow(k)));
  show(h('div', { className: 'pad' + (btns && p.stick ? ' mix' : btns && dp ? ' arrows' : '') }, p.stick && stick(), dp, p.fling && fling(), p.touch && touch(), btns));
}
if (editing) joinPage(); else center(T('p', 'Connexion…'));
connect();
