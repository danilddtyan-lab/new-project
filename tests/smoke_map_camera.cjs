'use strict';

const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, site} = require('./smoke_kegety_atlas.cjs');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']});
  try {
    const context = await browser.newContext({viewport: {width: 320, height: 800},
      deviceScaleFactor: .6, reducedMotion: 'reduce', serviceWorkers: 'block', ignoreHTTPSErrors: true});
    const page = await setup(context);
    await page.addInitScript(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async writeText(url){window.copiedCameraLink=url;},
    }}));
    await page.goto(site+'map.html?area=songkul&view=satellite&layers=trails,camps,cycle',{waitUntil:'domcontentloaded'});
    await page.locator('[data-atlas][data-state=ready]').waitFor({timeout:45000});
    await page.evaluate(() => window.mapUnderTest.jumpTo({center:[75.2375,41.8235],zoom:9.2,pitch:34,bearing:30}));
    assert(!(new URL(page.url()).searchParams.has('camera')));
    const share = page.locator('[data-camera-share]');
    assert((await share.boundingBox()).height >= 44);
    await share.evaluate(button=>button.focus({preventScroll:true}));
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>window.copiedCameraLink);
    const copied = new URL(await page.evaluate(()=>window.copiedCameraLink));
    assert.equal(copied.searchParams.get('camera'),'75.2375,41.8235,9.2,34,30');
    assert.equal(copied.searchParams.get('view'),'satellite');
    assert.equal(copied.searchParams.get('layers'),'trails,camps,cycle');

    const destination = await page.locator('.language-link').getAttribute('href');
    await page.setViewportSize({width:1440,height:800});
    await page.goto(destination,{waitUntil:'domcontentloaded'});
    await page.locator('[data-atlas][data-state=ready]').waitFor({timeout:45000});
    const camera = await page.evaluate(()=>{
      const map=window.mapUnderTest;
      const center=map.getCenter();
      return [center.lng.toFixed(5),center.lat.toFixed(5),map.getZoom().toFixed(3),map.getPitch(),map.getBearing()];
    });
    assert.deepEqual(camera,['75.23750','41.82350','9.200',34,30]);
    assert.equal(await page.locator('[data-atlas-view]').inputValue(),'satellite');
    assert(!(await page.locator('[data-map-layer="labels"]').isChecked()));

    await page.evaluate(()=>{
      window.mapUnderTest.jumpTo({center:[75.25,41.82]});
      navigator.clipboard.writeText=async()=>{throw Error('Clipboard unavailable');};
    });
    assert(!(new URL(page.url()).searchParams.has('camera')));
    await share.evaluate(button=>button.click());
    const field = page.locator('[data-camera-url]');
    await field.waitFor();
    assert.equal(new URL(await field.inputValue()).searchParams.get('camera'),'75.25,41.82,9.2,34,30');
    assert.match(await page.locator('[data-camera-status]').innerText(),/selected link/);
    console.log('RU/EN: copy on 320px, exact camera restore on 1440px and clipboard fallback');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
