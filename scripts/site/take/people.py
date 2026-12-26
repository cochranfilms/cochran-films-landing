"""
Finds everyone in the photo of the Mayor's Inaugural Ball, for depth.py. Nobody may lose a sleeve, a strap or a hand.

    python3 scripts/site/take/people.py     then     python3 scripts/site/take/depth.py inaugural-ball

Two open models, both free for commercial use, from the list at github.com/danielgatis/rembg/releases (v0.0.0). Put them in
reference/models:
  birefnet_portrait.onnx              BiRefNet-portrait-epoch_150.onnx (MIT): all of the people against the drapes, hair and all
  sam_encoder.onnx, sam_decoder.onnx  sam_vit_b_01ec64 (Apache 2.0): each person in the front row, from a few points by hand
"""
import sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; MODELS = ROOT / 'reference/models'; OUT = MODELS / 'depth/inaugural-ball.people.npz'
# In a 1500 by 845 view of the photo: points on them, points that are somebody else, and a box around them
FRONT = {
    'left': dict(on=[(312, 345), (262, 430), (270, 560), (265, 720), (325, 592), (290, 300)], off=[(250, 340), (400, 450), (340, 470), (200, 450), (410, 320), (395, 390), (330, 540)], box=(195, 278, 350, 845)),
    'fur': dict(on=[(398, 400), (340, 470), (380, 540), (440, 470), (390, 640), (400, 760), (400, 360)], off=[(312, 345), (410, 300), (520, 420), (270, 560), (450, 400), (500, 350)], box=(286, 342, 478, 845)),
    'silver': dict(on=[(550, 400), (505, 400), (490, 540), (540, 560), (540, 740), (515, 690), (560, 500), (585, 580)], off=[(530, 330), (640, 430), (430, 470), (480, 420), (665, 600), (605, 600)], box=(456, 342, 602, 845)),
    'sparkle': dict(on=[(840, 390), (790, 470), (830, 560), (840, 700), (765, 640), (870, 470), (815, 375), (775, 655)], off=[(765, 345), (740, 460), (870, 310), (935, 370), (920, 500), (735, 600), (740, 740)], box=(745, 340, 908, 845)),
    'yellow': dict(on=[(930, 370), (935, 430), (940, 600), (940, 760), (1012, 520), (985, 645), (985, 415), (990, 515), (915, 335), (960, 335)], off=[(840, 390), (870, 300), (1025, 355), (1060, 500), (850, 520), (1120, 500), (1050, 650)], box=(884, 300, 1034, 845)),
    'right': dict(on=[(1228, 365), (1240, 520), (1250, 700), (1318, 480), (1300, 640), (1215, 330), (1270, 380), (1235, 440)], off=[(1130, 330), (1130, 480), (1180, 480), (1170, 600), (1370, 470), (1350, 620)], box=(1172, 303, 1348, 845)),
}


def session(name):
    o = ort.SessionOptions(); o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False
    return ort.InferenceSession(str(MODELS / name), o, providers=['CPUExecutionProvider'])


def everyone(im):
    s = session('birefnet_portrait.onnx'); a = np.asarray(im.resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    a = ((a - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32).transpose(2, 0, 1)[None]
    y = s.run(None, {s.get_inputs()[0].name: a})[-1][0, 0]; y = 1 / (1 + np.exp(-y)) if y.min() < -.01 or y.max() > 1.01 else y
    return np.asarray(Image.fromarray(y.astype(np.float32)).resize(im.size, Image.BICUBIC)).clip(0, 1)


def front(im):
    e = session('sam_encoder.onnx'); d = session('sam_decoder.onnx'); W, H = im.size; k = W / 1500; CW, CH = 843, 563; s = 1024 / CW; out = {}

    def part(p, b, x0, y0):  # this copy of the model wants pictures 1024 by 684
        a = np.asarray(im.crop((x0, y0, x0 + CW, y0 + CH)).resize((1024, 684), Image.LANCZOS), np.float32); feat = e.run(None, {e.get_inputs()[0].name: a})[0]
        inside = lambda x, y: x0 + 8 < x < x0 + CW - 8 and y0 + 8 < y < y0 + CH - 8
        pts = [(x * k, y * k, v) for v, n in ((1, 'on'), (0, 'off')) for x, y in p[n] if inside(x * k, y * k)] + [(max(b[0], x0), max(b[1], y0), 2), (min(b[2], x0 + CW), min(b[3], y0 + CH), 3)]
        co = np.array([[(x - x0) * s, (y - y0) * s] for x, y, _ in pts], np.float32)[None]; la = np.array([v for *_, v in pts], np.float32)[None]; low = np.zeros((1, 1, 256, 256), np.float32); has = np.zeros(1, np.float32)
        for _ in range(3):
            m, iou, lo = d.run(None, {'image_embeddings': feat, 'point_coords': co, 'point_labels': la, 'mask_input': low, 'has_mask_input': has, 'orig_im_size': np.array([684, 1024], np.float32)})
            j = int(iou[0].argmax()); low = lo[:, j:j + 1]; has = np.ones(1, np.float32)
        return np.asarray(Image.fromarray(m[0, j]).resize((CW, CH), Image.BICUBIC))

    for n, p in FRONT.items():  # once from the waist up and once from the waist down
        b = [v * k for v in p['box']]; x0 = int(np.clip((b[0] + b[2]) / 2 - CW / 2, 0, W - CW)); y1 = int(max(0, b[1] - 50)); y2 = H - CH
        top, low = part(p, b, x0, y1), part(p, b, x0, y2); full = np.full((H, W), -20, np.float32); full[y1:y1 + CH, x0:x0 + CW] = top
        t = np.clip((np.arange(y2, y1 + CH) - y2 - 20) / max(1, y1 + CH - y2 - 40), 0, 1)[:, None]; both = full[y2:y1 + CH, x0:x0 + CW] * (1 - t) + low[:y1 + CH - y2] * t
        full[y2:, x0:x0 + CW] = low; full[y2:y1 + CH, x0:x0 + CW] = both; out[n] = full > 0; print(n, flush=True)
    return out


if __name__ == '__main__':
    photo = Image.open(ROOT / 'public/assets/photos/inaugural-ball.webp').convert('RGB'); OUT.parent.mkdir(parents=True, exist_ok=True)
    who = front(photo); np.savez_compressed(OUT, everyone=everyone(photo).astype(np.float16), **who); print(OUT)
