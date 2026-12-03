const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const {execFile} = require('node:child_process');
const getTile = require('node:util').promisify(execFile);
const root = process.env.REGIONAL_MAP_URL || 'http://127.0.0.1:8753/new-project/';
(async () => {
  const b = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const [width,height,file] of [[360,820,'map.html'],[820,1180,'en/map.html'],[1180,820,'map.html'],[1440,1000,'en/map.html']]){
      const p=await b.newPage({viewport:{width,height},hasTouch:width<900});
      const errors=[], requested=[];
      p.on('pageerror', e=>errors.push(e.message));
      p.on('response', r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
      await p.route('https://tiles.mapterhorn.com/**',async (route)=>{
        const url=route.request().url();
        requested.push(url);
        if(!process.env.TILE_VIA_CURL)return route.continue();
        const {stdout:body}=await getTile('curl',['-fLsS','--max-time','15',url],{encoding:'buffer'});
        await route.fulfill({body,status:200,contentType:'image/webp',headers:{'access-control-allow-origin':'*'}});
      });
      const open=()=>p.goto(root+file);
      const canvas=p.locator('.terrain-panel canvas').first();
      const pick=p.locator('[data-action=pick]');
      const detail=p.locator('[data-action=detail]');
      const region=p.locator('[data-terrain-area]');
      await open();
      await canvas.waitFor({state:'visible'});
      assert.match(await region.textContent(),/300/);
      assert.equal(await p.locator('[data-shared-header]').count(),1);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      assert.equal(requested.length,0);
      if(process.env.REGIONAL_SHOTS)await canvas.screenshot({path:process.env.REGIONAL_SHOTS+'/'+width+'.png'});
      if(width===1440){
        await pick.click();
        for(let i=0;i<14;i++) await canvas.press('ArrowRight');
        await canvas.press('Enter');
        await p.waitForFunction(()=>document.querySelector('[data-action=detail]').getAttribute('aria-pressed')==='true',{},{timeout:23000}).catch(async e=>{console.log('detail debug', requested,errors, await p.locator('[role=status]').textContent());throw e;});
        assert(requested.some(u=>u.includes('/10/')));
        await region.selectOption('overview');
        await pick.waitFor({state:'visible'});
        const gpx='<gpx version="1.1"><trk><trkseg><trkpt lat="42.50" lon="76.55"/><trkpt lat="42.50" lon="76.63"/></trkseg></trk></gpx>';
        await p.locator('[data-general-gpx]').setInputFiles({name:'external-area.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
        await p.locator('.elevation-results').waitFor({state:'visible',timeout:45000});
        assert(requested.some(u=>u.includes('/9/')));
        assert.match(await p.locator('[data-profile-coverage]').textContent(),/6[,.]/);
      }else if(width===360){
        await pick.click();
        const r=await canvas.boundingBox();
        await p.touchscreen.tap(r.x+r.width*.5,r.y+r.height*.54);
        await p.waitForFunction(()=>document.querySelector('[data-action=detail]').getAttribute('aria-pressed')==='true');
        await region.selectOption('overview');
        await region.focus();
        await region.press('Home');
        await region.press('ArrowDown');
        await region.press('ArrowDown');
        await region.press('Enter');
        assert.equal(await region.inputValue(),'kegety');;
        await p.locator('[data-road-legend]').waitFor({state:'visible'});
        await detail.click();
        await pick.waitFor({state:'visible'});
      }
      await p.locator('a.language-link').click();
      await p.waitForURL(new URL(file.startsWith('en/')?'map.html':'en/map.html',root).href);
      assert.deepEqual(errors,[]);
      console.log(width+'×'+height+' OK');
      await p.close();
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
