"""Keep the static path from the bilingual hero to real rides available without WebGL."""

from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


class HomeMarkup(HTMLParser):
    """Extract generated entry points without executing any site scripts."""

    def __init__(self, html):
        super().__init__()
        self.ids = Counter()
        self.actions = {}
        self.picture = []
        self.lang = None
        self.current_action = None
        self.feed(html)

    def handle_starttag(self, tag, raw_attrs):
        attrs = dict(raw_attrs)
        self.ids.update([attrs['id']] if 'id' in attrs else [])
        classes = set(attrs.get('class', '').split())
        if tag == 'html':
            self.lang = attrs.get('lang')
        if tag == 'a':
            self.current_action = next(iter(classes & {'vb-skip', 'vb-cta'}), None)
            if self.current_action:
                action = self.actions.setdefault(self.current_action, [])
                action.append({'href': attrs.get('href'), 'name': ''})
        if tag == 'picture' and 'vb-fallback' in classes:
            self.picture.append({})
        if self.picture and not self.picture[-1].get('closed'):
            if tag == 'source' and attrs.get('type') == 'image/webp':
                self.picture[-1]['srcset'] = attrs.get('srcset', '')
            if tag == 'img':
                self.picture[-1]['img'] = attrs

    def handle_data(self, text):
        if self.current_action:
            self.actions[self.current_action][-1]['name'] += text

    def handle_endtag(self, tag):
        if tag == 'a':
            self.current_action = None
        if tag == 'picture' and self.picture:
            self.picture[-1]['closed'] = True


class HomeEntryTests(unittest.TestCase):
    def test_generated_intro_links_are_localized_and_target_one_real_section(self):
        for file, language, labels in (
            ('index.html', 'ru', ('Пропустить вступление', 'Поездки на выходные')),
            ('en/index.html', 'en', ('Skip intro', 'Weekend rides')),
        ):
            with self.subTest(language=language):
                page = HomeMarkup((ROOT / file).read_text(encoding='utf-8'))
                self.assertEqual(page.lang, language)
                self.assertEqual(page.ids['route-day'], 1)
                for key, label in zip(('vb-skip', 'vb-cta'), labels):
                    self.assertEqual(page.actions.get(key), [{'href': '#route-day', 'name': label}])

    def test_generated_hero_references_both_webp_sizes_and_a_png_with_alt(self):
        for file in ('index.html', 'en/index.html'):
            with self.subTest(file=file):
                path = ROOT / file
                page = HomeMarkup(path.read_text(encoding='utf-8'))
                self.assertEqual(len(page.picture), 1)
                photo = page.picture[0]
                sources = [candidate.split() for candidate in photo['srcset'].split(',')]
                self.assertEqual([width for _, width in sources], ['600w', '1200w'])
                for candidate in [url for url, _ in sources] + [photo['img']['src']]:
                    asset = urlsplit(candidate)
                    self.assertFalse(asset.scheme or asset.netloc)
                    self.assertTrue((path.parent / asset.path).is_file(), candidate)
                self.assertTrue(photo['img']['alt'].strip())
                self.assertTrue(urlsplit(photo['img']['src']).path.endswith('.png'))
