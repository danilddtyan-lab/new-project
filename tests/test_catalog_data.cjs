'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../assets/js/catalog.js'), 'utf8');
const { brands, regionBrands, regionNames, material, terrain, frames } = vm.runInNewContext(
  source + '\n({ brands, regionBrands, regionNames, material, terrain, frames })'
);

test('every frame has a unique ID and valid filter codes', () => {
  const seenBrands = new Set();
  const seenFrames = new Set();

  // Validate the compact rows before the renderer can silently discard an extra field.
  for (const [brand, url, models] of brands) {
    assert.ok(brand.trim() && !seenBrands.has(brand), `Invalid or duplicate brand: ${brand}`);
    seenBrands.add(brand);
    assert.equal(new URL(url).protocol, 'https:', brand);
    for (const entry of models.split(',')) {
      assert.equal(entry.split('|').length, 3, `${brand}: ${entry}`);
    }
  }
  for (const frame of frames) {
    assert.ok(frame.model.trim(), frame.id);
    assert.ok(!seenFrames.has(frame.id), `Duplicate model ID: ${frame.id}`);
    assert.ok(Object.hasOwn(material, frame.m), `Unknown material: ${frame.id}`);
    assert.ok(Object.hasOwn(terrain, frame.t), `Unknown terrain: ${frame.id}`);
    seenFrames.add(frame.id);
  }
});

test('region filters reference real brands without ambiguous assignments', () => {
  const knownBrands = new Set(brands.map(([brand]) => brand));
  const assigned = new Map();
  for (const [region, names] of Object.entries(regionBrands)) {
    assert.ok(Object.hasOwn(regionNames, region), `Missing region label: ${region}`);
    for (const name of names.split(',')) {
      assert.ok(knownBrands.has(name), `Unknown brand in ${region}: ${name}`);
      assert.ok(!assigned.has(name), `Brand listed more than once: ${name}`);
      assigned.set(name, region);
    }
  }
  for (const frame of frames) {
    assert.equal(frame.region, assigned.get(frame.brand) || 'OTHER', frame.id);
  }
});
