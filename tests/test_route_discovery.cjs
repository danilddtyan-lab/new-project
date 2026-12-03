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
