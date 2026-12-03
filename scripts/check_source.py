#!/usr/bin/env python3
"""Check tracked Python, JS, JSON and local Markdown file references."""

import ast
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
# Match ordinary inline links; this is not a full Markdown parser.
MARKDOWN_LINK = re.compile(r"\]\(<?([^\s)>]+)>?")
# Map extensions to report categories, including JSON-based web formats.
LANG = {".py": "Python", ".js": "JavaScript", ".cjs": "JavaScript",
        ".json": "JSON", ".geojson": "JSON", ".webmanifest": "JSON", ".md": "Markdown"}


def check_file(path):
    """Check a single file with its language parser or link scanner."""
    # Parse source without importing it; importing a generator can overwrite output.
    source = path.read_text(encoding="utf-8")
    if path.suffix == ".py":
        ast.parse(source, filename=str(path))
    elif path.suffix in {".js", ".cjs"}:
        # --check parses JavaScript without running site code.
        result = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
        if result.returncode:
            raise ValueError(result.stderr.strip())
    elif LANG[path.suffix] == "JSON":
        json.loads(source, parse_constant=reject_constant)
    elif path.suffix == ".md":
        # Inline repository links only: external links, fragments and code are not checked.
        fenced = False
        for line_num, line in enumerate(source.splitlines(), 1):
            if line.lstrip().startswith("```"):
                fenced = not fenced
            if fenced:
                continue
            for raw in MARKDOWN_LINK.findall(line):
                link = urlsplit(raw)
                if link.scheme or link.netloc or not link.path:
                    continue
                target = (path.parent / unquote(link.path)).resolve()
                if not target.is_relative_to(ROOT) or not target.exists():
                    raise ValueError(f"{line_num}: missing local Markdown target: {raw}")


def reject_constant(token):
    """Reject Python JSON extensions such as NaN and Infinity."""
    raise ValueError(f"{token} is not valid JSON")


def main():
    """Check each tracked source file and report all failures in one run."""
    # NUL separators preserve names with spaces and limit the scan to Git files.
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    checked = Counter()
    failures = 0
    for name in tracked:
        path = ROOT / name
        language = LANG.get(path.suffix)
        if not language:
            continue
        checked[language] += 1
        try:
            check_file(path)
        except (OSError, ValueError, SyntaxError) as error:
            print(f"{name}: {error}")
            failures += 1
    print(", ".join(f"{language}: {count}" for language, count in sorted(checked.items())))
    if not failures:
        print("OK: source syntax and Markdown file references")
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
