#!/usr/bin/env python3
"""Check file URLs in static HTML/CSS (no network or JavaScript evaluation)."""

import argparse
from html.parser import HTMLParser
import os
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
PAGES_PREFIX = "/new-project/"
CSS_URL = re.compile(
    r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)""", re.IGNORECASE)
CSS_IMPORT = re.compile(r"""@import\s+(?:"([^"]*)"|'([^']*)')""", re.IGNORECASE)
CSS_COMMENT = re.compile(r"/\*[^*]*(?:\*(?!/)[^*]*)*\*/", re.DOTALL)


def files(root, suffixes):
    for directory, names, filenames in os.walk(root):
        names[:] = sorted(name for name in names if not name.startswith(".")
                         and name not in {"node_modules", "__pycache__"})
        for filename in sorted(filenames):
            path = Path(directory) / filename
            if path.suffix in suffixes:
                yield path


def stylesheet_paths(source):
    # Preserve line numbers while removing comments before scanning.
    source = CSS_COMMENT.sub(lambda match: "\n" * match[0].count("\n"), source)
    for pattern in (CSS_URL, CSS_IMPORT):
        for match in pattern.finditer(source):
            yield next(value for value in match.groups() if value is not None), source.count("\n", 0, match.start()) + 1


class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []

    def handle_starttag(self, tag, attrs):
        line = self.getpos()[0]
        for attr, value in attrs:
            if value is None:
                continue
            if attr in {"href", "src", "poster", "data-src"}:
                self.references.append((value, line))
            elif attr == "srcset" and not value.lstrip().startswith("data:"):
                for candidate in value.split(","):
                    chunks = candidate.split()
                    if chunks:
                        self.references.append((chunks[0], line))
            elif attr == "style":
                self.references.extend((url, line) for url, _ in stylesheet_paths(value))


def find_missing(root):
    for path in files(root, {".html", ".css"}):
        source = path.read_text(encoding="utf-8")
        if path.suffix == ".html":
            markup = Markup()
            markup.feed(source)
            references = markup.references
        else:
            references = stylesheet_paths(source)
        for raw, line in references:
            raw = raw.strip()
            if not raw:
                continue
            try:
                parsed = urlsplit(raw)
            except ValueError:
                yield path.relative_to(root), line, raw
                continue
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            ref = unquote(parsed.path)
            if ref.startswith(PAGES_PREFIX):
                target = root / ref[len(PAGES_PREFIX):]
            elif ref.startswith("/"):
                target = root / ref.lstrip("/")
            else:
                target = path.parent / ref
            if not target.resolve().is_relative_to(root) or not (
                (not ref.endswith("/") and target.is_file()) or (target / "index.html").is_file()
            ):
                yield path.relative_to(root), line, raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    root = parser.parse_args().root.resolve()
    if not (root / "index.html").is_file():
        parser.error("the root must contain index.html")
    missing = sorted(set(find_missing(root)))
    for path, line, raw in missing:
        print(f"{path}:{line}: missing local target: {raw}")
    if missing:
        print(f"{len(missing)} broken static reference(s)")
        return 1
    print("OK: HTML and CSS local file references")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
