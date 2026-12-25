// Installe les rendus de tools/render dans public/img et en écrit l'index.
// Usage : node tools/pack.mjs <objets> <personnages> <décors>
import { readdirSync, readFileSync, mkdirSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), img = path.join(root, 'public/img'), dirs = process.argv.slice(2); rmSync(img, { recursive: true, force: true });
const list = ['props', 'av', 'bg'].map((d, i) => { mkdirSync(path.join(img, d), { recursive: true }); return readdirSync(dirs[i]).filter(f => f.endsWith('.webp')).map(f => { copyFileSync(path.join(dirs[i], f), path.join(img, d, f)); return f.slice(0, -5); }).sort(); });
const cats = []; for (const l of readFileSync(path.join(root, 'tools/render/avatars.txt'), 'utf8').trim().split('\n')) l[0] === '#' ? cats.push([l.slice(2)]) : cats.at(-1).push(l.split(';')[0]);
const solo = list[1].filter(f => /^\d+$/.test(f) && !list[1].includes(f + '_blink')).map(Number), lights = Object.fromEntries(readdirSync(dirs[2]).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(readFileSync(path.join(dirs[2], f)))]));
writeFileSync(path.join(img, 'index.js'), `// Généré par tools/pack.mjs\nexport const PROPS = new Set(${JSON.stringify(list[0].join(' '))}.split(' '));\nexport const CAST = ${JSON.stringify(cats)};\nexport const SOLO = new Set(${JSON.stringify(solo)});   // sans variante d'expression\nexport const LIGHTS = ${JSON.stringify(lights)};\n`);
console.log(list.map(l => l.length).join(' / '), 'images');
