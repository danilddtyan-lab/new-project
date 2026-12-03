'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

const site = process.env.MAP_FIXTURE_URL || 'http://127.0.0.1:8756/new-project/';
const renderer = process.env.MAPLIBRE_FIXTURES;
if (!renderer) throw Error('Set MAPLIBRE_FIXTURES to the directory holding MapLibre GL JS 5.24.1.');

function gpx(withElevation, {start = [75.11234, 42.55227], step = [.005, .009]} = {}) {
  const points = Array.from({length: 10}, (_, i) => {
    const elevation = withElevation && i !== 3 ? '<ele>' + (2000 + i * 90) + '</ele>' : '';
    return '<trkpt lat="' + (start[1] - i * step[1]) + '" lon="' + (start[0] - i * step[0]) + '">' + elevation + '</trkpt>';
  });
  return '<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>' + points.join('') + '</trkseg></trk></gpx>';
}

async function importTrack(page, withElevation, geometry) {
  await page.locator('[data-general-gpx]').setInputFiles({
    name: withElevation ? 'recorded.gpx' : 'estimate.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx(withElevation, geometry)),
  });
  await page.locator('.elevation-results').waitFor();
}

async function checkSatelliteLanguageLink(page, area) {
  const href = await page.locator('.language-link').getAttribute('href');
  const {pathname, searchParams} = new URL(href, page.url());
  assert.match(pathname, /\/en\/map\.html$/);
  assert.equal(searchParams.get('area'), area);
  assert.equal(searchParams.get('view'), 'satellite');
}

async function setup(context, {blockElevation = false, rendererGate} = {}) {
  const page = await context.newPage();
  const cors = {'access-control-allow-origin': '*'};
  await page.addInitScript(() => {
    let renderer;
    Object.defineProperty(window, 'maplibregl', {
      configurable: true,
      get: () => renderer,
      set: value => {
        const addControl = value.Map.prototype.addControl;
        value.Map.prototype.addControl = function (...args) {
          window.mapUnderTest = this;
          return addControl.apply(this, args);
        };
        renderer = value;
      },
    });
  });
  await page.route('https://tiles.maps.eox.at/**', route => route.fulfill({headers:cors,path:path.join(__dirname,'fixtures','terrain-atlas-dem.webp'),contentType:'image/webp'}));
  await page.route('https://embed.windy.com/**', route => route.fulfill({body: 'Windy widget', contentType: 'text/html'}));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({body: '', contentType: 'text/css'}));
  await page.route('**/maplibre-gl@5.24.1/dist/maplibre-gl.*', async route => {
    if (rendererGate) await rendererGate;
    return route.fulfill({path: path.join(renderer, new URL(route.request().url()).pathname.split('/').at(-1)), headers: cors});
  });
  await page.route('https://vector.openstreetmap.org/**', route => route.request().url().endsWith('.json') ?
    route.fulfill({headers: cors, json: {tilejson: '3.0.0', tiles: ['https://vector.openstreetmap.org/mock/{z}/{x}/{y}.mvt'], maxzoom: 14}}) :
    route.fulfill({headers: cors, contentType: 'application/vnd.mapbox-vector-tile', body: Buffer.alloc(0)}));
  await page.route('https://tiles.mapterhorn.com/**', route => {
    if (blockElevation) return route.abort('blockedbyclient');
    if (route.request().url().endsWith('.json')) {
      return route.fulfill({headers: cors, json: {tilejson: '3.0.0', tiles: ['https://tiles.mapterhorn.com/mock/{z}/{x}/{y}.webp'], maxzoom: 12}});
    }
    return route.fulfill({headers: cors, path: path.join(__dirname, 'fixtures', 'terrain-atlas-dem.webp')});
  });
  return page;
}

module.exports = {setup, site};

if (require.main === module) (async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']});
  try {
    const context = await browser.newContext({viewport: {width: 375, height: 800}, reducedMotion: 'reduce', serviceWorkers: 'block'});
    let releaseRenderer;
    const rendererGate = new Promise(resolve => { releaseRenderer = resolve; });
    const page = await setup(context, {rendererGate});
    const errors = [];
    const satelliteRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', request => {
      if (request.url().endsWith('-satellite.webp')) satelliteRequests.push(request.url());
    });
    await page.goto(site + 'map.html?area=kegety', {waitUntil: 'domcontentloaded'});
    assert(await page.locator('[data-atlas-preview]').isVisible());
    assert.match(await page.locator('[data-weather-frame]').getAttribute('src'), /overlay=clouds/);
    await importTrack(page, true);
    assert.match(await page.locator('[data-profile-coverage]').innerText(), /Высоты из GPX/);
    releaseRenderer();
    await page.locator('[data-atlas][data-state=ready]').waitFor({timeout: 45000});
    await page.locator('[data-kegety-focus]').evaluate(button => button.click());
    assert.equal(await page.locator('[data-terrain-area]').inputValue(), 'kegetyPass');
    assert.equal(await page.evaluate(()=>Boolean(window.mapUnderTest.getLayer('kegety-clouds'))),false);
    await page.locator('[data-atlas-view]').selectOption('thermal');
    assert(await page.locator('[data-height-legend]').isVisible());
    assert.match(JSON.stringify(await page.evaluate(()=>window.mapUnderTest.getPaintProperty('elevation-colors','color-relief-color'))),/#ffde40/);
    await page.locator('[data-atlas-view]').selectOption('relief');
    assert(!(await page.locator('[data-height-legend]').isVisible()));
    assert.equal(satelliteRequests.length, 0);
    const imageRequest = page.waitForResponse(response => response.url().endsWith('kegety-satellite.webp'));
    await page.locator('[data-atlas-view]').selectOption('satellite');
    assert((await imageRequest).ok());
    await page.waitForFunction(() => window.mapUnderTest?.isSourceLoaded('kegety-satellite'));
    const kegetyCredit = page.locator('[data-satellite-credit="kegety-satellite"]');
    const chunkurchakCredit = page.locator('[data-satellite-credit="chunkurchak-satellite"]');
    assert(await kegetyCredit.isVisible());
    assert(await chunkurchakCredit.isHidden());
    assert.equal(satelliteRequests.length, 1);
    assert(await page.locator('[data-world-satellite-credit]').isVisible());
    assert.equal(await page.evaluate(()=>Boolean(window.mapUnderTest.getLayer('kegety-clouds'))),false);
    assert.equal(await page.evaluate(() => window.mapUnderTest.getStyle().layers.find(layer=>layer.id==='kegety-satellite').type), 'raster');
    await page.locator('[data-atlas-view]').selectOption('heights');
    assert.equal(await page.evaluate(() => window.mapUnderTest.getLayoutProperty('kegety-satellite', 'visibility')), 'none');
    await page.waitForFunction(() => window.mapUnderTest?.getSource('kegety-contours')?.loaded());
    assert.equal(await page.evaluate(() => window.mapUnderTest.getLayoutProperty('kegety-contours', 'visibility')), 'visible');
    await page.locator('.terrain-camps summary').press('Enter');
    assert.equal(await page.locator('[data-camp-focus]').count(), 5);
    await page.locator('[data-camp-focus="5051347722"]').evaluate(button => button.click());
    await page.locator('.terrain-way-info').getByRole('link', {name: /Правка OSM/}).waitFor();
    assert.match(await page.locator('.terrain-way-info').innerText(), /не подтверждены/);
    assert.equal(await page.locator('.terrain-way-info a').getAttribute('href'), 'https://www.openstreetmap.org/node/5051347722');
    await page.locator('.elevation-chart').press('ArrowRight');
    assert(await page.locator('[data-profile-point]').innerText());
    const recordedCoverage = await page.locator('[data-profile-coverage]').innerText();
    await page.locator('[data-terrain-area]').selectOption('overview');
    await page.locator('[data-atlas-view]').selectOption('satellite');
    assert(await kegetyCredit.isHidden());
    assert(await chunkurchakCredit.isHidden());
    assert.equal(satelliteRequests.length, 1);
    const secondImage = page.waitForResponse(response => response.url().endsWith('chunkurchak-satellite.webp'));
    await page.locator('[data-terrain-area]').selectOption('chunkurchak');
    assert((await secondImage).ok());
    await page.waitForFunction(() => window.mapUnderTest.isSourceLoaded('chunkurchak-satellite'));
    assert(await kegetyCredit.isHidden());
    assert.match(await chunkurchakCredit.innerText(), /Чункурчак.*2026-09-14/);
    assert.equal(await page.locator('[data-profile-coverage]').innerText(), recordedCoverage);
    const alaArcha = page.locator('[data-satellite-credit="alaarcha-satellite"]');
    assert(await alaArcha.isHidden());
    let releaseImage;
    const imageGate = new Promise(resolve => { releaseImage = resolve; });
    await page.route('**/alaarcha-satellite.webp', async route => {
      await imageGate;
      await route.continue();
    });
    const alaArchaRequest = page.waitForRequest(request => request.url().endsWith('alaarcha-satellite.webp'));
    await page.locator('[data-terrain-area]').selectOption('alaarcha');
    await alaArchaRequest;
    assert.equal(await page.locator('[data-profile-coverage]').innerText(), recordedCoverage);
    await checkSatelliteLanguageLink(page, 'alaarcha');
    releaseImage();
    await page.waitForFunction(() => window.mapUnderTest.isSourceLoaded('alaarcha-satellite'));
    assert(await chunkurchakCredit.isHidden());
    assert.match(await alaArcha.innerText(), /Ала-Арча.*2026-09-14/);
    await page.locator('[data-terrain-area]').selectOption('kegety');
    await importTrack(page, false);
    await page.waitForFunction(() => document.querySelector('[data-profile-coverage]').textContent.includes('модели рельефа'));
    await page.locator('[data-weather-open]').press('Enter');
    assert.equal(new URL(await page.locator('[data-weather-frame]').getAttribute('src')).searchParams.get('overlay'), 'clouds');
    assert(await page.locator('[data-weather-frame]').isVisible());
    await page.frameLocator('[data-weather-frame]').getByText('Windy widget').waitFor();
    await page.locator('[data-weather-layer]').selectOption('satellite');
    const layerUrl = new URL(await page.locator('[data-weather-frame]').getAttribute('src'));
    assert.equal(layerUrl.origin, 'https://embed.windy.com');
    assert.equal(layerUrl.searchParams.get('overlay'), 'satellite');
    assert.match(await page.locator('[data-weather-link]').getAttribute('href'), /windy\.com\/\?satellite/);
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({width, height: 800});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const atlas = await page.locator('[data-atlas-map]').boundingBox();
      assert(atlas.width >= width - 2 && atlas.height >= 325);
    }
    assert.deepEqual(errors, []);
    console.log('RU: delayed renderer, GPX elevations, DEM estimates, camp source and eight map layouts');
    await page.close();

    const hills = await setup(context);
    await hills.goto(site + 'route-guides/ortosai-hills.html', {waitUntil: 'domcontentloaded'});
    await hills.locator('.terrain-map-link').press('Enter');
    await hills.waitForURL(site + 'map.html?area=ortosai');
    await hills.locator('[data-atlas][data-state=ready]').waitFor({timeout: 45000});
    assert.equal(await hills.locator('[data-terrain-area]').inputValue(), 'ortosai');
    await importTrack(hills, true, {start: [74.644, 42.817], step: [.003, .002]});
    const hillsCoverage = await hills.locator('[data-profile-coverage]').innerText();
    await hills.locator('[data-atlas-view]').selectOption('satellite');
    await hills.waitForFunction(() => {
      const map = window.mapUnderTest;
      return map.getSource('ortosai-satellite') && map.isSourceLoaded('ortosai-satellite');
    }, null, {timeout: 60000, polling: 150});
    assert.match(await hills.locator('[data-satellite-credit="ortosai-satellite"]').innerText(), /Ортосайские холмы.*2026-09-14/);
    assert.equal(await hills.locator('[data-profile-coverage]').innerText(), hillsCoverage);
    await checkSatelliteLanguageLink(hills, 'ortosai');
    await hills.close();
    console.log('RU: Orto-Sai guide opens the local scene, and its satellite layer keeps the GPX profile');

    const lake = await setup(context);
    await lake.setViewportSize({width: 320, height: 800});
    await lake.goto(site + 'map.html?area=songkul', {waitUntil: 'domcontentloaded'});
    await lake.locator('[data-atlas][data-state=ready]').waitFor({timeout: 45000});
    const lakeCredit = lake.locator('[data-satellite-credit="songkul-satellite"]');
    assert(await lakeCredit.isHidden());
    assert(await lake.evaluate(() => window.mapUnderTest.getZoom() < 9));
    await lake.locator('[data-atlas-view]').selectOption('satellite');
    await lake.waitForFunction(() => {
      const map = window.mapUnderTest;
      return map.getSource('songkul-satellite') && map.isSourceLoaded('songkul-satellite');
    }, null, {timeout: 60000, polling: 150});
    assert.match(await lakeCredit.innerText(), /Сон-Куль.*2026-09-11.*23 м/);
    await checkSatelliteLanguageLink(lake, 'songkul');
    await importTrack(lake, true, {start: [75.15, 41.79], step: [.004, .001]});
    assert.match(await lake.locator('[data-profile-coverage]').innerText(), /Высоты из GPX/);
    assert(await lakeCredit.isVisible());
    await lake.locator('.terrain-layer-options summary').press('Enter');
    await lake.locator('[data-map-layer="labels"]').press('Space');
    const sharedLayers = 'trails,camps,cycle';
    assert.equal(new URL(lake.url()).searchParams.get('layers'), sharedLayers);
    await lake.locator('.language-link').press('Enter');
    await lake.waitForURL(url => url.pathname.endsWith('/en/map.html') && url.searchParams.get('layers') === sharedLayers);
    await lake.locator('[data-atlas][data-state=ready]').waitFor({timeout: 45000});
    assert.equal(await lake.locator('[data-terrain-area]').inputValue(), 'songkul');
    assert.equal(await lake.locator('[data-atlas-view]').inputValue(), 'satellite');
    assert(!(await lake.locator('[data-map-layer="labels"]').isChecked()));
    assert(await lake.locator('[data-map-layer="cycle"]').isChecked());
    assert.equal(await lake.evaluate(() => window.mapUnderTest.getLayoutProperty('lake-names','visibility')), 'none');
    assert(!(await lake.locator('.elevation-results').isVisible()));
    await lake.close();
    console.log('RU/EN: Song-Kul satellite is available on 320px and area, styling and layers survive a language switch');

    const blocked = await setup(context, {blockElevation: true});
    await blocked.goto(site + 'en/route-guides/ortosai-hills.html', {waitUntil: 'domcontentloaded'});
    await blocked.locator('.terrain-map-link').press('Enter');
    await blocked.waitForURL(site + 'en/map.html?area=ortosai');
    await blocked.locator('[data-atlas][data-state=degraded]').waitFor({timeout: 45000});
    assert.equal(await blocked.locator('[data-terrain-area]').inputValue(), 'ortosai');
    await blocked.route('**/ortosai-satellite.webp', route => route.abort('blockedbyclient'));
    await blocked.locator('[data-atlas-view]').selectOption('satellite');
    await blocked.locator('[data-satellite-status]').waitFor();
    assert.equal(await blocked.locator('[data-atlas-view]').inputValue(), 'satellite');
    assert(await blocked.locator('[data-world-satellite-credit]').isVisible());
    assert.match(await blocked.locator('[data-atlas-status]').innerText(), /flat map/);
    assert.equal(await blocked.evaluate(() => window.mapUnderTest.getTerrain()), null);
    await importTrack(blocked, true);
    assert.match(await blocked.locator('[data-profile-coverage]').innerText(), /from the GPX file/);
    console.log('EN: failed elevation service leaves the flat map and GPX profile available');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
