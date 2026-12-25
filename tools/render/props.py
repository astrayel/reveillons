"""Objets du jeu. python3 props.py <dossier> [i/n | clé…] ; une fonction par objet, clé = caractère utilisé dans le code du jeu."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

P = {}
def prop(k, rot=(0, 0, -18), tilt=14):
    def d(f): P[k] = (f, rot, tilt); return f
    return d

GOLD, SNOW, INK = 'm:ffc23a', 's:f4f8ff', '2a2140'

def eyes(x, y, z, r=.09, gap=.3, col='1c1424'):
    for s in (-1, 1):
        B(x + s * gap, y, z, (r, r * .6, r * 1.25), col); B(x + s * gap - r * .3, y - r * .5, z + r * .5, r * .32, 'e:fff')

@prop('🎁')
def _():
    X(0, 0, -.25, 1.5, 1.5, 1.2, 'e02c48', .06); X(0, 0, .45, 1.66, 1.66, .32, 'e8384f', .06)
    for r in (0, 90): X(0, 0, -.24, .3, 1.54, 1.22, GOLD, .02, (0, 0, r)); X(0, 0, .46, .32, 1.7, .34, GOLD, .02, (0, 0, r))
    for s in (-1, 1): T([(0, 0, .65), (s * .35, 0, 1.05), (s * .68, 0, .92), (s * .5, 0, .66), (0, 0, .65)], .085, GOLD); T([(0, 0, .65), (s * .35, -.3, .66), (s * .55, -.62, .64)], .07, GOLD)
    B(0, 0, .72, .16, GOLD)

@prop('🎄', (0, 0, 0), 10)
def _():
    C(0, 0, -.98, .16, .4, 'w:6a3f24')
    import random; R = random.Random(3)
    for i in range(5):
        z, r = -.75 + i * .36, .92 - i * .17
        n = 15 - i * 2
        for j in range(n):
            a = j * 2 * pi / n + i * .4; T([(0, 0, z + .32), (cos(a) * r * .6, sin(a) * r * .6, z + .1), (cos(a) * r, sin(a) * r, z - .1)], .17, 'p:1f8a4c', .06)
            if j % 3 == i % 3: B(cos(a) * r * .97, sin(a) * r * .97, z - .2, .085, ['m:e8304a', GOLD, 'm:3a8cf0', 'm:e8e8f8'][(i + j) % 4])
            else: B(cos(a) * r * .98, sin(a) * r * .98, z - .06, (.09, .09, .045), SNOW)
    S(star(), .16, 'm:ffc93a', z=1.13).scale = (.27, .27, 1)

@prop('⭐', (0, 0, -12))
def _(): S(star(5, 1.05, .56), .62, 'm:ffc428', bevel=.26, smooth=False)

@prop('⛄', (0, 0, -14))
def _():
    M([B(0, 0, -.62, .56, None), B(0, 0, .08, .42, None)], SNOW); B(0, -.02, .6, .34, SNOW)
    eyes(0, -.31, .67, .045, .12); C(0, -.5, .57, .07, .42, 'ff8a2a', .005, (90, 0, 0)); [B(x, -.32 + abs(x) * .3, .47 + abs(x) * .3, .024, INK) for x in (-.14, -.07, 0, .07, .14)]
    O(0, 0, .33, .3, .1, 'f:d8283e'); T([(.2, -.26, .3), (.28, -.46, .05), (.26, -.5, -.2)], .1, 'f:d8283e')
    C(0, 0, .86, .42, .06, INK); C(0, 0, 1.06, .27, .38, INK, .3); C(0, 0, .93, .285, .1, 'f:d8283e')
    for z in (.18, -.02, -.5): B(0, -.42 if z > -.1 else -.55, z, .045, INK)
    for s in (-1, 1): T([(s * .36, 0, .15), (s * .75, -.05, .38), (s * .95, -.05, .34)], .035, 'w:5a3a24'); T([(s * .75, -.05, .38), (s * .86, -.05, .56)], .025, 'w:5a3a24')

@prop('🧸', (0, 0, -8))
def _():
    f = 'p:b0703a'; M([B(0, 0, -.42, (.52, .42, .52), None), B(0, 0, .42, (.5, .44, .45), None), B(-.4, 0, .78, .19, None), B(.4, 0, .78, .19, None)], f)
    for s in (-1, 1): B(s * .4, -.13, .78, (.12, .08, .12), 'p:e8b880'); M([B(s * .46, -.2, -.25, (.2, .2, .34), None, (30, s * 35, 0))], f); M([B(s * .36, -.4, -.8, (.23, .34, .23), None)], f); B(s * .36, -.7, -.8, (.16, .07, .16), 'p:e8b880')
    B(0, -.4, .3, (.24, .17, .18), 'p:e8b880'); B(0, -.56, .38, (.08, .05, .06), INK); eyes(0, -.4, .54, .06, .19); B(0, -.3, -.42, (.34, .2, .36), 'p:e8b880')
    for s in (-1, 1): S([(0, 0), (s * .3, .17), (s * .3, -.17)], .12, 'f:e02c48', -.5, .05, z=-.02)
    B(0, -.52, -.02, .075, 'f:e02c48')

@prop('🍩', (0, 0, -20), 40)
def _():
    import random; R = random.Random(5)
    O(0, 0, 0, .62, .34, 'c:d8954a'); M([O(0, 0, .08, .62, .33, None)] + [B(cos(a * .55) * (.92), sin(a * .55) * .92, -.02 - .1 * (a % 3), .1, None) for a in range(12)], 'ff6fae')
    for i in range(46):
        a, q = R.random() * 6.28, R.uniform(-1.1, 1.1); r = .62 + sin(q) * .33; T([(cos(a) * r, sin(a) * r, .09 + cos(q) * .35), (cos(a) * r + R.uniform(-.06, .06), sin(a) * r + R.uniform(-.06, .06), .09 + cos(q) * .35)], .022, ['fff', 'ffd54a', '4db8ff', '5be08a'][i % 4])

@prop('🚗', (0, 0, -52), 16)
def _():
    M([X(0, 0, -.2, 1.0, 2.1, .5, None, .2), X(0, .1, .2, .86, 1.1, .5, None, .22)], 'e02c38', .03, 8)
    X(0, .1, .24, .9, .86, .3, '2a3c66', .1); X(0, .1, .24, .7, 1.16, .3, '2a3c66', .1)
    for s in (-1, 1):
        for y in (-.62, .66): C(s * .46, y, -.44, .26, .2, 'r:1c1a24', rot=(0, 90, 0), bevel=.06); C(s * .55, y, -.44, .14, .06, 'm:e0e4f0', rot=(0, 90, 0))
        B(s * .3, -1.02, -.14, (.13, .07, .11), 'e:fff3c0'); B(s * .32, 1.03, -.14, (.12, .05, .08), 'e:ff3a30')
    X(0, -1.04, -.32, .5, .08, .1, 'm:c8ccd8', .03); X(0, 0, -.36, 1.03, 2.0, .06, 'm:c8ccd8', .02)

@prop('🦌', (0, 0, -34), 8)
def _():
    f = 'p:a8683a'; M([B(0, .1, -.25, (.3, .58, .32), None), B(0, -.4, .05, (.19, .24, .36), None, (-25, 0, 0)), B(0, -.55, .42, (.23, .3, .24), None), B(0, -.8, .33, (.14, .2, .14), None)], f)
    B(0, -.99, .38, .09, 'e:f02030'); eyes(0, -.72, .53, .05, .15); B(0, -.86, .28, (.12, .13, .1), 'p:ecd0a8')
    for s in (-1, 1):
        B(s * .28, -.45, .58, (.15, .06, .08), f, (0, s * -25, 0)); T([(s * .1, -.45, .62), (s * .28, -.4, .9), (s * .24, -.38, 1.2)], .04, 'c:7a5230', .02); T([(s * .27, -.4, .88), (s * .46, -.45, 1.08)], .032, 'c:7a5230', .018); T([(s * .2, -.42, .76), (s * .18, -.58, .92)], .028, 'c:7a5230', .016)
        for y in (-.3, .5): C(s * .17, y, -.72, .075, .56, f, .1); C(s * .17, y, -1.0, .085, .12, '3a2418')
    B(0, .7, -.08, (.1, .14, .12), 'p:f4e8d8'); O(0, -.43, .12, .2, .05, 'e02c48', (-25, 0, 0)); B(0, -.63, .02, .07, GOLD)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'props_more.py')).read())

def render(k, path, res=384):
    f, rot, tilt = P[k]
    reset(1024 if k[:4] == 'croc' else res, 20); f(); group(list(bpy.context.scene.collection.objects), rot=rot)
    lo, hi = bounds(); c = (lo + hi) / 2; a = radians(tilt); size = max(hi.x - lo.x, (hi.z - lo.z) * cos(a) + (hi.y - lo.y) * sin(a)) * 1.04
    studio(); camera((c.x, c.y - 9 * cos(a), c.z + 9 * sin(a)), c, ortho=size); shot(path)

if __name__ == '__main__':
    out, *sel = sys.argv[1:]; os.makedirs(out, exist_ok=True); ks = list(P)
    if sel and '/' in sel[0]: i, n = map(int, sel[0].split('/')); ks = ks[i::n]
    elif sel: ks = [k for k in ks if k in sel]
    for k in ks:
        path = os.path.join(out, '-'.join(f'{ord(c):x}' for c in k if c != '\ufe0f') + '.webp')
        if '/' in ''.join(sel) and os.path.exists(path): continue            # reprise
        try: render(k, path)
        except Exception as e: print('ECHEC', k, repr(e))
