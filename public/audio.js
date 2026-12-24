// Sons et musique 100 % synthétisés (mélodies du domaine public).
let ac, out, timer, song, pos, next;
const hz = n => { const m = /^([A-G])(#?)(\d)$/.exec(n); return 440 * 2 ** (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + !!m[2] + (m[3] - 4) * 12 - 9) / 12); };
const parse = s => s.trim().split(/\s+/).map(x => { const [n, d] = x.split('/'); return [n === '-' ? 0 : hz(n), +d || 1]; });
export const JINGLE = 'E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5/1.5 D5/.5 E5/4 F5 F5 F5/1.5 F5/.5 F5 E5 E5 E5/.5 E5/.5 E5 D5 D5 E5 D5/2 G5/2 E5 E5 E5/2 E5 E5 E5/2 E5 G5 C5/1.5 D5/.5 E5/4 F5 F5 F5/1.5 F5/.5 F5 E5 E5 E5/.5 E5/.5 G5 G5 F5 D5 C5/4';
const CAROLS = [[JINGLE, 200],
  ['G4 C5/.75 C5/.25 C5/1.5 D5/.5 E5/.75 E5/.25 E5/1.5 E5/.5 D5/.5 E5/.5 F5 B4 D5 C5/2 G4 C5/.75 C5/.25 C5/1.5 D5/.5 E5/.75 E5/.25 E5/1.5 E5/.5 D5/.5 E5/.5 F5 B4 D5 C5/2 -', 100],
  ['G4/1.5 A4/.5 G4 E4/3 G4/1.5 A4/.5 G4 E4/3 D5/2 D5 B4/3 C5/2 C5 G4/3 A4/2 A4 C5/1.5 B4/.5 A4 G4/1.5 A4/.5 G4 E4/3 A4/2 A4 C5/1.5 B4/.5 A4 G4/1.5 A4/.5 G4 E4/3 D5/2 D5 F5/1.5 D5/.5 B4 C5/3 E5/3 C5 G4 E4 G4/1.5 F4/.5 D4 C4/3', 110]];

export function unlock() {
  ac ??= new (window.AudioContext || window.webkitAudioContext)();
  if (!out) { out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); }
  return ac.resume();
}
export function note(f, d = .1, type = 'square', v = .15, at = 0, slide = 0) {
  if (!out || ac.state !== 'running') return;
  const t = at || ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d);
}
let noiseBuf;
function noise(d, v) {
  if (!out || ac.state !== 'running') return;
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = noiseBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(80, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d);
}
const arp = (fs, step, type = 'triangle', v = .25) => fs.forEach((f, i) => note(f, step * 2.5, type, v, out && ac.currentTime + .01 + i * step));
const FX = {
  tap: () => note(520, .05), jump: () => note(300, .15, 'square', .08, 0, 700), hit: () => note(200, .12, 'sawtooth', .15, 0, 70),
  coin: () => arp([988, 1319], .06, 'square', .09), bad: () => note(180, .3, 'sawtooth', .15, 0, 90), boom: () => noise(.5, .6),
  shoot: () => note(900, .1, 'square', .06, 0, 200), tick: () => note(700, .08, 'triangle', .3), go: () => note(1200, .4, 'triangle', .35),
  out: () => { note(500, .5, 'sawtooth', .15, 0, 60); noise(.3, .3); }, win: () => arp([523, 659, 784, 1047, 784, 1047], .11),
};
let last = {};
export const snd = k => { const n = performance.now(); if (n - (last[k] || 0) > 45) { last[k] = n; FX[k]?.(); } };

function gameLoop(seed) {               // boucle chiptune différente pour chaque jeu
  const scale = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 2, 5, 7, 9]][seed % 4], base = 196 * 2 ** ((seed * 5 % 12) / 12);
  let r = seed * 7919 + 13; const rand = () => (r = r * 16807 % 2147483647) / 2147483647;
  const bar = Array.from({ length: 16 }, () => rand() < .7 ? base * 2 * 2 ** (scale[rand() * 5 | 0] / 12) : 0);
  return [0, 5, 7, 0].flatMap(tr => bar.map(f => [f * 2 ** (tr / 12), .5]));
}
export function music(kind, seed = 0) { // 'carol' | 'game' | null
  clearInterval(timer); if (!kind || !out) return;
  const start = () => { let bpm; if (kind === 'carol') { const [s, b] = CAROLS[seed++ % CAROLS.length]; song = parse(s); bpm = b; } else { song = gameLoop(seed); bpm = 120 + seed % 5 * 12; } song.beat = 60 / bpm; pos = 0; };
  start(); next = ac.currentTime + .1;
  timer = setInterval(() => {
    while (next < ac.currentTime + .2) {
      if (next < ac.currentTime - 1) next = ac.currentTime;
      const [f, d] = song[pos], len = d * song.beat;
      if (f) { note(f, len * 1.1, 'triangle', kind === 'carol' ? .16 : .08, next); if (pos % 2 === 0) note(f / 4, len, 'square', .035, next); }
      next += len;
      if (++pos >= song.length) { if (kind === 'carol') { start(); next += 1; } else pos = 0; }
    }
  }, 50);
}
export const melody = parse;
