'use strict';
(() => {
  const panel=document.querySelector('[data-weekend-profile]');
  if(!panel)return;
  const file=panel.querySelector('input'), svg=panel.querySelector('svg');
  const status=panel.querySelector('[data-preview-status]'), play=panel.querySelector('[data-profile-play]');
  const motion=matchMedia('(prefers-reduced-motion: reduce)'), ns='http://www.w3.org/2000/svg';
  const en=document.documentElement.lang==='en';
  let runs=[], dot=null, animation=0, request=0;
  panel.hidden=false;
  const element=(tag,attrs)=>{
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  };
  function parse(xml){
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.documentElement.localName!=='gpx'||doc.querySelector('parsererror'))return [];
    const result=[];
    let distance=0;
    for(const segment of [...doc.getElementsByTagNameNS('*','trkseg'),...doc.getElementsByTagNameNS('*','rte')]){
      let last=null, series=[];
      const finish=()=>{if(series.length>1&&series.at(-1).km>series[0].km)result.push(series);series=[];};
      for(const row of segment.children){
        if(!['trkpt','rtept'].includes(row.localName))continue;
        const lon=row.getAttribute('lon'), lat=row.getAttribute('lat');
        if(!lon?.trim()||!lat?.trim()||!Number.isFinite(+lon)||!Number.isFinite(+lat)||Math.abs(+lon)>180||Math.abs(+lat)>90){finish();last=null;continue;}
        const point=[+lon,+lat], height=[...row.children].find(n=>n.localName==='ele')?.textContent?.trim();
        if(last)distance+=kmBetween(last,point);
        last=point;
        if(!height||!Number.isFinite(+height)||+height< -500||+height>10000){finish();continue;}
        series.push({km:distance,height:+height});
      }
      finish();
    }
    return result;
  }
  function stop(){cancelAnimationFrame(animation);animation=0;dot?.setAttribute('visibility','hidden');}
  function render(gpx){
    const values=gpx.flat();let low=Infinity,high=-Infinity;
    for(const point of values){low=Math.min(low,point.height);high=Math.max(high,point.height);}
    const end=values.at(-1).km, start=values[0].km, length=end-start;
    const spread=Math.max(high-low,10);
    runs=gpx.map(line=>line.map(p=>[12+616*(p.km-start)/length,148-130*(p.height-low)/spread]));
    svg.replaceChildren(...runs.map(line=>element('polyline',{points:line.map(p=>p.join(',')).join(' ')})));
    dot=element('circle',{r:5,visibility:'hidden'});svg.append(dot);
    svg.removeAttribute('hidden');play.hidden=motion.matches;
    const n=x=>Math.round(x).toLocaleString(en?'en':'ru');
    svg.setAttribute('aria-label',panel.dataset.title+': '+n(low)+'–'+n(high)+' '+(en?'m':'м'));
    status.textContent=(en?'Recorded elevations: ':'Высоты из файла: ')+n(low)+'–'+n(high)+' '+(en?'m':'м');
  }
  file.addEventListener('change',async()=>{
    const token=++request;
    stop();svg.setAttribute('hidden','');play.hidden=true;status.textContent='';
    const chosen=file.files[0];if(!chosen)return;
    try{
      if(chosen.size>3_000_000)throw Error('Large GPX');
      const result=parse(await chosen.text());
      if(token!==request)return;
      if(!result.length)throw Error('No recorded profile');
      render(result);
    }catch{if(token===request)status.textContent=panel.dataset.bad;}
  });
  play.addEventListener('click',()=>{
    if(motion.matches||!runs.length)return;
    stop();
    let lineIndex=0, pointIndex=1, begin;
    function frame(time){
      begin??=time;
      const elapsed=Math.min(1,(time-begin)/2700), x=12+elapsed*616;
      while(lineIndex<runs.length-1&&x>runs[lineIndex].at(-1)[0]){lineIndex++;pointIndex=1;}
      const line=runs[lineIndex];
      if(x<line[0][0])dot.setAttribute('visibility','hidden');
      else{
        while(pointIndex<line.length-1&&x>line[pointIndex][0])pointIndex++;
        const a=line[pointIndex-1],b=line[pointIndex], fraction=(x-a[0])/Math.max(.0000001,b[0]-a[0]);
        dot.setAttribute('cx',x);dot.setAttribute('cy',a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,fraction)));
        dot.setAttribute('visibility','visible');
      }
      if(elapsed<1)animation=requestAnimationFrame(frame);else animation=0;
    }
    animation=requestAnimationFrame(frame);
  });
  motion.addEventListener('change',()=>{stop();play.hidden=svg.hasAttribute('hidden')||motion.matches;});
  panel.addEventListener('toggle',()=>{if(!panel.open)stop();});
})();
