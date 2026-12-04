/* Browser checks for sharing saved rides between tabs and catching storage failures. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root='http://127.0.0.1:8772/new-project/';
const id='bishkek-yntymak-loop', selector='[data-save-ride='+id+']';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await context.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
    const home=await context.newPage(), catalogue=await context.newPage();
    await home.goto(root);await catalogue.goto(root+'en/routes.html');
    await catalogue.locator('.route-filter-extra summary').click();
    await catalogue.locator('[name=savedOnly]').check();
    assert.equal(await catalogue.locator('.route-row:visible').count(),0);
    await home.locator(selector).click();
    await catalogue.locator(selector).waitFor({state:'visible'});
    assert.equal(await catalogue.locator(selector).getAttribute('aria-pressed'),'true');
    await catalogue.locator(selector).focus();
    await catalogue.keyboard.press('Enter');
    await catalogue.locator(selector).waitFor({state:'hidden'});
    assert(await catalogue.locator('[name=routeSearch]').evaluate(el=>el===document.activeElement));
    await home.waitForFunction(sel=>document.querySelector(sel)?.getAttribute('aria-pressed')==='false',selector);
    await context.close();

    for(const [locale,warning] of [['',/только пока открыта страница/],['en/',/only last while this page is open/]]){
      const page=await browser.newPage({viewport:{width:320,height:680}});
      const errors=[];page.on('pageerror',err=>errors.push(err.message));
      await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
      await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Storage blocked','QuotaExceededError');};});
      await page.goto(root+locale);
      await page.locator(selector).click();
      assert.equal(await page.locator(selector).getAttribute('aria-pressed'),'true');
      assert.match(await page.locator('[data-save-status]').textContent(),warning);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.reload();
      assert.equal(await page.locator(selector).getAttribute('aria-pressed'),'false');
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('Saved only syncs across tabs; storage failures are reported in RU and EN');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
