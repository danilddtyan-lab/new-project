"""Generate the same terrain-map page in Russian and English."""
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
BASE='https://danilddtyan-lab.github.io/new-project/'
TEXT={
 'ru':dict(title='3D-карта Кыргызстана',intro='Обзор реального рельефа вокруг Бишкека, в Чуйской долине и Суусамыре. Для навигации используйте карту или GPX из карточки маршрута.',brand='Велобюро',routes='Маршруты',skip='Перейти к содержимому',region='Область',bishkek='Бишкек и предгорья',chuy='Чуйская долина',suusamyr='Суусамыр и Кызыл-Ой',activate='Открыть рельеф',canvas='Интерактивный рельеф. Стрелки влево и вправо поворачивают вид.',orbit='Запустить облёт',flat='Вид сверху',file='Показать свой GPX (до 3 МБ)',privacy='Файл читается в браузере и никуда не отправляется.',js='Для просмотра рельефа нужен JavaScript.',credit='Данные высот',source='источники и лицензии',note='Высоты округлены. Вертикальный масштаб визуально увеличен.'),
 'en':dict(title='Kyrgyzstan in 3D',intro='Explore real terrain around Bishkek, in the Chuy Valley and in Suusamyr. Use the map or GPX linked in each route guide for navigation.',brand='Veloburo',routes='Routes',skip='Skip to content',region='Area',bishkek='Bishkek and the foothills',chuy='Chuy Valley',suusamyr='Suusamyr and Kyzyl-Oi',activate='Open terrain view',canvas='Interactive terrain. Left and right arrow keys rotate the view.',orbit='Start flyover',flat='Top-down view',file='Show your GPX (up to 3 MB)',privacy='Your file stays in your browser and is not uploaded.',js='JavaScript is needed for the terrain viewer.',credit='Elevation data',source='sources and licences',note='Elevations are rounded. Vertical relief is exaggerated.'),
}

for lang, u in TEXT.items():
    root='./' if lang=='ru' else '../'
    path='map.html' if lang=='ru' else 'en/map.html'
    other='./en/map.html' if lang=='ru' else '../map.html'
    other_lang='en' if lang=='ru' else 'ru'
    other_label='English version' if lang=='ru' else 'Русская версия'
    (ROOT/path).write_text(f'''<!doctype html>
<html lang="{lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{u["title"]} | {u["brand"]}</title>
<meta name="description" content="{u["intro"]}">
<link rel="canonical" href="{BASE+path}">
<link rel="alternate" hreflang="ru" href="{BASE}map.html">
<link rel="alternate" hreflang="en" href="{BASE}en/map.html">
<link rel="stylesheet" href="{root}assets/css/style.css?v=33">
<link rel="stylesheet" href="{root}assets/css/route-guide.css">
<link rel="stylesheet" href="{root}assets/css/terrain-map.css">
<link rel="stylesheet" href="{root}assets/css/tablet.css">
<link rel="icon" href="{root}favicon.png?v=2">
<script defer src="{root}assets/js/terrain-map.js?v=2"></script>
</head><body>
<a class="skip" href="#main-content">{u["skip"]}</a>
<header class="route-guide-nav"><a class="logo" href="./">{u["brand"]}</a>
<div class="route-guide-actions"><a href="./routes.html">{u["routes"]}</a><a class="language-link" href="{other}" hreflang="{other_lang}" lang="{other_lang}" aria-label="{other_label}">{other_lang.upper()}</a></div></header>
<main id="main-content" class="route-guide" tabindex="-1">
<header class="route-guide-intro"><h1>{u["title"]}</h1><p>{u["intro"]}</p></header>
<section class="terrain-map" data-terrain-map data-root="{root}" aria-label="{u["title"]}">
  <div class="terrain-region"><label>{u["region"]}
    <select><option value="bishkek">{u["bishkek"]}</option><option value="chuy">{u["chuy"]}</option><option value="suusamyr">{u["suusamyr"]}</option></select>
  </label><button type="button" data-action="activate" class="solid" hidden>{u["activate"]}</button></div>
  <div class="terrain-panel" hidden>
    <canvas width="900" height="500" role="img" aria-label="{u["canvas"]}" tabindex="0"></canvas>
    <div class="terrain-controls">
      <button type="button" data-action="orbit" class="outline" aria-pressed="false">{u["orbit"]}</button>
      <button type="button" data-action="flat" class="outline" aria-pressed="false">{u["flat"]}</button>
      <button type="button" data-zoom="0.2" class="outline" aria-label="{'Приблизить' if lang=='ru' else 'Zoom in'}">+</button>
      <button type="button" data-zoom="-0.2" class="outline" aria-label="{'Отдалить' if lang=='ru' else 'Zoom out'}">−</button>
    </div>
    <label class="terrain-file">{u["file"]}<input type="file" accept=".gpx,application/gpx+xml"></label>
    <p class="terrain-meta">{u["privacy"]}</p>
  </div>
  <p role="status"></p><noscript>{u["js"]}</noscript>
  <p class="terrain-meta">{u["note"]} {u["credit"]}: <a href="https://mapterhorn.com/attribution/">Mapterhorn · {u["source"]}</a>.
  Copernicus DEM © DLR e.V. 2010–2014 / Airbus Defence and Space GmbH 2014–2018, provided under Copernicus by the EU and ESA.</p>
</section></main><footer><a href="./routes.html">{u["routes"]}</a></footer>
</body></html>
''',encoding='utf-8')
