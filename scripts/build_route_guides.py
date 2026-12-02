"""Render shareable static route pages (standard-library only)."""
import json
from html import escape
from pathlib import Path
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
base = 'https://danilddtyan-lab.github.io/new-project/route-guides/'
data = json.loads((root / 'data/route-guides.json').read_text(encoding='utf-8'))

for raw in data:
    slug = raw['slug']
    if not slug or not all(c.isascii() and (c.isalnum() or c == '-') for c in slug):
        raise ValueError('Invalid route slug')
    for key in ['url', 'track']:
        if key in raw and (urlparse(raw[key]).scheme != 'https' or not urlparse(raw[key]).netloc):
            raise ValueError('Expected HTTPS source')
    r = {key: escape(value, quote=True) for key, value in raw.items()}
    canonical = base + slug + '.html'
    link = r.get('track', r['url'])
    page = f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{r["title"]} | Маршруты Велобюро</title>
<meta name="description" content="{r["intro"]}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="article">
<meta property="og:title" content="{r["title"]} | Велобюро">
<meta property="og:description" content="{r["intro"]}">
<meta property="og:url" content="{canonical}">
<link rel="stylesheet" href="../style.css?v=29">
<link rel="stylesheet" href="../route-guide.css">
<link rel="icon" href="../favicon.png?v=2">
</head>
<body>
<a class="skip" href="#main-content">Перейти к содержимому</a>
<div class="project-strip" aria-label="Сайты проектов"><a href="../index.html">Велобюро</a><a href="https://freetour-sigma.vercel.app/">Магазин FreeTour ↗</a></div>
<header class="route-guide-nav"><a class="logo" href="../index.html">Велобюро</a><a href="../routes.html">Все маршруты</a></header>
<main class="route-guide" id="main-content" tabindex="-1">
  <header class="route-guide-intro">
    <p class="eyebrow">Маршруты Кыргызстана</p>
    <h1>{r["title"]}</h1>
    <p>{r["intro"]}</p>
    <dl class="route-guide-facts">
      <div><dt>Дистанция</dt><dd>{r["distance"]}</dd></div>
      <div><dt>Набор</dt><dd>{r["climb"]}</dd></div>
      <div><dt>Покрытие</dt><dd>{r["surface"]}</dd></div>
    </dl>
    <a class="solid" href="{link}">{r["button"]} ↗</a>
  </header>
  <section class="route-guide-notes" aria-labelledby="notes-title">
    <h2 id="notes-title">Перед выездом</h2>
    <dl>
      <div><dt>Старт</dt><dd>{r["start"]}</dd></div>
      <div><dt>Что учесть</dt><dd>{r["character"]}</dd></div>
      <div><dt>Вода</dt><dd>{r["water"]}</dd></div>
      <div><dt>Возвращение</dt><dd>{r["return"]}</dd></div>
    </dl>
    <p class="meta">Источник: <a href="{r["url"]}">{r["source"]}</a>. Сведения сверены с источником <time datetime="2026-12-02">2 декабря 2026</time>. Это не проверка состояния дороги на месте.</p>
  </section>
</main>
<footer><a href="../routes.html">К другим маршрутам</a></footer>
</body>
</html>
'''
    (root / 'route-guides' / (slug + '.html')).write_text(page, encoding='utf-8')
