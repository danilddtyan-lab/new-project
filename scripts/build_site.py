"""Regenerate versioned public HTML and apply a single shared header."""

from pathlib import Path
import subprocess
import sys


SCRIPTS = Path(__file__).resolve().parent

# Content generators write their own public pages. The shared header runs last
# so all pages, including handwritten ones, end up with the same navigation.
BUILD_STEPS = (
    "build_route_guides.py",
    "build_route_catalog.py",
    "build_bilingual_pages.py",
    "build_terrain_pages.py",
    "build_pwa_pages.py",
    "build_field_notes.py",
    "build_tire_compare.py",
    "apply_shared_header.py",
)


def main():
    """Run the offline build in order and stop at the first failed step."""
    for step in BUILD_STEPS:
        subprocess.run([sys.executable, str(SCRIPTS / step)], check=True)


# Imports can inspect the build order without writing any public HTML.
if __name__ == "__main__":
    main()
