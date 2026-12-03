const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.WEEKEND_URL||'http://127.0.0.1:8772/new-project/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
   args:process.env.WEEKEND_URL?['--ignore-certificate-errors']:[],
   proxy:process.env.WEEKEND_URL&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 try{
   for(const [width,height,lang,reduced] of [[320,680,'ru','reduce'],[390,844,'en','no-preference'],[820,1180,'ru','reduce'],[1180,820,'en','reduce'],[1440,1000,'ru','reduce']]){
     const p=await browser.newPage({viewport:{width,height},hasTouch:width<900,reducedMotion:reduced});
     // Observe runtime failures and decide whether the sound was fetched before consent.
     const errors=[], audioRequests=[];p.on('pageerror',e=>errors.push(e.message));
     p.on('request',req=>{if(req.url().includes('veloburo-intro.ogg'))audioRequests.push(req.url());});
     await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
     const locale=lang==='en'?'en/':'';
     await p.goto(root+locale+'index.html');
     assert.equal(await p.locator('.weekend-card').count(),3);
     assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
     const photo=p.locator('.cover-photo image');
     const imagePath=await photo.getAttribute('href');
     assert((await p.request.get(new URL(imagePath,p.url()).href)).ok());
     assert.equal(await p.locator('header[data-shared-header]').count(),1);
     for(const link of await p.locator('.weekend-actions a').all()){
       assert((await p.request.get(new URL(await link.getAttribute('href'),p.url()).href)).ok());
     }
     assert.deepEqual(audioRequests,[]);
     const audioButton=p.locator('[data-hero-audio]');
     await audioButton.click();
     await p.waitForFunction(()=>document.querySelector('[data-hero-audio]').getAttribute('aria-pressed')==='true');
     assert(audioRequests.length>0);
     await audioButton.click();
     await p.waitForFunction(()=>document.querySelector('[data-hero-audio]').getAttribute('aria-pressed')==='false');
     await p.locator('[data-save-ride=bishkek-yntymak-loop]').click();
     assert.equal(await p.locator('[data-save-ride=bishkek-yntymak-loop]').getAttribute('aria-pressed'),'true');
     await p.locator('[data-weekend-profile] summary').click();
     const gpx='<gpx><trk><trkseg><trkpt lat="42.83" lon="74.62"><ele>830</ele></trkpt><trkpt lat="42.72" lon="74.63"><ele>1360</ele></trkpt></trkseg><trkseg><trkpt lat="42.71" lon="74.62"><ele>1375</ele></trkpt><trkpt lat="42.68" lon="74.64"><ele>1440</ele></trkpt></trkseg></trk></gpx>';
     await p.locator('[data-weekend-profile] input').setInputFiles({name:'route-test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
     const preview=p.locator('[data-weekend-profile] svg');await preview.waitFor();
     assert.equal(await preview.locator('polyline').count(),2);
     const play=p.locator('[data-profile-play]');
     if(reduced==='reduce')assert.equal(await play.isVisible(),false);
     else {
       await play.click();
       await p.waitForFunction(()=>document.querySelector('[data-weekend-profile] circle')?.getAttribute('visibility')==='visible');
     }
     await p.locator('.cover-action').focus();
     await p.keyboard.press('Enter');
     assert(p.url().endsWith('#route-day'));
     assert.equal(await p.evaluate(()=>document.activeElement.id),'route-day');
     const urban=p.locator('.weekend-card').first();
     await urban.locator('.weekend-actions a').click();
     await p.waitForURL('**/route-guides/bishkek-yntymak-loop.html');
     assert(await p.locator('a[href*="komoot.com"]').first().isVisible());
     assert.equal(await p.locator('a[download]').count(),0);
     await p.goBack();
     await p.locator('.weekend-heading a').click();
     await p.waitForURL('**/'+locale+'routes.html');
     assert(p.url().endsWith(locale+'routes.html'));
     const rows=p.locator('.route-row:visible');
     await rows.first().waitFor();
     assert.equal(await rows.count(),10);
     // The same source record feeds the catalogue and its matching guide.
     const oneWay=rows.filter({has:p.locator('a[href="./route-guides/suusamyr-kyzyl-oi.html"]')});
     const expected=lang==='ru'?'40,1 км':'40.1 km';
     assert.equal(await oneWay.locator('.route-metrics dd').first().textContent(),expected);
     const guide=await p.request.get(root+locale+'route-guides/suusamyr-kyzyl-oi.html');
     assert(guide.ok());
     assert((await guide.text()).includes('<dd>'+expected+'</dd>'));
     await p.locator('.route-filter-extra summary').click();
     await p.locator('input[name=maxClimb]').fill('0');
     assert.equal(await rows.count(),0,'unknown climbing must not count as zero');
     await p.locator('input[name=maxClimb]').fill('');
     await p.locator('input[name=maxKm]').fill('40');
     await p.locator('input[name=maxClimb]').fill('150');
     await p.locator('select[name=shape]').selectOption('loop');
     await p.locator('input[name=savedOnly]').check();
     assert.equal(await rows.count(),1);
     assert.equal(await rows.locator('button[data-save-ride]').getAttribute('aria-pressed'),'true');
     await p.reload();
     const item=p.locator('[data-save-ride=bishkek-yntymak-loop]');
     assert.equal(await item.getAttribute('aria-pressed'),'true');
     await item.click();assert.equal(await item.getAttribute('aria-pressed'),'false');
     assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
     assert.deepEqual(errors,[]);
     console.log(width,lang,reduced,'OK');await p.close();
   }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
