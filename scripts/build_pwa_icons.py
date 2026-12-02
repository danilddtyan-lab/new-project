"""Generate Android PWA icons from the site's original square Veloburo logo."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/pwa'
OUT.mkdir(parents=True, exist_ok=True)
with Image.open(ROOT / 'data/images/brand/veloburo-logo.webp') as source:
    for size in (192, 512):
        icon = source.convert('RGB').resize((size, size), Image.Resampling.LANCZOS)
        icon.quantize(colors=128, dither=Image.Dither.NONE).save(OUT / f'icon-{size}.png', optimize=True)
