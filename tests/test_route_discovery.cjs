const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const context=vm.createContext({
  document:{documentElement:{lang:'ru'},body:{dataset:{}},querySelector:()=>null,getElementById:()=>null},
  location:{search:''},URLSearchParams,Intl,Date
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/js/routes.js'),'utf8'),context);
const {rideMatchesSearch,rideOrder}=context;
const raw={title:'Кызыл-Ой',points:'Суусамыр → Кожомкул',km:40.1,climb:null};
const translated={title:'Kyzyl-Oi',points:'Suusamyr → Kojomkul'};
test('search includes both languages and route points',()=>{
  assert.equal(rideMatchesSearch(raw,translated,' СУУСАМЫР Кызыл '),true);
  assert.equal(rideMatchesSearch(raw,translated,'suusamyr'),true);
  assert.equal(rideMatchesSearch(raw,translated,'Бишкек'),false);
  assert.equal(rideMatchesSearch(raw,translated,''),true);
});
test('search ignores yo and accent differences',()=>{
  assert.equal(rideMatchesSearch({title:'Кёкёмерен'}, {title:'Kökömeren'}, 'кекемерен'),true);
  assert.equal(rideMatchesSearch({title:'Кёкёмерен'}, {title:'Kökömeren'}, 'kokomeren'),true);
});
test('sort distances and put unknown climbing last without treating it as zero',()=>{
  const short={km:11,climb:0};
  assert.ok(rideOrder(raw,short,'distance')>0);
  assert.ok(rideOrder(raw,short,'distance-desc')<0);
  assert.ok(rideOrder(raw,short,'climb')>0);
  assert.equal(rideOrder(raw,{climb:null},'climb'),0);
  assert.equal(rideOrder(raw,short,''),0);
});

for (const language of ['ru','en']) {
  test('each route action identifies its route in the accessible name (' + language + ')', () => {
    // Capture the catalogue markup before the later filter widgets mount.
    let rendered;
    const complete = new Error('catalogue rendered');
    const grid = { set innerHTML(value) { rendered = value; throw complete; } };
    const page = vm.createContext({
      document: {
        documentElement: { lang: language }, body: { dataset: {} },
        querySelector: () => null, getElementById: id => id === 'routes-grid' ? grid : null
      },
      rideLibrary: [
        {...raw, guide: 'suu', category: 'gravel', url: 'https://kyrgyzmap.com/suu', days: 1},
        {...raw, title: 'Токтогул', category: 'road', url: 'https://kyrgyzmap.com/tok', days: 1}
      ],
      englishRoutes: {suu: translated, 'https://kyrgyzmap.com/tok': {title:'Toktogul'}},
      URL, URLSearchParams, location: { search: '' }
    });
    assert.throws(() => vm.runInContext(
      fs.readFileSync(path.join(__dirname,'../assets/js/routes.js'),'utf8'), page
    ), error => error === complete);
    for (const [index, actions] of [[0, ['guide','save','compare']], [1, ['details','save','compare']]]) {
      assert.match(rendered, new RegExp('<h3 id="ride-' + index + '-title">'));
      for (const action of actions) {
        const id = 'ride-' + index + '-' + action;
        assert.ok(rendered.includes('id="' + id + '" aria-labelledby="' + id + ' ride-' + index + '-title"'), id);
      }
    }
  });
}

test('real catalogue accepts Cyrillic, Latin and mixed queries on both locale pages', () => {
  for (const language of ['ru', 'en']) {
    // Load the same data scripts as both route pages, not synthetic translations.
    const page = vm.createContext({
      document: {documentElement: {lang: language}, body: {dataset: {}},
        querySelector: () => null, getElementById: () => null},
      location: {search: ''}, URLSearchParams, Intl, Date
    });
    for (const name of ['locale-data', 'route-library', 'routes']) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/' + name + '.js'), 'utf8'), page);
    }
    const found = vm.runInContext(`(() => {
      const ride = rideLibrary.find(row => row.guide === 'suusamyr-kyzyl-oi');
      return ['Suusamyr', 'Суусамыр', 'Suusamyr Кызыл', 'Kozhomkul'].every(query =>
        rideMatchesCatalogQuery(ride, query)
      ) && !rideMatchesCatalogQuery(ride, 'Karaganda');
    })()`, page);
    assert.equal(found, true, language);
  }
});

test('filtering moves focus before hiding a focused ride, and leaves other focus alone', () => {
  const button = {};
  const outside = {};
  const row = {contains: element => element === button, hidden: false};
  let moves = 0;
  const search = {focus() {
    assert.equal(row.hidden, false);
    moves++;
  }};
  const setVisible = vm.runInContext('updateRideVisibility', context);
  context.document.activeElement = button;
  setVisible(row, true, search);
  assert.equal(moves, 0);
  setVisible(row, false, search);
  assert.equal(moves, 1);
  assert.equal(row.hidden, true);
  context.document.activeElement = outside;
  setVisible(row, false, search);
  assert.equal(moves, 1);
});

test('comparison links identify their route and distinguish a guide from an external source', () => {
  for (const [lang, internalLabel, externalLabel] of [
    ['en', 'Open route', 'Open on Komoot'],
    ['ru', 'Открыть маршрут', 'Открыть на Komoot'],
  ]) {
    const page = vm.createContext({
      document: {
        documentElement: {lang}, body: {dataset: {}},
        querySelector: () => null, getElementById: () => null,
        createElement: () => ({setAttribute(name, value) { this[name] = value; }}),
      },
      location: {search: ''}, URL, URLSearchParams, Intl, Date,
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/js/routes.js'),'utf8'),page);
    const title = lang === 'en' ? 'City loop' : 'Городское кольцо';
    const url = 'https://www.komoot.com/smarttour/37049527';
    const internal = page.createComparisonRouteLink({title,url,guide:'city-loop'});
    const external = page.createComparisonRouteLink({title,url});
    assert.equal(internal.href,'./route-guides/city-loop.html');
    assert.equal(internal.textContent,internalLabel);
    assert.equal(internal['aria-label'],internalLabel+': '+title);
    assert.equal(external.href,url);
    assert.equal(external.textContent,externalLabel);
    assert.equal(external['aria-label'],externalLabel+': '+title);
  }
});

for (const language of ['ru','en']) {
  test('fit example shares city loop metrics without overwriting a new selection (' + language + ')', async () => {
    const script = name => fs.readFileSync(path.join(__dirname, '../assets/js/' + name + '.js'), 'utf8');
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/routes.json'), 'utf8'));
    let respond;
    const receive = new Promise(resolve => { respond = resolve; });
    let change;
    const surface = {value:'road', addEventListener: (_, listener) => { change = listener; }};
    const meta = {textContent:''};
    const example = {innerHTML:'',querySelector: () => meta};
    const nodes = {'surface-example':example,'fit-result':{}};
    const siteRoot = 'https://example.org/new-project/';
    const baseURI = siteRoot + (language === 'en' ? 'en/' : '') + 'selection.html';
    const languageHref = language === 'en' ? '../selection.html' : './en/selection.html';
    const other = new URL(languageHref,baseURI).href;
    const link = { getAttribute: () => languageHref };
    const page = vm.createContext({
      document:{documentElement:{lang:language},body:{dataset:{}},baseURI,
        querySelector: selector=>selector==='a.language-link'?link:surface,
        getElementById: id=>nodes[id]??null},
      location:{search:''},URL,URLSearchParams,Intl,Date,fetch:()=>receive
    });
    vm.runInContext(script('fit-copy'),page);
    vm.runInContext(script('routes'),page);
    assert.match(example.innerHTML, /Mostly paved|Преимущественно твёрдое покрытие/);
    assert.equal(link.href,other+'?surface=road');
    surface.value = 'gravel';
    change();
    assert.equal(link.href,other+'?surface=gravel');
    respond({ok:true,json:()=>Promise.resolve(data)});
    await new Promise(setImmediate);
    assert.match(example.innerHTML, /Karagachevaya|Карагачёвая/);
    assert.equal(meta.textContent,'');
    surface.value = 'road';
    change();
    await new Promise(setImmediate);
    assert.match(meta.textContent, language==='en' ? /^16\.9 km/ : /^16,9 км/);
  });
}

test('fit language switch preserves only valid public route context in either direction', () => {
  context.URL = URL;
  const target = vm.runInContext('fitLanguageTarget',context);
  const ru='https://example.org/new-project/selection.html?height=180&weight=90';
  const en='https://example.org/new-project/en/selection.html';
  assert.equal(target('./en/selection.html',ru,'road'),en+'?surface=road');
  assert.equal(target('../selection.html',en+'?surface=road','gravel'),ru.split('?')[0]+'?surface=gravel');
  assert.equal(target('./en/selection.html',ru,'toString'),en);
  assert.equal(target('./en/selection.html',ru,'road',true),en+'?day=1');
});

test('real catalogue accepts hyphen variants and spaces in place names in both languages', () => {
  for (const lang of ['ru', 'en']) {
    const page = vm.createContext({
      document: {documentElement: {lang}, body: {dataset: {}},
        querySelector: () => null, getElementById: () => null},
      location: {search: ''}, URLSearchParams, Intl, Date
    });
    for (const name of ['locale-data', 'route-library', 'routes']) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/' + name + '.js'), 'utf8'), page);
    }
    const result = vm.runInContext(`[
      ['ortosai-hills', ['Орто-Сай', 'Орто‑Сай', 'Orto Sai', 'Orto—Sai']],
      ['suusamyr-kyzyl-oi', ['Кызыл–Ой', 'Кызыл Ой', 'Kyzyl‑Oi', 'Суусамыр — Кызыл–Ой']]
    ].flatMap(([guide, queries]) => queries.filter(query =>
      !rideMatchesCatalogQuery(rideLibrary.find(ride => ride.guide === guide), query)
    ))`, page);
    assert.equal(JSON.stringify(result), '[]', lang);
  }
});
