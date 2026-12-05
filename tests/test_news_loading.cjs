'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../assets/js/news-feed.js'), 'utf8');

async function boot(lang, brokenFile) {
  const notice = {hidden:true};
  const status = {textContent:'',classList:{remove(){}}};
  const requests = [];
  const context = {
    document:{
      documentElement:{lang}, body:{dataset:{root:'../'}},
      getElementById(id) {
        if (id === 'news-translation-notice') return lang === 'en' ? notice : null;
        if (id === 'feed-status') return status;
        return null;
      },
    },
    async fetch(url) {
      const file = url.split('/').pop();
      requests.push(file);
      return {ok:file !== brokenFile, status:503, json:async()=>file === 'news.json' ? [] : {}};
    },
  };
  await vm.runInNewContext(script, context);
  return {notice:notice.hidden, status:status.textContent, requests};
}

test('missing translations announce a Russian fallback instead of a feed error', async()=>{
  assert.deepEqual(await boot('en', 'news.en.json'),
    {notice:false,status:'',requests:['news.en.json','news.json']});
  assert.equal((await boot('en')).notice,true);
});

test('a source feed failure still reports a real error; RU requests no translations', async()=>{
  const en = await boot('en','news.json');
  assert.equal(en.notice,true);
  assert.match(en.status,/Could not load news/);
  assert.deepEqual((await boot('ru')).requests,['news.json']);
});

test('news language URL transfers only fixed filters and its story anchor', async()=>{
  const document = {documentElement:{lang:'ru'},body:{dataset:{}},getElementById(){return null}};
  const context = vm.createContext({document,URL,fetch:async()=>({ok:true,json:async()=>[]})});
  await vm.runInContext(script,context);
  const get = vm.runInContext('newsLanguageDestination',context);
  const english = new URL(get('https://example.com/en/news.html?q=private',
    {category:'гонщики',region:'Кыргызстан'},'champions-sergey-cherepanov'));
  assert.deepEqual([...english.searchParams], [['category','гонщики'],['region','Кыргызстан']]);
  assert.equal(english.hash,'#champions-sergey-cherepanov');
  english.pathname = '/news.html';
  const russian = new URL(get(english.href,{category:'',region:'Кыргызстан'},''));
  assert.deepEqual([...russian.searchParams],[['region','Кыргызстан']]);
  assert.equal(russian.hash,'');
});
