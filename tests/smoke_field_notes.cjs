/* Serve the repository at /new-project/. Use Playwright with Chromium. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root='http://127.0.0.1:8778/new-project/';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const [width,height] of [[320,680],[820,1180],[1180,820],[1440,1000]]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('response',response=>{if(response.url().startsWith(root)&&!response.ok())errors.push(response.url());});
      await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));

      // From both home pages, navigate to the correct guide and back to the same topic in the other language.
      for(const [slug,ruTitle,enTitle] of [
        ['frames',/Как выбрать раму/,/How to choose a bikepacking frame/],
        ['bags',/Как выбрать и уложить сумки/,/How to choose and pack bikepacking bags/],
      ]){
        const guides=[];
        for(const [lang,prefix,title] of [['ru','',ruTitle],['en','en/',enTitle]]){
          await page.goto(root+prefix+'index.html');
          await page.locator('#tideace a[href="./field-notes/'+slug+'.html"]').click();
          assert(page.url().endsWith('/'+prefix+'field-notes/'+slug+'.html'));
          assert.match(await page.locator('h1').textContent(),title);
          assert.equal(await page.locator('html').getAttribute('lang'),lang);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          assert.equal(await page.locator('[data-shared-header]').count(),1);
          assert.equal(await page.locator('.field-note section[aria-labelledby^=chapter-]').count(),3);
          guides.push(await page.locator('.field-note-sources a').evaluateAll(links=>links.map(a=>a.href)));
          const language=page.locator('a.language-link');
          await language.focus();await language.press('Enter');
          await page.waitForURL(root+(lang==='ru'?'en/':'')+'field-notes/'+slug+'.html');
        }
        assert.deepEqual(guides[0],guides[1],'the translations must share manufacturer sources');
        assert.equal(guides[0].length,3);
      }
      assert.deepEqual(errors,[]);
      console.log(width,height,'field notes RU/EN and sources OK');
      await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
