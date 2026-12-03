'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

test('catalog actions keep recognizable names and keyboard focus when media arrives', async () => {
  const doc = {};
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, {
      value: id === 'sort' ? 'featured' : '', handlers:{},
      addEventListener(name, handler){ this.handlers[name]=handler; },
      setAttribute(){}, add(){}, scrollIntoView(){}, querySelectorAll(){ return []; },
      focus(){ doc.activeElement=this; }
    });
    return nodes.get(id);
  };
  const grid=get('grid');
  let actions=[];
  Object.defineProperty(grid,'innerHTML',{
    set(markup){
      if(actions.includes(doc.activeElement)) doc.activeElement=null;
      this.markup=markup;
      actions=Array.from(markup.matchAll(/data-action="([^"]+)" data-frame="([^"]+)"/g),([,action,frame])=>({
        dataset:{action,frame},
        closest(selector){return selector.startsWith('button')&&action==='manufacturer'?null:this;},
        focus(){doc.activeElement=this;}
      }));
    }
  });
  grid.contains=el=>actions.includes(el);
  grid.querySelectorAll=()=>actions;
  doc.getElementById=get;
  doc.querySelectorAll=()=>[];
  let provideMedia;
  const productMedia=new Promise(resolve=>{provideMedia=resolve;});
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/app.js'),'utf8'),{
    document:doc,
    frames:[{id:'alpha/one',brand:'Alpha',model:'R1',m:'steel',t:'G',region:'EU',url:'https://example.com/frame'}],
    terrain:{G:'Гравий'}, material:{steel:'Сталь'}, brands:[['Alpha']], framePhotos:new Map(), frameSpecs:{}, frameDetails:{},
    regionNames:{EU:'Европа'}, renderFramePhoto:()=>'', renderMarketLink:()=>'', productMedia,
    localStorage:{getItem:()=>null}, location:{search:''}, URLSearchParams, Option:function(){}
  });
  const firstCompare=actions[1];
  firstCompare.focus();
  provideMedia({});
  await productMedia;
  assert.notEqual(doc.activeElement,firstCompare);
  assert.equal(doc.activeElement,actions[1]);
  assert.match(grid.markup,/aria-label="Сравнить: Alpha R1" aria-pressed="false"[^>]*>Сравнить/);
  assert.match(grid.markup,/aria-label="Подробнее о Alpha R1 на сайте производителя">Подробнее/);
  grid.handlers.click({target:actions[1]});
  assert.equal(doc.activeElement,actions[1]);
  assert.match(grid.markup,/aria-label="Сравнить: Alpha R1" aria-pressed="true"[^>]*><span aria-hidden="true">✓<\/span> Сравнить/);
});

