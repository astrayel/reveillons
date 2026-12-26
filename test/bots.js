// Joueurs simulés : node test/bots.js [url] [nombre]
import WebSocket from 'ws';
const R = Math.random, pick = a => a[R() * a.length | 0];
export function bots(url, n) {
  return Array.from({ length: n }, (_, i) => {
    const ws = new WebSocket(url.replace(/^http/, 'ws') + 'ws'), send = m => ws.readyState === 1 && ws.send(JSON.stringify(m)), inp = m => send({ t: 'i', ...m });
    const bot = { ws, send, view: null, errors: [] }; let pad = null, held = null;
    ws.on('error', e => bot.errors.push(e.message));
    ws.on('open', () => send({ t: 'join', id: 'bot' + i, name: ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Félix', 'Gaston', 'Hélène', 'Marie-Antoinette de la Tour', 'Jean Philippe Maximilien Dupont'][i], av: R() * 129 | 0 }));
    ws.on('message', d => { const m = JSON.parse(d); if (m.t !== 'v') return; bot.view = m; pad = m.k === 'pad' ? m.pad : null; if (['intro', 'spot'].includes(m.k)) setTimeout(() => send({ t: 'ready' }), 300 + R() * 1500); });
    const id = setInterval(() => {
      if (!pad) return; const a = R() * 6.283;
      if (pad.stick && R() < .35) inp({ s: [Math.cos(a), Math.sin(a)] });
      const keys = [...(pad.dpad ? 'LRUD' : ''), ...(pad.btns ? pad.btns.keys() : [])];
      if (keys.length && R() < .5) { if (held !== null) inp({ u: held }); held = held === null || R() < .5 ? pick(keys) : null; if (held !== null) inp({ d: held }); }
      if (pad.opts && R() < .15) inp({ c: R() * pad.opts.length | 0 });
      if (pad.fling) R() < .2 ? inp({ f: [Math.cos(a) * R(), -Math.abs(Math.sin(a))] }) : inp({ m: [Math.cos(a) * .5, -.6] });
      if (pad.slider && R() < .1) inp({ n: R() * pad.slider.max | 0 });
      if (pad.touch && R() < .1) for (let k = 0; k <= 30; k++) { const t = k / 30 * 6.3; inp({ m: [Math.cos(t) * .6 + R() * .05, Math.sin(t) * .6], p: k ? k === 30 ? 'end' : 1 : 'start' }); }
    }, 100);
    ws.on('close', () => clearInterval(id)); return bot;
  });
}
if (import.meta.filename === process.argv[1]) bots(process.argv[2] || 'http://localhost:8080/', +process.argv[3] || 7);
