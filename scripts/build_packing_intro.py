"""Render the photo, bike journey and preserved bilingual packing notes."""

from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACK = (
    ('tent', 56, 59, 65, 70, ('Палатка под рамой', 'Tent under the frame'),
     ('Одноместная палатка.', 'A one-person tent.')),
    ('handlebar', 70, 19, 72, 19, ('Сумка под рулём', 'Handlebar bag'),
     ('Спальник, куртка, горелка и котелок.', 'Sleeping bag, jacket, stove and cooking pot.')),
    ('frame', 48, 50, 46, 49, ('Внутрирамная сумка', 'Frame bag'),
     ('Сублимированная еда на два дня и инструменты.', 'Two days of freeze-dried food and tools.')),
    ('saddle', 31, 19, 29, 18, ('Подседельная сумка', 'Saddle bag'),
     ('Надувной коврик и лёгкая одежда.', 'Inflatable sleeping pad and lightweight clothing.')),
)
CDN = (
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
)
COPY = {
    'ru': dict(BRAND='Велобюро', NAV='Путеводитель Велобюро', BIKES='Велосипеды',
               CHAPTERS='Главы анимации', RIDES='Маршруты', SERVICE='Сервис', CONTACT='Контакты', SKIP='Пропустить вступление',
               TAG='Мастерская', INTRO='Велосипед готов к поездке.', CTA='Поездки на выходные',
               BIKE_ALT='Бордовый велосипед с сумками и розовой флягой', LOADING='Подготовка 3D-сцены',
               DETAILS='Крупные планы велосипеда', FRAME='Рама', DRIVE='Трансмиссия', WHEELS='Колёса', BARS='Руль',
               DEMO='Рельеф из атласа. Линии и точки условные, не для навигации.', CREDIT_LABEL='Источник данных',
               CITY='Долина', COUNTRY='Предгорья', MOUNTAIN='Горы',
               METRICS='Высота рельефа', PROFILE='Высота рельефа вдоль условной линии',
               list_title='Что лежит в сумках'),
    'en': dict(BRAND='Veloburo', NAV='Veloburo guide', BIKES='Bikes',
               CHAPTERS='Animation chapters', RIDES='Routes', SERVICE='Service', CONTACT='Contact', SKIP='Skip intro',
               TAG='Workshop', INTRO='Packed for the ride.', CTA='Weekend rides',
               BIKE_ALT='Burgundy bike with black bags and a pink bottle', LOADING='Preparing the 3D scene',
               DETAILS='Bike close-ups', FRAME='Frame', DRIVE='Drivetrain', WHEELS='Wheels', BARS='Handlebar',
               DEMO='Atlas terrain. Illustrative lines and points, not for navigation.', CREDIT_LABEL='Terrain data source',
               CITY='Valley', COUNTRY='Foothills', MOUNTAIN='Mountains',
               METRICS='Terrain elevation', PROFILE='Terrain elevation along the illustrative line',
               list_title='What goes in each bag'),
}


def packing_content(lang):
    i = int(lang == 'en')
    pack = []
    for key, _, _, _, _, labels, text in PACK:
        pack.append(f'<details id="pack-{key}"><summary>{labels[i]}</summary><p>{text[i]}</p></details>')
    return '\n'.join(pack)


def render_scene(lang):
    """Emit the same self-contained section on both homepages."""
    scene = (ROOT / 'templates/packing-scene.html.in').read_text(encoding='utf-8')
    for key, text in COPY[lang].items():
        scene = scene.replace(f'%%{key}%%', escape(text, quote=True))
    scripts = '\n'.join(f'<script defer crossorigin="anonymous" src="{url}"></script>' for url in CDN)
    journey = (ROOT / 'templates/packing-journey.js.in').read_text(encoding='utf-8').rstrip()
    relief = (ROOT / 'templates/packing-relief.js.in').read_text(encoding='utf-8').rstrip()
    dem = json.loads((ROOT / 'data/terrain/home-foothills.json').read_text(encoding='utf-8'))
    # Only the shape and anchors go into the scene; credits are ordinary localized HTML.
    shape = {key: dem[key] for key in ('columns', 'rows', 'elevation', 'bounds', 'places')}
    return (scene.replace('%%JOURNEY%%', journey)
                 .replace('%%RELIEF%%', relief)
                 .replace('%%DEM_DATA%%', json.dumps(shape, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c'))
                 .replace('%%DEM_CREDIT%%', escape(dem['attribution']))
                 .replace('%%DEM_NOTICE%%', escape(dem['liabilityNotice']))
                 .replace('%%DEM_LICENSE%%', escape(dem['licenseUrl'], quote=True))
                 .replace('%%CDN%%', scripts)
                 .replace('%%BASE%%', '..' if lang == 'en' else '.'))


def render_home_packing(lang):
    return (
        '<section class="packing-list" aria-labelledby="packing-list-title">'
        f'<h2 id="packing-list-title">{COPY[lang]["list_title"]}</h2>'
        f'{packing_content(lang)}</section>'
    )
