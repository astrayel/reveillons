"""Décors 16:9 du jeu. python3 scenes.py <dossier> [i/n | nom…] [--essai]
Repère de scène : 1 unité = 100 px au plan y = 0 ; q(px, py) convertit un point de l'écran 1280×720.
Produit <nom>.webp et <nom>.json (ampoules à faire scintiller : [x, y, couleur, rayon])."""
import sys, os, json, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from props import P, SNOW, GOLD
from bpy_extras.object_utils import world_to_camera_view

BULB = ['ff5a5f', 'ffd54a', '4be08a', '4db8ff', 'ff86d0']
R = random.Random(1)
rr, any_ = lambda a, b: R.uniform(a, b), lambda l: R.choice(l)
q = lambda px, py: ((px - 640) / 100, (360 - py) / 100)
lights, _col = [], {}


def objs(): return set(lib.sc.collection.objects)


def model(k, f):
    """Collection hors scène contenant un modèle, pour l'instancier à moindre coût."""
    if k not in _col:
        b = objs(); f(); c = bpy.data.collections.new(k)
        for o in objs() - b: c.objects.link(o); lib.sc.collection.objects.unlink(o)
        _col[k] = c
    return _col[k]


def put(k, x, y, z, s=1, rz=0, rx=0, ry=0, f=None):
    """Instance d'un objet de props.py (ou de la fonction f)."""
    e = bpy.data.objects.new('i', None); e.instance_type, e.instance_collection = 'COLLECTION', model(k, f or P[k][0])
    lib.sc.collection.objects.link(e); e.location, e.rotation_euler = (x, y, z), (radians(rx), radians(ry), radians(rz)); e.scale = s if isinstance(s, tuple) else (s,) * 3
    return e


def point(x, y, z, e, col, r=.15):
    d = bpy.data.lights.new('p', 'POINT'); d.energy, d.color, d.shadow_soft_size = e, rgb(col), r
    o = bpy.data.objects.new('p', d); lib.sc.collection.objects.link(o); o.location = (x, y, z)


def sun(rot, e, col, a=6):
    d = bpy.data.lights.new('s', 'SUN'); d.energy, d.color, d.angle = e, rgb(col), radians(a)
    o = bpy.data.objects.new('s', d); lib.sc.collection.objects.link(o); o.rotation_euler = [radians(v) for v in rot]


def sky(stops, amb='8a90d0', k=.6):
    """Dégradé plein cadre visible par la caméra ; ambiance unie pour l'éclairage."""
    w = bpy.data.worlds.new('w'); lib.sc.world = w; w.use_nodes = True; n, lk = w.node_tree.nodes, w.node_tree.links
    co, sep, rmp, a, b, lp, mx = [n.new('ShaderNode' + t) for t in ('TexCoord', 'SeparateXYZ', 'ValToRGB', 'Background', 'Background', 'LightPath', 'MixShader')]
    for i, (p, h) in enumerate(stops):
        e = rmp.color_ramp.elements[i] if i < 2 else rmp.color_ramp.elements.new(p); e.position, e.color = p, (*rgb(h), 1)
    lk.new(co.outputs['Window'], sep.inputs[0]); lk.new(sep.outputs[1], rmp.inputs[0]); lk.new(rmp.outputs[0], b.inputs[0]); a.inputs[0].default_value = (*rgb(amb), 1); a.inputs[1].default_value = k
    lk.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); lk.new(a.outputs[0], mx.inputs[1]); lk.new(b.outputs[0], mx.inputs[2]); lk.new(mx.outputs[0], n['World Output'].inputs[0])


def glow(col, e, cam=True):
    """Matière purement lumineuse (étoiles, lune, ciel)."""
    k = f'G{col}{e}'
    if k not in lib._mats:
        m = lib._mats[k] = bpy.data.materials.new(k); m.use_nodes = True; t = m.node_tree; b = t.nodes.new('ShaderNodeEmission'); b.inputs[0].default_value, b.inputs[1].default_value = (*rgb(col), 1), e; t.links.new(b.outputs[0], t.nodes['Material Output'].inputs[0])
    return lib._mats[k]


def lit(o, col, e):
    o.data.materials.clear(); o.data.materials.append(glow(col, e)); return o


def stars(n, y=30, lo=-2, hi=11, w=17):
    """Semis d'étoiles en un seul maillage."""
    v, f = [], []
    for _ in range(n):
        x, z, r = rr(-w, w), rr(lo, hi), rr(.012, .05) if R.random() < .93 else rr(.06, .085); i = len(v); v += [(x - r, y, z), (x, y, z - r), (x + r, y, z), (x, y, z + r)]; f.append((i, i + 1, i + 2, i + 3))
    me = bpy.data.meshes.new('e'); me.from_pydata(v, [], f); o = bpy.data.objects.new('e', me); lib.sc.collection.objects.link(o); me.materials.append(glow('fff4d8', 2.2)); o.visible_shadow = False


def land(f, col, x=(-22, 22), y=(-6, 28), n=150):
    """Terrain z = f(x, y)."""
    nx, ny = n, n; v = [(x[0] + (x[1] - x[0]) * i / nx, y[0] + (y[1] - y[0]) * j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    me = bpy.data.meshes.new('t'); me.from_pydata([(a, b, f(a, b)) for a, b in v], [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)])
    o = bpy.data.objects.new('t', me); lib.sc.collection.objects.link(o); me.materials.append(mat(col)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return o


def peaks(y, z, h, n, w=26, rock='c:6a78b8', cap=.45):
    """Chaîne de montagnes enneigées : relief fractal, neige au-dessus d'une altitude bruitée."""
    from mathutils import noise
    k = 'pk' + rock
    if k not in lib._mats:
        m = lib._mats[k] = mat(rock).copy(); t = m.node_tree; nd, lk = t.nodes, t.links; b = nd['Principled BSDF']; g, s, r, mx, nz, ad = [nd.new('ShaderNode' + a) for a in ('TexCoord', 'SeparateXYZ', 'ValToRGB', 'MixRGB', 'TexNoise', 'Math')]
        nz.inputs['Scale'].default_value = 3; ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .45; lk.new(g.outputs['Object'], nz.inputs['Vector']); lk.new(nz.outputs[0], ad.inputs[0]); lk.new(g.outputs['Generated'], s.inputs[0]); lk.new(s.outputs[2], ad.inputs[2]); lk.new(ad.outputs[0], r.inputs[0]); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = cap, cap + .06
        old = b.inputs['Base Color'].links; lk.new(old[0].from_socket, mx.inputs[1]) if old else None; mx.inputs[2].default_value = (.86, .92, 1, 1); lk.new(r.outputs[0], mx.inputs[0]); lk.new(mx.outputs[0], b.inputs['Base Color'])
    s0 = rr(0, 99); c = [(-w + 2 * w * (i + rr(.2, .8)) / n, rr(.65, 1.1) * h, rr(.9, 1.3)) for i in range(n)]
    def f(a, b): return z + max(max(0, H - (abs(a - x) + abs(b - y) * 1.1) / g) for x, H, g in c) + noise.fractal((a * .5 + s0, b * .5, 0), 1, 2.1, 6) * .32 * h * .4
    o = land(f, rock, (-w, w), (y - h * 1.3, y + h * 1.3), 240); o.data.materials.clear(); o.data.materials.append(lib._mats[k]); return o


def bulb(x, y, z, r, col, twinkle=30):
    lit(B(x, y, z, r, None, n=14), col, 3.2); twinkle and lights.append((Vector((x, y, z)), col, twinkle))


def garland(a, b, sag=.5, n=9, r=.06):
    a, b = Vector(a), Vector(b); f = lambda t: a.lerp(b, t) - Vector((0, 0, sin(t * pi) * sag)); T([f(i / 10) for i in range(11)], .018, '17382c')
    for i in range(n): p = f((i + .5) / n); C(p.x, p.y, p.z - .02, r * .5, r * .9, '17382c'); bulb(p.x, p.y, p.z - r * 1.3, r, BULB[i % 5])


def festoon(n=4, y=-1, z=2.68, w=6.2):
    for i in range(n): garland((-w + 2 * w * i / n, y, z), (-w + 2 * w * (i + 1) / n, y, z), .36, 8)


def pine(): 
    C(0, 0, .12, .1, .3, 'w:5a3522'); rs = random.Random(4)
    for i in range(6):
        z, r, n = .25 + i * .3, .72 - i * .115, 13 - i
        M([C(0, 0, z + .2, r * .7, .5, None, .04, n=12)] + [T([(0, 0, z + .3), (cos(a) * r * .6, sin(a) * r * .6, z + .12), (cos(a) * r, sin(a) * r, z - .07)], .11, 'fff', .04) for a in [j * 2 * pi / n + i * .5 for j in range(n)]], 'p:2a7a58', .035, 1)
        M([B(cos(a) * r * k, sin(a) * r * k, z + .13 - k * .15, (.16, .16, .07), None) for a in [j * 2 * pi / n + i * .5 for j in range(n)] for k in (.55, .85)], SNOW, .03, 2)
    M([B(0, 0, 2.02, (.12, .12, .16), None)], SNOW, .03, 1)


def house(wall, roof, w=2.2, h=1.7, d=1.8):
    def f():
        X(0, 0, h / 2, w, d, h, 'c:' + wall, .03); t = w * .55; S([(-w / 2, 0), (w / 2, 0), (0, t)], d - .02, 'c:' + wall, z=h, bevel=.02)
        for s in (-1, 1):
            a = math.degrees(math.atan2(t, w / 2)); l = math.hypot(t, w / 2) + .3; cx, cz = s * w * .27, h + t * .47
            X(cx, 0, cz + .03, l, d + .4, .12, 'w:' + roof, .03, (0, s * a, 0)); M([X(cx, 0, cz + .14, l, d + .46, .16, None, .06, (0, s * a, 0))] + [B(s * (w * .27 + l * .5 * cos(radians(a))), -d / 2 - .2 + i * .3, h + t * .47 - l * .5 * sin(radians(a)) + .1, (.13, .17, .11), None) for i in range(int((d + .4) / .3) + 1)], SNOW, .035, 3)
        X(w * .28, .2, h + t * .8, .3, .3, .8, 'c:8a4a3c', .02); M([X(w * .28, .2, h + t * .8 + .43, .4, .4, .12, None, .05)], SNOW, .03, 2)
        X(0, -d / 2 - .02, .5, .5, .08, 1.0, 'w:8a3a2a', .02); X(0, -d / 2 - .05, 1.06, .7, .2, .08, 'w:fff', .02); O(0, -d / 2 - .1, .72, .13, .045, 'p:2a8a4c', (90, 0, 0)); B(0, -d / 2 - .15, .6, .035, 'e32f45')
        for x, z in ((-w * .32, .85), (w * .32, .85), (0, h + t * .32)):
            lit(X(x, -d / 2 - .01, z, .42, .05, .5, None, .01), 'ffc65a', 2.4); X(x, -d / 2 - .05, z, .03, .05, .5, 'w:fff', .005); X(x, -d / 2 - .05, z, .42, .05, .03, 'w:fff', .005); [X(x + s * .23, -d / 2 - .05, z, .05, .07, .58, 'w:fff', .01) for s in (-1, 1)]; X(x, -d / 2 - .07, z - .29, .56, .14, .06, SNOW, .02)
    return f


def lamp():
    C(0, 0, .06, .16, .12, '1f2038'); C(0, 0, 1.1, .045, 2.1, '1f2038'); C(0, 0, 2.18, .1, .06, '1f2038'); lit(C(0, 0, 2.38, .11, .34, None, .15), 'ffd98a', 5); C(0, 0, 2.62, .2, .16, '1f2038', .03); M([C(0, 0, 2.7, .19, .1, None, .05)], SNOW, .03, 2)


def snowy(amp=.25, z=-2.6, slope=.06):
    from mathutils import noise
    return lambda x, y: z + noise.fractal((x * .22, y * .22, 0), 1, 2, 4) * amp + max(0, y) * slope


def cam(z=-.4, d=15, tilt=0, lens_w=12.8):
    """Caméra dont le cadre mesure 12,8 unités de large au plan y = 0."""
    c = camera((0, -d, z), (0, 0, z + tilt)); c.data.sensor_width = 36; c.data.lens = 36 * d / lens_w; c.data.shift_y = -z / lens_w; c.data.clip_end = 200; return c


def top(tilt=0): c = camera((0, -12 * sin(radians(tilt)), 12 * cos(radians(tilt))), (0, 0, 0), ortho=12.8); c.rotation_euler = (radians(tilt), 0, 0)


NIGHT = [(0, 'f0a0a0'), (.45, '9a5ab0'), (.7, '3f3398'), (1, '10134c')]
SC = {}
def scene(f): SC[f.__name__] = f; return f


def night(moon=(4.4, 2.0, .55)):
    x, z, r = moon; m = lit(B(x * 2.8, 27, z * 2.9 - .3, r * 2.8, None), 'fff0c4', 1.25); m.visible_shadow = False; sun((52, 14, 28), 1.5, 'a8b8ff'); area((0, -9, 7), (0, 2, -2), 420, 7, (.75, .8, 1)); stars(420)


@scene
def village():
    sky(NIGHT); night(); peaks(24, -2.2, 6, 7); g = snowy(.22); land(g, SNOW)
    for i in range(34): x, y = rr(-15, 15), rr(9, 14); put('pin', x, y, g(x, y) - .1, rr(.8, 1.3), rr(0, 360), f=pine)
    W_ = [('c8503f', '6a3a30'), ('e0a050', '7a4030'), ('5a88c0', '4a3a5a'), ('d87a5a', '6a3a30'), ('7aa86a', '5a4030'), ('c86a8a', '5a3040')]
    for i, x in enumerate((-9, -6.1, -3.1, 0.1, 3.2, 6.2, 9.2)): a, b = W_[i % 6]; y = 5.4 + (i % 2) * 1.1; put(f'm{i%6}', x, y, g(x, y) - .1, 1.12 + (i % 3) * .1, rr(-14, 14), f=house(a, b)); point(x, y - 1.8, -1.2, 26, 'ffb050', .4)
    for x in (-5.6, 5.6): put('lamp', x, 1, g(x, 1), 1.15, f=lamp); point(x, .8, .25, 60, 'ffcf80'); lights.append((Vector((x, 1, .15)), 'ffd27a', 90))
    for x, y, s in ((-6.3, -1, 1.5), (6.4, -1, 1.35), (-4.6, 3, 1), (4.5, 3.2, 1)): put('pin', x, y, g(x, y) - .1, s, x * 40, f=pine)
    festoon(); cam()


@scene
def foret():
    sky([(0, 'd8f0f4'), (.42, '7ab4cc'), (.7, '24588e'), (1, '0a1846')], '88a8d0'); night((-4, 1.75, .5)); peaks(26, -2, 6.5, 6, rock='c:5a7ab0'); g = snowy(.3); land(g, SNOW)
    for y0, n in ((15, 26), (10, 18), (6, 12)):
        for i in range(n): x = -14 + 28 * (i + rr(.1, .9)) / n; y = y0 + rr(-1, 1.5); put('pin', x, y, g(x, y) - .15, rr(1.3, 2.1), rr(0, 360), f=pine)
    put('m9', 2.6, 8, g(2.6, 8), 1.1, -12, f=house('9a6238', '5a3424')); point(2.3, 6, -1.2, 60, 'ffb050', .4)
    for x, y, s in ((-6.4, .4, 2.1), (6.4, .2, 2.0), (-5.1, 2.4, 1.5), (5.2, 2.6, 1.6)): put('pin', x, y, g(x, y) - .15, s, x * 50, f=pine)
    put('🪵', -4.4, -.6, -2.35, .5, 20); put('🍄', 4.9, -.9, -2.4, .28); put('🦌', -2.4, 7, -1.7, .75, 40); put('🐿', 4.4, -.4, -2.3, .3, 30); cam()


@scene
def aurore():
    sky([(0, '6ab0d8'), (.45, '24508e'), (1, '060c34')], '7aa8d8'); night((9, 9, .1)); peaks(24, -2.4, 6, 6, rock='c:5a80b8', cap=.3); peaks(15, -2.6, 3, 9, rock='c:6a98c8', cap=.25)
    m = bpy.data.materials.new('au'); m.use_nodes = True; t = m.node_tree; n, lk = t.nodes, t.links; e, tr, mx, tc, sp, r1, cr, nz, mp, mu = [n.new('ShaderNode' + a) for a in ('Emission', 'BsdfTransparent', 'MixShader', 'TexCoord', 'SeparateXYZ', 'ValToRGB', 'ValToRGB', 'TexNoise', 'Mapping', 'Math')]
    lk.new(tc.outputs['Generated'], sp.inputs[0]); lk.new(sp.outputs[2], r1.inputs[0]); lk.new(sp.outputs[2], cr.inputs[0]); r1.color_ramp.elements[0].color = (0, 0, 0, 1); r1.color_ramp.elements[1].color = (0, 0, 0, 1); k = r1.color_ramp.elements.new(.22); k.color = (.75, .75, .75, 1); r1.color_ramp.elements.new(.55).color = (.18, .18, .18, 1)
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*rgb('3affa0'), 1), (*rgb('a050ff'), 1); cr.color_ramp.elements.new(.4).color = (*rgb('3ad8f0'), 1); mp.inputs['Scale'].default_value = (26, 1, .25); lk.new(tc.outputs['Generated'], mp.inputs[0]); lk.new(mp.outputs[0], nz.inputs['Vector']); mu.operation = 'MULTIPLY'; lk.new(r1.outputs[0], mu.inputs[0]); lk.new(nz.outputs[0], mu.inputs[1]); lk.new(mu.outputs[0], mx.inputs[0]); e.inputs[1].default_value = 2.1; lk.new(cr.outputs[0], e.inputs[0]); lk.new(tr.outputs[0], mx.inputs[1]); lk.new(e.outputs[0], mx.inputs[2]); lk.new(mx.outputs[0], n['Material Output'].inputs[0])
    for j in range(3):
        v, f = [], []
        for i in range(121): x = -30 + 60 * i / 120; y = 26 + j + sin(i * .16 + j * 2) * 2; z = 1.2 + j * 2.1 + sin(i * .1 + j * 1.7) * 1.5 + sin(i * .23 + j) * .5; v += [(x, y, z), (x + 1.2, y, z + 4.5 + sin(i * .13 + j * 3) * 1.6)]
        f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(120)]; me = bpy.data.meshes.new('a'); me.from_pydata(v, [], f); o = bpy.data.objects.new('a', me); lib.sc.collection.objects.link(o); me.materials.append(m); o.visible_shadow = False
    land(lambda x, y: -2.72, 'i:2a6aa8', (-20, 20), (-9, 14), 4); land(lambda x, y: -2.95 + max(0, abs(x) - 4.6 + sin(y * 2 + x) * .3) * .55, SNOW, (-14, 14), (-5, 8), 160)
    for x, y, s in ((-5.9, 1, .75), (5.8, .6, .85), (3.4, 6, .6), (-3, 7, .7)): put('floe', x, y, -2.6, s, x * 30, f=floe)
    cam()


def floe(): M([C(0, 0, 0, 1.3, .4, None, 1.15, n=7, bevel=.1), X(.2, .1, .2, 1.1, .9, .4, None, .1, (0, 0, 20))], 's:e4f4ff', .045, 2); M([C(0, 0, -.18, 1.25, .2, None, 1.3, n=7, bevel=.05)], 'i:7ac0e8', .045, 2)


@scene
def toits():
    sky([(0, 'e08aa8'), (.45, '7a4aa0'), (1, '140e48')]); night((3.2, 1.5, .95))
    for i in range(3): put('🦌', 7.4 - i * 1.35, 21, 4.3 - i * .22, .62, P['🦌'][1][2])
    put('🛷', 9.1, 21, 4.35, .72, P['🛷'][1][2])
    def roof(c):
        def f():
            w, d = 3.4, 3; X(0, 0, -1.6, w - .3, d, 3, 'c:' + c, .03); a = 40
            for s in (-1, 1): X(s * .86, 0, .55, 2.36, d + .4, .16, 'c:7a3a48', .04, (0, s * a, 0)); M([X(s * .84, 0, .72, 2.34, d + .5, .24, None, .1, (0, s * a, 0))] + [B(s * 1.75, -d / 2 - .2 + i * .33, -.05, (.17, .2, .16), None) for i in range(11)], SNOW, .045, 4)
            S([(-1.55, 0), (1.55, 0), (0, 1.3)], d - .1, 'c:' + c, z=-.15, bevel=.02); X(.95, .3, 1.1, .5, .5, 1.3, 'c:9a4a3c', .03); M([X(.95, .3, 1.8, .66, .66, .2, None, .08)], SNOW, .035, 3)
            for x in (-.8, .8): lit(X(x, -d / 2 - .01, -1, .55, .05, .7, None, .01), 'ffc65a', 2.2); X(x, -d / 2 - .04, -1, .04, .05, .7, 'fff', .005); X(x, -d / 2 - .04, -1, .55, .05, .04, 'fff', .005)
            lit(C(0, -d / 2 - .02, .4, .24, .05, None, rot=(90, 0, 0)), 'ffc65a', 2.2)
        return f
    for y, n, z in ((14, 8, -1.8), (9, 6, -2.0), (4, 5, -2.55)):
        for i in range(n): x = (i - (n - 1) / 2) * 3.5 + rr(-.3, .3); put(f'r{i%4}', x, y, z + rr(-.4, .25), 1, rr(-10, 10), f=roof(['5a4a88', '8a5a7a', '4a5a98', '9a6a68'][i % 4]))
    festoon(); cam()


def stall(c):
    def f():
        X(0, 0, .5, 2.3, 1, 1, 'w:a8683a', .03); X(0, -.05, 1.02, 2.5, 1.2, .1, 'w:d89a58', .03); [X(s * 1.12, -.45, 1.5, .1, .1, 2.0, 'w:8a5230', .02) for s in (-1, 1)]; X(0, .5, 1.6, 2.3, .06, 1.5, 'w:7a4628', .02)
        for i in range(8): X(-1.13 + i * .323, -.12, 2.55, .323, 1.65, .07, [c, 'fff'][i % 2], .03, (18, 0, 0)); C(-1.13 + i * .323, -.93, 2.26, .16, .06, [c, 'fff'][i % 2], rot=(90, 0, 0))
        M([X(0, .1, 2.75, 2.6, 1.2, .12, None, .05, (18, 0, 0))], SNOW, .035, 3)
        for i in range(6): lit(B(-1 + i * .4, -.62, 2.1, .055, None, n=12), BULB[i % 5], 4)
    return f


@scene
def marche():
    sky(NIGHT); night((-4.6, 2.1, .4)); g = snowy(.12, slope=.03); land(g, SNOW)
    for i in range(16): x = -14 + i * 1.9; put('pin', x, 13 + rr(-1, 1), -2.4, rr(1.1, 1.6), rr(0, 360), f=pine)
    X_, Y_, Z_ = 5.6, 9, 1.0; [O(X_, Y_ + s, Z_, 2.6, .06, 'm:c8a0ff', (90, 0, 0)) for s in (0, .5)]; C(X_, Y_ + .25, Z_, .25, .8, 'm:ffc23a', rot=(90, 0, 0)); [T([(X_, Y_ - .1, Z_), (X_ + s * 1.5, Y_ - .1, -2.4)], .08, 'm:c8a0ff') for s in (-1, 1)]
    for i in range(12):
        a = i * pi / 6 + .13; x, z = X_ + cos(a) * 2.6, Z_ + sin(a) * 2.6; T([(X_, Y_, Z_), (x, Y_, z)], .025, 'm:c8a0ff'); bulb(x, Y_ - .15, z, .09, BULB[i % 5], 46); M([C(x, Y_ + .25, z - .42, .3, .32, None, .36), ], ['e8384f', '3aa0f0', '2ed573', 'ffc23a'][i % 4], .04, 3); C(x, Y_ + .25, z - .08, .4, .12, 'fff', .05); T([(x, Y_ + .25, z), (x, Y_ + .25, z - .4)], .02, 'fff')
        for k in (.35, .68): bulb(X_ + cos(a) * 2.6 * k, Y_ - .1, Z_ + sin(a) * 2.6 * k, .05, BULB[(i + 1) % 5], 0)
    goods = ['🎁', '🔔', '🍪', '🧸', '🍬', '🧦', '🎄', '🍩', '🧁', '🍭', '🕯', '🍯', '⭐', '🥨']; goods = [k for k in goods if k in P]
    for i, x in enumerate((-6.0, -3.0, 0, 3.0, 6.0)):
        put(f's{i%3}', x, 3, -2.62, 1, 0, f=stall(['e02c48', '1f9a5a', 'f0801f'][i % 3])); point(x, 1.9, -.6, 50, 'ffc070', .3)
        for j in range(4): put(goods[(i * 4 + j) % len(goods)], x - .8 + j * .53, 2.6, -1.25, .23, -10); put(goods[(i * 3 + j + 5) % len(goods)], x - .8 + j * .53, 3.3, -.65, .2, -10)
    for x in (-6.15, 6.15): put('lamp', x, -.4, -2.6, 1.1, f=lamp); point(x, -.7, .1, 50, 'ffcf80'); lights.append((Vector((x, -.4, .02)), 'ffd27a', 90))
    festoon(); cam()


def wall(col, z0=-2.4, y=4, vert=True, n=22, kind='w'):
    for i in range(n): w = 18 / n; X(-9 + w * (i + .5), y, 1.5, w - .02, .2, 9, f'{kind}:{any_(col)}', .02)


def plank(x, y, w, h, col, d=.12):
    """Lame de bois, veine étirée dans la longueur."""
    X(x, y, -d / 2, w / 7, h, d, 'w:' + col, .012).scale.x = 7


def floor(col, z=-2.4, n=15, y0=-8, y1=4):
    for i in range(n): d = (y1 - y0) / n; X(rr(-1, 1), y0 + d * (i + .5), z - .1, 20, d - .02, .2, 'w:' + any_(col), .02)


def frame(x, z, w, h, y=3.85, night_=True):
    """Fenêtre sur paysage enneigé."""
    lit(X(x, y, z, w, .04, h, None, .001), '22327a', 1); m = lit(B(x + w * .28, y - .03, z + h * .28, (.17, .02, .17), None), 'fff0c4', 1.6)
    M([B(x - w * .3 + i * w * .3, y - .04, z - h * .42, (w * .24, .04, h * .2), None) for i in range(3)], SNOW, .03, 3); [put('pin', x - w * .33 + i * w * .22, y - .06, z - h * .4, (.2, .02, .24 + (i % 2) * .1), f=pine) for i in range(4)]
    for a, b, c, d in ((0, h / 2, w + .3, .16), (0, -h / 2, w + .3, .16), (-w / 2, 0, .16, h + .3), (w / 2, 0, .16, h + .3), (0, 0, .08, h), (0, 0, w, .08)): X(x + a, y - .14, z + b, c, .16, d, 'w:f4e4cc', .02)
    X(x, y - .3, z - h / 2 - .12, w + .6, .5, .1, 'w:f4e4cc', .02); M([B(x - w * .4 + i * w * .16, y - .35, z - h / 2 - .05, (.2, .12, .06), None) for i in range(6)], SNOW, .03, 3)


def shelf(x, z, w, items, s=.29, y=3.5):
    X(x, y, z, w, .7, .1, 'w:a8683a', .02); [X(x + k * (w / 2 - .3), y + .1, z - .2, .1, .4, .3, 'w:7a4628', .02) for k in (-1, 1)]
    for i, k in enumerate(items): put(k, x + ((i + .5) / len(items) - .5) * w, y - .05, z + .05 + s, s, -18 + (i % 3) * 12)


def indoor(warm='ffc890', e=700, amb='b08a98', k=.5): sky([(0, '2a1430'), (1, '2a1430')], amb, k); area((-3, -7, 5), (0, 3, -1), e, 5, tuple(rgb(warm))); area((5, -6, 3), (0, 3, -1), e * .35, 4, (.75, .8, 1))


@scene
def atelier():
    indoor(); wall(['8a5434', '7d4a2e', '955c3a', '84502f']); floor(['7a4830', '84502f', '6e4029']); frame(0, .75, 2.5, 1.9)
    shelf(-4.1, .95, 3.8, ['🧸', '🚂', '🎁', '🪀', '🎺']); shelf(4.1, .95, 3.8, ['🎸', '🎁', '🥁', '🚗', '🪅']); shelf(-4.1, -.7, 3.8, ['🎨', '⚽', '🎁', '🧩', '🚁']); shelf(4.1, -.7, 3.8, ['🎁', '🪁', '🚀', '🎩', '🎁'])
    for x in (-2, 2): C(x, 1.5, 2.75, .03, 1.2, '2a2140'); C(x, 1.5, 2.1, .42, .3, 'c8283c', .1); lit(B(x, 1.5, 1.98, .13, None), 'ffe0a0', 9); point(x, 1.3, 1.8, 110, 'ffc070', .3); lights.append((Vector((x, 1.5, 1.95)), 'ffd27a', 80))
    X(0, 2.6, -1.35, 4.2, 1.1, .16, 'w:c08850', .03); [X(s * 1.9, 2.6, -1.9, .2, .9, 1.1, 'w:8a5230', .03) for s in (-1, 1)]; [put(k, -1.6 + i * .8, 2.4, -1.0, .27, -20) for i, k in enumerate(('🔨', '🎁', '🖍', '🧶', '🎁')) if k in P]
    [put('🎁', x, y, -2.4 + s * .85, s, r) for x, y, s, r in ((-5.7, .4, .72, 20), (-4.6, -.2, .42, -14), (4.9, .1, .5, 10), (3.9, .7, .36, 40))]; put('🧸', 5.9, .1, -1.6, .8, -25); festoon(3); cam()


@scene
def salon():
    indoor('ffc48a', 520); X(0, 4, 1.5, 18, .2, 9, 'f:8c2444', .01); [X(-9 + i * .62, 3.89, 1.5, .035, .02, 9, 'e8b060', .002) for i in range(30)]; X(0, 3.8, -2.2, 18, .2, .45, 'w:f0dcc0', .04); floor(['8a5434', '7d4a2e', '955c3a'])
    X(0, 3.3, -.95, 3.0, 1, 2.9, 'c:8a4a3c', .04)
    for j in range(9):
        for i in range(8 + j % 2): x = -1.45 + (i + (.5 if j % 2 == 0 else 0)) * .37; X(max(-1.36, min(1.36, x)), 2.78, -2.2 + j * .32, .34, .12, .28, 'c:' + any_(['b8604a', 'a8503f', 'c8705a']), .03)
    X(0, 2.72, -1.5, 1.7, .3, 1.5, 'r:150a10', .02); O(0, 2.6, -.98, .85, .1, 'c:d8a080', (90, 0, 0)); X(0, 2.7, .62, 3.7, 1.2, .18, 'w:7a4224', .04); put('🔥', 0, 2.45, -1.68, .58); point(0, 2, -1.6, 190, 'ff8a30', .3); lights.append((Vector((0, 2.4, -1.6)), 'ff9a3a', 150)); [C(x, 2.3, -2.05, .1, 1.1, 'w:6a3c20', rot=(0, 90, r)) for x, r in ((0, 8), (.05, -10))]
    for i in range(4): put('🧦', -1.2 + i * .8, 2.08, .18, .32, -8)
    put('🕯', -1.4, 2.6, 1.02, .34); put('🕯', 1.4, 2.6, 1.02, .34); put('🕰', 0, 2.6, 1.12, .42, 0); [lights.append((Vector((x, 2.5, 1.3)), 'ffd27a', 40)) for x in (-1.4, 1.4)]
    put('🎄', 4.6, 2.4, -.4, 2.0); [lights.append((Vector((4.6 + cos(a) * r, 1.4, z)), BULB[i % 5], 26)) for i, (a, r, z) in enumerate([(j * 1.3, 1.3 - j * .11, -1.6 + j * .3) for j in range(10)])]
    M([X(-4.5, 2.5, -1.5, 2.6, 1.3, .7, None, .2), X(-4.5, 3.1, -.75, 2.6, .5, 1.6, None, .22), X(-5.8, 2.4, -1.15, .5, 1.5, 1.1, None, .22), X(-3.2, 2.4, -1.15, .5, 1.5, 1.1, None, .22)], 'f:1f7a6a', .05, 5); put('🧸', -4.5, 2.2, -.75, .5, -8); [C(x, 1.9, -2.2, .08, .4, 'w:6a3c20') for x in (-5.6, -3.4)]
    [put('🎁', x, y, -2.4 + s * .85, s, r) for x, y, s, r in ((3.3, 1.2, .45, 20), (5.6, 1, .55, -14), (4.4, .6, .33, 40))]; put('🖼', -4.5, 3.8, 1.1, .7, 0); C(0, .3, -2.38, 3.4, .05, 'f:b8324a').scale = (1, .55, 1); C(0, .3, -2.35, 2.9, .05, 'f:f0d8a8').scale = (1, .55, 1); C(0, .3, -2.32, 2.7, .05, 'f:a02440').scale = (1, .55, 1); festoon(4, 3.2, 2.9, 7.6); cam()


@scene
def sucre():
    sky([(0, 'ffe4c8'), (.4, 'ffb0d8'), (1, '7a60e0')], 'ffd8f0', .75); sun((48, 10, 30), 2.2, 'fff0d8'); f = lambda x, y: -2.6 + sin(x * .5 + y * .4) * .25 + max(0, y - 2) * .16 + sin(x * .31 + 2) * .3 * min(1, max(0, y) / 4)
    land(f, 's:ffc4e4'); [B(x, y, z, r, 's:' + c) for x, y, z, r, c in ((-9, 20, -2, 5, 'ffa8d8'), (3, 22, -3, 6, 'd8a8ff'), (11, 19, -2.4, 5, 'ffb8c8'))]
    def lol(c):
        def g(): C(0, 0, .8, .06, 1.7, 'fff'); C(0, 0, 1.9, .62, .22, c, rot=(90, 0, 0), bevel=.1); T([((.05 + i * .0135) * cos(i * .42), -.12, 1.9 + (.05 + i * .0135) * sin(i * .42)) for i in range(38)], .045, 'fff')
        return g
    def cane():
        T([(0, 0, 0), (0, 0, 1.6), (.1, 0, 1.95), (.42, 0, 2.05), (.68, 0, 1.85), (.7, 0, 1.6)], .13, 'fff'); [T([(-.12, -.07, .12 + i * .3), (0, -.14, .2 + i * .3), (.12, -.07, .28 + i * .3)], .055, 'e8283f') for i in range(6)]
    for i, (x, y, s) in enumerate(((-5.9, .6, 1.1), (-4.6, 4, 1), (4.7, 3.4, 1.1), (6, .4, 1), (2.4, 9, 1.2), (-1.8, 10, 1.2), (8, 9, 1.4), (-8, 9, 1.4))): put(f'l{i%4}', x, y, f(x, y), s, rr(-15, 15), f=lol(['ff5aa8', '5ac8ff', 'ffb02a', '8a6aff'][i % 4]))
    for x, y, s in ((-5, 1.6, .9), (5.3, 1.4, .9), (-6.4, 6, 1.1), (6.8, 6, 1.1)): put('cane', x, y, f(x, y), s, 0 if x < 0 else 180, f=cane)
    put('gh', 0, 8.5, f(0, 8.5), 1.5, -14, f=house('c07a3c', 'a85a28')); [put(k, x, y, f(x, y) + s * .8, s, 10) for k, x, y, s in (('🧁', -3.2, 5, .6), ('🍩', 3.3, 5.5, .6), ('🍬', -5.2, -.6, .4), ('🍭', 5.2, -.5, .5), ('🍓', 4.3, .4, .3), ('🍬', 2, 7, .4))]
    [put('nu', x, y, z, s, f=cloud_) for x, y, z, s in ((-7, 16, 4.6, 1.2), (1, 18, 5.6, 1), (8, 16, 4, 1.4))]; cam()


def cloud_(): M([B(x, y, z, r, None) for x, y, z, r in ((-1.2, 0, 0, .6), (-.5, -.1, .35, .8), (.35, 0, .45, .9), (1.1, 0, .1, .65), (0, -.3, -.05, .8), (1.7, 0, -.1, .4), (-1.8, 0, -.15, .38))], 's:ffffff', .07, 5)


@scene
def cuisine():
    indoor('ffe0b8', 620, 'e0c0b0', .6); X(0, 4, 1.5, 18, .2, 9, 'ffe6c8', .01); [X(-8.7 + i * .6, 3.88, -1.4 + j * .6, .57, .06, .57, '' + any_(['fff0dc', 'ffe2c0', 'ffd8ae']), .03) for i in range(30) for j in range(8)]; floor(['c89060', 'bc8456'])
    X(0, 2.9, -1.75, 14, 1.4, 1.3, 'c04a3c', .03); [(X(-5.7 + i * 1.9, 2.18, -1.75, 1.7, .08, 1.05, 'd85a48', .05), B(-5.7 + i * 1.9, 2.1, -1.5, .07, GOLD)) for i in range(7)]; X(0, 2.85, -1.05, 14.2, 1.6, .14, 'w:e8c088', .04)
    X(0, 2.15, -1.8, 1.9, .1, 1.2, '3a3450', .08); lit(X(0, 2.08, -1.75, 1.4, .03, .7, None, .01), 'ff9a3a', 2); put('🍪', 0, 2.0, -1.75, .22); point(0, 1.6, -1.7, 40, 'ff9a40'); frame(0, .85, 2.3, 1.7)
    shelf(-4.1, .9, 3.7, ['🍯', '🍪', '🧁', '🥛', '🍫']); shelf(4.1, .9, 3.7, ['🍩', '🍰', '🍭', '🥧', '🍬']); [put(k, x, 2.6, -.98 + s * z, s, -12) for k, x, s, z in (('🎂', 3.6, .55, .8), ('🥣', -2.2, .38, .8), ('🥕', 5.3, .36, .7), ('🍓', 2.1, .26, .9), ('🍊', -3.2, .28, .9), ('🍎', -3.8, .28, .9), ('🥞', -5.2, .4, .7))]; festoon(4, 1); cam()


@scene
def biblio():
    indoor('ffb870', 420, '9a7088', .45); X(0, 4.2, 1.5, 18, .2, 9, 'w:3a2016', .01); floor(['5a3020', '66382a', '4e2a1c']); col = ['b8323c', '2a6a9a', '2a8a5a', 'd8962a', '7a4a9a', 'c86a3a', '3a3a6a', 'a84a6a', 'e0c8a0', '1f7a7a']
    for j in range(5):
        X(0, 3.7, -2.35 + j * 1.18, 16, 1, .12, 'w:7a4628', .02)
        x = -7.8
        while x < 7.8:
            if R.random() < .07: k = any_(['🌍', '🕯', '🎁', '⏳', '🔔', '🔮', '🏆', '🧸']); put(k, x + .35, 3.45, -2.29 + j * 1.18 + .36, .34, -10); x += .75; continue
            w, h, c = rr(.11, .24), rr(.7, 1.0), any_(col); a = rr(-9, 2) if R.random() < .1 else 0; X(x + w / 2, 3.45, -2.29 + j * 1.18 + h / 2, w - .012, .62, h, 'f:' + c, .025, (0, a, 0)); [X(x + w / 2, 3.13, -2.29 + j * 1.18 + h * t, w - .008, .02, .035, GOLD, .004, (0, a, 0)) for t in (.2, .8)] if R.random() < .7 else None; x += w
    for i in range(6): X(-7.9 + i * 3.16, 3.5, 1.2, .2, 1.2, 8, 'w:8a5230', .03)
    for x in (-6, 6): X(x, .6, -1.9, .9, .9, 1, 'w:8a5230', .05); put('🕯', x, .5, -.95, .5); point(x, .2, -.2, 60, 'ffb050', .1); lights.append((Vector((x, .4, -.55)), 'ffd27a', 80))
    C(0, .6, -2.38, 3.6, .06, 'f:8a2440').scale = (1, .5, 1); C(0, .6, -2.35, 3.2, .06, 'f:d8a850').scale = (1, .5, 1); C(0, .6, -2.32, 3.05, .06, 'f:6a1a34').scale = (1, .5, 1); festoon(4, 2.4, 2.8, 7); cam()


@scene
def grotte():
    sky([(0, 'ffb8c8'), (.42, 'c08ae0'), (.8, '3a4ac0'), (1, '1a2080')], '5a90e0', .7); area((0, 16, 1), (0, 0, 0), 1700, 6, (.55, .82, 1)); lib.sc.collection.objects[-1].visible_camera = False; area((0, -9, 4), (0, 2, 0), 300, 6, (.7, .8, 1)); from mathutils import noise
    peaks(30, -2.5, 6, 6, 20, 'c:5a8ad0', .3); stars(160, 45, -3, 14, 14)
    for d, w, c in ((13, 5.6, 'i:4a90d8'), (7, 6.2, 'i:3a78c8'), (2.5, 6.6, 'i:2f62b0')):
        n, v, f = 180, [], []
        for i in range(n):
            a = i * 2 * pi / n
            for k in range(5): r = (w + k * 1.6) * (1 + .12 * noise.fractal((cos(a) * 3 + d, sin(a) * 3, k * .4), 1, 2, 5)); v.append((cos(a) * r * 1.25, d + k * -.5 + noise.noise((a * 9, k, d)) * .4, .15 + sin(a) * r * .62))
        f = [(i * 5 + k, ((i + 1) % n) * 5 + k, ((i + 1) % n) * 5 + k + 1, i * 5 + k + 1) for i in range(n) for k in range(4)]; me = bpy.data.meshes.new('g'); me.from_pydata(v, [], f); o = bpy.data.objects.new('g', me); lib.sc.collection.objects.link(o); me.materials.append(mat(c)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    for i in range(46): x = rr(-7.5, 7.5); y = rr(1, 9); h = rr(.5, 1.4) * (.55 + abs(x) * .09); C(x, y, 3.3 + y * .16 - h / 2, .02, h, 'i:a8e0ff', rr(.1, .22), n=9)
    g = snowy(.25, -2.75, .05); land(g, 's:b8dcff', (-14, 14), (-5, 16))
    def crys(c):
        def f(): [C(sin(a) * .35 * k, cos(a) * .3 * k, .55 - k * .12, .17, 1.3 - k * .35, 'i:' + c, .02, (cos(a) * -22 * k, sin(a) * 26 * k, 0), .01, 6) for a, k in ((0, 0), (1, 1), (2.4, .9), (3.9, 1.1), (5.2, .8))]
        return f
    for i, (x, y, s) in enumerate(((-5.7, .6, 1.5), (5.6, .4, 1.6), (-4.4, 2.6, 1.1), (4.5, 3, 1.1), (-6.5, 3.5, 1.7), (6.6, 4, 1.7), (-2.5, 8, 1.2), (3, 9, 1.3))): c = ['ff8ae8', '7af0ff', 'a88aff', '7affc8'][i % 4]; put(f'k{i%4}', x, y, g(x, y), s, i * 50, f=crys(c)); point(x, y - .5, g(x, y) + .7, 38, c, .3); lights.append((Vector((x, y, g(x, y) + .8)), c, 80))
    cam()


@scene
def espace():
    sky([(0, '2a1a6a'), (.5, '120a40'), (1, '060420')], '6a60b0', .35); sun((55, 0, 50), 3.4, 'fff0e0', 2); stars(900, 60, -17, 17, 32)
    def neb(x, z, r, c, a):
        m = bpy.data.materials.new('n'); m.use_nodes = True; t = m.node_tree; n, lk = t.nodes, t.links; e, tr, mx, tc, gr, nz, mu, mp, cr = [n.new('ShaderNode' + k) for k in ('Emission', 'BsdfTransparent', 'MixShader', 'TexCoord', 'TexGradient', 'TexNoise', 'Math', 'Mapping', 'ValToRGB')]
        gr.gradient_type = 'SPHERICAL'; lk.new(tc.outputs['Object'], gr.inputs[0]); nz.inputs['Scale'].default_value, nz.inputs['Detail'].default_value, nz.inputs['Distortion'].default_value = 1.8, 9, 1.2; lk.new(tc.outputs['Object'], nz.inputs['Vector']); lk.new(nz.outputs[0], cr.inputs[0]); cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = .38, .75; mu.operation = 'MULTIPLY'; pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.8; lk.new(gr.outputs[1], pw.inputs[0]); lk.new(pw.outputs[0], mu.inputs[0]); lk.new(cr.outputs[0], mu.inputs[1]); lk.new(mu.outputs[0], mx.inputs[0]); e.inputs[0].default_value, e.inputs[1].default_value = (*rgb(c), 1), a; lk.new(tr.outputs[0], mx.inputs[1]); lk.new(e.outputs[0], mx.inputs[2]); lk.new(mx.outputs[0], n['Material Output'].inputs[0])
        bpy.ops.mesh.primitive_plane_add(size=2, location=(x, 50 + rr(0, 3), z), rotation=(pi / 2, 0, 0)); o = bpy.context.object; o.scale = (r, r, r); o.data.materials.append(m); o.visible_shadow = False
    [neb(*a) for a in ((-11, 4, 21, 'd83ab0', .75), (13, -5, 21, '2a90e0', .7), (5, 9, 14, 'ff8040', .5), (-3, -8, 17, '7a4aff', .8))]
    def planet(x, y, z, r, a, b, ring_=None):
        o = B(x, y, z, r, 'c:' + a, n=80); m = mat('c:' + a).copy(); t = m.node_tree; n, lk = t.nodes, t.links; w, cr, tc = [n.new('ShaderNode' + k) for k in ('TexWave', 'ValToRGB', 'TexCoord')]; w.bands_direction = 'Z'; w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value, w.inputs['Detail'].default_value = .9, 5, 4; lk.new(tc.outputs['Object'], w.inputs['Vector']); lk.new(w.outputs[0], cr.inputs[0]); cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*rgb(a), 1), (*rgb(b), 1); lk.new(cr.outputs[0], n['Principled BSDF'].inputs['Base Color']); o.data.materials.clear(); o.data.materials.append(m)
        if ring_: [O(x, y, z, r * k, r * .07, ring_, (18, -16, 0), (1, 1, .12)) for k in (1.45, 1.65, 1.85)]
    planet(-10, 18, -4, 3.1, 'e8823a', 'ffd090', 'e8c090'); planet(11, 22, 4.6, 2.5, '3aa0d8', 'a8f0ff'); planet(3.2, 30, 8.6, 1.1, 'b05ad8', 'ffb0f0'); planet(14, 14, -7, 1.7, '5ab86a', 'e0ffa0')
    for i in range(16): x = any_([-1, 1]) * rr(4.5, 7.5); put('🪨', x, rr(1, 8), rr(-4, 3.4), rr(.08, .26), rr(0, 360), rr(0, 360))
    cam(0)


@scene
def ciel():
    sky([(0, 'ffd0b0'), (.35, 'ffe0dc'), (.7, '7ab4ff'), (1, '2a62d8')], 'cfe0ff', .8); sun((50, 0, -40), 2.1, 'ffe8c8'); peaks(40, -13, 11, 7, 34, 'c:7a88c8', .4)
    for i in range(15): put('nu', any_([-1, 1]) * rr(2.5, 13), rr(5, 24), rr(-5.5, 5), rr(.7, 1.7), rr(-20, 20), f=cloud_)
    for i in range(11): put('nu', -7.5 + i * 1.5, rr(1, 3), -4.1 + rr(-.2, .3), 1.1, rr(-20, 20), f=cloud_)
    def mongol(a, b):
        def f():
            for i in range(16): s = [L([(.02, 1.0), (.55, .86), (.92, .4), (.98, 0), (.8, -.5), (.4, -1.0), (.24, -1.2)], None, n=48)][0]; s.data.materials.append(mat('f:' + a)); s.data.materials.append(mat('f:' + b)); [setattr(p, 'material_index', (k % 48) // 4 % 2) for k, p in enumerate(s.data.polygons)]; break
            X(0, 0, -1.85, .42, .42, .34, 'w:a8683a', .05); [T([(x, y, -1.68), (x * 1.3, y * 1.3, -1.15)], .015, '6a4028') for x in (-.18, .18) for y in (-.18, .18)]
        return f
    put('mg1', -4.5, 7, 1.1, 1.25, f=mongol('e8384f', 'fff')); put('mg2', 5.4, 10, 2.0, 1.25, f=mongol('2e8cf0', 'ffd23a')); put('mg3', 3.0, 20, .4, 1.3, f=mongol('2eb573', 'fff')); cam(0)


def ground(col, amp=.12, s=.5, seed=0):
    from mathutils import noise
    f = lambda x, y: noise.fractal((x * s + seed, y * s, seed), 1, 2, 5) * amp; land(f, col, (-8, 8), (-5, 5), 260); return f


def corners(f, n=3):
    for i in (-1, 1):
        for j in (-1, 1): [f(i * (6.15 - (k % 2) * .75 - (k // 2) * .1), j * (3.35 - (k // 2) * .8) - (.35 if j > 0 else -.1), k) for k in range(n)]


def snowground(sunc, e, amb, k, tint):
    sky([(0, 'fff'), (1, 'fff')], amb, k); sun((40, -28, 0), e, sunc, 4); f = ground('s:' + tint, .3, .42); corners(lambda x, y, k: put('pin', x, y - .55, -.1, .95 - k * .13, k * 70, rx=-38, f=pine), 4)
    for x0, y0, a, n in ((-3.6, -2.7, .5, 8), (2.4, 1.6, -.35, 8)): [B(x0 + cos(a) * i * .34 - sin(a) * (i % 2) * .16, y0 + sin(a) * i * .34 + cos(a) * (i % 2) * .16, f(x0 + i * .3, y0) + .015, (.09, .06, .02), 's:c4d8f0', (0, 0, math.degrees(a))) for i in range(n)]
    [put('🪨', x, y, 0, s, x * 60) for x, y, s in ((-5.2, 1.2, .16), (5.5, -1.0, .2), (4.8, 1.4, .1))]; top()


@scene
def neige(): snowground('fff4e0', 2.6, 'b8d0f8', .75, 'f4f9ff')


@scene
def nuit():
    snowground('8aa0ff', 1.5, '5a70d8', .55, 'dfe8ff'); [point(x, y, .9, 26, c, .2) for x, y, c in ((-5.6, 2.2, 'ffb050'), (5.6, 2.2, 'ff70a0'), (-5.6, -2.6, '70ffb0'), (5.6, -2.6, 'ffb050'))]
    for i in (-1, 1):
        for j in (-1, 1): [bulb(i * (6.0 - (k % 3) * .4), j * 2.9 + (k // 3) * .4 - .2, .8, .05, BULB[k % 5], 30) for k in range(6)]


@scene
def parquet():
    sky([(0, 'fff'), (1, 'fff')], 'ffe0c8', .55); area((-3, 3, 7), (0, 0, 0), 520, 5, (1, .86, .68)); area((5, -3, 5), (0, 0, 0), 160, 4, (.8, .85, 1)); X(0, 0, -.2, 20, 12, .1, 'c:4a2a1a')
    for j in range(13):
        x = -7 - rr(0, 2)
        while x < 7: w = rr(1.8, 3.2); plank(x + w / 2, -3.7 + j * .6, w - .02, .58, any_(['b87a4a', 'c08352', 'ac7042', 'c98c5a'])); x += w
    for r, c, z in ((3.9, 'd8a03a', .02), (3.78, 'a8283e', .03), (3.2, 'f4e2c4', .035), (3.08, '2a7a5a', .04), (2.2, 'f4e2c4', .045), (2.1, 'b8324a', .05)): C(0, -.4, z, r, .03, 'f:' + c, n=128, bevel=.01).scale = (1.46, .78, 1)
    for i in range(24): a = i * pi / 12; S([(u * .13, v * .13) for u, v in star()], .02, 'f:ffd23a', bevel=.002); o = bpy.context.scene.collection.objects[-1]; o.rotation_euler = (-pi / 2, 0, 0); o.location = (cos(a) * 3.49 * 1.46, -.4 + sin(a) * 3.49 * .78, .07)
    corners(lambda x, y, k: put(['🎁', '🧸', '🎁'][k % 3], x, y, .25, [.4, .36, .28][k % 3], k * 40 + 15, rx=-35), 3); top()


@scene
def mer():
    sky([(0, 'fff'), (1, 'fff')], 'a8d8ff', .7); sun((38, -26, 0), 3, 'fff0dc', 3); from mathutils import noise
    m = mat('2a8ed0'); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .08; land(lambda x, y: noise.fractal((x * .8, y * 1.5, 0), .9, 2.1, 6) * .16 + sin(x * .6 + y * 2.2 + noise.noise((x * .4, y * .4, 3)) * 3) * .05, '2a8ed0', (-8, 8), (-5, 5), 300)
    for x, y, s in ((-5.7, 2.2, .62), (-4.4, 2.75, .28), (5.6, 2.1, .7), (4.2, 2.7, .24), (-5.8, -2.7, .55), (-4.6, -3.1, .26), (5.8, -2.6, .6), (4.5, -3.0, .3), (-6.2, -.3, .3), (6.2, 0, .32)): put('floe', x, y, .05, s, x * 47, f=floe)
    top()


@scene
def bonbon():
    sky([(0, 'fff'), (1, 'fff')], 'ffe4f4', .75); sun((36, -24, 0), 2.4, 'fff4e8', 5); [X(-7 + i * .8, -4 + j * .8, 0, .77, .77, .16, ['ffc4e0', 'fff0f8'][(i + j) % 2], .07) for i in range(19) for j in range(11)]
    for i in range(170): x, y = rr(-6.4, 6.4), rr(-3.6, 2.8); T([(x, y, .1), (x + rr(-.09, .09), y + rr(-.09, .09), .1)], .025, any_(['ff5a8a', '5ac8ff', 'ffd23a', '7ae08a', 'fff']))
    corners(lambda x, y, k: put(['🍭', '🍬', '🧁', '🍩'][k % 4], x, y, .35, [.5, .4, .36, .34][k % 4], k * 50, rx=-55), 4); top()


@scene
def pente():
    """Versant d'« avalanche » : la crête relie (250, 650) à (790, 190), refuge en bas à droite."""
    from mathutils import noise
    sky([(0, 'b8d8f4'), (.45, '5a9ae0'), (1, '1a3a9a')], '9ab8f0', .5); sun((58, -52, 0), 1.9, 'fff0dc'); peaks(26, -2, 7, 6, rock='c:7a8ec8')
    prof = lambda x: -2.95 + 4.75 * (x + 3.95) / 5.4 if x < 1.5 else 1.8 - (x - 1.5) * 1.75 if x < 4 else -2.55
    land(lambda x, y: max(-3.4, prof(x) + (0 if y > 0 else y * (.5 + .9 * max(0, prof(x) + 2.9) / 4.7)) - max(0, y) * .7 + noise.fractal((x * .9, y * .9, 4), .9, 2.1, 6) * .42 * min(1, abs(y) * .8 + .08)), SNOW, (-9, 9), (-4, 7), 260); land(snowy(.12, -2.75, .03), SNOW, (-14, 14), (-6, 12))
    put('m', 5.2, 1.4, -2.75, 1.25, -16, f=house('b8703c', '6a3a28')); point(4.8, -.4, -1.7, 40, 'ffb050', .3)
    for x, y, s in ((-6.2, 2, 1.3), (-5.2, 3.5, 1), (3.3, 2.6, .9), (6.5, -.2, 1.2)): put('pin', x, y, -2.75, s, x * 40, f=pine)
    [put('🪨', x, -.5, prof(x) - .75, s, x * 90) for x, s in ((-1.6, .22), (.3, .28), (1.2, .18))]; cam()


def texture(f):
    """Matière plein cadre, vue de dessus (6 × 6 unités)."""
    def g(): k = .8 if f.__name__ in ('neige', 'glace') else 1; sky([(0, 'fff'), (1, 'fff')], 'dce8ff' if k < 1 else 'fff0e0', .75 * k); sun((38 if k == 1 else 58, -26, 0), 2.6 * k, 'fff4ec', 5); f(); camera((0, 0, 10), (0, 0, 0), ortho=6).rotation_euler = (0, 0, 0)
    SC['t_' + f.__name__] = g


@texture
def bois():
    for i in range(6): x = -4 + rr(-.6, .6); [plank(x + k * 3.4 + 1.7, -2.5 + i, 3.36, .95, any_(['b87242', 'c27c4a', 'a9663a'])) for k in range(-1, 3)]; X(0, 0, -.3, 9, 9, .2, 'c:4a2a1a') if not i else None
@texture
def feutre(): ground('f:1f8a62', .02, 2)
@texture
def neige(): ground('s:f2f8ff', .16, .9)
@texture
def glace(): ground('s:9ad4f8', .05, .6); [T([(x, y, .02), (x + rr(-.5, .5), y + rr(-.5, .5), .03), (x + rr(-1, 1), y + rr(-1, 1), .02)], .012, 'fff') for x, y in [(rr(-3, 3), rr(-3, 3)) for _ in range(16)]]
@texture
def brique(): X(0, 0, -.1, 8, 8, .2, 'c:d8b8a0'); [X(-3.6 + i * 1.02 + (j % 2) * .5, -2.75 + j * .5, .1, .96, .44, .2, 'c:' + any_(['b8543f', 'a84a38', 'c4644a']), .05) for i in range(8) for j in range(12)]
@texture
def haie(): X(0, 0, -.2, 8, 8, .2, 'c:1a5a34'); [B(rr(-3.2, 3.2), rr(-3.2, 3.2), rr(-.1, .1), rr(.14, .26), 'p:' + any_(['2a8a4c', '35a05a', '1f7a42'])) for _ in range(420)]; [B(rr(-3, 3), rr(-3, 3), .3, .07, 'e32f45') for _ in range(16)]
@texture
def metal(): [(X(-2 + i * 2, -2 + j * 2, 0, 1.96, 1.96, .2, 'm:8a9cc8', .06), [C(-2 + i * 2 + a * .8, -2 + j * 2 + b * .8, .13, .07, .08, 'm:c8d4f0', .05) for a in (-1, 1) for b in (-1, 1)]) for i in range(3) for j in range(3)]
@texture
def pierre(): X(0, 0, -.1, 8, 8, .2, 'c:3a3468'); [X(-3 + i * .75 + (j % 2) * .37, -2.8 + j * .56, .05, .7, .5, rr(.2, .3), 'c:' + any_(['6a62a8', '5e5698', '746cb4']), .09) for i in range(9) for j in range(11)]


def run(n, out, essai):
    global R; reset(size=(512, 512) if n[:2] == 't_' else (640, 360) if essai else (1920, 1080), samples=12 if essai else 10, transparent=False); lights.clear(); _col.clear(); R.seed(sum(map(ord, n)))
    SC[n](); lib.sc.cycles.adaptive_threshold = .05; lib.sc.render.image_settings.quality = 88; bpy.context.view_layer.update(); L_ = []
    for p, c, r in lights: u = world_to_camera_view(lib.sc, lib.sc.camera, p); L_.append([round(u.x * 1280), round(720 - u.y * 720), '#' + c, r])
    if L_:
        with open(f'{out}/{n}.json', 'w') as f: json.dump(L_, f)
    shot(f'{out}/{n}.webp')


if __name__ == '__main__':
    out, *sel = sys.argv[1:]; os.makedirs(out, exist_ok=True); essai = '--essai' in sel; sel = [s for s in sel if s != '--essai']; ns = list(SC)
    if sel and '/' in sel[0]: i, k = map(int, sel[0].split('/')); ns = ns[i::k]
    elif sel: ns = [n for n in ns if n in sel]
    for n in ns:
        if not essai and os.path.exists(f'{out}/{n}.webp'): continue            # reprise
        try: run(n, out, essai)
        except Exception as e: import traceback; print('ECHEC', n, repr(e), traceback.format_exc().splitlines()[-3:])
