// Caractère utilisé dans le code -> image 3D. Les personnages réutilisent les portraits d'avatars.
import { PROPS } from './img/index.js';
const CAST = { '🎅': 0, '🧝': 2, '🐧': 13, '👽': 53, '🤖': 50, '🕵': 54, '🤠': 55, '🧟': 73, '👨‍🍳': 82, '😺': 85, '😸': 86, '🐻': 89, '🐼': 90, '🦊': 93, '🐸': 94, '🦉': 97, '🐙': 99, '🦁': 100, '🦄': 102, '🐺': 47, '🧙': 112, '👸': 114, '🧞': 120, '👹': 123 };
const seg = new Intl.Segmenter(), bare = ch => ch.replace(/\uFE0F/g, ''), idOf = ch => [...bare(ch)].map(x => x.codePointAt(0).toString(16)).join('-');
export const emojiURL = ch => { const n = CAST[bare(ch)], id = idOf(ch); return n !== undefined ? `/img/av/${n}.webp` : PROPS.has(id) ? `/img/props/${id}.webp` : null; };
/** Découpe un texte en suites { e: objet illustré ?, s } */
export function runs(s) { const o = []; for (const { segment: q } of seg.segment(String(s).replace(/♥/g, '❤️'))) { const e = q.charCodeAt(0) > 0x2000 && !!emojiURL(q), l = o[o.length - 1]; if (e || !l || l.e) o.push({ e, s: q }); else l.s += q; } return o; }
