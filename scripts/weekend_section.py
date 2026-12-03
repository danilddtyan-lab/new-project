"""One bilingual weekend section, using the existing route-guide facts."""
from html import escape
from build_route_guides import ENGLISH, ROUTES, measures

FEATURED = (
    ('bishkek-yntymak-loop', 'Короткий круг по городу', 'A short city loop'),
    ('ortosai-hills', 'Грунт рядом с Бишкеком', 'Dirt near Bishkek'),
    ('chuy-ancient-cities', 'Длинный выезд', 'A longer ride'),
)
TEXT={
 'ru':('Куда поехать в выходные','Три идеи для поездки разной длины.','Весь каталог','Открыть путеводитель','Набор','Профиль из своего GPX','Выбрать GPX с высотами','Файл не отправляется. Показываем высоты из файла, не состояние дороги.','Провести точку по профилю','Нужен корректный GPX с высотами и минимум двумя точками в одном участке.','Профиль высот из GPX'),
 'en':('Where to ride this weekend','Three rides of different lengths.','All routes','Open guide','Climbing','Preview your GPX profile','Choose a GPX with elevation','The file stays here. This plots elevations from the file, not road conditions.','Play route profile','Choose a valid GPX with elevation and at least two points in one segment.','Elevation profile from GPX'),
}

def render_weekend(lang):
    title,intro,all_routes,open_guide,gain,profile,choose,note,play,bad,graph=TEXT[lang]
    rows={r['slug']:r for r in ROUTES}
    cards=[]
    for slug,ru,en in FEATURED:
        raw=rows[slug]
        data={**raw,**measures(raw,lang),**(ENGLISH[slug] if lang=='en' else {})}
        cards.append(f'''<article class="weekend-card">
  <p class="weekend-kind">{ru if lang=='ru' else en}</p>
  <h3>{escape(data['title'])}</h3>
  <dl><div><dt>{'Дистанция' if lang=='ru' else 'Distance'}</dt><dd>{escape(data['distance'])}</dd></div>
      <div><dt>{gain}</dt><dd>{escape(data['climb'])}</dd></div></dl>
  <p class="weekend-surface">{escape(data['surface'])}</p>
  <div class="weekend-actions"><a href="./route-guides/{slug}.html">{open_guide}</a>
  <button type="button" class="outline" data-save-ride="{slug}" aria-pressed="false" hidden>{'Сохранить' if lang=='ru' else 'Save'}</button></div>
</article>''')
    return f'''<section class="weekend-section" aria-labelledby="weekend-title" id="route-day" tabindex="-1">
 <div class="weekend-heading"><div><h2 id="weekend-title">{title}</h2><p>{intro}</p></div><a href="./routes.html">{all_routes}</a></div>
 <div class="weekend-grid">{''.join(cards)}</div>
 <details class="weekend-profile" data-weekend-profile data-bad="{bad}" data-title="{graph}" hidden>
  <summary>{profile}</summary>
  <p>{note}</p>
  <label>{choose}<input type="file" accept=".gpx,application/gpx+xml"></label>
  <p data-preview-status role="status"></p>
  <svg viewBox="0 0 640 170" aria-label="{graph}" role="img" hidden></svg>
  <button type="button" class="outline" data-profile-play hidden>{play}</button>
 </details>
</section>'''
