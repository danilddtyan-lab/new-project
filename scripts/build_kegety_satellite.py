"""Crop pinned Sentinel-2 imagery for an atlas area in Web Mercator."""

import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'data/terrain/atlas'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('area', nargs='?', default='kegety', choices=('kegety', 'chunkurchak'))
    area = parser.parse_args().area
    acquisition = json.loads((ASSETS / f'{area}-satellite.json').read_text(encoding='utf-8'))
    bounds = [str(value) for value in acquisition['bounds']]
    pixels = [str(value) for value in acquisition['pixels']]
    inputs = ['/vsicurl/' + item['href'] for item in acquisition['items']]
    with TemporaryDirectory(prefix='veloburo-satellite-') as temp:
        cropped = str(Path(temp) / 'satellite-mercator.tif')
        subprocess.run([
            'gdalwarp', '--config', 'CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif',
            '--config', 'GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR',
            '-te', *bounds, '-te_srs', 'EPSG:4326', '-t_srs', 'EPSG:3857',
            '-ts', *pixels, '-r', 'bilinear', '-srcnodata', '0 0 0', '-dstalpha',
            *inputs, cropped,
        ], check=True)
        subprocess.run([
            'gdal_translate', '--config', 'GDAL_PAM_ENABLED', 'NO', '-of', 'WEBP', '-co', 'QUALITY=85', cropped,
            str(ASSETS / f'{area}-satellite.webp'),
        ], check=True)


if __name__ == '__main__':
    main()
