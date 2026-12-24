// Émoji -> image 3D embarquée (public/emoji, généré par tools/emoji.mjs) ; null si absente.
import EMOJI from './emoji/index.js';
const seg = new Intl.Segmenter(), idOf = ch => [...ch].map(x => x.codePointAt(0).toString(16)).filter(x => x !== 'fe0f').join('-');
export const emojiURL = ch => { const id = idOf(ch); return EMOJI.has(id) ? `/emoji/${id}.webp` : null; };
/** Découpe un texte en suites { e: émoji illustré ?, s } */
export function runs(s) { const o = []; for (const { segment: q } of seg.segment(String(s).replace(/♥/g, '❤️'))) { const e = /\p{Extended_Pictographic}/u.test(q) && !!emojiURL(q), l = o[o.length - 1]; if (e || !l || l.e) o.push({ e, s: q }); else l.s += q; } return o; }
