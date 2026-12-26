// Joue chaque jeu en accéléré avec des bots : node test/smoke.js [nb joueurs] [id,id…|i/n]   (captures dans test/out)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { bots } from './bots.js';
const { chromium } = createRequire('/')('playwright'), N = +process.argv[2] || 10, only = process.argv[3]?.split(',');
const PORT = process.env.PORT || 8099, URL_ = `http://127.0.0.1:${PORT}/`, wait = ms => new Promise(r => setTimeout(r, ms));
mkdirSync('test/out', { recursive: true });
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT }, stdio: 'inherit' }); await wait(700);
const br = await chromium.launch(), tv = await br.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; let cur = 'boot';
tv.on('pageerror', e => errs.push(`${cur}: ${e.stack.split('\n').slice(0, 3).join(' ')}`)); tv.on('console', m => m.type() === 'error' && errs.push(`${cur}: ${m.text()}`));
await tv.goto(URL_ + 'tv?debug'); await tv.evaluate(() => document.getElementById('go').click()); const bs = bots(URL_, N); await wait(1500);
await tv.screenshot({ path: 'test/out/_salon.png' });
const [sh, of] = only?.[0].includes('/') ? only[0].split('/').map(Number) : [];
for (const [i, id] of (await tv.evaluate(() => dbg.games.map(d => d.id))).entries()) {
  if (of ? i % of !== sh : only && !only.includes(id)) continue; cur = id;
  await tv.evaluate(id => { dbg.speed = 1; dbg.run(id); dbg.go('spot'); }, id); await wait(800); if (await tv.evaluate(() => dbg.S.ph === 'spot')) await tv.screenshot({ path: `test/out/${id}_reperage.png` });
  await tv.waitForFunction(() => dbg.S.ph === 'count', null, { timeout: 9000 }).catch(() => errs.push(`${id}: bloqué au repérage`)); await tv.evaluate(() => { dbg.S.t = 2.9; }); await wait(1200);
  await tv.evaluate(() => { dbg.speed = dbg.g.def.mode === 'last' ? 1 : 4; }); await wait(900); await tv.screenshot({ path: `test/out/${id}.png` }); await tv.evaluate(() => { dbg.speed = 12; });
  try { await tv.waitForFunction(() => dbg.S.ph === 'res', null, { timeout: 60000 }); } catch { errs.push(`${id}: ne se termine pas`); }
  const r = await tv.evaluate(() => ({ t: dbg.g.t.toFixed(1), T: dbg.g.T, s: dbg.S.res.map(r => `${r.rank}:${+r.p.score.toFixed(1)}`).join(' '), bad: dbg.S.res.some(r => !Number.isFinite(r.p.score) || !Number.isFinite(r.pts)) }));
  if (r.bad) errs.push(`${id}: score invalide`); if (r.T > 60) errs.push(`${id}: > 60 s`); console.log(id.padEnd(12), r.t.padStart(5), r.s);
}
await tv.evaluate(() => { dbg.speed = 1; }); await wait(3500); await tv.screenshot({ path: 'test/out/_resultats.png' }); await wait(11500); await tv.screenshot({ path: 'test/out/_podium.png' });
console.log(errs.length ? 'ERREURS\n' + [...new Set(errs)].join('\n') : 'OK'); bs.forEach(b => b.ws.close()); await br.close(); srv.kill(); process.exit(errs.length ? 1 : 0);
