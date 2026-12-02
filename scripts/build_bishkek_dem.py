#!/usr/bin/env python3
"""Build a shareable Bishkek DEM (Python 3.10+, NumPy, Pillow, curl).

This script retrieves only the required small area at z=9, caches the
original Mapterhorn tiles locally, and outputs a static grid. The source
cache is not needed in production. Pin the source hashes in the generated
metadata or retain the source tiles to reproduce this exact revision.
"""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
from datetime import datetime, timezone

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".source-cache"
OUTPUT = ROOT / "tiles"
CENTER = {"lat": 42.8746, "lon": 74.5698}
BOUNDS = (73.20, 41.91, 75.94, 43.84)
WIDTH = HEIGHT = 1536
TILE_SIZE = 192
COLS = WIDTH // TILE_SIZE
ROWS = HEIGHT // TILE_SIZE
SOURCE_SIZE = 512
ZOOM = 9
WORLD_PIXELS = SOURCE_SIZE * 2**ZOOM
SOURCE_TILE = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"
CREDIT = ("Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and "
          "© Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS "
          "by the European Union and ESA; all rights reserved.")
SOURCE_ATTRIBUTION = "https://mapterhorn.com/attribution/"
LIABILITY = ("The organisations in charge of the Copernicus programme by law or by delegation "
             "do not incur any liability for any use of the Copernicus WorldDEM-30.")
DATA_LICENSE = "https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf"


def pixel_x(lon):
    return (lon + 180) / 360 * WORLD_PIXELS - 0.5


def pixel_y(lat):
    return (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * WORLD_PIXELS - 0.5


def retrieve(xy):
    x, y = xy
    url = SOURCE_TILE.format(z=ZOOM, x=x, y=y)
    path = CACHE / f"{ZOOM}-{x}-{y}.webp"
    if path.exists():
        content = path.read_bytes()
    else:
        content = subprocess.check_output(
            ["curl", "-fLsS", "--retry", "2", "--retry-delay", "2",
             "--max-time", "18", url])
        with Image.open(io.BytesIO(content)) as im:
            assert im.size == (SOURCE_SIZE, SOURCE_SIZE)
        path.write_bytes(content)
    with Image.open(io.BytesIO(content)) as im:
        pixels = np.asarray(im.convert("RGB"), dtype=np.float32)
    dem = pixels[:, :, 0] * 256 + pixels[:, :, 1] + pixels[:, :, 2] / 256 - 32768
    return x, y, dem, {"x": x, "y": y, "z": ZOOM, "href": url,
                       "sha256": hashlib.sha256(content).hexdigest()}


def angular_distance(a_lat, a_lon, b_lat, b_lon):
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dlon = math.radians(b_lon - a_lon)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlon / 2) ** 2
    return 2 * 6371.0088 * math.asin(math.sqrt(h))


def main():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(exist_ok=True)
    west, south, east, north = BOUNDS
    xs = pixel_x(np.linspace(west, east, WIDTH))
    ys = pixel_y(np.linspace(north, south, HEIGHT))
    minx, miny = int(xs.min()) // SOURCE_SIZE, int(ys.min()) // SOURCE_SIZE
    maxx, maxy = (int(xs.max()) + 1) // SOURCE_SIZE, (int(ys.max()) + 1) // SOURCE_SIZE
    grid = np.empty(((maxy - miny + 1) * SOURCE_SIZE,
                     (maxx - minx + 1) * SOURCE_SIZE), dtype=np.float32)
    coords = [(x, y) for y in range(miny, maxy + 1) for x in range(minx, maxx + 1)]
    print(f"Fetching only {len(coords)} z{ZOOM} source tiles", flush=True)
    input_manifest = []
    with ThreadPoolExecutor(4) as executor:
        for x, y, values, record in executor.map(retrieve, coords):
            dx, dy = (x - minx) * SOURCE_SIZE, (y - miny) * SOURCE_SIZE
            grid[dy:dy + SOURCE_SIZE, dx:dx + SOURCE_SIZE] = values
            input_manifest.append(record)
    xs -= minx * SOURCE_SIZE
    ys -= miny * SOURCE_SIZE
    ix, iy = xs.astype(int), ys.astype(int)
    fx, fy = (xs - ix)[None, :], (ys - iy)[:, None]
    top = grid[iy[:, None], ix[None, :]] * (1 - fx) + grid[iy[:, None], ix[None, :] + 1] * fx
    bottom = grid[iy[:, None] + 1, ix[None, :]] * (1 - fx) + grid[iy[:, None] + 1, ix[None, :] + 1] * fx
    rounded = np.rint(top * (1 - fy) + bottom * fy)
    assert np.isfinite(rounded).all() and 0 <= rounded.min() < rounded.max() < 65536
    elevations = rounded.astype(np.uint16)

    max_png = total_png = 0
    for row in range(ROWS):
        for col in range(COLS):
            tile = elevations[row * TILE_SIZE:(row + 1) * TILE_SIZE, col * TILE_SIZE:(col + 1) * TILE_SIZE]
            rgb = np.zeros((TILE_SIZE, TILE_SIZE, 3), dtype=np.uint8)
            rgb[:, :, 0], rgb[:, :, 1] = tile >> 8, tile & 255
            out = OUTPUT / f"{row}-{col}.png"
            Image.fromarray(rgb, "RGB").save(out, compress_level=9)
            aligned = np.asarray(Image.open(out), dtype=np.uint16)
            assert not aligned[:, :, 2].any()
            assert np.array_equal(aligned[:, :, 0] * 256 + aligned[:, :, 1], tile)
            nbytes = out.stat().st_size
            assert nbytes <= 140_000, (out, nbytes)
            max_png, total_png = max(max_png, nbytes), total_png + nbytes

    clat, clon = CENTER["lat"], CENTER["lon"]
    border = [(v, a) for v in np.linspace(south, north, 1001) for a in (west, east)]
    border += [(a, v) for a in (south, north) for v in np.linspace(west, east, 1001)]
    buffer_min_km = min(angular_distance(clat, clon, lat, lon) for lat, lon in border)
    assert buffer_min_km > 104
    sample_points = {
        "Bishkek": (42.87, 74.59, 650, 950),
        "Orto-Sai": (42.81, 74.65, 820, 1200),
        "Kyzyl-Oi": (41.95, 74.16, 1550, 2000),
    }
    samples = {}
    for name, (lat, lon, minval, maxval) in sample_points.items():
        x = round((lon - west) / (east - west) * (WIDTH - 1))
        y = round((north - lat) / (north - south) * (HEIGHT - 1))
        metres = int(elevations[y, x])
        assert minval < metres < maxval, (name, metres)
        samples[name] = {"lat": lat, "lon": lon, "gridX": x, "gridY": y, "metres": metres}
    dx = np.abs(np.diff(elevations.astype(np.int32), axis=1))
    dy = np.abs(np.diff(elevations.astype(np.int32), axis=0))
    seam_dx = dx[:, TILE_SIZE - 1::TILE_SIZE]
    seam_dy = dy[TILE_SIZE - 1::TILE_SIZE, :]
    assert seam_dx.mean() < dx.mean() * 1.25 and seam_dy.mean() < dy.mean() * 1.25
    assert seam_dx.max() < 500 and seam_dy.max() < 500

    size = 97
    ox, oy = np.linspace(0, WIDTH - 1, size), np.linspace(0, HEIGHT - 1, size)
    xi, yi = ox.astype(int), oy.astype(int)
    xj, yj = np.minimum(xi + 1, WIDTH - 1), np.minimum(yi + 1, HEIGHT - 1)
    fx, fy = (ox - xi)[None, :], (oy - yi)[:, None]
    o_top = elevations[yi[:, None], xi[None, :]] * (1 - fx) + elevations[yi[:, None], xj[None, :]] * fx
    o_bot = elevations[yj[:, None], xi[None, :]] * (1 - fx) + elevations[yj[:, None], xj[None, :]] * fx
    overview_elevation = np.rint(o_top * (1 - fy) + o_bot * fy).astype(int)
    assert overview_elevation[0, 0] == elevations[0, 0]
    assert overview_elevation[-1, -1] == elevations[-1, -1]
    overview = {"columns": size, "rows": size, "bounds": list(BOUNDS),
                "elevation": overview_elevation.reshape(-1).tolist()}
    (ROOT / "overview.json").write_text(json.dumps(overview, separators=(",", ":")) + "\n")

    meta = {
        "bounds": list(BOUNDS), "center": CENTER, "width": WIDTH, "height": HEIGHT,
        "tileSize": TILE_SIZE, "columns": COLS, "rows": ROWS,
        "tilePath": "tiles/{row}-{col}.png", "encoding": "rgb-u16be-metres",
        "coordinates": "EPSG:4326",
        "sampleLayout": "Grid nodes include bbox endpoints; northwest pixel is (west,north). No overlap or repeated boundary columns/rows.",
        "minMetres": int(elevations.min()), "maxMetres": int(elevations.max()),
        "radiusKm": 100,
        "minimumBoundRadiusKmApprox": round(buffer_min_km, 2),
        "nominalGridSpacingMetresAtCenter": {
            "eastWest": round(1000 * angular_distance(clat, clon, clat, clon + (east - west) / (WIDTH - 1)), 1),
            "northSouth": round(1000 * angular_distance(clat, clon, clat + (north - south) / (HEIGHT - 1), clon), 1),
        },
        "source": {
            "name": "Mapterhorn / Copernicus WorldDEM-30",
            "attribution": CREDIT,
            "liabilityNotice": LIABILITY,
            "attributionUrl": SOURCE_ATTRIBUTION,
            "licenseUrl": DATA_LICENSE,
            "tileJsonUrl": "https://tiles.mapterhorn.com/tilejson.json",
            "licenseScope": "Resampled DSM; terrain preview only, not field-surveyed route elevation or a navigation/safety reference.",
            "inputEncoding": "Terrarium WebP",
            "sourceZoom": ZOOM,
            "retrievedDateUTC": datetime.now(timezone.utc).date().isoformat(),
            "tileManifest": input_manifest,
        },
        "verification": {
            "sampleMetres": samples,
            "maxTileBytes": max_png,
            "totalTileBytes": total_png,
            "meanInternalWestEastStepM": round(float(dx.mean()), 2),
            "meanSeamWestEastStepM": round(float(seam_dx.mean()), 2),
            "meanInternalNorthSouthStepM": round(float(dy.mean()), 2),
            "meanSeamNorthSouthStepM": round(float(seam_dy.mean()), 2),
        }
    }
    (ROOT / "metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
    (ROOT / "ATTRIBUTION.md").write_text(
        "# Bishkek terrain data\n\n" + CREDIT + "\n\n" + LIABILITY +
        f"\n\nSource tiles: [Mapterhorn]({SOURCE_ATTRIBUTION}), under their original data licences. "
        f"[Official Copernicus WorldDEM-30 licence]({DATA_LICENSE}). "
        "The local elevation grid and overview adapt and resample the source to integer metres. "
        "For visual context only, not a field survey or navigation/safety reference.\n"
    )
    print(json.dumps({k: meta[k] for k in ("minMetres", "maxMetres", "nominalGridSpacingMetresAtCenter", "verification")}, indent=2))


if __name__ == "__main__":
    main()
