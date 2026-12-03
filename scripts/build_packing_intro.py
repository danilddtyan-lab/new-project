"""Build both exploratory packing scenes from one template and a local OSM extract."""

import json
import math
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parents[1]
BOUNDS = (74.995, 42.407, 75.155, 42.567)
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
COPY = {
    'ru': dict(brand='Велобюро', title='Велосипед к поездке готов',
               intro='Посмотрите, что в каждой сумке, и выберите, куда поехать.',
               routes='Маршруты', skip='Пропустить вступление', list_title='Что лежит в сумках',
               photo_alt='Туринговый велосипед «Велобюро» с оранжевой палаткой под рамой',
               photo_credit='Фото и подпись «Велобюро»', map_alt='Рельеф ущелья Кегеты и участка дороги к перевалу',
               kegety='Перевал Кегеты', map_link='Открыть Кегеты на карте',
               map_credit='Участок дороги · © OpenStreetMap, рельеф Mapterhorn'),
    'en': dict(brand='Veloburo', title='Packed for the ride',
               intro='See what goes in each bag, then choose where to ride.',
               routes='Routes', skip='Skip intro', list_title='What goes in each bag',
               photo_alt='The Veloburo touring bike with an orange tent strapped beneath the frame',
               photo_credit='Photo and caption by Veloburo', map_alt='Terrain around Kegety Gorge and a section of the pass road',
               kegety='Kegety Pass', map_link='Open Kegety on the map',
               map_credit='Road segment · © OpenStreetMap, terrain by Mapterhorn'),
}


def decode(points):
    lon = lat = value = shift = 0
    is_latitude = False
    for character in points:
        byte = ord(character)-63
        value |= (byte & 31) << shift
        if byte & 32:
            shift += 5
            continue
        delta = ~(value >> 1) if value & 1 else value >> 1
        if is_latitude:
            lat += delta
            yield lon / 1e5, lat / 1e5
        else:
            lon += delta
        is_latitude = not is_latitude
        value = shift = 0


def pixels(lon, lat):
    west, south, east, north = BOUNDS

    def mercator(latitude):
        return math.asinh(math.tan(math.radians(latitude)))

    x = 480*(lon-west)/(east-west)
    y = 650*(mercator(north)-mercator(lat))/(mercator(north)-mercator(south))
    return round(x, 1), round(y, 1)


def road_art():
    extract = json.loads((ROOT/'data/terrain/roads/kegety.json').read_text())
    roads = [list(decode(extract['roads'][index][1])) for index in (225, 232)]
    assert roads[0][-1] == roads[1][0] == (75.03333, 42.42713)
    road = roads[0]+roads[1][1:]
    assert all(BOUNDS[0]<lon<BOUNDS[2] and BOUNDS[1]<lat<BOUNDS[3] for lon, lat in road)
    road_draw = ' '.join(f'{x},{y}' for x, y in map(lambda point:pixels(*point), road))
    pass_x, pass_y = pixels(*road[-1])
    return {'road': road_draw, 'pass_x': pass_x, 'pass_y': pass_y}


def packing_content(lang):
    i = int(lang == 'en')
    markers = []
    pack = []
    for number, (key,x,y,mx,my,labels,text) in enumerate(PACK, 1):
        markers.append(
            f'<a class="packing-marker" href="#pack-{key}" data-pack-target="pack-{key}" '
            f'style="--x:{x}%;--y:{y}%;--mx:{mx}%;--my:{my}%;" aria-label="{labels[i]}">{number}</a>'
        )
        pack.append(f'<details id="pack-{key}"><summary>{labels[i]}</summary><p>{text[i]}</p></details>')
    return '\n'.join(markers), '\n'.join(pack)


def render_scene(lang, *, home=False):
    copy = COPY[lang].copy()
    root = '..' if lang=='ru' else '../..'
    locale = '..'
    routes_url, skip_url, primary_class, workshop = '../routes.html', '#after-intro', '', ''
    if home:
        root = '.' if lang=='ru' else '..'
        locale = '.'
        routes_url, skip_url, primary_class = '#route-day', '#route-day', 'cover-action'
        if lang=='en':
            copy.update(title='Cycling routes in Kyrgyzstan',
                        intro='Find a route for the weekend, then get your bike ready for the ride.',
                        routes='Weekend rides')
            workshop = '        <p class="packing-workshop">Bike workshop <a href="./spinta-osh.html">Spinta in Osh</a></p>\n'
        else:
            copy.update(title='Веломаршруты Кыргызстана',
                        intro='Выберите поездку на выходные и посмотрите, что взять с собой.',
                        routes='Поездки на выходные')
            workshop = '        <p class="packing-workshop">Мастерская <a href="./spinta-osh.html">Spinta в Оше</a></p>\n'
    return Template((ROOT/'templates/packing-scene.html.in').read_text()).substitute(
        **copy, root=root, locale=locale, routes_url=routes_url, skip_url=skip_url, primary_class=primary_class,
        markers=packing_content(lang)[0], workshop=workshop, **road_art(),
    )


def render_home_packing(lang):
    return (
        '<section class="packing-list" aria-labelledby="packing-list-title">'
        f'<h2 id="packing-list-title">{COPY[lang]["list_title"]}</h2>'
        f'{packing_content(lang)[1]}</section>'
    )


def main():
    template = Template((ROOT/'templates/packing-intro.html.in').read_text())
    for lang, copy in COPY.items():
        folder = ROOT / ('preview' if lang=='ru' else 'en/preview')
        folder.mkdir(parents=True,exist_ok=True)
        (folder/'packing.html').write_text(template.substitute(
            **copy, lang=lang, root='..' if lang=='ru' else '../..',
            locale='..', pack=packing_content(lang)[1], scene=render_scene(lang),
        ))


if __name__=='__main__':
    main()
