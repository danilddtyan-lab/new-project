/* Serve this repository at /new-project/. Install playwright in the test environment. */
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const root=process.env.PWA_TEST_URL||'http://127.0.0.1:8762/new-project/';
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    proxy:process.env.PWA_TEST_URL&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined
  });
  const clean=[];
  try{
    for(const [name,device] of [['phone',devices['Pixel 7']],['tablet',{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1440,height:1000}}]]){
      const ctx=await browser.newContext({...device,ignoreHTTPSErrors:true});
      const page=await ctx.newPage(), errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      // External fonts are optional and do not participate in installation/offline.
      if(!process.env.PWA_TEST_URL)await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
      await page.goto(root+'install.html');
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/new-project/sw.js'));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.locator('[data-shared-header]').count(),1);
      const cdp=await ctx.newCDPSession(page);
      const manifest=await cdp.send('Page.getAppManifest');
      assert(manifest.url.endsWith('/new-project/manifest.webmanifest'));
      assert.equal(manifest.errors.filter(e=>e.critical).length,0);
      if(name==='phone'){
        assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
        const data=JSON.parse(manifest.data);
        assert.equal(data.display,'standalone');assert.equal(data.scope,'./');assert.equal(data.start_url,'./');
        for(const icon of data.icons){
          const check=await page.evaluate(async src=>{
            const image=new Image();image.src=new URL(src,document.baseURI);await image.decode();
            return [image.naturalWidth,image.naturalHeight];
          },icon.src);
          assert.deepEqual(check,icon.sizes.split('x').map(Number));
        }
        // Verify the custom control forwards a browser install event, without claiming native installation.
        await page.evaluate(()=>{
          const event=new Event('beforeinstallprompt',{cancelable:true});
          event.prompt=async()=>{document.body.dataset.installPrompt='requested';};
          event.userChoice=Promise.resolve({outcome:'dismissed'});
          window.dispatchEvent(event);
        });
        await page.locator('[data-pwa-install]').click();
        assert.equal(await page.locator('body').getAttribute('data-install-prompt'),'requested');

        await page.locator('a.language-link').click();
        await page.waitForURL('**/en/install.html');
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
        await page.goBack();
        await page.waitForURL('**/install.html');
        assert.equal(await page.locator('html').getAttribute('lang'),'ru');

        // Profile and GPS file input still work inside the service-worker scope.
        await page.goto(root+'map.html');
        await page.locator('.terrain-panel').waitFor();
        const gpx='<gpx><trk><trkseg><trkpt lat="42.552" lon="75.112"/><trkpt lat="42.485" lon="75.083"/></trkseg></trk></gpx>';
        await page.locator('[data-general-gpx]').setInputFiles({name:'sample.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
        await page.locator('.elevation-results').waitFor();

        await ctx.setOffline(true);
        await page.goto(root+'routes.html?offline-smoke=1');
        assert.match(await page.locator('h1').textContent(),/без связи/);
        assert(page.url().endsWith('/new-project/routes.html?offline-smoke=1'));
        await page.goto(root+'en/routes.html?offline-smoke=1');
        assert.match(await page.locator('h1').textContent(),/offline/);
        await ctx.setOffline(false);
        await page.getByRole('button',{name:'Try again'}).click();
        await page.waitForFunction(()=>document.querySelector('[data-shared-header]'));
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
        const cached=await page.evaluate(async()=>{
          const keys=await caches.keys(), cache=await caches.open(keys.find(k=>k.startsWith('veloburo-offline:')));
          return (await cache.keys()).map(req=>new URL(req.url).pathname.split('/').pop()).sort();
        });
        assert.deepEqual(cached,['offline-en.html','offline-ru.html']);
      }
      assert.deepEqual(errors,[]);
      clean.push(name);
      await ctx.close();
    }
  }finally{await browser.close();}
  console.log('PWA checks passed: '+clean.join(', '));
})().catch(err=>{console.error(err);process.exitCode=1;});
