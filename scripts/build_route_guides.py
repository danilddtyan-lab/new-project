"""Render the shareable Russian and English route guides."""
import json
from html import escape
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://danilddtyan-lab.github.io/new-project/'
ROUTES = json.loads((ROOT / 'data/route-guides.json').read_text(encoding='utf-8'))
ENGLISH = json.loads((ROOT / 'data/route-guides.en.json').read_text(encoding='utf-8'))
TEXT_KEYS = {'title', 'intro', 'surface', 'start', 'character', 'water', 'return', 'button'}

UI = {
    'ru': dict(brand='Велобюро', routes='Маршруты Кыргызстана', all='Все маршруты',
               skip='Перейти к содержимому', distance='Дистанция', climb='Набор',
               surface='Покрытие', notes='Перед выездом', start='Старт',
               character='Что учесть', water='Вода', back='Возвращение', source='Источник',
               review='Сверено с источником', date='2 декабря 2026',
               caveat='Это не проверка состояния дороги на месте.'),
    'en': dict(brand='Veloburo', routes='Cycling in Kyrgyzstan', all='All routes',
               skip='Skip to content', distance='Distance', climb='Elevation gain',
               surface='Surface', notes='Before you ride', start='Start',
               character='What to expect', water='Water', back='Getting back', source='Source',
               review='Source checked on', date='2 December 2026',
               caveat='This is not a field check of current road conditions.'),
}


def measures(raw, language):
    result = {k: raw[k] for k in ('distance', 'climb')}
    if language == 'en':
        result['distance'] = result['distance'].replace(',', '.').replace(' км', ' km')
        result['climb'] = 'Not listed' if result['climb'] == 'Не указан' else result['climb'].replace(' м', ' m')
    return result


def render(raw, language):
    slug = raw['slug']
    loc = UI[language]
    status = {**raw, **measures(raw, language)}
    if language == 'en':
        status.update(ENGLISH[slug])
    r = {key: escape(value, quote=True) for key, value in status.items()}
    root = '../' if language == 'ru' else '../../'
    russian = f'route-guides/{slug}.html'
    english = f'en/{russian}'
    canonical = BASE + (russian if language == 'ru' else english)
    target = root + (english if language == 'ru' else russian)
    target_lang, target_aria = ('en', 'English version') if language == 'ru' else ('ru', 'Русская версия')
    homepage = '../'
    link = r.get('track', r['url'])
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
    <a class="solid" href="{link}">{r["button"]} ↗</a>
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


def english_index():
    cards = []
    for raw in ROUTES:
        slug = raw['slug']
        s = {k: escape(v) for k, v in {**measures(raw, 'en'), **ENGLISH[slug]}.items()}
        cards.append(f'''    <article class="card">
      <p class="meta">{s["surface"]}</p>
      <h2>{s["title"]}</h2>
      <p>{s["distance"]} · {s["climb"] if s["climb"] != "Not listed" else "Elevation gain not listed"}</p>
      <a href="./route-guides/{slug}.html">Open route →</a>
    </article>''')
    listing = '\n'.join(cards)
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cycling routes in Kyrgyzstan | Veloburo</title>
<meta name="description" content="Five cycling routes in Kyrgyzstan, with maps, surfaces, and practical notes.">
<link rel="canonical" href="{BASE}en/routes.html">
<link rel="alternate" hreflang="ru" href="{BASE}routes.html">
<link rel="alternate" hreflang="en" href="{BASE}en/routes.html">
<link rel="stylesheet" href="../assets/css/style.css?v=31">
<link rel="stylesheet" href="../assets/css/route-guide.css">
<link rel="icon" href="../favicon.png?v=2">
</head>
<body>
<a class="skip" href="#main-content">Skip to content</a>
<header class="route-guide-nav"><a class="logo" href="./">Veloburo</a>
<a class="language-link" href="../routes.html" hreflang="ru" lang="ru" aria-label="Русская версия">RU</a></header>
<main class="route-guide" id="main-content" tabindex="-1">
  <header class="route-guide-intro"><p class="eyebrow">Veloburo route guides</p>
    <h1>Cycling routes in Kyrgyzstan</h1>
    <p>From a short Bishkek loop to an overnight ride through the Chuy Valley. No account needed to read the guides or open the maps.</p>
  </header>
  <section class="route-guide-grid" aria-label="Route guides in English">
{listing}
  </section>
</main>
<footer><a href="./">Veloburo</a></footer>
</body>
</html>
'''


def main():
    keys = {r['slug'] for r in ROUTES}
    if keys != ENGLISH.keys() or len(keys) != len(ROUTES):
        raise ValueError('The RU and EN route IDs must match')
    for raw in ROUTES:
        slug = raw['slug']
        if not slug or not all(c.isascii() and (c.isalnum() or c == '-') for c in slug):
            raise ValueError('Invalid route slug')
        if ENGLISH[slug].keys() != TEXT_KEYS or any(not value.strip() for value in ENGLISH[slug].values()):
            raise ValueError(f'Incomplete English text: {slug}')
        for key in ('url', 'track'):
            if key in raw and (urlparse(raw[key]).scheme != 'https' or not urlparse(raw[key]).netloc):
                raise ValueError(f'Expected HTTPS source: {slug}')
        for language, parent in (('ru', 'route-guides'), ('en', 'en/route-guides')):
            folder = ROOT / parent
            folder.mkdir(parents=True, exist_ok=True)
            (folder / (slug + '.html')).write_text(render(raw, language), encoding='utf-8')
    (ROOT / 'en/routes.html').write_text(english_index(), encoding='utf-8')


if __name__ == '__main__':
    main()
