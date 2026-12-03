"""Crop pinned Sentinel-2 imagery for an atlas area in Web Mercator."""

import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'data/terrain/atlas'


def feather_edges(source, destination, fade_pixels):
    """Fade the crop edges to the underlying mosaic without changing its geometry."""
    from PIL import Image, ImageChops, ImageDraw

    with Image.open(source) as raster:
        image = raster.convert('RGBA')
    width, height = image.size
    edge = Image.new('L', image.size)
    draw = ImageDraw.Draw(edge)
    for inset in range(1, fade_pixels + 1):
        draw.rectangle(
            (inset, inset, width - 1 - inset, height - 1 - inset),
            fill=round(255 * inset / fade_pixels),
        )
    image.putalpha(ImageChops.multiply(image.getchannel('A'), edge))
    image.save(destination, format='WEBP', quality=85, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('area', nargs='?', default='kegety', choices=('kegety', 'chunkurchak', 'alaarcha', 'ortosai', 'songkul'))
    area = parser.parse_args().area
    acquisition = json.loads((ASSETS / f'{area}-satellite.json').read_text(encoding='utf-8'))
    bounds = [str(value) for value in acquisition['bounds']]
    pixels = [str(value) for value in acquisition['pixels']]
    inputs = ['/vsicurl/' + item['href'] for item in acquisition['items']]
    destination = ASSETS / f'{area}-satellite.webp'
    with TemporaryDirectory(prefix='veloburo-satellite-') as temp:
        cropped = str(Path(temp) / 'satellite-mercator.tif')
        subprocess.run([
            'gdalwarp', '--config', 'CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif',
            '--config', 'GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR',
            '-te', *bounds, '-te_srs', 'EPSG:4326', '-t_srs', 'EPSG:3857',
            '-ts', *pixels, '-r', 'bilinear', '-srcnodata', '0 0 0', '-dstalpha',
            *inputs, cropped,
        ], check=True)
        if fade_pixels := acquisition.get('edgeFadePixels'):
            feather_edges(cropped, destination, fade_pixels)
        else:
            subprocess.run([
                'gdal_translate', '--config', 'GDAL_PAM_ENABLED', 'NO', '-of', 'WEBP', '-co', 'QUALITY=85', cropped,
                str(destination),
            ], check=True)


if __name__ == '__main__':
    main()
