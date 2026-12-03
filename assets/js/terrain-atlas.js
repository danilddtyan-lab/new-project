'use strict';
(() => {
  const view=document.querySelector('[data-terrain-map]');
  if(!view)return;
  const panel=view.querySelector('[data-atlas]'), retry=view.querySelector('[data-atlas-retry]');
  const actions=view.querySelector('[data-atlas-actions]');
  const container=view.querySelector('[data-atlas-map]'), info=view.querySelector('[data-atlas-status]');
  const tilt=view.querySelector('[data-atlas-tilt]'), fit=view.querySelector('[data-atlas-fit]');
  const root=view.dataset.root, en=document.documentElement.lang==='en';
  const preview=view.querySelector('[data-atlas-preview]');
  const pilot=view.querySelector('[data-kegety-pilot]');
  const controls=view.querySelector('[data-atlas-view]');
  const flight=view.querySelector('[data-kegety-flight]');
  const shareView=view.querySelector('[data-camera-share]');
  const shareStatus=view.querySelector('[data-camera-status]');
  const shareUrl=view.querySelector('[data-camera-url]');
  const satelliteStatus=view.querySelector('[data-satellite-status]');
  const worldCredit=view.querySelector('[data-world-satellite-credit]');
  const satelliteImages=[...view.querySelectorAll('[data-satellite-credit]')].map(credit=>({
    credit,id:credit.dataset.satelliteCredit,bounds:JSON.parse(credit.dataset.satelliteBounds),
    minZoom:Number(credit.dataset.satelliteMinZoom??9),
  }));
  const heatLegend=view.querySelector('[data-height-legend]');
  const naturalColors=['interpolate',['linear'],['elevation'],
    300,'#b4caa4',1200,'#becda7',1900,'#d0d1a9',2400,'#dfd1aa',3000,'#caba9b',3650,'#b9b1a3',4300,'#e1ded4',4900,'#f3f3ec'];
  // Absolute elevation in metres, not air or surface temperature.
  const thermalColors=['interpolate',['linear'],['elevation'],
    0,'#22104e',500,'#422a9e',1000,'#2254d5',1500,'#1da9dc',2000,'#24c7aa',
    2500,'#a4df52',3000,'#ffde40',3500,'#ff8b28',4000,'#e63b38',4500,'#b31c83',
    5000,'#f294d6',6000,'#fff5ed'];
  const campButtons=[...view.querySelectorAll('[data-camp-focus]')];
  const weather=view.querySelector('[data-weather]');
  const weatherFrame=view.querySelector('[data-weather-frame]');
  const weatherLayer=view.querySelector('[data-weather-layer]');
  const weatherLink=view.querySelector('[data-weather-link]');
  const tiltLite=matchMedia('(max-width: 600px)');
  const pilotAreas=['kegety','kegetyPass'];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const copy=en?{
    load:'Loading terrain, roads and place names…',
    fail:'The map could not load. You can still open a GPX file below.',
    flat:'Elevation tiles are unavailable. Roads and your GPX remain available on the flat map.',
    roadsOnly:'Road tiles are unavailable. You can still see terrain and load a GPX.',
    preview:'Relief overview within 300 km of Bishkek',
    localSatelliteError:'A local satellite image is unavailable. The global mosaic is shown in its place.',
    worldSatelliteError:'Some satellite tiles are unavailable. The terrain is shown underneath.',
    viewCopied:'Link to this view copied.',
    viewSelect:'Copy the selected link.',
    previewKegety:'Relief of Kegety Gorge and the area around Kegety Pass',
    camp:{site:'Tent site in OSM',backcountry:'Backcountry campsite in OSM',unknown:'Access, water and permission to camp are unconfirmed.',source:'OSM edit',unit:'m in OSM'},
    wayInfo:{road:'Road',trails:'Path',tracks:'Track',cycleways:'Cycleway',network:'Cycling route in OSM',mtb:'MTB route in OSM',
      surface:'Surface',access:'Cycling access in OSM',unknown:'Not listed',
      yes:'Marked as allowed; verify locally',no:'Tagged as prohibited',limited:'Limited; verify locally',source:'Open OSM relation'},
    controls:{'NavigationControl.ZoomIn':'Zoom in','NavigationControl.ZoomOut':'Zoom out',
      'NavigationControl.ResetBearing':'Reset north','FullscreenControl.Enter':'Full screen','FullscreenControl.Exit':'Exit full screen'},
  }:{
    load:'Загружаем рельеф, дороги и названия мест…',
    fail:'Карта не загрузилась. Файл GPX можно открыть ниже.',
    flat:'Плитки высот недоступны. Дороги и ваш GPX доступны на плоской карте.',
    roadsOnly:'Дороги не загрузились. Рельеф и импорт GPX доступны.',
    preview:'Рельеф в радиусе 300 км от Бишкека',
    localSatelliteError:'Локальный снимок недоступен. На его месте показана общая мозаика.',
    worldSatelliteError:'Некоторые спутниковые тайлы недоступны. Под ними показан рельеф.',
    viewCopied:'Ссылка на ракурс скопирована.',
    viewSelect:'Скопируйте выделенную ссылку.',
    previewKegety:'Рельеф ущелья и окрестностей перевала Кегеты',
    camp:{site:'Место для палатки в OSM',backcountry:'Дикая стоянка в OSM',unknown:'Доступ, вода и разрешение на ночёвку не подтверждены.',source:'Правка OSM',unit:'м по OSM'},
    wayInfo:{road:'Дорога',trails:'Тропа',tracks:'Полевой или служебный проезд',cycleways:'Велодорожка',network:'Веломаршрут в OSM',mtb:'MTB-маршрут в OSM',
      surface:'Покрытие',access:'Проезд на велосипеде в OSM',unknown:'Не указано',
      yes:'Отмечен как разрешённый; проверьте на месте',no:'Отмечен как запрещённый',limited:'Есть ограничения; проверьте на месте',source:'Открыть маршрут в OSM'},
    controls:{'NavigationControl.ZoomIn':'Приблизить','NavigationControl.ZoomOut':'Отдалить',
      'NavigationControl.ResetBearing':'Север сверху','FullscreenControl.Enter':'Во весь экран','FullscreenControl.Exit':'Выйти из полноэкранного режима'},
  };
  const rendererPath='/maplibre-gl@5.24.1/dist/maplibre-gl';
  const rendererPrimary='https://cdn.jsdelivr.net/npm';
  const rendererBackup='https://unpkg.com';
  const hashes={
    css:'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK',
    js:'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL'
  };
  const outerBounds=[[70.74,40.12],[78.40,45.63]];
  const mapBounds=[[68.5,38],[81,47.5]];
  const mapZoom=[4.6,17],maxPitch=72;
  const empty=()=>({type:'FeatureCollection',features:[]});
  const geo=(type,coordinates)=>({type:'Feature',properties:{},geometry:{type,coordinates}});
  const coll=features=>({type:'FeatureCollection',features});
  const asset=path=>new URL(path,new URL(root,document.baseURI)).href;
  const area=view.querySelector('[data-terrain-area]');
  const sharedView=new URLSearchParams(location.search);
  const areaFromUrl=sharedView.get('area');
  const styleFromUrl=sharedView.get('view');
  area.value=[...area.options].some(option=>option.value===areaFromUrl)?areaFromUrl:'overview';
  controls.value=[...controls.options].some(option=>option.value===styleFromUrl)?styleFromUrl:'relief';
  let savedCamera=readCamera(sharedView.get('camera')),savedCameraArea=area.value,savedCameraFrame='';
  const layerControls=[...view.querySelectorAll('[data-map-layer]')];
  const visibleLayerNames=layerControls.map(input=>input.dataset.mapLayer);
  const layersFromUrl=sharedView.get('layers');
  const sharedLayers=layersFromUrl?.split(',').filter(Boolean);
  const validLayers=sharedLayers?.every(name=>visibleLayerNames.includes(name));
  for(const input of layerControls){
    input.checked=validLayers?sharedLayers.includes(input.dataset.mapLayer):input.defaultChecked;
  }
  const layersFor={trails:['trails','tracks'],cycle:['cycleways','bike-route-base','bike-route','mtb-route'],
    camps:['camps-icon'],labels:['city-names','village-names','lake-names','river-names','road-numbers','street-names']};
  const inspected=['bike-route','mtb-route','cycleways','trails','tracks','roads-local','roads-main'];
  let markers=[], popup, contours=false, failedSources=new Set();
  const failedSatelliteImages=new Set();
  let worldSatelliteGap=false;
  let map, opening=false, loaded=false, run=0, track=empty(), current=null, climb=[], fitPending=false;
  const rendererFiles=new Map();
  function loadRendererFile(origin,ext,timeoutMs){
    return new Promise((resolve,reject)=>{
      const el=document.createElement(ext==='css'?'link':'script');
      const url=origin+rendererPath+'.'+ext;
      if(ext==='css'){el.rel='stylesheet';el.href=url;}
      else el.src=url;
      el.integrity=hashes[ext];el.crossOrigin='anonymous';
      const timeout=setTimeout(()=>{el.remove();reject(Error('Renderer dependency timed out'));},timeoutMs);
      el.onload=()=>{clearTimeout(timeout);resolve();};
      el.onerror=()=>{clearTimeout(timeout);el.remove();reject(Error('Renderer dependency unavailable'));};
      document.head.append(el);
    });
  }
  function dependency(ext){
    // Try only the failed file elsewhere; both hosts must serve the same pinned
    // bytes. Keep successful files if the reader retries after a partial failure.
    if(!rendererFiles.has(ext)){
      const file=loadRendererFile(rendererPrimary,ext,12000)
        .catch(error=>{
          if(!opening)throw error;
          return loadRendererFile(rendererBackup,ext,10000);
        })
        .catch(error=>{rendererFiles.delete(ext);throw error;});
      rendererFiles.set(ext,file);
    }
    return rendererFiles.get(ext);
  }
  const hintedSources=new Set();
  function preloadSources(config){
    // Start TileJSON requests while the renderer loads. Tile downloads still
    // belong to MapLibre so only the visible viewport is requested.
    for(const url of [config.base,config.elevation]){
      if(typeof url!=='string'||hintedSources.has(url))continue;
      hintedSources.add(url);
      const link=document.createElement('link');
      link.rel='preload';link.as='fetch';link.crossOrigin='anonymous';link.href=url;
      document.head.append(link);
    }
  }
  async function sourceConfig(token){
    const response=await fetch(root+'data/terrain/atlas-sources.json');
    if(!response.ok)throw Error('Map config not found');
    const config=await response.json();
    if(token===run)preloadSources(config);
    return config;
  }
  const inRange=point=>kmBetween(bishkekCenter,point)<=terrainRadiusKm+.001;
  function trackData(segments){
    const lines=[];
    for(const segment of segments){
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
  function showPoint(){
    map?.getSource('gpx-current')?.setData(current&&inRange(current)?coll([geo('Point',current)]):empty());
  }
  function showClimb(){
    map?.getSource('gpx-climb')?.setData(climb.length>1?coll([geo('LineString',climb)]):empty());
  }
  function showTrack(){
    map?.getSource('gpx')?.setData(track);
    showClimb();
    showPoint();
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
    const mainRoads=kinds('motorway','trunk','primary','secondary');
    const localRoads=kinds('tertiary','unclassified','residential','service');
    const line=(id,minzoom,filter,color,width,extra={})=>vector(id,'streets','line',
      {'line-color':color,'line-width':width,...extra},{minzoom,filter,layout:{'line-join':'round','line-cap':'round'}});
    const placeName=en?['coalesce',['get','name_en'],['get','name'],'']:['coalesce',['get','name'],''];
    const label=(id,layer,minzoom,text,size,color,extra={},filter)=>vector(id,layer,'symbol',{
      'text-color':color,'text-halo-color':'#fffdf3','text-halo-width':1.4,'text-halo-blur':.3
    },{minzoom,...(filter?{filter}:{}),layout:{
      'text-field':text,'text-font':['Arial','sans-serif'],'text-size':size,'text-padding':4,...extra
    }});
    return {
      version:8,
      sources:{
        base:{type:'vector',url:config.base},
        'cycle-net':{type:'geojson',data:asset('data/terrain/cycling-routes.geojson')},
        camps:{type:'geojson',data:asset('data/terrain/kegety-camps.geojson')},
        terrain:{type:'raster-dem',url:config.elevation,encoding:'terrarium',tileSize:512,maxzoom:12},
        relief:{type:'raster-dem',url:config.elevation,encoding:'terrarium',tileSize:512,maxzoom:12},
        boundary:{type:'geojson',data:ring()},
        gpx:{type:'geojson',data:empty()},'gpx-climb':{type:'geojson',data:empty()},'gpx-current':{type:'geojson',data:empty()}
      },
      terrain:{source:'terrain',exaggeration:1.32},
      sky:{
        'sky-color':'#92aeb7','horizon-color':'#e9e7d9','fog-color':'#dce2dc',
        'sky-horizon-blend':.45,'horizon-fog-blend':.34,'fog-ground-blend':.72
      },
      layers:[
        {id:'land',type:'background',paint:{'background-color':'#eeede1'}},
        {id:'elevation-colors',type:'color-relief',source:'relief',paint:{
          'color-relief-color':naturalColors,
          'color-relief-opacity':.96
        }},
        vector('woods','land','fill',{'fill-color':'#b8c5a4','fill-opacity':.6},{filter:kinds('forest','scrub')}),
        vector('lakes','water_polygons','fill',{'fill-color':'#79b9ca'},{filter:kinds('water','river','reservoir','basin')}),
        vector('glaciers','water_polygons','fill',{'fill-color':'#eff4f4'},{filter:kinds('glacier')}),
        {id:'slope',type:'hillshade',source:'relief',paint:{'hillshade-illumination-direction':315, 'hillshade-illumination-anchor':'map',
          'hillshade-shadow-color':'#293c41','hillshade-highlight-color':'#fff5d8','hillshade-accent-color':'#817a68',
          'hillshade-exaggeration':['interpolate',['linear'],['zoom'],5,.32,11,.53]}},
        vector('rivers','water_lines','line',{'line-color':'#4e8eaa','line-width':1.2},{minzoom:9,filter:kinds('river','canal')}),
        line('roads-main-case',8,mainRoads,'#f9f5e7',['interpolate',['linear'],['zoom'],8,1.6,14,4.6]),
        line('roads-main',7,mainRoads,'#77513c',['interpolate',['linear'],['zoom'],7,.65,14,2.4]),
        line('roads-local-case',10,localRoads,'#fff5dc',['interpolate',['linear'],['zoom'],10,1.8,15,4]),
        line('roads-local',10,localRoads,'#60402c',['interpolate',['linear'],['zoom'],10,.95,15,2.6]),
        line('tracks',10,kinds('track'),'#714c2d',['interpolate',['linear'],['zoom'],10,.85,12,2.2],{'line-dasharray':[3.7,1.8]}),
        line('trails',10,kinds('path','footway','bridleway','steps'),'#185747',['interpolate',['linear'],['zoom'],10,.75,12,1.95],{'line-dasharray':[.6,2.5]}),
        line('cycleways',10,kinds('cycleway'),'#056b87',['interpolate',['linear'],['zoom'],10,1.2,15,2.9]),
        {id:'bike-route-base',type:'line',source:'cycle-net',minzoom:7,
          paint:{'line-color':'#fff','line-width':5,'line-opacity':.82}},
        {id:'bike-route',type:'line',source:'cycle-net',minzoom:7,filter:['==',['get','route'],'bicycle'],
          paint:{'line-color':'#753782','line-width':3.1}},
        {id:'mtb-route',type:'line',source:'cycle-net',minzoom:7,filter:['==',['get','route'],'mtb'],
          paint:{'line-color':'#753782','line-width':3.1,'line-dasharray':[3,1.7]}},

        label('city-names','place_labels',5,placeName,['interpolate',['linear'],['zoom'],5,12,12,17],
          '#243c40',{'text-max-width':11},kinds('city','town')),
        label('village-names','place_labels',8.5,placeName,['interpolate',['linear'],['zoom'],9,11,14,14],
          '#283b3d',{'text-max-width':9},kinds('village','hamlet','suburb','isolated_dwelling','neighbourhood')),
        label('lake-names','water_polygons_labels',6.5,placeName,13,'#164d66',{'text-max-width':10}),
        label('river-names','water_lines_labels',11,placeName,12,'#164d66',{'symbol-placement':'line','symbol-spacing':320}),
        label('road-numbers','street_labels',8.5,['coalesce',['get','ref'],''],11,'#614334',
          {'symbol-placement':'line','symbol-spacing':290},mainRoads),
        label('street-names','street_labels',12.5,placeName,11,'#4c3b30',
          {'symbol-placement':'line','symbol-spacing':240},localRoads),

        {id:'camps-icon',type:'symbol',source:'camps',minzoom:10.7,layout:{
          'text-field':'▲','text-font':['Arial','sans-serif'],'text-size':20,
          'text-allow-overlap':false,'text-padding':6
        },paint:{'text-color':'#285c46','text-halo-color':'#fffaf0','text-halo-width':2}},
        {id:'coverage',type:'line',source:'boundary',paint:{'line-color':'#19444d','line-width':1.8,'line-dasharray':[5,3]}},
        {id:'gpx-border',type:'line',source:'gpx',paint:{'line-color':'#fff','line-width':6}},
        {id:'gpx-line',type:'line',source:'gpx',paint:{'line-color':'#bb432d','line-width':3.3}},
        {id:'gpx-climb',type:'line',source:'gpx-climb',paint:{'line-color':'#ee492e','line-width':6}},
        {id:'gpx-point',type:'circle',source:'gpx-current',paint:{'circle-color':'#bb432d','circle-stroke-color':'white','circle-stroke-width':2,'circle-radius':5}}
      ]
    };
  }
  function applyLayers(){
    if(!loaded)return;
    for(const input of layerControls){
      for(const id of layersFor[input.dataset.mapLayer])map.setLayoutProperty(id,'visibility',input.checked?'visible':'none');
    }
    popup?.remove();popup=null;
  }
  function showCamp(feature){
    const props=feature.properties||{};
    popup?.remove();
    const box=document.createElement('div');
    box.className='terrain-way-info';
    const heading=document.createElement('strong');
    heading.textContent=props.mappedName||(props.backcountry?copy.camp.backcountry:copy.camp.site);
    const message=document.createElement('p');
    message.textContent=copy.camp.unknown;
    const source=document.createElement('a');
    source.href='https://www.openstreetmap.org/node/'+feature.id;
    source.textContent=copy.camp.source+' '+props.updated;
    box.append(heading,message);
    if(Number.isFinite(props.elevation)){
      const elevation=document.createElement('p');
      elevation.textContent=props.elevation.toLocaleString(en?'en':'ru')+' '+copy.camp.unit;
      box.append(elevation);
    }
    box.append(source);
    popup=new maplibregl.Popup({maxWidth:'265px'}).setLngLat(feature.geometry.coordinates).setDOMContent(box).addTo(map);
  }
  function inspectWay(event){
    const p=event.point;
    const tapArea=[[p.x-12,p.y-12],[p.x+12,p.y+12]];
    const camp=map.queryRenderedFeatures(tapArea,{layers:['camps-icon']})[0];
    if(camp){showCamp(camp);return;}
    const matches=map.queryRenderedFeatures(tapArea,{layers:inspected});
    const feature=inspected.map(id=>matches.find(f=>f.layer.id===id)).find(Boolean);
    popup?.remove();popup=null;
    if(!feature)return;
    const props=feature.properties||{}, id=feature.layer.id, dictionary=copy.wayInfo;
    const type=dictionary[id==='bike-route'?'network':id==='mtb-route'?'mtb':id.startsWith('roads-')?'road':id];
    const name=(en?props.name_en||props['name:en']:props.name_ru||props['name:ru'])||props.name||props.ref;
    const box=document.createElement('div');box.className='terrain-way-info';
    const title=document.createElement('strong');
    title.textContent=name?name+' · '+type:type;box.append(title);
    const add=(line)=>{const row=document.createElement('p');row.textContent=line;box.append(row);};
    if(id==='bike-route'||id==='mtb-route'){
      if(Number.isSafeInteger(props.osm_id)&&props.osm_id>0){
        const row=document.createElement('p'),link=document.createElement('a');
        link.href='https://www.openstreetmap.org/relation/'+props.osm_id;
        link.target='_blank';link.rel='noopener';link.textContent=dictionary.source;row.append(link);box.append(row);
      }
    }else{
      const names=en?{asphalt:'Asphalt',paved:'Paved',unpaved:'Unpaved',gravel:'Gravel',compacted:'Compacted',ground:'Ground',dirt:'Dirt',concrete:'Concrete',sand:'Sand',earth:'Earth',grass:'Grass'}:
        {asphalt:'Асфальт',paved:'Твёрдое',unpaved:'Без твёрдого покрытия',gravel:'Гравий',compacted:'Укатанный грунт или щебень',ground:'Грунт',dirt:'Земля',concrete:'Бетон',sand:'Песок',earth:'Земля',grass:'Трава'};
      add(dictionary.surface+': '+(props.surface?(names[props.surface]||props.surface):dictionary.unknown));
      add(dictionary.access+': '+(Object.hasOwn(dictionary,props.bicycle)&&['yes','no','limited'].includes(props.bicycle)?dictionary[props.bicycle]:dictionary.unknown));
    }
    popup=new maplibregl.Popup({maxWidth:'265px'}).setLngLat(event.lngLat).setDOMContent(box).addTo(map);
  }
  layerControls.forEach(input=>input.addEventListener('change',()=>{applyLayers();syncViewUrl();}));
  function showOverview(first=false){
    map.fitBounds(outerBounds,{padding:24,duration:first||reduce.matches?0:680,pitch:first?43:map.getPitch(),bearing:0});
  }
  function setState(state,text=''){
    panel.dataset.state=state;
    container.setAttribute('aria-busy',String(state==='loading'));
    retry.hidden=!['error','degraded'].includes(state);
    actions.hidden=state==='loading'||state==='error';
    flight.disabled=!loaded||!map?.getTerrain();
    if(shareView)shareView.disabled=!loaded;
    for(const button of campButtons)button.disabled=!loaded;
    info.textContent=text;
    view.dispatchEvent(new CustomEvent('terrain-atlas-state',{detail:state}));
  }
  function updatePilot(){
    const local=pilotAreas.includes(area.value);
    pilot.hidden=!local;
    controls.hidden=false;
    controls.querySelector('option[value="heights"]').disabled=!local;
    if(!local&&controls.value==='heights')controls.value='relief';
    preview.src=asset('data/terrain/atlas/'+(local?'kegety':'overview')+'.webp');
    preview.alt=local?copy.previewKegety:copy.preview;
    preview.classList.toggle('is-kegety',local);
    syncViewUrl();
    if(loaded)updateSurface();
  }
  function updateSatelliteImages(){
    if(!loaded)return;
    const photo=controls.value==='satellite';
    worldCredit.hidden=!photo;
    const before='rivers';
    // The global mosaic remains below the local scenes and fills their edges.
    if(photo&&!map.getSource('satellite-world')){
      map.addSource('satellite-world',{type:'raster',tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],tileSize:256,maxzoom:14});
      map.addLayer({id:'satellite-world',type:'raster',source:'satellite-world',paint:{'raster-fade-duration':0}},before);
    }
    if(map.getLayer('satellite-world'))map.setLayoutProperty('satellite-world','visibility',photo?'visible':'none');
    const viewport=map.getBounds();
    let localGap=false;
    for(const {id,credit,minZoom,bounds:[west,south,east,north]} of satelliteImages){
      const inView=photo&&map.getZoom()>=minZoom&&viewport.getWest()<=east&&viewport.getEast()>=west&&
        viewport.getSouth()<=north&&viewport.getNorth()>=south;
      const failed=failedSatelliteImages.has(id);
      const visible=inView&&!failed;
      credit.hidden=!visible;
      localGap||=inView&&failed;
      if(visible&&!map.getSource(id)){
        map.addSource(id,{type:'image',url:asset('data/terrain/atlas/'+id+'.webp'),
          coordinates:[[west,north],[east,north],[east,south],[west,south]]});
        map.addLayer({id,type:'raster',source:id,
          paint:{'raster-fade-duration':0,'raster-brightness-min':.04,'raster-brightness-max':.98}},before);
      }
      if(map.getLayer(id))map.setLayoutProperty(id,'visibility',visible?'visible':'none');
    }
    const status=photo&&(worldSatelliteGap?copy.worldSatelliteError:localGap&&copy.localSatelliteError);
    satelliteStatus.textContent=status||'';
    satelliteStatus.hidden=!status;
  }
  function updateSurface(){
    if(!loaded)return;
    const thermal=controls.value==='thermal'&&!failedSources.has('elevation');
    heatLegend.hidden=!thermal;
    map.setPaintProperty('elevation-colors','color-relief-color',thermal?thermalColors:naturalColors);
    map.setPaintProperty('woods','fill-opacity',thermal?0:.6);
    map.setPaintProperty('glaciers','fill-opacity',thermal?0:1);
    map.setPaintProperty('slope','hillshade-exaggeration',thermal?.22:['interpolate',['linear'],['zoom'],5,.32,11,.53]);
    updateSatelliteImages();
    updateContours(pilotAreas.includes(area.value)&&['heights','thermal'].includes(controls.value));
  }
  function updateContours(show){
    if(!loaded)return;
    if(show&&!contours){
      map.addSource('kegety-contours',{type:'geojson',data:asset('data/terrain/atlas/kegety-contours.geojson')});
      map.addLayer({id:'kegety-contours',type:'line',source:'kegety-contours',minzoom:10,paint:{
        'line-color':'#715334',
        'line-opacity':['interpolate',['linear'],['zoom'],10,['case',['get','major'],.48,0],12.2,['case',['get','major'],.62,.4]],
        'line-width':['case',['get','major'],1.35,.75]
      }},'rivers');
      map.addLayer({id:'kegety-heights',type:'symbol',source:'kegety-contours',minzoom:11,filter:['==',['get','major'],true],layout:{
        'symbol-placement':'line','symbol-spacing':440,'text-field':['concat',['to-string',['get','metres']],en?' m':' м'],
        'text-font':['Arial','sans-serif'],'text-size':11,'text-padding':5
      },paint:{'text-color':'#513a27','text-halo-color':'#fff5dc','text-halo-width':1.3}},'city-names');
      contours=true;
    }
    if(contours)for(const id of ['kegety-contours','kegety-heights'])map.setLayoutProperty(id,'visibility',show?'visible':'none');
  }
  function sourceFailure(event){
    if(!event.sourceId)return;
    if(loaded&&satelliteImages.some(image=>image.id===event.sourceId)){
      const id=event.sourceId;
      failedSatelliteImages.add(id);
      if(map.getLayer(id))map.removeLayer(id);
      if(map.getSource(id))map.removeSource(id);
      updateSatelliteImages();
      return;
    }
    if(event.sourceId==='satellite-world'){
      worldSatelliteGap=true;
      updateSatelliteImages();
      return;
    }
    if(event.sourceId==='base')failedSources.add('roads');
    if(event.sourceId==='terrain'||event.sourceId==='relief')failedSources.add('elevation');
    if(loaded&&failedSources.size)degrade();
  }
  function degrade(){
    const flat=failedSources.has('elevation');
    if(flat){
      heatLegend.hidden=true;
      controls.querySelector('option[value="thermal"]').disabled=true;
      if(controls.value==='thermal'){controls.value='relief';updateSurface();syncViewUrl();}
    }
    if(flat&&map.getTerrain()){
      map.setTerrain(null);
      for(const id of ['slope','elevation-colors'])map.setLayoutProperty(id,'visibility','none');
      map.setPitch(0);
      tilt.disabled=true;
    }
    if(failedSources.size===2){fail();return;}
    setState('degraded',flat?copy.flat:copy.roadsOnly);
  }
  function fail(){
    run++;loaded=false;opening=false;contours=false;failedSources=new Set();
    failedSatelliteImages.clear();worldSatelliteGap=false;
    heatLegend.hidden=true;
    controls.querySelector('option[value="thermal"]').disabled=false;
    tilt.disabled=false;
    popup?.remove();popup=null;
    markers.forEach(m=>m.remove());markers=[];
    map?.remove();map=null;
    view.classList.remove('atlas-active');
    setState('error',copy.fail);
  }
  function camera(point,zoom){
    map?.easeTo({center:point,zoom,pitch:map.getPitch(),duration:reduce.matches?0:650});
  }
  function open(){
    if(opening||loaded)return;
    opening=true;
    const token=++run;
    setState('loading',copy.load);
    const timer=setTimeout(()=>{if(token===run&&!loaded)fail();},36000);
    (async()=>{
      try{
        const [config]=await Promise.all([
          sourceConfig(token),
          Promise.all([dependency('js'),dependency('css')])
        ]);
        if(token!==run)return;
        map=new maplibregl.Map({
          container,style:style(config),center:bishkekCenter,zoom:6.4,pitch:43,
          maxBounds:mapBounds,minZoom:mapZoom[0],maxZoom:mapZoom[1],maxPitch,locale:copy.controls,
          pixelRatio:Math.min(window.devicePixelRatio || 1,matchMedia('(pointer: coarse)').matches?1.5:2),
          dragRotate:true,canvasContextAttributes:{antialias:false,powerPreference:'low-power'},
          attributionControl:false,renderWorldCopies:false
        });
        tilt.setAttribute('aria-pressed','true');
        map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'top-right');
        if(document.fullscreenEnabled)map.addControl(new maplibregl.FullscreenControl({container:panel}),'top-right');
        map.addControl(new maplibregl.ScaleControl({maxWidth:85,unit:'metric'}),'bottom-left');
        map.scrollZoom.disable();
        // Allow interaction once the style is ready. A single slow tile should
        // neither delay the GPX controls nor leave the live map behind a scrim.
        map.once('style.load',()=>{
          if(token!==run)return;
          clearTimeout(timer);loaded=true;opening=false;
          setState('ready');
          const id=Object.hasOwn(terrainPlaces,area.value)?area.value:'overview';
          view.classList.add('atlas-active');map.resize();
          if(savedCamera){
            const [lon,lat,zoom,pitch,bearing]=savedCamera;
            map.jumpTo({center:[lon,lat],zoom,pitch,bearing});
          }else showArea(id,true);
          showTrack();applyLayers();updatePilot();
          if(failedSources.size)degrade();
          if(!loaded)return;
          if(savedCamera)savedCameraFrame=currentCamera().join(',');
          map.on('moveend',()=>{
            if(savedCamera&&currentCamera().join(',')!==savedCameraFrame){
              savedCamera=null;
              syncViewUrl();
            }
            updateSatelliteImages();
          });
          if(fitPending)fitTrack();
          map.on('click',inspectWay);
          for(const [id,preset] of Object.entries(terrainPlaces)){
            if(!preset.label)continue;
            const label=document.createElement('span');
            label.className='terrain-atlas-pin';
            label.textContent=preset.label[en?1:0]+(id==='kegetyPass'?(en?' · ≈3,780 m':' · ≈3 780 м'):'');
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
        });
        map.on('error',event=>{
          if(token!==run)return;
          sourceFailure(event);
        });
        map.on('pitchend',()=>tilt.setAttribute('aria-pressed',String(map.getPitch()>0)));
        map.getCanvas().addEventListener('webglcontextlost',()=>{if(token===run)fail();});
      }catch{clearTimeout(timer);if(token===run)fail();}
    })();
  }
  function showWeather(usePreset=false){
    const point=loaded&&!usePreset?map.getCenter().toArray():terrainPlaces[area.value]?.center||bishkekCenter;
    const [lon,lat]=point.map(value=>value.toFixed(4));
    const zoom=loaded&&!usePreset?Math.min(11,Math.max(7,Math.round(map.getZoom()))):pilotAreas.includes(area.value)?10:8;
    const overlay=weatherLayer.value==='satellite'?'satellite':'clouds';
    const params=new URLSearchParams({type:'map',location:'coordinates',zoom,overlay,level:'surface',lat,lon});
    const next='https://embed.windy.com/embed.html?'+params.toString();
    if(weatherFrame.src!==next)weatherFrame.src=next;
    weatherFrame.hidden=false;
    weatherLink.href='https://www.windy.com/?'+[overlay,lat,lon,zoom].join(',');
  }
  weather.addEventListener('toggle',()=>{if(weather.open&&!weatherFrame.getAttribute('src'))showWeather();});
  weatherLayer.addEventListener('change',()=>showWeather());
  view.querySelector('[data-weather-refresh]').addEventListener('click',()=>showWeather());
  view.querySelector('[data-weather-open]').addEventListener('click',()=>{weather.open=true;showWeather();});

  retry.addEventListener('click',()=>{
    if(loaded)fail();
    open();
  });
  controls.addEventListener('change',()=>{
    worldSatelliteGap=false;
    syncViewUrl();
    updateSurface();
  });
  for(const button of campButtons){
    button.addEventListener('click',async()=>{
      if(!loaded)return;
      const currentMap=map;
      const data=await currentMap.getSource('camps').getData().catch(()=>null);
      if(!data||!loaded||currentMap!==map)return;
      const site=data.features.find(feature=>String(feature.id)===button.dataset.campFocus);
      if(!site)return;
      const layer=layerControls.find(input=>input.dataset.mapLayer==='camps');
      layer.checked=true;
      applyLayers();
      area.value='kegety';
      updatePilot();
      map.easeTo({center:site.geometry.coordinates,zoom:13,duration:reduce.matches?0:620});
      showCamp(site);
      panel.scrollIntoView({block:'center',behavior:'instant'});
    });
  }
  function bringMapIntoView(){
    panel.scrollIntoView({block:'center',behavior:'instant'});
    map?.getCanvas().focus({preventScroll:true});
  }
  view.querySelector('[data-kegety-focus]').addEventListener('click',()=>{
    area.value='kegetyPass';updatePilot();
    if(loaded){bringMapIntoView();showArea(area.value);}
  });
  flight.addEventListener('click',()=>{
    if(!loaded||!map.getTerrain())return;
    bringMapIntoView();
    area.value='kegetyPass';updatePilot();
    const target={center:terrainPlaces.kegetyPass.center,zoom:12.4,bearing:-23,pitch:tiltLite.matches?43:60};
    if(reduce.matches)map.jumpTo(target);
    else map.flyTo({...target,duration:2300,curve:1.2});
  });
  tilt.addEventListener('click',()=>map?.easeTo({pitch:map.getPitch()>0?0:46,duration:reduce.matches?0:430}));
  function fitTrack(){
    if(!loaded){fitPending=true;return;}
    fitPending=false;
    const points=track.features.flatMap(f=>f.geometry.coordinates);
    if(!points.length)return;
    const bounds=new maplibregl.LngLatBounds(points[0],points[0]);points.forEach(p=>bounds.extend(p));
    map.fitBounds(bounds,{padding:55,maxZoom:14,duration:reduce.matches?0:700});
  }
  fit.addEventListener('click',fitTrack);
  view.addEventListener('terrain-fit-track',fitTrack);
  // Cache clipped GPX geometry on import. Profiling a point only moves
  // the marker; the renderer does not rebuild either route line.
  view.addEventListener('terrain-track',event=>{
    track=trackData(event.detail);current=null;climb=[];showTrack();fit.disabled=!track.features.length;
    if(!track.features.length)fitPending=false;
  });
  view.addEventListener('terrain-climb',event=>{
    climb=event.detail;showClimb();
    if(loaded&&climb.length>1){
      const bounds=new maplibregl.LngLatBounds(climb[0],climb[0]);climb.forEach(p=>bounds.extend(p));
      map.fitBounds(bounds,{padding:48,maxZoom:14,duration:reduce.matches?0:600});
    }
  });
  view.addEventListener('terrain-profile-point',event=>{current=event.detail;showPoint();});
  function showArea(id,first=false){
    area.value=id;
    if(id==='overview'){showOverview(first);return;}
    const preset=terrainPlaces[id],bounds=preset?.atlasBounds||preset?.bounds;
    const flat=failedSources.has('elevation');
    const angle=flat?0:tiltLite.matches?41:56;
    if(id==='kegetyPass'){
      map.easeTo({center:preset.center,zoom:12.4,pitch:angle,bearing:-23,duration:first||reduce.matches?0:650});
      return;
    }
    if(bounds){
      const [w,s,e,n]=bounds;
      map.fitBounds([[w,s],[e,n]],{padding:22,maxZoom:13,duration:first||reduce.matches?0:650,
        ...(id==='kegety'?{pitch:angle,bearing:-23}:{})});
    }else if(preset?.center){
      if(first)map.jumpTo({center:preset.center,zoom:preset.zoom});
      else camera(preset.center,preset.zoom);
    }
  }
  function readCamera(raw){
    const fields=raw?.split(',');
    if(fields?.length!==5||fields.some(field=>!field.trim()))return null;
    const limits=[[mapBounds[0][0],mapBounds[1][0]],[mapBounds[0][1],mapBounds[1][1]],
      mapZoom,[0,maxPitch],[-180,180]];
    const values=fields.map(Number);
    return values.every((value,index)=>Number.isFinite(value)&&value>=limits[index][0]&&value<=limits[index][1])?values:null;
  }
  function currentCamera(){
    const {lng,lat}=map.getCenter();
    return [lng,lat,map.getZoom(),map.getPitch(),map.getBearing()].map((value,index)=>
      Number(value.toFixed([5,5,3,1,1][index])));
  }
  function syncViewUrl(){
    const url=new URL(location.href);
    if(area.value==='overview')url.searchParams.delete('area');
    else url.searchParams.set('area',area.value);
    if(controls.value==='relief')url.searchParams.delete('view');
    else url.searchParams.set('view',controls.value);
    if(layerControls.some(input=>input.checked!==input.defaultChecked)){
      url.searchParams.set('layers',layerControls.filter(input=>input.checked).map(input=>input.dataset.mapLayer).join(','));
    }else url.searchParams.delete('layers');
    if(savedCameraArea!==area.value)savedCamera=null;
    if(savedCamera)url.searchParams.set('camera',savedCamera.join(','));
    else url.searchParams.delete('camera');
    if(url.href!==location.href)history.replaceState(history.state,'',url);
    const language=document.querySelector('.language-link');
    if(language){
      const destination=new URL(language.href);
      destination.search=url.search;destination.hash=url.hash;language.href=destination.href;
    }
  }
  shareView?.addEventListener('click',async()=>{
    if(!loaded)return;
    savedCamera=currentCamera();
    savedCameraArea=area.value;
    savedCameraFrame=savedCamera.join(',');
    syncViewUrl();
    const link=location.href;
    shareUrl.hidden=true;
    try{
      await navigator.clipboard.writeText(link);
      shareStatus.textContent=copy.viewCopied;
    }catch{
      shareUrl.value=link;
      shareUrl.hidden=false;
      shareUrl.focus();shareUrl.select();
      shareStatus.textContent=copy.viewSelect;
    }
  });
  area.addEventListener('change',()=>{updatePilot();if(loaded)showArea(area.value);if(weather.open)showWeather(true);});
  window.addEventListener('hashchange',syncViewUrl);
  updatePilot();
  if(weather.open)showWeather(true);
  // The lightweight entry can avoid loading the renderer entirely.
  view.addEventListener('terrain-mode-change',event=>{
    syncViewUrl();
    if(event.detail!=='atlas')return;
    if(loaded)map.resize();
    else open();
  });
  if(view.dataset.mapMode!=='lite')open();
})();
