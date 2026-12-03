/* Exercise the save controls with queued cross-tab notifications and blocked storage. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/ride-saved.js'),'utf8');
const key='veloburo:saved-rides:v1';

function fixture(lang='ru') {
  const handlers={};
  let stored=null, blocked=false, notifications=0;
  const localStorage={
    getItem:k=>{assert.equal(k,key);return stored;},
    setItem:(k,value)=>{assert.equal(k,key);if(blocked)throw Error('Storage blocked');stored=value;}
  };
  function button(id) {
    return {
      dataset:{saveRide:id}, closest(){return this;},
      setAttribute(name,value){this[name]=value;},
      parentElement:{querySelector(){return this.status??null;}},
      after(status){this.parentElement.status=status;}
    };
  }
  const a=button('park'), b=button('hills');
  const document={
    documentElement:{lang},querySelectorAll:()=>[a,b],
    addEventListener:(type,fn)=>{handlers[type]=fn;},
    dispatchEvent:()=>{notifications++;},
    createElement:()=>({dataset:{},setAttribute(){}})
  };
  vm.runInNewContext(source,{document,localStorage,Event:class {},
    window:{addEventListener:(type,fn)=>{handlers[type]=fn;}}});
  return {a,b,click:target=>handlers.click({target}),block:()=>{blocked=true;},unblock:()=>{blocked=false;},
    write:values=>{stored=values===null?null:JSON.stringify(values);},
    saved:()=>stored===null?[]:JSON.parse(stored),notifications:()=>notifications,
    storage:(oldPayload,area=localStorage,eventKey=key)=>handlers.storage({
      key:eventKey,storageArea:area,newValue:oldPayload===null?null:JSON.stringify(oldPayload)
    })};
}

test('saving a second ride preserves a change whose storage notification is still queued',()=>{
  const f=fixture();
  f.write(['park']);
  f.click(f.b);
  assert.deepEqual(f.saved(),['park','hills']);
  f.storage(['park']);
  assert.equal(f.a['aria-pressed'],'true');
  assert.equal(f.b['aria-pressed'],'true');
});

test('same-key session storage events cannot change saved rides; another tab can clear them',()=>{
  const f=fixture();
  f.click(f.a);
  f.storage(null,{},null);
  assert.equal(f.a['aria-pressed'],'true');
  assert.equal(f.notifications(),1);
  f.write(null);
  f.storage(null);
  assert.equal(f.a['aria-pressed'],'false');
});

test('failed writes remain usable in memory and merge with remote saves once storage recovers',()=>{
  const f=fixture('en');
  f.block();
  f.click(f.a);
  assert.equal(f.a['aria-pressed'],'true');
  assert.match(f.a.parentElement.status.textContent,/only last while this page is open/);
  f.write(['hills']);
  f.storage(['hills']);
  assert.equal(f.a['aria-pressed'],'true');
  assert.equal(f.b['aria-pressed'],'true');
  f.unblock();
  f.click(f.b);
  assert.deepEqual(f.saved(),['park']);
  assert.equal(f.a.parentElement.status.textContent,'');
  assert.equal(f.b['aria-pressed'],'false');
});
