"""Render the two locales of the standalone Kegety scene."""
from html import escape
from pathlib import Path
import re
from apply_shared_header import ROOT, generate, public_pages

TEXT = {
    'ru': dict(title='Кегеты · 3D-пилот | Велобюро', skip='Перейти к содержимому',
               back='Обзорная карта', label='Пилот рельефа · Кыргызстан', place='Кегеты',
               intro='От ущелья до перевала. Покрути рельеф, чтобы рассмотреть долину и склоны.',
               image='Рельеф Кегеты: вид сверху с тенями на склонах',
               controls='Управление рельефом', left='Повернуть влево', right='Повернуть вправо',
               zoomIn='Приблизить', zoomOut='Отдалить', top='Вид сверху', reset='Исходный вид', lite='Лёгкий режим',
               static='Пока показываем статичный рельеф. Обзорная карта доступна по ссылке выше.',
               ready='Перетаскивай рельеф или поворачивай его кнопками.',
               liteReady='Лёгкий режим: снижена нагрузка на графику.',
               failure='3D недоступно. Статичный рельеф и ссылка на обзорную карту остаются доступны.',
               notice='Это рельеф, а не навигация. Цвета условные, проезды и линия маршрута пока не показаны.',
               credits='Источники рельефа', method='Как собран рельеф'),
    'en': dict(title='Kegety · 3D pilot | Veloburo', skip='Skip to content',
               back='Regional map', label='Terrain pilot · Kyrgyzstan', place='Kegety',
               intro='From the gorge to the pass. Rotate the terrain to explore the valley and slopes.',
               image='Kegety relief: overhead view with hillshading',
               controls='Terrain controls', left='Rotate left', right='Rotate right',
               zoomIn='Zoom in', zoomOut='Zoom out', top='Overhead view', reset='Reset view', lite='Light mode',
               static='Showing static relief for now. The regional map is linked above.',
               ready='Drag to rotate the terrain or use the controls.',
               liteReady='Light mode: reduced graphics workload.',
               failure='3D is unavailable. The static relief and regional map link are still available.',
               notice='Terrain only, not for navigation. Colours are illustrative; no routes or access are shown.',
               credits='Terrain sources', method='How the terrain was built'),
}

def main():
    import json
    from argparse import ArgumentParser
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    template = (ROOT / 'templates/kegety-pilot.html.in').read_text(encoding='utf-8')
    metadata = json.loads((ROOT / 'docs/kegety-pilot-data.json').read_text(encoding='utf-8'))
    paths = [Path('kegety-pilot.html'), Path('en/kegety-pilot.html')]
    pages = public_pages() | set(paths)
    for (lang, words), path in zip(TEXT.items(), paths):
        values = dict(words, lang=lang, root='../' if lang == 'en' else './',
                      copernicus=metadata['credit'], liability=metadata['liabilityNotice'])
        result = generate(path, pages, re.sub(r'@@(\w+)@@', lambda m: escape(values[m[1]]), template))
        target = ROOT / path
        if args.check:
            if not target.is_file() or target.read_text(encoding='utf-8') != result:
                parser.exit(1, f'Stale page: {path}\n')
        else:
            target.write_text(result, encoding='utf-8')

if __name__ == '__main__':
    main()
