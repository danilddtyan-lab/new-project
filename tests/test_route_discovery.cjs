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
