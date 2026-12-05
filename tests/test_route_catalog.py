"""Route guide numbers are shared with the catalog and rendered per locale."""
import json
from pathlib import Path
import sys
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_route_catalog import resolve_rides
import build_route_guides
from build_route_guides import ROOT, ROUTES, measures, render, validate_measurements


class RouteCatalogTests(unittest.TestCase):
    def test_all_guided_rows_take_facts_from_source(self):
        raw = json.loads((ROOT / 'data/route-catalog.json').read_text(encoding='utf-8'))
        guides = {row['slug']: row for row in ROUTES}
        daily = json.loads((ROOT / 'data/routes.json').read_text(encoding='utf-8'))
        rides = resolve_rides(raw['rides'], guides, daily)
        referenced = [row for row in rides if 'guide' in row]
        self.assertEqual({row['guide'] for row in referenced}, guides.keys())
        for row in referenced:
            guide = guides[row['guide']]
            self.assertEqual((row['km'], row['climb'], row['url']),
                             (guide['distanceKm'], guide['climbM'], guide['url']))

    def test_catalogue_and_daily_rotation_share_facts_by_id(self):
        daily = [{'id': 'city', 'km': 16.9, 'climb': 160, 'url': 'https://example.com/city'}]
        row = {'dailyRide': 'city', 'title': 'City loop'}
        result, = resolve_rides([row], {}, daily)
        self.assertEqual(result, dict(title='City loop', km=16.9, climb=160,
                                     url='https://example.com/city'))
        self.assertEqual(resolve_rides([row], {}, [{**daily[0], 'km': 17.1}])[0]['km'], 17.1)
        for conflicting in ({**row, 'km': 17}, {**row, 'guide': 'city'}):
            with self.assertRaisesRegex(ValueError, 'Duplicate route facts'):
                resolve_rides([conflicting], {}, daily)
        with self.assertRaisesRegex(ValueError, 'Unknown daily ride'):
            resolve_rides([row], {}, [])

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
                self.assertIn(f'<a class="solid" href="{route["gpx"]}" aria-describedby="gpx-note">', page)
                self.assertIn(f'id="gpx-note">{build_route_guides.UI[language]["gpx_no_elevation"]}', page)
                # A guide can omit reported climbing without knowing what the file contains.
                unknown = {key: val for key, val in route.items() if key != 'gpxHasElevation'}
                self.assertNotIn('gpx-note', render(unknown, language))
                self.assertIn(f'<a href="{route["url"]}">{route["source"]}</a>', page)

    def test_external_track_offers_a_nearby_source_without_duplicate_actions(self):
        for route in ROUTES:
            for language in ('ru', 'en'):
                with self.subTest(route=route['slug'], language=language):
                    page = render(route, language)
                    intro = page.split('<header class="route-guide-intro">', 1)[1].split('</header>', 1)[0]
                    target = route.get('gpx') or route.get('track', route['url'])
                    self.assertIn(f'<a class="solid" href="{target.replace("&", "&amp;")}"', intro)
                    if target != route['url']:
                        self.assertIn('class="meta route-track-help"', intro)
                        self.assertIn(f'<a href="{route["url"]}">', intro)
                    else:
                        self.assertNotIn('route-track-help', intro)

    def test_invalid_later_route_does_not_overwrite_earlier_guides(self):
        # Simulate an editor typo in the last row after a previous valid build.
        bad_routes = [*ROUTES[:-1], {**ROUTES[-1], 'distanceKm': 0}]
        with TemporaryDirectory() as folder:
            root = Path(folder)
            paths = [root / parent / (ROUTES[0]['slug'] + '.html')
                     for parent in ('route-guides', 'en/route-guides')]
            for path in paths:
                path.parent.mkdir(parents=True)
                path.write_text('previous valid page', encoding='utf-8')
            with patch.multiple(build_route_guides, ROOT=root, ROUTES=bad_routes):
                with self.assertRaisesRegex(ValueError, 'Invalid distance'):
                    build_route_guides.main()
            for path in paths:
                self.assertEqual(path.read_text(encoding='utf-8'), 'previous valid page')
            self.assertEqual(sorted(root.rglob('*.html')), sorted(paths))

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
