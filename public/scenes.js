// Décors 3D (tools/render/scenes.py) : une image par lieu, animée par le scintillement des ampoules et les particules.
import { W, H, TAU, c, bake, cache, img, rect, sin, abs, max, range, rnd } from './engine.js';
import { LIGHTS } from './img/index.js';
import { ambience } from './audio.js';
const FX = { sucre: 'sugar', grotte: 'dust', espace: 'dust', ciel: 'dust' }, INSIDE = ['atelier', 'salon', 'cuisine', 'biblio', 'parquet', 'bonbon'];
const AIR = { marche: 'crowd', mer: 'waves', aurore: 'waves', grotte: 'cave', espace: 'hum', sucre: null, bonbon: null, parquet: null };
let cur = null, prev = null;
export async function setScene(name) {
  if (cur?.name === name) return; const n = { name, im: img(`/img/bg/${name}.webp`), fx: FX[name] || !INSIDE.includes(name) && 'snow' };
  prev = cur; cur = n; ambience(name in AIR ? AIR[name] : INSIDE.includes(name) || name === 'biblio' ? 'fire' : 'wind'); await n.im.decode().catch(() => {}); if (cur === n) prev = null;
}
const flakes = range(64).map(i => ({ x: rnd(W + 100), y: rnd(H), s: 3 + (i % 8) ** 1.45, v: 26 + (i % 8) * 13, p: rnd(TAU) }));
const soft = col => cache.use('soft' + col, () => bake(64, 64, k => { const g = k.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(.35, col + '99'); g.addColorStop(1, col + '00'); k.fillStyle = g; k.fillRect(0, 0, 64, 64); }, 1));
export function drawScene(t, dt) {
  const s = cur?.im.naturalWidth ? cur : prev; if (!s?.im.naturalWidth) return rect(0, 0, W, H, '#1a1450');
  c.drawImage(s.im, 0, 0, W, H);
  LIGHTS[s.name]?.forEach(([x, y, col, r], i) => { c.globalAlpha = .12 + .5 * max(0, sin(t * 2.4 + i * 1.9)); c.drawImage(soft(col), x - r, y - r, r * 2, r * 2); }); c.globalAlpha = 1;
  if (s.fx && dt) snowfall(t, dt, s.fx);
}
export function snowfall(t, dt, kind = 'snow') {
  const o = soft(kind === 'sugar' ? '#ffd0ec' : kind === 'dust' ? '#bfeaff' : '#ffffff');
  for (const f of flakes) { f.y += (kind === 'dust' ? -.35 : 1) * f.v * dt; if (f.y > H + 20) f.y = -20; if (f.y < -20) f.y = H + 20; c.globalAlpha = kind === 'dust' ? .25 + .3 * abs(sin(t + f.p)) : .75; const x = f.x - 50 + sin(t * .7 + f.p) * 26; c.drawImage(o, x - f.s, f.y - f.s, f.s * 2, f.s * 2); }
  c.globalAlpha = 1;
}
