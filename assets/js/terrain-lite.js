'use strict';

// This overview needs only the site's relief images and SVG, not WebGL or tiles.
(function () {
  const overview = {bounds:[70.74,40.12,78.4,45.63], width:720, height:710, image:'overview.webp'};
  const kegety = {bounds:[74.995,42.407,75.155,42.567], width:480, height:650, image:'kegety.webp', mercator:true};
  const mercator = lat => Math.asinh(Math.tan(lat*Math.PI/180));
  const within = ([lon,lat],[w,s,e,n]) => lon>=w && lon<=e && lat>=s && lat<=n;

  function project(point, frame) {
    const [lon,lat] = point, [w,s,e,n] = frame.bounds;
    const northing = frame.mercator ? mercator : value => value;
    return [(lon-w)/(e-w)*frame.width, (northing(n)-northing(lat))/(northing(n)-northing(s))*frame.height];
  }

  function viewport(points, frame, minFraction=.11) {
    const {width,height} = frame;
    if (!points.length) return [0,0,width,height];
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const point of points) {
      const [x,y]=project(point,frame);
      x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
    }
    const scale=Math.min(1,Math.max(minFraction,(x1-x0)/width*1.28,(y1-y0)/height*1.28));
    const ww=width*scale, hh=height*scale;
    return [Math.max(0,Math.min(width-ww,(x0+x1-ww)/2)),Math.max(0,Math.min(height-hh,(y0+y1-hh)/2)),ww,hh];
  }

  // Drop out-of-coverage runs without connecting unrelated points.
  function clipRuns(segments, accept) {
    const result=[];
    for(const segment of segments) {
      let run=[];
      for(const point of segment) {
        if(accept(point)) run.push(point);
        else { if(run.length>1) result.push(run); run=[]; }
      }
      if(run.length>1) result.push(run);
    }
    return result;
  }

  function pathData(segments,frame) {
    return segments.map(segment=>segment.map((point,i)=>
      (i?'L':'M')+project(point,frame).map(x=>x.toFixed(2)).join(' ')).join(' ')).join(' ');
  }

  if (typeof module==='object' && module.exports) module.exports={overview,kegety,project,viewport,pathData,within,clipRuns};
  if (typeof document==='undefined') return;
  const view = document.querySelector('[data-terrain-map]');
  const lite = view?.querySelector('[data-terrain-lite]');
  if (!lite) return;
  const atlas = view.querySelector('[data-atlas]'), area = view.querySelector('[data-terrain-area]');
  const toggle = view.querySelector('[data-lite-toggle]'), state = lite.querySelector('[data-lite-status]');
  const statusText=state.dataset;
  const svg=lite.querySelector('svg'), bg=svg.querySelector('image');
  const trackPath=svg.querySelector('[data-lite-track]'), climbPath=svg.querySelector('[data-lite-climb]');
  const pin=svg.querySelector('[data-lite-pin]'), marker=svg.querySelector('[data-lite-marker]');
  const label=lite.querySelector('[data-lite-area]'), fit=lite.querySelector('[data-lite-fit]');
  const locale=document.documentElement.lang==='en'?1:0;
  let frame=overview, segments=[], climb=[], point, box, manualFit=false;
  const asset=frame=>view.dataset.root+'data/terrain/atlas/'+frame.image;
  const findByArea=()=>terrainPlaces[area.value];
  const corners=([w,s,e,n])=>[[w,s],[e,n]];

  // A hidden lite view retains the user's GPX and follows the shared region menu.
  function chooseFrame() {
    const local=(area.value==='kegety'||area.value==='kegetyPass')&&!manualFit;
    frame=local?kegety:overview;
    const focus=findByArea(), center=focus?.center, bounds=focus?.atlasBounds||focus?.bounds;
    const fitting=(climb.length?climb:segments.flat()).filter(p=>within(p,frame.bounds));
    box=manualFit?viewport(fitting,frame):local?viewport(center&&area.value==='kegetyPass'?[center]:[],frame,.58):
      bounds?viewport(corners(bounds),frame,.17):center?viewport([center],frame,.18):viewport([],frame);
    label.textContent=manualFit?statusText.track:area.selectedOptions[0]?.textContent||'';
    if(bg.getAttribute('href')!==asset(frame)) bg.setAttribute('href',asset(frame));
    bg.setAttribute('width',frame.width);bg.setAttribute('height',frame.height);
    svg.setAttribute('viewBox',box.join(' '));
    pin.setAttribute('visibility',center&&within(center,frame.bounds)&&!manualFit?'visible':'hidden');
    if(center&&within(center,frame.bounds)) place(pin,center);
    fit.disabled=!segments.some(s=>s.some(p=>within(p,overview.bounds)));
    state.textContent=state.dataset.trackOutside==='true'||(segments.length&&fit.disabled)?statusText.outside:'';
  }

  function place(el,p) {
    const [x,y]=project(p,frame);
    el.setAttribute('cx',x); el.setAttribute('cy',y);
    el.setAttribute('r',box[2]*.012);
  }
  function movePoint() {
    marker.setAttribute('visibility',point&&within(point,frame.bounds)?'visible':'hidden');
    if(point&&within(point,frame.bounds)) place(marker,point);
  }
  function draw() {
    chooseFrame();
    trackPath.setAttribute('d',pathData(segments,frame));
    climbPath.setAttribute('d',pathData(climb.length?[climb]:[],frame));
    movePoint();
  }
  function setMode(mode,notify=false) {
    const active=mode==='lite';
    view.dataset.mapMode=mode;
    atlas.hidden=active;lite.hidden=!active;
    toggle.textContent=active?toggle.dataset.to3d:toggle.dataset.toLite;
    toggle.setAttribute('aria-pressed',String(active));
    if(active) draw();
    if(notify) view.dispatchEvent(new CustomEvent('terrain-mode-change',{detail:mode}));
  }
  function fitTrack() {
    if(!segments.length) return;
    manualFit=true;draw();
  }

  // Auto-switch only for a total failure, not the atlas's own degraded flat map.
  view.addEventListener('terrain-atlas-state',event=>{
    if(event.detail==='error'&&view.dataset.mapMode!=='lite') {
      const wasOnRetry=atlas.contains(document.activeElement);
      setMode('lite');
      state.textContent=statusText.fallback;
      if(wasOnRetry) toggle.focus();
    }
  });
  toggle.addEventListener('click',()=>{
    const mode=view.dataset.mapMode==='lite'?'atlas':'lite';
    const next=new URL(location.href);
    if(mode==='lite')next.searchParams.set('mode','2d');
    else next.searchParams.delete('mode');
    history.replaceState(history.state,'',next);
    setMode(mode,true);
  });
  area.addEventListener('change',()=>{manualFit=false; if(view.dataset.mapMode==='lite')draw();});
  fit.addEventListener('click',fitTrack);
  view.addEventListener('terrain-track',event=>{
    segments=clipRuns(event.detail,p=>kmBetween(bishkekCenter,p)<=terrainRadiusKm+.001);
    climb=[];point=null;
    state.dataset.trackOutside=String(event.detail.length>0&&!segments.length);
    if(!segments.length)manualFit=false;
    if(view.dataset.mapMode==='lite')draw();
  });
  view.addEventListener('terrain-fit-track',()=>{
    manualFit=!!segments.length;
    if(view.dataset.mapMode==='lite'&&manualFit)draw();
  });
  view.addEventListener('terrain-climb',event=>{
    climb=event.detail;
    if(climb.length)manualFit=true;
    if(view.dataset.mapMode==='lite')draw();
  });
  view.addEventListener('terrain-profile-point',event=>{
    point=event.detail;
    if(view.dataset.mapMode==='lite')movePoint();
  });

  toggle.hidden=false;
  const url=new URLSearchParams(location.search);
  // Resolve the first area here when no atlas renderer has run yet.
  const initialArea=url.get('area');
  if([...area.options].some(option=>option.value===initialArea))area.value=initialArea;
  const startsLite=url.get('mode')==='2d';
  if(startsLite) view.querySelector('[data-weather]').open=false;
  setMode(startsLite?'lite':'atlas');
})();
