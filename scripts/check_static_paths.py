#!/usr/bin/env python3
"""Check file URLs in static HTML, CSS and app manifests (no network or JavaScript evaluation)."""

import argparse
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
# GitHub Pages serves the same tree as local preview, under this extra prefix.
PAGES_PREFIX = "/new-project/"
PAGES_HOST = "danilddtyan-lab.github.io"
CSS_URL = re.compile(
    r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)""", re.IGNORECASE)
CSS_IMPORT = re.compile(r"""@import\s+(?:"([^"]*)"|'([^']*)')""", re.IGNORECASE)
CSS_COMMENT = re.compile(r"/\*[^*]*(?:\*(?!/)[^*]*)*\*/", re.DOTALL)


def files(root, suffixes):
    """Walk public markup and styles without inspecting caches or hidden folders."""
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
        self.in_style = False

    def handle_starttag(self, tag, attrs):
        # Attribute targets are relative to the page, even for inline CSS.
        line = self.getpos()[0]
        if tag == "style":
            self.in_style = True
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

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False

    def handle_data(self, data):
        # HTMLParser supplies the raw style text and the line where it begins.
        # Script text does not enter this branch.
        if self.in_style:
            first_line = self.getpos()[0]
            self.references.extend(
                (url, first_line + offset - 1)
                for url, offset in stylesheet_paths(data)
            )


def manifest_paths(source):
    """Check explicit launch URLs and installation icons, not the scope prefix."""
    try:
        manifest = json.loads(source)
    except ValueError:
        # Invalid JSON is reported separately by check_source.py.
        return
    if not isinstance(manifest, dict):
        return
    start_url = manifest.get("start_url")
    if isinstance(start_url, str):
        yield start_url, 1
    icons = manifest.get("icons")
    if isinstance(icons, list):
        for icon in icons:
            if isinstance(icon, dict) and isinstance(icon.get("src"), str):
                # The JSON parser does not preserve field line numbers.
                yield icon["src"], 1


def find_missing(root):
    """Yield unresolved local file references as (source, line, raw URL)."""
    for path in files(root, {".html", ".css", ".webmanifest"}):
        source = path.read_text(encoding="utf-8")
        if path.suffix == ".html":
            markup = Markup()
            markup.feed(source)
            markup.close()
            references = markup.references
        elif path.suffix == ".css":
            references = stylesheet_paths(source)
        else:
            references = manifest_paths(source)
        for raw, line in references:
            raw = raw.strip()
            if not raw:
                continue
            try:
                parsed = urlsplit(raw)
            except ValueError:
                yield path.relative_to(root), line, raw
                continue
            # Canonical and alternate-language links often use the full Pages
            # URL. Only this project's own paths can be checked without network.
            if not parsed.path:
                continue
            ref = unquote(parsed.path)
            if parsed.scheme or parsed.netloc:
                if (parsed.scheme not in {"", "http", "https"}
                        or parsed.netloc.lower() != PAGES_HOST
                        or not (ref.startswith(PAGES_PREFIX) or ref == PAGES_PREFIX.rstrip("/"))):
                    continue
            if ref.startswith(PAGES_PREFIX):
                target = root / ref[len(PAGES_PREFIX):]
            elif ref == PAGES_PREFIX.rstrip("/"):
                # Pages redirects the project path without a final slash.
                target = root
            elif ref.startswith("/"):
                # Without the project prefix this targets the account site,
                # not the checkout, even if a matching local file exists.
                yield path.relative_to(root), line, raw
                continue
            else:
                target = path.parent / ref
            # Directory routes may resolve to index.html; reject paths outside the site.
            if not target.resolve().is_relative_to(root) or not (
                (not ref.endswith("/") and target.is_file()) or (target / "index.html").is_file()
            ):
                yield path.relative_to(root), line, raw


def main():
    """Print unique, clickable file-and-line diagnostics for local checks."""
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
    print("OK: HTML, CSS and manifest local file references")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
