"""Create small Veloburo-relief meshes from open Mapterhorn Terrarium tiles.

Run manually with Python and Pillow. The browser uses only committed JSON.
"""
from functools import lru_cache
from io import BytesIO
from math import asinh, pi, radians, tan
from pathlib import Path
from urllib.request import Request, urlopen
from PIL import Image
import json

ROOT = Path(__file__).resolve().parents[1]
COLUMNS, ROWS, TILE_SIZE, Z = 49, 37, 512, 10
AREAS = {
    'bishkek': [74.29, 42.49, 74.96, 42.94],
    'chuy': [74.46, 42.58, 75.43, 42.96],
    'suusamyr': [73.62, 41.93, 74.33, 42.34],
}

@lru_cache
def tile(x, y):
    url = f'https://tiles.mapterhorn.com/{Z}/{x}/{y}.webp'
    with urlopen(Request(url, headers={'User-Agent': 'Veloburo terrain editor'}), timeout=12) as response:
        data = response.read(1_000_000)
    image = Image.open(BytesIO(data)).convert('RGB')
    if image.size != (TILE_SIZE, TILE_SIZE):
        raise ValueError(f'Invalid tile shape: {url}')
    return image

def elevation(lon, lat):
    n = (2**Z)*TILE_SIZE
    x = int((lon+180)/360*n)
    y = int((1-asinh(tan(radians(lat)))/pi)/2*n)
    red, green, blue = tile(x//TILE_SIZE,y//TILE_SIZE).getpixel((x%TILE_SIZE,y%TILE_SIZE))
    return round(red*256 + green + blue/256 - 32768)

def main():
    dest = ROOT / 'data/terrain'
    dest.mkdir(parents=True, exist_ok=True)
    for name, bounds in AREAS.items():
        west,south,east,north = bounds
        points = [elevation(west+(east-west)*x/(COLUMNS-1),north-(north-south)*y/(ROWS-1))
                  for y in range(ROWS) for x in range(COLUMNS)]
        if not 0 < min(points) < max(points) < 8000:
            raise ValueError(f'Invalid terrain elevations for {name}')
        (dest / f'{name}.json').write_text(json.dumps({
            'bounds':bounds,'columns':COLUMNS,'rows':ROWS,'elevation':points,
            'attribution':'https://mapterhorn.com/attribution/'
        }, separators=(',',':'))+'\n', encoding='utf-8')
        print(name, len(points), min(points), max(points), flush=True)

if __name__ == '__main__':
    main()
