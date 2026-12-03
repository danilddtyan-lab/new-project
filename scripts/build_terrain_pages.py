"""Generate the same terrain-map page in Russian and English."""
from pathlib import Path
from html import escape
import json
from build_route_guides import ROUTES, ENGLISH, measures

ROOT=Path(__file__).resolve().parents[1]
BASE='https://danilddtyan-lab.github.io/new-project/'
TEXT={
 'ru':dict(title='Бишкек и горы · 3D-карта',intro='Реальный рельеф в радиусе 300 км от центра Бишкека. Откройте свой GPX, чтобы увидеть высоты и примерный набор на маршруте. Карта не заменяет навигацию.',brand='Велобюро',routes='Маршруты',skip='Перейти к содержимому',region='Область',bishkek='Бишкек и предгорья',chuy='Чуйская долина',suusamyr='Суусамыр и Кызыл-Ой',activate='Открыть рельеф',canvas='Интерактивный рельеф. Стрелки влево и вправо поворачивают вид.',orbit='Запустить облёт',flat='Вид сверху',file='Показать свой GPX (до 5 МБ)',privacy='Файл читается в браузере и никуда не отправляется.',js='Для просмотра рельефа нужен JavaScript.',credit='Данные высот',source='источники и лицензии',note='Детализация рельефа и подписи растут при приближении. Карта подгружает только видимые участки. Высоты и профиль ориентировочные.'),
 'en':dict(title='Bishkek and the mountains · 3D map',intro='Explore terrain within 300 km of central Bishkek. Open a GPX file to see its elevation profile and estimated climbing. This is not a navigation map.',brand='Veloburo',routes='Routes',skip='Skip to content',region='Area',bishkek='Bishkek and the foothills',chuy='Chuy Valley',suusamyr='Suusamyr and Kyzyl-Oi',activate='Open terrain view',canvas='Interactive terrain. Left and right arrow keys rotate the view.',orbit='Start flyover',flat='Top-down view',file='Show your GPX (up to 5 MB)',privacy='Your file stays in your browser and is not uploaded.',js='JavaScript is needed for the terrain viewer.',credit='Elevation data',source='sources and licences',note='Terrain and labels become more detailed as you zoom. The map loads visible tiles only. Elevation and profile values are estimates.'),
}

CYCLE_DATA=json.loads((ROOT/'data/terrain/cycling-routes.geojson').read_text(encoding='utf-8'))
CYCLE_COUNT=len(CYCLE_DATA['features'])
GPX_SOURCES=json.loads((ROOT/'data/terrain/gpx-sources.json').read_text(encoding='utf-8'))


def render_gpx_sources(lang):
    # Publisher links only. The actual tracks are not bundled or fetched by the page.
    report='Отчёт автора' if lang=='ru' else 'Author’s report'
    checked='Файл проверен' if lang=='ru' else 'File checked'
    return '\n'.join(
        f'<li id="source-{escape(row["id"])}"><strong>{escape(row[lang]["title"])}</strong>'
        f'<p>{escape(row[lang]["detail"])}</p><p class="terrain-meta">{escape(row[lang]["note"])}</p>'
        f'<a href="{escape(row["source"],quote=True)}">{report}: {escape(row["author"])}</a> · '
        f'<a href="{escape(row["gpx"],quote=True)}">{escape(row[lang]["file"])}</a>'
        f'<p class="terrain-meta">{checked}: <time datetime="{escape(row["verified"])}">{escape(row["verified"])}</time></p></li>'
        for row in GPX_SOURCES
    )

CAMPS=json.loads((ROOT/'data/terrain/kegety-camps.geojson').read_text(encoding='utf-8'))
SATELLITES=[
    (area, names, json.loads((ROOT/f'data/terrain/atlas/{area}-satellite.json').read_text(encoding='utf-8')))
    for area, names in [
        ('kegety', ('Кегеты', 'Kegety')),
        ('chunkurchak', ('Чункурчак', 'Chunkurchak')),
        ('alaarcha', ('Ала-Арча', 'Ala-Archa')),
        ('ortosai', ('Ортосайские холмы', 'Orto-Sai hills')),
        ('songkul', ('Сон-Куль', 'Song-Kul')),
    ]
]



def render_satellite_credits(lang):
    rows=[]
    for area, names, metadata in SATELLITES:
        bounds=json.dumps(metadata['bounds'],separators=(',',':'))
        date=escape(metadata['captured'])
        name=names[lang=='en']
        description=(f'{name} на снимке Sentinel‑2 от' if lang=='ru' else f'Sentinel‑2 image of {name} from')
        metres=metadata['nativePixelMetres']
        resolution=(f'Исходное разрешение {metres} м на пиксель' if lang=='ru' else f'Source resolution {metres} m per pixel')
        if display_metres:=metadata.get('displayPixelMetres'):
            resolution+=(f'. На карте около {display_metres} м на пиксель' if lang=='ru' else
                         f'. About {display_metres} m per pixel on the map')
        rows.append(f'''<p class="terrain-meta terrain-satellite-credit" data-satellite-credit="{area}-satellite"
        data-satellite-bounds="{bounds}" data-satellite-min-zoom="{metadata.get('minZoom', 9)}" hidden>
        {description} <time datetime="{date}">{date}</time>. {resolution}.
        <a href="{escape(metadata['licence'],quote=True)}">{escape(metadata['credit'])}</a>.
      </p>''')
    return '\n      '.join(rows)


def render_camps(lang):
    rows=[]
    for camp in CAMPS['features']:
        data=camp['properties']
        lon,lat=camp['geometry']['coordinates']
        name=data['mappedName']
        if not name:
            name=('Дикая стоянка' if data['backcountry'] else 'Место для палатки') if lang=='ru' else (
                'Backcountry campsite' if data['backcountry'] else 'Tent site')
        title=f'{escape(name)} · {lat:.5f}, {lon:.5f}'
        updated=('Правка OSM' if lang=='ru' else 'OSM edit') + ' ' + escape(data['updated'])
        if data['elevation'] is not None:
            height=f'{data["elevation"]:,}'.replace(',',' ') if lang=='ru' else f'{data["elevation"]:,}'
            updated+=' · '+height+(' м по OSM' if lang=='ru' else ' m in OSM')
        rows.append(f'<li><button type="button" class="outline" data-camp-focus="{camp["id"]}" '
                    f'disabled>{title}</button> '
                    f'<a href="https://www.openstreetmap.org/node/{camp["id"]}">{updated}</a></li>')
    return '\n'.join(rows)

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
    display_title='3D-карта Кыргызстана' if lang=='ru' else 'Kyrgyzstan 3D map'
    retry='Повторить загрузку' if lang=='ru' else 'Try again'
    other_label='English version' if lang=='ru' else 'Русская версия'
    (ROOT/path).write_text(f'''<!doctype html>
<html lang="{lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{u["title"]} | {u["brand"]}</title>
<meta name="description" content="{u["intro"]}">
<meta property="og:type" content="website">
<meta property="og:title" content="{display_title} | {u["brand"]}">
<meta property="og:description" content="{u["intro"]}">
<meta property="og:url" content="{BASE+path}">
<link rel="canonical" href="{BASE+path}">
<link rel="alternate" hreflang="ru" href="{BASE}map.html">
<link rel="alternate" hreflang="en" href="{BASE}en/map.html">
<link rel="stylesheet" href="{root}assets/css/style.css?v=33">
<link rel="stylesheet" href="{root}assets/css/route-guide.css">
<link rel="stylesheet" href="{root}assets/css/terrain-map.css?v=19">
<link rel="stylesheet" href="{root}assets/css/tablet.css">
<link rel="icon" href="{root}favicon.png?v=2">
<script defer src="{root}assets/js/elevation-profile.js?v=4"></script>
<script defer src="{root}assets/js/terrain-places.js?v=2"></script>
<script defer src="{root}assets/js/terrain-tiles.js"></script>
<script defer src="{root}assets/js/terrain-profile.js?v=3"></script>
<meta name="referrer" content="strict-origin-when-cross-origin">
<script defer src="{root}assets/js/terrain-lite.js"></script>
<script defer src="{root}assets/js/terrain-atlas.js?v=22"></script>
</head><body>
<a class="skip" href="#main-content">{u["skip"]}</a>
<header class="route-guide-nav"><a class="logo" href="./">{u["brand"]}</a>
<div class="route-guide-actions"><a href="./routes.html">{u["routes"]}</a><a class="language-link" href="{other}" hreflang="{other_lang}" lang="{other_lang}" aria-label="{other_label}">{other_lang.upper()}</a></div></header>
<main id="main-content" class="route-guide terrain-guide" tabindex="-1">
<header class="route-guide-intro"><h1>{display_title}</h1><p>{'Рельеф, дороги и тропы в радиусе 300 км от Бишкека. Профиль высот по вашему GPX.' if lang=='ru' else 'Terrain, roads and trails within 300 km of Bishkek. See the elevation profile of your GPX track.'}</p></header>
<section class="terrain-map" data-terrain-map data-root="{root}" aria-label="{display_title}">
  <div class="terrain-panel">
    <div class="terrain-mode">
      <label class="terrain-area">
        <span>{'Район' if lang=='ru' else 'Area'}</span>
        <select data-terrain-area aria-describedby="terrain-area-note">
          <option value="overview">{'Радиус 300 км' if lang=='ru' else '300 km radius'}</option>
          <option value="chunkurchak">{'Чункурчак' if lang=='ru' else 'Chunkurchak'}</option>
          <option value="kegety">{'Кегеты · ущелье' if lang=='ru' else 'Kegety Gorge'}</option>
          <option value="kegetyPass">{'Кегеты · перевал' if lang=='ru' else 'Kegety Pass'}</option>
          <option value="ortosai">{'Ортосайские холмы' if lang=='ru' else 'Orto-Sai hills'}</option>
          <option value="alaarcha">{'Ала-Арча' if lang=='ru' else 'Ala-Archa'}</option>
          <option value="songkul">{'Сон-Куль' if lang=='ru' else 'Song-Kul'}</option>
          <option value="corridor">{'Кегеты → Сон-Куль (обзор)' if lang=='ru' else 'Kegety → Song-Kul (overview)'}</option>
        </select>
      </label>
      <span id="terrain-area-note" hidden>{'Обзор района не показывает проверенный маршрут.' if lang=='ru' else 'An area overview is not a verified route.'}</span>
      <div class="terrain-toolbar">
      <button class="outline" type="button" data-lite-toggle aria-pressed="false" aria-controls="terrain-lite"
        data-to-lite="{'Лёгкая карта' if lang=='ru' else 'Lightweight map'}"
        data-to-3d="{'Вернуться в 3D' if lang=='ru' else 'Return to 3D'}" hidden>{'Лёгкая карта' if lang=='ru' else 'Lightweight map'}</button>
      <a class="outline terrain-weather-link" href="#terrain-weather" data-weather-open>{'Облака' if lang=='ru' else 'Clouds'}</a>
      <a class="outline terrain-gpx-link" href="#terrain-gpx">{'Загрузить GPX' if lang=='ru' else 'Load GPX'}</a></div>
    </div>
    <div class="terrain-atlas" id="terrain-atlas" data-atlas data-state="loading">
      <img class="terrain-atlas-preview" data-atlas-preview
        src="{root}data/terrain/atlas/overview.webp" width="720" height="710" decoding="async"
        alt="{'Рельеф в радиусе 300 км от Бишкека' if lang=='ru' else 'Relief overview within 300 km of Bishkek'}">
      <div class="terrain-atlas-map" data-atlas-map></div>
      <div class="terrain-atlas-progress">
        <p data-atlas-status role="status"></p>
        <button class="solid" type="button" data-atlas-retry hidden>{retry}</button>
        <noscript>{'Показан статичный рельеф. Для интерактивной карты нужен JavaScript.' if lang=='ru' else 'Static relief preview. Interactive controls need JavaScript.'}</noscript>
      </div>
      <div class="terrain-controls terrain-atlas-actions" data-atlas-actions hidden>
        <select data-atlas-view hidden aria-label="{'Оформление рельефа' if lang=='ru' else 'Terrain styling'}">
          <option value="relief">{'Рельеф' if lang=='ru' else 'Relief'}</option>
          <option value="heights">{'Высоты' if lang=='ru' else 'Elevations'}</option>
          <option value="thermal">{'Тепловая карта высот' if lang=='ru' else 'Elevation heatmap'}</option>
          <option value="satellite">{'Спутник' if lang=='ru' else 'Satellite'}</option>
        </select>
        <button type="button" class="outline" aria-pressed="true" data-atlas-tilt>{'Наклон' if lang=='ru' else 'Tilt'}</button>
        <button type="button" class="outline" data-atlas-fit disabled
          aria-label="{'Показать весь трек' if lang=='ru' else 'Fit the whole track'}">{'К треку' if lang=='ru' else 'Fit track'}</button>
      </div>
    </div>
    <section class="terrain-lite" id="terrain-lite" data-terrain-lite hidden aria-label="{'Лёгкая карта' if lang=='ru' else 'Lightweight map'}">
      <div class="terrain-lite-header"><strong data-lite-area></strong>
        <button class="outline" type="button" data-lite-fit disabled>{'К треку' if lang=='ru' else 'Fit track'}</button>
      </div>
      <svg role="img" aria-label="{'Обзор рельефа и загруженный трек' if lang=='ru' else 'Relief overview and uploaded track'}"
        viewBox="0 0 720 710">
        <image width="720" height="710" preserveAspectRatio="none"/>
        <path data-lite-track/><path data-lite-climb/>
        <circle data-lite-pin visibility="hidden"/><circle data-lite-marker visibility="hidden"/>
      </svg>
      <p class="terrain-meta">{'Обзор рельефа без слоя дорог. Север сверху. Не для навигации.' if lang=='ru' else 'Relief overview without a road layer. North is up. Not for navigation.'}</p>
      <p class="terrain-meta" role="status" data-lite-status
        data-track="{'Загруженный трек · обзор' if lang=='ru' else 'Uploaded track overview'}"
        data-fallback="{'3D не загрузилось. Показана лёгкая карта.' if lang=='ru' else '3D did not load. Showing the lightweight map.'}"
        data-outside="{'В пределах обзора нет непрерывного участка этого трека.' if lang=='ru' else 'No continuous part of this track is within the overview.'}"></p>
    </section>
    <div class="terrain-below">
      {render_satellite_credits(lang)}
      <p class="terrain-meta" data-world-satellite-credit hidden><a href="https://cloudless.eox.at/">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017).</p>
      <section class="terrain-height-legend" data-height-legend hidden aria-label="{'Шкала абсолютных высот' if lang=='ru' else 'Absolute elevation scale'}">
        <strong>{'Высота над уровнем моря · м' if lang=='ru' else 'Elevation above sea level · m'}</strong>
        <div class="terrain-height-gradient" aria-hidden="true"></div>
        <div class="terrain-height-labels"><span>0</span><span>1000</span><span>2000</span><span>3000</span><span>4000</span><span>5000</span><span>6000+</span></div>
        <p class="terrain-meta">{'Цвет соответствует высоте по цифровой модели рельефа, а не температуре.' if lang=='ru' else 'Colors represent elevation from the digital terrain model, not temperature.'}</p>
      </section>
      <p class="terrain-meta" role="status" data-satellite-status hidden></p>
      <section class="terrain-place" data-kegety-pilot hidden aria-labelledby="terrain-place-title">
        <div>
          <h2 id="terrain-place-title">{'Перевал Кегеты' if lang=='ru' else 'Kegety Pass'}</h2>
          <p class="terrain-place-height">{'≈3 780 м' if lang=='ru' else '≈3,780 m'}</p>
          <p class="terrain-meta">{'Высота по модели рельефа.' if lang=='ru' else 'Elevation from the terrain model.'}
            <a href="https://kyrgyzmap.com/{'ru/place/kegeti-pass-ru/' if lang=='ru' else 'place/kegeti-pass/'}">{'Место на KyrgyzMap' if lang=='ru' else 'Place on KyrgyzMap'}</a></p>
        </div>
        <div class="terrain-place-actions">
          <button class="solid" data-kegety-focus type="button">{'К перевалу' if lang=='ru' else 'Focus on the pass'}</button>
          <button class="outline" data-kegety-flight type="button" disabled>{'Облёт перевала' if lang=='ru' else 'Fly to the pass'}</button>
        </div>
      </section>
      <p class="terrain-meta terrain-atlas-instructions">{'Перетаскивайте карту или перемещайте её стрелками, когда карта в фокусе. Приближайте щипком или кнопками + и −. Нажмите на линию проезда для подробностей.' if lang=='ru' else 'Drag the map, or use the arrow keys when it has focus. Pinch or use + and − to zoom. Tap a path for details.'}</p>
      <div class="terrain-share">
        <button class="outline" type="button" data-camera-share disabled>{'Скопировать ссылку на ракурс' if lang=='ru' else 'Copy link to this view'}</button>
        <output class="terrain-meta" aria-live="polite" data-camera-status></output>
        <input type="url" readonly hidden data-camera-url aria-label="{'Ссылка на ракурс' if lang=='ru' else 'Link to this view'}">
      </div>
      <details class="terrain-layer-options">
        <summary>{'Слои, обозначения и проезд' if lang=='ru' else 'Layers, legend and access'}</summary>
        <ul class="terrain-key" aria-label="{'Условные обозначения' if lang=='ru' else 'Map legend'}">
          <li><i class="key-water" aria-hidden="true"></i>{'Вода' if lang=='ru' else 'Water'}</li>
          <li><i class="key-road" aria-hidden="true"></i>{'Дороги' if lang=='ru' else 'Roads'}</li>
          <li><i class="key-unpaved" aria-hidden="true"></i>{'Грунтовые проезды' if lang=='ru' else 'Unpaved tracks'}</li>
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
          <label><input type="checkbox" data-map-layer="camps" checked> {'Места для палатки в Кегеты' if lang=='ru' else 'Tent sites in Kegety'}</label>
          <label><input type="checkbox" data-map-layer="labels" checked> {'Названия мест и дорог' if lang=='ru' else 'Place and road labels'}</label>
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
      <details class="terrain-guide-list terrain-weather" id="terrain-weather" data-weather open>
        <summary>{'Облачность Windy' if lang=='ru' else 'Cloud cover on Windy'}</summary>
        <div class="terrain-weather-controls">
          <label><span>{'Слой' if lang=='ru' else 'Layer'}</span>
            <select data-weather-layer>
              <option value="clouds">{'Прогноз облачности' if lang=='ru' else 'Cloud cover forecast'}</option>
              <option value="satellite">{'Спутник' if lang=='ru' else 'Satellite'}</option>
            </select>
          </label>
          <button class="outline" type="button" data-weather-refresh>{'Текущий район карты' if lang=='ru' else 'Current map area'}</button>
          <a data-weather-link href="https://www.windy.com/?clouds,42.8746,74.5698,8" target="_blank" rel="noopener">{'Открыть в Windy' if lang=='ru' else 'Open in Windy'}</a>
        </div>
        <iframe data-weather-frame title="{'Карта облачности Windy' if lang=='ru' else 'Windy cloud cover map'}"
          width="1000" height="420" loading="lazy" referrerpolicy="no-referrer" hidden></iframe>
      </details>
      <details class="terrain-guide-list terrain-camps">
        <summary>{'Места для палатки в Кегеты' if lang=='ru' else 'Tent sites in Kegety'}</summary>
        <p class="terrain-meta">{'Источник — OpenStreetMap. Для указанных мест доступ, вода и разрешение на ночёвку не подтверждены. Проверено по карте 3 декабря 2026.' if lang=='ru' else 'Source: OpenStreetMap. Access, water and permission to camp are unconfirmed. Map checked 3 December 2026.'}</p>
        <ul>{render_camps(lang)}</ul>
        <p class="terrain-meta"><a href="https://too.kg/kegety/">{'Заметки о кемпинге в ущелье' if lang=='ru' else 'Camping notes for the gorge (RU)'}</a></p>
      </details>
    <section class="terrain-gpx" id="terrain-gpx" tabindex="-1" aria-labelledby="terrain-gpx-title">
      <h2 id="terrain-gpx-title">{'Ваш маршрут GPX' if lang=='ru' else 'Your GPX track'}</h2>
      <label class="terrain-file">{u["file"]}<input type="file" accept=".gpx,.xml,application/gpx+xml,text/xml,application/xml" data-general-gpx></label>
      <p class="terrain-meta">{u["privacy"]}</p>
      <p class="terrain-meta" role="status" data-terrain-status></p>
      <details class="terrain-preset-box">
        <summary>{'Привязать GPX к району' if lang=='ru' else 'Link a GPX file to an area'}</summary>
        <p class="terrain-meta">{'Выберите район и откройте свой GPX. После этого кнопка включает или скрывает трек. Одновременно показывается один маршрут; файлы остаются в браузере.' if lang=='ru' else 'Pick an area and open your GPX file. The button then shows or hides that track. One track is shown at a time; files stay in the browser.'}</p>
        <div class="terrain-preset-actions">
          <button type="button" class="outline" aria-pressed="false" data-gpx-preset="kegety">{'Кегеты · GPX' if lang=='ru' else 'Kegety · GPX'}</button>
          <button type="button" class="outline" aria-pressed="false" data-gpx-preset="corridor">{'Сон-Куль через Кегеты · GPX' if lang=='ru' else 'Song-Kul via Kegety · GPX'}</button>
          <button type="button" class="outline" data-gpx-replace hidden>{'Заменить файл' if lang=='ru' else 'Replace file'}</button>
        </div>
        <input type="file" accept=".gpx,.xml,application/gpx+xml,text/xml,application/xml" data-preset-file hidden
          aria-label="{'Файл GPX для выбранного маршрута' if lang=='ru' else 'GPX file for selected route'}">
        <p class="terrain-meta" data-gpx-preset-status role="status"></p>
        <p class="terrain-meta terrain-preset-sources">
          <a href="https://kyrgyzmap.com/{'ru/place/kegeti-pass-ru/' if lang=='ru' else 'place/kegeti-pass/'}">{'О перевале Кегеты' if lang=='ru' else 'About Kegety Pass'}</a> ·
          <a href="https://kyrgyzmap.com/{'ru/route/discovered-love2bike-2024-ru/' if lang=='ru' else 'route/discovered-love2bike-2024/'}">{'Отчёт о поездке через Кегеты и Сон-Куль' if lang=='ru' else 'Ride report via Kegety and Song-Kul'}</a>
        </p>
      </details>
      <details class="terrain-guide-list" id="terrain-gpx-sources">
        <summary>{'Авторские треки: Кегеты и Сон-Куль' if lang=='ru' else 'Author tracks: Kegety and Song-Kul'}</summary>
        <p class="terrain-meta">{'Архивные прохождения не подтверждают сегодняшнюю проходимость. Файлы открываются у авторов; скачанный трек можно загрузить в форму выше.' if lang=='ru' else 'Historical rides do not establish current access. Files are hosted by their authors; you can open a downloaded track in the form above.'}</p>
        <ul>{render_gpx_sources(lang)}</ul>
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
  <details class="terrain-guide-list">
    <summary>{'Веломаршруты с описанием' if lang=='ru' else 'Cycling route guides'}</summary>
    <p class="terrain-meta">{'Откройте карточку, чтобы увидеть покрытие, набор и ссылку на исходный маршрут.' if lang=='ru' else 'Open a guide for surface, climbing and a link to the original route.'}</p>
    <ul>{cards}</ul>
  </details>
  <details class="terrain-meta"><summary>{'О точности и источниках' if lang=='ru' else 'Accuracy and data sources'}</summary>
  <p>{u["note"]} {u["credit"]}: <a href="https://mapterhorn.com/attribution/">Mapterhorn · {u["source"]}</a>.</p>
  <p lang="en">Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.</p>
  <p><a href="{root}data/terrain/bishkek-detail/ATTRIBUTION.md">{'Подробнее об источниках высот' if lang=='ru' else 'Elevation data attribution'}</a></p></details>
    </div>
  </div>
</section></main><footer><a href="./routes.html">{u["routes"]}</a></footer>
</body></html>
''',encoding='utf-8')
