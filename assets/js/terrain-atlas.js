'use strict';
(() => {
  const view=document.querySelector('[data-terrain-map]');
  if(!view)return;
  const toggle=view.querySelector('[data-atlas-toggle]'), panel=view.querySelector('[data-atlas]');
  const container=view.querySelector('[data-atlas-map]'), info=view.querySelector('[data-atlas-status]');
  const tilt=view.querySelector('[data-atlas-tilt]'), fit=view.querySelector('[data-atlas-fit]');
  const root=view.dataset.root, en=document.documentElement.lang==='en';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const copy=en?{
    start:'Open detailed map', back:'Back to light map', load:'Loading 3D terrain and roads…',
    fail:'The detailed map could not load. The light map is still available.',
    partial:'Some terrain or road tiles are unavailable. Try another area or use the light map.',
    help:'Drag to move. Pinch or use + and − to zoom. The dashed circle marks 300 km from Bishkek.',
    corridor:'Area overview only. It does not show a verified cycling route.',noTrack:'Open a GPX file that intersects the 300 km area first.'
  }:{
    start:'Открыть подробную карту', back:'Вернуться к лёгкой карте', load:'Загружаем рельеф и дороги…',
    fail:'Подробная карта не загрузилась. Лёгкая карта по-прежнему доступна.',
    partial:'Часть рельефа или дорог не загрузилась. Попробуйте другой участок или лёгкую карту.',
    help:'Перетаскивайте карту. Приближайте двумя пальцами или кнопками + и −. Пунктир отмечает 300 км от Бишкека.',
    corridor:'Это обзор района, а не проверенный веломаршрут.',noTrack:'Сначала откройте GPX, проходящий в радиусе 300 км.'
  };
  const assets='https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl';
  const hashes={
    css:'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK',
    js:'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL'
  };
  const outerBounds=[[70.74,40.12],[78.40,45.63]];
  const empty=()=>({type:'FeatureCollection',features:[]});
  const geo=(type,coordinates)=>({type:'Feature',properties:{},geometry:{type,coordinates}});
  const coll=features=>({type:'FeatureCollection',features});
  const placeButtons=[...view.querySelectorAll('[data-place]')];
  const setPlace=id=>placeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.place===id)));
  let markers=[], lightPlace;
  let map, active=false, loaded=false, run=0, assetsReady, track=[], current=null, climb=[];
  function dependency(ext){
    return new Promise((resolve,reject)=>{
      const el=document.createElement(ext==='css'?'link':'script');
      if(ext==='css'){el.rel='stylesheet';el.href=assets+'.css';}
      else el.src=assets+'.js';
      el.integrity=hashes[ext];el.crossOrigin='anonymous';
      const timeout=setTimeout(()=>{el.remove();reject(Error('Renderer dependency timed out'));},12000);
      el.onload=()=>{clearTimeout(timeout);resolve();};
      el.onerror=()=>{clearTimeout(timeout);el.remove();reject(Error('Renderer dependency unavailable'));};
      document.head.append(el);
    });
  }
  const inRange=point=>kmBetween(bishkekCenter,point)<=terrainRadiusKm+.001;
  function trackData(){
    const lines=[];
    for(const segment of track){
      let part=[];
      for(const point of segment){
        if(inRange(point)){part.push(point);continue;}
        if(part.length>1)lines.push(geo('LineString',part));
        part=[];
      }
      if(part.length>1)lines.push(geo('LineString',part));
    }
    return coll(lines);
  }
  function showTrack(){
    map?.getSource('gpx')?.setData(trackData());
    map?.getSource('gpx-climb')?.setData(climb.length>1?coll([geo('LineString',climb)]):empty());
    map?.getSource('gpx-current')?.setData(current&&inRange(current)?coll([geo('Point',current)]):empty());
  }
  function ring(){
    const [lon,lat]=bishkekCenter.map(n=>n*Math.PI/180), d=terrainRadiusKm/6371.0088;
    const points=[];
    for(let i=0;i<180;i++){
      const b=i*Math.PI/90;
      const p=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(b));
      const q=lon+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(p));
      points.push([q*180/Math.PI,p*180/Math.PI]);
    }
    points.push(points[0]);
    return coll([geo('LineString',points)]);
  }
  function style(config){
    const vector=(id,layer,type,paint,extra={})=>({id,'source':'base','source-layer':layer,type,paint,...extra});
    const kinds=(...values)=>['in',['get','kind'],['literal',values]];
    const line=(id,minzoom,filter,color,width,extra={})=>vector(id,'streets','line',
      {'line-color':color,'line-width':width,...extra},{minzoom,filter,layout:{'line-join':'round','line-cap':'round'}});
    return {
      version:8,
      sources:{
        base:{type:'vector',url:config.base},
        terrain:{type:'raster-dem',url:config.elevation,encoding:'terrarium',tileSize:512,maxzoom:12},
        relief:{type:'raster-dem',url:config.elevation,encoding:'terrarium',tileSize:512,maxzoom:12},
        boundary:{type:'geojson',data:ring()},
        gpx:{type:'geojson',data:empty()},'gpx-climb':{type:'geojson',data:empty()},'gpx-current':{type:'geojson',data:empty()}
      },
      terrain:{source:'terrain',exaggeration:1.55},
      layers:[
        {id:'land',type:'background',paint:{'background-color':'#eeede1'}},
        {id:'elevation-colors',type:'color-relief',source:'relief',paint:{
          'color-relief-color':['interpolate',['linear'],['elevation'],
            300,'#b3cfa3',1000,'#c7d7ac',2100,'#dfd0a2',3000,'#c7aa82',4000,'#e6e3d8',5000,'#f3f6f7'],
          'color-relief-opacity':.88
        }},
        vector('woods','land','fill',{'fill-color':'#b8c5a4','fill-opacity':.6},{filter:kinds('forest','scrub')}),
        vector('lakes','water_polygons','fill',{'fill-color':'#79b9ca'},{filter:kinds('water','river','reservoir','basin')}),
        vector('glaciers','water_polygons','fill',{'fill-color':'#eff4f4'},{filter:kinds('glacier')}),
        {id:'slope',type:'hillshade',source:'relief',paint:{'hillshade-shadow-color':'#34454c','hillshade-highlight-color':'#fbf8e6','hillshade-exaggeration':.42}},
        vector('rivers','water_lines','line',{'line-color':'#4e8eaa','line-width':1.2},{minzoom:9,filter:kinds('river','canal')}),
        line('roads-main',7,kinds('motorway','trunk','primary','secondary'),'#77513c',['interpolate',['linear'],['zoom'],7,.65,14,2.4]),
        line('roads-local',10,kinds('tertiary','unclassified','residential','service','track'),'#8c694d',['interpolate',['linear'],['zoom'],10,.45,16,2.5]),
        line('trails',12,kinds('path','cycleway','footway','bridleway'),'#2b6744',1.25,{'line-dasharray':[2,2]}),
        {id:'coverage',type:'line',source:'boundary',paint:{'line-color':'#19444d','line-width':1.8,'line-dasharray':[5,3]}},
        {id:'gpx-border',type:'line',source:'gpx',paint:{'line-color':'#fff','line-width':6}},
        {id:'gpx-line',type:'line',source:'gpx',paint:{'line-color':'#bb432d','line-width':3.3}},
        {id:'gpx-climb',type:'line',source:'gpx-climb',paint:{'line-color':'#ee492e','line-width':6}},
        {id:'gpx-point',type:'circle',source:'gpx-current',paint:{'circle-color':'#bb432d','circle-stroke-color':'white','circle-stroke-width':2,'circle-radius':5}}
      ]
    };
  }
  function showOverview(first=false){
    map.fitBounds(outerBounds,{padding:24,duration:first||reduce.matches?0:680,pitch:first?38:map.getPitch(),bearing:0});
  }
  function stop(failed=false){
    run++;loaded=false;active=false;
    markers.forEach(m=>m.remove());markers=[];
    map?.remove();map=null;
    if(lightPlace)setPlace(lightPlace);
    panel.hidden=true;view.classList.remove('atlas-active');
    toggle.disabled=false;toggle.textContent=copy.start;toggle.setAttribute('aria-expanded','false');
    info.textContent=failed?copy.fail:'';
  }
  function camera(point,zoom){
    map?.easeTo({center:point,zoom,pitch:map.getPitch(),duration:reduce.matches?0:650});
  }
  function open(){
    active=true;
    const token=++run;
    toggle.textContent=copy.back;toggle.setAttribute('aria-expanded','true');info.textContent=copy.load;
    panel.hidden=false;
    const timer=setTimeout(()=>{if(token===run&&!loaded)stop(true);},36000);
    (async()=>{
      try{
        const [config]=await Promise.all([
          fetch(root+'data/terrain/atlas-sources.json').then(res=>{if(!res.ok)throw Error('Map config not found');return res.json();}),
          assetsReady||(assetsReady=Promise.all([dependency('js'),dependency('css')]).catch(err=>{assetsReady=null;throw err;}))
        ]);
        if(token!==run)return;
        map=new maplibregl.Map({
          container,style:style(config),center:bishkekCenter,zoom:6.4,pitch:38,
          maxBounds:[[68.5,38],[81,47.5]],minZoom:4.6,maxZoom:16,maxPitch:69,
          dragRotate:true,canvasContextAttributes:{antialias:false,powerPreference:'low-power'},
          attributionControl:false,renderWorldCopies:false
        });
        tilt.setAttribute('aria-pressed','true');
        map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
        map.addControl(new maplibregl.ScaleControl({maxWidth:85,unit:'metric'}),'bottom-left');
        map.scrollZoom.disable();
        map.once('load',()=>{
          if(token!==run)return;
          clearTimeout(timer);loaded=true;
          lightPlace=placeButtons.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.place||'overview';
          view.classList.add('atlas-active');map.resize();setPlace('overview');showOverview(true);showTrack();
          for(const [id,preset] of Object.entries(terrainPlaces)){
            if(!preset.label)continue;
            const label=document.createElement('span');
            label.className='terrain-atlas-pin';
            label.textContent=preset.label[en?1:0];
            label.dataset.atlasPin=id;
            markers.push(new maplibregl.Marker({element:label,anchor:'bottom',offset:[0,-5]}).setLngLat(preset.center).addTo(map));
          }
          function showPins(){
            const zoom=map.getZoom();
            for(const marker of markers){
              const label=marker.getElement();
              label.hidden=zoom<(terrainPlaces[label.dataset.atlasPin].minLabelZoom??(label.dataset.atlasPin==='kegetyPass'?9.5:8.5));
            }
          }
          map.on('zoom',showPins);showPins();
          map.getCanvas().setAttribute('aria-label',en?'Interactive 3D terrain and roads':'Интерактивная 3D-карта с дорогами');
          info.textContent=copy.help;
        });
        map.on('error',()=>{
          if(token!==run)return;
          if(loaded)info.textContent=copy.partial;
        });
        map.on('pitchend',()=>tilt.setAttribute('aria-pressed',String(map.getPitch()>0)));
        map.getCanvas().addEventListener('webglcontextlost',()=>{if(token===run)stop(true);});
      }catch{clearTimeout(timer);if(token===run)stop(true);}
    })();
  }
  toggle.addEventListener('click',()=>active?stop():open());
  tilt.addEventListener('click',()=>map?.easeTo({pitch:map.getPitch()>0?0:46,duration:reduce.matches?0:430}));
  fit.addEventListener('click',()=>{
    if(!loaded)return;
    const points=trackData().features.flatMap(f=>f.geometry.coordinates);
    if(!points.length){info.textContent=copy.noTrack;return;}
    const bounds=new maplibregl.LngLatBounds(points[0],points[0]);points.forEach(p=>bounds.extend(p));
    map.fitBounds(bounds,{padding:55,maxZoom:14,duration:reduce.matches?0:700});
    info.textContent=copy.help;
  });
  view.addEventListener('terrain-track',event=>{track=event.detail;current=null;climb=[];showTrack();fit.disabled=!trackData().features.length;});
  view.addEventListener('terrain-climb',event=>{
    climb=event.detail;showTrack();
    if(loaded&&climb.length>1){
      const bounds=new maplibregl.LngLatBounds(climb[0],climb[0]);climb.forEach(p=>bounds.extend(p));
      map.fitBounds(bounds,{padding:48,maxZoom:14,duration:reduce.matches?0:600});
    }
  });
  view.addEventListener('terrain-profile-point',event=>{current=event.detail;showTrack();});
  for(const button of view.querySelectorAll('[data-place]'))button.addEventListener('click',()=>{
    if(!loaded)return;
    const id=button.dataset.place;
    setPlace(id);
    info.textContent=id==='corridor'?copy.corridor:copy.help;
    if(id==='overview')showOverview();
    else{
      const preset=terrainPlaces[id];
      const bounds=preset?.atlasBounds||preset?.bounds;
      if(bounds){
        const [w,s,e,n]=bounds;
        map.fitBounds([[w,s],[e,n]],{padding:22,maxZoom:13,duration:reduce.matches?0:650});
      }else if(preset?.center)camera(preset.center,preset.zoom);
    }
  });
})();
