"""Render the shareable Russian and English route guides."""
import json
from html import escape
from math import isfinite
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
# Canonical links point to GitHub Pages; asset links below stay relative.
BASE = 'https://danilddtyan-lab.github.io/new-project/'
ROUTES = json.loads((ROOT / 'data/route-guides.json').read_text(encoding='utf-8'))
ENGLISH = json.loads((ROOT / 'data/route-guides.en.json').read_text(encoding='utf-8'))
# Only editorial copy is translated. Route facts and source URLs are shared.
TEXT_KEYS = {'title', 'intro', 'surface', 'start', 'character', 'water', 'return', 'button'}

UI = {
    'ru': dict(brand='Велобюро', routes='Маршруты Кыргызстана', all='Все маршруты',
               skip='Перейти к содержимому', distance='Дистанция', climb='Набор',
               surface='Покрытие', notes='Перед выездом', start='Старт',
               character='Что учесть', water='Вода', back='Возвращение', source='Источник',
               review='Сверено с источником', date='2 декабря 2026',
               gpx_no_elevation='В GPX есть линия маршрута, но нет данных высоты.',
               track_fallback='Трек не открывается?',
               track_source='Открыть описание у источника',
               caveat='Это не проверка состояния дороги на месте.'),
    'en': dict(brand='Veloburo', routes='Cycling in Kyrgyzstan', all='All routes',
               skip='Skip to content', distance='Distance', climb='Elevation gain',
               surface='Surface', notes='Before you ride', start='Start',
               character='What to expect', water='Water', back='Getting back', source='Source',
               review='Source checked on', date='2 December 2026',
               gpx_no_elevation='The GPX contains the route line but no elevation data.',
               track_fallback='Track not opening?',
               track_source='Open the original route description',
               caveat='This is not a field check of current road conditions.'),
}


def validate_measurements(distance, climb, slug):
    """Require numeric kilometres and whole metres; null is not zero."""
    if type(distance) not in (int, float) or not isfinite(distance) or distance <= 0:
        raise ValueError(f'Invalid distance in kilometres: {slug}')
    if climb is not None and (type(climb) is not int or climb < 0):
        raise ValueError(f'Invalid elevation gain in metres: {slug}')


def measures(raw, language):
    """Format shared numeric route data for rendered surfaces."""
    km = str(raw['distanceKm']).removesuffix('.0')
    climb = raw['climbM']
    if language == 'en':
        return {'distance': f'{km} km', 'climb': 'Not listed' if climb is None else f'{climb} m'}
    return {'distance': f'{km.replace(".", ",")} км',
            'climb': 'Не указан' if climb is None else f'{climb} м'}


def render(raw, language, translations=None):
    """Render one locale using shared facts and locale-specific public URLs."""
    slug = raw['slug']
    loc = UI[language]
    status = {**raw, **measures(raw, language)}
    if language == 'en':
        status.update((ENGLISH if translations is None else translations)[slug])
    r = {key: escape(value, quote=True) for key, value in status.items() if isinstance(value, str)}
    root = '../' if language == 'ru' else '../../'
    russian = f'route-guides/{slug}.html'
    english = f'en/{russian}'
    canonical = BASE + (russian if language == 'ru' else english)
    target = root + (english if language == 'ru' else russian)
    target_lang, target_aria = ('en', 'English version') if language == 'ru' else ('ru', 'Русская версия')
    homepage = '../'
    # Prefer a confirmed direct GPX; otherwise send readers to the source.
    link = r.get('gpx') or r.get('track', r['url'])
    button = r['button'] if 'gpx' in r else r['button'] + ' ↗'
    # The advertised climb and the file's elevation data are independent.
    # Show a confirmed file limitation beside the download, not in trip notes.
    gpx_note = ''
    gpx_description = ''
    if raw.get('gpxHasElevation') is False:
        gpx_note = f'<p class="meta route-track-help" id="gpx-note">{loc["gpx_no_elevation"]}</p>'
        gpx_description = ' aria-describedby="gpx-note"'
    # File hosts can require an account or decline a request. Keep the
    # publisher's route page at the point of action, not only in the notes.
    track_help = ''
    if link != r['url']:
        track_help = (
            f'<p class="meta route-track-help">{loc["track_fallback"]} '
            f'<a href="{r["url"]}">{loc["track_source"]}</a>.</p>'
        )
    map_path = '../map.html'
    map_label = 'Обзор рельефа Кыргызстана в 3D' if language == 'ru' else 'Explore Kyrgyzstan in 3D'
    if slug == 'ortosai-hills':
        map_path += '?area=ortosai'
        map_label = 'Ортосайские холмы на 3D-карте' if language == 'ru' else 'Orto-Sai hills on the 3D map'
    return f'''<!doctype html>
<html lang="{language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{r["title"]} | {loc["brand"]}</title>
<meta name="description" content="{r["intro"]}">
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="ru" href="{BASE+russian}">
<link rel="alternate" hreflang="en" href="{BASE+english}">
<meta property="og:type" content="article">
<meta property="og:title" content="{r["title"]} | {loc["brand"]}">
<meta property="og:description" content="{r["intro"]}">
<meta property="og:url" content="{canonical}">
<link rel="stylesheet" href="{root}assets/css/style.css?v=31">
<link rel="stylesheet" href="{root}assets/css/route-guide.css">
<link rel="stylesheet" href="{root}assets/css/tablet.css">
<link rel="stylesheet" href="{root}assets/css/terrain-map.css">
<link rel="icon" href="{root}favicon.png?v=2">
</head>
<body>
<a class="skip" href="#main-content">{loc["skip"]}</a>
<header class="route-guide-nav">
  <a class="logo" href="{homepage}">{loc["brand"]}</a>
  <div class="route-guide-actions"><a href="../routes.html">{loc["all"]}</a>
  <a class="language-link" href="{target}" hreflang="{target_lang}" lang="{target_lang}" aria-label="{target_aria}">{target_lang.upper()}</a></div>
</header>
<main class="route-guide" id="main-content" tabindex="-1">
  <header class="route-guide-intro">
    <p class="eyebrow">{loc["routes"]}</p>
    <h1>{r["title"]}</h1>
    <p>{r["intro"]}</p>
    <dl class="route-guide-facts">
      <div><dt>{loc["distance"]}</dt><dd>{r["distance"]}</dd></div>
      <div><dt>{loc["climb"]}</dt><dd>{r["climb"]}</dd></div>
      <div><dt>{loc["surface"]}</dt><dd>{r["surface"]}</dd></div>
    </dl>
    <a class="solid" href="{link}"{gpx_description}>{button}</a>{gpx_note}{track_help}
    <p><a class="terrain-map-link" href="{map_path}">{map_label} →</a></p>
  </header>
  <section class="route-guide-notes" aria-labelledby="notes-title">
    <h2 id="notes-title">{loc["notes"]}</h2>
    <dl>
      <div><dt>{loc["start"]}</dt><dd>{r["start"]}</dd></div>
      <div><dt>{loc["character"]}</dt><dd>{r["character"]}</dd></div>
      <div><dt>{loc["water"]}</dt><dd>{r["water"]}</dd></div>
      <div><dt>{loc["back"]}</dt><dd>{r["return"]}</dd></div>
    </dl>
    <p class="meta">{loc["source"]}: <a href="{r["url"]}">{r["source"]}</a>. {loc["review"]} <time datetime="2026-12-02">{loc["date"]}</time>. {loc["caveat"]}</p>
  </section>
</main>
<footer><a href="../routes.html">{loc["all"]}</a></footer>
</body>
</html>
'''


def plan_pages(routes, english):
    """Validate all route records and render both locales before any writes."""
    keys = {r['slug'] for r in routes}
    if keys != english.keys() or len(keys) != len(routes):
        raise ValueError('The RU and EN route IDs must match')
    pages = []
    for raw in routes:
        slug = raw['slug']
        validate_measurements(raw['distanceKm'], raw['climbM'], slug)
        if not slug or not all(c.isascii() and (c.isalnum() or c == '-') for c in slug):
            raise ValueError('Invalid route slug')
        if english[slug].keys() != TEXT_KEYS or any(
                not isinstance(value, str) or not value.strip() for value in english[slug].values()
        ):
            raise ValueError(f'Incomplete English text: {slug}')
        if 'gpxHasElevation' in raw and ('gpx' not in raw or type(raw['gpxHasElevation']) is not bool):
            raise ValueError(f'Expected a GPX and boolean elevation flag: {slug}')
        for key in ('url', 'track', 'gpx'):
            if key in raw and (urlparse(raw[key]).scheme != 'https' or not urlparse(raw[key]).netloc):
                raise ValueError(f'Expected HTTPS source: {slug}')
        for language, parent in (('ru', 'route-guides'), ('en', 'en/route-guides')):
            pages.append((Path(parent) / (slug + '.html'), render(raw, language, english)))
    return pages


def main():
    # Keep existing files intact when a later record fails validation or rendering.
    for relative_path, html in plan_pages(ROUTES, ENGLISH):
        target = ROOT / relative_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html, encoding='utf-8')


if __name__ == '__main__':
    main()
