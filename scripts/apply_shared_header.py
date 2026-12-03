#!/usr/bin/env python3
"""Render the one Veloburo navigation header into each static public page.

Run after the page generators, before serving or deploying. No dependencies.
Use --check in CI to detect pages that were edited or generated separately.
"""
import argparse
from html import escape
from pathlib import Path
from posixpath import relpath
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
PAGE_META = re.compile(r'(<body\b[^>]*>)(.*?)(<main\b)', re.I | re.S)
OLD_HEADER = re.compile(r'<header\b[^>]*>.*?</header\s*>', re.I | re.S)
OLD_STRIP = re.compile(r'<div\b[^>]*class=["\']project-strip["\'][^>]*>.*?</div\s*>', re.I | re.S)
SKIP = re.compile(r'<a\b[^>]*class=["\']skip["\'][^>]*>.*?</a\s*>', re.I | re.S)
SAVED = re.compile(r'<button\b[^>]*\bid=["\']saved-toggle["\'][^>]*>.*?</button\s*>', re.I | re.S)
LEGACY = re.compile(r'<nav\b[^>]*aria-label="Разделы"[^>]*>(.*?)</nav\s*>', re.I | re.S)
ASSETS = (('css/tablet.css', '2'), ('css/shared-header.css', '4'), ('js/site.js', '14'))

QUICK = (
    ('routes.html', 'Маршруты', 'Routes'),
    ('map.html', '3D-карта', '3D map'),
    ('selection.html', 'Подбор', 'Bike finder'),
)
MAIN = (
    ('catalog.html', 'Рамы', 'Frames'),
    ('gear.html', 'Детали', 'Gear'),
    ('news.html', 'Новости', 'News'),
)
MORE = (
    ('training.html', 'Тренировки', 'Training'),
    ('gallery.html', 'Галерея', 'Gallery'),
    ('instagram.html', 'Архив Instagram', 'Instagram archive'),
    ('glossary/index.html', 'Словарь', 'Glossary'),
    ('marketplace.html', 'Барахолка', 'Marketplace'),
    ('lev.html', 'Для Льва', 'For Lev'),
    ('https://freetour-sigma.vercel.app/', 'Магазин FreeTour ↗', 'FreeTour shop ↗'),
)


def href(page, target):
    """Keep links working at a domain root or underneath any Pages subpath."""
    dest = relpath(target, page.parent.as_posix())
    return dest if dest.startswith('../') else './' + dest


def header(page, pages, saved):
    en = page.parts[0] == 'en'
    local = Path(*page.parts[1:]) if en else page
    counterpart = local if en else Path('en') / local
    site = 'Veloburo' if en else 'Велобюро'
    lang = 'ru' if en else 'en'
    section = next((
        name for name, members in {
            'gear.html': {'bags.html', 'drivetrains.html', 'tires.html', 'wheels.html'},
            'catalog.html': {'tideace.html', 'fit-guide.html'},
        }.items() if local.name in members
    ), 'routes.html' if local.parts[0] == 'route-guides' else None)

    # Field notes belong to their editorial section, including the translated pair.
    if local.parts[0] == 'field-notes':
        section = 'catalog.html' if local.name == 'frames.html' else 'gear.html'

    def link(entry, duplicate=False):
        name, ru, translated = entry
        target = Path('en') / name if en and Path('en', name) in pages else Path(name)
        classes = ' class="nav-3d"' if name == 'map.html' else ''
        current = (' aria-current="page"' if page == target else
                   ' aria-current="location"' if name == section else '')
        attrs = classes + current + (' data-quick-entry' if duplicate else '')
        if name.startswith('https://'):
            return f'<a href="{escape(name)}">{escape(translated if en else ru)}</a>'
        if target not in pages:
            raise ValueError(f'Missing public navigation target: {target}')
        label = translated if en else ru
        if en and target.parts[0] != 'en':
            label += ' (RU)'
            attrs += ' hreflang="ru"'
        return f'<a{attrs} href="{escape(href(page, target))}">{escape(label)}</a>'

    home = Path('en/index.html' if en else 'index.html')
    home_current = ' aria-current="page"' if page == home else ''
    rows = ['<header class="header journal-header shared-site-header" data-shared-header>',
            f'  <a class="logo" href="{href(page, home)}" aria-label="{site}, {"home" if en else "главная"}"{home_current}>{site}</a>']
    if saved:
        rows.append(f'  {saved}')
    if counterpart in pages:
        rows.append(f'  <a class="language-link" href="{href(page, counterpart)}" hreflang="{lang}" lang="{lang}" aria-label="{"Русская версия" if en else "English version"}">{lang.upper()}</a>')
    rows.extend((
        f'  <button type="button" class="journal-toggle" aria-expanded="false" aria-controls="journal-nav" hidden>{"Menu" if en else "Меню"}</button>',
        f'  <div class="phone-quick-links" role="navigation" aria-label="{"Quick links" if en else "Быстрые ссылки"}">{"".join(map(link, QUICK))}</div>',
        f'  <nav id="journal-nav" aria-label="{"Site sections" if en else "Разделы сайта"}">',
        '    ' + ''.join(link(e, duplicate=True) for e in QUICK),
        '    ' + ''.join(map(link, MAIN)),
        f'    <details class="nav-more"><summary>{"More" if en else "Ещё"}</summary><div class="nav-more-links">{"".join(map(link, MORE))}</div></details>',
        '  </nav>',
        '</header>',
    ))
    return '\n'.join(rows)


def generate(page, pages, original):
    match = PAGE_META.search(original)
    if not match:
        raise ValueError(f'No body/main landmarks in {page}')
    pre = match[2]
    skip = SKIP.search(pre)
    saved = SAVED.search(pre)
    legacy = LEGACY.search(pre) if page == Path('monolith.html') else None

    # Assert that no unrelated blocks disappear if a generator changes later.
    remainder = OLD_HEADER.sub('', OLD_STRIP.sub('', SKIP.sub('', pre)))
    if remainder.strip():
        raise ValueError(f'Unrecognized content before main in {page}')

    before = original[:match.start(2)]
    for asset, version in ASSETS:
        basename = asset.rsplit('/', 1)[1]
        asset_pattern = r'(/' + re.escape(basename) + r')(?:\?[^"\']*)?(["\'])'
        if re.search(asset_pattern, before):
            if asset == 'css/shared-header.css':
                before = re.sub(asset_pattern, lambda m: f'{m[1]}?v={version}{m[2]}', before)
            continue
        src = f'{href(page, Path("assets") / asset)}?v={version}'
        tag = (f'<script defer src="{src}"></script>' if asset.endswith('.js')
               else f'<link rel="stylesheet" href="{src}">')
        before = re.sub(r'</head\s*>', lambda m: tag + '\n' + m[0], before, count=1, flags=re.I)

    after = original[match.end(2):]
    if legacy:
        # Keep the old long page navigable without putting its table of contents
        # in the shared site header or altering its sections/fragment addresses.
        after = re.sub(r'^([^>]*>)', lambda m: m[0] + '\n  <nav class="section-menu" aria-label="Разделы архива">\n    ' + legacy[1] + '\n  </nav>', after, count=1)
    generated = header(page, pages, saved[0] if saved else '')
    return before + '\n' + (skip[0] + '\n' if skip else '') + generated + '\n' + after


def public_pages():
    """Templates and asset/test fixtures are not website entry points."""
    excluded = {'.git', '.github', 'assets', 'data', 'docs', 'node_modules', 'scripts', 'templates', 'tests', 'vendor'}
    return {p.relative_to(ROOT) for p in ROOT.rglob('*.html')
            if not any(part.startswith('.') or part in excluded for part in p.relative_to(ROOT).parts[:-1])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    pages = public_pages()
    changed = []
    for page in sorted(pages):
        original = (ROOT / page).read_text(encoding='utf-8')
        try:
            generated = generate(page, pages, original)
        except ValueError as exc:
            print(exc, file=sys.stderr)
            return 1
        if generated != original:
            changed.append((page, generated))
    for page, generated in changed:
        if args.check:
            print(f'Stale shared header: {page}', file=sys.stderr)
        else:
            (ROOT / page).write_text(generated, encoding='utf-8')
    print(f'{len(pages)} public pages; {len(changed)} headers {"need updates" if args.check else "updated"}')
    return int(bool(changed) and args.check)


if __name__ == '__main__':
    sys.exit(main())
