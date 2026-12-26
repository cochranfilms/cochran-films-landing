"""
Turns a film into a block of time for shot 2 of The One Take (public/portfolio.html).

    python3 scripts/site/take/film.py            needs ffmpeg, numpy and Pillow

The promo becomes, in public/assets/take/film/:
  slices.webp   144 moments of the film, side by side, small: what the block is made of
  shape.webp    the same 144, but how much each spot moves or stands out: what stays frozen inside the glass
  left, right, top, bottom.webp   the outside of the block: that edge of every single frame, all 1,050 of them
  s/000.webp to s/143.webp        the same 144 moments, sharp, for the one the blade is resting on

Any clip put in reference/portfolio-clips/ becomes a block too. Name it after the film on the page, for example
ceven-in-30-seconds.mp4, and that film's sealed block shows its real sides. The list is written to scenes/take/clips.js.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
PROMO = ROOT / 'public/assets/video/cochran-films-promo-1080.mp4'
CLIPS = ROOT / 'reference/portfolio-clips'
OUT = ROOT / 'public/assets/take/film'
W, H, N, GRID = 192, 108, 144, 12


def frames(path, w, h):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


def soft(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum(); p = 3 * r
    for ax in (-2, -1):
        b = np.pad(a, [(0, 0)] * (a.ndim - 2) + [(p, p) if ax == -2 else (0, 0), (p, p) if ax == -1 else (0, 0)], mode='edge')
        a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, b)
    return a


def sheet(a):
    rows = [np.concatenate(a[i * GRID:(i + 1) * GRID], 1) for i in range(GRID)]
    return Image.fromarray(np.concatenate(rows, 0))


def sides(f, out, long):
    """Edge of every frame, laid next to each other. Time runs left to right."""
    out.mkdir(parents=True, exist_ok=True)
    e = 2  # a hair in from the edge, where a film is never black by accident
    for name, a in {'left': f[:, :, e], 'right': f[:, :, -1 - e], 'top': f[:, e], 'bottom': f[:, -1 - e]}.items():
        im = Image.fromarray(np.swapaxes(a, 0, 1))  # (place, time)
        im.resize((long, im.height), Image.LANCZOS).save(out / f'{name}.webp', quality=74, method=6)


def shape(f, pick):
    """What to keep of each moment inside the glass: what moves, and what stands apart from the ground behind it."""
    out = []
    for i in pick:
        a = f[i].astype(np.float32) / 255
        move = np.zeros((H, W), np.float32)
        for j in (max(0, i - 4), min(len(f) - 1, i + 4)):
            d = np.abs(f[j].astype(np.float32) / 255 - a).max(-1)
            if d.mean() < 0.2: move = np.maximum(move, d)  # a cut is not movement
        ground = np.median(a.reshape(-1, 3), 0)
        apart = np.abs(a - ground).max(-1); color = a.max(-1) - a.min(-1)
        out.append(np.clip(move * 1.7 + np.clip(apart - 0.16, 0, 1) * 0.55 + color * 0.35 - 0.06, 0, 1))
    return (soft(np.stack(out), 1) * 255).astype(np.uint8)


def main():
    f = frames(PROMO, W, H); n = len(f); pick = [int((i + 0.5) * n / N) for i in range(N)]
    (OUT / 's').mkdir(parents=True, exist_ok=True)
    sheet(f[pick]).save(OUT / 'slices.webp', quality=66, method=6)
    sheet(shape(f, pick)).save(OUT / 'shape.webp', quality=40, method=6)
    big = frames(PROMO, 384, 216); sides(big, OUT, 1050)
    sel = '+'.join(f'eq(n,{i})' for i in pick)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(PROMO), '-vf', f"select='{sel}',scale=720:405:flags=lanczos", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    for i, a in enumerate(np.frombuffer(raw, np.uint8).reshape(-1, 405, 720, 3)): Image.fromarray(a).save(OUT / f's/{i:03d}.webp', quality=74, method=4)
    page = (ROOT / 'public/portfolio.html').read_text(); page = page[page.index('id="portfolio-production"'):page.index('id="portfolio-shawnta"')]
    slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
    films = {slug(t): v for v, t in re.findall(r'data-film="([^"]+)" data-title="([^"]+)"', page)}
    found = {}
    for c in sorted(CLIPS.glob('*')) if CLIPS.exists() else []:
        if c.suffix.lower() not in ('.mp4', '.mov', '.webm', '.m4v'): continue
        key = slug(c.stem); sides(frames(c, 192, 108), OUT / 'clips' / key, 420)
        found[films.get(key) or next((v for v in films.values() if v == c.stem), key)] = f'/assets/take/film/clips/{key}/'
        print('clip', c.name, '->', 'the film on the page' if key in films else 'a block of its own')
    (ROOT / 'scripts/site/scenes/take/clips.js').write_text('/** Made by scripts/site/take/film.py from the clips in reference/portfolio-clips/. film id or name: where its sides are. */\n/** @type {Record<string, string>} */\nexport const CLIPS = ' + json.dumps(found, indent=2) + ';\n')
    for p in sorted(OUT.glob('*.webp')): print(p.name, p.stat().st_size // 1024, 'KB')
    print('sharp', sum(p.stat().st_size for p in (OUT / 's').glob('*.webp')) // 1024, 'KB in', len(list((OUT / 's').glob('*.webp'))))


if __name__ == '__main__': sys.exit(main())
