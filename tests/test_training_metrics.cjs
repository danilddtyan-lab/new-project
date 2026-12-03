'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the actual pure calculator without the browser-only initialization.
const source = fs.readFileSync(path.join(__dirname,'../assets/js/training.js'),'utf8');
const context = vm.createContext({});
vm.runInContext(source.slice(0, source.indexOf('const trainingForm')),context);
const calculate = context.workoutMetrics;
test('duration-weighted target and mechanical work', () => {
  const result = calculate([['warmup',10,50],['steady',30,70]],200);
  assert.equal(result.minutes,40);
  assert.equal(result.averagePercent,65);
  assert.equal(result.averageWatts,130);
  assert.equal(result.workKj,312);
});
test('unknown FTP retains duration and relative power only', () => {
  const result = calculate([['steady',30,65]],null);
  assert.equal(result.averagePercent,65);
  assert.equal(result.averageWatts,null);
  assert.equal(result.workKj,null);
});
test('empty blocks and invalid FTP never produce NaN', () => {
  const result = calculate([],NaN);
  assert.equal(result.minutes,0);
  assert.equal(result.averagePercent,0);
  assert.equal(result.workKj,null);
});
