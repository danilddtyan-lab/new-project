'use strict';
// Run with THREE_R128_PATH pointing to Three.js r128. Uses the real geometry and
// camera from the shipped dependency; the renderer and browser APIs are stubs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const T=require(path.resolve(process.env.THREE_R128_PATH||''));
assert.equal(T.REVISION,'128');

const rootPath=path.join(__dirname,'..');
const noop=()=>{};
function element(){
  const children=new Map(), appended=[], listeners=new Map(), attrs=new Map(), classes=new Set();
  return {
    children, appended, listeners, dataset:{}, textContent:'', hidden:false, style:{setProperty:noop,removeProperty:noop},
    classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),has:x=>classes.has(x)},
    contains:()=>false, append:(...items)=>appended.push(...items), replaceChildren:()=>{appended.length=0;},
    querySelector(s){if(!children.has(s))children.set(s,element());return children.get(s);},
    querySelectorAll:()=>[],
    setAttribute:(a,v)=>attrs.set(a,v), getAttribute:a=>attrs.get(a), removeAttribute:a=>attrs.delete(a),
    addEventListener:(event,handler)=>listeners.set(event,handler)
  };
}
async function run(width,height,lang,reduce,failedRenderer=false){
  const root=element(), artwork=root.querySelector('.vb-fallback img'), view=root.querySelector('.vb-scene');
  view.clientWidth=width; view.clientHeight=height;
  root.offsetHeight=height*5.4; root.getBoundingClientRect=()=>({top:20});
  artwork.naturalWidth=1200; artwork.naturalHeight=800; artwork.decode=async()=>{};
  const buttons=Array.from({length:3},(_,i)=>{const b=element(); b.dataset.ride=i; return b;});
  root.querySelector('.vb-choices').querySelectorAll=()=>buttons;
  const gradient={addColorStop:noop};
  const ctx=new Proxy({}, {get:(_,key)=>{
    if(key==='createImageData')return (w,h)=>({data:new Uint8ClampedArray(w*h*4)});
    if(key==='getImageData')return ()=>({data:new Uint8Array(128*86*4)});
    return key.startsWith('create')?()=>gradient:noop;
  }});
  const media={matches:reduce,addEventListener:noop};
  const warnings=[];
  let ticker, animator, renderer, scroll, drawCalls=0, intersection, now=0;
  class Renderer {
    constructor(){if(failedRenderer)throw Error('GPU unavailable');renderer=this;this.domElement=element();this.shadowMap={};}
    capabilities={getMaxAnisotropy:()=>1};
    setPixelRatio(){}
    setSize(){}
    render(s,c){drawCalls++;this.scene=s;this.camera=c;}
  }
  const doc={documentElement:{lang},readyState:'complete',querySelector:()=>root,
    createElement:()=>({...element(),getContext:()=>ctx})};
  const G={
    registerPlugin:noop, fromTo:noop, set:Object.assign,
    to(stats,values){Object.assign(stats,values);values.onUpdate?.();},
    ticker:{add:fn=>ticker=fn,remove:()=>ticker=null},
    timeline:()=>({to:(state,config)=>{animator=p=>{state.progress=p;config.onUpdate();};},kill:noop,scrollTrigger:{kill:noop}})
  };
  const page=fs.readFileSync(path.join(rootPath,lang==='ru'?'index.html':'en/index.html'),'utf8');
  const script=page.match(/<script>\s*\/\/ Initialise after[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');
  vm.runInNewContext(script,{
    document:doc,window:{THREE:{...T,WebGLRenderer:Renderer,
      PMREMGenerator:class{fromEquirectangular(){return {texture:new T.Texture()};} dispose(){}}},
    gsap:G,ScrollTrigger:{},devicePixelRatio:2,innerHeight:height,scrollY:15,scrollTo:options=>{scroll=options;}},
    performance:{now:()=>now},getComputedStyle:()=>({getPropertyValue:k=>({
      '--vb-hot':'#ff3b1f','--vb-paper':'#f2f1e9','--vb-atlas-accent':'#a34c34'
    })[k]}), matchMedia:q=>q.includes('coarse')?{matches:width<600}:media,
    IntersectionObserver:class{constructor(cb){intersection=cb;} observe(){} disconnect(){}},
    ResizeObserver:class{observe(){} disconnect(){}},
    console:{warn:(text,error)=>warnings.push(text+' '+error)}
  });
  await new Promise(setImmediate);
  assert.deepEqual(warnings,[]);
  if(reduce||failedRenderer){
    assert.equal(renderer,undefined); assert.equal(root.classList.has('vb-ready'),false);
    assert.equal(root.querySelector('.vb-loading').hidden,failedRenderer);
    return;
  }
  assert(root.classList.has('vb-ready'));
  const chapters=root.querySelector('.vb-dots').appended;
  assert.equal(chapters.length,5);
  assert.equal(chapters[0].getAttribute('aria-current'),'step');
  assert.equal(chapters[4].getAttribute('aria-label'),lang==='ru'?'ПРИВАЛ':'CAMP');
  chapters[4].listeners.get('click')();
  assert(Math.abs(scroll.top - (35 + (root.offsetHeight-height)*.955)) < 1e-6);
  const step=p=>{now+=50;animator(p);ticker(now/1000);};
  const marker=renderer.scene.getObjectByName('Route progress dot');
  const camp=renderer.scene.getObjectByName('Camp at dusk'), tent=renderer.scene.getObjectByName('Pitching tent'), flame=renderer.scene.getObjectByName('Wind-shaped flame');
  const rainfly=renderer.scene.getObjectByName('Left rainfly'), pathToCamp=renderer.scene.getObjectByName('Last metres of trail');
  assert.equal(marker.visible,false); assert.equal(camp.visible,false);
  step(.63);
  assert(marker.visible); assert.equal(camp.visible,false);
  const relief=renderer.scene.getObjectByName('Bishkek DEM relief');
  const dem=relief.geometry.getAttribute('position');
  assert.equal(dem.count,57*57);
  const heights=Array.from({length:dem.count},(_,i)=>dem.getY(i));
  assert(Math.max(...heights)-Math.min(...heights)>3.5,'hills are geometry, not a printed texture');
  function assertAboveSurface(){
    const groundPoint=new T.Raycaster(new T.Vector3(marker.position.x,15,marker.position.z),new T.Vector3(0,-1,0)).intersectObject(relief)[0];
    assert(groundPoint,'point lies on the relief');
    const clearance=marker.position.y-groundPoint.point.y;
    assert(clearance>.19&&clearance<.22,`actual offset over the mesh: ${clearance}`);
  }
  assertAboveSurface();
  assert.match(root.querySelector('[data-terrain-alt]').textContent,/^≈ [\d\s,]+ (m|м)$/);
  assert.equal(renderer.scene.children[0].visible,false,'no photograph on the map');
  assert.equal(renderer.scene.getObjectByName('Rolling wheel 0'),undefined,'not a second bike');
  const point=marker.position.clone();
  step(.70); step(.745); assertAboveSurface();
  const poi=renderer.scene.getObjectsByProperty
    ? renderer.scene.getObjectsByProperty('name','Editorial route point')
    : (()=>{const nodes=[];renderer.scene.traverse(o=>{if(o.name==='Editorial route point')nodes.push(o);});return nodes;})();
  assert.equal(poi.length,9);
  assert(poi.filter(node=>node.visible).length>0&&poi.filter(node=>node.visible).length<=3);
  const labels=root.querySelector('.vb-labels').appended.filter(label=>label.className==='poi');
  assert.equal(labels.length,9);
  assert.match(labels[0].textContent,lang==='ru'?/^Точка 1 · ≈ /:/^Point 1 · ≈ /);
  assert(marker.position.distanceTo(point)>.2);
  assert.equal(buttons[0].getAttribute('aria-pressed'),'true','the ride does not switch by itself');
  buttons[2].listeners.get('click')();
  step(.76);
  assert.equal(buttons[2].getAttribute('aria-pressed'),'true');
  assert.match(root.querySelector('.vb-profile').querySelector('path').getAttribute('d'),/^M/);
  step(.89);
  const finish=marker.position.clone();
  assert(camp.visible,'clearing is already visible at the route end');
  assert(finish.distanceTo(new T.Vector3(camp.position.x,finish.y,camp.position.z))<.001);
  assert(finish.y>camp.position.y&&finish.y-camp.position.y<.22,'the camp keeps end-of-route altitude');
  assert.equal(flame.visible,false,'fire does not precede the pitching sequence');
  step(.925);
  const rig=renderer.scene.getObjectByName('Original bike at camp');
  const stove=renderer.scene.getObjectByName('Backpacking stove');
  const stoveFlame=renderer.scene.getObjectByName('Stove flame');
  const moon=renderer.scene.getObjectByName('Camp moonlight');
  const lamp=renderer.scene.getObjectByName('Lantern');
  assert(camp.visible && rig.visible);
  assert.equal(rig.material.map.image,artwork,'finale uses the exact opening texture');
  assert(Math.abs(rig.position.y-.41*rig.geometry.parameters.height)<.02,'tyres reach the clearing');
  assert.equal(moon.castShadow,width>=600);
  assert(!stove.visible && !stoveFlame.visible);
  assert(!tent.visible && !lamp.visible);
  assert.equal(chapters[4].getAttribute('aria-current'),'step');
  assert.equal(chapters[3].getAttribute('aria-current'),undefined);
  for(let i=0;i<86;i++)step(.95);
  assert(rainfly.visible && stove.visible && !stoveFlame.visible);
  const raised=rainfly.geometry.getAttribute('position').getY(1);
  assert(raised>.01&&raised<1.10,'the fly fabric is only partly raised');
  for(let i=0;i<85;i++)step(.99);
  assert(!marker.visible); assert(camp.visible); assert(flame.visible);
  assert(lamp.visible && renderer.scene.getObjectByName('Enamel mug').visible);
  assert(stove.visible && stoveFlame.visible);
  assert.equal(moon.target.position.distanceTo(camp.position),0);
  assert.equal(rainfly.geometry.getAttribute('uv').count,rainfly.geometry.getAttribute('position').count);
  assert(rainfly.material.map.isTexture);
  const fireflies=renderer.scene.getObjectByName('Camp fireflies');
  assert(fireflies.material.opacity>.75);
  assert.equal(fireflies.geometry.getAttribute('position').count,width<600?9:20);
  assert(renderer.scene.getObjectByName('Campfire smoke').material.opacity>0);
  assert(rainfly.geometry.getAttribute('position').getY(1)>1.10,'the fly reaches the pitched height');
  assert.equal(view.dataset.vbPhase,'camp');
  assert.match(root.querySelector('.vb-copy').querySelector('h2').textContent,lang==='ru'?/Ставим лагерь/:/Camp goes up/);
  assert.equal(root.querySelector('.vb-cta').getAttribute('href'),'#vb-contacts');
  // Verify shared camera framing and that route choice moves the clearing and its trail.
  for(const [object,x,y,z] of [[tent,-.87,0,.62],[tent,.87,0,.62],[tent,0,1.14,.62],[flame,0,.42,0],[rig,.78,.40,0]]){
    const p=object.localToWorld(new T.Vector3(x,y,z)).project(renderer.camera);
    assert(Math.abs(p.x)<.94&&Math.abs(p.y)<.81,`framing at ${width}×${height}: ${p.toArray()}`);
  }
  const angle=pathToCamp.rotation.y;
  buttons[0].listeners.get('click')();
  step(.99);
  assert(camp.position.distanceTo(new T.Vector3(finish.x,camp.position.y,finish.z))>1);
  assert.notEqual(pathToCamp.rotation.y,angle);
  const opacity=flame.children[0].scale.y;
  now+=140;ticker(now/1000);assert.notEqual(flame.children[0].scale.y,opacity);
  intersection([{isIntersecting:false}]);
  const before=drawCalls;
  now+=100;ticker(now/1000);assert.equal(drawCalls,before);
  intersection([{isIntersecting:true}]);step(.63);
  assert(marker.visible); assert(!camp.visible);
  step(.95); assert(!tent.visible && !lamp.visible);
  step(.63);
  let frame=drawCalls;
  now+=800;ticker(now/1000);assert.equal(drawCalls,frame,'map stops drawing while idle');
  renderer.domElement.listeners.get('webglcontextlost')();
  assert.equal(root.classList.has('vb-ready'),false);
  assert.equal(root.querySelector('.vb-cta').getAttribute('href'),'#route-day');
}

(async()=>{
  for(const lang of ['ru','en']) {
    for(const [w,h] of [[320,680],[390,844],[768,1024],[1440,900]])await run(w,h,lang,false);
    await run(390,844,lang,true);
    await run(390,844,lang,false,true);
  }
  console.log('Three.js r128 geometry: RU/EN, four camera sizes, DEM geometry, draped dot, campsite altitude, shared photo, stove, route points and pitching, reverse scroll, fallback and paused rendering');
})().catch(err=>{console.error(err);process.exitCode=1;});
