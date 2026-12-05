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
const rideTranslation = ride => typeof englishRoutes === 'undefined'
  ? undefined : englishRoutes[ride.guide || ride.url];
const routeText = ride => routeLang === 'en' ? {...ride,...rideTranslation(ride)} : ride;

const kyrgyzRoutes = {
  road: {
    title:'Городское кольцо по Бишкеку',
    meta:'Преимущественно твёрдое покрытие', dailyRide:'bishkek-city-loop',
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
let dailyRoutesRequest;

function loadDailyRoutes() {
  if (!dailyRoutesRequest) {
    dailyRoutesRequest = fetch(routeRoot+'data/routes.json',{cache:'no-cache'})
      .then(response => {
        if (!response.ok) throw new Error('Routes unavailable');
        return response.json();
      })
      .catch(error => {
        dailyRoutesRequest = undefined;
        throw error;
      });
  }
  return dailyRoutesRequest;
}

const routeMetrics = r => r.km.toLocaleString(routeLang)+' '+routeWords.km+' · '+
  (routeLang==='en'?r.climb+' m climbing':'набор '+r.climb+' м')+' · '+r.coverage[routeLang];

function showSurfaceExample(route = kyrgyzRoutes[surface.value]) {
  if (routeLang === 'en' && route && !route.en && typeof fitRouteSamplesEn !== 'undefined') {
    route = {...route,...fitRouteSamplesEn[route.url]};
  }
  selectedRouteExample = route;
  surfaceExample.innerHTML = route ? `<p class="meta">${routeLang === 'en' ? 'EXAMPLE IN KYRGYZSTAN' : 'ПРИМЕР В КЫРГЫЗСТАНЕ'}</p>
    <h3>${route.title}</h3><p class="route-meta">${route.meta}</p>
    <p>${route.detail}</p><a href="${route.url}">${route.link}</a>` : surfacePlaceholder;
  document.getElementById('fit-result').hidden = true;
  if (route?.dailyRide) {
    // Keep the qualitative example usable offline, and never replace a newer selection.
    loadDailyRoutes().then(routes => {
      if (selectedRouteExample !== route) return;
      const shared = routes.find(entry => entry.id === route.dailyRide);
      if (!shared) return;
      const meta = routeMetrics(shared);
      surfaceExample.querySelector('.route-meta').textContent = meta;
      selectedRouteExample = {...route,meta};
    }).catch(() => {});
  }
}

const now = new Date();
const timeZone = 'Asia/Bishkek';
const parts = new Intl.DateTimeFormat('en',{timeZone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
const date = Object.fromEntries(parts.map(({type,value}) => [type,value]));
const bishkekDay = Date.UTC(Number(date.year),Number(date.month)-1,Number(date.day)) / 86400000;
const routeQuery = new URLSearchParams(location.search);
const fitLanguage = surface && document.querySelector('a.language-link');
const fitLanguageHref = fitLanguage?.getAttribute('href');

// Carry only public route context. Height, rider weight and other inputs stay off the URL.
function fitLanguageTarget(href, base, selection, useDaily = false) {
  const target = new URL(href, base);
  if (useDaily) target.searchParams.set('day','1');
  else if (Object.hasOwn(kyrgyzRoutes,selection)) target.searchParams.set('surface',selection);
  return target.href;
}

function syncFitLanguage(useDaily = false) {
  if (fitLanguageHref) fitLanguage.href = fitLanguageTarget(fitLanguageHref,document.baseURI,surface.value,useDaily);
}

if (surface) {
  surface.addEventListener('change',() => {
    showSurfaceExample();
    syncFitLanguage();
  });
  const requestedSurface = routeQuery.get('surface');
  if (Object.hasOwn(kyrgyzRoutes,requestedSurface)) surface.value = requestedSurface;
  if (surface.value) showSurfaceExample();
  syncFitLanguage(!surface.value && routeQuery.has('day'));
}

const routeDayContent = document.getElementById('route-day-content');
if (routeDayContent || (surface && routeQuery.has('day'))) {
  loadDailyRoutes()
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

// Keep search and ordering independent of the DOM for regression tests.
// Treat the different dashes used in local place names as word separators.
const normalizeRideSearch = value => String(value ?? '').toLowerCase()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[ё]/g,'е').replace(/[-\u2010-\u2015\u2212]+/g,' ').trim();
function rideMatchesSearch(raw, translated, query) {
  const haystack = normalizeRideSearch([raw.title,raw.points,translated.title,translated.points].join(' '));
  return normalizeRideSearch(query).split(/\s+/).every(word => haystack.includes(word));
}
function rideMatchesCatalogQuery(ride, query) {
  // The interface language controls the labels, not the searchable place names.
  return rideMatchesSearch(ride, rideTranslation(ride) || {}, query);
}
function rideOrder(a,b,sort) {
  if(sort === 'distance') return a.km-b.km;
  if(sort === 'distance-desc') return b.km-a.km;
  if(sort === 'climb') return (Number.isFinite(a.climb)?a.climb:Infinity) -
    (Number.isFinite(b.climb)?b.climb:Infinity) || 0;
  return 0;
}
function updateRideVisibility(row, visible, fallback) {
  // For example, removing a saved ride can hide the button that held focus.
  // Move focus before hiding its row so keyboard readers don't restart at the top.
  if (!visible && row.contains(document.activeElement)) fallback.focus();
  row.hidden = !visible;
}
// Name the destination for routes that open on an external service.
const routeProviders = {
  'komoot.com':'Komoot', 'kyrgyzmap.com':'KyrgyzMap', 'trailforks.com':'Trailforks',
  'bikepackingkyrgyzstan.cc':'Bikepacking Kyrgyzstan',
  'velomesto.kg':routeLang === 'en' ? 'VeloMesto' : 'Веломесто'
};
function routeProvider(url) {
  const host = new URL(url).hostname.replace(/^www\./,'');
  return routeProviders[host] || host;
}

// In the comparison panel, link lists need both the destination and the route name.
function createComparisonRouteLink(ride) {
  const link = document.createElement('a');
  link.href = ride.guide ? './route-guides/'+ride.guide+'.html' : ride.url;
  link.textContent = ride.guide ? routeWords.guide : routeWords.open+' '+routeProvider(ride.url);
  link.setAttribute('aria-label',link.textContent+': '+ride.title);
  return link;
}

const routesGrid = document.getElementById('routes-grid');
if (routesGrid) {
  const rideId=ride=>ride.guide||ride.url;
  routesGrid.innerHTML = rideLibrary.map((raw,index) => {
    const ride = routeText(raw);
    const provider = routeProvider(ride.url);
    const start = ride.points.split(' → ')[0].replace(/^День 1: /,'');
    const days = ride.days === 1 ? routeWords.day : routeWords.two;
    const distance = ride.km.toLocaleString(routeLang)+' '+routeWords.km;
    const elevation = ride.climb === null ? (routeLang==='en'?'Not listed':'Не указан') : '+'+ride.climb.toLocaleString(routeLang)+' '+routeWords.m;
    const facts = `<dl class="route-metrics"><div><dt>${routeLang==='en'?'Distance':'Дистанция'}</dt><dd>${distance}</dd></div>
      <div><dt>${routeLang==='en'?'Climbing':'Набор'}</dt><dd>${elevation}</dd></div></dl>`;
    // Combine each visible action with its route title for screen-reader lists.
    // Keep the existing route anchors stable and the Save label in sync with its text.
    const titleId = `ride-${index}-title`;
    const actionName = action => `id="ride-${index}-${action}" aria-labelledby="ride-${index}-${action} ${titleId}"`;
    const details = ride.guide
      ? `<a ${actionName('guide')} href="./route-guides/${ride.guide}.html">${routeWords.guide}</a>`
      : `<details><summary ${actionName('details')}>${routeLang==='en'?'Route details':'Детали маршрута'}</summary>
        <p><strong>${routeWords.start}:</strong> ${start}</p><p>${ride.points}</p><p>${ride.detail}</p>
        <div class="route-actions"><a href="${ride.url}">${routeWords.open} ${provider}</a>
        <a href="${routeFitPage}?surface=${ride.category}">${routeWords.bike}</a></div></details>`;
    return `<article id="ride-${index}" class="route-row">
      <p class="ride-kind"><span>${routeWords[ride.category]}</span><span>${days}</span></p>
      <h3 id="${titleId}">${ride.title}</h3>${facts}${details}
      <button type="button" ${actionName('save')} class="outline" aria-pressed="false" data-save-ride="${encodeURIComponent(rideId(ride))}" hidden>${routeLang==='en'?'Save':'Сохранить'}</button>
      <button type="button" ${actionName('compare')} class="outline route-compare-toggle" aria-pressed="false" data-compare-ride="${index}">${routeLang==='en'?'Compare':'Сравнить'}</button></article>`;
  }).join('');
  const filters = document.getElementById('ride-filters');
  const rows = Array.from(routesGrid.children);
  const en = routeLang === 'en';
  const searchControls = document.createElement('div');
  searchControls.className = 'route-discovery';
  searchControls.innerHTML = en
    ? '<label>Find a route<input type="search" name="routeSearch" placeholder="Bishkek, Suusamyr…" autocomplete="off"></label><label>Sort by<select name="routeSort"><option value="">Editorial order</option><option value="distance">Shortest first</option><option value="distance-desc">Longest first</option><option value="climb">Least climbing first</option></select></label>'
    : '<label>Найти маршрут<input type="search" name="routeSearch" placeholder="Бишкек, Суусамыр…" autocomplete="off"></label><label>Сортировка<select name="routeSort"><option value="">Порядок редакции</option><option value="distance">Сначала короткие</option><option value="distance-desc">Сначала длинные</option><option value="climb">Сначала меньший набор</option></select></label>';
  filters.prepend(searchControls);
  filters.addEventListener('submit', event => event.preventDefault());

  const selected = new Set();
  const comparePanel = document.createElement('section');
  comparePanel.className = 'route-comparison';
  comparePanel.setAttribute('aria-labelledby','route-compare-heading');
  comparePanel.innerHTML = en
    ? '<div class="route-comparison-head"><h3 id="route-compare-heading">Compare routes</h3><button type="button" class="outline" data-clear-comparison hidden>Clear selection</button></div><p role="status" data-compare-status></p><div class="route-comparison-grid"></div>'
    : '<div class="route-comparison-head"><h3 id="route-compare-heading">Сравнение маршрутов</h3><button type="button" class="outline" data-clear-comparison hidden>Очистить выбор</button></div><p role="status" data-compare-status></p><div class="route-comparison-grid"></div>';
  routesGrid.before(comparePanel);
  const compareGrid = comparePanel.querySelector('.route-comparison-grid');
  const compareStatus = comparePanel.querySelector('[data-compare-status]');
  const clearComparison = comparePanel.querySelector('[data-clear-comparison]');
  const compareButtons = rows.map(row => row.querySelector('[data-compare-ride]'));
  function addCompareFact(dl,label,value) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    dl.append(dt,dd);
  }
  function renderComparison() {
    compareStatus.textContent = selected.size
      ? (en ? 'Selected: ' : 'Выбрано: ')+selected.size+'/3'
      : (en ? 'Select up to three routes below to compare distance, climbing and surface.' : 'Выберите до трёх маршрутов ниже, чтобы сравнить дистанцию, набор и покрытие.');
    clearComparison.hidden = !selected.size;
    compareGrid.replaceChildren();
    for (const index of selected) {
      const ride = routeText(rideLibrary[index]);
      const article = document.createElement('article');
      const title = document.createElement('h4');
      title.textContent = ride.title;
      const dl = document.createElement('dl');
      addCompareFact(dl,en?'Distance':'Дистанция',ride.km.toLocaleString(routeLang)+' '+routeWords.km);
      addCompareFact(dl,en?'Climbing':'Набор',Number.isFinite(ride.climb)?ride.climb.toLocaleString(routeLang)+' '+routeWords.m:routeWords.unknown);
      addCompareFact(dl,en?'Surface':'Покрытие',routeWords[ride.category]);
      addCompareFact(dl,en?'Duration':'Длительность',ride.days===1?routeWords.day:routeWords.two);
      addCompareFact(dl,en?'Route type':'Тип',ride.shape==='loop'?(en?'Loop':'Кольцо'):ride.shape==='oneway'?(en?'One way':'В одну сторону'):(en?'Not listed':'Не указан'));
      article.append(title,dl,createComparisonRouteLink(ride));
      compareGrid.append(article);
    }
    compareButtons.forEach((button,index) => {
      button.setAttribute('aria-pressed',String(selected.has(index)));
      button.disabled = selected.size===3&&!selected.has(index);
    });
  }
  compareButtons.forEach((button,index) => button.addEventListener('click',() => {
    if(selected.has(index)) selected.delete(index);
    else if(selected.size<3) selected.add(index);
    renderComparison();
  }));
  clearComparison.addEventListener('click',() => {
    selected.clear();
    renderComparison();
    filters.elements.routeSearch.focus();
  });
  renderComparison();

  function filterRides() {
    const {surface, days, maxKm, maxClimb, shape, savedOnly, routeSearch, routeSort} = filters.elements;
    let count = 0;
    rideLibrary.forEach((ride,index) => {
      const match = (!surface.value || ride.category === surface.value)
        && (!days.value || ride.days === Number(days.value))
        && (!maxKm?.value || ride.km<=Number(maxKm.value))
        && (!maxClimb?.value || (Number.isFinite(ride.climb)&&ride.climb<=Number(maxClimb.value)))
        && (!shape?.value || ride.shape===shape.value)
        && (!savedOnly?.checked || (typeof WeekendSaved!=='undefined'&&WeekendSaved.has(rideId(ride))))
        && rideMatchesCatalogQuery(ride,routeSearch.value);
      updateRideVisibility(rows[index], match, routeSearch);
      if (match) count++;
    });
    const ordered = rows.map((row,index)=>({row,index})).sort((a,b)=>
      rideOrder(rideLibrary[a.index],rideLibrary[b.index],routeSort.value)||a.index-b.index);
    ordered.forEach(({row},position) => {
      if(routesGrid.children[position]!==row) routesGrid.insertBefore(row,routesGrid.children[position]||null);
    });
    document.getElementById('ride-count').textContent = count ? routeWords.count+': '+count :
      (en?'No matching routes. Change the search or reset filters.':'Маршруты не найдены. Измените запрос или сбросьте фильтры.');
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
