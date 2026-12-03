const {chromium}=require('playwright');
const path=require('node:path');
const dep=process.env.MAPLIBRE_FIXTURES;
const live=Boolean(process.env.MAP_TEST_URL);
const regions=live?[[390,844,'map.html',true]]:[[360,820,'map.html',true],[820,1180,'en/map.html',true],[1180,820,'map.html',false],[1440,1000,'en/map.html',false]];
if(!live&&!dep)throw Error('Set MAPLIBRE_FIXTURES to the directory holding maplibre-gl.js and maplibre-gl.css v5.24.1.');
const A=require('node:assert/strict');
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8756/new-project/';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],proxy:process.env.MAP_TEST_URL&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
 try{
 for(const [w,h,file,touch] of regions){
  const p=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:w,height:h},hasTouch:touch,reducedMotion:'reduce'});
  const errors=[],tileReq=[],backupReq=[];
  const testMirror=!live&&w===820;
  p.on('request',r=>{if(new URL(r.url()).hostname==='unpkg.com')backupReq.push(r.url());});
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(!process.env.MAP_TEST_URL){
   // Hold the renderer on the phone until both TileJSON requests start.
   // An accidental waterfall would stall here and the app would fall back.
   const catalogs=new Set();
   let releaseRenderer;
   const rendererGate=new Promise(resolve=>{releaseRenderer=resolve;});
   const seenCatalog=url=>{
    catalogs.add(new URL(url).hostname);
    if(catalogs.size===2)releaseRenderer();
   };
   const renderFile=r=>r.fulfill({path:path.join(dep,'maplibre-gl.'+r.request().url().split('.').pop()),headers:{'access-control-allow-origin':'*'}});
   await p.route('https://unpkg.com/**',renderFile);
   await p.route('https://cdn.jsdelivr.net/**',async r=>{
    if(w<500)await rendererGate;
    if(testMirror&&r.request().url().endsWith('.css'))return r.abort('blockedbyclient');
    await renderFile(r);
   });
   await p.route('https://vector.openstreetmap.org/**',r=>{
    tileReq.push(r.request().url());
    const headers={'access-control-allow-origin':'*'};
    if(r.request().url().endsWith('.json'))seenCatalog(r.request().url());
    if(r.request().url().endsWith('.json'))return r.fulfill({headers,json:{tilejson:'3.0.0',tiles:['https://vector.openstreetmap.org/mock/{z}/{x}/{y}.mvt'],maxzoom:14}});
    return r.fulfill({headers,contentType:'application/vnd.mapbox-vector-tile',body:Buffer.alloc(0)});
   });
   await p.route('https://tiles.mapterhorn.com/**',r=>{
    tileReq.push(r.request().url());
    const headers={'access-control-allow-origin':'*'};
    if(r.request().url().endsWith('.json'))seenCatalog(r.request().url());
    if(r.request().url().endsWith('.json'))return r.fulfill({headers,json:{tilejson:'3.0.0',tiles:['https://tiles.mapterhorn.com/mock/{z}/{x}/{y}.webp'],encoding:'terrarium',tileSize:512,maxzoom:12}});
    return r.fulfill({headers,path:path.join(__dirname,'fixtures','terrain-atlas-dem.webp')});
   });
  }
  if(live) p.on('response', r=>{if(r.ok()&&['vector.openstreetmap.org','tiles.mapterhorn.com'].includes(new URL(r.url()).hostname)&&/\.(mvt|webp)$/.test(r.url()))tileReq.push(r.url());});
  if(!live)await p.route('**/data/terrain/cycling-routes.geojson',r=>r.fulfill({json:{
    type:'FeatureCollection',features:[{type:'Feature',properties:{osm_id:98765431,name:'Fixture cycling route',route:'bicycle'},
      geometry:{type:'MultiLineString',coordinates:[[[75.01,42.49154],[75.14,42.49154]]]}}]
  }}));
  await p.goto(url+file);
  const old=p.locator('.terrain-panel > canvas').first(), toggle=p.locator('[data-atlas-toggle]'), atlas=p.locator('[data-atlas-map]');
  await old.waitFor();A.equal(tileReq.length,0);A.deepEqual(backupReq,[]);
  const sourceHints=()=>p.locator('head link[rel="preload"][as="fetch"]').evaluateAll(
    links=>links.map(link=>link.href).filter(href=>href.endsWith('/tilejson.json')).sort()
  );
  A.deepEqual(await sourceHints(),[]);
  const region=p.locator('[data-terrain-area]');
  A.equal(await region.inputValue(),'overview');
  const regionRect=await region.boundingBox(), lightRect=await old.boundingBox();
  A(regionRect.height>=44&&regionRect.y<lightRect.y);
  await region.selectOption('kegety');
  await p.waitForFunction(()=>document.querySelector('[data-terrain-map]').dataset.lightArea==='kegety');
  await toggle.click();
  await p.waitForFunction(()=>document.querySelector('[data-terrain-map]').classList.contains('atlas-active'),null,{timeout:40000}).catch(async e=>{console.log(errors,await p.locator('[data-atlas-status]').textContent(),tileReq.slice(0,12));throw e;});
  A.equal(await old.isVisible(),false);
  A.equal(await region.inputValue(),'kegety');
  await p.locator('[data-atlas-pin=kegety]').waitFor({state:'visible'});
  if(!live)A.deepEqual(await sourceHints(),[
    'https://tiles.mapterhorn.com/tilejson.json',
    'https://vector.openstreetmap.org/shortbread_v1/tilejson.json'
  ]);
  A.equal(await atlas.locator('canvas').count(),1);
  A.equal(await p.locator('.terrain-key li').count(),9);
  A(await p.locator('.maplibregl-ctrl-scale').isVisible());
  A(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('[data-atlas-tilt]').click();
  await p.waitForFunction(()=>document.querySelector('[data-atlas-tilt]').getAttribute('aria-pressed')==='false');
  await atlas.locator('button').first().click();
  for(const name of ['alaarcha','songkul','corridor','ortosai','chunkurchak','kegety']){
    if(live&&name!=='kegety')continue;
    await region.selectOption(name);
    A.equal(await region.inputValue(),name);
    if(name==='corridor')A.match(await p.locator('[data-atlas-status]').textContent(),/обзор района|area overview/i);
  }
  await p.locator('[data-atlas-pin=kegety]').waitFor({state:'visible'});
  await p.locator('[data-atlas-pin=kegetyPass]').waitFor({state:'visible'});
  await p.locator('.terrain-layer-options summary').click();
  const cycle=p.locator('[data-map-layer=cycle]');
  await cycle.uncheck();
  await cycle.check();
  if(!live){
    const bounds=await atlas.boundingBox();
    await atlas.locator('canvas').click({position:{x:bounds.width/2,y:bounds.height/2}});
    const label=p.locator('.terrain-way-info');
    await label.waitFor({timeout:5000});
    A.match(await label.textContent(),/Fixture cycling route/);
    A.equal(await label.locator('a').getAttribute('href'),'https://www.openstreetmap.org/relation/98765431');
  }
  await p.locator('.terrain-guide-list summary').click();
  A.equal(await p.locator('.terrain-guide-list a').count(),5);
  const related=await p.locator('.terrain-guide-list a').first().getAttribute('href');
  A.equal((await p.request.get(new URL(related,url+file).href)).ok(),true);
  const gpx='<gpx><trk><trkseg><trkpt lat="42.55227" lon="75.11234"/><trkpt lat="42.42694" lon="75.0329"/></trkseg></trk></gpx>';
  await p.locator('[data-general-gpx]').setInputFiles({name:'fixture.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
  await p.locator('.elevation-results').waitFor();
  await p.locator('[data-atlas-fit]').click();
  const climb=p.locator('[data-climb-list] button').first();
  await climb.waitFor();
  A.match(await climb.textContent(),/[0-9]%/);
  const event=p.evaluate(()=>new Promise(resolve=>document.querySelector('[data-terrain-map]').addEventListener('terrain-climb',e=>resolve(e.detail.length),{once:true})));
  await climb.click();
  A(await event>1);
  A.equal(await climb.getAttribute('aria-pressed'),'true');
  if(!live)await p.evaluate(()=>{
   const prototype=window.maplibregl.GeoJSONSource.prototype,original=prototype.setData;
   window.profileSourceUpdates=[];
   prototype.setData=function(...args){window.profileSourceUpdates.push(this.id);return original.apply(this,args);};
  });
  await p.locator('.elevation-chart').press('ArrowRight');
  A(await p.locator('[data-profile-point]').textContent());
  if(!live)A.deepEqual(await p.evaluate(()=>window.profileSourceUpdates),['gpx-current']);
  await climb.click();
  A.equal(await climb.getAttribute('aria-pressed'),'false');
  if(w<500&&!live){
    await p.locator('.terrain-preset-box summary').click();
    const button=p.locator('[data-gpx-preset=kegety]'), choose=p.locator('[data-preset-file]');
    await button.focus();
    await button.press('Enter');
    await choose.setInputFiles({name:'kegety-test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
    await p.waitForFunction(()=>document.querySelector('[data-gpx-preset=kegety]').getAttribute('aria-pressed')==='true');
    await button.click();
    A.equal(await button.getAttribute('aria-pressed'),'false');
    A.equal(await p.locator('.elevation-results').isVisible(),false);
    await button.click();
    A.equal(await button.getAttribute('aria-pressed'),'true');
    const song=p.locator('[data-gpx-preset=corridor]');
    await song.focus();await song.press('Enter');
    await choose.setInputFiles({name:'wrong-route-test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(gpx)});
    await p.waitForFunction(()=>document.querySelector('[data-gpx-preset-status]').textContent.includes('Сон-Куля'));
    A.equal(await song.getAttribute('aria-pressed'),'false');
    await song.press('Enter');
    const long=gpx.replace('</trkseg>','<trkpt lat="41.85" lon="75.15"/></trkseg>');
    await choose.setInputFiles({name:'corridor-test.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(long)});
    await p.waitForFunction(()=>document.querySelector('[data-gpx-preset=corridor]').getAttribute('aria-pressed')==='true');
    A.equal(await button.getAttribute('aria-pressed'),'false');
    await p.locator('.elevation-results').waitFor();
    await song.click();
    A.equal(await p.locator('.elevation-results').isVisible(),false);
  }
  A(tileReq.some(x=>x.endsWith('.mvt'))&&tileReq.some(x=>x.endsWith('.webp')));
  if(process.env.MAP_SHOTS)await atlas.screenshot({path:path.join(process.env.MAP_SHOTS,w+'.png')});
  if(!live){
   A.deepEqual(backupReq,testMirror?['https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css']:[]);
   if(testMirror){
    const backupStylesheet=p.locator('link[href^="https://unpkg.com"]');
    A.match(await backupStylesheet.getAttribute('integrity'),/^sha384-/);
    A.equal(await backupStylesheet.getAttribute('crossorigin'),'anonymous');
   }
  }
  const unexpected=testMirror?errors.filter(x=>!x.includes('net::ERR_BLOCKED_BY_CLIENT')):errors;
  console.log(w,h,unexpected);
  A.deepEqual(unexpected,[]);
  if(!live)await region.selectOption('chunkurchak');
  await toggle.click();
  A.equal(await old.isVisible(),true);A.equal(await atlas.isVisible(),false);
  A.equal(await region.inputValue(),'kegety');
  await p.close();
 }
 if(!process.env.MAP_TEST_URL){
  const p=await b.newPage();
  await p.route('https://cdn.jsdelivr.net/**',r=>r.abort());
  await p.route('https://unpkg.com/**',r=>r.abort());
  await p.goto(url+'en/map.html');
  await p.locator('[data-atlas-toggle]').click();
  await p.waitForFunction(()=>document.querySelector('[data-atlas-status]').textContent.includes('light map is still'));
  A.equal(await p.locator('.terrain-panel > canvas').first().isVisible(),true);
  console.log('Both renderer hosts blocked: light map fallback OK');
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
