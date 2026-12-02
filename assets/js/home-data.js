'use strict';

const homeLang = document.documentElement.lang === 'en' ? 'en' : 'ru';
const homeRoot = document.body.dataset.root || './';
const homeEn = homeLang==='en';
const homeDate = new Intl.DateTimeFormat(homeLang,{timeZone:'UTC'});
const homeWords = homeEn ? {
  includes:'Frame, fork and drivetrain', extras:'Separate: wheels, tyres, handlebar, stem, saddle and pedals.',
  compatibility:'Components and compatibility', external:'external site', nbkr:'NBKR exchange rate',
  components:['Frame','Fork','Drivetrain'], extrasList:['Brakes, if not included','Shipping and duties'],
  error:'Build ideas could not load. The bike finder is linked below.'
} : {
  includes:'Рама, вилка и трансмиссия',extras:'Отдельно: колёса, покрышки, руль, вынос, седло и педали.',
  compatibility:'Состав и совместимость',external:'внешний сайт',nbkr:'Курс НБКР',
  error:'Сборки не загрузились. Индивидуальный подбор доступен по ссылке ниже.'
};
const homeTerms = {
  UDH:'Универсальный сменный держатель заднего переключателя.',
  T47:'Резьбовой стандарт каретки с диаметром резьбы 47 мм.',
  'BSA 68':'Английская резьба каретки для стакана шириной 68 мм.',
  Boost:'Стандарт ширины втулок: 110 мм спереди и 148 мм сзади.',
  'Flat Mount':'Плоское крепление дискового тормоза.',
  'Micro Spline':'Барабан кассеты Shimano с 23 шлицами, в том числе под звезду на 10 зубьев.',
  HG:'Семейство кассет и барабанов Shimano Hyperglide. Сверьте конкретную версию.',
  '15×100':'Сквозная передняя ось диаметром 15 мм для втулки шириной 100 мм.'
};

function homeElement(tag,text,className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function homeTechText(element,text) {
  if (homeEn) { element.append(text); return; }
  const terms = new RegExp('('+Object.keys(homeTerms).join('|')+')','g');
  for (const piece of text.split(terms)) {
    if (!Object.hasOwn(homeTerms,piece)) {
      element.append(piece);
      continue;
    }
    const term = homeElement('a',piece,'tech-term');
    term.href = homeRoot+'glossary/#'+piece.toLowerCase().replaceAll(' ','-').replace('×','x');
    term.title = homeTerms[piece];
    element.append(term);
  }
}

function homeExternal(url,label) {
  const link = homeElement('a',label+' ↗');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label',label+' ('+homeWords.external+')');
  return link;
}

function homeBuildCard(build) {
  const tr = homeEn && typeof englishBuilds!=='undefined' ? englishBuilds[build.id] : null;
  const article = homeElement('article','', 'card build-card');
  article.append(homeElement('h3',tr?.title || build.title),homeElement('p',build.model,'meta'),
    homeElement('p',homeWords.includes),
    homeElement('strong',dualPrice(build.price,build.currency)),
    homeElement('p',homeWords.extras));
  const details = homeElement('details');
  details.append(homeElement('summary',homeWords.compatibility));
  const includes = homeElement('ul');
  for (const [index,component] of build.includes.entries()) {
    const row = homeElement('li');
    row.append(homeElement('strong',(homeWords.components?.[index] || component.label)+'. '));
    homeTechText(row,tr?.descriptions[index] || component.description);
    includes.append(row);
  }
  const compatibility = homeElement('p');
  homeTechText(compatibility,tr?.compatibility || build.compatibility);
  const links = homeElement('div','','product-links');
  links.append(...build.links.map((link,index) => homeExternal(link.url,tr?.linkLabels[index] || link.label)));
  details.append(includes,compatibility,links);
  article.append(details);
  return article;
}

fetch(homeRoot+'data/builds.json',{cache:'no-cache'})
  .then(response => {
    if (!response.ok) throw new Error('Builds unavailable');
    return response.json();
  })
  .then(data => {
    const date = iso => homeDate.format(new Date(iso+'T00:00:00Z'));
    const prices = homeEn ? 'Prices as of '+date(data.priceDate)+(data.pricesVerified ? ', manually checked.' : ', approximate.') :
      'Цены на '+date(data.priceDate)+(data.pricesVerified ? ', проверены вручную.' : ', ориентировочные.');
    document.getElementById('home-trust').textContent = prices+(homeEn?' Data updated ':' Данные обновлены ')+date(data.updated)+'.';
    const rate = homeExternal(priceRates.source,homeWords.nbkr);
    const note = homeElement('p','','meta');
    note.append(rate,' · '+priceRates.USD.toLocaleString(homeLang)+(homeEn?' KGS per USD on ':' сом за 1 USD на ')+priceRates.date+'.');
    const grid = homeElement('div','','build-card-grid');
    grid.append(...data.builds.map(homeBuildCard));
    document.getElementById('builds-content').replaceChildren(
      grid,note,homeElement('p',(homeWords.extrasList || data.extras.slice(2)).join(' · '),'meta'));

  })
  .catch(() => {
    document.getElementById('builds-content').textContent = homeWords.error;
  });
