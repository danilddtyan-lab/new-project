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
