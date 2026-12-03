'use strict';

const routeLang = document.documentElement.lang === 'en' ? 'en' : 'ru';
const routeRoot = document.body.dataset.root || './';
const routeFitPage = routeLang==='en' ? './selection.html' : routeRoot+'selection.html';
const routeWords = routeLang === 'en' ? {
  start:'Start',bike:'Find a bike',day:'one day',two:'1–2 days',km:'km',m:'m',
  unknown:'Elevation gain not listed',gain:'elevation gain',open:'Open on',guide:'Open route',
  count:'Routes',none:'No routes match these filters. Try another surface or duration.',
  failure:'The featured route did not load. The full list is available above.',expedition:'Map and route details',
  road:'Paved',gravel:'Gravel and paved',rough:'Unpaved'
} : {
  start:'Старт',bike:'Подобрать велосипед',day:'1 день',two:'1–2 дня',km:'км',m:'м',
  unknown:'Набор не указан',gain:'набор',open:'Открыть на',guide:'Открыть маршрут',
  count:'Маршрутов',none:'Таких маршрутов пока нет. Измените покрытие или длительность.',
  failure:'Маршрут дня не загрузился. Все маршруты доступны в каталоге.',expedition:'Карта и описание маршрута',
  road:'Асфальт',gravel:'Гравий и асфальт',rough:'Полный гравий'
};
// Guides keep a stable key when their external source changes.
const routeText = ride => routeLang === 'en' && typeof englishRoutes !== 'undefined' ?
  {...ride,...englishRoutes[ride.guide || ride.url]} : ride;

const kyrgyzRoutes = {
  road: {
    title:'Городское кольцо по Бишкеку',
    meta:'17 км · набор 160 м · преимущественно твёрдое покрытие',
    detail:'Кольцо из Октябрьского района с городскими улицами и велодорожкой. На отмеченных участках велосипед ведут пешком.',
    url:'https://www.komoot.com/smarttour/37049527', link:'Карта Komoot'
  },
  roadpacking: {
    title:'Сары-Могол — Дароот-Коргон',
    meta:'Алайская долина · около 61 км в одну сторону',
    detail:'Дорожный перегон между сёлами с видом на Заалайский хребет. Подходит как этап похода с ночёвкой, с отдельным планом возврата.',
    url:'https://kyrgyzmap.com/ru/route/sary-mogol-daroot-korgon-cycle-ru/', link:'Карта и GPX на KyrgyzMap'
  },
  gravel: {
    title:'Карагачёвая тропа',
    meta:'Бишкек · около 1,1 км · лёгкий грунтовый синглтрек',
    detail:'Короткий участок с небольшим перепадом высот. Подойдёт, чтобы проверить, как велосипед с багажом ведёт себя на узкой грунтовой тропе.',
    url:'https://www.trailforks.com/trails/karagachevaya-322508/', link:'Профиль тропы на Trailforks'
  },
  rough: {
    title:'Тропа к перевалу Электро',
    meta:'Иссык-Ата · около 2 км · MTB-синглтрек средней сложности',
    detail:'Пример узкой горной тропы. Для подбора сборки важны сцепление покрышек на грунте и устойчивость велосипеда с грузом.',
    url:'https://www.trailforks.com/trails/path-to-mountain-pass-elektro/', link:'Профиль тропы на Trailforks'
  },
  sand: {
    title:'Ак-Сай — Туз-Кёль',
    meta:'Около 21 км в одну сторону · сухие каньоны и берег',
    detail:'Маршрут через рыхлые участки южного берега Иссык-Куля. Это пример песчаного покрытия. Для обратной дороги авторы предлагают организовать трансфер.',
    url:'https://www.trailforks.com/route/salt-lake/', link:'Карта на Trailforks'
  }
};

const surface = document.querySelector('#fit-form select[name="surface"]');
const surfaceExample = document.getElementById('surface-example');
const surfacePlaceholder = surfaceExample?.innerHTML;
let selectedRouteExample;

function showSurfaceExample(route = kyrgyzRoutes[surface.value]) {
  if (routeLang === 'en' && route && !route.en && typeof fitRouteSamplesEn !== 'undefined') {
    route = {...route,...fitRouteSamplesEn[route.url]};
  }
  selectedRouteExample = route;
  surfaceExample.innerHTML = route ? `<p class="meta">${routeLang === 'en' ? 'EXAMPLE IN KYRGYZSTAN' : 'ПРИМЕР В КЫРГЫЗСТАНЕ'}</p>
    <h3>${route.title}</h3><p class="route-meta">${route.meta}</p>
    <p>${route.detail}</p><a href="${route.url}">${route.link}</a>` : surfacePlaceholder;
  document.getElementById('fit-result').hidden = true;
}

const now = new Date();
const timeZone = 'Asia/Bishkek';
const parts = new Intl.DateTimeFormat('en',{timeZone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
const date = Object.fromEntries(parts.map(({type,value}) => [type,value]));
const bishkekDay = Date.UTC(Number(date.year),Number(date.month)-1,Number(date.day)) / 86400000;
const routeQuery = new URLSearchParams(location.search);
if (surface) {
  surface.addEventListener('change',() => showSurfaceExample());
  const requestedSurface = routeQuery.get('surface');
  if (Object.hasOwn(kyrgyzRoutes,requestedSurface)) surface.value = requestedSurface;
  if (surface.value) showSurfaceExample();
}

const routeDayContent = document.getElementById('route-day-content');
const routeMetrics = r => r.km.toLocaleString(routeLang)+' '+routeWords.km+' · '+
  (routeLang==='en'?r.climb+' m climbing':'набор '+r.climb+' м')+' · '+r.coverage[routeLang];
if (routeDayContent || (surface && routeQuery.has('day'))) {
  fetch(routeRoot+'data/routes.json',{cache:'no-cache'})
    .then(response => {
      if (!response.ok) throw new Error('Routes unavailable');
      return response.json();
    })
    .then(routes => {
      const rawRoute = routes[bishkekDay % routes.length];
      const featuredRoute = {...rawRoute,...(routeLang === 'en'?rawRoute.en:{}),meta:routeMetrics(rawRoute)};
      if (routeDayContent) {
        document.getElementById('route-day-date').textContent = new Intl.DateTimeFormat(routeLang,{timeZone,day:'numeric',month:'long'}).format(now);
        routeDayContent.innerHTML = `<h3>${featuredRoute.title}</h3>
          <p class="route-meta">${routeWords.start}: ${featuredRoute.start} · ${featuredRoute.meta}</p>
          <p>${featuredRoute.detail}</p>
          <div class="route-actions"><a href="${featuredRoute.url}">${featuredRoute.link}</a>
          <a class="outline" href="${routeFitPage}?surface=${featuredRoute.surface}">${routeWords.bike}</a></div>`;
        if (featuredRoute.photo_id && typeof photoPlaceholder === 'function') {
          routeDayContent.append(photoPlaceholder(featuredRoute.photo_id,'Маршруты'));
        }
      } else if (!selectedRouteExample) {
        surface.value = featuredRoute.surface;
        showSurfaceExample(featuredRoute);
      }
    })
    .catch(() => {
      if (routeDayContent) routeDayContent.textContent = routeWords.failure;
    });
}

const routesGrid = document.getElementById('routes-grid');
if (routesGrid) {
  const providers = {
    'komoot.com':'Komoot', 'kyrgyzmap.com':'KyrgyzMap', 'trailforks.com':'Trailforks',
    'bikepackingkyrgyzstan.cc':'Bikepacking Kyrgyzstan', 'velomesto.kg':'Веломесто'
  };
  const rideId=ride=>ride.guide||ride.url;
  routesGrid.innerHTML = rideLibrary.map((raw,index) => {
    const ride = routeText(raw);
    const provider = providers[new URL(ride.url).hostname.replace(/^www\./,'')];
    const start = ride.points.split(' → ')[0].replace(/^День 1: /,'');
    const days = ride.days === 1 ? routeWords.day : routeWords.two;
    const distance = ride.km.toLocaleString(routeLang)+' '+routeWords.km;
    const elevation = ride.climb === null ? (routeLang==='en'?'Not listed':'Не указан') : '+'+ride.climb.toLocaleString(routeLang)+' '+routeWords.m;
    const facts = `<dl class="route-metrics"><div><dt>${routeLang==='en'?'Distance':'Дистанция'}</dt><dd>${distance}</dd></div>
      <div><dt>${routeLang==='en'?'Climbing':'Набор'}</dt><dd>${elevation}</dd></div></dl>`;
    const details = ride.guide
      ? `<a href="./route-guides/${ride.guide}.html">${routeWords.guide}</a>`
      : `<details><summary>${routeLang==='en'?'Route details':'Детали маршрута'}</summary>
        <p><strong>${routeWords.start}:</strong> ${start}</p><p>${ride.points}</p><p>${ride.detail}</p>
        <div class="route-actions"><a href="${ride.url}">${routeWords.open} ${provider}</a>
        <a href="${routeFitPage}?surface=${ride.category}">${routeWords.bike}</a></div></details>`;
    return `<article id="ride-${index}" class="route-row">
      <p class="ride-kind"><span>${routeWords[ride.category]}</span><span>${days}</span></p>
      <h3>${ride.title}</h3>${facts}${details}
      <button type="button" class="outline" aria-pressed="false" data-save-ride="${encodeURIComponent(rideId(ride))}" hidden>${routeLang==='en'?'Save':'Сохранить'}</button></article>`;
  }).join('');
  const filters = document.getElementById('ride-filters');
  function filterRides() {
    const {surface, days, maxKm, maxClimb, shape, savedOnly} = filters.elements;
    let count = 0;
    rideLibrary.forEach((ride,index) => {
      const match = (!surface.value || ride.category === surface.value)
        && (!days.value || ride.days === Number(days.value))
        && (!maxKm?.value || ride.km<=Number(maxKm.value))
        && (!maxClimb?.value || (Number.isFinite(ride.climb)&&ride.climb<=Number(maxClimb.value)))
        && (!shape?.value || ride.shape===shape.value)
        && (!savedOnly?.checked || (typeof WeekendSaved!=='undefined'&&WeekendSaved.has(rideId(ride))));
      routesGrid.children[index].hidden = !match;
      if (match) count++;
    });
    document.getElementById('ride-count').textContent = count ? routeWords.count+': '+count : routeWords.none;
  }
  if(typeof WeekendSaved!=='undefined')WeekendSaved.sync();
  document.addEventListener('veloburo-saved-change',filterRides);
  filters.addEventListener('input',filterRides);
  filters.addEventListener('change',filterRides);
  filters.addEventListener('reset',() => requestAnimationFrame(filterRides));
  filterRides();
}

const expeditionGrid = document.getElementById('expedition-grid');
if (expeditionGrid) {
  expeditionGrid.innerHTML = expeditions.map(routeText).map(route =>
    '<article class="card"><h3>'+route.title+'</h3><p class="meta">'+route.meta+'</p><p>'+route.detail+
    '</p><a href="'+route.url+'">'+routeWords.expedition+'</a></article>').join('');
}
