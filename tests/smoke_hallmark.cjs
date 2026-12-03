/* Serve this checkout at /new-project/. Run with Playwright and Chromium. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const root=process.env.HALLMARK_URL||'http://127.0.0.1:8766/new-project/';
const all=execFileSync('git',['ls-files','*.html'],{encoding:'utf8'}).trim().split('\n')
  .filter(p=>!p.startsWith('assets/')&&!p.startsWith('templates/'));
const widths=[360,820,1180,1440];
(async()=>{
 const browser=await chromium.launch({
   executablePath:process.env.CHROMIUM_PATH,
   args:process.env.HALLMARK_URL?['--ignore-certificate-errors']:[],
   proxy:process.env.HALLMARK_URL&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined
 });
 try{
   if(!process.env.HALLMARK_URL){
     const queue=widths.flatMap(width=>all.map(path=>({path,width})));
     const fails=[];
     await Promise.all(Array.from({length:6},async()=>{
       const p=await browser.newPage({reducedMotion:'reduce'});let issues=[];
       await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(root).origin?r.continue():r.fulfill({body:'',status:200}));
       p.on('pageerror',e=>issues.push(e.message));
       p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(root))issues.push(r.url()+' '+r.status());});
       while(queue.length){
         const {path,width}=queue.shift();issues=[];
         await p.setViewportSize({width,height:900});
         try{
           await p.goto(root+path,{waitUntil:'domcontentloaded'});
           assert.equal(await p.locator('[data-shared-header]').count(),1);
           assert(await p.locator('main').isVisible());
           const state=await p.evaluate(()=>{
             const html=document.documentElement;
             return {
               token:getComputedStyle(html).getPropertyValue('--hall-wide').trim(),
               background:getComputedStyle(document.body).backgroundImage,
               repeat:getComputedStyle(document.body).backgroundRepeat,
               bodyWidth:document.body.scrollWidth, viewport:innerWidth,
               missing:[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.getBoundingClientRect().width>0).map(i=>i.getAttribute('src'))
             };
           });
           assert.equal(state.token,'1120px');
           assert(state.background.includes('route-diagonal-tile.svg'),'missing site-wide decoration');
           assert.equal(state.repeat,'repeat');
           assert(state.bodyWidth<=state.viewport+3,'body overflow '+state.bodyWidth);
           assert.deepEqual(state.missing,[]);
           assert.deepEqual(issues,[]);
         }catch(e){fails.push([path,width,e.message]);}
       }
       await p.close();
     }));
     if(fails.length){console.error(JSON.stringify(fails));throw Error(fails.length+' page measurements failed');}
     console.log(all.length+' public pages × '+widths.join('/')+' px');
   }

   const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
   const p=await context.newPage();
   await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
   await p.goto(root+'index.html');
   if(process.env.HALLMARK_URL)assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--hall-wide').trim()),'1120px');
   // The cover opens the weekend shortlist; the catalogue remains one step away.
   await p.locator('.cover-action[href="#route-day"]').click();
   await p.waitForURL(url=>url.hash==='#route-day');
   assert.equal(await p.locator('.weekend-card').count(),3);
   await p.locator('.weekend-heading a[href="./routes.html"]').click();
   await p.waitForURL('**/routes.html');
   const linework=p.locator('.route-diagonals');
   assert.equal(await linework.getAttribute('aria-hidden'),'true');
   const stripe=await linework.boundingBox(), image=await p.locator('.route-front img').boundingBox();
   assert(stripe && stripe.height>=72 && stripe.y+stripe.height<=image.y);
   assert.equal(await linework.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
   await p.locator('.route-row:visible').first().waitFor();
   assert.equal(await p.locator('.route-row:visible').count(),10);
   await p.locator('#ride-filters [name=surface]').selectOption('rough');
   assert.equal(await p.locator('.route-row:visible').count(),3);
   await p.locator('#ride-filters button[type=reset]').click();
   await p.waitForFunction(()=>document.querySelectorAll('.route-row:not([hidden])').length===10);
   const summary=p.locator('.route-row summary:visible').first();
   await summary.focus();
   await summary.press('Enter');
   assert(await p.locator('.route-row details[open]').first().isVisible());
   await p.locator('a.language-link').click();
   await p.waitForURL('**/en/routes.html');
   assert(await p.locator('.route-row').first().isVisible());
   await p.locator('a.language-link').click();
   await p.locator('.route-front-actions a[href="./map.html"]').click();
   await p.locator('.terrain-panel').waitFor();
   const gpx='<gpx><trk><trkseg><trkpt lat="42.552" lon="75.112"/><trkpt lat="42.485" lon="75.083"/></trkseg></trk></gpx>';
   await p.locator('[data-general-gpx]').setInputFiles({name:'test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
   await p.locator('.elevation-results').waitFor();
   await p.goto(root+'selection.html');
   await p.locator('#fit-form select[name=surface]').selectOption('gravel');
   await p.locator('input[name=height]').fill('180');
   await p.locator('input[name=weight]').fill('76');
   await p.locator('#fit-form button[type=submit]').click();
   await p.locator('#fit-result').waitFor();
   await p.goto(root+'install.html');
   await p.waitForFunction(()=>navigator.serviceWorker.controller);
   const cdp=await context.newCDPSession(p);
   assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
   console.log('Navigation, filters, multilingual links, GPX, bike finder and PWA passed');
   await context.close();
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
