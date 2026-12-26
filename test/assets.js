// Chaque pictogramme du code doit avoir son rendu 3D, chaque jeu son décor : node test/assets.js
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { emojiURL } from '../public/icons.js';
import { AVATARS, avatarURL } from '../public/avatars.js';
const pub = new URL('../public/', import.meta.url), src = readdirSync(pub, { recursive: true }).filter(f => /\.(js|html)$/.test(f) && !/^(img|audio)/.test(f) && f !== 'icons.js').map(f => [f, readFileSync(new URL(f, pub), 'utf8')]), bad = [];
const need = (u, why) => existsSync(new URL('.' + u, pub)) || bad.push(`${u} (${why})`);
for (const [f, s] of src) {
  for (const { segment: q } of new Intl.Segmenter().segment(s.replace(/♥/g, ''))) if (/\p{Extended_Pictographic}|\p{RI}/u.test(q) && !emojiURL(q)) bad.push(`${q} sans image (${f})`);
  for (const [, b] of s.matchAll(/bg: '(\w+)'/g)) need(`/img/bg/${b}.webp`, f); for (const [, t] of s.matchAll(/'@(\w+)'/g)) need(`/img/bg/t_${t}.webp`, f);
  for (const [, l] of s.matchAll(/^(?:quiz|logic|most)\('\w+', '[^']*', '[^']*', '[^']*', '(\w+)'/gm)) need(`/img/bg/${l}.webp`, f);
}
AVATARS.forEach((_, i) => [undefined, 'ok', 'blink', 'ouch'].forEach(m => need(avatarURL(i, m), 'avatar')));
for (let i = 0; i < 10; i++) for (const p of ['idle', 'a', 'b', 'up']) need(`/img/av/c${i}_${p}.webp`, 'corps');
for (const [f, s] of src) if (f.startsWith('games')) for (const [, a, b] of s.matchAll(/\bid: '(\w+)',|^(?:quiz|logic|most|pairs)\('(\w+)',/gm)) need(`/video/${a || b}.webm`, 'node tools/film.mjs');
console.log(bad.length ? 'MANQUE\n' + [...new Set(bad)].join('\n') : 'OK'); process.exit(bad.length ? 1 : 0);
