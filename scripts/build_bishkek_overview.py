"""Generate the lightweight 300 km overview from Mapterhorn elevation tiles."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import tempfile

import numpy as np
import build_bishkek_dem as source

BOUNDS = (70.74, 40.12, 78.40, 45.63)
SIZE = 97

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path(tempfile.gettempdir())/'bishkek-overview-cache')
    args = parser.parse_args()
    source.CACHE = args.cache
    source.CACHE.mkdir(parents=True, exist_ok=True)
    source.ZOOM = 7
    source.WORLD_PIXELS = source.SOURCE_SIZE * 2**source.ZOOM
    w,s,e,n = BOUNDS
    xs = source.pixel_x(np.linspace(w,e,SIZE))
    ys = source.pixel_y(np.linspace(n,s,SIZE))
    npx = source.SOURCE_SIZE
    x0,y0 = int(xs.min())//npx, int(ys.min())//npx
    x1,y1 = (int(xs.max())+1)//npx, (int(ys.max())+1)//npx
    tiles, records = {}, []
    with ThreadPoolExecutor(4) as pool:
        for x,y,z,record in pool.map(source.retrieve,((x,y) for y in range(y0,y1+1) for x in range(x0,x1+1))):
            tiles[x,y] = z
            records.append(record)
    def at(x,y):
        return tiles[x//npx,y//npx][y%npx,x%npx]
    values = []
    for y in ys:
        for x in xs:
            i,j = int(x),int(y)
            a,b = x-i,y-j
            values.append(round((1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1))))
    assert 0 < min(values) < 800 and 4500 < max(values) < 8000, (min(values),max(values))
    clat,clon = source.CENTER['lat'],source.CENTER['lon']
    edges = [(lat,lon) for lon in (w,e) for lat in np.linspace(s,n,1001)]
    edges += [(lat,lon) for lat in (s,n) for lon in np.linspace(w,e,1001)]
    assert min(source.angular_distance(clat,clon,lat,lon) for lat,lon in edges) > 300
    overview = dict(bounds=BOUNDS, radiusKm=300, center=source.CENTER,
                    columns=SIZE, rows=SIZE, elevation=values, source=records)
    destination = Path(__file__).resolve().parents[1]/'data/terrain/overview-300.json'
    destination.write_text(json.dumps(overview,separators=(',',':'))+'\n')
    print(f'{len(tiles)} source tiles; overview range {min(values)}–{max(values)} m; {destination.stat().st_size} bytes')
if __name__ == '__main__':
    main()
