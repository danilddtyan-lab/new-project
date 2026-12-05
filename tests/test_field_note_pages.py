"""Check both generated equipment guides and their bilingual page identity."""

from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import urljoin

from scripts.build_field_notes import GUIDES


class PageLinks(HTMLParser):
    """Collect link metadata and the visible language switch separately."""

    def __init__(self, html):
        super().__init__()
        self.metadata = []
        self.switches = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "link":
            self.metadata.append(attributes)
        elif tag == "a" and "language-link" in attributes.get("class", "").split():
            self.switches.append(attributes)


class FieldNotePagesTest(unittest.TestCase):
    def test_both_languages_keep_distinct_canonical_urls_and_point_to_each_other(self):
        # Ground the assertions in the existing published addresses, not generator internals.
        root = Path(__file__).resolve().parents[1]
        site = "https://danilddtyan-lab.github.io/new-project/"
        for slug in GUIDES:
            paths = {"ru": f"field-notes/{slug}.html", "en": f"en/field-notes/{slug}.html"}
            for locale, path in paths.items():
                with self.subTest(slug=slug, locale=locale):
                    links = PageLinks((root / path).read_text(encoding="utf-8"))
                    self.assertEqual(
                        [link["href"] for link in links.metadata if link.get("rel") == "canonical"],
                        [site + path],
                    )
                    self.assertCountEqual(
                        [(link["hreflang"], link["href"]) for link in links.metadata
                         if link.get("rel") == "alternate" and "hreflang" in link],
                        [(lang, site + target) for lang, target in paths.items()],
                    )
                    other = "en" if locale == "ru" else "ru"
                    self.assertEqual(
                        [(link["hreflang"], urljoin(site + path, link["href"])) for link in links.switches],
                        [(other, site + paths[other])],
                    )

    def test_english_frame_catalogue_links_do_not_claim_a_russian_destination(self):
        # All three entry points lead to the same translated catalogue.
        root = Path(__file__).resolve().parents[1]
        for page in ("en/index.html", "en/routes.html", "en/field-notes/frames.html"):
            with self.subTest(page=page):
                html = (root / page).read_text(encoding="utf-8")
                self.assertFalse("Frame catalogue (RU)" in html, f"{page} labels its English catalogue link RU")
                self.assertRegex(html, r'<a [^>]*href="(?:\./|\.\./)catalog\.html">Frame catalogue</a>')
