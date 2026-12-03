'use strict';
(() => {
  const view = document.querySelector('[data-terrain-map]');
  if (!view) return;
  const status = view.querySelector('[data-terrain-status]');
  const reportBox = view.querySelector('.elevation-results');
  const chart = view.querySelector('.elevation-chart');
  const climbList=view.querySelector('[data-climb-list]');
  const climbMessage=view.querySelector('[data-climb-message]');
  const coverage = view.querySelector('[data-profile-coverage]');
  const range = view.querySelector('[data-profile-point]');
  const file = view.querySelector('[data-general-gpx]');
  const presetFile=view.querySelector('[data-preset-file]'), presetStatus=view.querySelector('[data-gpx-preset-status]');
  const presets=[...view.querySelectorAll('[data-gpx-preset]')], presetReplace=view.querySelector('[data-gpx-replace]');
  const localTracks=new Map();
  const maxFileBytes=5_000_000;
  let activePreset=null,wantedPreset=null,fileRequest=0;
  const language = document.documentElement.lang === 'en' ? 'en' : 'ru';
  const t = language === 'en' ? {
    km:'km', m:'m', coverage:'Elevation coverage', current:'At',
    reading:'Calculating the profile…',
    recorded:'Elevations are from the GPX file. Gaps are left blank.',
    estimate:'Elevation is estimated from the terrain model. Short bumps and tunnels may differ.',
    outside:'The GPX lies outside the 300 km elevation coverage.',
    noHeights:'The GPX file opened. Elevation data was unavailable.',
    noClimbs:'No sustained climbs meet the thresholds on the covered part of this track.',
    badTrack:'Could not open the GPX. Choose a track file up to 5 MB.',
    presetShown:'GPX selected.', presetHidden:'GPX track hidden.',
    wrongKegety:'This file does not reach Kegety Gorge or the pass.',
    wrongCorridor:'This file must reach both Kegety Pass and the Song-Kul area.',
  } : {
    km:'км', m:'м', coverage:'Покрытие высотами', current:'На отметке',
    reading:'Считаем профиль…',
    recorded:'Высоты из GPX. Пропуски не заполняются.',
    estimate:'Высоты рассчитаны по модели рельефа. Короткие перегибы и тоннели могут отличаться.',
    outside:'Трек за пределами покрытия высот в радиусе 300 км.',
    noHeights:'Файл GPX открыт. Данные высот не загрузились.',
    noClimbs:'На покрытой части трека нет подъёмов, которые проходят эти пороги.',
    badTrack:'Не удалось открыть GPX. Выберите файл трека до 5 МБ.',
    presetShown:'Трек GPX выбран.', presetHidden:'Трек GPX скрыт.',
    wrongKegety:'В этом файле нет линии у ущелья или перевала Кегеты.',
    wrongCorridor:'В файле нужны участки у перевала Кегеты и у Сон-Куля.',
  };
  let sampler, profileRequest = 0;
  let track = [], selection, profile, profilePoints = [], picked = -1;
  const heightData = () => sampler || (sampler = makeLocalElevation(view.dataset.root));
  const remoteTerrain = TerrainTiles.remote();
  const report = text => { status.textContent = text; };
  const cap = (x,min,max) => Math.min(max,Math.max(min,x));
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
        if (active) chooseProfile(profilePoints.indexOf(climb.start));
        else profileChart();
      });
    }
  }
  async function updateProfile() {
    const token=++profileRequest;
    selection=null;picked=-1;profile=null;profilePoints=[];reportBox.hidden=true;report(t.reading);
    const samples=routeSamples(track);
    const inRange=samples.segments.flat().filter(x=>x.inside);
    if(!inRange.length){report(t.outside);return;}
    try{
      const recorded=elevationSummary(recordedElevationSegments(track));
      const useRecorded=recorded.covered>0;
      if(useRecorded){
        profile={...recorded,total:samples.total};
      }else{
        const measures=await profileHeights(inRange.map(p=>p.point));
        if(token!==profileRequest)return;
        inRange.forEach((p,i)=>{p.elevation=measures[i];});
        profile={...elevationSummary(samples.segments),total:samples.total};
      }
      if(profile.covered<=0){report(t.noHeights);return;}
      for(const [name,value] of Object.entries({distance:kmText(profile.total),ascent:'+'+mText(profile.gain),descent:'−'+mText(profile.loss)}))
        reportBox.querySelector('[data-profile-stat="'+name+'"]').textContent=value;
      coverage.textContent=t.coverage+': '+kmText(profile.covered)+' / '+kmText(profile.total)+'. '+(useRecorded?t.recorded:t.estimate);
      range.textContent='';profilePoints=profile.sections.flat();renderClimbs();reportBox.hidden=false;
      profileChart();report('');
    }catch{if(token===profileRequest)report(t.noHeights);}
  }
  function chooseProfile(index){
    if(!profilePoints.length)return;
    picked=cap(index,0,profilePoints.length-1);selection=profilePoints[picked];
    view.dispatchEvent(new CustomEvent('terrain-profile-point',{detail:selection.point}));
    range.textContent=t.current+' '+kmText(selection.km)+' · '+mText(selection.elevation);
    profileChart();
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
    return groups.flatMap(group=>{
      const segments=[];
      let coords=[];
      const finishSegment=()=>{
        if(coords.length>1) segments.push(coords);
        coords=[];
      };
      const points=[...group.children].filter(n=>n.localName==='trkpt'||n.localName==='rtept').map(point=>{
        const lat=point.getAttribute('lat'),lon=point.getAttribute('lon');
        if(!lat?.trim()||!lon?.trim()||!Number.isFinite(+lat)||!Number.isFinite(+lon)||Math.abs(+lat)>90||Math.abs(+lon)>180) return null;
        const raw=[...point.children].find(node=>node.localName==='ele')?.textContent.trim();
        const elevation=raw && Number.isFinite(Number(raw)) && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) ? Number(raw) : null;
        return [+lon,+lat,elevation];
      });
      const stride=Math.max(1,Math.ceil(points.length/6000));
      // A broken coordinate ends the line before thinning. Preserve the valid
      // points on each side of breaks and of missing elevation data.
      for (let n=0;n<points.length;n++) {
        const point=points[n];
        if(!point){finishSegment();continue;}
        const before=points[n-1],after=points[n+1],hasHeight=Number.isFinite(point[2]);
        const boundary=!before||!after||Number.isFinite(before[2])!==hasHeight||Number.isFinite(after[2])!==hasHeight;
        if(n%stride===0||boundary) coords.push(point);
      }
      finishSegment();
      return segments;
    });
  }

  chart.addEventListener('pointerdown',chartPointer);
  chart.addEventListener('pointermove',event=>{if(event.pointerType==='mouse') chartPointer(event);});
  chart.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();chooseProfile(picked+(event.key==='ArrowRight'?1:-1));
  });
  function presetState(key){
    activePreset=key;
    for(const button of presets)button.setAttribute('aria-pressed',String(button.dataset.gpxPreset===key));
    presetReplace.hidden=!key;
  }
  function applyTrack(segments,key){
    presetState(key);track=segments;
    view.dispatchEvent(new CustomEvent('terrain-track',{detail:segments.map(segment=>segment.map(point=>point.slice(0,2)))}));
    if(key){
      presetStatus.textContent=t.presetShown;
    }else presetStatus.textContent='';
    view.dispatchEvent(new CustomEvent('terrain-fit-track'));
    void updateProfile();
  }
  function hideTrack(){
    fileRequest++;profileRequest++;
    track=[];profile=null;profilePoints=[];selection=null;picked=-1;file.value='';
    presetState(null);reportBox.hidden=true;
    view.dispatchEvent(new CustomEvent('terrain-track',{detail:[]}));
    presetStatus.textContent=t.presetHidden;
    report('');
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
      if(chosen.size>maxFileBytes)throw Error('Large GPX');
      const segments=readSegments(await chosen.text());
      if(token!==fileRequest)return;
      if(!segments.length)throw Error('Invalid GPX');
      if(!presetValid(key,segments)){
        presetStatus.textContent=key==='kegety'?t.wrongKegety:t.wrongCorridor;return;
      }
      localTracks.set(key,segments);applyTrack(segments,key);
    }catch{if(token===fileRequest)presetStatus.textContent=t.badTrack;}
  });
  file.addEventListener('change',async()=>{
    const chosen=file.files[0],token=++fileRequest;
    if(!chosen)return;
    try{
      if(chosen.size>maxFileBytes)throw Error('Large GPX');
      const segments=readSegments(await chosen.text());
      if(token!==fileRequest)return;
      if(!segments.length)throw Error('Invalid GPX');
      applyTrack(segments,null);
    }catch{if(token===fileRequest)report(t.badTrack);}
  });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(profileChart).observe(chart);
  } else {
    window.addEventListener('resize', profileChart);
  }
})();
