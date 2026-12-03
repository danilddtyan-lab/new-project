'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.CATALOG_TEST_URL||'http://127.0.0.1:8765/new-project/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
  for(const [width,english] of [[320,false],[390,true],[768,true],[1440,false]]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   let releaseMedia;
   const waitForKeyboard=new Promise(resolve=>{releaseMedia=resolve;});
   await page.route('**/data/product-media.json**',async route=>{
    const frame=await waitForKeyboard;
    await route.fulfill({json:{[frame]:[{image_url:'./data/images/illustrations/frame.webp',source:'Local test fixture'}]}});
   });
   await page.goto(root+(english?'en/':'')+'catalog.html',{waitUntil:'domcontentloaded'});
   const compare=page.getByRole('button',{name:english?/^Compare:/:/^Сравнить:/});
   const first=compare.first();
   await first.waitFor();
   const id=await first.getAttribute('data-frame');
   await first.focus();
   const waitForMedia=page.waitForResponse(res=>res.url().includes('/data/product-media.json'));
   releaseMedia(id);
   await waitForMedia;
   await page.waitForFunction(()=>document.querySelector('#photo-filter')?.hidden===false);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.frame),id);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'compare');
   const focused=page.locator('[data-action=compare]:focus');
   assert((await focused.boundingBox()).height>=44);
   await focused.press('Enter');
   assert.equal(await page.locator('[data-action=compare]:focus').getAttribute('aria-pressed'),'true');
   await page.getByText(english?'Add one more frame to compare.':'Добавьте ещё одну раму, чтобы сравнить.').waitFor();
   const others=page.locator('[data-action=compare][aria-pressed=false]');
   await others.first().press('Enter');
   await others.first().press('Enter');
   await page.getByText(english?/Limit: 3 frames/:/Лимит: 3 рамы/).waitFor();
   assert(await others.first().isDisabled());
   await page.locator('#compare-open').press('Enter');
   assert(await page.getByRole('dialog').isVisible());
   await page.keyboard.press('Escape');
   assert.equal(await page.getByRole('dialog').isVisible(),false);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   console.log(width,'media focus, compare and overflow OK');await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
