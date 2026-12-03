'use strict';

// Run against a static server mounted at /new-project/. See docs/source-review.md.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const target=process.env.BIKE_TEST_URL||'http://127.0.0.1:8762/new-project/';

async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    // Test the non-WebGL path independently of GPU support in the test browser.
    const fallbackOnly=process.env.BIKE_FALLBACK_ONLY==='1';
    const scenarios=[
      ...(!fallbackOnly?[[360,800,'ru','animated'],[768,1024,'en','animated'],[1440,900,'ru','animated']]:[]),
      [360,800,'ru','reduced'],[390,844,'en','reduced'],
      [320,680,'ru','no-cdn'],[390,844,'en','no-cdn'],
    ];
    for(const [width,height,lang,mode] of scenarios){
      const reduce=mode==='reduced';
      const phone=width<=390;
      const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:phone?2:1,
        isMobile:phone,hasTouch:width<800,reducedMotion:reduce?'reduce':'no-preference'});
      const page=await ctx.newPage(), errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      if(mode==='no-cdn')await page.route('https://cdnjs.cloudflare.com/**',route=>route.abort());
      await page.goto(new URL(lang==='en'?'en/':'./',target).href);
      const photo=page.locator('.vb-fallback img');
      await photo.evaluate(image=>image.decode());
      assert.match(await photo.evaluate(image=>image.currentSrc),/bike-cutout(?:-1x)?\.(?:webp|png)\?v=2$/);
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      assert.equal(await page.locator('[data-shared-header]').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      if(mode!=='animated'){
        assert.equal(await page.locator('.vb-stage canvas').count(),0);
        assert.equal(await photo.isVisible(),true);
        const skip=page.getByRole('link',{name:lang==='en'?'Skip intro':'Пропустить вступление',exact:true});
        const cta=page.getByRole('link',{name:lang==='en'?'Weekend rides':'Поездки на выходные',exact:true});
        for(const link of [skip,cta])assert.equal(await link.getAttribute('href'),'#route-day');
        await (reduce?skip.press('Enter'):cta.click());
        await page.waitForFunction(()=>{
          const heading=document.querySelector('#route-day h2').getBoundingClientRect();
          return location.hash==='#route-day'&&heading.bottom>0&&heading.top<innerHeight*.75;
        });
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
        assert.equal(await page.locator('.vb-scene').getAttribute('data-vb-phase'),'camp');
        assert.match(await page.locator('.vb-copy h2').innerText(),lang==='ru'?/Ставим лагерь/:/Camp goes up/);
      }
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }finally{ await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
