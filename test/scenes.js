// Planche des décors et des écrans : node test/scenes.js   (captures dans test/out/scene_*.png)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright'), PORT = process.env.PORT || 8097, srv = spawn('node', ['server.js'], { env: { ...process.env, PORT }, stdio: 'inherit' }), wait = ms => new Promise(r => setTimeout(r, ms)); await wait(600);
const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log(e.stack)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto(`http://127.0.0.1:${PORT}/tv?debug`); await p.evaluate(() => document.getElementById('go').remove()); await wait(1200);
for (const s of await p.evaluate(() => { dbg.S.ph = 'podium'; return Object.keys(dbg.SCENES); })) { await p.evaluate(s => dbg.setScene(s), s); await wait(250); await p.screenshot({ path: `test/out/scene_${s}.png` }); }
await br.close(); srv.kill();
