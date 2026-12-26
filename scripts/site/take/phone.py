"""
Phone copies of the heaviest photos on the portfolio, and of the film stack in shot 2, so a phone reads the whole page for under
4 MB. The pictures are the same, only smaller. Run it again after changing one of them: python3 scripts/site/take/phone.py
"""
from pathlib import Path
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[3] / 'public'
# file, how wide the phone copy is, quality
PHOTOS = [
    ('photos/inaugural-ball', 1400, 76), ('photos/event-community', 900, 72), ('photos/event-interview', 900, 74), ('photos/dj-popo', 900, 74),
    ('real-estate/exterior-01', 900, 70), ('real-estate/exterior-03', 900, 70), ('real-estate/exterior-04', 900, 70), ('real-estate/interior-01', 900, 70), ('real-estate/interior-03', 900, 70),
    ('films/A39qIgHyTUc', 800, 72),
]

if __name__ == '__main__':
    for name, wide, q in PHOTOS:
        src = PUBLIC / 'assets' / f'{name}.webp'; im = Image.open(src).convert('RGB'); out = src.with_name(f'{src.stem}-{wide}.webp')
        im.resize((wide, round(im.height * wide / im.width)), Image.LANCZOS).save(out, quality=q, method=6); print(out.name, src.stat().st_size // 1024, 'to', out.stat().st_size // 1024, 'KB')
    for name in ('slices', 'shape'):  # a phone's block is 128 by 72 anyway
        src = PUBLIC / 'assets/take/film' / f'{name}.webp'; im = Image.open(src); out = src.with_name(f'{name}-m.webp')
        im.resize((1536, 864), Image.LANCZOS).save(out, quality=66 if name == 'slices' else 60, method=6); print(out.name, src.stat().st_size // 1024, 'to', out.stat().st_size // 1024, 'KB')
    src = PUBLIC / 'assets/real-estate/waterton-reel-poster.jpg'; out = src.with_suffix('.webp'); im = Image.open(src); print(im.size); im.convert('RGB').save(out, quality=74, method=6); print(out.name, src.stat().st_size // 1024, 'to', out.stat().st_size // 1024, 'KB')
