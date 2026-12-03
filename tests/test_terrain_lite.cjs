'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const {overview,kegety,project,viewport,pathData,clipRuns}=require('../assets/js/terrain-lite.js');
const source=fs.readFileSync(require.resolve('../assets/js/terrain-lite.js'),'utf8');

test('relief pixels preserve geographic corners and a fit stays within the image',()=>{
  for(const frame of [overview,kegety]) {
    const [w,s,e,n]=frame.bounds;
    assert.deepEqual(project([w,n],frame),[0,0]);
    assert.deepEqual(project([e,s],frame),[frame.width,frame.height]);
    const [x,y,width,height]=viewport([[e,s]],frame);
    assert(x>=0&&y>=0&&x+width<=frame.width+.00001&&y+height<=frame.height+.00001);
  }
});

test('GPX gaps stay gaps in the SVG instead of drawing invented connecting lines',()=>{
  const p=[74.5,42.5],q=[74.6,42.6],r=[74.7,42.7],s=[74.8,42.8],outside=[80,44];
  const segments=clipRuns([[p,q,outside,r,s]],point=>point[0]<79);
  assert.deepEqual(segments,[[p,q],[r,s]]);
  assert.equal(pathData(segments,overview).match(/M/g).length,2);
});

for(const lang of ['ru','en']) test('lightweight map can recover from atlas failure and retain GPX ('+lang+')',()=>{
  const nodes=new Map();
  const node = name => {
    if (!nodes.has(name)) nodes.set(name,{
      attrs:{},dataset:{},handlers:{},hidden:false,
      setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},
      querySelector:node,contains:()=>false,focus(){},
      addEventListener(k,cb){this.handlers[k]=cb;},
      dispatchEvent(e){this.handlers[e.type]?.(e);}
    });
    return nodes.get(name);
  };
  const values=['overview','kegetyPass'];
  const area=node('[data-terrain-area]');area.value='overview';
  area.options=values.map(value=>({value}));area.selectedOptions=[{textContent:'Kegety Pass'}];
  Object.assign(node('[data-lite-status]').dataset,{fallback:'fallback',track:'track',outside:'outside'});
  const view=node('[data-terrain-map]');view.dataset.root='./';
  let url='https://example.test/map.html?area=kegetyPass';
  vm.runInNewContext(source,{
    document:{querySelector:node,documentElement:{lang}},
    URLSearchParams,URL,location:{get href(){return url;},search:'?area=kegetyPass'},
    history:{replaceState(_,__,next){url=next.href;}},
    CustomEvent:class {constructor(type,{detail}){this.type=type;this.detail=detail;}},
    terrainPlaces:{kegetyPass:{center:[75.0329,42.42694]}},
    kmBetween:(_,p)=>p[0]>79?301:0,bishkekCenter:[74.5698,42.8746],terrainRadiusKm:300
  });
  const lite=node('[data-terrain-lite]'),atlas=node('[data-atlas]'),toggle=node('[data-lite-toggle]');
  assert.equal(lite.hidden,true);
  view.dispatchEvent({type:'terrain-atlas-state',detail:'error'});
  assert.equal(atlas.hidden,true);
  assert.equal(node('[data-lite-status]').textContent,'fallback');
  assert.match(node('image').getAttribute('href'),/kegety.webp$/);
  const pts=[[75.03,42.44],[75.04,42.45]];
  view.dispatchEvent({type:'terrain-track',detail:[pts]});
  view.dispatchEvent({type:'terrain-fit-track'});
  assert.equal(node('[data-lite-fit]').disabled,false);
  assert.match(node('[data-lite-track]').getAttribute('d'),/^M.*L/);
  view.dispatchEvent({type:'terrain-profile-point',detail:pts[0]});
  assert.equal(node('[data-lite-marker]').getAttribute('visibility'),'visible');
  toggle.handlers.click();
  assert.equal(atlas.hidden,false);
  toggle.handlers.click();
  assert.equal(new URL(url).searchParams.get('mode'),'2d');
  assert.match(node('[data-lite-track]').getAttribute('d'),/^M.*L/);
  view.dispatchEvent({type:'terrain-track',detail:[]});
  assert.equal(node('[data-lite-track]').getAttribute('d'),'');
});
