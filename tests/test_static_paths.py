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
