/* Browser checks exercise real limits and synthetic payload examples without publishing fixtures. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root='http://127.0.0.1:8780/new-project/';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const [width,height,lang] of [[320,680,'ru'],[390,844,'en'],[820,1180,'en'],[1180,820,'ru'],[1440,1000,'en']]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      const errors=[];page.on('pageerror',err=>errors.push(err.message));
      await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
      const locale=lang==='en'?'en/':'';
      const run=async()=>{await page.locator('#fit-form button[type=submit]').click();await page.locator('#fit-result').waitFor();};
      await page.goto(root+locale+'selection.html');
      await page.locator('[name=surface]').selectOption('gravel');
      await page.locator('[name=style]').selectOption('touring');
      await page.locator('[name=height]').fill('196');
      await page.locator('[name=weight]').fill('100');
      await page.locator('.fit-advanced summary').click();
      await page.locator('[name=luggage]').fill('10');
      await page.locator('[name=bikeWeight]').fill('10');

      // Document the exact-system-limit case, then increase only bike mass.
      await run();
      const bikes=page.locator('.fit-complete-bikes');
      await bikes.locator('.fit-matches li').first().waitFor();
      let report=await bikes.textContent();
      assert.match(report,/Aspect ALLROAD PRO 2026/);
      assert.match(report,lang==='ru'?/120 кг при лимите 120 кг/:/120 kg against a 120 kg limit/);
      assert.equal(await page.locator('#fit-result a[href="./field-notes/frames.html"]').count(),1);
      await page.locator('[name=bikeWeight]').fill('11');
      await run();
      await page.waitForFunction(()=>!document.querySelector('.fit-complete-bikes').textContent.includes('Aspect ALLROAD PRO 2026'));
      report=await bikes.textContent();
      assert.match(report,lang==='ru'?/выше опубликованного значения веса/:/above the published weight limit/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));

      // A cargo-only limit must not be presented as including the bicycle.
      await page.route('**/data/fit-bikes.json',r=>r.fulfill({json:{models:[{
        brand:'Fixture',name:'Payload',surfaces:['gravel'],sizes:[{min:170,max:190,label:'M'}],
        source:'https://example.com/model',sizeSource:'https://example.com/sizes',
        limit:{basis:'payload',kg:110,source:'https://example.com/load'}
      }]}}));
      await page.reload();
      await page.locator('[name=surface]').selectOption('gravel');
      await page.locator('[name=height]').fill('180');
      await page.locator('[name=weight]').fill('100');
      await run();await bikes.locator('.fit-matches li').first().waitFor();
      report=await bikes.textContent();
      assert.match(report,lang==='ru'?/Введите массу багажа или 0/:/Enter cargo weight or 0/);
      assert.doesNotMatch(report,lang==='ru'?/считается вместе с велосипедом/:/includes the bicycle and cargo/);
      assert.deepEqual(errors,[]);
      console.log(width,height,lang,'system, overload and payload OK');
      await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
