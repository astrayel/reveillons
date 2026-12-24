// Lecture de la bande-son générée par tools/compose.py (public/audio). Un seul morceau à la fois, en boucle, avec fondu.
let ac, out, musicBus, index, sfxBuf, cur, wanted = null, lastCarol = -1;
const last = {}, buffers = new Map();
const CAROLS = ['jingle', 'tannenbaum', 'deck', 'silent', 'wewish', 'carol', 'joy'];
const load = name => fetch(`/audio/${name}.ogg`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b));
const get = name => { if (!buffers.has(name)) { buffers.set(name, load(name)); if (buffers.size > 5) buffers.delete(buffers.keys().next().value); } return buffers.get(name); }; // mémoire bornée

export async function unlock() {
  if (ac) return ac.resume();
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.connect(ac.destination);
  out = ac.createGain(); out.gain.value = .9; out.connect(comp); musicBus = ac.createGain(); musicBus.gain.value = .5; musicBus.connect(comp);
  ac.resume(); index = await fetch('/audio/index.json').then(r => r.json()); sfxBuf = await load('sfx');
  if (wanted) { const w = wanted; wanted = null; music(w); }
}
function play(k, { v = 1, rate = 1, at = 0 } = {}) {
  const s = sfxBuf && index.sfx[k]; if (!s || ac.state !== 'running') return;
  const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = sfxBuf; n.playbackRate.value = rate; g.gain.value = v; n.connect(g).connect(out); n.start(at || ac.currentTime, s[0], s[1]);
}
const VOL = { tap: .4, tick: .7, coin: .6, jump: .5, shoot: .45, hit: .7, whoosh: .6, pop: .5 }, VARY = ['tap', 'hit', 'jump', 'shoot', 'pop', 'boom'];
export const snd = k => {
  const n = performance.now(); if (n - (last[k] || 0) < 45) return; last[k] = n;
  play(k, { v: VOL[k] ?? .8, rate: VARY.includes(k) ? .92 + Math.random() * .16 : 1 });
  if (['win', 'end', 'boom'].includes(k) && ac) { const g = musicBus.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.22, t, .03); g.setTargetAtTime(.5, t + .7, .3); }   // la musique s'efface
};
export const bell = (f, v = .8) => play('bell', { v, rate: f / 523.25 });
export const carol = () => { lastCarol = (lastCarol + 1) % CAROLS.length; return CAROLS[lastCarol]; };
export async function music(name) {               // nom de morceau, ou null pour le silence
  if (name === wanted && name !== 'carols') return; wanted = name; if (!ac || !index) return;
  const old = cur; cur = null; if (old) { old.g.gain.setTargetAtTime(0, ac.currentTime, name ? .15 : .03); old.n.stop(ac.currentTime + .8); old.n.onended = null; }
  if (!name) return;
  const list = name === 'carols', track = list ? carol() : name, buffer = await get(track).catch(() => null);
  if (!buffer || wanted !== name || cur) return;
  const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = buffer; n.loop = true; n.loopEnd = index.music[track]; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(1, ac.currentTime + .25);
  n.connect(g).connect(musicBus); n.start(); cur = { n, g };
  if (list) { n.stop(ac.currentTime + index.music[track] * 2); g.gain.setTargetAtTime(0, ac.currentTime + index.music[track] * 2 - 1.5, .4); n.onended = () => { if (wanted === 'carols') { cur = null; music('carols'); } }; }
}
export const preload = name => { if (ac && index) get(name).catch(() => {}); };
export const JINGLE = 'E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5/1.5 D5/.5 E5/4 F5 F5 F5/1.5 F5/.5 F5 E5 E5 E5/.5 E5/.5 E5 D5 D5 E5 D5/2 G5/2 E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5/1.5 D5/.5 E5/4 F5 F5 F5/1.5 F5/.5 F5 E5 E5 E5/.5 E5/.5 G5 G5 F5 D5 C5/4';
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const melody = s => s.split(' ').map(x => { const [n, d] = x.split('/'); return [440 * 2 ** ((SEMI[n[0]] + (n[1] - 4) * 12 - 9) / 12), +d || 1]; });
