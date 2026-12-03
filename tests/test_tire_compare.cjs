'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readSize,compare}=require('../assets/js/tire-compare.js');
const {readFileSync}=require('node:fs');

test('ETRTO and estimates use the bead seat and label incomplete measurement',()=>{
  assert.deepEqual(readSize(' 45–622 '),{width:45,bsd:622});
  assert.equal(readSize('29×2.4'),null);
  assert.equal(readSize('0-622'),null);
  const result=compare({current:'45-622',next:'50-622',sideGap:'7'});
  assert.equal(result.a.diameter,712);
  assert.equal(result.widthDelta,5);
  assert.equal(result.diameterDelta,10);
  assert.equal(result.a.measuredDiameter,false);
  assert.equal(result.clearance.side,null);
});
test('clearance uses only paired actual dimensions on the matching diameter',()=>{
  const fields={current:'45-622',next:'50-622',currentWidth:'44,5',nextWidth:'51',currentDiameter:'712',nextDiameter:'724',sideGap:'7',topGap:'5'};
  const result=compare(fields);
  assert.deepEqual(result.clearance,{side:3.75,top:-1});
  assert.deepEqual(compare({...fields,next:'50-584'}).clearance,{side:null,top:null});
  assert.equal(compare({...fields,nextDiameter:'622'}).error,'measure');
  assert.equal(compare({...fields,topGap:'-1'}).error,'measure');
});
test('both published languages use one calculator and link from the tyre catalogue',()=>{
  for(const prefix of ['','en/']){
    const page=readFileSync(prefix+'tire-compare.html','utf8');
    assert.match(page,/assets\/js\/tire-compare\.js/);
    assert.match(page,/data-tyre-a-cross/);
    assert.match(page,/href="\.\/tires.html"/);
    assert.match(readFileSync(prefix+'tires.html','utf8'),/href="\.\/tire-compare.html"/);
  }
});

function mount(language, storage) {
  const vm=require('node:vm');
  const handlers={};
  const fields=['current','next','currentWidth','nextWidth','currentDiameter','nextDiameter','sideGap','topGap']
    .map((name,i)=>({name,maxLength:16,value:['45-622','50-622'][i]||''}));
  const details={open:false,addEventListener:(name,cb)=>{handlers[name]=cb;}};
  const form={querySelector:()=>details, querySelectorAll:()=>fields,
    addEventListener:(name,cb)=>{handlers[name]=cb;}};
  const nodes={};
  const root={querySelector:selector=>selector==='[data-tyre-form]'?form:
    (nodes[selector]??={setAttribute(){}})};
  vm.runInNewContext(readFileSync(require.resolve('../assets/js/tire-compare.js'),'utf8'),{
    document:{querySelector:()=>root,documentElement:{lang:language}},
    FormData:class { [Symbol.iterator]() { return fields.map(f=>[f.name,f.value])[Symbol.iterator](); }},
    sessionStorage:storage,
  });
  return {fields,details,handlers,summary:nodes['[data-tyre-summary]'],clearance:nodes['[data-tyre-clearance]']};
}

test('RU to EN retains typed tyre and gap values in the same tab',()=>{
  const state=new Map();
  const storage={getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v)};
  const ru=mount('ru',storage);
  Object.assign(ru.fields[1],{value:'48-622'});
  Object.assign(ru.fields[2],{value:'44'});
  Object.assign(ru.fields[3],{value:'49'});
  Object.assign(ru.fields[6],{value:'7'});
  ru.details.open=true;ru.handlers.input();
  const en=mount('en',storage);
  assert.equal(en.fields[1].value,'48-622');
  assert.equal(en.details.open,true);
  assert.match(en.summary.textContent,/width \+5 mm/);
  assert.match(en.clearance.textContent,/side 4\.5 mm/);
});

test('blocked session storage does not prevent the comparison from rendering',()=>{
  const disabled={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
  const en=mount('en',disabled);
  en.fields[1].value='42-622';en.handlers.input();
  assert.match(en.summary.textContent,/width -3 mm/);
});
