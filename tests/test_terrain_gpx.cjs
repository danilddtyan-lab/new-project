'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { elevationSummary, recordedElevationSegments, routeSamples } = require('../assets/js/elevation-profile.js');
const source = readFileSync(require.resolve('../assets/js/terrain-profile.js'), 'utf8');

function point(lat, lon, elevation, name = 'trkpt') {
  const attrs = { lat, lon };
  return {
    localName: name,
    getAttribute: key => attrs[key] ?? null,
    children: elevation == null ? [] : [{ localName: 'ele', textContent: String(elevation) }]
  };
}

// Exercise the real file-change path. Only DOM/XML plumbing is mocked;
// the route distance and elevation calculations run unchanged.
async function loadTrack(groups, language = 'ru', size = 32) {
  const controls = new Map();
  const emitted = [];
  const results = {};
  const node = selector => {
    if (!controls.has(selector)) controls.set(selector, {
      addEventListener: (type, callback) => controls.get(selector)[type] = callback,
      querySelector: key => (results[key] ??= {}),
      replaceChildren() {}
    });
    return controls.get(selector);
  };
  const view = {
    querySelector: node,
    querySelectorAll: () => [],
    dispatchEvent: event => emitted.push(event)
  };
  class Parser {
    parseFromString() {
      return {
        querySelector: () => null,
        documentElement: { localName: 'gpx' },
        getElementsByTagNameNS: (_, name) => groups
          .filter(group => group.name === name).map(group => ({ children: group.points }))
      };
    }
  }
  runInNewContext(source, {
    document: { documentElement: { lang: language }, querySelector: () => view },
    DOMParser: Parser,
    CustomEvent: class { constructor(type, options) { Object.assign(this, { type }, options); } },
    TerrainTiles: { remote: () => ({}) },
    window: { addEventListener() {} },
    routeSamples,
    recordedElevationSegments,
    elevationSummary,
    cyclingClimbs: () => [],
    plotElevation() {}
  });
  const input = node('[data-general-gpx]');
  input.files = [{ size, text: async () => 'stub' }];
  await input.change();
  const track = emitted.find(event => event.type === 'terrain-track')?.detail;
  return { track: track && JSON.parse(JSON.stringify(track)), results, status: node('[data-terrain-status]').textContent };
}

test('the map and its distance exclude the gap at a broken coordinate', async () => {
  const { track, results, status } = await loadTrack([{ name: 'trkseg', points: [
    point('42.87', '74.56', 0), point('42.87', '74.57', 30),
    point(null, '74.7', 500),
    point('42.87', '75.06', 100), point('42.87', '75.07', 125)
  ] }], 'en');
  assert.deepEqual(track, [[[74.56, 42.87], [74.57, 42.87]], [[75.06, 42.87], [75.07, 42.87]]]);
  assert.equal(results['[data-profile-stat="distance"]'].textContent, '1.6 km');
  assert.equal(results['[data-profile-stat="ascent"]'].textContent, '+55 m');
  assert.equal(status, '');
});

test('thinning a long GPX still keeps endpoints around gaps and isolates original route groups', async () => {
  const points = Array.from({ length: 6004 }, (_, i) => point('42.87', String(74.56 + i / 1000000), 800));
  points[5] = point('95', '74.56', 800); // This index normally would be skipped.
  const { track } = await loadTrack([
    { name: 'trkseg', points },
    { name: 'rte', points: [point('42.9', '74.6', 900, 'rtept'), point('42.91', '74.6', 920, 'rtept')] }
  ]);
  assert.equal(track.length, 3);
  assert.equal(track[0].at(-1)[0], 74.56 + 4 / 1000000);
  assert.equal(track[1][0][0], 74.56 + 6 / 1000000);
  assert.deepEqual(track[2], [[74.6, 42.9], [74.6, 42.91]]);
});

test('isolated good points cannot turn a damaged GPX into a line', async () => {
  const { track, status } = await loadTrack([{ name: 'trkseg', points: [
    point('42.87', '74.56', 0), point('42.87', '  ', 15), point('42.87', '74.57', 20)
  ] }]);
  assert.equal(track, undefined);
  assert.match(status, /Не удалось открыть GPX/);
});

test('the documented 5 MB cap accepts the author tour export size and rejects larger files', async () => {
  const groups=[{ name: 'trkseg', points: [point('42.87','74.56',0), point('42.88','74.57',30)] }];
  const authorTourBytes=4131168;
  assert.ok((await loadTrack(groups,'en',authorTourBytes)).track);
  assert.ok((await loadTrack(groups,'en',5000000)).track);
  const tooLarge=await loadTrack(groups,'en',5000001);
  assert.equal(tooLarge.track,undefined);
  assert.match(tooLarge.status,/up to 5 MB/);
});

test('both published atlases use author-hosted links and the same map upload cap', () => {
  const records=require('../data/terrain/gpx-sources.json');
  for(const lang of ['ru','en']) {
    const page=readFileSync(require.resolve(lang==='ru'?'../map.html':'../en/map.html'),'utf8');
    for(const row of records) {
      assert.ok(page.includes(row[lang].title));
      assert.ok(page.includes('href="' + row.gpx + '"'));
      assert.ok(page.includes('href="' + row.source + '"'));
      assert.ok(row.bytes<=5000000);
    }
    assert.match(page,lang==='ru'?/до 5 МБ/:/up to 5 MB/);
  }
});
