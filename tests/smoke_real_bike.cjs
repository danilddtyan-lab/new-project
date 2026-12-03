'use strict';

// Run against a static server mounted at /new-project/. See docs/source-review.md.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const target=process.env.BIKE_TEST_URL||'http://127.0.0.1:8762/new-project/';

async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const [width,height,lang,reduce] of [[360,800,'ru',false],[768,1024,'en',false],[1440,900,'ru',false],[360,800,'ru',true]]){
      const ctx=await browser.newContext({viewport:{width,height},reducedMotion:reduce?'reduce':'no-preference',hasTouch:width<800});
      const page=await ctx.newPage(), errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(new URL(lang==='en'?'en/':'./',target).href);
      const photo=page.locator('.vb-fallback img');
      await photo.evaluate(image=>image.decode());
      assert.match(await photo.evaluate(image=>image.currentSrc),/bike-cutout(?:-1x)?\.(?:webp|png)\?v=2$/);
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      assert.equal(await page.locator('[data-shared-header]').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      if(reduce){
        assert.equal(await page.locator('.vb-stage canvas').count(),0);
        assert.equal(await page.locator('.vb-fallback img').isVisible(),true);
      }else{
        await page.locator('.vb-ready .vb-stage canvas').waitFor();
        const scene=page.locator('.vb-story');
        await scene.evaluate(section=>window.scrollTo({top:section.offsetTop+(section.clientHeight-innerHeight)*.245,behavior:'instant'}));
        await page.locator('.vb-inspect').waitFor();
        await page.locator('[data-node="3"]').click();
        assert.equal(await page.locator('[data-node="3"]').getAttribute('aria-pressed'),'true');
        await page.locator('.vb-inspect img').evaluate(image=>image.decode());
        assert.match(await page.locator('.vb-inspect img').getAttribute('src'),/bike-original\.jpg$/);
        await page.locator('[data-node="3"]').press('Tab');
        await scene.evaluate(section=>window.scrollTo({top:section.offsetTop+(section.clientHeight-innerHeight)*.56,behavior:'instant'}));
        await page.locator('.vb-choices').waitFor();
        const mountain=page.locator('[data-ride="2"]');
        await mountain.click();
        assert.equal(await mountain.getAttribute('aria-pressed'),'true');
        assert.match(await page.locator('.vb-profile path').getAttribute('d'),/^M/);
        await scene.evaluate(section=>window.scrollTo({top:section.offsetTop+(section.clientHeight-innerHeight)*.98,behavior:'instant'}));
        await page.waitForFunction(()=>document.querySelector('.vb-cta').hash==='#vb-contacts');
      }
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }finally{ await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
