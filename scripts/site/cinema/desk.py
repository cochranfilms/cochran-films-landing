"""
A real place for Flare to be: an oak desk by a window in the late afternoon, with a storyboard on it.

render.py --set desk builds it round him. k holds render.py's own tools (Mat, mesh, solid, tube, lamp, zup).
Everything is in the site's space: x right, y up, z toward you, and the top of the desk is y = 0. One unit is about 6 cm.

His hands really touch the page. export.mjs works the arms out from the same spots PAGE uses here (touch.js).
"""
import math
import tempfile

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageFilter

import sheet

R = np.random.default_rng(5)
# Where the page lies: middle, size and how far it is turned
PAGE = dict(x=0.10, z=2.98, w=5.2, h=3.70, turn=-0.05)


def picture(name, im):
    f = tempfile.NamedTemporaryFile(suffix=f'-{name}.png', delete=False)
    f.close()
    im.save(f.name)
    return bpy.data.images.load(f.name)


def garden(w=900, h=1200):
    """What is outside, far out of focus: leaves with the sun behind them."""
    a = np.ones((h, w, 3)) * np.array([0.93, 0.92, 0.80])
    im = Image.fromarray((a * 255).astype(np.uint8))
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for i in range(900):
        y = R.random() ** 0.8 * h
        x, r = R.random() * w, R.uniform(14, 70)
        g = R.random()
        low = y / h
        c = np.array([0.55, 0.62, 0.26]) * (1.25 - 0.75 * low) * (0.55 + 0.75 * g)
        if R.random() < 0.2:
            c = np.array([1.0, 0.95, 0.74])
        d.ellipse([x - r, y - r, x + r, y + r], fill=tuple((np.clip(c, 0, 1) * 255).astype(int)))
    return im.filter(ImageFilter.GaussianBlur(16))


def hills(w=900, h=600):
    """The print on the wall: hills in fog."""
    y = np.linspace(0, 1, h)[:, None]
    a = np.ones((h, w)) * (0.80 - 0.22 * y)
    x = np.linspace(0, 1, w)
    for i in range(5):
        ridge = 0.40 + i * 0.11 + sum(np.sin(x * f * 6.28 + R.random() * 6) * m for f, m in ((1.1, 0.07), (2.7, 0.035), (6, 0.013), (15, 0.004)))
        tone = 0.56 - i * 0.11
        a = np.where(y > ridge[None], tone + 0.22 * np.clip((y - ridge[None]) * 3.0, 0, 1) * (i < 4), a)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert('RGB').filter(ImageFilter.GaussianBlur(1))


def desk(k):
    Mat, mesh, solid, tube, lamp, zup, M = k.Mat, k.mesh, k.solid, k.tube, k.lamp, k.zup, k.M
    scene = bpy.context.scene

    def image(m, img, uvname='raw'):
        n = m.n.new('ShaderNodeTexImage')
        n.image = img
        n.extension = 'EXTEND'
        u = m.n.new('ShaderNodeUVMap')
        u.uv_map = uvname
        m.t.links.new(u.outputs[0], n.inputs[0])
        return n.outputs[0]

    # ——— Oak, oiled, with the grain running side to side ———
    m = Mat('oak', Specular_IOR_Level=0.42)
    at = m.add('ShaderNodeTexCoord', 'Object')
    mul = lambda v, by: m.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=v, i1=by)
    drift = m.add('ShaderNodeVectorMath', _set={'operation': 'SCALE'}, i0=m.add('ShaderNodeTexNoise', 1, Vector=mul(at, (0.10, 0.34, 0.34)), Scale=1.0, Detail=2.0), Scale=2.6)
    long = m.add('ShaderNodeVectorMath', _set={'operation': 'ADD'}, i0=mul(at, (0.05, 1.0, 1.0)), i1=drift)
    rings = m.add('ShaderNodeTexWave', 1, _set={'bands_direction': 'Y', 'wave_profile': 'SAW'}, Vector=long, Scale=0.42, Distortion=1.6, Detail=3.0, Detail_Scale=1.4)
    streak = m.noise(mul(at, (0.35, 11, 11)), 1.5, 6, 0.68)
    pores = m.span(m.noise(mul(at, (1.5, 48, 48)), 1.7, 3, 0.62), 0.57, 0.70)
    tone = m.math('ADD', m.math('MULTIPLY', rings, 0.42), m.math('MULTIPLY', streak, 0.58))
    wood = m.mix(m.span(tone, 0.22, 0.74), '#a07a54', '#cdab84')
    wood = m.mix(m.math('MULTIPLY', pores, 0.42), wood, '#73502f')
    rub = m.noise(at, 0.7, 6, 0.65)
    m.set(Base_Color=wood, Roughness=m.span(rub, 0.3, 0.7, 0.36, 0.52), Normal=m.bump(m.math('SUBTRACT', tone, m.math('MULTIPLY', pores, 0.5)), 0.16, 0.012))
    M['oak'] = m
    top = solid('desk', (46, 0.7, 17.5), (0, -0.35, 1.0), m, 0.06)

    # ——— The room ———
    m = Mat('plaster', Roughness=0.95, Specular_IOR_Level=0.15)
    m.set(Base_Color=m.mix(m.noise(m.add('ShaderNodeTexCoord', 'Object'), 0.35, 5, 0.6), '#d6cdc1', '#e0d8cc'))
    WALL = -9.6
    solid('wall', (60, 40, 0.3), (6.4, 8, WALL - 0.15), m, 0.01)
    M['pale oak'] = Mat('pale oak', Base_Color='#c89a68', Roughness=0.6)
    M['steel'] = Mat('steel', Base_Color='#191817', Roughness=0.5)
    M['black'] = Mat('black', Base_Color='#1b1a1b', Roughness=0.55)
    M['cream'] = Mat('cream', Base_Color='#e4d8c5', Roughness=0.7)
    M['alu'] = Mat('alu', Base_Color='#9c9a98', Roughness=0.34, Metallic=0.9)
    M['clay'] = Mat('clay', Base_Color='#b8aa98', Roughness=0.9)

    # A window in the side of the room, at the left. Black steel bars, leaves outside.
    m = Mat('garden', Base_Color='#000000', Roughness=1.0)
    m.set(Emission_Color=image(m, picture('garden', garden())), Emission_Strength=1.35)
    M['garden'] = m
    gx, gz, gw, gh = -8.6, -13.4, 11.0, 15.0
    P = zup([[gx - gw / 2, -0.5, gz], [gx + gw / 2, -0.5, gz], [gx + gw / 2, gh, gz], [gx - gw / 2, gh, gz]])
    g = mesh('garden', P, np.array([[0, 1, 2], [0, 2, 3]], dtype=np.int32), 'garden', uv=np.array([[0, 0], [1, 0], [1, 1], [0, 1]], dtype=np.float32))
    g.visible_diffuse = g.visible_shadow = False
    solid('jamb', (0.42, 30, 0.7), (-3.75, 8, WALL + 0.1), M['steel'], 0.03)
    solid('bar', (0.24, 30, 0.4), (-6.9, 8, WALL + 0.1), M['steel'], 0.03)
    for y in (0.5, 3.5, 6.5):
        solid('rail', (9, 0.24, 0.4), (-8.1, y, WALL + 0.1), M['steel'], 0.03)
    bpy.data.objects['wall'].location.x = 26.2
    solid('sill', (9.4, 0.3, 1.3), (-8.1, 0.18, WALL + 0.5), M['cream'], 0.04)

    # The shelf: books, a camera
    SY, SZ = 3.85, WALL + 1.05
    solid('shelf', (8.2, 0.36, 2.1), (1.5, SY - 0.18, SZ), M['pale oak'], 0.04)
    x = -1.9
    for w, h, c in ((0.62, 1.75, 'black'), (0.50, 1.95, 'cream'), (0.86, 2.05, 'black'), (0.42, 1.65, 'clay')):
        solid('book', (w, h, 1.7), (x + w / 2, SY + h / 2, SZ + 0.05), M[c], 0.04)
        solid('title', (w * 0.34, h * 0.5, 0.02), (x + w / 2, SY + h * 0.56, SZ + 0.905), M['cream' if c == 'black' else 'black'], 0.004) if w > 0.45 else None
        x += w + 0.03
    cx = 2.9
    solid('body', (2.1, 1.15, 0.85), (cx, SY + 0.575, SZ), M['black'], 0.16)
    solid('prism', (0.75, 0.42, 0.7), (cx, SY + 1.28, SZ), M['black'], 0.12)
    solid('plate', (2.02, 0.2, 0.8), (cx, SY + 1.1, SZ), M['alu'], 0.06)

    def lens(x, y, z, r, l, mat):
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=l, location=Vector(zup([x, y, z])[0]), rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = 0.04, 3
        bpy.ops.object.shade_smooth()
        o.data.materials.append(mat.m)
    lens(cx, SY + 0.56, SZ + 0.7, 0.56, 0.8, M['black'])
    lens(cx, SY + 0.56, SZ + 0.8, 0.60, 0.12, M['gold'])
    glass = Mat('glass', Base_Color='#0a0b12', Roughness=0.05, Specular_IOR_Level=0.9, Coat_Weight=1.0, Coat_Roughness=0.03)
    M['glass'] = glass
    lens(cx, SY + 0.56, SZ + 0.98, 0.42, 0.3, glass)

    # The print
    px, py, pw, ph = 6.9, 5.7, 4.4, 3.2
    solid('frame', (pw, ph, 0.22), (px, py, WALL + 0.11), Mat('walnut', Base_Color='#4a3021', Roughness=0.5), 0.03)
    solid('mat board', (pw - 0.36, ph - 0.36, 0.03), (px, py, WALL + 0.235), M['cream'], 0.004)
    m = Mat('print', Roughness=0.35)
    m.set(Base_Color=image(m, picture('hills', hills())))
    M['print'] = m
    w2, h2, z2 = 1.44, 0.96, WALL + 0.262
    mesh('print', zup([[px - w2, py - h2, z2], [px + w2, py - h2, z2], [px + w2, py + h2, z2], [px - w2, py + h2, z2]]), np.array([[0, 1, 2], [0, 2, 3]], dtype=np.int32), 'print', uv=np.array([[0, 0], [1, 0], [1, 1], [0, 1]], dtype=np.float32))

    # A lamp, lit, low and warm
    lx, lz = 5.0, -5.6
    tube('lamp foot', 0.95, 0.5, (lx, 0, lz), 'black', 0.08)
    tube('lamp stem', 0.16, 4.2, (lx, 0.4, lz), 'cream', 0.02)
    m = Mat('shade', Base_Color='#f0e2cb', Roughness=0.5, Emission_Color='#ffd9a0', Emission_Strength=0.55)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.0, location=Vector(zup([lx, 4.35, lz])[0]))
    o = bpy.context.object
    o.scale = (1.75, 1.75, 1.35)
    bpy.ops.object.shade_smooth()
    c = o.modifiers.new('c', 'BOOLEAN')
    cut = solid('cut', (6, 4, 6), (lx, 4.35 - 2.35, lz), M['cream'], 0.001)
    cut.hide_render = cut.hide_viewport = True
    c.object, c.operation = cut, 'DIFFERENCE'
    o.data.materials.append(m.m)
    lamp('lamp glow', [lx, 3.9, lz], [lx, 0, lz], 1.6, 1.6, 26, '#ffc987', 'DISK')

    # A pot of pencils by the window
    ox, oz = -3.75, -3.9
    tube('pot', 0.74, 1.55, (ox, 0, oz), 'clay', 0.06, 0.62)
    for i, (dx, dz, tx, c) in enumerate(((-.25, .1, -.16, 'gold'), (.12, .2, .06, 'black'), (.3, -.1, .2, 'pale oak'), (-.05, -.2, -.05, 'black'), (.05, .3, .12, 'gold'))):
        b = solid(f'pencil {i}', (0.13, 2.5, 0.13), (ox + dx, 1.45, oz + dz), M[c], 0.03)
        b.rotation_euler = (0.05 * (i - 2), tx, 0)

    # A closed laptop
    solid('laptop', (4.6, 0.13, 3.1), (2.9, 0.085, -3.2), M['alu'], 0.05, 0.14)
    solid('lid line', (4.602, 0.012, 3.102), (2.9, 0.085, -3.2), M['black'], 0.002, 0.14)

    # ——— The plant: stems that hang, with a leaf wherever one grew ———
    m = Mat('leaf', Roughness=0.42, Subsurface_Weight=0.25, Subsurface_Radius=(0.05, 0.12, 0.02), Subsurface_Scale=0.3)
    f = m.attr('shade', 'Fac')
    m.set(Base_Color=m.mix(f, '#33501c', '#86a63d'))
    tr = m.add('ShaderNodeBsdfTranslucent', Color=m.mix(f, '#6f9a24', '#b7d04a'))
    m.t.links.new(m.add('ShaderNodeMixShader', i0=0.36, i1=m.b.outputs[0], i2=tr), m.out.inputs[0])
    M['leaf'] = m
    t = np.linspace(0, 2 * np.pi, 33)[:-1]
    # A heart with a point: one ring of edge, folded up a little along the middle
    ex = 0.50 * np.sin(t) ** 3 * 1.05
    ey = (0.42 * np.cos(t) - 0.17 * np.cos(2 * t) - 0.06 * np.cos(3 * t) - 0.02 * np.cos(4 * t))
    rows = [0.0, 0.35, 0.7, 1.0]
    L = np.concatenate([np.stack([ex * r, ey * r, np.abs(ex * r) * 0.34 - 0.10 * (ey * r) ** 2], 1) for r in rows])
    n = len(t)
    LF = []
    for r in range(len(rows) - 1):
        for i in range(n):
            q0, q1 = r * n + i, r * n + (i + 1) % n
            LF += [[q0, q0 + n, q1 + n], [q0, q1 + n, q1]]
    LF = np.array(LF, dtype=np.int32)
    V, F, S, c0 = [], [], [], 0
    stems = [(-4.1, 9, -7.2, 5.9), (-3.5, 9, -6.6, 4.4), (-2.9, 9, -7.4, 6.4), (-2.3, 9, -6.8, 4.9), (-1.7, 9, -7.5, 3.9), (-4.7, 9, -6.5, 4.2), (-1.1, 9, -7.3, 3.3)]
    for sx, sy, sz, ln in stems:
        ph = R.random() * 6
        path = lambda u: np.array([sx + 0.34 * math.sin(u * 0.9 + ph), sy - u, sz + 0.22 * math.cos(u * 0.8 + ph)])
        pts = [path(u) for u in np.linspace(0, ln, 40)]
        cu = bpy.data.curves.new('stem', 'CURVE')
        cu.dimensions, cu.bevel_depth = '3D', 0.035
        sp = cu.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (*zup(p)[0], 1)
        o = bpy.data.objects.new('stem', cu)
        cu.materials.append(M['leaf'].m)
        scene.collection.objects.link(o)
        for u in np.arange(0.2, ln, 0.33):
            k2 = R.uniform(0.75, 1.25) * (0.95 - 0.35 * u / ln)
            yaw, tip, roll = R.uniform(-1.3, 1.3), R.uniform(0.1, 0.8), R.uniform(-0.5, 0.5)
            cyw, syw, ct, st, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(tip), math.sin(tip), math.cos(roll), math.sin(roll)
            M3 = np.array([[cyw, 0, syw], [0, 1, 0], [-syw, 0, cyw]]) @ np.array([[1, 0, 0], [0, ct, st], [0, -st, ct]]) @ np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
            v = (L * k2 + np.array([0, -0.32 * k2, 0])) @ M3.T + path(u) + M3 @ np.array([0, -0.12, 0.10])
            V.append(v)
            F.append(LF + c0)
            S.append(np.full(len(v), R.random()))
            c0 += len(v)
    V = np.concatenate(V)
    o = mesh('leaves', zup(V), np.concatenate(F), 'leaf', extra={'shade': np.concatenate(S)})

    # ——— The page ———
    png = tempfile.NamedTemporaryFile(suffix='-page.png', delete=False)
    png.close()
    sheet.draw(png.name)
    m = Mat('page', Roughness=0.86, Specular_IOR_Level=0.2)
    tooth = m.noise(m.add('ShaderNodeTexCoord', 'Object'), 60, 3, 0.7)
    col = image(m, bpy.data.images.load(png.name))
    m.set(Base_Color=col, Normal=m.bump(tooth, 0.12, 0.004))
    M['page'] = m
    nx, nz = 161, 121
    u, v = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, nz))
    u, v = u.ravel(), v.ravel()
    x, z = (u - 0.5) * PAGE['w'], (v - 0.5) * PAGE['h']
    # It has been rolled up, so its near corners still lift. Flat wherever his hands are.
    y = 0.42 * np.clip((v - 0.62) / 0.38, 0, 1) ** 2.2 * np.clip((u - 0.62) / 0.38, 0, 1) ** 1.7
    y += 0.26 * np.clip((v - 0.70) / 0.30, 0, 1) ** 2.2 * np.clip((0.30 - u) / 0.30, 0, 1) ** 1.8
    y += 0.05 * np.clip((v - 0.5) / 0.5, 0, 1) * np.sin(u * 7) ** 2
    c, s = math.cos(PAGE['turn']), math.sin(PAGE['turn'])
    P = np.stack([PAGE['x'] + x * c + z * s, y + 0.006, PAGE['z'] - x * s + z * c], 1)
    i = np.arange((nz - 1) * nx).reshape(nz - 1, nx)[:, :-1].ravel()
    F = np.concatenate([np.stack([i, i + nx, i + nx + 1], 1), np.stack([i, i + nx + 1, i + 1], 1)])
    o = mesh('page', zup(P), F, 'page', uv=np.stack([u, 1 - v], 1))
    e = o.modifiers.new('e', 'SOLIDIFY')
    e.thickness, e.offset = 0.011, 1

    # ——— In front of it: a pencil, and a lens close to you ———
    def pencil(x, y, z, turn, ln=2.9):
        r = 0.105
        a6 = np.linspace(0, 2 * np.pi, 7)[:-1] + 0.26
        spec = [('body', 'black', 0.55, ln), ('band', 'gold', 0.30, 0.55), ('rubber end', 'cream', 0.0, 0.30)]
        rot = np.array([[math.cos(turn), 0, math.sin(turn)], [0, 1, 0], [-math.sin(turn), 0, math.cos(turn)]])
        def bar(name, mat, x0, x1, r0, r1, hexa=True):
            q = a6 if hexa else np.linspace(0, 2 * np.pi, 33)[:-1]
            n = len(q)
            V = np.concatenate([np.stack([np.full(n, xx), np.sin(q) * rr, np.cos(q) * rr], 1) for xx, rr in ((x0, r0), (x1, r1))] + [np.array([[x0, 0, 0], [x1, 0, 0]])])
            F = []
            for i in range(n):
                j = (i + 1) % n
                F += [[i, j, n + j], [i, n + j, n + i], [2 * n, j, i], [2 * n + 1, n + i, n + j]]
            o = mesh(name, zup(V @ rot.T + np.array([x, y + r * 0.93, z])), np.array(F, dtype=np.int32), mat)
            e = o.modifiers.new('e', 'EDGE_SPLIT')
            e.split_angle = math.radians(35)
        bar('end', 'cream', 0, 0.28, r * 0.9, r * 0.92, False)
        bar('band', 'gold', 0.28, 0.72, r * 0.98, r * 0.98, False)
        bar('wood', 'black', 0.72, ln, r, r)
        bar('cone', 'pale oak', ln, ln + 0.62, r * 0.96, r * 0.26, False)
        bar('lead', 'black', ln + 0.62, ln + 0.82, r * 0.26, 0.012, False)
    pencil(-2.35, 0, 5.2, -0.20)

    x, z = 2.78, 5.4
    tube('near lens body', 0.80, 0.62, (x, 0, z), 'black', 0.05)
    tube('near lens ring', 0.825, 0.08, (x, 0.42, z), 'gold', 0.02)
    tube('near lens grip', 0.87, 0.44, (x, 0.56, z), 'trim', 0.05)
    tube('near lens front', 0.84, 0.34, (x, 0.98, z), 'black', 0.05, 0.68)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.0, location=Vector(zup((x, 0.88, z))[0]))
    o = bpy.context.object
    o.scale = (0.68, 0.68, 0.28)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(glass.m)

    # ——— Light: the sun through that window, the sky in it, and what the room gives back ———
    for o in list(scene.objects):
        if o.type == 'LIGHT' and o.name != 'lamp glow':
            bpy.data.objects.remove(o)
        elif o.name.startswith('catch'):
            bpy.data.objects.remove(o)
    bg = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = k.lin('#ece6de')
    bg.inputs[1].default_value = 0.42
    lamp('sky', [-9.5, 8.0, 5.5], [0, 2, 0.5], 6.5, 9, 1150, '#fff8ef')
    lamp('bounce', [10, 6.5, 6], [0, 2, 0], 8, 8, 190, '#fff0df')
    lamp('ceiling', [1, 14, 0], [0, 0, 0], 12, 10, 360, '#fff7ec')
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 4.2, math.radians(1.6), k.lin('#ffe2bb')[:3]
    so = bpy.data.objects.new('sun', sun)
    way = Vector(zup([0.86, -0.62, 0.34])[0])
    so.rotation_euler = way.to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(so)
    # The sun comes in past window bars and leaves, all out of the picture
    bars = Mat('gobo', Base_Color='#000000')
    M['gobo'] = bars
    src = np.array([0.2, 0.0, 0.2]) - np.array([0.86, -0.62, 0.34]) * 20
    e1 = np.array([0.34, 0, -0.86]) / math.hypot(0.34, 0.86)
    d0 = np.array([0.86, -0.62, 0.34]) / np.linalg.norm([0.86, -0.62, 0.34])
    e2 = np.cross(e1, d0)
    V, F, c0 = [], [], 0
    def slab(u0, u1, v0, v1):
        nonlocal c0
        V.extend([src + e1 * u0 + e2 * v0, src + e1 * u1 + e2 * v0, src + e1 * u1 + e2 * v1, src + e1 * u0 + e2 * v1])
        F.extend([[c0, c0 + 1, c0 + 2], [c0, c0 + 2, c0 + 3]])
        c0 += 4
    slab(-40, -5.4, -30, 30); slab(6.6, 40, -30, 30)
    for u in (-2.6, 0.4, 3.4):
        slab(u - 0.16, u + 0.16, -30, 30)
    for w in np.arange(-9, 10, 2.9):
        slab(-6, 7, w - 0.13, w + 0.13)
    for i in range(170):
        u, w, r = R.uniform(-5.4, 6.6), R.uniform(-9, 9), R.uniform(0.12, 0.42)
        if R.random() < 0.5 + 0.5 * math.sin(u * 1.3 + w * 0.6):
            slab(u - r, u + r * 0.8, w - r * 0.5, w + r * 0.6)
    o = mesh('gobo', zup(np.array(V)), np.array(F, dtype=np.int32), 'gobo')
    o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    view = dict(at=(0.35, 5.7, 16.6), to=(0.26, 1.68, 0.6), fov=26.8, focus=15.25, stop=0.34)
    M['eye'].set(Emission_Strength=0.34)
    shine(k, view)
    return view


def shine(k, view):
    """What the glass of his eyes gives back: one round light, and the window with its bars. Laid on the glass itself, so it is
    always there, however far down he looks."""
    def light(name, color, bright, clear):
        m = k.Mat(name, Base_Color='#000000')
        e = m.add('ShaderNodeEmission', Color=color, Strength=bright)
        m.t.links.new(m.add('ShaderNodeMixShader', i0=clear, i1=e, i2=m.add('ShaderNodeBsdfTransparent')), m.out.inputs[0])
        k.M[name] = m
    light('shine', '#ffffff', 1.25, 0.0)
    light('pane', '#e6eef6', 0.95, 0.52)
    see = np.array(k.zup(view['at'])[0], dtype=float)
    for i, e in enumerate(k.D['eyes']):
        look = np.array(k.mat4(e['look']))
        c, g = look[:3, 3], look[:3, 2] / np.linalg.norm(look[:3, 2])
        v = (see - c) / np.linalg.norm(see - c)
        right = np.cross([0, 0, 1], v)
        right /= np.linalg.norm(right)
        up = np.cross(v, right)

        def patch(name, mat, x, y, w, h, bow=0.0):
            """x and y from the middle of his gaze, w and h of the patch, all in parts of the eye."""
            n = 25
            U, V = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n))
            if bow:
                U, V = U * np.sqrt(1 - V * V / 2), V * np.sqrt(1 - U * U / 2)
            q = g + np.outer(x + U.ravel() * w / 2, right) + np.outer(y + V.ravel() * h / 2, up)
            q /= np.linalg.norm(q, axis=1, keepdims=True)
            j = np.arange((n - 1) * n).reshape(n - 1, n)[:, :-1].ravel()
            F = np.concatenate([np.stack([j, j + 1, j + n + 1], 1), np.stack([j, j + n + 1, j + n], 1)])
            o = k.mesh(name, (c + q * e['r'] * 1.075).astype(np.float32), F.astype(np.int32), mat)
            o.visible_diffuse = o.visible_glossy = o.visible_shadow = o.visible_transmission = False
        patch(f'shine {i}', 'shine', -0.27, 0.63, 0.15, 0.15, 1)
        patch(f'spark {i}', 'shine', -0.10, 0.25, 0.05, 0.05, 1)
        for a in range(2):
            for b in range(3):
                patch(f'pane {i}{a}{b}', 'pane', 0.10 + a * 0.13, 0.28 + b * 0.12, 0.112, 0.102)
