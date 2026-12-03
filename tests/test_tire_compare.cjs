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
