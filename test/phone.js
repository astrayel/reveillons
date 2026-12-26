// Parcours réel : profil, selfie, chef, manettes tactiles, reconnexion. Captures dans test/out/tel_*.png
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { bots } from './bots.js';
const { chromium, devices } = createRequire('/')('playwright'), PORT = process.env.PORT || 8098, U = `http://127.0.0.1:${PORT}/`, wait = ms => new Promise(r => setTimeout(r, ms));
mkdirSync('test/out', { recursive: true }); const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT, WIFI_SSID: 'Maison', WIFI_PASS: 'x;y' }, stdio: 'inherit' }); await wait(600);
const br = await chromium.launch(), errs = [], tv = await br.newPage({ viewport: { width: 1280, height: 720 } }), cx = await br.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), ph = await cx.newPage();
for (const p of [tv, ph]) p.on('pageerror', e => errs.push(e.stack));
const shot = n => ph.screenshot({ path: `test/out/tel_${n}.png` }), cdp = await cx.newCDPSession(ph);
const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
try {
  await tv.goto(U + 'tv?debug'); await tv.press('#go', 'Enter'); await ph.goto(U); await shot('profil');
  await tv.screenshot({ path: 'test/out/tv_vide.png' }); await ph.fill('input[type=text]', 'Marie Renée  de la Neige <b>'); await ph.setInputFiles('input[type=file]', 'test/out/tv_vide.png');
  await ph.waitForFunction(() => document.querySelector('.page img').src.startsWith('data:image/jpeg')); await ph.click('text=JOUER'); await ph.waitForSelector('text=Tu es le chef'); await shot('chef');
  const bs = bots(U, 3); await wait(800); await tv.screenshot({ path: 'test/out/tv_salon.png' }); assert.equal(await tv.evaluate(() => dbg.U.length), 4);
  await ph.fill('.free input', '12'); await ph.click('text=Lancer ce nombre'); await tv.waitForFunction(() => dbg.S.total === 12); ph.once('dialog', d => d.accept()); await ph.click('[title=Arrêter]'); await ph.click('text=5 jeux'); await ph.waitForSelector('text=J’AI COMPRIS'); await shot('consigne'); await wait(500); await tv.screenshot({ path: 'test/out/tv_consigne.png' }); await ph.click('text=J’AI COMPRIS'); await tv.waitForFunction(() => dbg.S.ph !== 'intro');
  await tv.evaluate(() => { dbg.run('sumo'); dbg.go('spot'); }); await ph.waitForSelector('text=PRÊT, ON JOUE'); await shot('reperage'); await wait(1500); assert.equal(await tv.evaluate(() => dbg.S.ph), 'spot', 'attend le joueur'); assert.ok(await tv.evaluate(() => dbg.g.P.every(p => p.at)), 'joueurs repérés'); await ph.click('text=PRÊT, ON JOUE'); await tv.waitForFunction(() => dbg.S.ph === 'count');
  await tv.waitForFunction(() => dbg.S.ph === 'play', null, { timeout: 15000 }); console.log('tournoi lancé :', await tv.evaluate(() => dbg.g.def.id));
  await ph.click('[title=Pause]'); await wait(200); assert.ok(await tv.evaluate(() => dbg.S.paused)); await ph.click('[title=Pause]');
  const me = f => tv.evaluate(`(p => ${f})(dbg.g.P.find(p => p.u.slot === 0))`);
  const run = async id => { await tv.evaluate(id => { dbg.run(id); dbg.S.t = 2.9; }, id); await tv.waitForFunction(id => dbg.S.ph === 'play' && dbg.g.def.id === id, id); await wait(400); };
  await run('tanks'); await touch('touchStart', [90, 500]); await touch('touchMove', [150, 500]); await wait(150); assert.ok(await me('p.sx') > .8, 'joystick'); await shot('joystick');
  await touch('touchStart', [150, 500], [300, 500]); await wait(150); assert.ok(await me('p.sx') > .8 && await me('p.b[0]'), 'multitouch'); await touch('touchEnd'); await wait(150); assert.equal(await me('p.sx'), 0); assert.equal(await me('p.b[0]'), false);
  await run('chamboule'); await touch('touchStart', [190, 600]); await touch('touchMove', [220, 450]); await wait(100); await shot('lancer'); await touch('touchEnd'); await wait(100); assert.ok(await tv.evaluate(() => dbg.g.bs.some(b => b.p.u.slot === 0)), 'lancer');
  await run('cercle'); await touch('touchStart', [320, 400]); for (let i = 1; i <= 40; i++) { const a = i / 40 * 6.283; await touch('touchMove', [190 + 130 * Math.cos(a), 400 + 130 * Math.sin(a)]); await wait(15); } await shot('dessin'); await touch('touchEnd'); await wait(150); const sc = await me('p.score'); console.log('cercle', sc); assert.ok(sc > 85);
  await tv.evaluate(() => { dbg.run('quiz'); dbg.go('spot'); }); await ph.waitForSelector('text=PRÊT, ON JOUE'); await wait(1500); assert.equal(await tv.evaluate(() => dbg.S.ph), 'spot', 'quiz : attend aussi'); await shot('pret_quiz'); await tv.screenshot({ path: 'test/out/tv_pret_quiz.png' });
  await run('tetris'); await shot('tetris'); await run('tron'); await shot('fleches'); await run('sprint'); await shot('gauche_droite'); await run('taupes'); await shot('grille'); await run('estimation'); await wait(400); await shot('curseur'); await run('quiz'); await wait(300); await shot('quiz');
  await ph.locator('.opts .key').nth(1).tap(); await wait(150); assert.equal(await me('p.c'), 1);
  await ph.reload(); await ph.waitForSelector('.opts'); assert.equal(await tv.evaluate(() => dbg.U.length), 4, 'reconnexion sans doublon');
  // choix juste au bonneteau et à l'estimation : la bonne réponse doit marquer
  for (const id of ['gobelets', 'kim', 'mystere']) { await run(id); await tv.waitForFunction(() => dbg.g.ph === 'ask', null, { timeout: 12000 }); await wait(250); await ph.locator('.opts .key').nth(await tv.evaluate(() => dbg.g.Q.ok)).tap(); await tv.waitForFunction(() => dbg.g.ph === 'rev', null, { timeout: 9000 }); assert.ok(await me('p.score') >= 50, id); await tv.screenshot({ path: `test/out/tv_${id}.png` }); }
  bots(U, 10); await wait(600); assert.equal(await tv.evaluate(() => dbg.U.length), 10, '11e joueur refusé');
  ph.on('dialog', d => d.accept()); await ph.click('[title=Arrêter]'); await ph.waitForSelector('text=Tu es le chef');
  await ph.click('text=Réinitialiser'); await ph.waitForSelector('text=JOUER'); await wait(200); assert.deepEqual(await tv.evaluate(() => [dbg.U.length, dbg.S.ph, Object.keys(JSON.parse(localStorage.mj).scores).length]), [0, 'lobby', 0], 'réinitialisation');
  await ph.reload(); await ph.waitForSelector('text=appuie sur JOUER'); assert.equal(await tv.evaluate(() => dbg.U.length), 0, 'pas de retour automatique');
  await ph.click('button:text-is("JOUER")'); await ph.waitForSelector('text=Tu es le chef'); await wait(200); assert.deepEqual(await tv.evaluate(() => dbg.U.map(u => u.score)), [0], 'retour volontaire');
} catch (e) { errs.push(e.stack); await shot('erreur'); }
console.log(errs.length ? 'ERREURS\n' + errs.join('\n') : 'OK'); await br.close(); srv.kill(); process.exit(errs.length ? 1 : 0);
