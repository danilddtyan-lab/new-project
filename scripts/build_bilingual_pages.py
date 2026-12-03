"""Render the Russian and English front pages from the same layout templates."""
from html import escape
from pathlib import Path
import re
from urllib.parse import urlsplit
from weekend_section import render_weekend
from build_packing_intro import render_home_packing, render_scene

ROOT = Path(__file__).resolve().parents[1]
TEXT = {
 'ru': {},
 'en': {
  'Велоспорт и байкпакинг. Подбор велосипедов, каталог рам и снаряжения, маршруты и новости.':'Cycling and bikepacking. Find routes, compare equipment and discover stories from Kyrgyzstan.',
  'Велобюро — велоспорт и байкпакинг':'Veloburo | Cycling and bikepacking',
  'Байкпакинг в Кыргызстане. Маршруты, сборки, рамы и тренировки.':'Cycling routes and bikepacking in Kyrgyzstan',
  'Маршруты Кыргызстана — Велобюро':'Cycling routes in Kyrgyzstan | Veloburo',
  'Перейти к содержимому':'Skip to content','Сайты проектов':'Project websites',
  'Магазин FreeTour ↗':'FreeTour shop ↗','Велобюро, главная':'Veloburo home',
  'Разделы сайта':'Site sections','Велобюро':'Veloburo','Маршруты':'Routes',
  'Меню':'Menu','Подбор':'Bike finder','Рамы':'Frames (RU)','Детали':'Gear',
  'Новости':'News','Тренировки':'Training','Ещё':'More','Галерея':'Gallery',
  'Барахолка':'Marketplace','Для Льва':'For Lev',
  'Включить звук':'Play sound',
  'Связаться с Велобюро':'Contact Veloburo',
  'Установить на Android':'Install on Android',
  'Путеводитель Велобюро':'Veloburo guide',
  'Как устроена ультрагонка →':'How ultra races work →',
  'Быстрые ссылки':'Quick links','3D-карта':'3D map',
  'Найти маршрут':'Find a route','Поездки на выходные':'Weekend rides',
  'Истории Велобюро':'Veloburo stories','Все новости →':'All news →',
  'Мастерские Кыргызстана':'Bike workshops in Kyrgyzstan','Spinta в Оше':'Spinta in Osh',
  'На чём едут чемпионы':'What champions ride','Влад Подофедов и его титановый MTB':'Vlad Podofedov’s titanium MTB',
  'Ультрагонки':'Ultra races','Seven Rivers Ultra 2027':'Seven Rivers Ultra 2027',
  'Маршрут дня':'Route of the day','Все маршруты':'All routes','Варианты сборок':'Build ideas',
  'Загружаем сборки…':'Loading build ideas…','Индивидуальный подбор':'Bike finder',
  'Посадка на MTB-дропбаре':'Drop-bar MTB fit','Словарь':'Glossary',
  'Как выбрать раму':'How to choose a frame','Как выбрать и уложить сумки':'How to choose and pack bags',
  'Техника':'Equipment','Сравнение рам Tideace':'Compare Tideace frames','Покрышки':'Tyres','Сумки':'Bags',
  'Фото Silk Road Mountain Race 2026':'Silk Road Mountain Race 2026 photos','Фото: 24.kg ↗':'Photos: 24.kg (RU) ↗',
  'Велосипеды участников на BIKEPACKING.com ↗':'Riders’ bikes on BIKEPACKING.com ↗','Каталог рам':'Frame catalogue (RU)', 'Архив Instagram':'Instagram archive',
  'Веломаршруты Кыргызстана':'Cycling routes in Kyrgyzstan',
  'Веломаршруты по Кыргызстану: от короткого кольца по Бишкеку до поездки с ночёвкой. Карты и треки открываются без входа.':
       'Cycling routes across Kyrgyzstan, from short Bishkek loops to overnight rides. Maps and tracks are available without signing in.',
  'Выбрать маршрут':'Choose a route','Открыть 3D-карту Кыргызстана →':'Open the Kyrgyzstan 3D map →',
  'От короткого круга по Бишкеку до поездки с ночёвкой.':'From a quick Bishkek loop to an overnight ride.',
  'Открыть 3D-карту':'Open the 3D map','Список маршрутов':'Route list',
  'Проспект Чуй, Бишкек.':'Chuy Avenue, Bishkek.', 'Велосипеды на проспекте Чуй в Бишкеке':'Bicycles on Chuy Avenue in Bishkek',
  'Фильтры требуют JavaScript.':'Filters require JavaScript.',
  'Читать путеводитель по Ортосайским холмам':'Read the Orto-Sai Hills guide',
  'Ещё фильтры':'More filters','До, км':'Up to, km','Набор до, м':'Climbing up to, m',
  'Тип маршрута':'Route type','Любой':'Any','Кольцо':'Loop','В одну сторону':'One way',
  'Только сохранённые':'Saved only',
  'При фильтре по набору или типу маршруты без этих данных не показываются.':'Climbing and route-type filters exclude routes without those details.',
  'Покрытие':'Surface','Длительность':'Duration','Любое':'Any','Любая':'Any','Асфальт':'Paved',
  'Гравий и асфальт':'Gravel and paved','Полный гравий':'Unpaved','Один день':'One day',
  'До двух дней':'Up to two days','Сбросить':'Reset','Многодневные экспедиции':'Multi-day expeditions',
  'Треки Bikepacking Kyrgyzstan':'Bikepacking Kyrgyzstan tracks','Каталог KyrgyzMap':'KyrgyzMap catalogue',
  'Пользовательские треки Wikiloc':'Wikiloc community tracks','Отчёт о гонке Silk Road Mountain Race':'Silk Road Mountain Race report',
 }
}
ATTRS=re.compile(r'(\b(?:href|src)=")(\./[^"]*)(")')
PHRASES = re.compile('|'.join(re.escape(x) for x in sorted(TEXT['en'],key=len,reverse=True)))


def english_url(url):
    path = urlsplit(url).path.removeprefix('./')
    page = path + 'index.html' if path.endswith('/') else path
    if (ROOT / 'en' / page).is_file():
        return url
    return '../' + url[2:]


def translate(template,name):
    localized = PHRASES.sub(lambda m: escape(TEXT['en'][m[0]],quote=True),template)
    localized = localized.replace('lang="ru"', 'lang="en"',1)
    localized = ATTRS.sub(lambda match: match[1]+english_url(match[2])+match[3], localized)
    path = '../' if name == 'index.html' else '../routes.html'
    localized = re.sub(r'<a class="language-link"[^>]*>EN</a>',
        f'<a class="language-link" href="{path}" hreflang="ru" lang="ru" aria-label="Русская версия">RU</a>',
        localized,count=1)
    localized = localized.replace('data-root="./"','data-root="../"')
    if re.search(r'[А-ЯЁа-яё]', re.sub(r'<a class="language-link"[^>]*>RU</a>','',localized)):
        raise ValueError('Untranslated Russian strings in '+name)
    return localized

def render_sections(page, lang, name):
    page = page.replace('<!-- WEEKEND_SECTION -->', render_weekend(lang))
    if name == 'index.html':
        page = page.replace('<!-- PACKING_SCENE -->', render_scene(lang))
        page = page.replace('<!-- PACKING_DETAILS -->', render_home_packing(lang))
    return page


for name in ('index.html','routes.html'):
    original=(ROOT/'templates'/(name+'.in')).read_text(encoding='utf-8')
    (ROOT/name).write_text(render_sections(original, 'ru', name),encoding='utf-8')
    (ROOT/'en'/name).write_text(render_sections(translate(original,name), 'en', name),encoding='utf-8')
