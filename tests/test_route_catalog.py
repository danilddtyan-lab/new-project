"""Route guide numbers are shared with the catalog and rendered per locale."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_route_catalog import resolve_rides
from build_route_guides import ROOT, ROUTES, measures, render, validate_measurements


class RouteCatalogTests(unittest.TestCase):
    def test_all_guided_rows_take_facts_from_source(self):
        raw = json.loads((ROOT / 'data/route-catalog.json').read_text(encoding='utf-8'))
        guides = {row['slug']: row for row in ROUTES}
        rides = resolve_rides(raw['rides'], guides)
        referenced = [row for row in rides if 'guide' in row]
        self.assertEqual({row['guide'] for row in referenced}, guides.keys())
        for row in referenced:
            guide = guides[row['guide']]
            self.assertEqual((row['km'], row['climb'], row['url']),
                             (guide['distanceKm'], guide['climbM'], guide['url']))

    def test_unknown_and_zero_are_distinct_in_both_languages(self):
        route = {'distanceKm': 40.1, 'climbM': None}
        self.assertEqual(measures(route, 'ru'), {'distance': '40,1 км', 'climb': 'Не указан'})
        self.assertEqual(measures(route, 'en'), {'distance': '40.1 km', 'climb': 'Not listed'})
        self.assertEqual(measures({**route, 'climbM': 0}, 'en')['climb'], '0 m')

    def test_verified_gpx_is_the_main_action_and_source_stays_linked(self):
        route = next(row for row in ROUTES if row['slug'] == 'suusamyr-kyzyl-oi')
        for language in ('ru', 'en'):
            with self.subTest(language=language):
                page = render(route, language)
                self.assertIn(f'<a class="solid" href="{route["gpx"]}">', page)
                self.assertIn(f'<a href="{route["url"]}">{route["source"]}</a>', page)

    def test_source_guards_reject_duplicates_and_invalid_numbers(self):
        for distance, climb in ((True, 0), (0, 0), ('40.1', 0), (float('inf'), 0),
                                (40.1, True), (40.1, -1), (40.1, '500')):
            with self.subTest(distance=distance, climb=climb), self.assertRaises(ValueError):
                validate_measurements(distance, climb, 'fixture')
        guides = {'fixture': {'distanceKm': 15, 'climbM': None, 'url': 'https://example.com/'}}
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            resolve_rides([{'guide': 'fixture', 'climb': 0}], guides)
        with self.assertRaisesRegex(ValueError, 'Unknown'):
            resolve_rides([{'guide': 'missing'}], guides)


if __name__ == '__main__':
    unittest.main()
