// Copie dans public/emoji les seuls objets 3D utilisés par les sources, et leur index.
// Usage : node tools/emoji.mjs <dossier assets de @lobehub/fluent-emoji-3d>   (images Microsoft Fluent Emoji, MIT)
import { readdirSync, readFileSync, mkdirSync, rmSync, copyFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const src = process.argv[2], pub = path.join(import.meta.dirname, '../public'), out = path.join(pub, 'emoji'); rmSync(out, { recursive: true, force: true }); mkdirSync(out);
const js = readdirSync(pub, { recursive: true }).filter(f => /\.(js|html)$/.test(f) && !f.startsWith('emoji')).map(f => readFileSync(path.join(pub, f), 'utf8')).join('\n');
const seen = new Set([...new Intl.Segmenter().segment(js)].map(s => s.segment).filter(s => /\p{Extended_Pictographic}/u.test(s))), miss = [], list = [];
for (const s of seen) {
  const id = [...s].map(x => x.codePointAt(0).toString(16)).filter(x => x !== 'fe0f').join('-'), f = [id, id + '-fe0f', [...s].map(x => x.codePointAt(0).toString(16)).join('-')].map(x => path.join(src, x + '.webp')).find(existsSync);
  if (f) { copyFileSync(f, path.join(out, id + '.webp')); list.push(id); } else miss.push(s);
}
writeFileSync(path.join(out, 'index.js'), `export default new Set('${list.sort().join(' ')}'.split(' '));\n`);
console.log(list.length, 'objets ; sans image :', miss.join(' '));
