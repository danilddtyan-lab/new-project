# Ревизия сайта «Велобюро»: 4 декабря 2026

Срез репозитория: afcf439. Время: Бишкек. Анимация v2 внесена в main после ревизии; результат по старому первому экрану не переносится автоматически на v2.

## Приоритеты

1. **3D-карта без WebGL.** В проверочном Chrome карта показала сообщение «Карта не загрузилась». Кнопка повтора и поле GPX доступно, но отдельная лёгкая карта при полном отказе не показана. Причина отказа атласа в этом проходе не установлена. Следующее действие: дать читателю открываемый 2D-обзор без GPU и проверить его при слабом интернете.
2. **Главная и шапка.** При ошибке создания WebGL-контекста фото и переход к поездкам работают. Кроме общей шапки, в сцене есть вторая мини-навигация, которая повторяет часть ссылок. Оставить общую шапку; в сцене оставить управление рассказом. V2 отдельно проверить на физическом Android.
3. **Фото и статические ресурсы.** Перепроверить адреса без ответа, затем обрезку фото на телефоне и планшете. Отсутствие сетевого ответа в этой среде не означает 404 у читателей.
4. **Старая сборная страница.** monolith.html доступна, но не имеет английской пары. Сохранить прежний адрес; не считать её частью проверенных пар RU/EN.

## Покрытие

- HTTP 200: все 69 публичных страниц и две служебные офлайн-страницы. Сверены 34 пары RU/EN, адрес переключателя, язык документа и единая шапка. В опубликованном статическом HTML не найдено пропавших ссылок между полями/кнопками и ID их целей, дублирующихся ID и изображений без атрибута alt.
- На 69 публичных страницах в Chrome (1363 px) зафиксированы заголовки; не выявлено горизонтального переполнения и завершившихся ошибкой загрузок изображений на момент снимка DOM. Это не охватывает фото, запрашиваемые после прокрутки.
- 117 тегов изображений, у 30 пустой alt: это допустимо для декоративной картинки или картинки с дублирующим текстом. Не каждый случай проверен вручную. Проверена читаемость 55 растровых файлов репозитория, не качество кадрирования.
- Прогнаны 47 автотестов и проверки синтаксиса, локальных ссылок, общей шапки и структуры данных.

- Из 138 уникальных URL ресурсов в HTML ответили HTTP 200 130; по 8 сетевой ответ не получен.

- Статический анализ не нашёл 31 якорей: 22 создаёт лента новостей, остальные создаёт каталог. Идентификаторы новостей есть в данных, выборочно проверено поведение динамических секций.

## Ручные сценарии

- Главная → пропуск вступления → каталог → поиск «Суусамыр» → сравнение → путеводитель → тот же путеводитель EN. Запасная ссылка есть. Прямой файл отдельно скачан и распознан: GPX 1.1, 515 точек, спланированный маршрут, не запись проезда.
- Подбор: тестовая анкета «гравий, рост 196 см, вес 95 кг» вывела результат с оговоркой. Каталог рам: кнопка сравнения меняет состояние.
- Каталог покрышек: поиск Aspen показывает Aspen и Aspen ST; смена языка сохраняет раздел покрышек.
- Атлас, галерея, новости, Instagram, тренировки и установка: страницы открыты, но не проверены все интерактивные состояния. Покупки, входы, установка на физическом Android и публикация не выполнялись.

Не покрыто этим проходом: визуальная проверка всех фото, вся внешняя лента ссылок, реальные Android и планшет, отрисовка WebGL. Ни 60 FPS, ни отсутствие всех ошибок не подтверждены.

## Адреса ресурсов, не ответившие на момент проверки

- data/images/instagram/DgQL3sRGk_s.webp (пример: en/instagram.html).
- data/images/instagram/DgKkP4NjQeD.webp (пример: en/instagram.html).
- data/images/instagram/DgKCQJNnMax.webp (пример: en/instagram.html).
- data/images/instagram/DgImatjDT4U.webp (пример: en/instagram.html).
- data/images/instagram/DgIe037iAs9.webp (пример: en/instagram.html).
- data/images/instagram/DgHvblitZDC.webp (пример: en/instagram.html).
- assets/css/pwa.css (пример: en/install.html).
- assets/pwa/icon-192.png (пример: en/install.html).

## Публичные страницы с HTTP 200 и проверкой DOM в Chrome

- bags.html
- bikepacking-aerobars.html
- catalog.html
- champions-vlad-podofedov.html
- drivetrains.html
- en/bags.html
- en/bikepacking-aerobars.html
- en/catalog.html
- en/champions-vlad-podofedov.html
- en/drivetrains.html
- en/field-notes/bags.html
- en/field-notes/frames.html
- en/fit-guide.html
- en/gallery.html
- en/gear.html
- en/glossary/index.html
- en/index.html
- en/instagram.html
- en/install.html
- en/lev.html
- en/map.html
- en/marketplace.html
- en/meet-veloburo.html
- en/navigation-bike-computers.html
- en/news.html
- en/route-guides/bishkek-flagpole.html
- en/route-guides/bishkek-yntymak-loop.html
- en/route-guides/chuy-ancient-cities.html
- en/route-guides/ortosai-hills.html
- en/route-guides/suusamyr-kyzyl-oi.html
- en/routes.html
- en/selection.html
- en/self-supported-ultra.html
- en/seven-rivers-ultra-2027.html
- en/spinta-osh.html
- en/tideace.html
- en/tires.html
- en/training.html
- en/wheels.html
- field-notes/bags.html
- field-notes/frames.html
- fit-guide.html
- gallery.html
- gear.html
- glossary/index.html
- index.html
- instagram.html
- install.html
- lev.html
- map.html
- marketplace.html
- meet-veloburo.html
- monolith.html
- navigation-bike-computers.html
- news.html
- route-guides/bishkek-flagpole.html
- route-guides/bishkek-yntymak-loop.html
- route-guides/chuy-ancient-cities.html
- route-guides/ortosai-hills.html
- route-guides/suusamyr-kyzyl-oi.html
- routes.html
- selection.html
- self-supported-ultra.html
- seven-rivers-ultra-2027.html
- spinta-osh.html
- tideace.html
- tires.html
- training.html
- wheels.html
