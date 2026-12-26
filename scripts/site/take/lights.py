"""
The color each website throws on the drive in, read from its picture again. Run it after sites.mjs has taken new ones:
python3 scripts/site/take/lights.py
"""
import re
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]


def light(name):  # the same sum as in town.py: what the whole picture adds up to
    c = (np.asarray(Image.open(ROOT / f'public/assets/sites/{name}.webp').convert('RGB').resize((144, 82), 1)).astype(float) / 255) ** 2.2
    return [round(float(v), 3) for v in c.reshape(-1, 3).mean(0)]


if __name__ == '__main__':
    for kind in ('wide', 'tall'):
        f = ROOT / f'scripts/site/scenes/take/town-{kind}.js'
        f.write_text(re.sub(r'("name": "([a-z-]+)", "light": )\[[^\]]*\]', lambda m: m[1] + str(light(m[2])), f.read_text()))
    print({n: light(n) for n in re.findall(r'"name": "([a-z-]+)"', f.read_text())})
