"""Draws the storyboard that lies on Flare's desk: six frames in pencil, the way one looks before a shoot."""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2600, 1850
R = np.random.default_rng(11)


def draw(path):
    im = Image.new('L', (W, H), 255)
    d = ImageDraw.Draw(im)

    def line(pts, w=4, tone=70, wob=2.2, twice=True):
        """A pencil never goes quite straight, and goes over it again."""
        pts = np.array(pts, dtype=float)
        for go in range(2 if twice else 1):
            out = []
            for a, b in zip(pts[:-1], pts[1:]):
                n = max(2, int(np.hypot(*(b - a)) / 14))
                t = np.linspace(0, 1, n, endpoint=False)[:, None]
                out.append(a + (b - a) * t)
            q = np.concatenate(out + [pts[-1:]])
            j = np.cumsum(R.normal(0, wob * 0.35, q.shape), 0)
            j -= np.linspace(0, 1, len(j))[:, None] * j[-1]
            q = q + j + R.normal(0, 1.2, 2)
            for i in range(len(q) - 1):
                d.line([tuple(q[i]), tuple(q[i + 1])], fill=int(np.clip(tone + R.normal(0, 14) + go * 18, 0, 230)), width=max(1, int(w - go)))

    def ring(x, y, rx, ry=None, a0=0, a1=2 * math.pi, **k):
        t = np.linspace(a0, a1, 40)
        line(np.stack([x + np.cos(t) * rx, y + np.sin(t) * (ry or rx)], 1), **k)

    def hatch(poly, gap=11, ang=-0.9, tone=140, w=3):
        """Shading: strokes side by side, kept inside a shape."""
        m = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
        m = np.asarray(m)
        p = np.array(poly)
        c, r = p.mean(0), np.hypot(*(p.max(0) - p.min(0))) / 2 + 20
        u, v = np.array([math.cos(ang), math.sin(ang)]), np.array([-math.sin(ang), math.cos(ang)])
        for s in np.arange(-r, r, gap):
            t = np.linspace(-r, r, int(r / 4))
            q = c + v * (s + R.normal(0, 1.6)) + u * t[:, None] + v * np.cumsum(R.normal(0, 0.25, len(t)))[:, None]
            tn = int(np.clip(tone + R.normal(0, 16), 60, 235))
            for a, b in zip(q[:-1], q[1:]):
                x, y = int(a[0]), int(a[1])
                if 0 <= x < W and 0 <= y < H and m[y, x]:
                    d.line([tuple(a), tuple(b)], fill=tn, width=w)

    fw, fh = 1040, 440
    boxes = [(170 + i * 1220, 120 + j * 560) for j in range(3) for i in range(2)]
    for n, (x, y) in enumerate(boxes):
        line([(x, y), (x + fw, y), (x + fw, y + fh), (x, y + fh), (x, y)], w=6, tone=55)
        for k in range(3):
            line([(x + 20, y + fh + 26 + k * 0), (x + 180 + R.integers(0, 200), y + fh + 28)], w=4, tone=120, twice=False) if k == 0 else None
        if n % 2 == 0:
            ax, ay = x + fw + 36, y + fh / 2
            line([(ax, ay), (ax + 96, ay)], w=5, tone=80)
            line([(ax + 70, ay - 20), (ax + 100, ay), (ax + 70, ay + 20)], w=5, tone=80)

    def flare(cx, cy, s):
        for i in range(9):
            a = i / 9 * 2 * math.pi
            p = [(cx + math.cos(a + o) * r * s, cy + math.sin(a + o) * r * s) for o, r in ((0, 1.0), (0.25, 1.62), (0.62, 1.78), (0.68, 1.08))]
            hatch(p, 9, a, 105)
            line(p, w=4, tone=60)
        ring(cx, cy, s, w=6)
        for k in (-1, 1):
            ring(cx + k * s * 0.32, cy - s * 0.2, s * 0.26, w=4)
            ring(cx + k * s * 0.32 + 4, cy - s * 0.18, s * 0.11, w=9, tone=30)
        ring(cx, cy + s * 0.12, s * 0.52, s * 0.5, 0.35, math.pi - 0.35, w=5)

    # The frame his finger is beside: him, arm up
    x, y = boxes[1]
    flare(x + 700, y + 190, 88)
    line([(x + 655, y + 316), (x + 640, y + 432)], w=5); line([(x + 750, y + 316), (x + 766, y + 432)], w=5)
    line([(x + 770, y + 330), (x + 860, y + 280), (x + 900, y + 210)], w=5)
    hatch([(x + 60, y + 90), (x + 380, y + 50), (x + 400, y + 400), (x + 70, y + 380)], 24, -1.2, 175)
    line([(x + 40, y + 400), (x + 620, y + 408)], w=4, tone=110)
    # A camera on sticks
    x, y = boxes[4]
    c = [(x + 380, y + 90), (x + 640, y + 90), (x + 640, y + 250), (x + 380, y + 250)]
    hatch(c, 10, -0.7, 110); line(c + c[:1], w=6)
    line([(x + 640, y + 130), (x + 740, y + 100), (x + 740, y + 240), (x + 640, y + 210)], w=5)
    ring(x + 440, y + 60, 44, w=5); ring(x + 560, y + 52, 54, w=5)
    for k in (-1, 0, 1):
        line([(x + 510, y + 250), (x + 510 + k * 150, y + 428)], w=6)
    hatch([(x + 30, y + 300), (x + 330, y + 320), (x + 330, y + 420), (x + 30, y + 420)], 20, 0.2, 180)
    # The board
    x, y = boxes[2]
    b = [(x + 330, y + 180), (x + 710, y + 170), (x + 716, y + 400), (x + 336, y + 408)]
    line(b + b[:1], w=6)
    for k, (yy, tilt) in enumerate(((132, 0), (60, -46))):
        q = [(x + 328, y + yy + 4), (x + 712, y + yy + tilt), (x + 712, y + yy + 42 + tilt), (x + 328, y + yy + 46)]
        line(q + q[:1], w=5)
        for s in range(5):
            u = s / 5 + 0.03
            f = lambda t, v: (x + 328 + 384 * t, y + yy + (4 + tilt * t) * 1 + v)
            hatch([f(u, 2), f(u + 0.1, 2), f(u + 0.06, 40), f(u - 0.03, 40)], 5, -1.1, 60)
    for k in (0, 1, 2):
        line([(x + 370, y + 236 + k * 52), (x + 560 + 40 * k, y + 232 + k * 52)], w=5, tone=110)
    # A lens
    x, y = boxes[3]
    for r, w in ((168, 7), (140, 4), (112, 5), (78, 4), (40, 8)):
        ring(x + 520, y + 220, r, w=w)
    hatch([(x + 520 + math.cos(t) * 160, y + 220 + math.sin(t) * 160) for t in np.linspace(0.3, 2.5, 14)] + [(x + 520 + math.cos(t) * 82, y + 220 + math.sin(t) * 82) for t in np.linspace(2.5, 0.3, 14)], 9, 0.6, 115)
    line([(x + 430, y + 150), (x + 480, y + 120)], w=8, tone=150)
    # The hills at sundown
    x, y = boxes[0]
    ring(x + 720, y + 130, 52, w=5)
    m1 = [(x + 14, y + 350), (x + 190, y + 210), (x + 300, y + 270), (x + 470, y + 130), (x + 650, y + 290), (x + 800, y + 220), (x + 1026, y + 340)]
    line(m1, w=6)
    hatch([(x + 470, y + 134), (x + 650, y + 290), (x + 560, y + 400), (x + 430, y + 320)], 10, 1.0, 115)
    hatch([(x + 190, y + 214), (x + 300, y + 270), (x + 270, y + 400), (x + 170, y + 340)], 10, 1.0, 130)
    hatch([(x + 20, y + 380), (x + 1020, y + 372), (x + 1020, y + 430), (x + 20, y + 430)], 16, 0.05, 150)
    # Premiere night: a screen, and the backs of heads
    x, y = boxes[5]
    s = [(x + 220, y + 50), (x + 820, y + 50), (x + 820, y + 270), (x + 220, y + 270)]
    line(s + s[:1], w=6)
    line([(x + 485, y + 110), (x + 485, y + 212), (x + 575, y + 160), (x + 485, y + 110)], w=6)
    for k in range(7):
        q = [(x + 110 + k * 138 + math.cos(t) * 46, y + 392 + math.sin(t) * 56) for t in np.linspace(math.pi, 2 * math.pi, 16)]
        hatch(q, 7, -0.8, 90); line(q, w=5)

    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.9)), dtype=float) / 255
    # Lead catches on the tooth of the paper
    tooth = np.asarray(Image.fromarray((R.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)), dtype=float) / 255
    tooth = (tooth - tooth.min()) / np.ptp(tooth)
    ink = np.clip((1 - a) * (0.80 + 0.85 * tooth), 0, 1)
    page = np.array([233, 227, 216], dtype=float) * (0.985 + 0.02 * tooth[..., None])
    Image.fromarray(np.clip(page * (1 - ink[..., None]) + np.array([36, 34, 38]) * ink[..., None], 0, 255).astype(np.uint8)).save(path)


if __name__ == '__main__':
    draw(sys.argv[1])
