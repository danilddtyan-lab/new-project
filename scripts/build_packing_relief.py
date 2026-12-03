"""Resample the atlas's existing local DEM for the homepage (offline; Pillow is optional)."""

from functools import lru_cache
import json
from pathlib import Path
import math

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'data/terrain/bishkek-detail'
OUTPUT = ROOT / 'data/terrain/home-foothills.json'
# About 50 km square: Bishkek north, Ala-Archa and Chunkurchak south.
BOUNDS = (74.30, 42.46, 74.92, 42.91)
SIZE = 57
LABELS = (
    (74.5698, 42.8746, 'Бишкек', 'Bishkek'),
    (74.61638, 42.8032, 'Ортосайские холмы', 'Orto-Sai hills'),
    (74.61634, 42.64402, 'Чункурчак', 'Chunkurchak'),
    (74.484558, 42.547516, 'Ала-Арча', 'Ala-Archa'),
)


def make_grid():
    """Only sample the red/green u16 metre encoding documented by the atlas."""
    from PIL import Image

    meta = json.loads((ATLAS / 'metadata.json').read_text(encoding='utf-8'))
    if meta['encoding'] != 'rgb-u16be-metres':
        raise ValueError('Unexpected atlas DEM encoding')
    w, s, e, n = meta['bounds']
    left, bottom, right, top = BOUNDS
    if not (w <= left < right <= e and s <= bottom < top <= n):
        raise ValueError('Homepage extent falls outside the atlas')
    size = meta['tileSize']

    @lru_cache(maxsize=10)
    def tile(row, column):
        with Image.open(ATLAS / meta['tilePath'].format(row=row, col=column)) as source:
            return source.convert('RGB')

    def at(x, y):
        r, g, _ = tile(y // size, x // size).getpixel((x % size, y % size))
        return 256 * r + g

    def sample(lon, lat):
        px = (lon - w) / (e - w) * (meta['width'] - 1)
        py = (n - lat) / (n - s) * (meta['height'] - 1)
        x, y = math.floor(px), math.floor(py)
        xx, yy = min(x + 1, meta['width'] - 1), min(y + 1, meta['height'] - 1)
        dx, dy = px - x, py - y
        return round(at(x, y) * (1-dx) * (1-dy) + at(xx, y) * dx * (1-dy)
                     + at(x, yy) * (1-dx) * dy + at(xx, yy) * dx * dy)

    values = [
        sample(left + (right-left) * x / (SIZE-1), top - (top-bottom) * y / (SIZE-1))
        for y in range(SIZE) for x in range(SIZE)
    ]
    if not all(meta['minMetres'] <= value <= meta['maxMetres'] for value in values):
        raise ValueError('Homepage contains invalid DEM samples')
    credit = meta['source']
    return {
        'columns': SIZE, 'rows': SIZE, 'bounds': BOUNDS, 'elevation': values,
        'places': LABELS,
        'source': 'data/terrain/bishkek-detail/metadata.json',
        'attribution': credit['attribution'],
        'liabilityNotice': credit['liabilityNotice'],
        'licenseUrl': credit['licenseUrl'],
    }


if __name__ == '__main__':
    OUTPUT.write_text(json.dumps(make_grid(), ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
