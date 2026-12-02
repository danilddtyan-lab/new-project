'use strict';
(() => {
  const view = document.querySelector('[data-terrain-map]');
  if (!view) return;
  const canvas = view.querySelector('canvas');
  const status = view.querySelector('[role=status]');
  const activate = view.querySelector('[data-action=activate]');
  const orbit = view.querySelector('[data-action=orbit]');
  const flat = view.querySelector('[data-action=flat]');
  const select = view.querySelector('select');
  const file = view.querySelector('input[type=file]');
  const panel = view.querySelector('.terrain-panel');
  const language = document.documentElement.lang === 'en' ? 'en' : 'ru';
  const strings = {
    ru:{loading:'Загружаем данные рельефа…',fail:'Рельеф не загрузился. Попробуйте снова или откройте карты в карточках маршрутов.',unsupported:'Интерактивный рельеф недоступен в этом браузере. Карты есть в карточках маршрутов.',height:'Высоты в области',meter:'м',orbit:'Запустить облёт',stop:'Остановить облёт',track:'Трек показан в пределах выбранной области.',outside:'Этот трек не пересекает выбранную область.',badTrack:'Не удалось открыть GPX. Выберите файл трека до 3 МБ.',reduced:'Сокращённое движение: вместо облёта меняем ракурс.'},
    en:{loading:'Loading terrain data…',fail:'Terrain could not load. Try again or use the maps linked in the route guides.',unsupported:'Interactive terrain is unavailable in this browser. Route maps are linked in the guides.',height:'Elevation in view',meter:'m',orbit:'Start flyover',stop:'Stop flyover',track:'The track is shown within the selected area.',outside:'This track does not cross the selected area.',badTrack:'Could not open the GPX. Choose a track file up to 3 MB.',reduced:'Reduced motion: changed the viewing angle without animation.'}
  }[language];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const relative = view.dataset.root;
  const regions = new Set(['bishkek','chuy','suusamyr']);
  const cache = new Map();
  let ctx, data, request = 0, angle = -.32, flatView = false, frame = 0, zoom = 1;
  let track = [], drag, shownRegion;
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
        if (u<0||u>1||v<0||v>1) { previous = false; continue; }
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
      const k=j*columns+i, p=points[k], q=points[k+1], r=points[k+columns+1], s=points[k+columns];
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
    return plotTrack(project);
  }

  function description(plotted) {
    const format = n => n.toLocaleString(language);
    const trackNote = track.length ? ' '+(plotted>1?strings.track:strings.outside) : '';
    return strings.height+': '+format(low)+'–'+format(high)+' '+strings.meter+'.'+trackNote;
  }

  async function load() {
    if (!regions.has(select.value)) return;
    const token = ++request;
    stop();report(strings.loading);
    if (!ctx) {
      ctx = canvas.getContext('2d',{alpha:false});
      if (!ctx) { report(strings.unsupported); return; }
    }
    activate.disabled = select.disabled = true;
    try {
      const name = select.value;
      if (!cache.has(name)) {
        const response = await fetch(relative+'data/terrain/'+name+'.json');
        if (!response.ok) throw new Error('Terrain response failed');
        const mesh = await response.json();
        if (!Array.isArray(mesh.elevation)||mesh.elevation.length!==mesh.columns*mesh.rows||
           !Array.isArray(mesh.bounds)||mesh.bounds.length!==4) throw new Error('Invalid terrain grid');
        cache.set(name,mesh);
      }
      if (token!==request) return;
      data=cache.get(name); shownRegion=name; low=Math.min(...data.elevation);high=Math.max(...data.elevation);
      const [west,south,east,north]=data.bounds;
      extentX=cap((east-west)*Math.cos((south+north)*Math.PI/360)/(north-south),.65,2);
      panel.hidden=false;report(description(draw()));
      activate.hidden=true;
    } catch {
      if (token===request) {
        if (shownRegion) select.value=shownRegion;
        else activate.hidden=false;
        report(strings.fail);
      }
    } finally {
      if(token===request) activate.disabled = select.disabled = false;
    }
  }

  function readSegments(text) {
    const xml = new DOMParser().parseFromString(text,'application/xml');
    if(xml.querySelector('parsererror') || xml.documentElement.localName!=='gpx') return [];
    const groups=[...xml.getElementsByTagNameNS('*','trkseg'),...xml.getElementsByTagNameNS('*','rte')].slice(0,100);
    return groups.map(group=>{
      const coords=[];
      const all=[...group.children].filter(n=>n.localName==='trkpt'||n.localName==='rtept');
      const stride=Math.max(1,Math.ceil(all.length/1000));
      for (let n=0;n<all.length;n++) {
        if(n%stride && n!==all.length-1) continue;
        const lat=all[n].getAttribute('lat'),lon=all[n].getAttribute('lon');
        if(lat!==null&&lon!==null&&lat.trim()&&lon.trim()&&Number.isFinite(+lat)&&Number.isFinite(+lon)&&Math.abs(+lat)<=90&&Math.abs(+lon)<=180) coords.push([+lon,+lat]);
      }
      return coords;
    }).filter(segment=>segment.length>1);
  }

  activate.addEventListener('click',load);
  select.addEventListener('change',()=>{if(data) void load();});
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
      track=segments;report(description(draw()));
    } catch { report(strings.badTrack); }
  });
  orbit.addEventListener('click',()=>{
    if(frame){stop();return;}
    if(flatView){flatView=false;flat.setAttribute('aria-pressed','false');}
    if(reduced.matches){angle+=Math.PI/3;draw();report(strings.reduced);return;}
    orbit.textContent=strings.stop;orbit.setAttribute('aria-pressed','true');
    const start=performance.now(), startAngle=angle;
    function move(t) {
      const p=cap((t-start)/16000,0,1);
      angle=startAngle+p*Math.PI*2;draw();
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
  if(typeof ResizeObserver!=='undefined') new ResizeObserver(()=>draw()).observe(canvas);
  else addEventListener('resize',()=>draw());
  // Opening the map page is the explicit action; the flyover never autoplays.
  void load();
})();
