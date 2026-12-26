#!/usr/bin/env python3
"""Compose et synthétise toute la bande-son (musiques + bruitages) -> public/audio/.
Chants de Noël du domaine public, thèmes de jeu originaux. Dépendances : numpy, scipy, ffmpeg.
Usage : tools/compose.py [morceau …]"""
import json, re, subprocess, sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR, OUT = 48000, Path(__file__).resolve().parent.parent / 'public/audio'
rng = np.random.default_rng(24)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def midi(n):
    s, a, o = re.match(r'([A-G])([#b]?)(-?\d)', n).groups()
    return STEP[s] + (a == '#') - (a == 'b') + 12 * (int(o) + 1)
def notes(s):
    """'E5/1.5 -/2 C5' -> [(début, durée, midi)], durée totale (en temps)"""
    t, r = 0, []
    for x in s.replace('|', ' ').split():
        n, _, d = x.partition('/'); d = float(d or 1)
        if n != '-': r.append((t, d, midi(n)))
        t += d
    return r, t
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), '6': (0, 4, 7, 9), 'dim': (0, 3, 6), 'sus': (0, 5, 7), 'm6': (0, 3, 7, 9), '9': (0, 4, 10, 14)}
def chord(c):
    c, _, b = c.partition('/'); r, q = re.match(r'([A-G][#b]?)(.*)', c).groups()
    root = midi(r + '3'); return root, [root + i for i in QUAL[q]], midi((b or r) + '2')

# --- timbres : synthèse additive, un tableau mono par note
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x)
    return x
def noise(n): return rng.standard_normal(n)
def env(n, a, r):
    e = np.ones(n); a, r = min(n, int(a * SR)) or 1, min(n, int(r * SR)) or 1
    e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; return e
def add(f, d, parts, a=.002, r=.03, vib=0, det=(0,)):
    """parts = [(rapport, amplitude, décroissance/s)] ; det = désaccords en cents"""
    n = int(d * SR); t = np.arange(n) / SR; x = np.zeros(n)
    v = vib * np.sin(2 * np.pi * 5.3 * t) * np.clip(t * 3 - .4, 0, 1) / 5.3 if vib else 0
    for c in det:
        g, ph = f * 2 ** (c / 1200), rng.random() * 6.28
        for k, am, dc in parts:
            if g * k < 15000: x += am * np.exp(-dc * t) * np.sin(2 * np.pi * g * k * (t + v) + ph * k * bool(c))
    return x * env(n, a, r) / len(det) ** .6
H = lambda n, slope, dec=0, dk=0, odd=False: [(k, k ** -slope, dec + dk * k) for k in range(1, n + 1, 1 + odd)]
def celesta(m, d): return .5 * add(hz(m), max(d, 1.4), [(1, 1, 2.6), (2, .25, 4), (4, .3, 9), (6.2, .08, 16), (10.1, .05, 30)], r=.3)
def glock(m, d): return .34 * add(hz(m), 1.8, [(1, 1, 2.4), (2.76, .5, 5), (5.4, .28, 9), (8.9, .14, 16)], r=.4)
def vibes(m, d): x = .5 * add(hz(m), max(d, .4) + .9, [(1, 1, 1.6), (4, .22, 5), (10, .05, 18)], r=.4); return x * (1 + .18 * np.sin(2 * np.pi * 5.5 * np.arange(len(x)) / SR))
def marimba(m, d): return .62 * add(hz(m), .7, [(1, 1, 7), (3.95, .3, 18), (9.6, .1, 40)], r=.1) + .05 * np.pad(filt(noise(900), 900) * np.linspace(1, 0, 900) ** 2, (0, int(.7 * SR) - 900))
def pizz(m, d): return .5 * add(hz(m), .55, H(14, 1.1, 5, 1.7), a=.003, r=.1, det=(-4, 5))
def pluck(m, d): return .36 * add(hz(m), max(.35, d), H(22, .95, 2.5, 1.1), r=.08, det=(-9, 8))
def guitar(m, d): return .42 * add(hz(m), max(d, .3) + .25, H(18, 1.15, 1.6, .55), a=.002, r=.12, det=(-3, 3))
def piano(m, d):
    f = hz(m); return .5 * add(f, max(d, .3) + .35, [(k * (1 + .0004 * k * k) ** .5, k ** -1.35 * (.6 if k == 7 else 1), 1.1 + .55 * k) for k in range(1, 15)], a=.002, r=.22, det=(-1.5, 1.5))
def strings(m, d): return .26 * add(hz(m), d + .28, H(16, 1.25), a=min(.12, d * .4), r=.28, vib=.0042, det=(-13, -5, 4, 11))
def stacc(m, d): return .34 * add(hz(m), min(d, .22) + .12, H(16, 1.1, 3), a=.012, r=.12, det=(-10, 0, 9))
def pad(m, d): return .2 * add(hz(m), d + .6, H(8, 1.6), a=.35, r=.6, det=(-14, -4, 6, 15))
def choir(m, d):
    f = hz(m); P = [(k, k ** -.7 * (np.exp(-((f * k - 750) / 260) ** 2) + .7 * np.exp(-((f * k - 1150) / 260) ** 2) + .22 * np.exp(-((f * k - 2800) / 500) ** 2) + .1), 0) for k in range(1, 19)]
    return .3 * add(f, d + .3, P, a=.14, r=.32, vib=.006, det=(-14, -5, 5, 13))
def brass(m, d):
    n = int((d + .1) * SR); t = np.arange(n) / SR; f = hz(m); b = np.clip(t / .06, 0, 1) * (.72 + .28 * np.exp(-3 * t)); x = np.zeros(n)
    for c in (-6, 6):
        g = f * 2 ** (c / 1200)
        for k in range(1, 17):
            if g * k < 12000: x += k ** -.75 * b ** (1 + k * .32) * np.sin(2 * np.pi * g * k * t + c)
    return .19 * x * env(n, .018, .09)
def flute(m, d): n = int((d + .08) * SR); return .42 * add(hz(m), d + .08, [(1, 1, 0), (2, .22, 0), (3, .1, 0), (4, .03, 0)], a=.045, r=.08, vib=.005) + .012 * filt(noise(n), 1500, 6000) * env(n, .03, .06)
def clar(m, d): return .3 * add(hz(m), d + .06, H(15, 1.05, odd=True) + [(2, .06, 0)], a=.025, r=.06, vib=.003)
def lead(m, d): return .2 * add(hz(m), d + .05, H(18, 1., 0, .12), a=.006, r=.05, vib=.005, det=(-8, 8))
def square(m, d): return .24 * add(hz(m), d + .02, H(17, 1., 1.2, odd=True), a=.003, r=.03)
def organ(m, d): return .2 * add(hz(m), d + .05, [(1, 1, 0), (2, .7, 0), (3, .4, 0), (4, .45, 0), (6, .2, 0), (8, .25, 0)], a=.012, r=.05, det=(-5, 5))
def upright(m, d): return .85 * add(hz(m), max(.25, d * .95), H(9, 1.5, 1.6, .9), a=.006, r=.07)
def sbass(m, d): return .62 * np.tanh(1.5 * add(hz(m), d * .92, H(10, 1.15, 1.5, .8), a=.004, r=.03))
def tuba(m, d): return .6 * add(hz(m), d * .8, H(9, 1.4, 1), a=.025, r=.06)
INST = {k: v for k, v in globals().items() if callable(v) and k in 'celesta glock vibes marimba pizz pluck guitar piano strings stacc pad choir brass flute clar lead square organ upright sbass tuba'.split()}
cached = lru_cache(None)(lambda i, m, d: INST[i](m, d))

def dec(n, k): return np.exp(-k * np.arange(n) / SR)
def sweep(n, f0, f1, k): return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * dec(n, k)) / SR)
def bells(n=9000, seed=1):
    r = np.random.default_rng(seed); t = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * r.uniform(4200, 11500) * t + r.random() * 6) * np.exp(-r.uniform(14, 34) * t) * (t > (o := r.uniform(0, .012))) for _ in range(26)) * .05
DR = {
    'k': lambda: .95 * sweep(15000, 165, 46, 34) * dec(15000, 11) + .1 * np.pad(filt(noise(300), 1500), (0, 14700)),
    's': lambda: .3 * filt(noise(11000), 1100, 9500) * dec(11000, 20) + .35 * sweep(11000, 250, 185, 40) * dec(11000, 26),
    'b': lambda: .22 * filt(noise(9000), 1800, 8000) * env(9000, .02, .14),                                   # balai
    'h': lambda: .16 * filt(noise(3000), 7500) * dec(3000, 85), 'o': lambda: .14 * filt(noise(12000), 7000) * dec(12000, 15),
    'c': lambda: .32 * filt(sum(np.pad(noise(7000) * dec(7000, 34), (o, 1500 - o)) for o in (0, 480, 1000)), 900, 6500),
    'j': lambda: bells(), 'J': lambda: 1.5 * bells(14000, 3),                                              # grelots
    'r': lambda: .35 * np.sin(2 * np.pi * 1720 * np.arange(2200) / SR) * dec(2200, 95), 'w': lambda: .4 * np.sin(2 * np.pi * 880 * np.arange(4000) / SR) * dec(4000, 55),
    't': lambda: .7 * sweep(15000, 190, 96, 16) * dec(15000, 11), 'T': lambda: .9 * (sweep(42000, 84, 73, 9) + .4 * sweep(42000, 126, 110, 9)) * dec(42000, 4.2),
    'y': lambda: .17 * filt(noise(70000), 3800) * dec(70000, 3.2), 'x': lambda: .1 * filt(noise(3600), 5200, 12000) * env(3600, .025, .04),
}
drum = lru_cache(None)(lambda k: DR[k]())
IR = None
def reverb(x, secs=1.9, wet=1):
    global IR
    if IR is None:
        n = int(secs * SR); t = np.arange(n) / SR; r = np.random.default_rng(7)
        IR = np.stack([filt(r.standard_normal(n) * np.exp(-3.6 * t), 180, 5200) * np.clip(t / .012, 0, 1) for _ in 'LR']); IR /= np.sqrt((IR ** 2).sum(1, keepdims=True))
    return wet * np.stack([fftconvolve(x[i], IR[i]) for i in (0, 1)])

class Track:
    def __init__(s, bpm, beats, bar=4, swing=0, loop=True):
        s.q, s.beats, s.bar, s.sw, s.loop = 60 / bpm, beats, bar, swing, loop
        s.n = int(round(beats * s.q * SR)); s.dry = np.zeros((2, s.n + 5 * SR)); s.wet = np.zeros_like(s.dry); s.mels, s.prog = [], []
    def at(s, b): f = b % 1; return b + (s.sw * .33 if s.sw and abs(f - .5) < .02 else 0)
    def put(s, x, b, g=1, pan=0, rv=.2, hum=.004):
        i = max(0, int((s.at(b) * s.q + rng.normal(0, hum) * (b > 0)) * SR)); x = x[:s.dry.shape[1] - i]; l = np.stack([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])[:, None] * x * g
        s.dry[:, i:i + len(x)] += l; s.wet[:, i:i + len(x)] += l * rv
    def mel(s, inst, line, g=1, pan=0, rv=.25, at=0, tr=0, harm=None): s.mels.append((inst, line, g, pan, rv, at, tr, harm))   # différé : l'harmonie dépend des accords
    def below(s, t, m):                                                                        # note de l'accord courant sous la mélodie
        pcs = next(({n % 12 for n in c[1]} for a, d, c in reversed(s.prog) if a <= t + .01), {m % 12}); return next(-i for i in range(3, 13) if (m - i) % 12 in pcs)
    def _mel(s, inst, line, g, pan, rv, at, tr, harm):
        for t, d, m in notes(line)[0]:
            v = g * (1.08 if (at + t) % s.bar == 0 else .96 if (at + t) % 1 == 0 else .88) * rng.uniform(.94, 1.04)
            for h in (0,) + tuple(s.below(at + t, m) if h == 'c' else h for h in ((harm,) if isinstance(harm, (int, str)) else harm or ())): s.put(cached(inst, m + tr + h, round(d * s.q, 3)), at + t, v * (1 if h == 0 else .6), pan, rv)
    def drums(s, pats, a=0, b=None, g=1):
        """pats = {'k': 'x...x...'} : motif d'une mesure découpé uniformément, X = accent, o = faible"""
        for k, p in pats.items():
            for bar in range(int(a), int(s.beats if b is None else b), s.bar):
                for i, ch in enumerate(p):
                    if ch != '.': s.put(drum(k), bar + i * s.bar / len(p), g * dict(X=1.15, x=.85, o=.45)[ch] * rng.uniform(.9, 1.05), dict(h=.3, o=.3, j=-.35, J=-.3, x=-.25, r=.4, w=-.4, t=.2).get(k, 0), .28 if k in 'scyTt' else .1)
    def chords(s, prog, a=0):
        """'C G | Am F' : mesures séparées par |, accords répartis également dans la mesure"""
        for i, bar in enumerate(prog.split('|')):
            cs = bar.split(); d = s.bar / len(cs)
            for j, c in enumerate(cs): yield a + i * s.bar + j * d, d, chord(c)
    def comp(s, inst, prog, style, g=.5, pan=0, rv=.25, a=0, oct=0):
        for t, d, (root, ch, bass) in s.chords(prog, a):
            v = sorted(55 + (n - 55) % 12 + 12 * oct for n in ch)                         # position serrée stable
            if style == 'hold': [s.put(cached(inst, n, round(d * s.q, 3)), t, g, pan + .25 * (i - 1), rv) for i, n in enumerate(v)]
            elif style == 'off': [s.put(cached(inst, n, round(.3 * s.q, 3)), t + o, g, pan, rv) for o in ([1, 3] if d == 4 else [1] if d <= 2 else [1, 2]) for n in v]
            elif style == 'up': [s.put(cached(inst, n, round(.22 * s.q, 3)), t + o + .5, g, pan, rv) for o in range(int(d)) for n in v]
            elif style.startswith('arp'):
                st = float(style[3:] or .5); w = v + [v[0] + 12] + (v[:0:-1] if len(v) == 3 else [v[1] + 12])
                for i in range(int(round(d / st))): s.put(cached(inst, w[i % len(w)], round(st * s.q * 1.2, 3)), t + i * st, g * (1.1 if i % 4 == 0 else .85), pan + .3 * np.sin(i), rv)
            elif set(style) <= set('x.'):                                                 # rythme écrit sur l'accord
                st = d / len(style); [s.put(cached(inst, n, round(st * s.q * .9, 3)), t + i * st, g, pan, rv) for i, ch_ in enumerate(style) if ch_ == 'x' for n in v]
    def bass(s, inst, prog, style, g=.8, a=0):
        s.prog = cs = list(s.chords(prog, a))
        for i, (t, d, (root, ch, b)) in enumerate(cs):
            nx = cs[(i + 1) % len(cs)][2][2]; b = b if b >= 28 else b + 12; f = b + 7 if b < 40 else b - 5
            if style == 'two': seq = [(o, 1 if d > 1 else d, b if o % 4 == 0 else f) for o in range(0, int(max(1, d)), 2)] if d != 3 else [(0, 1, b)]
            elif style == 'walk': tone = [b, b + ch[1] - ch[0], b + 7, nx + (1 if nx < b + 7 else -1)]; seq = [(o, 1, tone[(o if d == 4 else o * 2 + (o > 0)) % 4]) for o in range(int(d))]
            elif style == 'oct': seq = [(o / 2, .5, b + 12 * (o % 2)) for o in range(int(d * 2))]
            elif style == 'drive': seq = [(o / 2, .5, b) for o in range(int(d * 2))]
            elif style == 'waltz': seq = [(0, 1, b)]
            elif style == 'long': seq = [(0, d, b)]
            else: st = d / len(style); seq = [(k * st, st * 1.6, dict(x=b, f=f, o=b + 12)[c]) for k, c in enumerate(style) if c != '.']
            for o, l, m in seq: s.put(cached(inst, m, round(l * s.q, 3)), t + o, g, 0, .05)
    def render(s, level=.2):
        for m in s.mels: s._mel(*m)
        m = s.dry.copy(); w = reverb(s.wet)[:, :m.shape[1]]; m += w * .9
        if s.loop: tail = m[:, s.n:]; m = m[:, :s.n].copy(); m[:, :tail.shape[1]] += tail[:, :s.n]     # queue repliée : boucle sans couture
        e = np.sqrt(fftconvolve(np.concatenate([m, m], 1).mean(0) ** 2 if s.loop else m.mean(0) ** 2, np.ones(4800) / 4800, 'same').clip(1e-9)); e = e[-m.shape[1]:] if s.loop else e
        m *= (1 / np.maximum(1, e / (np.sqrt(np.mean(e ** 2)) * 1.25)) ** .5)[None]                    # compression douce
        m = np.stack([filt(x, 38) - .48 * filt(x, None, 150, 1) + .55 * filt(x, 3500, None, 1) for x in m]);                # égalisation pour haut-parleurs TV
        m *= level / np.sqrt(np.mean(m ** 2)); return np.tanh(m * 1.05) / 1.05

# --- chants de Noël (domaine public)
def jingle():
    A = 'E5 E5 E5/2 | E5 E5 E5/2 | E5 G5 C5/1.5 D5/.5 | E5/4 | F5 F5 F5/1.5 F5/.5 | F5 E5 E5 E5/.5 E5/.5 | '; mel = A + 'E5 D5 D5 E5 | D5/2 G5/2 | ' + A + 'G5 G5 F5 D5 | C5/4'
    P = 'C|C|C|C7|F|C|D7|G7|C|C|C|C7|F|C|G7|C'; t = Track(196, 160, swing=.5)
    V = 'G4 E5 D5 C5 | G4/3 G4/.5 G4/.5 | G4 E5 D5 C5 | A4/4 | A4 F5 E5 D5 | B4/4 | G5 G5 F5 D5 | E5/4'
    t.mel('glock', 'G5/.5 E5/.5 G5/.5 E5/.5 C6/2 | G5/.5 E5/.5 G5/.5 E5/.5 C5/2 | F5/.5 E5/.5 D5/.5 C5/.5 B4 D5 | G5 G4 G4/2', .5, .3); I = 'C|C|F G7|C G7'
    t.mel('clar', V, .8, -.2, at=16); t.mel('pizz', V, .3, .4, at=16, tr=12); VP = 'C|C|C|F|F|G7|G7|C'
    t.mel('brass', mel, .85, -.1, at=48, harm='c'); t.mel('glock', mel, .32, .35, at=48, tr=12); t.mel('vibes', 'E5/3 -|D5/3 -|C5/3 -|Bb4/3 -|A4/3 -|G4/3 -|F#4/3 -|F4/3 -|E5/3 -|D5/3 -|C5/3 -|Bb4/3 -|A4/3 -|G4/3 -|F4/3 -|E4/3 -', .28, .3, at=48)
    t.mel('choir', A + 'G5 G5 F5 D5 | C5/4', .6, 0, at=112, harm=('c', -12)); t.mel('brass', '-/3 G4/.5 G4/.5|C5 -/3|-/3 G4/.5 G4/.5|C5 -/3|-/2 A4 A4|G4 -/3|-/2 F5 D5|C5 G4 C5 -', .5, .35, at=112); t.mel('glock', 'C6/.5 G5/.5 E5/.5 G5/.5 C6 -|' * 4, .25, .4, at=144); VE = 'C|F G7|C|F G7'
    P = '|'.join([I, VP, P, 'C|C|C|C7|F|C|G7|C', VE]); t.bass('upright', P, 'walk', .75); t.comp('piano', P, 'off', .24, .25); t.comp('guitar', P, 'off', .16, -.45)
    t.drums({'j': 'xoxoxoxo', 'k': 'x...', 'b': '.x.x'}, 0, 48); t.drums({'j': 'xoxoxoxo', 'k': 'x.x.', 's': '.x.x', 'h': 'x.xxx.xx'}, 48); t.drums({'y': 'x...'}, 48, 52); t.drums({'y': 'x...'}, 112, 116); return t
def tannenbaum():
    A = 'G4 | C5/.75 C5/.25 C5/1.5 D5/.5 | E5/.75 E5/.25 E5/1.5 E5/.5 | D5/.5 E5/.5 F5 B4 | D5 C5 '; B = 'G5/.5 G5/.5 | E5 A5/1.5 G5/.5 | G5/.5 F5/.5 F5/1.5 F5/.5 | D5 G5/1.5 F5/.5 | F5/.5 E5/.5 E5 '
    t = Track(92, 54, 3); P = 'C|C G7|C|Dm G7|G7 C'; Pa = 'C|C|Dm G7|G7 C'
    t.mel('celesta', 'E5/.5 G5/.5 C6/.5 G5/.5 E5/.5 G5/.5', .4, .3); full = A + A + B + A
    t.mel('strings', full, .62, -.1, at=2); t.mel('choir', B + A, .5, .1, at=2 + 24); t.mel('celesta', full, .42, .3, at=2, tr=12); PR = 'C|' + Pa + '|' + Pa + '|C F|F G7|G7|G7 C|' + Pa + '|C'
    t.comp('pad', PR, 'hold', .38); t.comp('piano', PR, 'arp.5', .3, .2, oct=0); t.bass('upright', PR, 'long', .5); t.drums({'j': 'x.oo.o'}); return t
def silent():
    M = 'G4/1.5 A4/.5 G4 | E4/3 | G4/1.5 A4/.5 G4 | E4/3 | D5/2 D5 | B4/3 | C5/2 C5 | G4/3 | A4/2 A4 | C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 | E4/3 | A4/2 A4 | C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 | E4/3 | D5/2 D5 | F5/1.5 D5/.5 B4 | C5/3 | E5/3 | C5/1 G4/1 E4/1 | G4/1.5 F4/.5 D4 | C4/3 | C4/2 -'
    P = 'C|C|C|C|G7|G7|C|C7|F|F|C|C|F|F|C|C|G7|G7|C|Am|C/G|G7|C|C'; t = Track(104, 78, 3)
    t.mel('celesta', 'C6/.5 G5/.5 E5/.5 G5/.5 C6/.5 E6/.5 | D6/.5 B5/.5 G5/.5 F5/.5 D5/.5 B4/.5', .3, .3); P = 'C|G7|' + P
    t.mel('choir', M, .8, 0, .5, at=6, harm=-12); t.mel('celesta', M, .42, .25, .5, at=6, tr=12); t.mel('flute', 'E5/3|G5/3|E5/3|G5/3|F5/3|D5/3|E5/3|C6/3|A5/3|F5/3|E5/3|G5/3|', .22, -.4, .5, at=42)
    t.comp('guitar', P, 'arp.5', .36, .15, .35); t.comp('pad', P, 'hold', .32, 0, .4); t.bass('upright', P, 'long', .42); t.drums({'J': 'o.....'}); return t
def deck():
    a = 'G5/1.5 F5/.5 E5 D5 | C5 D5 E5 C5 | D5/.5 E5/.5 F5/.5 D5/.5 E5/1.5 D5/.5 | C5 B4 C5/2 | '
    M = a + a + 'D5/1.5 E5/.5 F5 D5 | E5/1.5 F5/.5 G5 D5 | E5/.5 F#5/.5 G5 A5/.5 B5/.5 C6 | B5 A5 G5/2 | G5/1.5 F5/.5 E5 D5 | C5 D5 E5 C5 | A5/.5 A5/.5 A5/.5 A5/.5 G5/1.5 F5/.5 | E5 D5 C5/2 |'
    P = 'C|C|G7 C|G7 C|C|C|G7 C|G7 C|G7|C G|C G|D7 G|C|C|F C|G7 C'; t = Track(152, 136)
    t.mel('glock', 'C6 G5 E5 G5 | F5 A5 G5 -', .4, .3); t.mel('stacc', M, .8, -.25, at=8, harm=-12); t.mel('pizz', M, .5, .3, at=8); t.mel('brass', M, .72, 0, at=72, harm='c'); t.mel('flute', M, .35, .3, at=72, tr=12); t.mel('strings', 'C6/4|G5/4|D6/2 C6/2|B5/2 C6/2|' * 2 + 'G5/4|C6/4|G5/4|A5/2 G5/2|C6/4|G5/4|C6/4|B5/2 C6/2', .3, .4, at=72)
    P = 'C|F G7|' + P + '|' + P; t.bass('tuba', P, 'two', .75); t.comp('pizz', P, 'off', .36, .3); t.drums({'j': 'xoxoxoxo', 'k': 'x.o.', 'b': '.x.x'}, 0, 72); t.drums({'J': 'x.x.x.x.', 'k': 'x.x.', 's': '.x.x', 'h': 'xxxxxxxx'}, 72); t.drums({'y': 'x...'}, 72, 76); return t
def wewish():
    M = 'G4 | C5 C5/.5 D5/.5 C5/.5 B4/.5 | A4 A4 A4 | D5 D5/.5 E5/.5 D5/.5 C5/.5 | B4 G4 G4 | E5 E5/.5 F5/.5 E5/.5 D5/.5 | C5 A4 G4/.5 G4/.5 | A4 D5 B4 | C5/2 '
    R = 'G4 | C5 C5 C5 | B4/2 B4 | C5 B4 A4 | G4/2 D5 | E5 D5 C5 | G5 G4 G4/.5 G4/.5 | A4 D5 B4 | C5/2 '; Pm, Pr = 'C|F|D7|G|E7|Am|F G7|C', 'C|G|D7|G|C|C|F G7|C'
    t = Track(168, 108, 3); P = '|'.join(['C|G7|C|G7', Pm, Pr, Pm, Pm]); t.mel('celesta', 'C6/.5 G5/.5 E5/.5 G5/.5 C6 | B5/.5 G5/.5 F5/.5 G5/.5 B5 |' * 2, .4, .3)
    t.mel('clar', M, .75, -.2, at=11); t.mel('choir', R, .7, 0, at=35, harm=-12); t.mel('glock', R, .3, .3, at=35, tr=12); t.mel('brass', M, .75, 0, at=59, harm=-12); t.mel('strings', M, .6, .2, at=83, tr=12); t.mel('brass', M, .6, -.2, at=83); t.mel('glock', M, .35, .4, at=83, tr=12)
    t.bass('tuba', P, 'waltz', .8); t.comp('pizz', P, 'off', .4, .3); t.comp('strings', P, 'hold', .2, -.2); t.drums({'j': 'x.x.x.', 'k': 'x..', 'b': '.xx'}); t.drums({'s': '.oo'}, 60); return t
def carol():
    O = 'Bb5/1 A5/.5 Bb5/.5 G5/1 |'; t = Track(172, 144, 3); P = 'Gm|Gm|Gm|Gm|' + 'Gm|Gm/F|Eb|D|Gm|Gm/F|Eb|D7|' + 'Gm|Cm|Eb|D7|Gm|Cm|Eb|D7|' + 'Gm|F|Eb|D7|Gm|F|Eb|D7|' + 'Gm|Gm/F|Eb|D7|Gm|Gm/F|Eb|D7|' + 'Gm|Cm|D7|Gm|Gm|Cm|D7|Gm|Gm|Gm|Gm|Gm'
    t.mel('celesta', O * 48, .42, .3, .4); t.mel('stacc', O * 32, .5, -.3, at=24); t.mel('glock', O * 24, .26, .4, .4, at=60)
    t.mel('strings', 'G4/3|F4/3|Eb4/3|D4/3|G4/3|F4/3|Eb4/3|D4/3|', .5, -.1, at=12); t.mel('choir', 'D5/3|Eb5/3|G5/3|F#5/3|G5/3|G5/3|Bb5/3|A5/3|', .6, 0, .5, at=36, harm=-12); t.mel('brass', 'G4/2 Bb4|A4/2 C5|Bb4/2 G4|F#4/2 D4|G4/2 Bb4|A4/2 C5|Bb4 C5 D5|D5/3|', .7, .1, at=60, harm=-12); t.mel('choir', 'G5/3|F5/3|Eb5/3|D5/3|' * 2, .65, 0, .5, at=84, harm=-12); t.mel('brass', 'G4/3|F4/3|Eb4/3|D4/3|' * 2, .5, -.2, at=84, harm=-12); t.mel('strings', 'D6/3|C6/3|D6/3|D6/3|' * 2, .4, .2, at=108)
    t.bass('upright', P, 'waltz', .6); t.comp('pad', P, 'hold', .3); t.drums({'T': 'x..'}, 36); t.drums({'J': 'x.x.x.'}, 24); t.drums({'k': 'x..', 's': '..o'}, 60, 132); t.drums({'y': 'x..'}, 60, 63); t.drums({'y': 'x..'}, 84, 87); return t
def joy():
    M = 'C5 B4/.75 A4/.25 | G4/1.5 F4/.5 | E4 D4 | C4/1.5 G4/.5 | A4/1.5 A4/.5 | B4/1.5 B4/.5 | C5/1.5 C5/.5 | C5/.5 B4/.5 A4/.5 G4/.5 | G4/.75 F4/.25 E4/.5 C5/.5 | C5/.5 B4/.5 A4/.5 G4/.5 | G4/.75 F4/.25 E4/.5 E4/.5 | E4/.5 E4/.5 E4/.5 E4/.25 F4/.25 | G4/1.5 F4/.25 E4/.25 | D4/.5 D4/.5 D4/.5 D4/.25 E4/.25 | F4/1.5 E4/.25 D4/.25 | C4/.5 C5/1 A4/.5 | G4/.75 F4/.25 E4/.5 F4/.5 | E4 D4 | C4/2 | -/2'
    P = 'C|C|C G|C|F|G|C|C|C|C|C|C|C|G7|G7|C F|C F|C G7|C|C G7'; t = Track(104, 84, 2); t.mel('glock', 'C6/.5 G5/.5 E5/.5 G5/.5 | D6/.5 B5/.5 G5/.5 B5/.5', .35, .3)
    t.mel('brass', M, .8, 0, at=4, harm=-12); t.mel('celesta', M, .35, .35, at=4, tr=12); t.mel('choir', M, .75, 0, .4, at=44, harm=-12); t.mel('brass', M, .55, -.25, at=44, harm=-12); t.mel('strings', M, .5, .25, at=44, tr=12)
    P = 'C|G7|' + P + '|' + P; t.bass('tuba', P, 'long', .6); t.comp('strings', P, 'hold', .3); t.comp('pizz', P, 'arp.5', .3, .35); t.drums({'T': 'x.'}, 4); t.drums({'J': 'x.x.', 'h': 'xxxx', 's': '.x'}, 4); t.drums({'y': 'x.'}, 44, 46); return t

# --- thèmes de jeu originaux
def rush():
    P = 'Am|F|C|G|Am|F|Dm|E7'; t = Track(152, 96); PP = '|'.join([P] * 3); t.bass('sbass', PP, 'oct', .6); t.comp('pluck', PP, 'arp.5', .5, .2, oct=1)
    A = 'A5/.5 -/.5 E5/.5 A5/.5 C6 B5/.5 A5/.5 | A5 F5 -/.5 C5/.5 F5/.5 A5/.5 | G5/.5 -/.5 E5/.5 G5/.5 C6 B5/.5 G5/.5 | D6/1.5 B5/.5 G5/2 | A5/.5 -/.5 E5/.5 A5/.5 C6 D6/.5 E6/.5 | F6 E6/.5 C6/.5 A5/2 | D6/.5 C6/.5 A5/.5 F5/.5 D5/.5 F5/.5 A5/.5 C6/.5 | B5/1.5 G#5/.5 E5/2'
    B = 'E6/3 D6/.5 C6/.5 | A5/3 F5 | G5/3 C6/.5 D6/.5 | B5/4 | E6/3 D6/.5 C6/.5 | F6/2 E6 C6 | D6 C6/.5 A5/1.5 F5 | G#5/2 B5/2'
    t.mel('lead', A, .8, -.1); t.mel('lead', B, .8, -.1, at=32, harm=-12); t.mel('strings', B, .4, .3, at=32); t.mel('lead', A, .8, -.1, at=64); t.mel('glock', A, .4, .3, at=64, tr=12)
    t.drums({'k': 'x.x.x.x.', 's': '..x...x.', 'h': '.x.x.x.x', 'j': 'xoxoxoxo'}); t.drums({'y': 'x...'}, 32, 36); t.drums({'y': 'x...'}, 0, 4); t.drums({'t': '....xxxx'}, 28, 32); t.drums({'t': '....xxxx'}, 60, 64); return t
def sneaky():
    P = 'Dm|Dm|Gm|A7|Dm|Bb|Gm A7|Dm'; t = Track(116, 64, swing=.45); PP = P + '|' + P; t.bass('upright', PP, 'x..fx.f.', .85); t.comp('pizz', PP, 'up', .34, .35)
    A = '-/.5 D5/.5 F5/.5 A5/.5 G#5 A5 | -/.5 A5/.5 Bb5/.5 A5/.5 F5/.5 D5/1.5 | -/.5 G5/.5 Bb5/.5 D6/.5 C#6 D6 | C#6/.5 Bb5/.5 A5/.5 G5/.5 E5/.5 C#5/1.5 | -/.5 D5/.5 F5/.5 A5/.5 G#5 A5 | D6/.5 -/.5 Bb5/.5 F5/.5 D5 F5 | G5/.5 Bb5/.5 A5/.5 G5/.5 E5 C#5 | D5/1.5 A4/.5 D5/2'
    t.mel('clar', A, .8, -.2); t.mel('marimba', A, .7, .2, at=32); t.mel('clar', 'F5/4|E5/4|D5/4|E5/4|F5/4|F5/4|D5/2 E5/2|D5/4', .35, -.3, at=32); t.mel('glock', '-/3 D6/.5 A5/.5|-/4|-/3 G5/.5 D6/.5|-/4|' * 4, .3, .4)
    t.drums({'k': 'x..ox...', 's': '..x...x.', 'r': 'x.xx.xx.', 'x': 'xxxxxxxx', 'j': '..o...o.'}); return t
def race():
    P = 'D|D|G|A|D|Bm|G|A'; Q = 'Bm|G|D|A|Bm|G|Em|A7'; t = Track(164, 96); PP = '|'.join([P, Q, P]); t.bass('sbass', PP, 'drive', .62); t.comp('guitar', PP, 'x.xx.xx.', .32, -.4); t.comp('organ', PP, 'hold', .22, .3)
    A = 'D5/.5 F#5/.5 A5 A5/.5 B5/.5 A5 | F#5/.5 A5/.5 D6/2 A5 | B5/.5 B5/.5 G5 B5/.5 D6/.5 B5 | A5/1.5 G5/.5 E5/2 | D5/.5 F#5/.5 A5 A5/.5 B5/.5 A5 | D6/.5 C#6/.5 B5/2 F#5 | G5/.5 A5/.5 B5 D6 C#6/.5 B5/.5 | A5/4'
    B = 'F#6/1.5 E6/.5 D6 B5 | D6/2 B5/2 | A5/1.5 B5/.5 D6 F#6 | E6/4 | F#6/1.5 E6/.5 D6 B5 | G6/2 F#6 D6 | E6 D6 B5 G5 | A5/2 C#6/2'
    t.mel('brass', A, .8, 0, harm=-12); t.mel('lead', B, .8, -.1, at=32); t.mel('strings', B, .42, .3, at=32, tr=-12); t.mel('brass', A, .8, 0, at=64, harm='c'); t.mel('lead', A, .5, .3, at=64)
    t.drums({'k': 'x..xx...', 's': '..x...x.', 'h': 'xxxxxxxx', 'J': 'x.x.x.x.'}); t.drums({'y': 'x...'}, 0, 4); t.drums({'y': 'x...'}, 32, 36); t.drums({'s': '....xxxx'}, 28, 32); t.drums({'t': '....xxxx'}, 60, 64); return t
def puzzle():
    P = 'CM7|Am7|Dm7|G7|Em7|Am7|Dm7|G7'; t = Track(112, 64); PP = P + '|' + P; t.bass('upright', PP, 'x..x..f.', .65); t.comp('marimba', PP, 'arp.5', .5, .3); t.comp('pad', PP, 'hold', .3)
    t.mel('celesta', 'E5/.5 G5/.5 B5 A5/.5 G5/1.5 | E5/.5 G5/.5 C6 B5/.5 G5/1.5 | F5/.5 A5/.5 C6 D6/.5 C6/1.5 | B5/3 - | G5/.5 B5/.5 D6 C6/.5 B5/1.5 | A5/.5 C6/.5 E6 D6/.5 C6/1.5 | A5/.5 F5/.5 D5 F5/.5 A5/1.5 | G5/3 -', .7, -.2)
    t.mel('flute', 'G5/3 E5 | C5/4 | A5/3 F5 | D5/4 | B5/3 G5 | E5/2 A5/2 | F5/2 A5/2 | B5/4', .55, 0, at=32); t.mel('celesta', '-/2 B6/.5 G6/.5 E6|-/4|-/2 C7/.5 A6/.5 F6|-/4|' * 2, .28, .4, at=32)
    t.drums({'k': 'x..x..o.', 'r': '..x..x.x', 'x': 'xoxoxoxo', 'j': 'o...o...'}); return t
def tension():
    P = 'Em|Em|C|C|Am|Am|B7|B7'; t = Track(132, 64); PP = P + '|' + P; t.mel('stacc', ('E4/.5 E4/.5 G4/.5 E4/.5 A4/.5 E4/.5 B4/.5 A4/.5|' * 2 + 'E4/.5 E4/.5 G4/.5 E4/.5 C5/.5 E4/.5 B4/.5 G4/.5|' * 2 + 'E4/.5 E4/.5 A4/.5 E4/.5 C5/.5 E4/.5 B4/.5 A4/.5|' * 2 + 'D#4/.5 D#4/.5 F#4/.5 D#4/.5 A4/.5 D#4/.5 B4/.5 A4/.5|' * 2) * 2, .85, -.3)
    t.bass('sbass', PP, 'x..x..x.', .6); t.mel('brass', 'E4/3 G4|B4/4|C5/3 B4|G4/4|A4/3 C5|E5/4|D#5/2 B4/2|F#4/4', .6, .1, at=32, harm=-12); t.mel('glock', '-/2 B5/.5 E6/.5 -|-/4|-/2 G5/.5 C6/.5 -|-/4|' * 4, .3, .4, .5); t.comp('pad', PP, 'hold', .28)
    t.drums({'T': 'x...x.x.', 'x': 'xoxoxoxo'}); t.drums({'k': 'x..x..x.', 's': '....x...', 'J': '..x...x.'}, 32); t.drums({'t': '....xxxx'}, 28, 32); return t
def space():
    P = 'Fm|Db|Ab|Eb|Fm|Db|Bbm|C7'; t = Track(118, 64); PP = P + '|' + P; t.comp('pluck', PP, 'arp.25', .4, .1, .45, oct=1); t.comp('pad', PP, 'hold', .42, 0, .5); t.bass('sbass', PP, 'x..x..x.', .6)
    t.mel('flute', 'C6/3 Ab5 | F5/4 | Eb6/3 C6 | Bb5/4 | C6/3 Ab5 | F6/2 Eb6/2 | Db6/2 Bb5/2 | G5/4', .5, -.1, .5); t.mel('lead', 'F5/.5 Ab5/.5 C6 -/.5 Bb5/.5 Ab5 | F5/.5 Ab5/.5 Db6 -/.5 C6/.5 Ab5 | Eb5/.5 Ab5/.5 C6 -/.5 Eb6/.5 C6 | Bb5/2 G5/2 | F5/.5 Ab5/.5 C6 -/.5 Bb5/.5 Ab5 | F6 Eb6 Db6 Ab5 | Bb5 Db6 F6 Db6 | E6/2 C6/2', .6, .1, .4, at=32)
    t.drums({'k': 'x...x...x...x...', 'h': '..x...x...x...x.', 'c': '....x.......x...', 'x': 'xoxoxoxoxoxoxoxo'}); return t
def waltz():
    P = 'G|Em|C|D7|G|Em|Am D7|G|C|G|Am|D7|G|E7|Am D7|G'; t = Track(158, 96, 3); PP = P + '|' + P
    A = 'D5/2 B5|G5/3|E5/2 C6|A5/3|B5 D6 B5|G5/2 E5|A5 C6 F#5|G5/3|E5 G5 C6|B5/2 D5|C5 E5 A5|F#5/2 D5|G5 B5 D6|E6/2 D6|C6 A5 F#5|G5/3'
    t.mel('celesta', A, .75, .2, .4); t.mel('strings', A, .6, -.2, .35, at=48); t.mel('flute', A, .4, .3, at=48, tr=12); t.mel('celesta', '-/1 D6/.5 B5/.5 G5/.5 B5/.5|' * 2 + '-/1 E6/.5 C6/.5 G5/.5 C6/.5|-/1 D6/.5 A5/.5 F#5/.5 A5/.5|' + '-/3|' * 12, .25, .4, at=48)
    t.bass('upright', PP, 'waltz', .75); t.comp('pizz', PP, 'off', .4, .3); t.comp('strings', PP, 'hold', .2); t.drums({'j': 'x.o.o.', 'b': '.xx', 'k': 'o..'}); return t
def quiz():
    P = 'F6|D7|Gm7|C7|Am7|D7|Gm7 C7|F6'; t = Track(138, 64, swing=.55); PP = P + '|' + P; t.bass('upright', PP, 'walk', .8); t.comp('piano', PP, '..x..x..', .3, .3)
    t.mel('vibes', 'C5/.5 D5/.5 F5 A5/.5 C6/1.5|A5/.5 F#5/.5 D5 -/2|Bb4/.5 D5/.5 F5 G5/.5 Bb5/1.5|G5/.5 E5/.5 C5 -/2|C6/.5 B5/.5 C6 A5/.5 E5/1.5|F#5/.5 A5/.5 C6 D6 -|Bb5/.5 A5/.5 G5/.5 F5/.5 E5/.5 G5/.5 Bb5|A5/.5 F5/2 -/1.5', .85, -.2)
    t.mel('clar', 'A5/1.5 G5/.5 F5 D5|F#5/3 -|Bb5/1.5 A5/.5 G5 F5|E5/3 -|C6/1.5 B5/.5 A5 E5|D5/.5 F#5/.5 A5 C6 -|D6/.5 C6/.5 Bb5/.5 G5/.5 E5/.5 C5/.5 E5|F5/2 -/2', .7, .1, at=32); t.drums({'h': 'x..xx..x' , 'b': '.x.x', 'k': 'o.o.', 'j': '.o.o'}); return t
def fair():
    P = 'C|C|G7|G7|Dm|G7|C|C|F|F|C|A7|D7|G7|C|C'; t = Track(140, 128); PP = P + '|' + P
    A = 'E5/.5 F5/.5 E5/.5 D#5/.5 E5 G5|C6 G5 E5/2|D5/.5 E5/.5 D5/.5 C#5/.5 D5 F5|B5 G5 F5/2|F5/.5 G5/.5 F5/.5 E5/.5 F5 A5|D6 B5 G5 F5|E5 G5 C6 E6|C6/2 -/2|A5 C6 F6/.5 E6/.5 D6|C6 A5 F5/2|G5 C6 E6/.5 D6/.5 C6|A5 E5 C#5/2|F#5/.5 G5/.5 A5 D6 C6|B5/.5 A5/.5 G5 F5 D5|C5 E5 G5 B5|C6/2 -/2'
    t.mel('organ', A, .8, -.1, harm=-12); t.mel('glock', A, .3, .35, at=0, tr=12); t.mel('organ', A, .7, -.1, at=64, harm=-12); t.mel('flute', A, .5, .3, at=64, tr=12); t.bass('tuba', PP, 'two', .85); t.comp('organ', PP, 'off', .26, .3)
    t.drums({'k': 'x.x.', 's': '.x.x', 'j': 'xoxoxoxo', 'w': '.......x'}); t.drums({'y': 'x...'}, 64, 68); return t
def battle():
    P = 'Cm|Ab|Bb|Cm|Fm|Cm|Ab|G7'; t = Track(146, 64 + 32); PP = '|'.join([P] * 3); t.comp('stacc', PP, 'x.xxx.xx', .4, -.3); t.bass('sbass', PP, 'x..xx.x.', .6)
    A = 'C5/1.5 G4/.5 C5 Eb5|C5/1.5 Ab4/.5 C5 Eb5|D5/1.5 Bb4/.5 D5 F5|Eb5 D5 C5/2|F5/1.5 C5/.5 F5 Ab5|G5 Eb5 C5/2|Ab5 G5 F5 Eb5|D5/2 B4/2'
    t.mel('brass', A, .8, 0, harm=-12); t.mel('choir', 'G5/4|Ab5/4|F5/4|G5/4|Ab5/4|G5/4|Eb5/4|D5/4', .6, 0, .5, at=32, harm=(-12,)); t.mel('strings', 'Eb5/4|Eb5/4|D5/4|Eb5/4|F5/4|Eb5/4|C5/4|B4/4', .4, .2, at=32); t.mel('brass', A, .75, 0, at=64, harm=-12); t.mel('strings', A, .5, .3, at=64, tr=12)
    t.drums({'T': 'x...x...', 'k': 'x..xx...', 's': '..x...x.', 'h': 'xxxxxxxx', 'J': '..x...x.'}); t.drums({'y': 'x...'}, 0, 4); t.drums({'y': 'x...'}, 32, 36); t.drums({'y': 'x...'}, 64, 68); return t
def intro():   # consigne : tapis d'attente
    t = Track(120, 16); t.comp('pizz', 'C|Am|F|G7', 'arp.5', .5, .2); t.bass('upright', 'C|Am|F|G7', 'two', .7); t.mel('celesta', '-/2 G5/.5 C6/.5 E6|-/2 A5/.5 C6/.5 E6|-/2 F5/.5 A5/.5 C6|-/2 G5/.5 B5/.5 D6', .5, .3); t.drums({'x': 'xoxoxoxo', 'r': '...x..x.', 'j': 'x...x...'}); return t
def podium():
    P = 'C|G|Am|F|C|G|F G|C'; t = Track(126, 64); PP = P + '|' + P; A = 'G5/1.5 C6/.5 E6/2|D6/1.5 B5/.5 G5/2|C6/1.5 E6/.5 A6 G6|F6/2 E6 D6|E6/1.5 G6/.5 E6 C6|D6 E6 D6 B5|A5 C6 B5 D6|C6/3 -'
    t.mel('brass', A, .8, 0, tr=-12, harm=-12); t.mel('strings', A, .5, .3); t.mel('choir', A, .6, 0, .4, at=32, tr=-12, harm='c'); t.mel('brass', A, .7, 0, at=32, tr=-12); t.mel('glock', A, .3, .4, at=32); t.comp('strings', PP, 'hold', .3); t.comp('pizz', PP, 'arp.5', .35, -.3); t.bass('tuba', PP, 'two', .7)
    t.drums({'T': 'x...', 'k': 'x.x.', 's': '.x.x..xx', 'J': 'x.x.x.x.'}); t.drums({'y': 'x...'}, 0, 4); t.drums({'y': 'x...'}, 32, 36); return t
MUSIC = [jingle, tannenbaum, silent, deck, wewish, carol, joy, rush, sneaky, race, puzzle, tension, space, waltz, quiz, fair, battle, intro, podium]

# --- bruitages (sprite unique)
def seq(inst, ms, st, last=.6, g=1): n = int((st * len(ms) + 1.6) * SR); x = np.zeros(n); [x.__setitem__(slice(i0 := int(i * st * SR), i0 + len(y)), x[i0:i0 + len(y)] + y * g) for i, m in enumerate(ms) for y in [cached(inst, m, last if i == len(ms) - 1 else st)[:n - int(i * st * SR)]]]; return x
def mix(*xs): n = max(map(len, xs)); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def sh(x, k): return x * dec(len(x), k)
def sfx():
    N = int; bell = lambda m, d=1: cached('celesta', m, d); ns = lambda s, lo, hi, k, a=.001: filt(noise(N(s * SR)), lo, hi) * dec(N(s * SR), k) * env(N(s * SR), a, .02)
    return {
        'tap': .8 * mix(cached('marimba', 84, .1)[:9000], .2 * ns(.03, 2000, 9000, 120)), 'tick': .9 * mix(DR['w'](), .4 * bell(84)[:9000]), 'go': mix(seq('brass', [72], .1, .5), seq('glock', [84, 91], .05)),
        'jump': .5 * sweep(N(.2 * SR), 260, 820, 14)[::-1] * env(N(.2 * SR), .005, .12), 'coin': seq('glock', [83, 88], .07, g=1.1), 'bad': mix(seq('clar', [58, 53], .13, .3, 1.3), .5 * seq('tuba', [46, 41], .13, .3)),
        'hit': mix(.8 * sweep(9000, 210, 70, 30) * dec(9000, 24), .5 * ns(.16, 500, 5000, 38)), 'shoot': mix(.45 * sweep(8000, 1300, 180, 26) * dec(8000, 24), .25 * ns(.14, 900, 7000, 40)),
        'boom': mix(1.1 * sweep(N(1.1 * SR), 120, 34, 9) * dec(N(1.1 * SR), 4.5), np.tanh(1.6 * ns(1.1, 40, 1900, 5.5)), .4 * ns(.25, 1500, 9000, 22)), 'out': mix(.5 * sweep(N(.6 * SR), 900, 110, 6) * env(N(.6 * SR), .005, .2), np.pad(.7 * ns(.5, 60, 1500, 9), (N(.35 * SR), 0))),
        'win': mix(seq('brass', [67, 72, 76, 79], .11, .7), seq('glock', [79, 84, 88, 91], .11, .8, .8), np.pad(DR['y'](), (N(.33 * SR), 0))), 'whoosh': .6 * filt(noise(N(.6 * SR)), 300, 4500) * np.sin(np.linspace(0, np.pi, N(.6 * SR))) ** 3, 'pop': .8 * sweep(4200, 380, 1100, 50) * dec(4200, 34),
        'splash': mix(ns(.7, 500, 5200, 7, .01), .5 * ns(.3, 90, 900, 14)), 'freeze': mix(seq('glock', [96, 91, 98, 93], .04, .4, .7), .2 * ns(.4, 5000, 14000, 12)), 'star': seq('celesta', [84, 88, 91, 96, 100], .06, .8, 1.1), 'end': mix(seq('brass', [72, 72, 79], .13, .8), np.pad(DR['T'](), (N(.26 * SR), 0)), np.pad(DR['y'](), (N(.26 * SR), 0))),
        'bell': 1.2 * cached('celesta', 72, 1.2), 'kick': DR['k'](), 'jbell': DR['J'](), 'snare': DR['s'](),
        'cheer': crowd(2.2), 'aww': voices([(330, 210), (290, 180), (392, 240), (250, 160)], 1.1), 'roll': np.concatenate([DR['s']()[:1500] * g for g in np.linspace(.25, 1, 42)]), 'heart': mix(sweep(7000, 95, 42, 20) * dec(7000, 18), np.pad(.7 * sweep(7000, 85, 40, 20) * dec(7000, 18), (N(.17 * SR), 0))),
        'crunch': mix(ns(.09, 1800, 7000, 40), np.pad(.6 * ns(.07, 2500, 9000, 50), (1500, 0))), 'bounce': .8 * sweep(9000, 480, 130, 16) * dec(9000, 16), 'zap': np.tanh(3 * sweep(N(.35 * SR), 2600, 90, 9) * (1 + .8 * np.sin(np.arange(N(.35 * SR)) * 2 * np.pi * 70 / SR))) * dec(N(.35 * SR), 9) * .5,
        'power': mix(seq('glock', [72, 76, 79, 84, 88], .045, .6), .3 * sweep(N(.4 * SR), 300, 1500, 7)[::-1] * env(N(.4 * SR), .05, .2)), 'slide': .5 * filt(noise(N(.5 * SR)), 1200, 6500) * np.sin(np.linspace(0, np.pi, N(.5 * SR))) ** 1.5, 'combo': seq('celesta', [79, 84, 91], .05, .5, 1.2), 'fuse': ns(.5, 3500, 12000, 3) * (.5 + .5 * rng.random(N(.5 * SR))),
    }
# foule : voyelles glissées, sifflets et applaudissements
def voices(l, d): n = int(d * SR); return .16 * mix(*[filt(np.sign(np.sin(2 * np.pi * np.cumsum(np.linspace(a, b, n) * (1 + .012 * np.sin(np.arange(n) * 34 / SR + a))) / SR)), 350, 1500) * env(n, .08, .4) for a, b in l])
def claps(n, k): x = np.zeros(n); q = filt(noise(1400), 900, 5200) * dec(1400, 90); [x.__setitem__(slice(i, i + 1400), x[i:i + 1400] + q * rng.uniform(.2, 1)) for i in rng.integers(0, n - 1400, k)]; return x
def crowd(d): n = int(d * SR); e = np.minimum(1, np.arange(n) / 6000) * np.linspace(1, 0, n) ** 1.1; return (.5 * claps(n, int(d * 95)) + voices([(rng.uniform(260, 520), rng.uniform(420, 720)) for _ in range(9)], d) * .8 + .1 * filt(noise(n), 500, 2500)) * e
# ambiances en boucle : la fin est fondue dans le début
def loop(x, f=SR): y = x[:-f].copy(); r = np.linspace(0, 1, f); y[:f] = y[:f] * r + x[-f:] * (1 - r); return y
def slow(n, k, lo=.3): return lo + (1 - lo) * (.5 + .5 * sum(np.sin(2 * np.pi * np.arange(n) * j / n + rng.uniform(0, 6)) for j in range(1, k)) / (k - 1))
def ambiences():
    n = 9 * SR; crackle = np.zeros(n)
    for i in rng.integers(0, n - 900, 150): crackle[i:i + 900] += filt(noise(900), 1500, 9000) * dec(900, 130) * rng.uniform(.1, 1)
    drops = np.zeros(n)
    for i in rng.integers(0, n - 9000, 9): drops[i:i + 9000] += sweep(9000, rng.uniform(900, 1700), 700, 30) * dec(9000, 14) * .5
    return {'wind': filt(noise(n), 180, 900) * slow(n, 5) + .4 * filt(noise(n), 900, 1500) * slow(n, 7, 0), 'fire': .5 * filt(noise(n), 60, 420) * slow(n, 9, .6) + crackle, 'crowd': .5 * filt(noise(n), 250, 1100) * slow(n, 9, .6) + .1 * claps(n, 40), 'waves': filt(noise(n), 250, 2600) * slow(n, 4, .08), 'cave': .25 * filt(noise(n), 60, 260) + drops, 'hum': .5 * filt(noise(n), 50, 190) + .1 * np.sin(2 * np.pi * 55 * np.arange(n) / SR) * slow(n, 4)}
def write(name, x, kbps):
    raw = np.clip(x.T * 32767, -32768, 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', f'{kbps}k', '-map_metadata', '-1', '-fflags', '+bitexact', str(OUT / f'{name}.ogg')], input=raw, check=True)
def job(f):
    t = f(); x = t.render(); write(f.__name__, x, 96); return f.__name__, round(t.n / SR, 5), float(np.abs(x).max())
if __name__ == '__main__':
    OUT.mkdir(exist_ok=True); man = OUT / 'index.json'; idx = json.loads(man.read_text()) if man.exists() else {}
    with Pool() as p: idx['music'] = {**idx.get('music', {}), **{n: d for n, d, pk in p.imap(job, [f for f in MUSIC if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]) if not print(f'{n:11} {d:6.1f} s  crête {pk:.2f}')}}
    for k, x in ambiences().items(): x = loop(x); write('amb_' + k, np.stack([x, np.roll(x, SR * 3)]) * .5 / np.abs(x).max(), 48)
    pos, buf, idx['sfx'] = 0, [], {}
    for k, x in sfx().items():
        st = np.stack([x, x]); w = reverb(st * (0 if k in ('tap', 'tick') else .16))[:, :len(x) + SR // 2]; y = np.zeros_like(w); y[:, :len(x)] = st; y += w; y *= min(1, .85 / np.abs(y).max()) if k in ('boom', 'win', 'end') else .6 / np.abs(y).max()
        e = np.nonzero(np.abs(y).max(0) > .002)[0][-1]; y = y[:, :e + 1]; idx['sfx'][k] = [round(pos / SR, 4), round(y.shape[1] / SR, 4)]; buf += [y, np.zeros((2, 4800))]; pos += y.shape[1] + 4800
    write('sfx', np.concatenate(buf, 1), 112); man.write_text(json.dumps(idx, separators=(',', ':')) + '\n')
