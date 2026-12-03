"""Generate the same terrain-map page in Russian and English."""
from pathlib import Path
from html import escape
import json
from build_route_guides import ROUTES, ENGLISH, measures

ROOT=Path(__file__).resolve().parents[1]
BASE='https://danilddtyan-lab.github.io/new-project/'
TEXT={
 'ru':dict(title='Бишкек и горы · 3D-карта',intro='Реальный рельеф в радиусе 300 км от центра Бишкека. Откройте свой GPX, чтобы увидеть высоты и примерный набор на маршруте. Карта не заменяет навигацию.',brand='Велобюро',routes='Маршруты',skip='Перейти к содержимому',region='Область',bishkek='Бишкек и предгорья',chuy='Чуйская долина',suusamyr='Суусамыр и Кызыл-Ой',activate='Открыть рельеф',canvas='Интерактивный рельеф. Стрелки влево и вправо поворачивают вид.',orbit='Запустить облёт',flat='Вид сверху',file='Показать свой GPX (до 3 МБ)',privacy='Файл читается в браузере и никуда не отправляется.',js='Для просмотра рельефа нужен JavaScript.',credit='Данные высот',source='источники и лицензии',note='В режиме обзора сетка упрощена. Профиль считается по более частой сетке высот. Детали за пределами Бишкека подгружаются по мере просмотра. Небольшой шум сглаживается; значения ориентировочные.'),
 'en':dict(title='Bishkek and the mountains · 3D map',intro='Explore terrain within 300 km of central Bishkek. Open a GPX file to see its elevation profile and estimated climbing. This is not a navigation map.',brand='Veloburo',routes='Routes',skip='Skip to content',region='Area',bishkek='Bishkek and the foothills',chuy='Chuy Valley',suusamyr='Suusamyr and Kyzyl-Oi',activate='Open terrain view',canvas='Interactive terrain. Left and right arrow keys rotate the view.',orbit='Start flyover',flat='Top-down view',file='Show your GPX (up to 3 MB)',privacy='Your file stays in your browser and is not uploaded.',js='JavaScript is needed for the terrain viewer.',credit='Elevation data',source='sources and licences',note='The overview uses a simplified mesh. Profiles use a denser elevation grid. Detailed tiles outside Bishkek load on demand. Small changes are smoothed; results are estimates.'),
}

CYCLE_DATA=json.loads((ROOT/'data/terrain/cycling-routes.geojson').read_text(encoding='utf-8'))
CYCLE_COUNT=len(CYCLE_DATA['features'])

for lang, u in TEXT.items():
    root='./' if lang=='ru' else '../'
    path='map.html' if lang=='ru' else 'en/map.html'
    other='./en/map.html' if lang=='ru' else '../map.html'
    guides=[{**g, **measures(g, lang), **(ENGLISH[g['slug']] if lang=='en' else {})} for g in ROUTES]
    cards=''.join(
        '<li><a href="./route-guides/'+escape(g['slug'])+'.html">'+escape(g['title'])+
        '</a><p>'+escape(g['distance'])+' · '+escape(g['surface'])+
        '</p><small>'+('Набор: ' if lang=='ru' else 'Climbing: ')+escape(g['climb'])+'</small></li>'
        for g in guides)
    if CYCLE_COUNT:
        place_name=('часть Кыргызстана и Казахстана' if CYCLE_DATA['scope']=='kyrgyzstan-kazakhstan' else 'часть Кыргызстана') if lang=='ru' else ('parts of Kyrgyzstan and Kazakhstan' if CYCLE_DATA['scope']=='kyrgyzstan-kazakhstan' else 'part of Kyrgyzstan')
        data_note=(f'Веломаршруты OSM: {CYCLE_COUNT} связей в выгрузке ({place_name}, в пределах круга). Это не полный каталог маршрутов.' if lang=='ru' else f'OSM cycling routes: {CYCLE_COUNT} relations from the snapshot ({place_name}, within the circle). This is not a complete route catalogue.')
    else:
        data_note=('В проверенной выгрузке OSM пока нет веломаршрутов. Велодорожки показаны отдельно.' if lang=='ru' else 'The checked OSM snapshot contains no mapped cycling routes yet. Cycleways are shown separately.')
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
<link rel="stylesheet" href="{root}assets/css/terrain-map.css?v=9">
<link rel="stylesheet" href="{root}assets/css/tablet.css">
<link rel="icon" href="{root}favicon.png?v=2">
<script defer src="{root}assets/js/elevation-profile.js?v=3"></script>
<script defer src="{root}assets/js/terrain-places.js"></script>
<script defer src="{root}assets/js/terrain-tiles.js"></script>
<script defer src="{root}assets/js/terrain-map.js?v=8"></script>
<meta name="referrer" content="strict-origin-when-cross-origin">
<script defer src="{root}assets/js/terrain-atlas.js?v=8"></script>
</head><body>
<a class="skip" href="#main-content">{u["skip"]}</a>
<header class="route-guide-nav"><a class="logo" href="./">{u["brand"]}</a>
<div class="route-guide-actions"><a href="./routes.html">{u["routes"]}</a><a class="language-link" href="{other}" hreflang="{other_lang}" lang="{other_lang}" aria-label="{other_label}">{other_lang.upper()}</a></div></header>
<main id="main-content" class="route-guide terrain-guide" tabindex="-1">
<header class="route-guide-intro"><h1>{u["title"]}</h1><p>{'Рельеф в радиусе 300 км от Бишкека. Откройте подробную карту или загрузите GPX, чтобы посмотреть набор высоты.' if lang=='ru' else 'Explore terrain within 300 km of Bishkek. Open the detailed map or load a GPX track to see elevation gain.'}</p></header>
<section class="terrain-map" data-terrain-map data-root="{root}" aria-label="{u["title"]}">
  <button type="button" data-action="activate" class="solid" hidden>{u["activate"]}</button>
  <div class="terrain-panel" hidden>
    <div class="terrain-mode">
      <button type="button" class="solid" data-atlas-toggle aria-controls="terrain-atlas" aria-expanded="false">{'Открыть подробную карту' if lang=='ru' else 'Open detailed map'}</button>
      <a class="outline terrain-gpx-link" href="#terrain-gpx">{'Открыть файл GPX' if lang=='ru' else 'Open a GPX file'}</a>
      <p class="terrain-meta" data-atlas-status role="status"></p>
    </div>
    <canvas width="900" height="500" role="img" aria-label="{u["canvas"]}" tabindex="0"></canvas>
    <div id="terrain-atlas" data-atlas hidden>
      <div class="terrain-atlas-map" data-atlas-map></div>
      <div class="terrain-controls terrain-atlas-actions">
        <button type="button" class="outline" aria-pressed="true" data-atlas-tilt>{'3D-рельеф' if lang=='ru' else '3D terrain'}</button>
        <button type="button" class="outline" data-atlas-fit disabled>{'Показать трек' if lang=='ru' else 'Fit to track'}</button>
      </div>
      <details class="terrain-layer-options">
        <summary>{'Слои, обозначения и проезд' if lang=='ru' else 'Layers, legend and access'}</summary>
        <ul class="terrain-key" aria-label="{'Условные обозначения' if lang=='ru' else 'Map legend'}">
          <li><i class="key-water" aria-hidden="true"></i>{'Вода' if lang=='ru' else 'Water'}</li>
          <li><i class="key-road" aria-hidden="true"></i>{'Дороги' if lang=='ru' else 'Roads'}</li>
          <li><i class="key-path" aria-hidden="true"></i>{'Тропы' if lang=='ru' else 'Paths'}</li>
          <li><i class="key-cycle" aria-hidden="true"></i>{'Велодорожки' if lang=='ru' else 'Cycleways'}</li>
          <li><i class="key-network" aria-hidden="true"></i>{'Веломаршруты OSM' if lang=='ru' else 'OSM cycling routes'}</li>
          <li><i class="key-area" aria-hidden="true"></i>{'Радиус 300 км' if lang=='ru' else '300 km boundary'}</li>
          <li><i class="key-track" aria-hidden="true"></i>{'Трек GPX' if lang=='ru' else 'GPX track'}</li>
          <li><i class="key-climb" aria-hidden="true"></i>{'Выбранный подъём' if lang=='ru' else 'Selected climb'}</li>
          <li><i class="key-elev" aria-hidden="true"></i>{'Долины → вершины' if lang=='ru' else 'Valleys → peaks'}</li>
        </ul>
        <div class="terrain-layer-toggles">
          <label><input type="checkbox" data-map-layer="trails" checked> {'Тропы и полевые проезды' if lang=='ru' else 'Paths and tracks'}</label>
          <label><input type="checkbox" data-map-layer="cycle" checked> {'Велодорожки и веломаршруты OSM' if lang=='ru' else 'Cycleways and OSM cycling routes'}</label>
        </div>
        <p class="terrain-meta">{'Нажмите на линию, чтобы узнать тип проезда. Название и покрытие показываются, если есть в источнике.' if lang=='ru' else 'Tap a line for its type. Name and surface appear when the source provides them.'}</p>
        <p class="terrain-meta">{data_note}</p>
      </details>
      <p class="terrain-meta terrain-atlas-legend">
        {'Карта не подтверждает, что проезд открыт.' if lang=='ru' else 'Access is not verified.'}
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> ·
        <a href="https://www.openstreetmap.org/fixthemap">{'Исправить карту' if lang=='ru' else 'Report a map issue'}</a> ·
        <a href="https://mapterhorn.com/attribution/">Mapterhorn</a>
      </p>
    </div>
    <p class="terrain-meta terrain-route-source" data-road-legend hidden>
      {'Сплошные линии — дороги, пунктир — тропы. Покрытие и проезд не проверены на месте.' if lang=='ru' else 'Solid lines are roads; dashed lines are paths. Surface and access have not been checked in the field.'}
      <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a>
    </p>
    <p data-route-source hidden></p>
    <div class="terrain-controls">
      <button type="button" data-action="orbit" class="outline" aria-pressed="false">{u["orbit"]}</button>
      <button type="button" data-action="flat" class="outline" aria-pressed="false">{u["flat"]}</button>
      <button type="button" data-zoom="0.2" class="outline" aria-label="{'Приблизить' if lang=='ru' else 'Zoom in'}">+</button>
      <button type="button" data-zoom="-0.2" class="outline" aria-label="{'Отдалить' if lang=='ru' else 'Zoom out'}">−</button>
      <button type="button" data-action="detail" class="outline" aria-pressed="false">{'Детальный рельеф' if lang=='ru' else 'Detailed terrain'}</button>
    </div>
    <section class="terrain-regions" aria-labelledby="terrain-regions-title">
      <h2 id="terrain-regions-title">{'Районы на карте' if lang=='ru' else 'Map areas'}</h2>
      <div class="terrain-places" role="group" aria-label="{'Область карты' if lang=='ru' else 'Map area'}">
        <button type="button" class="outline" data-place="overview" aria-pressed="true">{'Радиус 300 км' if lang=='ru' else '300 km radius'}</button>
        <button type="button" class="outline" data-place="chunkurchak" aria-pressed="false">{'Чункурчак' if lang=='ru' else 'Chunkurchak'}</button>
        <button type="button" class="outline" data-place="kegety" aria-pressed="false">{'Кегеты' if lang=='ru' else 'Kegety'}</button>
        <button type="button" class="outline" data-place="ortosai" aria-pressed="false">{'Ортосайские холмы' if lang=='ru' else 'Orto-Sai hills'}</button>
      </div>
      <details class="terrain-more-places">
        <summary>{'Ещё районы: Ала-Арча и Сон-Куль' if lang=='ru' else 'More areas: Ala-Archa and Song-Kul'}</summary>
        <div class="terrain-places terrain-extra-places" role="group" aria-label="{'Другие районы' if lang=='ru' else 'More areas'}">
          <button type="button" class="outline" data-place="alaarcha" aria-pressed="false">{'Ала-Арча' if lang=='ru' else 'Ala-Archa'}</button>
          <button type="button" class="outline" data-place="songkul" aria-pressed="false">{'Сон-Куль' if lang=='ru' else 'Song-Kul'}</button>
          <button type="button" class="outline" data-place="corridor" aria-pressed="false">{'Кегеты → Сон-Куль: обзор района' if lang=='ru' else 'Kegety → Song-Kul: area overview'}</button>
        </div>
      </details>
    </section>
    <button type="button" class="outline terrain-pick" data-action="pick" aria-pressed="false">{'Выбрать участок на карте' if lang=='ru' else 'Pick an area on the map'}</button>
    <section class="terrain-gpx" id="terrain-gpx" tabindex="-1" aria-labelledby="terrain-gpx-title">
      <h2 id="terrain-gpx-title">{'Ваш маршрут GPX' if lang=='ru' else 'Your GPX track'}</h2>
      <label class="terrain-file">{u["file"]}<input type="file" accept=".gpx,application/gpx+xml" data-general-gpx></label>
      <p class="terrain-meta">{u["privacy"]}</p>
      <details class="terrain-preset-box">
        <summary>{'Привязать GPX к району' if lang=='ru' else 'Link a GPX file to an area'}</summary>
        <p class="terrain-meta">{'Выберите район и откройте свой GPX. После этого кнопка включает или скрывает трек. Одновременно показывается один маршрут; файлы остаются в браузере.' if lang=='ru' else 'Pick an area and open your GPX file. The button then shows or hides that track. One track is shown at a time; files stay in the browser.'}</p>
        <div class="terrain-preset-actions">
          <button type="button" class="outline" aria-pressed="false" data-gpx-preset="kegety">{'Кегеты · GPX' if lang=='ru' else 'Kegety · GPX'}</button>
          <button type="button" class="outline" aria-pressed="false" data-gpx-preset="corridor">{'Сон-Куль через Кегеты · GPX' if lang=='ru' else 'Song-Kul via Kegety · GPX'}</button>
          <button type="button" class="outline" data-gpx-replace hidden>{'Заменить файл' if lang=='ru' else 'Replace file'}</button>
        </div>
        <input type="file" accept=".gpx,application/gpx+xml" data-preset-file hidden
          aria-label="{'Файл GPX для выбранного маршрута' if lang=='ru' else 'GPX file for selected route'}">
        <p class="terrain-meta" data-gpx-preset-status role="status"></p>
        <p class="terrain-meta terrain-preset-sources">
          <a href="https://kyrgyzmap.com/{'ru/place/kegeti-pass-ru/' if lang=='ru' else 'place/kegeti-pass/'}">{'О перевале Кегеты' if lang=='ru' else 'About Kegety Pass'}</a> ·
          <a href="https://kyrgyzmap.com/{'ru/route/discovered-love2bike-2024-ru/' if lang=='ru' else 'route/discovered-love2bike-2024/'}">{'Отчёт о поездке через Кегеты и Сон-Куль' if lang=='ru' else 'Ride report via Kegety and Song-Kul'}</a>
        </p>
      </details>
    </section>
    <section class="elevation-results" hidden aria-labelledby="profile-title">
      <h2 id="profile-title">{'Профиль высот маршрута' if lang=='ru' else 'Route elevation profile'}</h2>
      <dl class="elevation-stats">
        <div><dt>{'Дистанция GPX' if lang=='ru' else 'GPX distance'}</dt><dd data-profile-stat="distance"></dd></div>
        <div><dt>{'Примерный набор' if lang=='ru' else 'Estimated ascent'}</dt><dd data-profile-stat="ascent"></dd></div>
        <div><dt>{'Примерный спуск' if lang=='ru' else 'Estimated descent'}</dt><dd data-profile-stat="descent"></dd></div>
      </dl>
      <p class="terrain-meta" data-profile-coverage></p>
      <canvas class="elevation-chart" role="img" aria-label="{'График расстояния и высоты' if lang=='ru' else 'Distance and elevation chart'}" tabindex="0"></canvas>
      <p class="terrain-meta" data-profile-point></p>
      <div class="cycling-climbs">
        <h3>{'Подъёмы по треку' if lang=='ru' else 'Climbs along the track'}</h3>
        <p class="terrain-meta">{'До шести подъёмов с наибольшим набором: от 500 м длины, 30 м перепада и 3% среднего уклона. Нажмите на подъём, чтобы увидеть его на графике и карте.' if lang=='ru' else 'Up to six climbs with the most elevation gain: at least 500 m long, 30 m of net gain, and 3% average grade. Select a climb to highlight it on the chart and map.'}</p>
        <p class="terrain-meta" data-climb-message></p>
        <ol data-climb-list></ol>
      </div>
    </section>
  </div>
  <details class="terrain-guide-list">
    <summary>{'Веломаршруты с описанием' if lang=='ru' else 'Cycling route guides'}</summary>
    <p class="terrain-meta">{'Откройте карточку, чтобы увидеть покрытие, набор и ссылку на исходный маршрут.' if lang=='ru' else 'Open a guide for surface, climbing and a link to the original route.'}</p>
    <ul>{cards}</ul>
  </details>
  <p role="status" data-terrain-status></p><noscript>{u["js"]}</noscript>
  <details class="terrain-meta"><summary>{'О точности и источниках' if lang=='ru' else 'Accuracy and data sources'}</summary>
  <p>{u["note"]} {u["credit"]}: <a href="https://mapterhorn.com/attribution/">Mapterhorn · {u["source"]}</a>.</p>
  <p lang="en">Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.</p>
  <p><a href="{root}data/terrain/bishkek-detail/ATTRIBUTION.md">{'Подробнее об источниках высот' if lang=='ru' else 'Elevation data attribution'}</a></p></details>
</section></main><footer><a href="./routes.html">{u["routes"]}</a></footer>
</body></html>
''',encoding='utf-8')
