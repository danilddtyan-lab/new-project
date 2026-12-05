"""Exercise the static reference scanner without network requests."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.check_static_paths import find_missing


class StaticPathsTest(unittest.TestCase):
    def test_inline_styles_report_missing_targets_on_the_css_line(self):
        # The fixture mixes a valid CSS import with a broken image URL.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "theme.css").write_text("", encoding="utf-8")
            (root / "index.html").write_text(
                '<style>\n@import "theme.css?v=1";\n'
                '/* background: url(ignored.png); */\n'
                '.hero { background: url("missing.webp"); }\n</style>',
                encoding="utf-8",
            )
            self.assertEqual(
                list(find_missing(root)),
                [(Path("index.html"), 4, "missing.webp")],
            )

    def test_script_and_template_text_are_not_mistaken_for_inline_css(self):
        # A script string is not a stylesheet, whether it contains CSS or HTML.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "index.html").write_text(
                '<script>const demo = "<style>url(fake.png)</style>";</script>'
                '<p style="background: url(missing.png)"></p>',
                encoding="utf-8",
            )
            self.assertEqual(
                list(find_missing(root)),
                [(Path("index.html"), 1, "missing.png")],
            )

    def test_project_site_paths_do_not_resolve_on_the_account_root(self):
        # Both deployment-relative and document-relative URLs are valid.
        # Lookalikes at the GitHub account root must fail even if the files exist.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "assets").mkdir()
            (root / "assets" / "cover.webp").touch()
            (root / "index.html").write_text(
                '<a href="/new-project/?q=1#main">Site home</a>\n'
                '<img src="/new-project/assets/cover.webp">\n'
                '<img src="./assets/cover.webp">\n'
                '<img src="//cdn.example.org/cover.webp">\n'
                '<a href="/new-project">Project redirect</a>\n'
                '<a href="/">Not the project home</a>\n'
                '<img src="/assets/cover.webp">\n',
                encoding="utf-8",
            )
            self.assertEqual(list(find_missing(root)), [
                (Path("index.html"), 6, "/"),
                (Path("index.html"), 7, "/assets/cover.webp"),
            ])

    def test_absolute_pages_links_still_check_project_files(self):
        # Own absolute and scheme-relative URLs stay inside the static check.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "index.html").write_text(
                '<link rel="canonical" href="https://danilddtyan-lab.github.io/new-project/">\n'
                '<link rel="alternate" href="https://danilddtyan-lab.github.io/new-project/en/missing.html">\n'
                '<img src="//danilddtyan-lab.github.io/new-project/assets/missing.webp">\n'
                '<a href="https://example.org/new-project/en/missing.html">External</a>\n'
                '<a href="https://danilddtyan-lab.github.io/other-project/">Other Pages site</a>\n',
                encoding="utf-8",
            )
            self.assertEqual(list(find_missing(root)), [
                (Path("index.html"), 2, "https://danilddtyan-lab.github.io/new-project/en/missing.html"),
                (Path("index.html"), 3, "//danilddtyan-lab.github.io/new-project/assets/missing.webp"),
            ])

    def test_pwa_manifest_checks_entry_and_icons_relative_to_manifest(self):
        # Direct installation bypasses HTML links to these files.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "pwa").mkdir()
            (root / "pwa" / "present.png").touch()
            (root / "pwa" / "app.webmanifest").write_text(
                '{"start_url":"../missing.html","icons":['
                '{"src":"present.png"},{"src":"missing.png"}]}',
                encoding="utf-8",
            )
            self.assertEqual(list(find_missing(root)), [
                (Path("pwa/app.webmanifest"), 1, "../missing.html"),
                (Path("pwa/app.webmanifest"), 1, "missing.png"),
            ])
