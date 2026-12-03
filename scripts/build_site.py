"""Regenerate versioned public HTML and apply a single shared header."""
from pathlib import Path
import subprocess
import sys

scripts = Path(__file__).resolve().parent
for name in ('build_route_guides.py', 'build_route_catalog.py', 'build_bilingual_pages.py', 'build_terrain_pages.py', 'build_pwa_pages.py', 'build_field_notes.py', 'build_packing_intro.py', 'apply_shared_header.py'):
    subprocess.run([sys.executable, str(scripts/name)], check=True)
