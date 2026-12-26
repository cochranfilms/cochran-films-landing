"""
Gives the real photos in The One Take (public/portfolio.html) their depth.

    python3 scripts/site/take/depth.py [name ...]     needs onnxruntime, numpy, scipy and Pillow

The depth comes from Depth Anything V2 Small, the only size whose license allows commercial use (Apache 2.0). Put its onnx
file at reference/models/depth_anything_v2.onnx. Qualcomm publishes one in its open model list:
  https://qaihub-public-assets.s3.us-west-2.amazonaws.com/qai-hub-models/models/depth_anything_v2/releases/v0.46.0/depth_anything_v2-onnx-float.zip

The photo itself is never changed. For each one this writes, in public/assets/take/depth/<name>/:
  cut.webp    who and what is in front, one gray picture per layer, top to bottom. Soft through hair
  far.webp    how near everything is, back layer first, then each layer in front. Each runs on past its own edge, so nothing tears
  fill.webp   what is behind them: only soft blur, made from what is around them
  bump.webp   which way every surface faces, for the lamp in shot 1

By hand, below: a loose outline around everyone (LOOSE), what is surely them where depth alone can not tell (CORE), who
to add when depth misses them (ADD). All in parts of the photo's own width and height.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, binary_dilation, binary_erosion, binary_fill_holes, gaussian_filter, sobel, uniform_filter, watershed_ift, zoom

ROOT = Path(__file__).resolve().parents[3]
MODEL = ROOT / 'reference/models/depth_anything_v2.onnx'
OUT = ROOT / 'public/assets/take/depth'
KEEP = ROOT / 'reference/models/depth'  # the model's own answers, so the hand work can be redone without it

# size: the cut's width. far: the depth's width. eps: how far in front of the wall somebody has to be
PHOTOS = {
    'podcast-hero': dict(shelf=.196, size=960, far=480, bump=640, eps=0.05, clear=15, layers=[
        dict(LOOSE=[[(.1, 1), (.1, .76), (.15, .66), (.2, .57), (.33, .5), (.33, .36), (.35, .03), (.45, .0), (.57, .05), (.6, .32), (.58, .45), (.68, .55), (.74, .85), (.75, 1)]]),
        dict(LOOSE=[[(0, .5), (.14, .53), (.25, .59), (.3, .57), (.39, .57), (.43, .7), (.41, .87), (.35, .9), (.34, .99), (.15, .99), (.14, .72), (0, .66)]], eps=.11)]),
    # the ball: the drapes, then the flowers and the back row, then the front row
    'inaugural-ball': dict(size=1440, far=360, eps=.1, clear=10, behind=True, people=True, layers=[
        dict(LOOSE=[[(.000, .254), (.053, .254), (.063, .343), (.107, .325), (.110, .391), (.143, .367), (.143, .272), (.170, .256), (.198, .272), (.201, .325), (.247, .367), (.248, .296), (.273, .279), (.301, .302), (.303, .379), (.319, .391), (.319, .331), (.350, .311), (.385, .355), (.388, .391), (.421, .367), (.421, .284), (.450, .267), (.477, .284), (.478, .379), (.485, .402), (.489, .361), (.510, .350), (.535, .379), (.536, .462), (.557, .414), (.555, .325), (.580, .308), (.605, .331), (.657, .379), (.667, .364), (.705, .385), (.708, .473), (.722, .450), (.722, .349), (.750, .329), (.780, .349), (.780, .414), (.795, .355), (.800, .302), (.827, .302), (.860, .367), (.920, .355), (.933, .237), (.953, .204), (.965, .225), (.955, .343), (1.000, .343), (1.000, 1.000), (.000, 1.000)]],
            ADD=[[(.563, .337), (.572, .321), (.589, .321), (.599, .346), (.601, .391), (.621, .497), (.579, .511), (.581, .414), (.564, .385)],
            [(.489, .450), (.491, .402), (.497, .375), (.509, .362), (.522, .367), (.531, .393), (.533, .438), (.528, .459), (.537, .467), (.533, .757), (.468, 1.000), (.467, .757), (.485, .509), (.485, .479)],
            [(.660, .459), (.659, .408), (.669, .381), (.683, .375), (.697, .396), (.703, .444), (.714, .483), (.719, .663), (.721, 1.000), (.657, 1.000), (.667, .769), (.687, .615), (.683, .497)]])]),
    'shawnta-01': dict(LOOSE=[[(0, .6), (.12, .5), (.22, .42), (.27, .23), (.45, .2), (.7, .23), (.8, .45), (1, .47), (1, 1), (0, 1)]]),
    'shawnta-08': dict(LOOSE=[[(.2, 1), (.15, .75), (.13, .5), (.24, .32), (.3, .08), (.45, .03), (.64, .05), (.78, .22), (.86, .42), (.92, .7), (.88, 1)]]),
    'shawnta-07': dict(LOOSE=[[(.18, 1), (.18, .6), (.22, .42), (.32, .32), (.36, .18), (.6, .17), (.7, .3), (.74, .42), (.86, .6), (.86, 1)]]),
    'shawnta-02': dict(LOOSE=[[(.2, 1), (.17, .62), (.24, .44), (.3, .2), (.5, .12), (.66, .17), (.78, .32), (.82, .45), (.87, .62), (.8, .76), (.78, 1)]],
        CORE=[[(.44, .22), (.6, .22), (.68, .36), (.72, .42), (.76, .6), (.72, .64), (.68, .72), (.68, 1), (.32, 1), (.36, .7), (.28, .62), (.34, .46), (.38, .4), (.42, .34)]]),
    'shawnta-10': dict(LOOSE=[[(.12, .75), (.2, .58), (.28, .45), (.35, .25), (.5, .21), (.66, .24), (.74, .42), (.78, .58), (.88, .66), (.86, .8), (.12, .8)]],
        CORE=[[(.48, .27), (.56, .27), (.6, .37), (.66, .44), (.68, .55), (.64, .58), (.68, .63), (.78, .68), (.76, .74), (.55, .74), (.36, .74), (.24, .72), (.22, .67), (.38, .62), (.36, .56), (.34, .54), (.36, .44), (.42, .4)]]),
    'shawnta-05': dict(LOOSE=[[(.3, 1), (.18, .72), (.24, .5), (.38, .3), (.46, .17), (.65, .17), (.78, .32), (.8, .45), (.9, .75), (.9, 1)]]),
    'shawnta-03': dict(LOOSE=[[(0, .39), (.14, .385), (.3, .385), (.42, .39), (.44, .3), (.49, .265), (.6, .265), (.68, .36), (1, .39), (1, 1), (0, 1)]]),
    'shawnta-06': dict(LOOSE=[[(.33, .88), (.34, .6), (.38, .34), (.44, .2), (.54, .17), (.62, .22), (.67, .4), (.67, .76), (.6, .88)]],
        CORE=[[(.5, .22), (.56, .22), (.57, .31), (.62, .4), (.62, .46), (.6, .5), (.63, .72), (.57, .77), (.57, .83), (.53, .84), (.5, .82), (.5, .77), (.42, .74), (.43, .6), (.44, .5), (.42, .45), (.44, .37), (.49, .3)]]),
}


def network():
    import onnxruntime as ort
    s = ort.InferenceSession(str(MODEL), providers=['CPUExecutionProvider'])

    def net(im):
        a = np.asarray(im.resize((518, 518), Image.LANCZOS), np.float32) / 255; r = []
        for f in (0, 1):  # and once in the mirror
            y = s.run(None, {'image': (a[:, ::-1] if f else a).transpose(2, 0, 1)[None].copy()})[0][0, 0]; r.append(y[:, ::-1] if f else y)
        return np.asarray(Image.fromarray(((r[0] + r[1]) / 2).astype(np.float32)).resize(im.size, Image.BICUBIC))
    return net


def nearness(im, net):
    """The whole photo once for the big shape, then closer pieces fitted to it for the edges. 0 is far, 1 is near."""
    W, H = im.size; base = net(im); t = int(min(W, H) * .62); out = np.zeros((H, W)); wt = np.zeros((H, W)) + 1e-6
    g = np.minimum(np.arange(t), np.arange(t)[::-1]) / t; w = np.clip(np.minimum(g[None], g[:, None]) * 5, 0, 1) + 1e-3
    for y in np.linspace(0, H - t, max(2, round(H / t * 1.6))).astype(int):
        for x in np.linspace(0, W - t, max(2, round(W / t * 1.6))).astype(int):
            p = net(im.crop((x, y, x + t, y + t))); b = base[y:y + t, x:x + t]; k = np.ones(b.shape, bool)
            for _ in range(4):
                c = np.linalg.lstsq(np.stack([p[k], np.ones(k.sum())], 1), b[k], rcond=None)[0]; e = np.abs(p * c[0] + c[1] - b); k = e < np.quantile(e, .8)
            q = p * c[0] + c[1]; q = q - gaussian_filter(q, t * .09) + gaussian_filter(b, t * .09) if c[0] > 0 else b
            out[y:y + t, x:x + t] += q * w; wt[y:y + t, x:x + t] += w
    d = out / wt; lo, hi = np.quantile(d, [.001, .999])
    return np.clip((d - lo) / (hi - lo), 0, 1).astype(np.float32)


def small(a, w, h):
    return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BOX if a.shape[1] > w else Image.BICUBIC))


def shape(polys, w, h):
    m = Image.new('L', (w * 2, h * 2)); g = ImageDraw.Draw(m)
    for p in polys: g.polygon([(x * w * 2, y * h * 2) for x, y in p], fill=255)
    return np.asarray(m.resize((w, h), Image.BOX)) > 127


def fill(a, hole):
    """Carries what is around a hole into it, softly (coarse to fine, then smoothed)."""
    a = np.where(hole[..., None] if a.ndim == 3 else hole, 0, a).astype(np.float64); w = (~hole).astype(np.float64); levels = []
    while max(w.shape) > 1:
        levels.append((a, w)); h2, w2 = (w.shape[0] + 1) // 2, (w.shape[1] + 1) // 2
        pad = lambda v: np.pad(v, [(0, h2 * 2 - v.shape[0]), (0, w2 * 2 - v.shape[1])] + [(0, 0)] * (v.ndim - 2), mode='edge')
        q = lambda v: (lambda p: p.reshape(h2, 2, w2, 2, *p.shape[2:]).sum((1, 3)))(pad(v))
        a, s = q(a), q(w); k = np.maximum(s, 1); w = np.minimum(s, 1); a = a / (k[..., None] if a.ndim == 3 else k)
    v = a / np.maximum(w, 1e-6)[..., None] if a.ndim == 3 else a / np.maximum(w, 1e-6)
    for a, w in levels[::-1]:
        z = (a.shape[0] / v.shape[0], a.shape[1] / v.shape[1]) + ((1,) if a.ndim == 3 else ()); v = zoom(v, z, order=1, mode='nearest', grid_mode=True)[:a.shape[0], :a.shape[1]]
        ww = w[..., None] if a.ndim == 3 else w; v = v * (1 - ww) + a
    return v


def carry(rgb, hole, shelf):
    """What is behind them when it is all straight lines: above the shelf the posters carry straight down, and below it the wall carries straight across."""
    h, w = hole.shape; out = fill(rgb, hole); y0 = round(shelf * h); own = np.where(hole[..., None], 0, rgb)
    for x in range(w):  # each column, from the last thing seen above it
        see = np.where(~hole[:y0, x])[0]
        if len(see): i = np.searchsorted(see, np.arange(y0), side='right') - 1; ok = hole[:y0, x] & (i >= 0); out[:y0, x][ok] = own[see[i[ok]], x]
    for y in range(y0, h):  # each row, from one side of them to the other
        see = np.where(~hole[y])[0]
        if len(see): out[y] = np.stack([np.interp(np.arange(w), see, own[y, see, c]) for c in range(3)], -1)
    return out


def guided(I, p, r, eps):
    """A soft cut that follows the photo: hair stays hair."""
    f = lambda v: uniform_filter(v, size=(2 * r + 1, 2 * r + 1) + ((0,) if False else ()), mode='nearest')
    m = [f(I[..., i]) for i in range(3)]; mp = f(p); cov = np.stack([f(I[..., i] * p) - m[i] * mp for i in range(3)], -1)
    S = np.empty(p.shape + (3, 3))
    for i in range(3):
        for j in range(i, 3): S[..., i, j] = S[..., j, i] = f(I[..., i] * I[..., j]) - m[i] * m[j]
    a = np.linalg.solve(S + eps * np.eye(3), cov[..., None])[..., 0]; b = mp - sum(a[..., i] * m[i] for i in range(3))
    return sum(f(a[..., i]) * I[..., i] for i in range(3)) + f(b)


def cut(rgb, d, spec, eps):
    h, w = d.shape; loose = shape(spec['LOOSE'], w, h); back = fill(d, loose); back = np.where(loose, gaussian_filter(back, w * .01), back)
    hard = np.clip((d - back - eps * .5) / (eps * .7), 0, 1) * loose
    if 'CORE' in spec:  # they touch the wall or the floor: grow out from what is surely them until the photo or the depth has an edge
        g = lambda v: np.hypot(sobel(v, 0), sobel(v, 1)); e = np.max([g(gaussian_filter(rgb[..., i], .8)) for i in range(3)], 0) * spec.get('color', 1) + g(gaussian_filter(d, .8)) * 9
        mark = np.zeros((h, w), np.int16); mark[~loose] = 1; mark[shape(spec['CORE'], w, h)] = 2
        hard = (watershed_ift((np.clip(e / 2.5, 0, 1) * 65535).astype(np.uint16), mark) == 2).astype(np.float32); hard = (gaussian_filter(hard, 1.2) > .5).astype(np.float32)
    if 'ADD' in spec: hard = np.maximum(hard, shape(spec['ADD'], w, h))  # somebody right up against the drapes
    r = max(3, round(w * .008)); soft = guided(rgb, hard, r, 1e-4); edge = binary_dilation(hard > .5, iterations=r) & ~binary_erosion(hard > .5, iterations=r, border_value=1)
    m = np.where(edge, np.clip((soft - .08) / .84, 0, 1), hard > .5)
    return m.astype(np.float32), back


def whole(rgb, flowers, kept):
    """The ball, from what people.py found: the flowers and the back row, then the front row. From the shoulders down everything is
    solid. There may be a bit of cloth between two people there, and it moves with them, but no hole can ever open in anybody."""
    h, w = flowers.shape; z = np.load(kept); x, y = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); r = max(3, round(w * .004))
    side = np.maximum(np.clip((.13 - x) / .012, 0, 1), np.clip((x - .795) / .012, 0, 1)); edge = np.maximum(np.clip((.11 - x) / .012, 0, 1), np.clip((x - .89) / .012, 0, 1)); below = np.clip((y - (.455 - .03 * edge)) / .012, 0, 1)
    every = np.clip((small(z['everyone'].astype(np.float32), w, h) - .04) / .92, 0, 1); green = flowers * side
    deep = np.maximum.accumulate(np.maximum(every, green * (green > .5)), 0); back = np.maximum(np.maximum(every, green), deep * below)
    hard = np.zeros((h, w), bool)
    for n in z.files:
        if n != 'everyone': hard |= small(z[n].astype(np.float32), w, h) > .5
    hard |= shape([[(.522, .83), (.556, .83), (.572, 1), (.518, 1)], [(.8, .78), (.868, .78), (.872, 1), (.783, 1), (.79, .85)]], w, h)  # a shoe and the slit it shows through, and black cloth on black cloth
    foot = round(h * .972); hard[foot:] = hard[foot]
    hard = binary_fill_holes(binary_closing(np.pad(hard, 12), iterations=5)[12:-12, 12:-12])
    soft = guided(rgb, hard.astype(np.float32), r, 2e-5); near = gaussian_filter(hard.astype(np.float32), 1.1); edge = binary_dilation(hard, iterations=r) & ~binary_erosion(hard, iterations=2, border_value=1)
    front = np.where(edge, np.clip((np.where(hard, np.maximum(soft, near), np.minimum(soft, near * 1.6 + .25)) - .06) / .88, 0, 1), hard); front = np.where(y > .985, np.maximum(front, hard), front)
    return [np.maximum(back, front).astype(np.float32), front.astype(np.float32)]


def drapes(rgb, hole):
    """The gold cloth behind everybody: each fold carries straight on down from the last of it that can be seen. The blue letters are not cloth."""
    h, w = hole.shape; blue = binary_dilation((rgb[..., 2] > rgb[..., 0] * .92) & (np.arange(h)[:, None] < h * .42), iterations=max(3, round(w * .004))); soft = fill(rgb, hole); cloth = fill(rgb, blue | hole); out = rgb.copy()
    clean = np.where((blue | hole)[..., None], cloth, rgb); clean = np.stack([gaussian_filter(clean[..., i], (w * .006, w * .0012)) for i in range(3)], -1); flower = binary_dilation(gaussian_filter((rgb[..., 2] > rgb[..., 0] * 1.02).astype(np.float32), 2) > .35, iterations=round(w * .006)); clean = np.where(flower[..., None], cloth, clean)
    for x in range(w):
        bad = np.where(hole[:, x])[0]
        if not len(bad): continue
        top = max(0, bad[0] - round(w * .006)); y = np.arange(bad[0], h); t = np.clip((y - bad[0]) / (h * .5), 0, 1)[:, None]
        out[y, x] = np.where(hole[y, x][:, None], clean[top, x] * (1 - t * .45) + soft[y, x] * t * .45, rgb[y, x])
    q = np.stack([gaussian_filter(out[..., i], (w * .004, w * .0008)) for i in range(3)], -1); return np.where(hole[..., None], q, rgb)


def beside(rgb, hole):
    """What somebody behind looks like a little further in, where the front row hides them: their own edge, carried on across."""
    from scipy.ndimage import distance_transform_edt
    out = fill(rgb, hole); far, (iy, ix) = distance_transform_edt(hole, return_indices=True); near = np.stack([gaussian_filter(rgb[..., i] * ~hole, 2) / np.maximum(gaussian_filter((~hole).astype(np.float64), 2), 1e-3) for i in range(3)], -1)[iy, ix]
    t = np.clip(far / (rgb.shape[1] * .035), 0, 1)[..., None]; q = near * (1 - t) + out * t; q = np.stack([gaussian_filter(q[..., i], rgb.shape[1] * .0022) for i in range(3)], -1); return np.where(hole[..., None], q, rgb)


def gray(tiles, path, q):
    Image.fromarray((np.clip(np.concatenate(tiles, 0), 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=q, method=6)


def bump(near, cuts, far, bw, path):
    """Which way each surface faces, from the depth: each layer on its own, so the edge of a sleeve is not a cliff."""
    H, W = near.shape; bh = round(bw * H / W); x, y = np.meshgrid((np.arange(bw) + .5) / bw - .5, .5 - (np.arange(bh) + .5) / bh); aspect = W / H; got = None
    for i, f in enumerate(far):
        z = 1 / (.388 + .612 * gaussian_filter(small(f, bw, bh).astype(np.float64), [5, 3.6, 1.8][min(i, 2)])); P = np.stack([x * aspect * .4 * z, y * .4 * z, -z * [.6, .72, 1][min(i, 2)]], -1)
        n = np.cross(np.gradient(P, axis=1), -np.gradient(P, axis=0)); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        a = 1 if got is None else small(cuts[i - 1], bw, bh)[..., None]; got = n if got is None else got * (1 - a) + n * a
    got /= np.linalg.norm(got, axis=-1, keepdims=True); gray([got[..., 0] * .5 + .5, got[..., 1] * .5 + .5], path, 88); np.save(KEEP / 'bump.npy', got)


DOORS = ['01', '08', '07', '02', '10', '05', '03', '06']  # in the order they stand on the page


def doors():
    """The eight portraits of shot 3, side by side in one picture each: cut, far (room above, her below) and fill. Every cell is a
    2 by 3 doorway. A photo that is shorter than its door stands on the floor and the wall above it is carried on up."""
    out = OUT / 'doors'; out.mkdir(parents=True, exist_ok=True); cuts, fars, fills, info = [], [], [], []
    for n in DOORS:
        z = np.load(KEEP / f'shawnta-{n}.layers.npz'); m, (back, front), plate = z['cuts'][0], z['far'], z['plate']; h, w = m.shape; tall = round(w * 1.5); pad = max(0, tall - h)
        up = lambda a, v=None: np.concatenate([np.repeat(a[:1], pad, 0) if v is None else np.full((pad,) + a.shape[1:], v, a.dtype), a], 0)[-tall:]
        plate = up(plate); plate = np.stack([gaussian_filter(plate[..., i], 3) for i in range(3)], -1); cuts.append(small(up(m, 0), 304, 456)); fars.append(np.concatenate([small(up(back), 96, 144), small(up(front), 96, 144)], 0))
        fills.append(np.stack([small(plate[..., i], 80, 120) for i in range(3)], -1)); im = np.asarray(Image.open(ROOT / f'public/assets/photos/shawnta-{n}.webp').convert('RGB').resize((16, 24)), np.float32) / 255; info.append(((im ** 2.2).mean((0, 1)).round(3).tolist(), round(min(1, h / tall), 4)))
    gray([np.concatenate(cuts, 1)], out / 'cut.webp', 80); gray([np.concatenate(fars, 1)], out / 'far.webp', 88)
    Image.fromarray((np.clip(np.concatenate(fills, 1), 0, 1) * 255).astype(np.uint8)).save(out / 'fill.webp', quality=78, method=6)
    print('doors:', round(sum(f.stat().st_size for f in out.iterdir()) / 1024), 'KB'); print('  each photo: its light, and how much of its door it fills:', info)


def main(names):
    net = None; KEEP.mkdir(parents=True, exist_ok=True); total = 0
    for name in [n for n in names if n != 'doors'] or PHOTOS:
        spec = PHOTOS[name]; im = Image.open(ROOT / f'public/assets/photos/{name}.webp').convert('RGB'); kept = KEEP / f'{name}.npy'
        if kept.exists(): near = np.load(kept)
        else:
            net = net or network(); near = nearness(im, net); np.save(kept, near)
        W, H = im.size; w = spec.get('size', 456); h = round(w * H / W); rgb = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; d = small(near, w, h)
        layers = spec.get('layers') or [spec]; cuts = []; fars = []; taken = np.zeros((h, w), bool)
        for s in layers:
            m, _ = cut(rgb, d, s, s.get('eps', spec.get('eps', .06))); cuts.append(m)
        if spec.get('people'): cuts = whole(rgb, cuts[0], KEEP / f'{name}.people.npz')
        # each layer: its own nearness, running on past its edge. A layer in front of another takes its place there
        over = np.zeros((h, w), np.float32); far = []
        for m in cuts[::-1]:
            sure = (m > .9) & (over < .1) & ~binary_dilation(~(m > .5), iterations=2); far.append(fill(d, ~sure)); over = np.maximum(over, m)
        hidden = binary_fill_holes(binary_closing(binary_dilation(over > .04, iterations=spec.get('clear', max(2, round(w * .006)))), iterations=8) | (over > .04)); back = fill(d, hidden); far.append(np.where(hidden, gaussian_filter(back, w * .012), back)); far = far[::-1]
        out = (OUT if not name.startswith('shawnta') else KEEP / 'out') / name; out.mkdir(parents=True, exist_ok=True); fw = spec.get('far', 190); fh = round(fw * H / W)
        gray(cuts, out / 'cut.webp', 82); gray([small(f, fw, fh) for f in far], out / 'far.webp', 86)
        plate = drapes(rgb, hidden) if spec.get('people') else carry(rgb, hidden, spec['shelf']) if 'shelf' in spec else fill(rgb, hidden); plate = plate if spec.get('people') else np.where(hidden[..., None], np.stack([gaussian_filter(plate[..., i], w * (.003 if 'shelf' in spec else .012)) for i in range(3)], -1), plate)
        if spec.get('behind'):  # and what the back row looks like behind the front row
            m = binary_dilation(cuts[-1] > .04, iterations=11); q = beside(rgb, m); plate = np.concatenate([plate, q], 0)
        pw = 720 if spec.get('people') else 240 if W > H else 152; Image.fromarray((np.clip(plate, 0, 1) * 255).astype(np.uint8)).resize((pw, round(pw * plate.shape[0] / w)), Image.LANCZOS).save(out / 'fill.webp', quality=74, method=6)
        if 'bump' in spec: bump(near, cuts, far, spec['bump'], out / 'bump.webp')
        np.savez_compressed(KEEP / f'{name}.layers.npz', cuts=np.stack(cuts), far=np.stack(far), plate=plate[:h].astype(np.float32))
        kb = sum(f.stat().st_size for f in out.iterdir()) / 1024; total += kb; print(f'{name}: {len(cuts)} in front, {kb:.0f} KB', flush=True)
    print(f'{total:.0f} KB in all'); doors()


if __name__ == '__main__': main(sys.argv[1:])
