'use strict';
(() => {
  const view = document.querySelector('[data-terrain-map]');
  if (!view) return;
  const canvas = view.querySelector('canvas');
  const status = view.querySelector('[data-terrain-status]');
  const activate = view.querySelector('[data-action=activate]');
  const orbit = view.querySelector('[data-action=orbit]');
  const flat = view.querySelector('[data-action=flat]');
  const picker = view.querySelector('[data-action=pick]');
  const detail = view.querySelector('[data-action=detail]');
  const area = view.querySelector('[data-terrain-area]');
  const reportBox = view.querySelector('.elevation-results');
  const chart = view.querySelector('.elevation-chart');
  const climbList=view.querySelector('[data-climb-list]');
  const climbMessage=view.querySelector('[data-climb-message]');
  const legend = view.querySelector('[data-road-legend]');
  const routeSource = view.querySelector('[data-route-source]');
  const coverage = view.querySelector('[data-profile-coverage]');
  const range = view.querySelector('[data-profile-point]');
  const file = view.querySelector('[data-general-gpx]');
  const presetFile=view.querySelector('[data-preset-file]'), presetStatus=view.querySelector('[data-gpx-preset-status]');
  const presets=[...view.querySelectorAll('[data-gpx-preset]')], presetReplace=view.querySelector('[data-gpx-replace]');
  const localTracks=new Map();
  let activePreset=null,wantedPreset=null,fileRequest=0;
  const panel = view.querySelector('.terrain-panel');
  const language = document.documentElement.lang === 'en' ? 'en' : 'ru';
  const strings = {
    ru:{loading:'Загружаем данные рельефа…',fail:'Рельеф не загрузился. Попробуйте снова или откройте карты в карточках маршрутов.',unsupported:'Интерактивный рельеф недоступен в этом браузере. Карты есть в карточках маршрутов.',height:'Высоты в области',meter:'м',orbit:'Запустить облёт',stop:'Остановить облёт',track:'Трек показан в пределах выбранной области.',outside:'Этот трек не пересекает выбранную область.',badTrack:'Не удалось открыть GPX. Выберите файл трека до 3 МБ.',reduced:'Сокращённое движение: вместо облёта меняем ракурс.'},
    en:{loading:'Loading terrain data…',fail:'Terrain could not load. Try again or use the maps linked in the route guides.',unsupported:'Interactive terrain is unavailable in this browser. Route maps are linked in the guides.',height:'Elevation in view',meter:'m',orbit:'Start flyover',stop:'Stop flyover',track:'The track is shown within the selected area.',outside:'This track does not cross the selected area.',badTrack:'Could not open the GPX. Choose a track file up to 3 MB.',reduced:'Reduced motion: changed the viewing angle without animation.'}
  }[language];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const relative = view.dataset.root;
  const t = language==='en' ? {
    presetShown:'GPX is shown on the map.',presetHidden:'GPX overlay hidden.',
    wrongKegety:'This file does not reach Kegety Gorge or the pass.',
    wrongCorridor:'This file must include both Kegety Pass and the Song-Kul area.',
    km:'km',m:'m',areaFail:'This area could not load. The overview and route links remain available.',
    coverage:'Within range',pick:'Tap an area inside the circle, or use arrow keys and press Enter.',pickOutside:'Pick a point inside the 300 km circle.',estimate:'Estimated from a terrain model with approximately 100–140 m grid spacing. Short bumps and tunnels may differ.',
    outside:'The GPX lies outside the 300 km coverage.',current:'At',reading:'Calculating the profile…',detail:'Detailed terrain',
    back:'Return to overview',noClimbs:'No sustained climbs meet the thresholds on the covered part of this track.',corridor:'Area overview, not a verified cycling route.',source:'Published route or map'
  } : {
    presetShown:'Трек GPX показан на карте.',presetHidden:'Трек GPX скрыт.',
    wrongKegety:'В этом файле нет линии у ущелья или перевала Кегеты.',
    wrongCorridor:'В файле нужны участки у перевала Кегеты и у Сон-Куля.',
    km:'км',m:'м',areaFail:'Детали этого района не загрузились. Обзор и ссылки на маршруты остаются доступны.',
    coverage:'В зоне покрытия',pick:'Нажмите на участок внутри круга. Можно выбрать точку стрелками и нажать Enter.',pickOutside:'Выберите точку внутри круга 300 км.',estimate:'Оценка по модели рельефа с шагом около 100–140 м. Короткие перегибы и тоннели могут отличаться.',
    outside:'Трек за пределами радиуса 300 км.',current:'На отметке',reading:'Считаем профиль…',detail:'Детальный рельеф',
    back:'Вернуться к обзору',noClimbs:'На покрытой части трека нет подъёмов, которые проходят эти пороги.',corridor:'Обзор района, не проверенный веломаршрут.',source:'Опубликованный маршрут или карта'
  };
  const areas=new Set(['chunkurchak','kegety','ortosai']);
  const cache=new Map();
  let ctx,data,overview,roads,sampler,request=0,profileRequest=0,angle=-.32,flatView=false,frame=0,zoom=1;
  let track=[],drag,selection,profile,profilePoints=[],picked=-1,place='overview';
  const heightData=()=>sampler||(sampler=makeLocalElevation(relative));
  const remoteTerrain=TerrainTiles.remote();
  let picking=false, press, aim;
  function resetPick(){
    picking=false;
    picker.setAttribute('aria-pressed','false');
    canvas.classList.remove('terrain-picking');
  }
  const inRange=point=>kmBetween(bishkekCenter,point)<=terrainRadiusKm+.001;
  async function profileHeights(points){
    const inner=[],outer=[], heights=[];
    points.forEach((point,i)=>(kmBetween(bishkekCenter,point)<=100?inner:outer).push(i));
    await Promise.all([[inner,heightData],[outer,()=>remoteTerrain]].filter(([list])=>list.length)
      .map(async ([list,helper])=>{
        let values;
        try{values=await helper().profile(list.map(i=>points[i]));}
        catch{values=list.map(()=>null);}
        list.forEach((i,j)=>{heights[i]=values[j];});
      }));
    return heights;
  }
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
    const scale = Math.min(width / (2.55*Math.max(1,extentX)), height / (flatView?2.18:1.9)) * zoom;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const tilt = flatView ? Math.PI/2 : .61;
    return (u,v,z) => {
      const x = (2*u-1)*extentX, y = 2*v-1;
      const vx = cos*x - sin*y, vy = sin*x + cos*y;
      const h = (z-low)/Math.max(1,high-low);
      return [width/2 + vx*scale, height*.55 + (vy*Math.sin(tilt)-(flatView?0:h*(data===overview?.23:.46))*Math.cos(tilt))*scale, vy, h];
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

  function plotTrack(project, path=track, color='#ffb070') {
    const [west,south,east,north] = data.bounds;
    ctx.beginPath();
    let plotted = 0;
    for (const segment of path) {
      let previous = false;
      for (const [lon,lat] of segment) {
        const u = (lon-west)/(east-west), v = (north-lat)/(north-south);
        if (u<0||u>1||v<0||v>1||!inRange([lon,lat])) { previous = false; continue; }
        const [x,y] = project(u,v,readHeight(u,v));
        if (previous) ctx.lineTo(x,y-2); else ctx.moveTo(x,y-2);
        plotted++; previous = true;
      }
    }
    if (plotted) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1c2024'; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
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

  const palette = [[50,77,64],[94,119,82],[147,130,101],[194,182,155],[239,235,223]];
  const meshStyles=new WeakMap();
  function terrainFaces() {
    // Surface colours are independent of zoom, rotation and the canvas size.
    let faces=meshStyles.get(data);
    if(faces)return faces;
    const {columns,rows,elevation}=data;
    const heights=elevation.map(z=>(z-low)/Math.max(1,high-low));
    faces=[];
    for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
      const start=j*columns+i;
      if(data.circleMask&&!data.circleMask[start])continue;
      const p=heights[start], q=heights[start+1], r=heights[start+columns+1], s=heights[start+columns];
      const shade=cap((p-q)*1.2+(p-s)*1.4,-.19,.15);
      const level=cap((p+q+r+s),0,3.999), k=Math.floor(level), frac=level-k;
      const rgb=palette[k].map((n,c)=>Math.round(cap(n*(1-frac)+palette[k+1][c]*frac+shade*175,0,255)));
      faces.push({start,color:'rgb('+rgb.join(',')+')',depth:0});
    }
    meshStyles.set(data,faces);
    return faces;
  }

  function draw() {
    if (!ctx || !data || !canvas.clientWidth) return 0;
    const pixelRatio = Math.min(1.5,devicePixelRatio||1);
    const w = Math.round(canvas.clientWidth*pixelRatio), h = Math.round(canvas.clientHeight*pixelRatio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
    const {columns,rows,elevation} = data, project = projection();
    const points = elevation.map((z,i) => project((i%columns)/(columns-1),Math.floor(i/columns)/(rows-1),z));
    const faces = terrainFaces();
    for (const face of faces) {
      const k=face.start;
      face.depth=(points[k][2]+points[k+1][2]+points[k+columns+1][2]+points[k+columns][2])/4;
    }
    faces.sort((a,b)=>a.depth-b.depth||a.start-b.start);
    ctx.fillStyle = '#152935'; ctx.fillRect(0,0,w,h);
    ctx.lineWidth=.55;
    for (const {start:k,color} of faces) {
      const p=points[k], q=points[k+1], r=points[k+columns+1], s=points[k+columns];
      ctx.fillStyle=color;ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.lineTo(r[0],r[1]);ctx.lineTo(s[0],s[1]);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    drawRoads(project);
    const count=plotTrack(project);
    if(profile?.activeClimb)plotTrack(project,[profile.activeClimb.points],'#e24b36');
    if(data===overview){
      const [west,south,east,north]=data.bounds;
      const label=([lon,lat],text,pin=false)=>{
        const u=(lon-west)/(east-west),v=(north-lat)/(north-south);
        const [x,y]=project(u,v,readHeight(u,v));
        ctx.beginPath();ctx.arc(x,y,pin?6:3.5,0,Math.PI*2);
        ctx.fillStyle=pin?'#ffa46c':'#192e33';ctx.fill();
        ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();
        if(text){
          ctx.font='bold 14px system-ui';ctx.lineWidth=3.5;ctx.strokeText(text,x+8,y-7);
          ctx.fillStyle='#192e33';ctx.fillText(text,x+8,y-7);
        }
      };
      label(bishkekCenter,language==='ru'?'Бишкек':'Bishkek');
      if(picking&&aim)label(aim,'',true);
    }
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
    return strings.height+': '+format(low)+'–'+format(high)+' '+strings.meter+'.'+trackNote+(place==='corridor'?' '+t.corridor:'');
  }

  function install(mesh,nextRoads,nextPlace) {
    resetPick(); data=mesh; roads=nextRoads; place=nextPlace; zoom=1;
    picker.hidden=mesh!==overview;
    if(!mesh.circleMask){
      const [w,s,e,n]=mesh.bounds;
      mesh.circleMask=mesh.elevation.map((_,i)=>{
        const lon=w+(e-w)*(i%mesh.columns+.5)/(mesh.columns-1);
        const lat=n-(n-s)*(Math.floor(i/mesh.columns)+.5)/(mesh.rows-1);
        return inRange([lon,lat]);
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
    if(!view.classList.contains('atlas-active'))area.value=place;
    view.dataset.lightArea=place;
  }
  async function load() {
    const token=++request;
    resetPick();stop();report(strings.loading);
    if(!ctx){ctx=canvas.getContext('2d',{alpha:false});if(!ctx){report(strings.unsupported);return;}}
    activate.disabled=true;
    try {
      if(!overview){
        const response=await fetch(relative+'data/terrain/overview-300.json');
        if(!response.ok)throw Error('Terrain overview unavailable');
        const mesh=await response.json();
        if(mesh.radiusKm!==terrainRadiusKm||mesh.elevation.length!==mesh.columns*mesh.rows)throw Error('Invalid overview');
        overview=mesh;
      }
      if(token===request){angle=-.32;flatView=false;flat.setAttribute('aria-pressed','false');install(overview,null,'overview');}
    }catch{if(token===request){activate.hidden=false;report(strings.fail);}}
    finally{if(token===request)activate.disabled=false;}
  }
  async function meshAt(bounds, zoomTiles){
    const [w,s,e,n]=bounds, columns=zoomTiles?97:69,rows=zoomTiles?77:53;
    const coords=Array.from({length:columns*rows},(_,i)=>[w+(e-w)*(i%columns)/(columns-1),n-(n-s)*Math.floor(i/columns)/(rows-1)]);
    const heights=await (zoomTiles ? remoteTerrain.profile(coords,zoomTiles) : heightData().profile(coords));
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
  async function openArea(key, chosen) {
    if(key==='overview'){await load();return;}
    const token=++request;
    resetPick();stop();report(strings.loading);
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
        const preset=terrainPlaces[key];
        const [lon,lat]=chosen||preset?.center||selection?.point||bishkekCenter;
        const [w,s,e,n]=overview.bounds;
        const bounds=preset?.bounds||[Math.max(w,lon-.098),Math.max(s,lat-.074),Math.min(e,lon+.098),Math.min(n,lat+.074)];
        mesh=await meshAt(bounds,key==='corridor'?8:key==='songkul'?9:kmBetween(bishkekCenter,[lon,lat])>85 ? 10 : undefined);
      }
      if(token===request){
        flatView=Boolean(region);angle=flatView?0:-.32;flat.setAttribute('aria-pressed',String(flatView));
        install(mesh,region||null,key);
      }
    }catch{if(token===request){
      if(!view.classList.contains('atlas-active'))area.value=place;
      report(t.areaFail);
    }}
  }
  function profileChart(){
    if(profile)plotElevation(chart,profile.sections,profile,profile.total,selection,{m:t.m,km:t.km,locale:language});
  }
  const kmText = x=>x.toLocaleString(language,{maximumFractionDigits:1})+' '+t.km;
  const mText = x=>Math.round(x).toLocaleString(language)+' '+t.m;
  const gradeText = x=>x.toLocaleString(language,{maximumFractionDigits:1})+'%';
  function renderClimbs(){
    climbList.replaceChildren();
    const climbs=cyclingClimbs(profile.sections);
    const top=climbs.slice().sort((a,b)=>b.gain-a.gain).slice(0,6).sort((a,b)=>a.start.km-b.start.km);
    climbMessage.textContent=top.length?'':t.noClimbs;
    for(const climb of top){
      const li=document.createElement('li'),button=document.createElement('button');
      button.type='button';button.className='outline';button.setAttribute('aria-pressed','false');
      const span=document.createElement('span');
      span.textContent=kmText(climb.start.km)+' → '+kmText(climb.end.km);
      button.append(span);
      const stats=document.createElement('strong');
      stats.textContent=kmText(climb.length)+' · +'+mText(climb.gain)+' · '+gradeText(climb.grade);
      button.append(stats);li.append(button);climbList.append(li);
      button.addEventListener('click',()=>{
        const active=profile.activeClimb!==climb;
        profile.activeClimb=active?climb:null;
        for(const other of climbList.querySelectorAll('button'))other.setAttribute('aria-pressed',String(active&&other===button));
        view.dispatchEvent(new CustomEvent('terrain-climb',{detail:active?climb.points:[]}));
        if(active)chooseProfile(profilePoints.indexOf(climb.start));else {profileChart();draw();}
      });
    }
  }
  async function updateProfile() {
    const token=++profileRequest;
    selection=null;picked=-1;profile=null;profilePoints=[];reportBox.hidden=true;report(t.reading);
    const samples=routeSamples(track);
    const inRange=samples.segments.flat().filter(x=>x.inside);
    if(!inRange.length){report(t.outside);draw();return;}
    try{
      const measures=await profileHeights(inRange.map(p=>p.point));
      if(token!==profileRequest)return;
      inRange.forEach((p,i)=>{p.elevation=measures[i];});
      profile={...elevationSummary(samples.segments),total:samples.total};
      if(profile.covered<=0){report(strings.fail);return;}
      for(const [name,value] of Object.entries({distance:kmText(profile.total),ascent:'+'+mText(profile.gain),descent:'−'+mText(profile.loss)}))
        reportBox.querySelector('[data-profile-stat="'+name+'"]').textContent=value;
      coverage.textContent=t.coverage+': '+kmText(profile.covered)+' / '+kmText(profile.total)+'. '+t.estimate;
      range.textContent='';profilePoints=profile.sections.flat();renderClimbs();reportBox.hidden=false;
      profileChart();report(description(draw()));
    }catch{if(token===profileRequest){draw();report(strings.fail);}}
  }
  function chooseProfile(index){
    if(!profilePoints.length)return;
    picked=cap(index,0,profilePoints.length-1);selection=profilePoints[picked];
    view.dispatchEvent(new CustomEvent('terrain-profile-point',{detail:selection.point}));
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
  area.addEventListener('change',()=>{
    if(!view.classList.contains('atlas-active'))void openArea(area.value);
  });
  picker.addEventListener('click',()=>{
    if(picking){resetPick();report(description(draw()));return;}
    stop();
    picking=true;aim=bishkekCenter;flatView=true;angle=0;zoom=1;
    flat.setAttribute('aria-pressed','true');
    picker.setAttribute('aria-pressed','true');
    canvas.classList.add('terrain-picking');
    canvas.focus();draw();report(t.pick);
  });
  canvas.addEventListener('click', event=>{
    if(!picking||data!==overview||!press||Math.hypot(event.clientX-press.x,event.clientY-press.y)>8)return;
    const rect=canvas.getBoundingClientRect();
    const [x0,y0]=projection()(0,0,0),[x1,y1]=projection()(1,1,0);
    const u=((event.clientX-rect.left)*canvas.width/rect.width-x0)/(x1-x0);
    const v=((event.clientY-rect.top)*canvas.height/rect.height-y0)/(y1-y0);
    const [w,s,e,n]=data.bounds, point=[w+u*(e-w),n-v*(n-s)];
    if(u<0||u>1||v<0||v>1||!inRange(point)){report(t.pickOutside);return;}
    void openArea('detail',point);
  });
  detail.addEventListener('click',()=>void openArea(data===overview?'detail':'overview'));
  chart.addEventListener('pointerdown',chartPointer);
  chart.addEventListener('pointermove',event=>{if(event.pointerType==='mouse') chartPointer(event);});
  chart.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();chooseProfile(picked+(event.key==='ArrowRight'?1:-1));
  });
  flat.addEventListener('click',()=>{
    resetPick();stop();flatView=!flatView;flat.setAttribute('aria-pressed',String(flatView));draw();
  });
  function presetState(key){
    activePreset=key;
    for(const button of presets)button.setAttribute('aria-pressed',String(button.dataset.gpxPreset===key));
    presetReplace.hidden=!key;
  }
  function applyTrack(segments,key){
    presetState(key);track=segments;
    view.dispatchEvent(new CustomEvent('terrain-track',{detail:segments}));
    if(key){
      presetStatus.textContent=t.presetShown;
      if(view.classList.contains('atlas-active'))view.dispatchEvent(new CustomEvent('terrain-fit-track'));
      else if(place!==key)void openArea(key);
    }else presetStatus.textContent='';
    draw();void updateProfile();
  }
  function hideTrack(){
    fileRequest++;profileRequest++;
    track=[];profile=null;profilePoints=[];selection=null;picked=-1;file.value='';
    presetState(null);reportBox.hidden=true;
    view.dispatchEvent(new CustomEvent('terrain-track',{detail:[]}));
    presetStatus.textContent=t.presetHidden;
    if(data)report(description(draw()));
  }
  function presetValid(key,segments){
    const points=routeSamples(segments).segments.flat().map(p=>p.point);
    const near=(center,km)=>points.some(p=>kmBetween(p,center)<=km);
    if(key==='kegety')return near(terrainPlaces.kegety.center,7)||near(terrainPlaces.kegetyPass.center,7);
    return near(terrainPlaces.kegetyPass.center,10)&&near(terrainPlaces.songkul.center,22);
  }
  function askPreset(key){
    fileRequest++;wantedPreset=key;presetFile.value='';presetFile.click();
  }
  presets.forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.gpxPreset;
    if(activePreset===key){hideTrack();return;}
    if(localTracks.has(key)){fileRequest++;applyTrack(localTracks.get(key),key);}
    else askPreset(key);
  }));
  presetReplace.addEventListener('click',()=>{if(activePreset)askPreset(activePreset);});
  presetFile.addEventListener('change',async()=>{
    const chosen=presetFile.files[0],key=wantedPreset,token=++fileRequest;
    if(!chosen||!key)return;
    try{
      if(chosen.size>3_000_000)throw Error('Large GPX');
      const segments=readSegments(await chosen.text());
      if(token!==fileRequest)return;
      if(!segments.length)throw Error('Invalid GPX');
      if(!presetValid(key,segments)){
        presetStatus.textContent=key==='kegety'?t.wrongKegety:t.wrongCorridor;return;
      }
      localTracks.set(key,segments);applyTrack(segments,key);
    }catch{if(token===fileRequest)presetStatus.textContent=strings.badTrack;}
  });
  file.addEventListener('change',async()=>{
    const chosen=file.files[0],token=++fileRequest;
    if(!chosen)return;
    try{
      if(chosen.size>3_000_000)throw Error('Large GPX');
      const segments=readSegments(await chosen.text());
      if(token!==fileRequest)return;
      if(!segments.length)throw Error('Invalid GPX');
      applyTrack(segments,null);
    }catch{if(token===fileRequest)report(strings.badTrack);}
  });
  orbit.addEventListener('click',()=>{
    resetPick();if(frame){stop();return;}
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
    resetPick();stop();zoom=cap(zoom+Number(button.dataset.zoom),.65,2.1);draw();
  });
  canvas.addEventListener('pointerdown',event=>{press={x:event.clientX,y:event.clientY};if(picking)return;stop();drag={x:event.clientX,angle};canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('pointermove',event=>{if(drag){angle=drag.angle+(event.clientX-drag.x)/100;draw();}});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,()=>{drag=undefined;});
  canvas.addEventListener('keydown',event=>{
    if(picking){
      const offset={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[event.key];
      if(offset){
        event.preventDefault();
        const point=aim.map((value,i)=>value+offset[i]);
        if(inRange(point)){aim=point;draw();report(aim[1].toFixed(2)+'° N · '+aim[0].toFixed(2)+'° E');}
      }
      if(event.key==='Enter'){event.preventDefault();void openArea('detail',aim);}
      if(event.key==='Escape'){resetPick();report(description(draw()));}return;
    }
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();stop();angle+=event.key==='ArrowRight'?.13:-.13;draw();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if(typeof ResizeObserver!=='undefined') new ResizeObserver(()=>{draw();profileChart();}).observe(canvas);
  else addEventListener('resize',()=>draw());
  // Opening the map page is the explicit action; the flyover never autoplays.
  void load();
})();
