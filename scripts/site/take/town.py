"""
The neighborhood around 6225 Waterton Way, for shot 5 of The One Take (public/portfolio.html).

    python3 scripts/site/take/town.py            needs numpy and Pillow

Everything here was traced by hand, in feet, from our own drone photo (real-estate/exterior-02), laid flat with the spot the
drone hung in, which is DRONE in scenes/take/poses.js. Two things come out of it:
  scripts/site/scenes/take/town*.js         every house, tree, screen and parked car
  public/assets/take/town/wide-a.webp, -b   (and tall-a, -b, for phones) where the light of each screen lands on the ground, with the real shadows the
                                            trees and houses throw through it. One color channel is one screen.
  public/assets/take/town/clear.webp        in the photo's own frame: white where the photo shows bare ground, black where a
                                            house, a tree or the drawn lot line is in the way
  public/assets/take/town/fill.webp         what the ground looks like there instead, carried in from around it
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
AT = np.array([125.93, 348.56, 222.34]); YAW, PITCH, ROLL, F, CY = 0.6349, -0.9125, -0.0028, 801.4, 337.1
cy, sy, cx, sx, cz, sz = np.cos(YAW), np.sin(YAW), np.cos(PITCH), np.sin(PITCH), np.cos(ROLL), np.sin(ROLL)
R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def photo(p):
    q = (np.asarray(p, float) - AT) @ R
    return 600 + F * q[..., 0] / -q[..., 2], CY - F * q[..., 1] / -q[..., 2]


# Houses: the wall that faces the drone, from its left end to its right end on the ground, how deep the house goes back from it,
# and how tall the walls and the ridge are.
HOUSES = [
    [-26.4, 38, 23.6, 38, 40, 17, 27], [97, 55, 151, 32, 32, 17, 28], [-86, 133, -78, 72, 34, 17, 27], [-27, 187, -60, 170, 36, 17, 27],
    [115, -97, 180, -87, 32, 17, 27], [28, -99, 78, -95, 40, 17, 28], [-70, -114, -1, -112, 34, 17, 27], [-160, -128, -88, -115, 36, 17, 27],
    [-245, -130, -190, -118, 36, 17, 27], [-328, -140, -262, -135, 34, 17, 27], [-420, -130, -352, -113, 36, 17, 27],
    [-24, -262, 38, -257, 36, 17, 28], [122, -252, 184, -243, 38, 17, 28], [6, -330, 34, -335, 60, 17, 28], [140, -325, 180, -322, 60, 17, 28], [-210, -285, -172, -277, 40, 17, 27],
]
# Trees: the middle of the leaves on the flat map, how far they reach, and how tall for their width
SEEN = [
    (21, 63, 12, 1.1), (196, 5, 30, 1), (111, 88, 20, 1), (157, 65, 18, 1), (197, -168, 26, 1.2), (83, -178, 15, 1.4), (24, -66, 22, 1), (-18, -64, 10, 1.1), (-110, -78, 22, 1),
    (-91, -191, 12, 1.1), (-24, -241, 7, 1.7), (25, -241, 7, 1.7), (80, -316, 22, 1.2), (82, -274, 20, 1.2), (47, -395, 14, 1.8), (49, -362, 14, 1.8), (80, -395, 20, 1.2), (92, -362, 22, 1.2), (82, -341, 18, 1.2),
    (215, -228, 17, 1.2), (-153, -266, 19, 1.2), (-253, -262, 22, 1.1), (-224, -274, 18, 1.1), (-137, -332, 19, 1.1), (-34, -345, 7, 1.2), (-207, -212, 5, 3), (-64, 147, 13, 1), (-45, 138, 9, 1.1), (-122, 184, 10, 1), (-14, 184, 8, 1), (-22, 157, 5, 1), (-341, -132, 8, 1),
]
# The six screens, in the order the sites are on the page: middle, which way each one faces. Two arrangements of the same yard, one
# for a wide screen and one for a phone held upright. Each was searched for on the real lots until, from where the drone stops
# (cam, and the line it looks along), all six are in the frame and no house, and no other screen, is in front of any of them.
SITES = ['creator-collective', 'course-creator-academy', 'bizzi-cloud', 'djs-need-luv', 'shawnta-hooks', 'bin-blast']
VIEWS = {
    'wide': {'cam': (279.3, 145.7, 183.2), 'yaw': 0.808, 'mm': 33, 'at': [(91.1, -29.6, 0.554), (39.5, -186.1, 0.535), (-311.1, -74.7, 0.702), (-106.4, -61.2, 0.695), (182.1, -70.0, 0.551), (-166.4, -223.9, 0.855)]},
    'tall': {'cam': (117.9, 240.6, 245.7), 'yaw': 0.704, 'mm': 24, 'at': [(-159.2, -2.6, 0.546), (-241.2, -81.4, 0.645), (-373.1, -236.1, 0.577), (-179.0, -199.4, 0.512), (-66.9, -43.0, 0.766), (-272.0, -317.3, 0.546)]},
}
SCREENS = []; VIEW = {}
SW, SH, LOW = 80.0, 80 * 820 / 1440, 16.0  # how big a screen is, and how high off the ground it starts
BOX = (-480.0, -460.0, 900.0, 800.0)  # x, z, wide, deep: the ground the light is worked out for


def quad(h):
    ax, az, bx, bz, deep = h[:5]; d = np.array([bx - ax, bz - az], float); d /= np.hypot(*d); b = np.array([d[1], -d[0]])
    a, c = np.array([ax, az], float), np.array([bx, bz], float); return np.array([a, c, c + b * deep, a + b * deep]), d, b


def plant(clear=True):
    rng = np.random.default_rng(12); out = []
    def add(x, z, r, k): out.append([x, z, r, k])
    for gx, gz, r, k in SEEN:  # leaves stand off the ground, so on the flat map they lean away from the drone
        h = r * k + 5; s = (AT[1] - h) / AT[1]; add(AT[0] + (gx - AT[0]) * s, AT[2] + (gz - AT[2]) * s, r, k)
    lane = lambda x, z, m: clear and any(-16 < (x - a) * np.sin(t) + (z - b) * np.cos(t) < 118 and abs((x - a) * np.cos(t) - (z - b) * np.sin(t)) < 30 + m for a, b, t in SCREENS)
    near = lambda x, z, m: any(np.hypot(x - o[0], z - o[1]) < (o[2] + m) * 0.72 for o in out)
    lots = [(q[0], d, b, float(np.hypot(*(q[1] - q[0]))), h[4]) for h in HOUSES for q, d, b in [quad(h)]]
    def built(x, z, m):
        for o, d, b, long, deep in lots:
            u, w = (x - o[0]) * d[0] + (z - o[1]) * d[1], (x - o[0]) * b[0] + (z - o[1]) * b[1]
            if -m < u < long + m and -m < w < deep + m: return True
        return False
    # The woods on the left of the photo
    edge = lambda z: np.interp(z, [-110, -80, -50, 0, 60, 120, 260], [-420, -330, -205, -168, -158, -156, -160])
    for _ in range(2600):
        x, z = rng.uniform(-640, -150), rng.uniform(-104, 330); r = rng.uniform(13, 21)
        if x + r * 0.6 < edge(z) and not near(x, z, r) and not built(x, z, r) and not lane(x, z, r): add(x, z, r, rng.uniform(1.25, 1.7))
    # Past the edges of the photo: more of the same woods, thinning into the dark
    for _ in range(5200):
        a, d = rng.uniform(0, 6.283), rng.uniform(330, 1050); x, z = -30 + np.cos(a) * d, -40 + np.sin(a) * d; r = rng.uniform(15, 25)
        u, v = photo([x, 0, z]); inside = -20 < u < 1220 and -20 < v < 695 and (np.array([x, 0, z]) - AT) @ R[:, 2] < 0
        ahead = (x - 60) * 0.51 + (z - 60) * 0.86  # the side the camera comes in from stays open
        if not inside and ahead < 60 and not near(x, z, r * 1.1) and not built(x, z, r) and not lane(x, z, r): add(x, z, r, rng.uniform(1.2, 1.7))
    out = np.array(out)
    return out[~blocking(out)] if clear else out


def blocking(trees):
    """Trees that stand between the drone and a picture, from where it stops, a little before that, and right up close."""
    gone = np.zeros(len(trees), bool); k = trees[:, 3]; mid = np.stack([trees[:, 0], trees[:, 2] * (k + 0.35), trees[:, 1]], 1); q = np.stack([np.ones(len(k)), 1 / k, np.ones(len(k))], 1); cam = np.array(VIEW['cam'])
    for a, b, t in SCREENS:
        n, s = np.array([np.sin(t), 0, np.cos(t)]), np.array([np.cos(t), 0, -np.sin(t)]); g = np.array([[u, v] for v in np.linspace(0.02, 0.98, 7) for u in np.linspace(-0.5, 0.5, 9)]); Q = np.array([a, LOW, b]) + s * g[:, :1] * SW + np.array([0, 1, 0]) * g[:, 1:] * SH
        side = np.array([np.cos(VIEW['yaw']), 0, -np.sin(VIEW['yaw'])]); back = np.array([np.sin(VIEW['yaw']), 0, np.cos(VIEW['yaw'])])
        for c in (cam, cam + side * 26, cam - side * 26, cam + back * 40 + [0, 60, 0], np.array([a, LOW + SH / 2, b]) + n * 110):
            C = (mid - c) * q; D = (Q - c)[None] * q[:, None]; u = np.clip(np.einsum('ijk,ik->ij', D, C) / (D * D).sum(2), 0, 1); hit = (np.linalg.norm(D * u[..., None] - C[:, None], axis=2) < trees[:, 2:3]).mean(1); gone |= hit > 0.03
        gone |= (np.abs((trees[:, :2] - [a, b]) @ s[[0, 2]]) < 46) & (np.abs((trees[:, :2] - [a, b]) @ n[[0, 2]]) < 14)
    return gone


def light(trees):
    """Follows the light from fifteen spots on each screen to every foot and a half of ground."""
    x0, z0, wide, deep = BOX; nx, nz = 576, 512
    X, Z = np.meshgrid(x0 + (np.arange(nx) + 0.5) * wide / nx, z0 + (np.arange(nz) + 0.5) * deep / nz); out = []
    for i, (a, b, t) in enumerate(SCREENS):
        n = np.array([np.sin(t), np.cos(t)]); s = np.array([np.cos(t), -np.sin(t)]); E = np.zeros(X.shape)
        front = (X - a) * n[0] + (Z - b) * n[1]; dist = np.hypot(X - a, Z - b); m = (front > 0.5) & (dist < 330); P = np.stack([X[m], Z[m]], 1); e = np.zeros(len(P))
        near = [o for o in trees if (o[0] - a) * n[0] + (o[1] - b) * n[1] > -o[2] and np.hypot(o[0] - a, o[1] - b) < 340]
        for u in (-0.4, -0.2, 0, 0.2, 0.4):
            for w in (0.18, 0.5, 0.82):
                L = np.array([a + s[0] * SW * u + n[0], LOW + SH * w, b + s[1] * SW * u + n[1]])
                d = np.stack([P[:, 0] - L[0], np.full(len(P), -L[1]), P[:, 1] - L[2]], 1); r = np.linalg.norm(d, axis=1); d /= r[:, None]
                g = np.maximum(0, d[:, 0] * n[0] + d[:, 2] * n[1]) * -d[:, 1] / (r * r); open_ = np.ones(len(P))
                for ox, oz, rad, k in near:
                    c = np.array([ox, rad * k + rad * 0.35, oz]) - L; q = np.array([1, 1 / k, 1]); dd = d * q; cc = c * q; ln = np.linalg.norm(dd, axis=1); al = np.clip(dd @ cc / ln, 0, r * ln)
                    miss = np.sqrt(np.maximum(0, cc @ cc - al * al)) / rad; open_ *= 1 - 0.9 * np.clip((1.02 - miss) / 0.22, 0, 1) * (al > 0) * (al < r * ln * 1.02)
                for h in HOUSES:
                    q, dx, bk = quad(h); long = np.hypot(*(q[1] - q[0])); lo = np.full(len(P), 0.0); hi = r.copy()
                    for ax, o0, size in ((dx, (L[[0, 2]] - q[0]) @ dx, long), (bk, (L[[0, 2]] - q[0]) @ bk, h[4])):
                        v = d[:, 0] * ax[0] + d[:, 2] * ax[1]; v = np.where(np.abs(v) < 1e-6, 1e-6, v); t0, t1 = -o0 / v, (size - o0) / v; lo = np.maximum(lo, np.minimum(t0, t1)); hi = np.minimum(hi, np.maximum(t0, t1))
                    hit = (lo < hi) & (L[1] + d[:, 1] * np.minimum(hi, r) < 21); open_ *= np.where(hit, 0.0, 1)
                e += g * open_
        E[m] = e; out.append(E)
    top = max(np.percentile(E[E > 0], 99.7) for E in out); return [np.clip(E / top, 0, 1) ** 0.5 for E in out]


# The lot line somebody drew on the photo, in its own pixels at 1200 wide. The real street has no such line.
LINE = [(463, 172), (794, 353), (610, 560), (604, 545), (601, 524), (595, 498), (580, 478), (562, 464), (540, 455), (518, 450), (500, 445), (463, 172)]


def ground(trees, im):
    """Bare ground, and what to put where the photo has none."""
    m = Image.new('L', (1200, 675), 255); d = ImageDraw.Draw(m)
    for x, z, r, k in trees:
        u, v = photo([x, r * k + r * 0.35, z]); far = np.linalg.norm(np.array([x, r * k, z]) - AT); e = r * F / far * 1.12
        if -60 < u < 1260 and -60 < v < 735: d.ellipse([u - e, v - e * (0.75 + 0.25 * k), u + e, v + e * (0.75 + 0.25 * k)], fill=0)
    for h in HOUSES:
        q = quad(h)[0]; P = [photo([x, y, z]) for x, z in q for y in (0, h[5] + 2, h[6])]; P = np.array(P); c = P.mean(0)
        hull = sorted(P.tolist()); lo, hi = [], []
        for a in hull:
            while len(lo) > 1 and (lo[-1][0] - lo[-2][0]) * (a[1] - lo[-2][1]) - (lo[-1][1] - lo[-2][1]) * (a[0] - lo[-2][0]) <= 0: lo.pop()
            lo.append(a)
        for a in hull[::-1]:
            while len(hi) > 1 and (hi[-1][0] - hi[-2][0]) * (a[1] - hi[-2][1]) - (hi[-1][1] - hi[-2][1]) * (a[0] - hi[-2][0]) <= 0: hi.pop()
            hi.append(a)
        d.polygon([tuple(c + (np.array(a) - c) * 1.12) for a in lo[:-1] + hi[:-1]], fill=0)
    d.line(LINE, fill=0, width=8, joint='curve')
    clear = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.6))
    clear.resize((800, 450), 1).save(ROOT / 'public/assets/take/town/clear.webp', quality=70, method=6)
    x0, z0, wide, deep = BOX; nx, nz = 288, 256
    X, Z = np.meshgrid(x0 + (np.arange(nx) + 0.5) * wide / nx, z0 + (np.arange(nz) + 0.5) * deep / nz); u, v = photo(np.stack([X, np.zeros_like(X), Z], -1))
    front = ((np.stack([X, np.zeros_like(X), Z], -1) - AT) @ R)[..., 2] < 0; ok = front & (u > 3) & (u < 1196) & (v > 3) & (v < 671); C = np.zeros(X.shape + (3,)); w = np.zeros(X.shape)
    soft = np.asarray(Image.fromarray((im * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))).astype(float) / 255; cl = np.asarray(clear).astype(float) / 255
    ui, vi = np.clip(u, 0, 1199).astype(int), np.clip(v, 0, 674).astype(int); C[ok] = soft[vi[ok], ui[ok]]; w[ok] = cl[vi[ok], ui[ok]] ** 4
    edge = np.interp(Z, [-110, -80, -50, 0, 60, 120, 260], [-420, -330, -205, -168, -158, -156, -160]); wood = (X < edge - 6) & (Z > -110); C[wood] = [0.17, 0.165, 0.11]; w[wood] = np.maximum(w[wood], 0.5)
    far = (~ok); C[far] = [0.3, 0.31, 0.19]; w[far] = np.maximum(w[far], 0.004)
    def carry(c, w):  # good ground flows into the holes, from coarse to fine
        if min(w.shape) <= 2: return c / np.maximum(w, 1e-6)[..., None]
        a = lambda q: (q[0::2, 0::2] + q[1::2, 0::2] + q[0::2, 1::2] + q[1::2, 1::2]) / 4; h, k = w.shape[0] // 2 * 2, w.shape[1] // 2 * 2
        lo = carry(a(c[:h, :k]), a(w[:h, :k])); big = np.stack([np.asarray(Image.fromarray(lo[..., i].astype(np.float32)).resize((w.shape[1], w.shape[0]), 2)) for i in range(3)], -1); t = np.clip(w, 0, 1)[..., None]
        return c + big * (1 - t)
    out = carry(C * w[..., None], w); Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(ROOT / 'public/assets/take/town/fill.webp', quality=80, method=6)


def main():
    global SCREENS, VIEW
    im = np.asarray(Image.open(ROOT / 'public/assets/real-estate/exterior-02.jpg').convert('RGB').resize((1200, 675), 1)).astype(float) / 255
    out = ROOT / 'public/assets/take/town'; out.mkdir(parents=True, exist_ok=True); code = ROOT / 'scripts/site/scenes/take'; ground(plant(False), im)
    flat = lambda a: '[' + ','.join('[' + ','.join(f'{v:g}' for v in r) + ']' for r in a) + ']'; note = '/** Made by scripts/site/take/town.py: the real neighborhood, traced in feet from our own drone photo. */\n'
    lights = {}
    for name in SITES:  # what each picture adds up to
        c = (np.asarray(Image.open(ROOT / f'public/assets/sites/{name}.webp').convert('RGB').resize((144, 82), 1)).astype(float) / 255) ** 2.2; lights[name] = [round(float(v), 3) for v in c.reshape(-1, 3).mean(0)]
    for kind, VIEW in VIEWS.items():
        SCREENS = VIEW['at']; trees = plant(); rows = []; cars = []; rng = np.random.default_rng(5)
        for x, z, r, k in trees:
            u, v = photo([x, r * k + r * 0.35, z]); c = np.array([0.26, 0.3, 0.19])
            if 8 < u < 1190 and 8 < v < 665: c = im[int(v) - 6:int(v) + 7, int(u) - 6:int(u) + 7].reshape(-1, 3).mean(0)
            c = c * 0.85 + np.array([0.2, 0.24, 0.13]) * 0.15; rows.append([round(x, 1), round(z, 1), round(r, 1), round(k, 2), int(sum(int(np.clip(q, 0, 1) * 255) << s for q, s in zip(c, (16, 8, 0))))])
        for i, (a, b, t) in enumerate(SCREENS):
            n = np.array([np.sin(t), np.cos(t)]); s = np.array([np.cos(t), -np.sin(t)])
            for row, d in enumerate((56, 82)):
                for j in range(-3, 4):
                    if rng.random() < 0.24: continue
                    p = np.array([a, b]) + n * (d + rng.uniform(-1.5, 1.5)) + s * (j * 10.5 + row * 5 + rng.uniform(-0.8, 0.8))
                    if any(np.hypot(*(p - o[:2])) < o[2] * 0.75 + 6 for o in trees): continue
                    if any(-9 < (p - q[0]) @ dx < np.hypot(*(q[1] - q[0])) + 9 and -9 < (p - q[0]) @ bk < h[4] + 9 for h in HOUSES for q, dx, bk in [quad(h)]): continue
                    cars.append([round(p[0], 1), round(p[1], 1), round(t + rng.uniform(-0.05, 0.05), 2), int(rng.integers(0, 6)), i])
        E = light(trees)
        for k, half in enumerate('ab'): Image.fromarray((np.stack(E[k * 3:k * 3 + 3], -1) * 255).astype(np.uint8)).save(out / f'{kind}-{half}.webp', quality=82, method=6)
        screens = [{'at': [a, b], 'turn': t, 'name': name, 'light': lights[name]} for (a, b, t), name in zip(SCREENS, SITES)]
        view = {'cam': VIEW['cam'], 'yaw': VIEW['yaw'], 'mm': VIEW['mm']}
        (code / f'town-{kind}.js').write_text(note + '/** x, z, reach, how tall for its width, color. */\nexport const TREES = ' + flat(rows) + ';\n/** x, z, which way it faces, which car, which screen it came for. */\nexport const CARS = ' + flat(cars)
            + ';\n/** In the order the sites are on the page. light: what the picture on it adds up to. */\nexport const SCREENS = ' + json.dumps(screens) + ';\n/** Where the drone stops, with all six in the frame. */\nexport const VIEW = ' + json.dumps(view) + ';\n')
        print(kind, len(rows), 'trees', len(cars), 'cars')
    (code / 'town.js').write_text(note + '/** The wall facing the drone, from end to end, how deep, how tall the walls, how tall the ridge. */\nexport const HOUSES = ' + flat(HOUSES)
        + f';\nexport const SCREEN = {{ w: {SW}, h: {SH:.2f}, low: {LOW} }};\n/** The ground the light was worked out for: x, z, wide, deep. */\nexport const GROUND = {list(BOX)};\n')


if __name__ == '__main__': main()
