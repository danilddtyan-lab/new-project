'use strict';
(() => {
  const view = document.querySelector('[data-terrain-map]');
  if (!view) return;
  const canvas = view.querySelector('canvas');
  const status = view.querySelector('[role=status]');
  const activate = view.querySelector('[data-action=activate]');
  const orbit = view.querySelector('[data-action=orbit]');
  const flat = view.querySelector('[data-action=flat]');
  const detail = view.querySelector('[data-action=detail]');
  const reportBox = view.querySelector('.elevation-results');
  const chart = view.querySelector('.elevation-chart');
  const legend = view.querySelector('[data-road-legend]');
  const routeSource = view.querySelector('[data-route-source]');
  const coverage = view.querySelector('[data-profile-coverage]');
  const range = view.querySelector('[data-profile-point]');
  const file = view.querySelector('input[type=file]');
  const panel = view.querySelector('.terrain-panel');
  const language = document.documentElement.lang === 'en' ? 'en' : 'ru';
  const strings = {
    ru:{loading:'Загружаем данные рельефа…',fail:'Рельеф не загрузился. Попробуйте снова или откройте карты в карточках маршрутов.',unsupported:'Интерактивный рельеф недоступен в этом браузере. Карты есть в карточках маршрутов.',height:'Высоты в области',meter:'м',orbit:'Запустить облёт',stop:'Остановить облёт',track:'Трек показан в пределах выбранной области.',outside:'Этот трек не пересекает выбранную область.',badTrack:'Не удалось открыть GPX. Выберите файл трека до 3 МБ.',reduced:'Сокращённое движение: вместо облёта меняем ракурс.'},
    en:{loading:'Loading terrain data…',fail:'Terrain could not load. Try again or use the maps linked in the route guides.',unsupported:'Interactive terrain is unavailable in this browser. Route maps are linked in the guides.',height:'Elevation in view',meter:'m',orbit:'Start flyover',stop:'Stop flyover',track:'The track is shown within the selected area.',outside:'This track does not cross the selected area.',badTrack:'Could not open the GPX. Choose a track file up to 3 MB.',reduced:'Reduced motion: changed the viewing angle without animation.'}
  }[language];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const relative = view.dataset.root;
  const t = language==='en' ? {
    km:'km',m:'m',areaFail:'This area could not load. The overview and route links remain available.',
    coverage:'Within range',estimate:'Estimated from an approximately 140 m elevation grid. Short bumps and tunnels may differ.',
    outside:'The GPX lies outside the 100 km coverage.',current:'At',reading:'Calculating the profile…',detail:'Detailed terrain',
    back:'Return to overview',source:'Published route or map'
  } : {
    km:'км',m:'м',areaFail:'Проезды этого района не загрузились. Обзор и ссылки на маршруты остаются доступны.',
    coverage:'В зоне покрытия',estimate:'Оценка по сетке высот с шагом около 140 м. Короткие перегибы и тоннели могут отличаться.',
    outside:'Трек за пределами радиуса 100 км.',current:'На отметке',reading:'Считаем профиль…',detail:'Детальный рельеф',
    back:'Вернуться к обзору',source:'Опубликованный маршрут или карта'
  };
  const areas=new Set(['chunkurchak','kegety','ortosai']);
  const cache=new Map();
  let ctx,data,overview,roads,sampler,request=0,profileRequest=0,angle=-.32,flatView=false,frame=0,zoom=1;
  let track=[],drag,selection,profile,profilePoints=[],picked=-1,place='overview';
  const heightData=()=>sampler||(sampler=makeLocalElevation(relative));
  let low = 0, high = 0, extentX = 1;
  const report = text => { status.textContent = text; };
  const cap = (x,min,max) => Math.min(max,Math.max(min,x));

  function stop() {
    cancelAnimationFrame(frame); frame = 0;
    orbit.textContent = strings.orbit;
    orbit.setAttribute('aria-pressed','false');
  }

  function projection() {
    const {width,height} = canvas;
    const scale = Math.min(width / (2.55*Math.max(1,extentX)), height / 2.18) * zoom;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const tilt = flatView ? Math.PI/2 : .61;
    return (u,v,z) => {
      const x = (2*u-1)*extentX, y = 2*v-1;
      const vx = cos*x - sin*y, vy = sin*x + cos*y;
      const h = (z-low)/Math.max(1,high-low);
      return [width/2 + vx*scale, height*.55 + (vy*Math.sin(tilt)-(flatView?0:h*.64)*Math.cos(tilt))*scale, vy, h];
    };
  }

  function readHeight(u,v) {
    const {rows,columns,elevation} = data;
    const fx = u*(columns-1), fy = v*(rows-1);
    const ix = Math.min(columns-2,Math.floor(fx)), iy = Math.min(rows-2,Math.floor(fy));
    const i = iy*columns+ix, dx=fx-ix,dy=fy-iy;
    return (elevation[i]*(1-dx)+elevation[i+1]*dx)*(1-dy)+
      (elevation[i+columns]*(1-dx)+elevation[i+columns+1]*dx)*dy;
  }

  function plotTrack(project) {
    const [west,south,east,north] = data.bounds;
    ctx.beginPath();
    let plotted = 0;
    for (const segment of track) {
      let previous = false;
      for (const [lon,lat] of segment) {
        const u = (lon-west)/(east-west), v = (north-lat)/(north-south);
        if (u<0||u>1||v<0||v>1||kmBetween(bishkekCenter,[lon,lat])>100.001) { previous = false; continue; }
        const [x,y] = project(u,v,readHeight(u,v));
        if (previous) ctx.lineTo(x,y-2); else ctx.moveTo(x,y-2);
        plotted++; previous = true;
      }
    }
    if (plotted) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1c2024'; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffb070'; ctx.stroke();
    }
    return plotted;
  }

  function drawRoads(project) {
    if(!roads)return;
    const [west,south,east,north]=data.bounds;
    const point=([lon,lat])=>{
      const u=(lon-west)/(east-west),v=(north-lat)/(north-south);
      return u>=0&&u<=1&&v>=0&&v<=1 ? project(u,v,readHeight(u,v)) : null;
    };
    const tracing=(line)=>{
      let previous=false;ctx.beginPath();
      for(const coord of line){
        const p=point(coord);
        if(!p){previous=false;continue;}
        if(previous)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);
        previous=true;
      }
    };
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const [kind,line] of roads.roads){
      tracing(line);
      const major=kind==='main', path=kind==='path';
      ctx.setLineDash(path?[3,4]:[]);ctx.lineWidth=major?5:2.5;
      ctx.strokeStyle=major?'rgba(255,255,255,.93)':'rgba(255,255,255,.65)';ctx.stroke();
      ctx.lineWidth=major?2.15:1;
      ctx.strokeStyle=major?'#213b48':path?'#52654e':'#475f6b';ctx.stroke();
    }
    ctx.setLineDash([]);ctx.font='bold 13px system-ui';
    for(const pointLabel of (roads.labels||[])){
      const p=point(pointLabel.point);
      if(!p)continue;
      ctx.fillStyle='#263d49';ctx.beginPath();ctx.arc(p[0],p[1],3.5,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeText(pointLabel[language],p[0]+6,p[1]-5);
      ctx.fillStyle='#172b36';ctx.fillText(pointLabel[language],p[0]+6,p[1]-5);
    }
  }

  function draw() {
    if (!ctx || !data || !canvas.clientWidth) return 0;
    const pixelRatio = Math.min(1.5,devicePixelRatio||1);
    const w = Math.round(canvas.clientWidth*pixelRatio), h = Math.round(canvas.clientHeight*pixelRatio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
    const colors = [[36,87,82],[96,115,91],[140,132,102],[213,204,174],[244,240,229]];
    const {columns,rows,elevation} = data, project = projection();
    const points = elevation.map((z,i) => project((i%columns)/(columns-1),Math.floor(i/columns)/(rows-1),z));
    const faces = [];
    for (let j=0;j<rows-1;j++) for (let i=0;i<columns-1;i++) {
      const k=j*columns+i;
      if(data.circleMask && !data.circleMask[k])continue;
      const p=points[k], q=points[k+1], r=points[k+columns+1], s=points[k+columns];
      const shade = cap((p[3]-q[3])*1.2+(p[3]-s[3])*1.4,-.19,.15);
      faces.push({pts:[p,q,r,s],depth:(p[2]+q[2]+r[2]+s[2])/4,h:(p[3]+q[3]+r[3]+s[3])/4,shade});
    }
    faces.sort((a,b)=>a.depth-b.depth);
    ctx.fillStyle = '#152935'; ctx.fillRect(0,0,w,h);
    for (const {pts, h, shade} of faces) {
      const level = cap(h*4,0,3.999), k=Math.floor(level), frac=level-k;
      const c=colors[k].map((n,i)=>Math.round(cap(n*(1-frac)+colors[k+1][i]*frac+shade*175,0,255)));
      ctx.fillStyle = 'rgb('+c.join(',')+')'; ctx.strokeStyle=ctx.fillStyle;
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for (let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.closePath();ctx.fill();ctx.lineWidth=.55;ctx.stroke();
    }
    drawRoads(project);
    const count=plotTrack(project);
    if(selection){
      const [west,south,east,north]=data.bounds,[lon,lat]=selection.point;
      const u=(lon-west)/(east-west),v=(north-lat)/(north-south);
      if(u>=0&&u<=1&&v>=0&&v<=1){
        const [x,y]=project(u,v,readHeight(u,v));
        ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle='#ad4a33';ctx.fill();
        ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
      }
    }
    return count;
  }

  function description(plotted) {
    const format = n => n.toLocaleString(language);
    const trackNote = track.length ? ' '+(plotted>1?strings.track:strings.outside) : '';
    return strings.height+': '+format(low)+'–'+format(high)+' '+strings.meter+'.'+trackNote;
  }

  function install(mesh,nextRoads,nextPlace) {
    data=mesh; roads=nextRoads; place=nextPlace; zoom=1;
    if(!mesh.circleMask){
      const [w,s,e,n]=mesh.bounds;
      mesh.circleMask=mesh.elevation.map((_,i)=>{
        const lon=w+(e-w)*(i%mesh.columns+.5)/(mesh.columns-1);
        const lat=n-(n-s)*(Math.floor(i/mesh.columns)+.5)/(mesh.rows-1);
        return kmBetween(bishkekCenter,[lon,lat])<=100;
      });
    }
    const heights=mesh.circleMask?mesh.elevation.filter((_,i)=>mesh.circleMask[i]):mesh.elevation;
    low=Math.min(...heights);high=Math.max(...heights);
    const [west,south,east,north]=mesh.bounds;
    extentX=cap((east-west)*Math.cos((south+north)*Math.PI/360)/(north-south),.65,2.8);
    panel.hidden=false;report(description(draw()));
    activate.hidden=true;
    detail.setAttribute('aria-pressed',String(mesh!==overview));
    detail.textContent=mesh===overview?t.detail:t.back;
    legend.hidden=!roads;
    routeSource.hidden=!roads?.source;
    routeSource.replaceChildren();
    if(roads?.source){
      const link=document.createElement('a');link.href=roads.source;link.textContent=t.source+' ↗';
      routeSource.append(link);
    }
    for(const button of view.querySelectorAll('[data-place]'))button.setAttribute('aria-pressed',String(button.dataset.place===place));
  }
  async function load() {
    const token=++request;
    stop();report(strings.loading);
    if(!ctx){ctx=canvas.getContext('2d',{alpha:false});if(!ctx){report(strings.unsupported);return;}}
    activate.disabled=true;
    try {
      if(!overview){
        const response=await fetch(relative+'data/terrain/bishkek-detail/overview.json');
        if(!response.ok)throw Error('Terrain overview unavailable');
        const mesh=await response.json();
        if(mesh.elevation.length!==mesh.columns*mesh.rows)throw Error('Invalid overview');
        overview=mesh;
      }
      if(token===request){angle=-.32;flatView=false;flat.setAttribute('aria-pressed','false');install(overview,null,'overview');}
    }catch{if(token===request){activate.hidden=false;report(strings.fail);}}
    finally{if(token===request)activate.disabled=false;}
  }
  async function meshAt(bounds){
    const [w,s,e,n]=bounds, columns=69,rows=53;
    const coords=Array.from({length:columns*rows},(_,i)=>[w+(e-w)*(i%columns)/(columns-1),n-(n-s)*Math.floor(i/columns)/(rows-1)]);
    const heights=await heightData().profile(coords);
    if(heights.some(x=>!Number.isFinite(x)))throw Error('Terrain bounds not covered');
    return {bounds,columns,rows,elevation:heights};
  }
  function decodeLine(encoded){
    const result=[],last=[0,0];let index=0;
    while(index<encoded.length){
      const point=[];
      for(let dim=0;dim<2;dim++){
        let shift=0,value=0,n;
        do {
          n=encoded.charCodeAt(index++)-63;value|=(n&31)<<shift;shift+=5;
          if(!Number.isFinite(n)||shift>30)throw Error('Invalid road line');
        }while(n>=32);
        last[dim]+=(value>>>1)^(-(value&1));point.push(last[dim]/100000);
      }
      result.push(point);
    }
    return result;
  }
  async function openArea(key) {
    if(key==='overview'){await load();return;}
    const token=++request;
    stop();report(strings.loading);
    try {
      let region,mesh;
      if(areas.has(key)){
        if(!cache.has(key)){
          const r=await fetch(relative+'data/terrain/roads/'+key+'.json');
          if(!r.ok)throw Error('Road data unavailable');
          const value=await r.json();
          if(value.format==='delta-polyline-lonlat-e5')value.roads=value.roads.map(([kind,line])=>[kind,decodeLine(line)]);
          cache.set(key,{region:value,mesh:await meshAt(value.bounds)});
        }
        ({region,mesh}=cache.get(key));
      }else{
        const [lon,lat]=selection?.point||bishkekCenter;
        const [w,s,e,n]=overview.bounds;
        const bounds=[Math.max(w,lon-.13),Math.max(s,lat-.085),Math.min(e,lon+.13),Math.min(n,lat+.085)];
        mesh=await meshAt(bounds);
      }
      if(token===request){
        flatView=Boolean(region);angle=flatView?0:-.32;flat.setAttribute('aria-pressed',String(flatView));
        install(mesh,region||null,key);
      }
    }catch{if(token===request)report(t.areaFail);}
  }
  function profileChart(){
    if(profile)plotElevation(chart,profile.sections,profile,profile.total,selection,{m:t.m,km:t.km,locale:language});
  }
  const kmText = x=>x.toLocaleString(language,{maximumFractionDigits:1})+' '+t.km;
  const mText = x=>Math.round(x).toLocaleString(language)+' '+t.m;
  async function updateProfile() {
    const token=++profileRequest;
    selection=null;picked=-1;profile=null;profilePoints=[];reportBox.hidden=true;report(t.reading);
    const samples=routeSamples(track);
    const inRange=samples.segments.flat().filter(x=>x.inside);
    if(!inRange.length){report(t.outside);draw();return;}
    try{
      const measures=await heightData().profile(inRange.map(p=>p.point));
      if(token!==profileRequest)return;
      inRange.forEach((p,i)=>{p.elevation=measures[i];});
      profile={...elevationSummary(samples.segments),total:samples.total};
      if(profile.covered<=0){report(t.outside);return;}
      for(const [name,value] of Object.entries({distance:kmText(profile.total),ascent:'+'+mText(profile.gain),descent:'−'+mText(profile.loss)}))
        reportBox.querySelector('[data-profile-stat="'+name+'"]').textContent=value;
      coverage.textContent=t.coverage+': '+kmText(profile.covered)+' / '+kmText(profile.total)+'. '+t.estimate;
      range.textContent='';profilePoints=profile.sections.flat();reportBox.hidden=false;
      profileChart();report(description(draw()));
    }catch{if(token===profileRequest){draw();report(strings.fail);}}
  }
  function chooseProfile(index){
    if(!profilePoints.length)return;
    picked=cap(index,0,profilePoints.length-1);selection=profilePoints[picked];
    range.textContent=t.current+' '+kmText(selection.km)+' · '+mText(selection.elevation);
    profileChart();draw();
  }
  function chartPointer(event){
    if(!profile)return;
    const rect=chart.getBoundingClientRect(), factor=chart.width/rect.width;
    const km=cap((event.clientX-rect.left-55/factor)/(rect.width-67/factor),0,1)*profile.total;
    let index=0;
    for(let i=1;i<profilePoints.length;i++)
      if(Math.abs(profilePoints[i].km-km)<Math.abs(profilePoints[index].km-km))index=i;
    if(picked!==index)chooseProfile(index);
  }

  function readSegments(text) {
    const xml = new DOMParser().parseFromString(text,'application/xml');
    if(xml.querySelector('parsererror') || xml.documentElement.localName!=='gpx') return [];
    const groups=[...xml.getElementsByTagNameNS('*','trkseg'),...xml.getElementsByTagNameNS('*','rte')].slice(0,100);
    return groups.map(group=>{
      const coords=[];
      const all=[...group.children].filter(n=>n.localName==='trkpt'||n.localName==='rtept');
      const stride=Math.max(1,Math.ceil(all.length/6000));
      for (let n=0;n<all.length;n++) {
        if(n%stride && n!==all.length-1) continue;
        const lat=all[n].getAttribute('lat'),lon=all[n].getAttribute('lon');
        if(lat!==null&&lon!==null&&lat.trim()&&lon.trim()&&Number.isFinite(+lat)&&Number.isFinite(+lon)&&Math.abs(+lat)<=90&&Math.abs(+lon)<=180) coords.push([+lon,+lat]);
      }
      return coords;
    }).filter(segment=>segment.length>1);
  }

  activate.addEventListener('click',load);
  for(const button of view.querySelectorAll('[data-place]'))button.addEventListener('click',()=>void openArea(button.dataset.place));
  detail.addEventListener('click',()=>void openArea(data===overview?'detail':'overview'));
  chart.addEventListener('pointerdown',chartPointer);
  chart.addEventListener('pointermove',event=>{if(event.pointerType==='mouse') chartPointer(event);});
  chart.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();chooseProfile(picked+(event.key==='ArrowRight'?1:-1));
  });
  flat.addEventListener('click',()=>{
    stop();flatView=!flatView;flat.setAttribute('aria-pressed',String(flatView));draw();
  });
  file.addEventListener('change',async()=>{
    const chosen=file.files[0];
    if (!chosen) return;
    if(chosen.size>3_000_000) {report(strings.badTrack);return;}
    try {
      const segments=readSegments(await chosen.text());
      if(!segments.length) {report(strings.badTrack);return;}
      track=segments;draw();await updateProfile();
    } catch { report(strings.badTrack); }
  });
  orbit.addEventListener('click',()=>{
    if(frame){stop();return;}
    if(flatView){flatView=false;flat.setAttribute('aria-pressed','false');}
    if(reduced.matches){angle+=Math.PI/3;draw();report(strings.reduced);return;}
    orbit.textContent=strings.stop;orbit.setAttribute('aria-pressed','true');
    const start=performance.now(), startAngle=angle;
    let previousFrame=0;
    function move(t) {
      const p=cap((t-start)/16000,0,1);
      angle=startAngle+p*Math.PI*2;if(t-previousFrame>41){draw();previousFrame=t;}
      if(p<1) frame=requestAnimationFrame(move);else stop();
    }
    frame=requestAnimationFrame(move);
  });
  for(const button of view.querySelectorAll('[data-zoom]')) button.addEventListener('click',()=>{
    stop();zoom=cap(zoom+Number(button.dataset.zoom),.65,2.1);draw();
  });
  canvas.addEventListener('pointerdown',event=>{stop();drag={x:event.clientX,angle};canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('pointermove',event=>{if(drag){angle=drag.angle+(event.clientX-drag.x)/100;draw();}});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,()=>{drag=undefined;});
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();stop();angle+=event.key==='ArrowRight'?.13:-.13;draw();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if(typeof ResizeObserver!=='undefined') new ResizeObserver(()=>{draw();profileChart();}).observe(canvas);
  else addEventListener('resize',()=>draw());
  // Opening the map page is the explicit action; the flyover never autoplays.
  void load();
})();
