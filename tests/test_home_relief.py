"""The homepage carries a bounded, labelled crop of the atlas, not route claims."""

import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class HomeReliefTests(unittest.TestCase):
    def test_grid_matches_atlas_extent_and_covers_lowlands_and_peaks(self):
        dem = json.loads((ROOT / 'data/terrain/home-foothills.json').read_text(encoding='utf-8'))
        meta = json.loads((ROOT / dem['source']).read_text(encoding='utf-8'))
        west, south, east, north = dem['bounds']
        w, s, e, n = meta['bounds']
        self.assertTrue(w < west < east < e and s < south < north < n)
        self.assertEqual(len(dem['elevation']), dem['rows'] * dem['columns'])
        self.assertTrue(all(type(value) is int for value in dem['elevation']))
        self.assertLess(min(dem['elevation']), 750)
        self.assertGreater(max(dem['elevation']), 4200)
        self.assertEqual(dem['attribution'], meta['source']['attribution'])
        self.assertEqual(dem['licenseUrl'], meta['source']['licenseUrl'])
        for lon, lat, ru, en in dem['places']:
            with self.subTest(place=en):
                self.assertTrue(west < lon < east and south < lat < north)
                self.assertTrue(ru and en)

    def test_both_published_entries_distinguish_terrain_from_schematic_lines(self):
        for file, warning in (
            ('index.html', 'Рельеф из атласа. Линии и точки условные, не для навигации.'),
            ('en/index.html', 'Atlas terrain. Illustrative lines and points, not for navigation.'),
        ):
            with self.subTest(file=file):
                html = (ROOT / file).read_text(encoding='utf-8')
                self.assertIn(warning, html)
                self.assertIn('Mapterhorn</a>', html)
                self.assertIn('data-terrain-alt', html)
                self.assertNotIn('data-km', html)
                self.assertIn('Bishkek DEM relief', html)
