"""Modélisation et rendu Cycles (module bpy). Repère : x à droite, y vers le fond, z en haut ; un objet tient dans [-1, 1].

Matières : « [genre:]rrggbb » — sans genre : plastique verni. m métal, f tissu, w bois, s neige, g verre, e lumière,
k peau, r mat, i glace, p poil, c chocolat/pâte.
"""
import bpy, math, os
from math import pi, sin, cos, radians
from mathutils import Matrix, Vector

sc = None
_mats = {}
_caps = {}                                               # extrémités arrondies des tubes, à fondre avec eux dans M


def reset(res=384, samples=40, size=None, transparent=True):
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _caps.clear()
    sc = bpy.context.scene
    r, cy = sc.render, sc.cycles
    r.engine = 'CYCLES'
    cy.device, cy.samples, cy.use_denoising, cy.use_adaptive_sampling, cy.adaptive_threshold = 'CPU', samples, True, True, .02
    cy.max_bounces, cy.transmission_bounces, cy.transparent_max_bounces, cy.caustics_reflective, cy.caustics_refractive = 4, 4, 8, False, False
    r.film_transparent = transparent
    r.use_persistent_data = True
    r.resolution_x, r.resolution_y = size or (res, res)
    r.image_settings.file_format, r.image_settings.quality = 'WEBP', 90
    r.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    return sc


def rgb(h):
    h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294 for v in (int(h[i:i + 2], 16) for i in (0, 2, 4)))


def mat(spec):
    """Matière décrite par sa spécification, partagée entre objets."""
    if spec in _mats:
        return _mats[spec]
    kind, col = spec.split(':') if ':' in spec else ('', spec)
    m = bpy.data.materials.new(spec)
    m.use_nodes = True
    t = m.node_tree
    n, lk = t.nodes, t.links
    b = n['Principled BSDF']
    s = lambda **k: [setattr(b.inputs[a.replace('_', ' ')], 'default_value', v) for a, v in k.items()]
    c = rgb(col)
    s(Base_Color=(*c, 1), Roughness=.32, Coat_Weight=.5, Coat_Roughness=.12)

    def bump(scale, strength, detail=3, tex='ShaderNodeTexNoise', dist=.05):
        x, bp, co = n.new(tex), n.new('ShaderNodeBump'), n.new('ShaderNodeTexCoord')
        x.inputs['Scale'].default_value = scale
        if 'Detail' in x.inputs:
            x.inputs['Detail'].default_value = detail
        bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = strength, dist
        lk.new(co.outputs['Object'], x.inputs['Vector'])
        lk.new(x.outputs[0], bp.inputs['Height'])
        lk.new(bp.outputs[0], b.inputs['Normal'])
        return x

    def vary(x, lo, hi, a=.3, z=.7):
        r = n.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = a, z
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*[v * lo for v in c], 1), (*[min(1, v * hi) for v in c], 1)
        lk.new(x.outputs[0], r.inputs[0])
        lk.new(r.outputs[0], b.inputs['Base Color'])

    if kind == 'm':
        s(Metallic=.82, Roughness=.24, Coat_Weight=.4)
    elif kind == 'f':
        s(Roughness=.9, Coat_Weight=0, Sheen_Weight=.6, Sheen_Roughness=.4)
        vary(bump(55, .35, 2), .82, 1.12)
    elif kind == 'w':
        s(Roughness=.5, Coat_Weight=.25)
        x = bump(2.2, .12, 8)
        x.inputs['Distortion'].default_value = 1.5
        mp = n.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1, 1, 9)
        co = [q for q in n if q.type == 'TEX_COORD'][0]
        lk.new(co.outputs['Object'], mp.inputs[0]); lk.new(mp.outputs[0], x.inputs['Vector'])
        vary(x, .55, 1.25)
    elif kind == 's':
        s(Roughness=.6, Coat_Weight=.15, Subsurface_Weight=.35, Subsurface_Scale=.12, Subsurface_Radius=(.6, .8, 1))
        bump(9, .3, 6)
    elif kind == 'g':
        s(Roughness=.05, Coat_Weight=1, IOR=1.6)                    # faux verre : transparent teinté et reflets, lisible sur tout fond
        tr, mx, fr, ad = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeFresnel'), n.new('ShaderNodeMath')
        tr.inputs[0].default_value, ad.inputs[1].default_value = (*[v * .6 + .4 for v in c], 1), .16
        lk.new(fr.outputs[0], ad.inputs[0]); lk.new(ad.outputs[0], mx.inputs[0]); lk.new(tr.outputs[0], mx.inputs[1]); lk.new(b.outputs[0], mx.inputs[2])
        lk.new(mx.outputs[0], n['Material Output'].inputs[0])
    elif kind == 'i':
        s(Roughness=.12, Transmission_Weight=.45, IOR=1.31, Subsurface_Weight=.2, Subsurface_Scale=.2)
        bump(4, .25, 5)
    elif kind == 'e':
        s(Emission_Color=(*c, 1), Emission_Strength=1.6)
    elif kind == 'k':
        s(Roughness=.42, Coat_Weight=.12, Subsurface_Weight=.25, Subsurface_Scale=.08, Subsurface_Radius=(1, .35, .2))
    elif kind == 'r':
        s(Roughness=.75, Coat_Weight=0)
    elif kind == 'p':
        s(Roughness=.85, Coat_Weight=0, Sheen_Weight=.8, Sheen_Roughness=.5)
        x = bump(16, .75, 8, dist=.07)
        mp = n.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1.6, 1.6, .5)
        co = [q for q in n if q.type == 'TEX_COORD'][0]
        lk.new(co.outputs['Object'], mp.inputs[0]); lk.new(mp.outputs[0], x.inputs['Vector'])
        vary(x, .72, 1.18)
    elif kind == 'c':
        s(Roughness=.5, Coat_Weight=.2)
        vary(bump(7, .35, 7), .7, 1.15)
    _mats[spec] = m
    return m


def _fin(o, col, smooth=True, rot=None, bevel=0, sub=0):
    if col:
        o.data.materials.append(mat(col))
    if rot:
        o.rotation_euler = [radians(a) for a in rot]
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 5, 'ANGLE'
    if sub:
        q = o.modifiers.new('s', 'SUBSURF')
        q.levels = q.render_levels = sub
    if smooth and hasattr(o.data, 'polygons'):
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


def B(x, y, z, r, col, rot=None, n=40):
    """Boule ou ellipsoïde ; r : rayon ou (rx, ry, rz)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=n // 2, location=(x, y, z))
    o = bpy.context.object
    o.scale = r if isinstance(r, tuple) else (r, r, r)
    return _fin(o, col, rot=rot)


def X(x, y, z, w, d, h, col, bevel=.05, rot=None):
    """Pavé arrondi, dimensions complètes."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.data.transform(Matrix.Diagonal((w, d, h, 1)))
    return _fin(o, col, rot=rot, bevel=min(bevel, min(w, d, h) * .49))


def C(x, y, z, r, h, col, r2=None, rot=None, bevel=.03, n=48):
    """Cylindre ou tronc de cône, axe z avant rotation."""
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z))
    return _fin(bpy.context.object, col, rot=rot, bevel=min(bevel, h * .45, max(r, r2 or 0) * .45))


def O(x, y, z, R, r, col, rot=None, scale=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=20, location=(x, y, z))
    o = bpy.context.object
    if scale:
        o.scale = scale
    return _fin(o, col, rot=rot)


def L(pts, col, x=0, y=0, z=0, rot=None, n=56, sub=1):
    """Solide de révolution : profil [(rayon, z)…]."""
    v = [(r * cos(a * 2 * pi / n), r * sin(a * 2 * pi / n), h) for r, h in pts for a in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(pts) - 1) for i in range(n)]
    f += [tuple(reversed(range(n))), tuple(range((len(pts) - 1) * n, len(pts) * n))]
    me = bpy.data.meshes.new('l')
    me.from_pydata(v, [], f)
    o = bpy.data.objects.new('l', me)
    sc.collection.objects.link(o)
    o.location = (x, y, z)
    return _fin(o, col, rot=rot, sub=sub)


def T(pts, r, col, r2=None, close=False, straight=False):
    """Tube lissé passant par des points 3D ; r2 : rayon final (effilé)."""
    cu = bpy.data.curves.new('t', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps, cu.resolution_u = '3D', 1, 6, True, 16
    s = cu.splines.new('BEZIER')
    s.bezier_points.add(len(pts) - 1)
    for i, (p, q) in enumerate(zip(s.bezier_points, pts)):
        p.co = q
        p.handle_left_type = p.handle_right_type = 'VECTOR' if straight else 'AUTO'
        p.radius = r + ((r if r2 is None else r2) - r) * i / max(1, len(pts) - 1)
    s.use_cyclic_u = close
    o = bpy.data.objects.new('t', cu)
    sc.collection.objects.link(o)
    cu.materials.append(mat(col))
    if not close:
        _caps[o.name] = [B(*q, k, col, n=20) for q, k in ((pts[0], r), (pts[-1], r if r2 is None else r2))]
    return o


def S(pts, d, col, y=0, bevel=.05, smooth=False, rot=None, x=0, z=0, holes=()):
    """Plaque découpée dans le plan xz : contour [(x, z)…], épaisseur d. smooth : contour arrondi."""
    cu = bpy.data.curves.new('s', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.bevel_resolution, cu.resolution_u = '2D', 'BOTH', 5, 12
    cu.extrude, cu.bevel_depth, cu.offset = max(0, d / 2 - bevel), bevel, -bevel
    for ring in (pts, *holes):
        s = cu.splines.new('BEZIER')
        s.bezier_points.add(len(ring) - 1)
        for p, q in zip(s.bezier_points, ring):
            p.co = (*q, 0)
            p.handle_left_type = p.handle_right_type = 'AUTO' if smooth else 'VECTOR'
        s.use_cyclic_u = True
    o = bpy.data.objects.new('s', cu)
    sc.collection.objects.link(o)
    if col:
        cu.materials.append(mat(col))
    o.location = (x, y, z)
    r = [radians(a) for a in (rot or (0, 0, 0))]
    o.rotation_euler = (pi / 2 + r[0], r[1], r[2])
    return o


def M(parts, col, voxel=.035, smooth=12):
    """Fond plusieurs volumes en une seule masse lisse (animaux, neige, pâte)."""
    bpy.ops.object.select_all(action='DESELECT')
    dg = bpy.context.evaluated_depsgraph_get()
    import bmesh
    bm = bmesh.new()
    for o in [q for p in parts for q in (p, *_caps.pop(p.name, ()))]:
        dg.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_basis)
        bm.from_mesh(me)
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('m')
    bm.to_mesh(me)
    me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    o = bpy.data.objects.new('m', me)
    sc.collection.objects.link(o)
    me.materials.clear()
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', voxel, True
    k = o.modifiers.new('k', 'SMOOTH')
    k.iterations, k.factor = smooth, .5
    me.materials.append(mat(col))
    return o


def text(s, size, d, col, x=0, y=0, z=0, rot=(90, 0, 0)):
    cu = bpy.data.curves.new('x', 'FONT')
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.align_x, cu.align_y = s, size, d / 2, .025, 4, 'CENTER', 'CENTER'
    f = os.path.join(os.path.dirname(__file__), 'lilita.ttf')
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('x', cu)
    sc.collection.objects.link(o)
    cu.materials.append(mat(col))
    o.location, o.rotation_euler = (x, y, z), [radians(a) for a in rot]
    return o


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new('g', None)
    sc.collection.objects.link(e)
    for o in objs:
        if o.parent is None:
            o.parent = e
    e.location, e.rotation_euler = loc, [radians(a) for a in rot]
    e.scale = scale if isinstance(scale, tuple) else (scale,) * 3
    return e


def since(before):
    return [o for o in sc.collection.objects if o not in before]


def star(n=5, R=1, r=.45, a0=90):
    return [((R if i % 2 == 0 else r) * cos(radians(a0 + i * 180 / n)), (R if i % 2 == 0 else r) * sin(radians(a0 + i * 180 / n))) for i in range(2 * n)]


def ring(n, r, a0=0):
    return [(r * cos(radians(a0) + i * 2 * pi / n), r * sin(radians(a0) + i * 2 * pi / n)) for i in range(n)]


def area(loc, target, energy, size, col=(1, 1, 1)):
    d = bpy.data.lights.new('l', 'AREA')
    d.energy, d.size, d.color = energy, size, col
    o = bpy.data.objects.new('l', d)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def world(top, bot, strength=1):
    """Ciel en dégradé vertical, utilisé pour l'éclairage et les reflets."""
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    n, lk = w.node_tree.nodes, w.node_tree.links
    co, sep, rmp, bg = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB'), n['Background']
    mr = n.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = -1, 1
    rmp.color_ramp.elements[0].color, rmp.color_ramp.elements[1].color = (*rgb(bot), 1), (*rgb(top), 1)
    lk.new(co.outputs['Generated'], sep.inputs[0]); lk.new(sep.outputs[2], mr.inputs[0]); lk.new(mr.outputs[0], rmp.inputs[0]); lk.new(rmp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength


def camera(loc, target, lens=85, ortho=None):
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    if ortho:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', ortho
    sc.camera = cam
    return cam


def studio():
    """Éclairage commun des objets et personnages : principale chaude, contre-jour froid, grand réflecteur."""
    world('ffffff', 'a89cd8', .5)
    area((-3.2, -4, 4.6), (0, 0, 0), 250, 2.6, (1, .95, .88))
    area((4, -2.5, 1.4), (0, 0, 0), 90, 3, (.8, .88, 1))
    area((1.5, 4, 3.6), (0, 0, .2), 330, 2, (.85, .9, 1))


def bounds():
    import numpy as np
    bpy.context.view_layer.update()
    pts = []
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if i.object.type in ('MESH', 'CURVE', 'FONT'):
            me = i.object.to_mesh()
            v = np.empty(len(me.vertices) * 3, 'f')
            me.vertices.foreach_get('co', v)
            m = np.array(i.matrix_world)
            if len(v): pts.append(v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
            i.object.to_mesh_clear()
    p = np.concatenate(pts)
    return Vector(p.min(0)), Vector(p.max(0))


def shot(path):
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
