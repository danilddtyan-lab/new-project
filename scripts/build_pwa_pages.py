"""Generate matching installation and offline pages for the Veloburo web app."""
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAME = {
    'ru': dict(title='Установить «Велобюро»', skip='Перейти к содержимому',
               intro='Веломаршруты, подбор и новости в отдельном окне на Android.',
               button='Установить приложение', help='Установка из Chrome',
               steps=['Открой эту страницу в Chrome на Android, а не во встроенном браузере чата.',
                      'Нажми «Установить приложение». Если кнопки нет, открой меню Chrome ⋮ и выбери «Установить приложение» или «Добавить на главный экран».',
                      'Подтверди установку и открой «Велобюро» с домашнего экрана.'],
               note='Для страниц и подробной карты нужен интернет. Если связи нет, приложение покажет экран с кнопкой повтора.',
               saved='«Сохранить» в каталоге добавляет маршрут в избранное, но не скачивает файл GPX.',
               routeLink='Открой каталог маршрутов',
               prep='и скачай GPX из путеводителя, если у маршрута есть файл. До выезда открой трек в приложении с офлайн-картами и проверь его без интернета.',
               home='На главную', offline='Страница недоступна без связи',
               offlineHelp='Подключись к интернету и попробуй снова. Карта, маршруты и новости не скачиваются автоматически.',
               retry='Попробовать снова', brand='Велобюро'),
    'en': dict(title='Install Veloburo', skip='Skip to content',
               intro='Ride guides, bike finder and news in a separate window on Android.',
               button='Install app', help='Install from Chrome',
               steps=['Open this page in Chrome on Android, not inside a chat app.',
                      'Tap “Install app”. If there is no button, open Chrome’s ⋮ menu and choose “Install app” or “Add to Home screen”.',
                      'Confirm and open Veloburo from your Home screen.'],
               note='Pages and the detailed map need an internet connection. If you lose your connection, the app shows a retry screen.',
               saved='“Save” in the catalogue bookmarks a route. It does not download the GPX file.',
               routeLink='Open the route catalogue',
               prep='and download the GPX from the route guide if one is available. Before leaving, open the track in an app with offline maps and check that it works without internet access.',
               home='Home', offline='This page is unavailable offline',
               offlineHelp='Reconnect and try again. Maps, routes and news are not downloaded automatically.',
               retry='Try again', brand='Veloburo'),
}

def installation(lang, words):
    word={k:escape(v) for k,v in words.items() if isinstance(v,str)}
    root='./' if lang=='ru' else '../'
    steps=''.join(f'<li>{escape(step)}</li>' for step in words['steps'])
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{word['title']}</title>
<meta name="description" content="{word['intro']}">
<meta name="theme-color" content="#112839">
<link rel="manifest" href="{root}manifest.webmanifest">
<link rel="icon" href="{root}favicon.png?v=2">
<link rel="stylesheet" href="{root}assets/css/style.css?v=33">
<link rel="stylesheet" href="{root}assets/css/pwa.css">
<script defer src="{root}assets/js/pwa.js"></script>
</head>
<body>
<a class="skip" href="#main-content">{word['skip']}</a>
<main id="main-content" class="pwa-page" tabindex="-1">
  <div class="pwa-intro"><img class="pwa-logo" src="{root}assets/pwa/icon-192.png" width="192" height="192" alt="">
    <div><h1>{word['title']}</h1><p>{word['intro']}</p></div>
  </div>
  <div class="pwa-details">
    <button class="solid" type="button" data-pwa-install hidden>{word['button']}</button>
    <p data-pwa-status role="status"></p>
    <h2>{word['help']}</h2>
    <ol>{steps}</ol>
    <!-- Saving a catalogue entry and downloading a track are separate actions. -->
    <p>{word['note']} {word['saved']}</p>
    <p><a href="./routes.html">{word['routeLink']}</a> {word['prep']}</p>
    <p><a class="outline" href="./index.html">{word['home']}</a></p>
  </div>
</main>
</body></html>
'''

def offline(lang, w):
    word={k:escape(v) for k,v in w.items() if isinstance(v,str)}
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#112839">
<title>{word['offline']} | {word['brand']}</title>
<style>
* {{ box-sizing:border-box; }}
body {{ margin:0; color:#152b38; background:#f5f6f3; font:1rem/1.6 system-ui,sans-serif; }}
main {{ width:min(88%,540px); margin:clamp(52px,15vh,150px) auto; }}
h1 {{ line-height:1.13; font-size:clamp(1.7rem,6vw,2.5rem); }}
button {{ font:inherit; font-weight:700; color:#fff; background:#112839; border:0; border-radius:8px; padding:.7rem 1rem; min-height:44px; cursor:pointer; }}
</style>
</head>
<body><main>
<strong>{word['brand']}</strong><h1>{word['offline']}</h1><p>{word['offlineHelp']}</p>
<button type="button" onclick="location.reload()">{word['retry']}</button>
</main></body></html>
'''

for locale, words in NAME.items():
    page = ROOT / ('install.html' if locale=='ru' else 'en/install.html')
    page.write_text(installation(locale, words),encoding='utf-8')
    (ROOT/f'assets/pwa/offline-{locale}.html').write_text(offline(locale, words),encoding='utf-8')
