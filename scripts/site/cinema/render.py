"""
The cinematic Flare. Takes the pieces export.mjs wrote and photographs them in a studio with a film renderer (Blender's
Cycles, which follows real light). Same model, same proportions, same colors as the live Flare: only what he is made of
and how he is lit are worked out in full here.

  pip install bpy scipy pillow
  python render.py stand.json out.png --w 1520 --h 1640 --samples 160
  python render.py stand.json face.png --shot face
  python render.py slate.json set.png --set studio
  python render.py desk.json desk.png --set desk --w 1600 --h 2000

poses/ holds the ones the share pictures and the emails are made with. poses.sh makes them all again.

He is about 30 cm tall in the real world: 1 unit is about 6 cm. Every weave, hair and scratch is sized for that.
"""
import argparse
import base64
import json
import math
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector
from scipy.spatial import cKDTree

A = argparse.ArgumentParser()
A.add_argument('model')
A.add_argument('out')
A.add_argument('--w', type=int, default=1520)
A.add_argument('--h', type=int, default=1640)
A.add_argument('--samples', type=int, default=160)
A.add_argument('--shot', default='full')
A.add_argument('--set', default='none')
A.add_argument('--hair', type=float, default=1.0)
A.add_argument('--zoom', default='', help='close-ups to check him by: across,up,how-many-times;... from the middle of the picture, -1 to 1')
A.add_argument('--threads', type=int, default=0)
a = A.parse_args(sys.argv[1:])

D = json.load(open(a.model))
RNG = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def zup(v):
    """The site's space has y up. The renderer's has z up."""
    v = np.asarray(v, dtype=np.float32).reshape(-1, 3)
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], axis=1)


YUP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def mat4(l):
    return YUP @ Matrix([[l[c * 4 + r] for c in range(4)] for r in range(4)])


def lin(h):
    h = h.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1,)


# ——— Materials ———
class Mat:
    """A material written as a few lines instead of a wall of nodes."""

    def __init__(self, name, **k):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.n = self.t.nodes
        self.b = next(n for n in self.n if n.type == 'BSDF_PRINCIPLED')
        self.out = next(n for n in self.n if n.type == 'OUTPUT_MATERIAL')
        self.set(**k)

    def set(self, **k):
        for key, v in k.items():
            i = self.b.inputs[key.replace('_', ' ')]
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, i)
            else:
                i.default_value = lin(v) if isinstance(v, str) else v

    def add(self, kind, _out=0, _set=None, **k):
        n = self.n.new(kind)
        for key, v in (_set or {}).items():
            setattr(n, key, v)
        for key, v in k.items():
            key = key.replace('_', ' ')
            i = n.inputs[int(key[1:])] if key[0] == 'i' and key[1:].isdigit() else n.inputs[key]
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, i)
            else:
                i.default_value = lin(v) if isinstance(v, str) else v
        return n.outputs[_out]

    def attr(self, name, out='Vector'):
        n = self.n.new('ShaderNodeAttribute')
        n.attribute_name = name
        return n.outputs[out]

    def rest(self, scale=(1, 1, 1)):
        return self.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=self.attr('rest'), i1=scale)

    def uv(self, scale=(1, 1, 1)):
        n = self.n.new('ShaderNodeUVMap')
        n.uv_map = 'UVMap'
        return self.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=n.outputs[0], i1=scale)

    def noise(self, at, scale, detail=3.0, rough=0.55):
        return self.add('ShaderNodeTexNoise', Vector=at, Scale=scale, Detail=detail, Roughness=rough)

    def cells(self, at, scale, feature='F1'):
        return self.add('ShaderNodeTexVoronoi', 'Distance', _set={'feature': feature}, Vector=at, Scale=scale)

    def math(self, op, x, y=0.0, z=0.0, clamp=False):
        return self.add('ShaderNodeMath', _set={'operation': op, 'use_clamp': clamp}, i0=x, i1=y, i2=z)

    def span(self, x, lo, hi, a=0.0, b=1.0):
        return self.add('ShaderNodeMapRange', 'Result', i0=x, i1=lo, i2=hi, i3=a, i4=b)

    def mix(self, f, c1, c2, blend='MIX'):
        n = self.n.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.blend_type = blend
        for i, v in ((0, f), (6, c1), (7, c2)):
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = lin(v) if isinstance(v, str) else v
        return n.outputs[2]

    def split(self, v):
        n = self.n.new('ShaderNodeSeparateXYZ')
        self.t.links.new(v, n.inputs[0])
        return n.outputs

    def bump(self, h, strength, depth, under=None):
        k = dict(Height=h, Strength=strength, Distance=depth)
        if under is not None:
            k['Normal'] = under
        return self.add('ShaderNodeBump', **k)


def aged(m, color, much=0.05, scale=2.2):
    """No real thing is one flat color. A few percent lighter here, darker there."""
    f = m.noise(m.rest(), scale, 5, 0.6)
    c = np.array(lin(color)[:3])
    return m.mix(m.span(f, 0.3, 0.7), tuple(c * (1 - much)) + (1,), tuple(np.minimum(1, c * (1 + much))) + (1,))


C = D['colors']
M = {}


def make():
    def grain(m, size=1.0, deep=1.0, under=None):
        """The skin of a soft-touch mold: short ridges that wander into each other, the way they do on a good camera grip."""
        at = m.rest()
        soft = m.noise(at, 6.5, 2, 0.5)
        bend = m.add('ShaderNodeVectorMath', _set={'operation': 'ADD'}, i0=at, i1=m.add('ShaderNodeVectorMath', _set={'operation': 'SCALE'}, i0=m.add('ShaderNodeTexNoise', 1, Vector=at, Scale=9.0, Detail=1.0), Scale=0.05))
        ridge = lambda sc: m.math('SUBTRACT', 1, m.math('MULTIPLY', m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(bend, sc / size, 1.2, 0.5), 0.5)), 5.5), clamp=True)
        h = m.math('ADD', m.math('MULTIPLY', ridge(30), 0.6), m.math('MULTIPLY', ridge(66), 0.4))
        h = m.math('ADD', h, m.math('MULTIPLY', soft, 0.22))
        return h, m.bump(h, 0.40 * deep, 0.0085 * size, under)

    def soft(name, color, rough=0.62, glow=0.0, size=1.0, deep=1.0, tone=0.045, sheen=0.12, spec=0.38):
        """Soft-touch silicone and rubber: matte, warm to the hand, a little worn where people pick him up."""
        m = Mat(name, Specular_IOR_Level=spec, Sheen_Weight=sheen, Sheen_Roughness=0.5, Sheen_Tint='#ffffff', Subsurface_Weight=glow, Subsurface_Radius=(0.10, 0.055, 0.03), Subsurface_Scale=0.35)
        h, n = grain(m, size, deep)
        rub = m.noise(m.rest(), 2.7, 6, 0.65)
        c = np.array(lin(color)[:3])
        base = aged(m, color, tone)
        # Color sits a little deeper down in the grain
        m.set(Base_Color=m.mix(m.span(h, 0.25, 0.95, 0.24, 0), base, tuple(c * 0.55) + (1,)), Roughness=m.span(rub, 0.3, 0.72, rough - 0.06, rough + 0.09), Normal=n)
        M[name] = m
        return m

    soft('fur', '#f0a00c', 0.60, 0.16)
    soft('petal', '#d97400', 0.62, 0.06)
    soft('pad', '#e07f08', 0.6, 0.14, 0.8)
    soft('brow', '#1c1a1b', 0.64, sheen=0.08)
    soft('blade', '#1f1d1e', 0.60, tone=0.07, sheen=0.08, spec=0.34)
    soft('barrel', '#1b191a', 0.58, sheen=0.08)
    soft('dark', '#1d1b1c', 0.6)
    soft('line', '#1e1512', 0.5, deep=0.35)
    soft('nose', '#141213', 0.40, size=0.7, deep=0.6)
    soft('gold', '#f2a200', 0.5, 0.05, size=0.7, deep=0.5, sheen=0.05, spec=0.45)
    soft('mark', '#f5a806', 0.5, 0.05, size=0.7, deep=0.4, sheen=0.05)
    soft('zip', '#f0a306', 0.46, 0.05, size=0.6, deep=0.3, sheen=0.05, spec=0.5)
    soft('jacket', C['jacket'], 0.66, 0.12)
    soft('trim', C['trim'], 0.64, size=0.75, deep=0.8)
    soft('pants', '#242224', 0.66)
    soft('sock', '#e9e1d5', 0.66, 0.1, size=0.75, deep=0.8)
    soft('cable', '#ee9f0c', 0.6, 0.12)
    soft('board_cloth', '#1d1b1c', 0.6)
    soft('lace', '#1c1a1b', 0.7, size=0.6, deep=0.9)
    soft('thread', '#b86200', 0.75, deep=0.2)
    soft('threadPale', '#cfc3ae', 0.75, deep=0.2)

    # The shoes are the same stuff, with the marks of a floor low down on them
    def shoe(name, color, rough, wear, **k):
        m = soft(name, color, rough, **k)
        low = m.span(m.split(m.attr('world'))[2], 0.02, 0.30, 1, 0)
        mark = m.math('MULTIPLY', m.span(m.noise(m.rest((1, 1, 3)), 9, 6, 0.75), 0.54, 0.74), m.math('MULTIPLY', low, wear), clamp=True)
        now = m.b.inputs['Base Color'].links[0].from_socket
        m.set(Base_Color=m.mix(mark, now, '#85776a'))
    shoe('white', '#e9e1d5', 0.62, 0.22, glow=0.1)
    shoe('rubber', '#e5dccd', 0.62, 0.42, glow=0.06)
    shoe('sole', '#1d1b1c', 0.66, 0.3)
    shoe('suede', '#dd7c02', 0.64, 0.15, glow=0.06)

    # The wind cover on the boom mic is the one thing on him that is cloth: a real fur one
    m = Mat('longhair', Roughness=0.5, Specular_IOR_Level=0.3)
    f = m.attr('shade', 'Fac')
    col = m.mix(f, '#f6ecd9', '#fffdf6')
    m.set(Base_Color=col, Emission_Color=col, Emission_Strength=0.09)
    tr = m.add('ShaderNodeBsdfTranslucent', Color=col)
    m.t.links.new(m.add('ShaderNodeMixShader', i0=0.4, i1=m.b.outputs[0], i2=tr), m.out.inputs[0])
    M['longhair'] = m
    M['mic'] = Mat('mic', Base_Color='#eadfca', Roughness=0.9)

    # Mouth
    m = Mat('mouth', Base_Color='#3d0f0b', Roughness=0.4, Subsurface_Weight=0.4, Subsurface_Radius=(0.2, 0.05, 0.03), Subsurface_Scale=0.3)
    M['mouth'] = m
    m = Mat('tongue', Roughness=0.36, Subsurface_Weight=0.6, Subsurface_Radius=(0.25, 0.08, 0.05), Subsurface_Scale=0.35, Coat_Weight=0.25, Coat_Roughness=0.2)
    m.set(Base_Color=aged(m, '#e2604f', 0.08, 5), Normal=m.bump(m.cells(m.rest(), 70, 'SMOOTH_F1'), 0.25, 0.005))
    M['tongue'] = m
    M['tooth'] = Mat('tooth', Base_Color='#fff4e2', Roughness=0.24, Subsurface_Weight=0.35, Subsurface_Radius=(0.1, 0.08, 0.06), Subsurface_Scale=0.1, Emission_Color='#fff1dc', Emission_Strength=0.16)

    # Eyes, painted by how far a point is from where he is looking
    m = Mat('eye', Roughness=0.4, Specular_IOR_Level=0.0, Subsurface_Radius=(0.12, 0.05, 0.03), Subsurface_Scale=0.2)
    e = m.attr('eye')
    x, y, _ = m.split(e)
    pup = m.attr('pupil', 'Fac')
    r = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', x, x), m.math('MULTIPLY', y, y)))
    ang = m.math('ARCTAN2', y, x)
    ray = m.add('ShaderNodeCombineXYZ', X=m.math('MULTIPLY', m.math('COSINE', ang), 7), Y=m.math('MULTIPLY', m.math('SINE', ang), 7), Z=m.math('MULTIPLY', r, 1.6))
    fiber = m.noise(ray, 2.6, 6, 0.75)
    fine = m.noise(m.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=ray, i1=(3, 3, 1)), 2.6, 4, 0.7)
    fib = m.math('ADD', m.math('MULTIPLY', fiber, 0.6), m.math('MULTIPLY', fine, 0.4))
    iris = m.mix(m.span(fib, 0.34, 0.64), '#6a2600', '#ee7d0a')
    near = m.span(m.math('SUBTRACT', r, pup), 0.0, 0.09)
    iris = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1, near), 0.42), iris, '#ffac3a')
    iris = m.mix(m.span(r, 0.585, 0.665), iris, '#2a0f02')
    white = m.mix(m.span(r, 0.62, 1.0), '#fdf8ef', '#f3dfd0')
    col = m.mix(m.span(r, 0.648, 0.672), iris, white)
    col = m.mix(m.span(m.math('SUBTRACT', r, pup), -0.008, 0.01), '#030203', col)
    m.set(Base_Color=col, Subsurface_Weight=m.span(r, 0.66, 0.8, 0, 0.3))
    m.set(Emission_Color=col, Emission_Strength=0.07)
    M['eye'] = m
    # The clear dome over it. Light passes through to the iris.
    m = Mat('cornea', Roughness=0.015, Transmission_Weight=1.0, IOR=1.36, Base_Color='#ffffff')
    lp = m.n.new('ShaderNodeLightPath')
    clear = m.add('ShaderNodeBsdfTransparent')
    m.t.links.new(m.add('ShaderNodeMixShader', i0=lp.outputs['Is Shadow Ray'], i1=m.b.outputs[0], i2=clear), m.out.inputs[0])
    M['cornea'] = m

    # Slate
    if D['board']:
        for name, url in [('board', D['board'])] + [(f'stripes{i}', u) for i, u in enumerate(D['stripes'])]:
            f = tempfile.NamedTemporaryFile(suffix='.png', delete=False)
            f.write(base64.b64decode(url.split(',')[1]))
            f.close()
            m = Mat(name, Specular_IOR_Level=0.4)
            n = m.n.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f.name)
            u = m.n.new('ShaderNodeUVMap')
            u.uv_map = 'raw'
            m.t.links.new(u.outputs[0], n.inputs[0])
            rub = m.noise(m.rest(), 4, 6, 0.7)
            dust = m.math('MULTIPLY', m.span(m.noise(m.rest((1, 1, 1)), 7, 8, 0.8), 0.5, 0.8), 0.10)
            m.set(Base_Color=m.mix(dust, n.outputs[0], '#cfc6b8'), Roughness=m.span(rub, 0.3, 0.7, 0.42, 0.6), Normal=m.bump(m.noise(m.rest(), 160, 2), 0.08, 0.004))
            M[name] = m


# ——— Pieces ———
def lengths(P, UV, F):
    """How long one step of the wrap is on the real surface, so every thread is the same size on every piece."""
    e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]
    d1, d2 = UV[F[:, 1]] - UV[F[:, 0]], UV[F[:, 2]] - UV[F[:, 0]]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    ok = np.abs(det) > 1e-9
    if not ok.any():
        return 1.0, 1.0
    w = np.linalg.norm(np.cross(e1[ok], e2[ok]), axis=1) + 1e-9
    inv = 1 / det[ok][:, None]
    tu = np.linalg.norm((e1[ok] * d2[ok][:, 1:2] - e2[ok] * d1[ok][:, 1:2]) * inv, axis=1)
    tv = np.linalg.norm((e2[ok] * d1[ok][:, 0:1] - e1[ok] * d2[ok][:, 0:1]) * inv, axis=1)
    o = lambda t: float(np.interp(0.5, np.cumsum(w[np.argsort(t)]) / w.sum(), np.sort(t)))
    return o(tu), o(tv)


def mesh(name, P, F, mat, N=None, uv=None, rest=None, extra=None):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', P.astype(np.float32).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
    if uv is not None:
        for key, u in (('raw', uv), ('UVMap', uv * np.array(lengths(P, uv, F)))):
            me.uv_layers.new(name=key).uv.foreach_set('vector', u[F.ravel()].astype(np.float32).ravel())
    for key, v in {'rest': rest if rest is not None else P, 'world': P, **(extra or {})}.items():
        v = np.asarray(v, dtype=np.float32)
        kind = 'FLOAT_VECTOR' if v.ndim == 2 else 'FLOAT'
        me.attributes.new(key, kind, 'POINT').data.foreach_set('vector' if v.ndim == 2 else 'value', v.ravel())
    me.update()
    me.validate()
    me.shade_smooth()
    if N is not None:
        me.normals_split_custom_set_from_vertices(N.astype(np.float32).tolist())
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(M[mat].m)
    scene.collection.objects.link(ob)
    return ob


def read(p):
    F = np.array(p['idx'], dtype=np.int32).reshape(-1, 3)
    if p['flip']:
        F = F[:, ::-1]
    P = zup(p['pos'])
    area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
    F = F[area > 1e-10]
    return P, F, zup(p['nor']), (np.array(p['uv'], dtype=np.float32).reshape(-1, 2) if p['uv'] else None), np.array(p['rest'], dtype=np.float32).reshape(-1, 3)


def sow(P, F, N, per):
    """Even points over a surface, with the way it faces at each."""
    t = P[F]
    ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2
    n = int(ar.sum() * per)
    f = RNG.choice(len(F), n, p=ar / ar.sum())
    u, v = RNG.random(n), RNG.random(n)
    s = u + v > 1
    u[s], v[s] = 1 - u[s], 1 - v[s]
    w = np.stack([1 - u - v, u, v], 1)[:, :, None]
    nn = (N[F[f]] * w).sum(1)
    return (t[f] * w).sum(1), nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)


def hairs(name, pts, rad, mat, shade):
    """pts: hairs x points x 3."""
    n, k, _ = pts.shape
    cv = bpy.data.hair_curves.new(name)
    cv.add_curves([k] * n)
    cv.attributes['position'].data.foreach_set('vector', pts.astype(np.float32).ravel()) if 'position' in cv.attributes else cv.points.foreach_set('position', pts.astype(np.float32).ravel())
    r = cv.attributes.get('radius') or cv.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.tile(rad, n).astype(np.float32))
    s = cv.attributes.new('shade', 'FLOAT', 'CURVE')
    s.data.foreach_set('value', shade.astype(np.float32))
    ob = bpy.data.objects.new(name, cv)
    ob.data.materials.append(M[mat].m)
    scene.collection.objects.link(ob)
    return ob


# ——— His mouth, opened for real: the live Flare's is a picture on his face, here it goes in ———
FX, FY = 0.948, 0.936


def face_z(x, y):
    q = np.minimum(1, np.hypot(x / FX, y / FY))
    return 0.78 * (1 - q ** 3) ** (1 / 2.3) + 0.13 * np.exp(-((x / 0.5) ** 2) - ((y + 0.36) / 0.34) ** 2)


class Mouth:
    def __init__(self, open, smile, wide, skew):
        self.o, self.s, self.w, self.k = open, smile, wide, skew
        self.W = 0.53 * wide

    def up(self, u):
        return -0.31 - 0.05 * max(0, self.s) + self.s * 0.2 * self.w * u * u + self.k * 0.07 * u - 0.012 * (1 - u * u)

    def edge(self, u):
        return np.maximum(0, 1 - np.abs(u) ** 2.6) ** 0.62

    def down(self, u):
        return self.up(u) - 0.44 * self.o * self.edge(u) * (1 - 0.12 * max(0, -self.s))


def head():
    K = mat4(D['skull'])
    k3 = np.array(K.to_3x3())
    k0 = np.array(K.translation)
    turn = np.linalg.inv(k3).T
    m = Mouth(**D['mouth'])
    # His face as one fine sheet, with the mouth cut out along its own line
    n = 420
    g = np.linspace(-1, 1, n)
    X, Y = np.meshgrid(g, g)
    # Square to disc, so the rim is a clean circle
    dx, dy = X * np.sqrt(1 - Y * Y / 2) * FX * 0.9995, Y * np.sqrt(1 - X * X / 2) * FY * 0.9995
    # Lines of the sheet are pulled onto the mouth's edge
    if m.o > 0.03:
        ins = np.abs(dx) < m.W
        u = np.clip(dx / m.W, -1, 1)
        for line in (m.up(u), m.down(u)):
            d = dy - line
            step = 2 * FY / n
            near = ins & (np.abs(d) < step * 0.6)
            dy = np.where(near, line, dy)
    Z = face_z(dx, dy)
    V = np.stack([dx.ravel(), dy.ravel(), Z.ravel()], 1)
    i = np.arange((n - 1) * n).reshape(n - 1, n)[:, :-1].ravel()
    F = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)])
    if m.o > 0.03:
        c = V[F].mean(1)
        u = c[:, 0] / m.W
        cut = (np.abs(u) < 1) & (c[:, 1] < m.up(u)) & (c[:, 1] > m.down(np.clip(u, -1, 1)))
        F = F[~cut]
    e = 1e-3
    nx, ny = (face_z(dx + e, dy) - face_z(dx - e, dy)) / (2 * e), (face_z(dx, dy + e) - face_z(dx, dy - e)) / (2 * e)
    N = np.stack([-nx.ravel(), -ny.ravel(), np.ones(nx.size)], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    to = lambda v: v @ k3.T + k0
    way = lambda v: (lambda w: w / np.linalg.norm(w, axis=1, keepdims=True))(v @ turn.T)
    mesh('face', to(V), F, 'fur', way(N), rest=V)
    # The dark seat the face sits in, so no light comes round the edge of it
    q = np.linspace(0, 2 * np.pi, 181)
    ring = np.concatenate([np.stack([np.cos(q) * r, np.sin(q) * r * (FY / FX if r < 0.96 else 1), np.full(181, z)], 1) for r, z in ((0.93, 0.05), (0.985, 0.03))])
    j = np.arange(180)
    mesh('seat', to(ring), np.concatenate([np.stack([j, j + 181, j + 1], 1), np.stack([j + 1, j + 181, j + 182], 1)]), 'dark', rest=ring)
    return m, k3, k0


def eyes():
    for i, e in enumerate(D['eyes']):
        ball, look = mat4(e['ball']), mat4(e['look'])
        s, t = 192, 96
        th, ph = np.meshgrid(np.linspace(0, np.pi, t + 1), np.linspace(0, 2 * np.pi, s + 1))
        # Built facing the way he looks, so the iris sits in the finest part
        d = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1).reshape(-1, 3)
        r = e['r']
        rho = np.hypot(d[:, 0], d[:, 1])
        # The iris is a shallow dish under the clear dome
        dish = np.where((d[:, 2] > 0) & (rho < 0.66), 0.075 * np.maximum(0, 1 - (rho / 0.66) ** 2) ** 0.5 + 0.012, 0)
        inner = d.copy()
        inner[:, 2] -= dish
        j = np.arange((s) * (t + 1)).reshape(s, t + 1)[:, :-1].ravel()
        F = np.concatenate([np.stack([j, j + 1, j + t + 2], 1), np.stack([j, j + t + 2, j + t + 1], 1)])
        L3, L0 = np.array(look.to_3x3()), np.array(look.translation)
        B3 = np.array(ball.to_3x3())
        to = lambda v, k: (v * r * k) @ L3.T + L0
        side = np.where(d[:, 2] > 0, rho, 1)
        # The same width the live one shows (rig.js)
        k = e['pupil']
        pup = min(0.64, 1.024 * k * (0.565 if k >= 1 else min(0.565, math.sqrt(0.02336 / (1 - k * k)))))
        exy = np.stack([d[:, 0], d[:, 1], d[:, 2]], 1)
        exy[d[:, 2] <= 0, :2] = [1.0, 0]
        P = to(inner, 0.985)
        ok = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) > 1e-10
        F = F[ok]
        mesh(f'eye{i}', P, F, 'eye', rest=d, extra={'eye': exy, 'pupil': np.full(len(d), pup)})
        # The dome bulges a touch over the iris, the way a real eye does
        dome = d * (1 + 0.045 * np.clip((d[:, 2:3] - 0.62) / 0.38, 0, 1) ** 1.2)
        mesh(f'cornea{i}', to(dome, 1.02), F, 'cornea', rest=d)


def fuse(name, pieces, mat, step=0.012, soften=4):
    """Several shapes that belong together, cast as one: where two meet there is a soft crease, not a cut."""
    P, F, n = [], [], 0
    for p in pieces:
        v, f = read(p)[:2]
        P.append(v)
        F.append(f + n)
        n += len(v)
    P, F = np.concatenate(P), np.concatenate(F)
    # Each piece shares no corners with itself across its wrap. Closed up here, or it could not be filled.
    P, own = np.unique(np.round(P, 4), axis=0, return_inverse=True)
    F = own.ravel()[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    me = bpy.data.meshes.new('raw')
    me.from_pydata(P.tolist(), [], F.tolist())
    ob = bpy.data.objects.new('raw', me)
    scene.collection.objects.link(ob)
    r = ob.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.adaptivity = 'VOXEL', step, 0
    k = ob.modifiers.new('s', 'SMOOTH')
    k.factor, k.iterations = 0.5, soften
    got = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    got.calc_loop_triangles()
    V = np.empty(len(got.vertices) * 3, np.float32)
    got.vertices.foreach_get('co', V)
    T = np.empty(len(got.loop_triangles) * 3, np.int32)
    got.loop_triangles.foreach_get('vertices', T)
    V, T = V.reshape(-1, 3).copy(), T.reshape(-1, 3).copy()
    bpy.data.objects.remove(ob)
    # The grain is laid on in his hand's own space, so it stays put when the hand turns
    m = np.array(mat4(pieces[0]['frame']))
    turn = m[:3, :3] / np.linalg.norm(m[:3, :3], axis=0)
    return mesh(name, V, T, mat, rest=(V - m[:3, 3]) @ turn)


def everything():
    m, k3, k0 = head()
    eyes()
    inv = np.linalg.inv(k3)
    core, stripe = None, 0
    paws = [p for p in D['parts'] if p['at'] == 'hand' and p['mat'] == 'fur']
    for i in range(2):
        fuse(f'hand{i}', paws[i * len(paws) // 2:(i + 1) * len(paws) // 2], 'fur')
    for i, p in enumerate(D['parts']):
        mat, at, kind = p['mat'], p['at'], p['kind']
        if mat in ('eye', 'iris', 'pupil') or (at == 'hand' and mat == 'fur'):
            continue
        P, F, N, uv, rest = read(p)
        name = f'{at} {mat} {i}'
        if mat == 'skin':
            # His face was made again above. Only the back of the head is kept, so no light comes through.
            back = (((P - k0) @ inv.T)[F][:, :, 2] < 0.02).all(1)
            mesh(name, P, F[back], 'fur', N, uv, rest)
            continue
        if at == 'mic' and mat in ('mic', 'muzzle'):
            if kind == 'CapsuleGeometry':
                mesh(name, P, F, 'mic', N, uv, rest)
                core = (P, F, N, np.array(p['frame']).reshape(4, 4))
            continue
        to = mat
        if mat == 'stripes':
            to = f'stripes{stripe}'
            stripe += 1
        mesh(name, P, F, to, N, uv, rest)
    if core:
        fluff(*core)


def fluff(P, F, N, frame):
    """The wind cover: a real one is long acrylic fur, clumped, laid back from the tip."""
    m = mat4(list(frame.ravel()))
    up = np.array((m.to_3x3() @ Vector((0, 1, 0))).normalized())
    p, n = sow(P, F, N, 42000 * a.hair)
    k = len(p)
    seeds, _ = sow(P, F, N, 330)
    _, own = cKDTree(seeds).query(p)
    lean = RNG.normal(0, 0.30, (len(seeds), 3))[own]
    down = -up * 0.62 + np.array([0, 0, -1]) * 0.38
    along = ((p - P.mean(0)) @ up)
    tip = np.clip(along / 0.3, -1, 1)[:, None]
    way = n * 0.95 + down * (0.62 - 0.35 * tip) + lean + RNG.normal(0, 0.10, (k, 3))
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    l = (RNG.uniform(0.75, 1.1, k) * 0.20)[:, None]
    # Hairs of one clump lean in on each other
    t = (seeds[own] - p) * 0.55
    curl = RNG.normal(0, 0.012, (k, 3))
    s = [0, 0.3, 0.62, 1.0]
    pts = np.stack([p + way * l * f + t * f ** 1.4 + down * l * 0.5 * f ** 2.2 + curl * math.sin(f * 3) for f in s], 1)
    hairs('windscreen', pts, np.array([1, 0.9, 0.7, 0.2]) * 0.0034, 'longhair', RNG.random(len(seeds))[own] * 0.55 + RNG.random(k) * 0.45)


# ——— Light ———
def lamp(name, at, to, w, h, power, color, shape='RECTANGLE', seen=True):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = shape, w, h, power, lin(color)[:3]
    o = bpy.data.objects.new(name, l)
    p, t = Vector(zup(at)[0]), Vector(zup(to)[0])
    o.location = p
    o.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    o.visible_glossy = seen
    scene.collection.objects.link(o)
    return o


def card(name, at, to, w, bright):
    bpy.ops.mesh.primitive_circle_add(vertices=64, radius=0.5, fill_type='NGON')
    o = bpy.context.object
    o.name, o.scale = name, (w, w, 1)
    p, t = Vector(zup(at)[0]), Vector(zup(to)[0])
    o.location, o.rotation_euler = p, (t - p).to_track_quat('Z', 'Y').to_euler()
    m = Mat(name, Emission_Color='#fff8ee', Emission_Strength=bright, Base_Color='#000000')
    o.data.materials.append(m.m)
    o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False


def studio():
    w = bpy.data.worlds.new('room')
    scene.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = lin('#e9e4dc')
    bg.inputs[1].default_value = 0.46
    mid = [0, 2.6, 0]
    lamp('key', [-6.4, 9.2, 8.2], mid, 6.0, 6.0, 1180, '#fff4e6')
    lamp('fill', [11.5, 5.6, 6.6], mid, 7, 7, 260, '#f2f4ff')
    lamp('rim gold', [7, 6.4, -7], mid, 3, 6, 330, '#ffe3b8')
    lamp('rim cool', [-8, 6.4, -6], mid, 3, 6, 360, '#eef1ff')
    lamp('top', [0, 10.5, -1], mid, 7, 5, 460, '#ffffff')
    window([-1.2, 8.2, 9.8], [0, 3.1, 0.8], 7.2, 8.4, 24)
    card('catch', [6.4, 0.4, 7.4], [0, 3.1, 0.8], 2.1, 26)


def window(at, to, w, h, bright):
    """A real window, for the glass of his eyes to look at: panes, bars, sky above and leaves below. It lights nothing."""
    p, t = Vector(zup(at)[0]), Vector(zup(to)[0])
    q = (t - p).to_track_quat('Z', 'Y')
    for i in range(2):
        for j in range(3):
            x, y = (i - 0.5) * w / 2, (j - 1) * h / 3
            bpy.ops.mesh.primitive_plane_add(size=1)
            o = bpy.context.object
            o.name = f'catch pane {i}{j}'
            o.scale = (w / 2 * 0.90, h / 3 * 0.92, 1)
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = q
            o.location = p + q @ Vector((x, y, 0))
            m = Mat(o.name, Emission_Color=('#b9c49a', '#e9f0f6', '#fbfdff')[j], Emission_Strength=bright * (0.45, 0.8, 1.0)[j], Base_Color='#000000')
            o.data.materials.append(m.m)
            o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False


def solid(name, size, at, mat, bevel=0.05, turn=0.0):
    """A box in the site's space: width, height, depth, and where its middle is."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.dimensions = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = Vector(zup(at)[0])
    o.rotation_euler = (0, 0, turn)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments = bevel, 4
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat.m)
    return o


def tube(name, r, h, at, mat, bevel=0.04, hole=0.0):
    pts = [(hole, 0), (r - bevel, 0), (r, bevel), (r, h - bevel), (r - bevel, h), (hole, h)] if hole else [(0.001, 0), (r - bevel, 0), (r, bevel), (r, h - bevel), (r - bevel, h), (0.001, h)]
    n = 128
    q = np.linspace(0, 2 * np.pi, n, endpoint=False)
    k = len(pts)
    P = np.array([[x * math.cos(t), x * math.sin(t), y] for t in q for x, y in pts]) + zup(at)[0]
    F = []
    for i in range(n):
        for j in range(k - (0 if hole else 1)):
            a0, a1 = i * k + j, i * k + (j + 1) % k
            b0, b1 = ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k
            F += [[a0, b0, b1], [a0, b1, a1]]
    uv = np.array([[i / n, j / (k - 1)] for i in range(n) for j in range(k)], dtype=np.float32)
    o = mesh(name, P.astype(np.float32), np.array(F, dtype=np.int32), mat, uv=uv)
    e = o.modifiers.new('e', 'EDGE_SPLIT')
    e.split_angle = math.radians(35)
    return o


def on_set():
    """A real place for him to be: sitting on the edge of an apple box, with a lens and a roll of tape, on a dark set."""
    # Birch plywood that has been carried around for years
    m = Mat('ply', Specular_IOR_Level=0.3)
    at = m.add('ShaderNodeTexCoord', 'Object')
    long = m.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=at, i1=(0.55, 5, 9))
    g = m.noise(long, 2.6, 7, 0.68)
    fine = m.noise(m.add('ShaderNodeVectorMath', _set={'operation': 'MULTIPLY'}, i0=at, i1=(1.2, 40, 60)), 3, 3, 0.6)
    dirt = m.noise(at, 0.9, 8, 0.7)
    grain = m.math('ADD', m.math('MULTIPLY', g, 0.7), m.math('MULTIPLY', fine, 0.3))
    wood = m.mix(m.span(grain, 0.34, 0.66), '#a8743c', '#e0b57c')
    m.set(Base_Color=m.mix(m.math('MULTIPLY', m.span(dirt, 0.5, 0.72), 0.45), wood, '#5a3f24'), Roughness=m.span(dirt, 0.3, 0.7, 0.42, 0.66), Normal=m.bump(grain, 0.18, 0.02))
    M['ply'] = m
    M['ink'] = Mat('ink', Base_Color='#17130f', Roughness=0.7)
    ply, dark = M['ply'], M['dark']
    # Top at his seat, front edge under his knees, sized like a real one next to a 30 cm Flare
    W, H, Z = 8.6, 3.3, 0.55
    solid('apple box', (W, H, 5.2), (0.7, -H / 2, Z - 2.6), ply, 0.07)
    for y in (-0.36, -H + 0.36):
        solid('seam', (W + 0.004, 0.02, 0.02), (0.7, y, Z), M['ink'], 0.002)
    # His company's mark, stencilled on the front of it
    mk = next(p for p in D['parts'] if p['mat'] == 'mark')
    R = np.array(mk['rest'], dtype=np.float32).reshape(-1, 3)
    # On him it is molded to his chest. Laid flat again here.
    R[:, :2] -= (R[:, :2].max(0) + R[:, :2].min(0)) / 2
    R[:, :2] *= 0.72 / np.ptp(R[:, 1])
    R[:, 2] = Z + 0.006
    R += np.array([4.1, -0.92, 0], dtype=np.float32)
    mesh('stencil', zup(R), np.array(mk['idx'], dtype=np.int32).reshape(-1, 3), 'ink')
    # A lens, standing on its cap, and a roll of gold tape
    x, z = 3.55, -0.9
    tube('lens cap', 0.92, 0.22, (x, 0, z), 'dark')
    tube('lens body', 0.86, 1.05, (x, 0.22, z), 'barrel')
    tube('focus ring', 0.93, 0.5, (x, 0.5, z), 'trim', 0.05)
    tube('gold line', 0.872, 0.05, (x, 1.12, z), 'gold', 0.012)
    tube('lens front', 1.0, 0.62, (x, 1.27, z), 'barrel', 0.06, 0.78)
    glass = Mat('glass', Base_Color='#0a0b12', Roughness=0.03, Specular_IOR_Level=0.9, Coat_Weight=1.0, Coat_Roughness=0.02)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.5)
    o = bpy.context.object
    o.location = Vector(zup((x, 1.72 - 1.5, z))[0])
    o.scale = (0.53, 0.53, 1)
    bpy.ops.object.shade_smooth()
    o.data.materials.append(glass.m)
    M['tape'] = Mat('tape', Base_Color='#d98a05', Roughness=0.7, Specular_IOR_Level=0.25)
    tube('tape', 0.78, 0.62, (-3.1, 0, -1.3), 'tape', 0.03, 0.46)
    tube('tape core', 0.46, 0.6, (-3.1, 0.01, -1.3), 'ply', 0.01, 0.42)
    # The room behind, out of focus: a dark wall, a big soft light, a few bulbs
    wall = Mat('wall', Base_Color='#2a2523', Roughness=0.95)
    solid('wall', (80, 50, 0.2), (0, 6, -22), wall, 0.01)
    solid('ground', (80, 0.2, 60), (0, -14, 0), wall, 0.01)
    glow = lambda name, c, e: Mat(name, Emission_Color=c, Emission_Strength=e, Base_Color='#000000')
    big = solid('softbox', (3.4, 7.5, 0.2), (-10.2, 7.4, -17), glow('softbox', '#ffd3a0', 1.1), 0.3, 0.35)
    big.visible_diffuse = False
    warm = glow('bulb', '#ffb84d', 26)
    for i, (bx, by, bz, br) in enumerate([(5.2, 7.7, -15, .3), (7.2, 6.4, -16, .26), (8.9, 7.9, -14, .3), (6.4, 4.3, -17, .24), (9.6, 5.2, -16, .26), (-3.0, 8.4, -18, .24), (3.2, 5.6, -18.5, .2)]):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=br, location=Vector(zup((bx, by, bz))[0]))
        bpy.context.object.data.materials.append(warm.m)


make()
everything()
studio()

VIEW = None
if a.set == 'desk':
    import os
    from types import SimpleNamespace
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from desk import desk
    VIEW = desk(SimpleNamespace(**globals()))
elif a.set != 'none':
    on_set()
    next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[1].default_value = 0.10
    for name, k in (('key', 1.15), ('fill', 0.5), ('top', 0.5), ('rim gold', 1.5), ('rim cool', 1.0)):
        bpy.data.objects[name].data.energy *= k

# His eyes only see the two round lights by the lens, so each has one clean highlight and one small one
skin = bpy.data.collections.new('all but the eyes')
for o in scene.objects:
    if o.type in ('MESH', 'CURVES') and not o.name.startswith(('cornea', 'catch')):
        skin.objects.link(o)
for o in scene.objects:
    if o.type == 'LIGHT':
        o.light_linking.receiver_collection = skin

# ——— The floor ———
if a.set == 'none':
    bpy.ops.mesh.primitive_plane_add(size=60)
    f = bpy.context.object
    # In his picture the floor only throws a little light back up at him. Its shadow is taken on its own, below.
    f.visible_camera = False
    pale = Mat('floor', Base_Color='#d9d4ca', Roughness=0.9)
    f.data.materials.append(pale.m)
    skin.objects.link(f)
    scene.render.film_transparent = True

# ——— Camera: the same lens and place as the live one ———
cam = bpy.data.cameras.new('camera')
co = bpy.data.objects.new('camera', cam)
scene.collection.objects.link(co)
scene.camera = co
SHOTS = {'full': (-0.04, 2.5, 19.2), 'face': (0.0, 3.05, 9.0), 'bust': (0.1, 3.02, 13.2), 'hand': (1.75, 2.55, 6.2), 'shoes': (0.0, 0.62, 6.4), 'chest': (0.15, 1.75, 6.0), 'mic': (-1.7, 1.75, 5.6), 'set': (0.72, 1.86, 19.8)}
x, y, d = SHOTS.get(a.shot, SHOTS['full'])
if a.shot == 'full':
    # Some poses step back or to the side to fit an arm or a board in. The site's own camera has that worked out.
    x, h, d = D['camera']['at']
    y = h - d * 0.055
at, to = Vector(zup([x, y + d * 0.055, d])[0]), Vector(zup([x, y, 0])[0])
co.location = at
co.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler()
cam.sensor_fit = 'VERTICAL'
cam.angle = math.radians(19)
if VIEW:
    at, to = Vector(zup(VIEW['at'])[0]), Vector(zup(VIEW['to'])[0])
    co.location, co.rotation_euler = at, (to - at).to_track_quat('-Z', 'Y').to_euler()
    cam.angle = math.radians(VIEW['fov'])
    cam.dof.use_dof = True
    cam.dof.focus_distance, cam.dof.aperture_fstop = VIEW['focus'], VIEW['stop']
elif a.shot != 'full':
    cam.dof.use_dof = True
    cam.dof.focus_distance = d - (0.75 if a.shot != 'set' else 0.6)
    cam.dof.aperture_fstop = {'face': 0.55, 'set': 0.16}.get(a.shot, 0.8)
    cam.lens_unit = 'FOV'

s = scene
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = a.samples
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = 0.02
s.cycles.use_denoising = True
s.cycles.denoiser = 'OPENIMAGEDENOISE'
s.cycles.max_bounces = 10
s.cycles.transparent_max_bounces = 12
s.cycles.caustics_refractive = False
s.cycles.caustics_reflective = False
s.cycles.sample_clamp_indirect = 6
s.cycles_curves.shape = 'RIBBONS'
if a.threads:
    s.render.threads_mode, s.render.threads = 'FIXED', a.threads
s.render.resolution_x, s.render.resolution_y = a.w, a.h
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Khronos PBR Neutral'
s.view_settings.look = 'None'
s.view_settings.exposure = 0.22
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGBA'
s.render.filepath = a.out
wide = cam.angle
for i, z in enumerate(filter(None, a.zoom.split(';'))):
    zx, zy, zk = (float(v) for v in z.split(','))
    cam.angle = 2 * math.atan(math.tan(wide / 2) / zk)
    cam.shift_x, cam.shift_y = zx * zk / 2, zy * zk / 2
    s.render.filepath = f'{a.out[:-4]}-{i}.png'
    bpy.ops.render.render(write_still=True)
if a.zoom:
    sys.exit()
bpy.ops.render.render(write_still=True)

if a.set == 'none' and a.shot in ('full', 'shoes'):
    # The lights behind him draw his outline. Only the ones in front and above get to throw a shadow.
    from PIL import Image
    for o in scene.objects:
        if o != f and o.type in ('MESH', 'CURVES'):
            o.visible_camera = False
        if o.type == 'LIGHT' and o.name.startswith(('rim', 'fill')):
            o.hide_render = True
    f.visible_camera, f.is_shadow_catcher = True, True
    s.cycles.samples = max(24, a.samples // 3)
    s.render.filepath = a.out + '.floor.png'
    bpy.ops.render.render(write_still=True)
    him = Image.open(a.out).convert('RGBA')
    dark = np.asarray(Image.open(s.render.filepath).convert('RGBA'), dtype=np.float32)
    al = dark[..., 3] / 255
    hh, ww = al.shape
    # It fades out before the edge of the picture, so it can lie on any page.
    X, Y = np.meshgrid(np.linspace(-1, 1, ww), np.linspace(0, 1, hh))
    soft = np.clip((1 - np.abs(X)) / 0.35, 0, 1) * np.clip((1 - Y) / 0.05, 0, 1)
    al = np.clip(al - 0.02, 0, 1) * (soft * soft * (3 - 2 * soft)) * 0.85
    out = np.zeros((hh, ww, 4), np.uint8)
    out[..., :3] = (18, 13, 8)
    out[..., 3] = (al * 255).astype(np.uint8)
    base = Image.fromarray(out)
    base.alpha_composite(him)
    base.save(a.out)
    import os
    os.unlink(s.render.filepath)
print('done', a.out)
