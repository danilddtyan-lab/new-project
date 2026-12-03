"""Derive the atlas's small fallback images and Kegety contours from terrain data."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path

import contourpy
import numpy as np
from PIL import Image

import build_bishkek_dem as source

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data/terrain/atlas'
BOUNDS = (74.995, 42.407, 75.155, 42.567)
LEVELS = (300, 1200, 1900, 2400, 3000, 3650, 4300, 4900)
COLORS = ('#b4caa4', '#becda7', '#d0d1a9', '#dfd1aa',
          '#caba9b', '#b9b1a3', '#e1ded4', '#f3f3ec')


def sample_kegety():
    """Read a small tile patch at z11 and sample it on a regular Mercator grid."""
    source.ZOOM = 11
    source.WORLD_PIXELS = source.SOURCE_SIZE * 2**source.ZOOM
    source.CACHE.mkdir(parents=True, exist_ok=True)
    west, south, east, north = BOUNDS
    width, height = 480, 650
    xs = np.linspace(source.pixel_x(west), source.pixel_x(east), width)
    ys = np.linspace(source.pixel_y(north), source.pixel_y(south), height)
    size = source.SOURCE_SIZE
    left, right = int(xs[0]) // size, (int(xs[-1]) + 1) // size
    top, bottom = int(ys[0]) // size, (int(ys[-1]) + 1) // size
    mosaic = np.empty(((bottom-top+1)*size, (right-left+1)*size), dtype=np.float32)
    coords = [(x, y) for y in range(top, bottom+1) for x in range(left, right+1)]
    tiles = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for x, y, values, record in pool.map(source.retrieve, coords):
            col, row = (x-left)*size, (y-top)*size
            mosaic[row:row+size, col:col+size] = values
            tiles.append(record)
    xx, yy = xs-left*size, ys-top*size
    ix, iy = xx.astype(int), yy.astype(int)
    fx, fy = (xx-ix)[None, :], (yy-iy)[:, None]
    near = mosaic[iy[:, None], ix]*(1-fx) + mosaic[iy[:, None], ix+1]*fx
    far = mosaic[iy[:, None]+1, ix]*(1-fx) + mosaic[iy[:, None]+1, ix+1]*fx
    heights = near*(1-fy) + far*fy
    lons = (xs+.5)*360/source.WORLD_PIXELS-180
    lats = np.degrees(np.arctan(np.sinh(np.pi*(1-2*(ys+.5)/source.WORLD_PIXELS))))
    return heights, lons, lats, tiles


def relief(heights, width, height, metres_per_sample):
    """Color the surface by elevation and add a restrained northwest light."""
    rgb = [[int(color[i:i+2], 16) for i in (1, 3, 5)] for color in COLORS]
    dye = np.stack([np.interp(heights, LEVELS, channel) for channel in zip(*rgb)], axis=-1)
    dy, dx = np.gradient(heights, *metres_per_sample)
    diffuse = (.76 + .46*(dx+dy)) / np.sqrt(1+dx*dx+dy*dy)
    image = (dye*np.clip(.70+.32*diffuse[..., None], .65, 1.06)).clip(0, 255)
    return Image.fromarray(image.astype(np.uint8)).resize((width, height), Image.Resampling.LANCZOS)


def simplified(line, tolerance=.00015):
    """Keep the corners that change a contour by roughly fifteen metres."""
    keep = {0, len(line)-1}
    stack = [(0, len(line)-1)]
    while stack:
        start, end = stack.pop()
        if end-start<2:
            continue
        span = line[end]-line[start]
        rel = line[start+1:end]-line[start]
        scale = span @ span
        fraction = np.clip(rel @ span / scale, 0, 1) if scale else 0
        d2 = np.sum((rel-np.reshape(fraction, (-1, 1))*span)**2, axis=1)
        i = int(np.argmax(d2))
        if d2[i]>tolerance**2:
            split = start+1+i
            keep.add(split)
            stack.extend(((start, split), (split, end)))
    return np.round(line[sorted(keep)], 5).tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    source.CACHE = args.cache
    OUTPUT.mkdir(parents=True, exist_ok=True)
    overview = json.loads((OUTPUT.parent / 'overview-300.json').read_text())
    overview_grid = np.asarray(overview['elevation']).reshape(overview['rows'], overview['columns'])
    relief(overview_grid, 720, 710, (6400, 6400)).save(OUTPUT / 'overview.webp', quality=84)
    heights, lons, lats, tiles = sample_kegety()
    relief(heights, 480, 650, (27, 27)).save(OUTPUT / 'kegety.webp', quality=86)

    contours = contourpy.contour_generator(x=lons, y=lats, z=heights)
    features = []
    for level in range(1800, 4401, 100):
        for line in contours.lines(level):
            if len(line)<18:
                continue
            coordinates = simplified(line)
            if len(coordinates)<3:
                continue
            features.append({
                'type': 'Feature', 'properties': {'metres': level, 'major': level % 400 == 0},
                'geometry': {'type': 'LineString', 'coordinates': coordinates},
            })
    (OUTPUT / 'kegety-contours.geojson').write_text(
        json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':'))+'\n')
    (OUTPUT / 'kegety-source.json').write_text(
        json.dumps({'bounds': BOUNDS, 'tiles': tiles, 'credit': source.CREDIT,
                    'liability': source.LIABILITY, 'licence': source.DATA_LICENSE},
                   ensure_ascii=False, indent=2)+'\n')
    print(len(features), 'contour lines from', len(tiles), 'source tiles')


if __name__ == '__main__':
    main()
