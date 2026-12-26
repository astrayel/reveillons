// Boîte à outils commune : dessin, physique, manche (Round), registre des jeux.
import { snd } from './audio.js';
import { PROPS } from './img/index.js';
import { emojiURL, runs } from './icons.js';
export const W = 1280, H = 720, TOP = 80, TAU = Math.PI * 2, SS = 1.5;          // SS : densité des images précalculées (1080p)
export const cv = document.getElementById('c');
const main = cv.getContext('2d', { alpha: false });
export let c = main;                                                             // contexte courant (voir still)
export const COLORS = ['#ff4757', '#2e9bff', '#2ed573', '#ffc312', '#c56cf0', '#ff8c1a', '#18dcff', '#ff7ac6', '#f2f5ff', '#c98d5e'];
export const KEYS = ['#1fae5c', '#2e7fe8', '#f07800'];                             // boutons d'action : toujours vert, puis bleu, puis orange
export const COLNAMES = ['rouge', 'bleu', 'vert', 'jaune', 'violet', 'orange', 'cyan', 'rose', 'blanc', 'marron'];

export const { hypot, sin, cos, atan2, sign, abs, min, max, floor, round, PI, sqrt } = Math;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const int = (a, b) => floor(rnd(a, b + 1));
export const pick = a => a[floor(rnd(a.length))];
export const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = floor(rnd(i--)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => hypot(a.x - b.x, a.y - b.y) || .01;
export const range = n => Array.from({ length: n }, (_, i) => i);
export const angDiff = (a, b) => atan2(sin(a - b), cos(a - b));

// --- dessin : tout volume opaque est une image précalculée (dégradé, reflet, ombre) gardée en cache
class LRU extends Map {
  constructor(n) { super(); this.n = n; }
  use(k, make) { let v = this.get(k); if (v) { this.delete(k); this.set(k, v); return v; } v = make(); if (v) { this.set(k, v); if (this.size > this.n) this.delete(this.keys().next().value); } return v; }
}
export const cache = new LRU(420), texts = new LRU(360);
let missing = false;                                                             // une image n'était pas encore chargée
export function bake(w, h, draw, s = SS) { const o = document.createElement('canvas'); o.width = Math.ceil(w * s); o.height = Math.ceil(h * s); const k = o.getContext('2d'); k.scale(s, s); draw(k); return o; }
/** Exécute draw avec toutes les primitives ci-dessous redirigées vers une image hors écran. */
export const paint = (w, h, draw, x = 0, y = 0) => bake(w, h, k => { const o = c; k.translate(-x, -y); c = k; try { draw(k); } finally { c = o; } });
/** Dessine une fois pour toutes un décor de manche (mêmes coordonnées que l'écran), puis le recopie. */
export function still(g, key, draw, x = 0, y = TOP, w = W, h = H - TOP) {
  const all = g.stills ??= {}; let o = all[key];
  if (!o) { missing = false; o = paint(w, h, draw, x, y); if (!missing) all[key] = o; }
  c.drawImage(o, x, y, w, h);
}
const opaque = col => col && (col[0] !== '#' || col.length === 4 || col.length === 7);
export const grad = (k, x0, y0, x1, y1, ...st) => { const g = k.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, v]) => g.addColorStop(p, v)); return g; };
// matières rendues : couleur « @bois »
const tile = (col, r, w, h) => bake(w + 12, h + 14, k => {
  const path = (x, y, a, b, q) => { k.beginPath(); k.roundRect(x, y, max(0, a), max(0, b), max(0, min(q, a / 2, b / 2))); };
  k.save(); k.shadowColor = '#0a042866'; k.shadowBlur = 7 * SS; k.shadowOffsetY = 4 * SS; path(6, 5, w, h, r); k.fillStyle = ink(col); k.fill(); k.restore();
  k.save(); path(6, 5, w, h, r); k.clip(); const lip = min(7, h * .14);
  k.fillStyle = grad(k, 0, 5, 0, 5 + h, [0, '#ffffff5c'], [min(.5, 60 / h), '#ffffff12'], [.55, '#ffffff00'], [1, '#12063040']); k.fillRect(0, 0, w + 12, h + 14);
  k.fillStyle = '#12063038'; k.beginPath(); k.rect(0, 0, w + 12, h + 14); k.roundRect(6, 5 - r, w, h + r - lip, r); k.fill('evenodd');
  if (h > 16 && w > 16) { k.fillStyle = '#ffffff66'; path(6 + max(4, r * .5), 7.5, w - max(8, r), min(5, h * .1), 3); k.fill(); }
  k.restore();
});
export function rect(x, y, w, h, col, r = 0) {
  if (!(w >= .5 && h >= .5)) return;
  const tex = col[0] === '@'; if (tex) r ||= 1;
  if (!r || !opaque(col) || h < 7 || h > 560 && !tex) { c.fillStyle = col; if (!r) return c.fillRect(x, y, w, h); c.beginPath(); c.roundRect(x, y, w, h, r); return c.fill(); }
  if (tex && !img(`/img/bg/t_${col.slice(1)}.webp`).complete) return void (missing = true); h = round(h); r = min(r, h / 2, w / 2); const cap = Math.ceil(r) + 8, thin = tex || w < cap * 2 + 4 || w <= 80, tw = thin ? max(1, round(w)) : cap * 2 + 4, o = cache.use(`${col}|${round(r)}|${h}|${tw}`, () => tile(col, r, tw, h));
  if (thin) return c.drawImage(o, x - 6, y - 5, w + 12, h + 14);
  const s = (cap + 6) * SS, H2 = o.height, d = cap + 6;                          // trois tranches : bords intacts, centre étiré
  c.drawImage(o, d * SS, 0, 4 * SS, H2, x - 6 + d - .4, y - 5, w + 12 - 2 * d + .8, h + 14); c.drawImage(o, 0, 0, s, H2, x - 6, y - 5, d, h + 14); c.drawImage(o, o.width - s, 0, s, H2, x + w + 6 - d, y - 5, d, h + 14);
}
export const outline = (x, y, w, h, r, col, lw = 5) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
const ball = (col, q) => bake(q, q, k => {
  const r = q / 2, g = (x, y, r0, r1, a, b) => { const o = k.createRadialGradient(q * x, q * y, q * r0, q * x, q * y, q * r1); o.addColorStop(0, a); o.addColorStop(1, b); k.fillStyle = o; k.fillRect(0, 0, q, q); };
  k.beginPath(); k.arc(r, r, r - .5, 0, TAU); k.clip(); k.fillStyle = col; k.fillRect(0, 0, q, q); g(.38, .32, .3, .72, '#14063000', '#1406306e'); g(.34, .27, 0, .42, '#ffffff9c', '#ffffff00');
  k.fillStyle = '#ffffffb8'; k.beginPath(); k.ellipse(q * .33, q * .22, q * .13, q * .07, -.55, 0, TAU); k.fill();
}, 1);
/** '@matière' -> motif répété (en miroir, donc sans couture) ; sinon la couleur telle quelle. */
export const ink = col => {
  if (col?.[0] !== '@') return col; const i = img(`/img/bg/t_${col.slice(1)}.webp`); if (!i.complete || !i.naturalWidth) { missing = true; return '#c8d8f0'; }
  const t = cache.use('t' + col, () => bake(1024, 1024, k => { for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { k.save(); k.translate(512, 512); k.scale(x ? -1 : 1, y ? -1 : 1); k.drawImage(i, -512, -512, 512, 512); k.restore(); } }, 1)), p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix([.6, 0, 0, .6, 0, 0])); return p;
};
export function oval(x, y, rx, ry, col) {
  if (opaque(col) && rx <= 120 && rx >= 3) { const q = rx < 14 ? 48 : rx < 40 ? 128 : 384; c.drawImage(cache.use(`o${col}|${q}`, () => ball(col, q)), x - rx, y - ry, rx * 2, ry * 2); } else { c.beginPath(); c.ellipse(x, y, max(0, rx), max(0, ry), 0, 0, TAU); c.fillStyle = ink(col); c.fill(); }
}
export function circ(x, y, r, col, stroke, lw = 3) { if (r <= 0) return; if (col) oval(x, y, r, r, col); if (stroke) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
const trace = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); };
export function line(pts, col, lw = 4, close) {                                  // au-delà de 8 px : tube en relief
  c.lineCap = c.lineJoin = 'round'; const s = (k, w, dy) => { c.save(); c.translate(0, dy); trace(pts, close); c.strokeStyle = k; c.lineWidth = w; c.stroke(); c.restore(); };
  const vol = lw >= 8 && lw < 40 && opaque(col); if (vol) s('#12063066', lw + 3, 2); s(col, lw, 0); if (vol) s('#ffffff70', lw * .26, -lw * .22);
}
export const poly = (pts, col) => { trace(pts, true); c.fillStyle = ink(col); c.fill(); if (opaque(col)) { c.strokeStyle = '#ffffff4d'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); } };

// objets 3D
const imgs = new Map();
export function img(u) { let i = imgs.get(u); if (!i) { i = new Image(); i.src = u; imgs.set(u, i); } return i; }
export const load = ch => { const u = emojiURL(ch); return u && img(u); };
/** Télécharge en tâche de fond toutes les matières et tous les objets, un par un. */
export async function warm() { for (const u of ['bois', 'feutre', 'neige', 'glace', 'brique', 'haie', 'metal', 'pierre'].map(t => `/img/bg/t_${t}.webp`).concat([...PROPS].map(p => `/img/props/${p}.webp`))) { const i = img(u); if (!i.complete) await new Promise(ok => { i.addEventListener('load', ok); i.addEventListener('error', ok); }); } }
export const shrink = (i, w, h) => bake(w, h, k => { k.imageSmoothingQuality = 'high'; k.drawImage(i, 0, 0, w, h); }, 1);
const emoji = (k, ch, x, y, d) => {                                              // centré ; faux si l'image arrive encore
  const i = load(ch); if (!i) return true; if (!i.complete) { missing = true; return false; }
  if (i.naturalWidth) { k.imageSmoothingQuality = 'high'; k.drawImage(i, x - d / 2, y - d / 2, d, d); } return true;
};
export function emo(ch, x, y, size = 40, rot = 0, flip = false) {
  const q = size <= 30 ? 54 : size <= 62 ? 108 : size <= 120 ? 208 : 384, s = cache.use(ch + q, () => { let ok; const o = bake(q, q, k => { ok = emoji(k, ch, q / 2, q / 2, q); }, 1); return ok ? o : null; }), d = size * 1.12;
  if (!s) return;
  if (rot || flip) { c.save(); c.translate(x, y); c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(s, -d / 2, -d / 2, d, d); c.restore(); } else c.drawImage(s, x - d / 2, y - d / 2, d, d);
}

// textes : contour, relief et émojis intégrés, mis en cache par palier de taille
const fontOf = z => z < 23 ? `700 ${z}px Fredoka,system-ui,sans-serif` : `400 ${z}px "Lilita One",Fredoka,system-ui,sans-serif`;
const probe = document.createElement('canvas').getContext('2d');
export const width = (s, size) => { probe.font = fontOf(size); return runs(s).reduce((n, r) => n + (r.e ? size * 1.12 : probe.measureText(r.s).width), 0); };
/** Les prénoms trop longs rétrécissent, puis passent sur deux lignes s'ils ont un espace. */
export const names = new Set();
export function text(s, x, y, size = 24, col = '#fff', align = 'center', maxW) {
  s = String(s); if (!s || size < 1) return;
  const z = round(1.17 ** Math.ceil(Math.log(max(9, size)) / Math.log(1.17) - .01));
  const o = texts.use(`${s}|${col}|${z}`, () => {
    const plain = col === '#222', w = width(s, z), pad = z * .22 + 3, h = z * 1.5; let ok = true;
    const o = bake(w + pad * 2, h, k => {
      const put = f => { let px = pad; k.font = fontOf(z); k.textAlign = 'left'; k.textBaseline = 'alphabetic'; for (const r of runs(s)) { f(r, px); px += r.e ? z * 1.12 : k.measureText(r.s).width; } }, base = h * .5 + z * .345;
      k.lineJoin = 'round';
      if (!plain) { put((r, px) => { if (r.e) return; k.strokeStyle = k.fillStyle = '#1b0f3d'; k.lineWidth = z * .2 + 1; k.strokeText(r.s, px, base); k.lineWidth = z * .16; k.strokeText(r.s, px, base + z * .075); }); }
      put((r, px) => { if (r.e) { k.save(); ok = emoji(k, r.s, px + z * .56, h * .5, z * 1.08) && ok; k.restore(); k.font = fontOf(z); k.textAlign = 'left'; k.textBaseline = 'alphabetic'; return; } k.fillStyle = plain ? '#2a2145' : col; k.fillText(r.s, px, base); if (!plain && z > 20) { k.fillStyle = grad(k, 0, base - z * .75, 0, base + z * .1, [0, '#ffffff80'], [.45, '#ffffff10'], [.5, '#ffffff00'], [1, '#2a004030']); k.fillText(r.s, px, base); } });
    });
    return ok ? Object.assign(o, { lw: w, pad }) : null;
  });
  if (!o) return; const long = names.has(s);
  if (long) { maxW ??= size * 7; if (o.lw * size / z > maxW * 1.5 && s.includes(' ')) { const m = s.length / 2, cut = [...s].reduce((b, ch, i) => ch === ' ' && abs(i - m) < abs(b - m) ? i : b, -99); text(s.slice(0, cut), x, y - size * .37, size * .72, col, align, maxW); return text(s.slice(cut + 1), x, y + size * .37, size * .72, col, align, maxW); } }
  const q = size / z * min(1, maxW ? maxW / (o.lw * size / z) : 1), dw = o.width / SS * q, dh = o.height / SS * q, x0 = align === 'left' ? x - o.pad * q : align === 'right' ? x - dw + o.pad * q : x - dw / 2;
  c.drawImage(o, x0, y - dh / 2, dw, dh);
}

// joueurs : médaillon (menus, bandeau) et personnage en pied (jeux)
export const spots = { on: false };                                              // actif pendant la phase de repérage : note où chaque joueur est dessiné
const seen = (p, x, y, r, w) => { if (!spots.on || c !== main || p.at?.w > w) return; const m = c.getTransform(), k = W / cv.width; p.at = { x: (m.a * x + m.c * y + m.e) * k, y: (m.b * x + m.d * y + m.f) * k, r: r * hypot(m.a, m.b) * k, w }; };
export function face(p, x = p.x, y = p.y, r = p.r, { rot = 0, name = true, a = 1 } = {}) {
  seen(p, x, y, r, 1); if (p.inv > 0 && floor(p.inv * 10) % 2) a *= .35;
  const s = r < 44 ? p.u.mini : p.u.face, d = r * 2.42; c.globalAlpha = a;
  if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(s, -d / 2, -d / 2, d, d); c.restore(); } else c.drawImage(s, x - d / 2, y - d / 2, d, d);
  if (name) text(p.name, x, y + r + 13, 15, p.color);
  c.globalAlpha = 1;
}
const body = (slot, pose, big) => { const i = img(`/img/av/c${slot}_${pose}.webp`); return !i.complete || !i.naturalWidth ? null : big ? i : cache.use(`c${slot}${pose}`, () => shrink(i, 132, 108)); };
COLORS.forEach((_, i) => ['idle', 'a', 'b', 'up'].forEach(p => img(`/img/av/c${i}_${p}.webp`)));
/** Personnage en pied, centré sur la hitbox. pose : { rot, name, a, sad, up (bras levés), shadow } */
export function hero(p, x = p.x, y = p.y, r = p.r, { rot = 0, name = true, a = 1, sad = false, up = false, shadow = false } = {}) {
  seen(p, x, y, r, 2);
  const now = performance.now() / 1000, q = p.h_ ??= { x, y, w: 0, l: 0, d: 1, i: rnd(9) }, dx = x - q.x, dy = y - q.y, m = hypot(dx, dy); q.x = x; q.y = y;
  if (m < 60) { q.w += m * .075 * 26 / r; q.l = lerp(q.l, clamp(dx * .035, -.22, .22), .2); if (abs(dx) > .6 && abs(dx) > abs(dy) * .3) q.d = sign(dx); }
  const go = min(1, m * .5), hurt = sad || p.inv > 0, mood = hurt ? 'ouch' : (now + q.i) % 3.7 < .13 ? 'blink' : 'ok', s = r / 26 * 1.14, sw = sin(q.w * 2), bob = abs(sw) * go * 3 + sin(now * 3 + q.i) * .8, big = s > 1.5;
  if (p.inv > 0 && floor(p.inv * 10) % 2) a *= .4;
  if (shadow) blob(x, y + r, r * 1.05);
  if (m > 3 && m < 60 && Round.cur?.live && c === main && (q.n = (q.n || 0) + m) > (m > 9 ? 26 : 62)) { q.n = 0; Round.cur.trail(x, y + r * .8, dx, dy, m > 9 && p.color, r); }
  c.globalAlpha = a; c.save(); c.translate(x, y); c.scale(s, s); if (rot) c.rotate(rot); c.rotate(q.l); if (q.d < 0) c.scale(-1, 1);
  const b = body(p.u.slot, up ? 'up' : go < .3 || abs(sw) < .3 ? 'idle' : sw > 0 ? 'a' : 'b', big); if (b) c.drawImage(b, -27, -13 - bob * .4, 54, 44.2);
  const h = p.u.head?.[mood] || p.u.head?.ok; c.translate(0, -17 - bob); if (q.d < 0 && p.u.photo) c.scale(-1, 1); if (h) c.drawImage(h[+big], -34, -37.5, 68, 73); c.restore();
  if (name) text(p.name, x, y + r + 19, 16, p.color);
  c.globalAlpha = 1;
}
export const blob = (x, y, r) => oval(x, y, r, r * .35, '#1406304d');
const spark = (kind, col) => bake(48, 48, k => {                                 // particules : éclat, étoile, flocon
  k.translate(24, 24); if (kind !== 1) { const g = k.createRadialGradient(0, 0, 0, 0, 0, 22); g.addColorStop(0, kind ? col : '#fff'); g.addColorStop(kind ? .55 : .3, col); g.addColorStop(1, '#ffffff00'); k.fillStyle = g; k.beginPath(); k.arc(0, 0, 22, 0, TAU); k.fill(); return; }
  k.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? 9 : 21; k.lineTo(sin(a) * q, -cos(a) * q); } k.closePath(); k.fillStyle = k.strokeStyle = col; k.lineJoin = 'round'; k.lineWidth = 4; k.fill(); k.stroke(); k.fillStyle = '#ffffff66'; k.beginPath(); k.arc(-4, -5, 6, 0, TAU); k.fill();
}, 1);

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
    this.def = def; this.send = send; this.t = 0; this.T = def.time; this.end = false; this.fx = []; this.shake = 0; this.flash = 0; this.slow = 0;
    this.P = shuffle(users).map((u, i) => ({ u, i, id: u.id, name: u.name, color: u.color, x: W / 2, y: H / 2, vx: 0, vy: 0, sx: 0, sy: 0, fx: 1, fy: 0, r: 26, b: {}, alive: true, score: 0, out: 0, inv: 0, cd: 0, lives: def.lives || 0 }));
    this.N = this.P.length; this.solo = this.N < 2;
    if (def.teams) this.P.forEach((p, i) => { p.team = i % 2; p.tint = ['#ff4757', '#2e9bff'][p.team]; });
    if (def.teams) this.team = [0, 0];
    def.init?.(this);
  }
  get A() { return this.P.filter(p => p.alive); }
  ring(r, cx = W / 2, cy = (TOP + H) / 2) { this.P.forEach((p, i) => { const a = i / this.N * TAU - PI / 2; p.x = cx + cos(a) * r; p.y = cy + sin(a) * r; p.a = a; }); }
  lanes(maxW = 300) { const w = min(maxW, (W - 20) / this.N), x0 = (W - w * this.N) / 2; this.P.forEach((p, i) => { p.L = { x: x0 + i * w + 4, w: w - 8, cx: x0 + (i + .5) * w }; }); return w - 8; }
  tiles(gap = 310) { const n = this.N > 8 ? 5 : min(4, this.N); this.P.forEach((p, i) => { p.x = W / n * (i % n + .5); p.y = this.N > 4 ? 237 + floor(i / n) * gap : (TOP + H) / 2; }); return n; }
  zoom(p, k, f) { c.save(); c.translate(p.x * (1 - k), p.y * (1 - k)); c.scale(k, k); f(p); c.restore(); }      // dessine f à l'échelle k autour de p
  rows(maxH = 110) { const h = min(maxH, (H - TOP - 10) / this.N), y0 = TOP + (H - TOP - h * this.N) / 2; this.P.forEach((p, i) => { p.L = { y: y0 + i * h, h, cy: y0 + (i + .5) * h }; }); return h; }
  pad(p, pad) { p.pad = pad; this.send({ to: p.id, t: 'v', k: 'pad', pad }); }
  ask(opts, o = {}, who = this.P) { for (const p of who) { p.c = undefined; this.pad(p, { opts, once: 1, ...o }); } }
  buzz(p, ms = 60) { this.send({ to: p.id, t: 'buzz', ms }); }
  /** Points gagnés ou perdus : les gains rapprochés s'enchaînent (son de plus en plus aigu) et filent vers le bandeau. */
  add(p, n, x = p.x, y = p.y - 30) {
    if (!n) return; p.score += n; this.pop((n > 0 ? '+' : '') + round(n), x, y, p.color); if (n < 0) return snd('bad', x);
    p.co = this.t - (p.ct ?? -9) < 2.2 ? p.co + 1 : 1; p.ct = this.t; snd('coin', x, 1 + min(7, p.co - 1) * .09);
    if (p.co > 2) { this.pop(`x${p.co}`, x + 46, y - 30, '#ffe27a', 24); if (p.co % 4 === 0) { snd('combo', x); this.burst(x, y, '#ffe27a', 12); } }
    for (let i = 0; i < min(5, 1 + n); i++) this.fx.push({ to: p, x, y, x0: x, y0: y, bx: rnd(-130, 130), by: rnd(-90, 60), vx: 0, vy: 0, l: .62 + i * .07, L: .62 + i * .07, col: p.color });
  }
  goal(t, n = 1) { this.team[t] += n; if (n >= 1 && n < 20) snd('cheer', t ? 900 : 380); for (const p of this.P) if (p.team === t) p.score += n; }
  pop(s, x, y, col = '#fff', size = 30) { this.fx.push({ s, x, y, vx: 0, vy: -70, l: 1.1, L: 1.1, col, size: size * 1.1 }); }
  burst(x, y, col = '#fff', n = 14, v = 260) {
    const F = this.fx, room = () => F.length < 240; if (n > 9) F.push({ ring: v * .3, x, y, vx: 0, vy: 0, l: .4, L: .4, col });
    if (n > 15) { F.push({ glow: v * .75, x, y, vx: 0, vy: 0, l: .28, L: .28, col }); for (let i = 0; i < 6 && room(); i++) { const a = i * TAU / 6 + rnd(1); F.push({ puff: 1, x, y, vx: cos(a) * v * .3, vy: sin(a) * v * .3 - 30, l: rnd(.5, .8), L: .8, size: rnd(26, 46), col: '#ffffff' }); } }
    for (let i = 0; i < n && room(); i++) { const a = rnd(TAU), s = rnd(v * .3, v); F.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, l: rnd(.4, .95), col: i % 4 ? col : '#ffffff', size: rnd(9, 21), k: i % 3 ? 0 : 1, a: rnd(TAU) }); }
  }
  /** Explosion complète : éclair, débris, fumée, secousse et son. */
  boom(x, y, v = 420) { this.burst(x, y, '#ff9a3a', 26, v); this.burst(x, y, '#ffe27a', 9, v * .6); this.flash = max(this.flash, .18); this.shake = max(this.shake, .28); snd('boom', x); }
  /** Sillage d'un personnage : poussière à la marche, traits de couleur en pleine course. */
  trail(x, y, dx, dy, col, r) { if (this.fx.length > 170) return; this.fx.push(col ? { streak: [dx * 3.4, dy * 3.4], x, y: y - r * .9, vx: 0, vy: 0, l: .26, L: .26, col, size: r * .7 } : { puff: 1, x: x + rnd(-5, 5), y, vx: -dx * 5, vy: -14, l: .4, L: .4, size: r * .55, col: '#ffffff' }); }
  kill(p, silent) {
    if (!p.alive) return; p.alive = false; p.out = this.t; this.burst(p.x, p.y, p.color, 24, 380); this.fx.push({ soul: p, x: p.x, y: p.y, vx: 0, vy: -110, l: 1.3, L: 1.3 }); this.buzz(p, 250);
    if (!silent) { snd('out', p.x); this.shake = .3; } if (this.N > 1 && this.A.length < 3 && this.def.mode === 'last') this.slow = .45;
    if (!this.def.keepPad) this.send({ to: p.id, t: 'v', k: 'wait', msg: 'Éliminé ! Regarde la TV !', emo: 1 });
  }
  hurt(p, inv = 1.6) { if (p.inv > 0 || !p.alive) return false; p.lives--; p.inv = inv; this.buzz(p, 120); snd('hit', p.x); this.flash = max(this.flash, .1); this.shake = max(this.shake, .14); this.burst(p.x, p.y, p.color); if (p.lives <= 0) this.kill(p); return true; }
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
  fxTick(dt) {
    this.flash = max(0, this.flash - dt); this.slow = max(0, this.slow - dt);
    this.fx = this.fx.filter(f => { f.x += f.vx * dt; f.y += f.vy * dt; if (f.size && !f.s && !f.puff && !f.streak) f.vy += 420 * dt; if ((f.l -= dt) > 0) return true; if (f.to) f.to.hk = 1.4; return false; });
  }
  fxDraw() {
    const part = (k, col, x, y, d) => c.drawImage(cache.use('p' + k + col, () => spark(k, col)), x - d / 2, y - d / 2, d, d), add = f => { c.globalCompositeOperation = 'lighter'; f(); c.globalCompositeOperation = 'source-over'; };
    for (const f of this.fx) {
      const k = 1 - f.l / f.L; c.globalAlpha = min(1, f.l * 2.5);
      if (f.s) { const q = min(1, (f.L - f.l) * 9); text(f.s, f.x, f.y, f.size * (q < 1 ? q * 1.25 : 1), f.col); }
      else if (f.ring) { c.globalAlpha = 1 - k; circ(f.x, f.y, 12 + f.ring * sqrt(k), null, f.col, 12 * (1 - k) + 1); }
      else if (f.glow) { c.globalAlpha = .8 * (1 - k); add(() => part(0, f.col, f.x, f.y, f.glow * (1 + k))); }
      else if (f.puff) { c.globalAlpha = .4 * (1 - k); part(2, f.col, f.x, f.y, f.size * (.7 + k)); }
      else if (f.streak) { c.globalAlpha = .45 * (1 - k); c.strokeStyle = f.col; c.lineWidth = f.size * (1 - k); c.lineCap = 'round'; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - f.streak[0], f.y - f.streak[1]); c.stroke(); }
      else if (f.soul) { c.globalAlpha = .85 * (1 - k); emo('👻', f.x + sin(f.l * 9) * 14, f.y - 20, 58); }
      else if (f.to) { const q = k * k, i = f.to.i, w = min(200, 1166 / this.N), tx = 41 + i * w, u = sin(k * PI); c.globalAlpha = 1; add(() => part(0, f.col, lerp(f.x0, tx, q) + f.bx * u, lerp(f.y0, 34, q) + f.by * u, 30)); part(1, '#ffe27a', lerp(f.x0, tx, q) + f.bx * u, lerp(f.y0, 34, q) + f.by * u, 21); }
      else { const d = f.size * min(1, f.l * 3); if (f.k) { c.save(); c.translate(f.x, f.y); c.rotate(f.a + f.l * 6); part(1, f.col, 0, 0, d); c.restore(); } else add(() => part(0, f.col, f.x, f.y, d * 1.3)); }
    }
    c.globalAlpha = 1; if (this.flash > 0) rect(0, TOP, W, H - TOP, `rgba(255,255,255,${min(.5, this.flash * 2.4)})`);
  }
  rank() {
    const last = this.def.mode === 'last', key = p => last ? p.alive ? 1e9 + p.lives * 1e6 + round(p.score) : round(p.out * 4) : round(p.score * 10);
    const ks = this.P.map(key);
    return this.P.map((p, i) => ({ p, rank: 1 + ks.filter(k => k > ks[i]).length })).sort((a, b) => a.rank - b.rank);
  }
}

// --- squelette commun des jeux à questions. gen(g,k) -> { q, opts, ok, draw?, cols?, colors? }
/** Allonge le temps de réflexion tant que la manche reste sous la minute. */
export const relax = (n, think, rest) => think + clamp((58.5 - n * (think + rest)) / n, 0, 3);
export const qcm = ({ n = 5, pre = 0, think: th = 8, show = 2.3, gen, draw, preTick }, think = relax(n, th, pre + show)) => ({
  time: min(59.5, n * (pre + think + show) + 1), keepPad: true, pad: { wait: 'Regarde la TV…' },
  init(g) { g.k = -1; g.ph = 'rev'; g.pt = 0; },
  tick(g, dt) {
    g.pt -= dt; g.u = g.ph === 'ask' ? clamp(1 - g.pt / think, 0, 1) : 0;      // avancement de la réflexion
    if (g.ph === 'pre') preTick?.(g, dt);
    if (g.ph === 'ask' && g.P.every(p => p.c !== undefined || !p.u.on)) g.pt = min(g.pt, .3);
    if (g.ph === 'ask' && g.pt < 3 && Math.ceil(g.pt) !== g.tk) snd('tick', 640, 1.2); g.tk = Math.ceil(g.pt);
    if (g.pt > 0) return;
    if (g.ph === 'rev') {
      if (++g.k >= n) { g.end = true; return; }
      g.Q = gen(g, g.k); g.ph = 'pre'; g.pt = pre; for (const p of g.P) p.c = undefined;
      if (pre) for (const p of g.P) g.pad(p, { wait: 'Regarde la TV…' });
    } else if (g.ph === 'pre') { g.ph = 'ask'; g.pt = think; g.ask(g.Q.opts, { cols: g.Q.cols || 2, colors: g.Q.colors }); snd('go'); }
    else {
      g.ph = 'rev'; g.pt = show; const good = g.P.filter(p => p.c === g.Q.ok), n4 = g.Q.opts.length, co = n4 > 4 ? 4 : 2, rows = Math.ceil(n4 / co); snd(good.length ? 'win' : 'aww'); if (good.length === g.N && g.N > 1) snd('cheer');
      g.burst(40 + (g.Q.ok % co + .5) * (W - 80) / co, H - 20 - (rows - floor(g.Q.ok / co) - .5) * (rows > 1 ? 88 : 110), '#ffe27a', 24, 480);
      for (const p of g.P) { const ok = good.includes(p); if (ok) { p.score += p.pts; p.hk = 1.4; } g.buzz(p, ok ? 40 : 200); }
    }
  },
  open: g => g.ph === 'ask',
  choose(g, p) { p.pts = 50 + round(50 * max(0, g.pt) / think); snd('tap'); },
  draw(g) {
    const { Q } = g; if (!Q) return;
    draw?.(g, Q); Q.draw?.(g, Q);
    if (g.ph === 'pre') return;
    if (Q.q) { rect(40, 90, W - 80, 88, '#170c3acc', 24); text(Q.q, W / 2, 128, 38, '#fff', 'center', W - 130); }
    const n4 = Q.opts.length, cols = n4 > 4 ? 4 : 2, rowsN = Math.ceil(n4 / cols), bw = (W - 80) / cols, bh = rowsN > 1 ? 88 : 110;
    Q.opts.forEach((o, i) => {
      const x = 40 + i % cols * bw, y = H - 20 - (rowsN - floor(i / cols)) * bh, rev = g.ph === 'rev';
      c.globalAlpha = rev && i !== Q.ok ? .35 : 1;
      rect(x + 6, y + 5, bw - 12, bh - 10, Q.colors?.[i] || COLORS[i % 8], 18); if (rev && i === Q.ok) outline(x + 6, y + 5, bw - 12, bh - 10, 18, '#fff', 7);
      text(o, x + bw / 2, y + bh / 2, runs(o).every(q => q.e) ? 60 : min(38, 60 - n4 * 3), '#fff', 'center', bw - 40); c.globalAlpha = 1;
      if (rev) g.P.filter(p => p.c === i).forEach((p, j) => face(p, x + 34 + j * 38, y + 8, 18, { name: false }));
    });
    if (g.ph === 'ask') rect(64, Q.q ? 158 : 86, (W - 128) * g.pt / think, 10, '#ffd54a', 5);
  },
});
