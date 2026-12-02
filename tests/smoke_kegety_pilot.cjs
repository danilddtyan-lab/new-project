/* Run against a static server serving the repository at /new-project/. */
const assert = require('node:assert/strict');
const {chromium, devices} = require('playwright');
const base = process.env.PILOT_URL || 'http://127.0.0.1:8751/new-project/';
const chrome = process.env.CHROMIUM_PATH;
(async () => {
  const browser = await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    for (const [width, height, file, touch] of [
      [1440,1000,'kegety-pilot.html',false], [820,1180,'en/kegety-pilot.html',true],
      [1180,820,'kegety-pilot.html',true], [360,820,'en/kegety-pilot.html',true],
    ]) {
      const page = await browser.newPage({viewport:{width,height},hasTouch:touch});
      const errors = [], resources = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
      page.on('response', r => { if (r.status()>=400) errors.push(r.url()); resources.push(r.url()); });
      await page.goto(base+file);
      const canvas=page.locator('canvas');
      const get = action => page.locator(`[data-action=${action}]`);
      await canvas.waitFor({state:'visible'});
      assert.equal(await get('lite').getAttribute('aria-pressed'),String(touch));
      assert(resources.some(url=>url.endsWith(touch?'dem-129.bin':'dem-257.bin')));
      assert.equal(await page.locator('[data-shared-header]').count(),1);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await canvas.scrollIntoViewIfNeeded();
      const before=await canvas.screenshot({path:process.env.PILOT_SHOTS ? `${process.env.PILOT_SHOTS}/${width}.png` : undefined});
      await get('zoomIn').click();
      await get('rotateRight').click();
      await get('top').click();
      assert.equal(await get('top').getAttribute('aria-pressed'),'true');
      await page.waitForTimeout(500);
      assert.notDeepEqual(await canvas.screenshot(),before,'camera changes visible pixels');
      await get('reset').click();
      assert.equal(await get('top').getAttribute('aria-pressed'),'false');
      await get('lite').click();
      await page.waitForFunction(value=>document.querySelector('[data-action=lite]').getAttribute('aria-pressed')===value,String(!touch));
      assert(resources.some(url=>url.endsWith(touch?'dem-257.bin':'dem-129.bin')));
      await page.locator('a.language-link').click();
      await page.waitForURL(new URL(file.startsWith('en/') ? 'kegety-pilot.html' : 'en/kegety-pilot.html',base).href);
      await page.locator('.kegety-back').click();
      await page.waitForURL('**/map.html');
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(`Rendered and verified at ${width} × ${height}`);
    }
    const fallback=await browser.newPage({viewport:devices['Pixel 7'].viewport});
    await fallback.addInitScript(() => {
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==='webgl2'?null:original.call(this,type,...args);
      };
    });
    await fallback.goto(base+'kegety-pilot.html');
    await fallback.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('3D недоступно'));
    assert.equal(await fallback.locator('canvas').isVisible(),false);
    assert(await fallback.locator('.kegety-scene img').evaluate(img=>img.complete && img.naturalWidth>0));
    assert(await fallback.locator('[data-action=top]').isDisabled());
    await fallback.close();
    console.log('Static fallback verified with WebGL 2 disabled');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
