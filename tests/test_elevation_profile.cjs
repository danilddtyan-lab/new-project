'use strict';
const assert = require('node:assert/strict');
const {test} = require("node:test");
const {kmBetween,routeSamples,elevationGain,elevationSummary,cyclingClimbs,recordedElevationSegments}=require('../assets/js/elevation-profile.js');
assert.equal(kmBetween([74.5698,42.8746],[74.5698,42.8746]),0);
assert.ok(kmBetween([74.5698,42.8746],[74.5698,43.8746])>110);
assert.equal(elevationGain([100,102,99,101,100]),0);
assert.equal(elevationGain([100,110,120,130]),30);
assert.equal(elevationGain([130,120,110,100]),0);
const path=routeSamples([[[74.5698,42.8746],[74.5698,46.0]]]);
assert.ok(path.total>300);
assert.ok(routeSamples([[[76.1,42.5],[77.1,42.5]]]).segments[0].every(p=>p.inside));
assert.ok(path.segments[0].some(p=>p.inside)&&path.segments[0].some(p=>!p.inside));
const gap=elevationSummary([[{km:0,elevation:800},{km:1,elevation:820},{km:2},{km:3,elevation:1400},{km:4,elevation:1410}]]);
assert.equal(gap.gain,30);assert.equal(gap.loss,0);assert.equal(gap.covered,2);
assert.equal(gap.sections.length,2);
const discontinuous=routeSamples([[[74.56,42.87],[74.57,42.88]],[[74.6,42.76],[74.61,42.77]]]);
assert.ok(discontinuous.total<4);
assert.equal(discontinuous.segments[0].at(-1).km,discontinuous.segments[1][0].km);
console.log('Elevation profile: distance, radius, smoothing, coverage and disconnected tracks pass');

const incline=(heights,offset=0)=>heights.map((elevation,i)=>({km:i*.15+offset,elevation,point:[74.55+i*.001,42.7]}));
const climb=cyclingClimbs([incline([1000,1010,1020,1030,1040,1050,1060])]);
assert.equal(climb.length,1);assert.equal(climb[0].gain,60);assert.ok(Math.abs(climb[0].grade-6.6667)<.001);
assert.equal(cyclingClimbs([incline([1000,1003,1006,1009,1012,1015,1018])]).length,0);
assert.equal(cyclingClimbs([incline([1000,1020,1050])]).length,0);
assert.equal(cyclingClimbs([incline([1060,1050,1040,1030,1020,1010,1000])]).length,0);
assert.equal(cyclingClimbs([incline([1000,1010,1020]),incline([1040,1050,1060],.8)]).length,0);
assert.equal(cyclingClimbs([incline([1000,1010,1020,1030,1040,1050,1060,1042,1027,1037,1047,1057,1067,1077])]).length,2);
console.log('Cycling climbs: direction, thresholds, two ascents, and GPX gaps pass');

const recorded=elevationSummary(recordedElevationSegments([[
  [74.5698,42.8746,0],[74.5708,42.8746,80],[74.5710,42.8746,null],
  [74.5711,42.8746,1300],[74.5721,42.8746,1320]
]]));
assert.equal(recorded.sections.length,2);
assert.equal(recorded.low,0);
assert.equal(recorded.gain,100);
assert.equal(elevationSummary(recordedElevationSegments([[[74.56,42.87],[74.57,42.88]]])).covered,0);
assert.equal(elevationSummary(recordedElevationSegments([[[74.56,48,500],[74.57,48,600]]])).covered,0);
console.log('Recorded GPX elevations keep valid zeroes, short gaps and the coverage limit');

test('moving the profile marker reuses the base; new track, climb, labels and resize redraw it', () => {
  const {plotElevation}=require('../assets/js/elevation-profile.js');
  const calls={base:0, marker:0, copy:0};
  const context = () => Object.fromEntries(['fillRect','beginPath','moveTo','lineTo','stroke','fillText','closePath','fill','arc','drawImage'].map(name=>[name,()=>{}]));
  const bg=context(), fg=context();
  bg.fillRect=()=>{calls.base++;};
  fg.arc=()=>{calls.marker++;};
  fg.drawImage=()=>{calls.copy++;};
  const canvas={clientWidth:300,clientHeight:195,getContext:()=>fg,
    ownerDocument:{createElement:()=>({getContext:()=>bg})}};
  const sections=[[{km:0,elevation:1000},{km:2,elevation:1100}]];
  const dims={low:1000,high:1100};
  const ru={locale:'ru',m:'м',km:'км'}, en={locale:'en',m:'m',km:'km'};
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio');
  Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1});
  try {
    plotElevation(canvas, sections, dims, 2, null, ru);
    plotElevation(canvas, sections, dims, 2, sections[0][1], {...ru});
    assert.deepEqual(calls,{base:1,marker:1,copy:2});
    dims.activeClimb={start:sections[0][0],end:sections[0][1]};
    plotElevation(canvas, sections, dims, 2, null, ru);
    assert.equal(calls.base,3); // White base and climb band.
    dims.activeClimb=null;
    plotElevation(canvas, sections, dims, 2, null, ru);
    plotElevation(canvas, sections, dims, 2, null, en);
    canvas.clientWidth=340;
    plotElevation(canvas, sections, dims, 2, null, en);
    plotElevation(canvas, [...sections], dims, 2, null, en);
    assert.deepEqual(calls,{base:7,marker:1,copy:7});
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'devicePixelRatio',descriptor);
    else delete globalThis.devicePixelRatio;
  }
});
