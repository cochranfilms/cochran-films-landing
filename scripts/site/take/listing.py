"""
Every size of the 6225 Waterton Way photos and floor plans, made from the full-size camera files.

    python3 scripts/site/take/listing.py "/path/to/RE Photos"

The camera files are 4000 to 6000 wide and about 350 MB together, so they do not live in this project. What comes out, in
public/assets/real-estate, all in plain sRGB so the color is the same everywhere:
  <name>-3000.jpg   what a photo opens to at full size. More than any screen shows of it
  <name>-1600.jpg   the same on phones, and while the camera is on its way in
  <name>.webp, <name>-900.webp, <name>-480.webp   for the page, for the page on phones, and for the small buttons
"""
import io
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageCms

OUT = Path(__file__).resolve().parents[3] / 'public/assets'
NAMES = {
    'interior-01': '01-', 'exterior-01': '08-', 'exterior-02': '09-', 'interior-03': '11-', 'detail-02': '15-', 'detail-03': '22-', 'gallery-01': '27-', 'interior-04': '31-',
    'gallery-02': '35-', 'detail-04': '37-', 'interior-05': '40-', 'gallery-03': '44-', 'exterior-03': '46-', 'exterior-04': '48-',
}
PLANS = {'blueprint-01': '01-2D', 'blueprint-02': '02-2D', 'blueprint-03': '03-2D'}


def make(job):
    name, src, plan = job; raw = Image.open(src); icc = raw.info.get('icc_profile'); raw = raw.convert('RGB'); im = raw; said = []
    if icc: im = ImageCms.profileToProfile(raw, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'), renderingIntent=1, outputMode='RGB')
    at = lambda w, i=im: i.resize((w, round(w * i.height / i.width)), Image.LANCZOS)

    def keep(i, file, **how): path = OUT / file; i.save(path, **how); said.append(f'{path.name} {path.stat().st_size // 1024}')
    if plan:
        for w, end, q in ((3000, '-3000', 86), (1200, '', 90), (480, '-480', 84)): keep(at(w), f'real-estate/{name}{end}.webp', quality=q, method=6)
    else:
        for w, q in ((3000, 87), (1600, 86)): keep(at(w), f'real-estate/{name}-{w}.jpg', quality=q, subsampling=0, optimize=True, progressive=True)
        for w, end, q in ((1200, '', 80), (900, '-900', 72), (480, '-480', 72)): keep(at(w), f'real-estate/{name}{end}.webp', quality=q, method=6)
    if name == 'exterior-02':  # the ground of the drive in. The rest of that set was painted from the camera's own numbers, so this one keeps them
        for w, end, q in ((2560, '', 74), (1600, '-m', 66)): keep(at(w, raw), f'take/town/photo{end}.webp', quality=q, method=6)
    return f'{name}: ' + ', '.join(said) + ' KB'


if __name__ == '__main__':
    files = sorted(p for p in Path(sys.argv[1]).iterdir() if p.suffix.lower() in ('.jpg', '.jpeg')); find = lambda start, plan: next(p for p in files if p.name.startswith(start) and ('Floor Plan' in p.name) == plan)
    jobs = [(n, find(s, False), False) for n, s in NAMES.items()] + [(n, find(s, True), True) for n, s in PLANS.items()]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(make, jobs): print(line, flush=True)
