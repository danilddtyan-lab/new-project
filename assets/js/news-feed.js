'use strict';

const pageSize = 12;
const slideInterval = 60_000;

function newsPriority(item) {
  if (item.category === 'запчасти') return 2;
  return item.region === 'Кыргызстан' ? 0 : 1;
}

const newsEn = document.documentElement.lang === 'en';
const newsRoot = document.body.dataset.root || './';
const newsCopy = newsEn ? {
  category:{'гонки':'Races','гонщики':'Riders','снаряжение':'Equipment','маршруты':'Routes',
    'события':'Events','новинки':'New products','запчасти':'Parts'},
  region:{'Кыргызстан':'Kyrgyzstan','международные':'International'},
  source:{'Велобюро в Instagram':'Veloburo on Instagram','проверено владельцем сайта':'Verified by the site owner',
    'Федерация велоспорта Кыргызстана':'Cycling Federation of Kyrgyzstan'},
  newTab:' (opens in a new tab)', unverified:'Unverified', read:'Read the source', article:'Read the article',
  count:(shown,total)=>`Showing ${shown} of ${total}`, empty:'No news matches those filters.',
  noNews:'No news yet.', slide:(index,total)=>`Story ${index} of ${total}`,
  error:'Could not load news. Reload the page to try again.',
} : {
  category:{},region:{},source:{},newTab:' (откроется в новой вкладке)',unverified:'Не проверено',
  read:'Читать',article:'Читать статью',count:(shown,total)=>`Показано: ${shown} из ${total}`,
  empty:'По вашему запросу новостей нет.',noNews:'Новостей пока нет.',
  slide:(index,total)=>`Новость ${index} из ${total}`,error:'Не удалось загрузить новости. Обновите страницу.',
};
const newsTitle = item => item.en?.title || item.title;
const newsAsset = path => path?.startsWith('./') ? newsRoot+path.slice(2) : path;
const formatter = new Intl.DateTimeFormat(newsEn?'en-GB':'ru',{dateStyle:'long',timeZone:'UTC'});
const carousel = document.getElementById('headline-news');
const archive = document.getElementById('news-list');
const newsStatus = document.getElementById('feed-status');

function sourceLink(item,label,newTab = false) {
  if (!item.url) return null;
  const link = document.createElement('a');
  link.href = item.url;
  link.textContent = label;
  if (newTab) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label',label+newsCopy.newTab);
  }
  return link;
}

function createNewsCard(item,headline = false) {
  const card = document.createElement('article');
  card.className = headline ? 'headline-card' : 'card feed-card';
  if (!headline) card.id = item.id;
  const meta = document.createElement('p');
  meta.className = 'meta';
  const time = document.createElement('time');
  time.dateTime = item.date;
  time.textContent = formatter.format(new Date(item.date+'T00:00:00Z'));
  const category = newsCopy.category[item.category] || item.category;
  const region = newsCopy.region[item.region] || item.region;
  if (headline) {
    meta.append(time,' · '+category+' · '+region);
  } else {
    // Metadata wraps as complete labels in a narrow news column.
    const facet = label => {
      const field = document.createElement('span');
      field.textContent = label;
      return field;
    };
    meta.append(time,facet(category),facet(region));
  }
  const title = document.createElement(headline ? 'h3' : 'h2');
  title.textContent = newsTitle(item);
  const summary = document.createElement('p');
  if (headline) summary.className = 'headline-summary';
  summary.textContent = item.en?.summary || item.summary;
  if (newsEn && !item.en) title.lang = summary.lang = 'ru';
  let illustration;
  if (item.image_url) {
    illustration = document.createElement('img');
    illustration.className = 'news-illustration news-photo';
    illustration.src = newsAsset(item.image_url);
    illustration.alt = item.en?.image_alt || item.image_alt;
    if (newsEn && !item.en?.image_alt) illustration.lang = 'ru';
    illustration.loading = headline ? 'eager' : 'lazy';
    illustration.decoding = 'async';
  } else {
    illustration = photoPlaceholder('news:'+item.id,item.category);
    illustration.classList.add('news-illustration');
    illustration.dataset.illustration = {
      'гонки':'route','гонщики':'bike','снаряжение':'bag','маршруты':'route',
      'события':'bike','новинки':'bike','запчасти':'drivetrain'
    }[item.category] || 'bike';
    if (item.id === 'lev-broken-brakes-hype-67') illustration.dataset.illustration = 'wheel';
  }
  // Keep the home carousel unchanged; the index gives text its own reading column.
  const content = headline ? card : document.createElement('div');
  if (!headline) content.className = 'feed-copy';
  content.append(meta,title,summary);
  if (!item.verified) {
    const badge = document.createElement('span');
    badge.className = 'feed-unverified';
    badge.textContent = newsCopy.unverified;
    content.append(badge);
  }
  const sourceName = newsCopy.source[item.source_name] || item.source_name;
  const articleRu = newsEn && !item.en?.article;
  const articleLabel = newsCopy.article+(articleRu?' (RU)':'');
  const link = item.article_path
    ? sourceLink({url:articleRu?newsAsset(item.article_path):item.article_path},articleLabel)
    : sourceLink({url:newsAsset(item.url)},headline?newsCopy.read:sourceName,headline);
  if (item.article_path) {
    link.setAttribute('aria-label',articleLabel+': '+newsTitle(item));
    if (articleRu) link.hreflang = 'ru';
  }
  if (!link && !headline) {
    const source = document.createElement('p');
    source.className = 'meta';
    source.textContent = sourceName;
    content.append(source);
  }
  if (link) {
    if (headline) link.className = 'solid';
    content.append(link);
  }
  if (headline) card.prepend(illustration);
  else card.append(content,illustration);
  return card;
}

// Share fixed editorial filters through the existing deep-link parameters.
function newsLanguageDestination(href, {category,region}, target) {
  const destination = new URL(href);
  for (const [name,value] of Object.entries({category,region})) {
    if (value) destination.searchParams.set(name,value);
    else destination.searchParams.delete(name);
  }
  // Free-form search text stays on this page, out of the language link.
  destination.searchParams.delete('q');
  destination.hash = target;
  return destination.href;
}

function showArchive(items) {
  const form = document.getElementById('news-filters');
  const more = document.getElementById('news-more');
  const {category,region,search} = form.elements;
  const query = new URLSearchParams(location.search);
  const languageLink = document.querySelector('.language-link');
  for (const name of ['category','region']) {
    const field = form.elements[name];
    const value = query.get(name);
    if ([...field.options].some(option => option.value === value)) field.value = value;
  }
  search.value = query.get('q') || '';
  let limit;
  let filtered;

  function appendPage() {
    const offset = archive.children.length;
    archive.append(...filtered.slice(offset,limit).map(item => createNewsCard(item)));
    more.hidden = archive.children.length >= filtered.length;
    newsStatus.textContent = filtered.length
      ? newsCopy.count(archive.children.length,filtered.length)
      : newsCopy.empty;
  }

  function currentTarget() {
    const hash = location.hash.slice(1);
    return hash === 'vlad-podofedov' ? 'srmr-2026-kyrgyz-pair-win' : hash;
  }

  function syncLanguageTarget() {
    if (!languageLink) return;
    const id = currentTarget();
    // A newly chosen filter can hide the anchored story. Don't let the
    // language switch restore that story at the expense of the filter.
    const target = items.some(item => item.id === id) && !filtered.some(item => item.id === id) ? '' : id;
    languageLink.href = newsLanguageDestination(languageLink.href,
      {category:category.value,region:region.value},target);
  }

  function render(target) {
    const titleQuery = search.value.trim().toLocaleLowerCase();
    filtered = items.filter(item =>
      (!category.value || category.value === item.category) &&
      (!region.value || region.value === item.region) &&
      [item.title,newsTitle(item)].some(title=>title.toLocaleLowerCase().includes(titleQuery)));
    const targetIndex = target ? filtered.findIndex(item => item.id === target) : -1;
    limit = Math.max(1,Math.ceil((targetIndex+1)/pageSize))*pageSize;
    archive.replaceChildren();
    appendPage();
    syncLanguageTarget();
  }

  function showTarget() {
    const id = currentTarget();
    if (id && items.some(item => item.id === id)) {
      if (!filtered.some(item => item.id === id)) form.reset();
      if (!document.getElementById(id)) render(id);
      document.getElementById(id)?.scrollIntoView();
    }
    syncLanguageTarget();
  }

  form.addEventListener('change',() => render());
  search.addEventListener('input',() => render());
  form.addEventListener('submit',event => event.preventDefault());
  more.addEventListener('click',() => {
    const firstNew = archive.children.length;
    limit += pageSize;
    appendPage();
    const card = archive.children[firstNew];
    card.tabIndex = -1;
    card.focus();
  });
  form.hidden = false;
  render();
  showTarget();
  window.addEventListener('hashchange',showTarget);
}

function showCarousel(items) {
  if (!items.length) {
    newsStatus.textContent = newsCopy.noNews;
    return;
  }
  const slide = document.getElementById('headline-slide');
  const controls = document.getElementById('headline-controls');
  const dots = document.getElementById('headline-dots');
  const pause = document.getElementById('headline-pause');
  let position = 0;
  let timer;
  let hovered = false;
  let focused = carousel.matches(':focus-within');
  let manuallyPaused = false;
  let touch;
  let swipedAt = -Infinity;

  function stop() {
    clearInterval(timer);
    timer = undefined;
  }
  function restart() {
    stop();
    if (items.length >= 2 && !hovered && !focused && !manuallyPaused && !document.hidden && carousel.isConnected) {
      timer = setInterval(() => show(position+1),slideInterval);
    }
  }
  function show(index,announce = false) {
    position = (index+items.length)%items.length;
    slide.replaceChildren(createNewsCard(items[position],true));
    const start = Math.max(0,Math.min(position-2,items.length-5));
    [...dots.children].forEach((button,i) => {
      button.hidden = i < start || i >= start+5;
      button.setAttribute('aria-current',String(i === position));
    });
    document.getElementById('headline-count').textContent = (position+1)+' / '+items.length;
    if (announce) {
      newsStatus.textContent = newsCopy.slide(position+1,items.length)+'. '+newsTitle(items[position]);
      restart();
    }
  }

  if (items.length >= 2) {
    items.forEach((item,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label',newsCopy.slide(index+1,items.length)+': '+newsTitle(item));
      button.addEventListener('click',() => show(index,true));
      dots.append(button);
    });
    controls.hidden = false;
    for (const button of controls.querySelectorAll('[data-step]')) {
      button.addEventListener('click',() => show(position+Number(button.dataset.step),true));
    }
    pause.addEventListener('click',() => {
      manuallyPaused = !manuallyPaused;
      pause.setAttribute('aria-pressed',String(manuallyPaused));
      restart();
    });
    carousel.addEventListener('pointerenter',event => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
        hovered = true;
        restart();
      }
    });
    carousel.addEventListener('pointerleave',() => {
      hovered = false;
      restart();
    });
    carousel.addEventListener('focusin',() => {
      focused = true;
      restart();
    });
    carousel.addEventListener('focusout',event => {
      focused = carousel.contains(event.relatedTarget);
      restart();
    });
    slide.addEventListener('pointerdown',event => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        touch = {id:event.pointerId,x:event.clientX,y:event.clientY};
      }
    });
    slide.addEventListener('pointercancel',() => { touch = undefined; });
    slide.addEventListener('pointerup',event => {
      if (touch?.id !== event.pointerId) return;
      const x = event.clientX-touch.x;
      const y = event.clientY-touch.y;
      touch = undefined;
      if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)*1.4) {
        swipedAt = performance.now();
        show(position+(x < 0 ? 1 : -1),true);
      }
    });
    slide.addEventListener('click',event => {
      if (performance.now()-swipedAt < 400 && event.detail > 0) {
        event.preventDefault();
        event.stopPropagation();
      }
    },true);
    document.addEventListener('visibilitychange',restart);
    window.addEventListener('pagehide',stop);
    const removal = new MutationObserver(() => {
      if (carousel.isConnected) return;
      stop();
      removal.disconnect();
      document.removeEventListener('visibilitychange',restart);
      window.removeEventListener('pagehide',stop);
      window.removeEventListener('pageshow',restart);
    });
    removal.observe(document.body,{childList:true,subtree:true});
    window.addEventListener('pageshow',restart);
  }
  show(0);
  restart();
}

function fetchNews(name) {
  return fetch(newsRoot+'data/'+name+'.json', {cache:'no-cache'}).then(response => {
    if (!response.ok) throw new Error('News request failed: '+response.status);
    return response.json();
  });
}

// The Russian feed owns the records; translations add copy, not availability.
const newsTranslations = newsEn ? fetchNews('news.en').catch(() => null) : null;
Promise.all([fetchNews('news'),newsTranslations])
  .then(([items,english]) => {
    if (english) items = items.map(item=>({...item,en:english[item.id]}));
    const notice = document.getElementById('news-translation-notice');
    if (notice) notice.hidden = Boolean(english);
    items.sort((a,b) => newsPriority(a)-newsPriority(b) || b.date.localeCompare(a.date));
    if (carousel) showCarousel(items);
    if (archive) showArchive(items);
  })
  .catch(() => {
    newsStatus.textContent = newsCopy.error;
    newsStatus.classList.remove('feed-sr-only');
  });
