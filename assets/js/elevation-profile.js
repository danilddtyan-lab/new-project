'use strict';
const terrainRadiusKm = 300;
const bishkekCenter = [74.5698, 42.8746];
function kmBetween(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((b[1]-a[1])*rad/2)**2 + Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;
  return 6371.0088*2*Math.asin(Math.min(1,Math.sqrt(h)));
}
function routeSamples(track) {
  const distances = track.map(segment => {
    const marks = [0];
    for(let i=1;i<segment.length;i++) marks.push(marks.at(-1)+kmBetween(segment[i-1],segment[i]));
    return marks;
  });
  const total = distances.reduce((n,marks)=>n+marks.at(-1),0);
  const step = Math.max(.13,total/4200);
  let offset=0;
  const segments=track.map((segment,j)=>{
    const marks=distances[j], length=marks.at(-1);
    const samples=[];
    let i=1;
    for(let pos=0,done=false;!done;pos+=step){
      if(pos>=length){pos=length;done=true;}
      while(i<marks.length-1&&marks[i]<pos)i++;
      const ratio=(pos-marks[i-1])/Math.max(.0000001,marks[i]-marks[i-1]);
      const a=segment[i-1],b=segment[i];
      const point=a.slice(0,2).map((v,k)=>v+(b[k]-v)*ratio);
      const hasGpx=Number.isFinite(a[2])&&Number.isFinite(b[2]);
      samples.push({point,km:offset+pos,inside:kmBetween(bishkekCenter,point)<=terrainRadiusKm+.001,
        gpx:hasGpx?a[2]+(b[2]-a[2])*ratio:null});
    }
    offset+=length;
    return samples;
  });
  return {segments,total};
}
// Keep recorded gaps explicitly, including those shorter than the terrain sampling step.
function recordedElevationSegments(track) {
  let km=0;
  return track.map(segment=>segment.map((point,i)=>{
    if(i)km+=kmBetween(segment[i-1],point);
    return {point:point.slice(0,2),km,elevation:Number.isFinite(point[2])&&
      kmBetween(bishkekCenter,point)<=terrainRadiusKm+.001?point[2]:null};
  }));
}
function elevationGain(values,band=5) {
  if(values.length<2)return 0;
  const f=values.map((_,i)=>{
    const items=values.slice(Math.max(0,i-1),i+2).sort((a,b)=>a-b);
    return i===0||i===values.length-1?values[i]:items[1];
  });
  let state=0,extreme=f[0],start=f[0],up=0;
  for(const value of f.slice(1)){
    if(state===0) {
      if(value-extreme>=band){state=1;start=extreme;extreme=value;}
      else if(value<extreme)extreme=value;
    } else if(value>=extreme) extreme=value;
    else if(extreme-value>=band){up+=extreme-start;state=0;extreme=value;}
  }
  return up+(state===1?extreme-start:0);
}
function elevationSummary(segments) {
  let gain=0,loss=0,covered=0,low=Infinity,high=-Infinity;
  const sections=[];
  for(const s of segments){
    let run=[];
    const finish=()=>{
      if(!run.length)return;
      sections.push(run);
      if(run.length>1){
        covered+=run.at(-1).km-run[0].km;
        gain+=elevationGain(run.map(x=>x.elevation));
        loss+=elevationGain(run.map(x=>-x.elevation));
      }
      run=[];
    };
    for(const p of s){
      if(!Number.isFinite(p.elevation)){finish();continue;}
      low=Math.min(low,p.elevation);high=Math.max(high,p.elevation);
      run.push(p);
    }
    finish();
  }
  return {gain,loss,covered,low,high,sections};
}
// Estimate sustained climbs within each contiguous covered section.
function cyclingClimbs(sections) {
  const climbs=[];
  for(const section of sections){
    if(section.length<3)continue;
    const heights=section.map((p,i)=>{
      if(i===0||i===section.length-1)return p.elevation;
      return [section[i-1].elevation,p.elevation,section[i+1].elevation].sort((a,b)=>a-b)[1];
    });
    let foot=0, peak=0;
    function record(){
      const start=section[foot],end=section[peak],length=end.km-start.km,gain=heights[peak]-heights[foot];
      const grade=length>0?gain/(10*length):0;
      if(length>=.5&&gain>=30&&grade>=3)
        climbs.push({start,end,length,gain,grade,points:section.slice(foot,peak+1).map(p=>p.point)});
    }
    for(let i=1;i<section.length;i++){
      if(heights[i]>=heights[peak]+1){peak=i;continue;}
      if(heights[peak]-heights[i]>=15||section[i].km-section[peak].km>=.4){
        record();foot=peak=i;
      }else if(heights[i]<=heights[foot]){
        foot=peak=i;
      }
    }
    record();
  }
  return climbs;
}

function makeLocalElevation(root) {
  const index = fetch(root+'data/terrain/bishkek-detail/metadata.json').then(r=>{
    if(!r.ok)throw Error('Terrain index unavailable');return r.json();
  });
  const tiles=new Map();
  async function getTile(meta,row,col) {
    const key=row+':'+col;
    if(!tiles.has(key)){
      const relative=meta.tilePath.replace('{row}',String(row)).replace('{col}',String(col));
      tiles.set(key,fetch(root+'data/terrain/bishkek-detail/'+relative).then(async res=>{
        if(!res.ok)throw Error('Terrain tile unavailable');
        const img=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'});
        const c=document.createElement('canvas');c.width=meta.tileSize;c.height=meta.tileSize;
        if(img.width!==c.width||img.height!==c.height){img.close();throw Error('Unexpected terrain tile shape');}
        const ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(img,0,0);img.close();
        const rgba=ctx.getImageData(0,0,c.width,c.height).data;
        const sample=new Uint16Array(c.width*c.height);
        for(let i=0;i<sample.length;i++)sample[i]=rgba[i*4]*256+rgba[i*4+1];
        return sample;
      }).catch(err=>{tiles.delete(key);throw err;}));
    }
    return tiles.get(key);
  }
  async function profile(points) {
    const m=await index;
    const [west,south,east,north]=m.bounds;
    const coordinates=points.map(([lon,lat])=>{
      if(lon<west||lon>east||lat<south||lat>north)return null;
      return [(lon-west)/(east-west)*(m.width-1),(north-lat)/(north-south)*(m.height-1)];
    });
    const t=m.tileSize, required=new Set(), resolved=new Map();
    function key(x,y){return Math.floor(y/t)+':'+Math.floor(x/t);}
    for(const xy of coordinates){
      if(!xy)continue;
      for(const x of [Math.floor(xy[0]),Math.ceil(xy[0])])
        for(const y of [Math.floor(xy[1]),Math.ceil(xy[1])])required.add(key(x,y));
    }
    const keys=[...required];
    for(let i=0;i<keys.length;i+=6)await Promise.all(keys.slice(i,i+6).map(async k=>{
      const [r,c]=k.split(':').map(Number);
      resolved.set(k,await getTile(m,r,c));
    }));
    const at=(x,y)=>resolved.get(key(x,y))[(y%t)*t+x%t];
    return coordinates.map(xy=>{
      if(!xy)return null;
      const [x,y]=xy, x1=Math.floor(x),x2=Math.ceil(x),y1=Math.floor(y),y2=Math.ceil(y);
      const dx=x-x1,dy=y-y1;
      return (at(x1,y1)*(1-dx)+at(x2,y1)*dx)*(1-dy)+(at(x1,y2)*(1-dx)+at(x2,y2)*dx)*dy;
    });
  }
  return {profile};
}

// Keep the route and labels in a separate canvas. Moving the selected point
// does not walk the elevation samples or resize the visible canvas again.
const elevationChartBase = new WeakMap();
function plotElevation(canvas, sections, dimensions, km, chosen, suffix) {
  const scale=Math.min(devicePixelRatio||1,1.5);
  const w=Math.round(canvas.clientWidth*scale), h=Math.round(canvas.clientHeight*scale);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  if(w<80||h<80)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const low=Math.floor(dimensions.low/50)*50;
  const high=Math.max(low+50,Math.ceil(dimensions.high/50)*50);
  const left=55,right=w-12,top=16,bottom=h-30;
  const x=d=>left+(right-left)*d/Math.max(km,.1), y=z=>bottom-(bottom-top)*(z-low)/(high-low);
  const climb=dimensions.activeClimb;
  const labels=[suffix.locale,suffix.m,suffix.km];
  let base=elevationChartBase.get(canvas);
  if(!base || base.w!==w || base.h!==h || base.sections!==sections ||
     base.km!==km || base.low!==low || base.high!==high || base.climb!==climb ||
     labels.some((label,i)=>label!==base.labels[i])){
    const layer=base?.layer || canvas.ownerDocument.createElement('canvas');
    layer.width=w;
    layer.height=h;
    const background=layer.getContext('2d');
    if(background){
      drawElevationBase(background,{w,h,left,right,top,bottom,x,y,low,high,km,climb,sections,suffix});
      base={layer,w,h,sections,km,low,high,climb,labels};
      elevationChartBase.set(canvas,base);
    }else{
      // Keep the chart usable where a second canvas context is unavailable.
      base=null;
      elevationChartBase.delete(canvas);
    }
  }
  if(base)ctx.drawImage(base.layer,0,0);
  else drawElevationBase(ctx,{w,h,left,right,top,bottom,x,y,low,high,km,climb,sections,suffix});
  if(chosen){ctx.beginPath();ctx.arc(x(chosen.km),y(chosen.elevation),5,0,Math.PI*2);ctx.fillStyle='#aa4b30';ctx.fill();}
}

// Draw static axes, the optional climb band and each continuous GPX section.
function drawElevationBase(ctx,{w,h,left,right,top,bottom,x,y,low,high,km,climb,sections,suffix}){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.font='12px system-ui';ctx.fillStyle='#405364';ctx.strokeStyle='#cdd8df';
  for(let i=0;i<=4;i++){
    const z=low+(high-low)*i/4, line=y(z);
    ctx.beginPath();ctx.moveTo(left,line);ctx.lineTo(right,line);ctx.stroke();
    ctx.fillText(Math.round(z)+' '+suffix.m,3,line+4);
    const dist=km*i/4;ctx.textAlign=i===4?'right':'left';
    ctx.fillText(dist.toLocaleString(suffix.locale,{maximumFractionDigits:1})+(i===4?' '+suffix.km:''),x(dist),h-8);
    ctx.textAlign='left';
  }
  if(climb){
    const {start,end}=climb;
    ctx.fillStyle='#ffedda';ctx.fillRect(x(start.km),top,x(end.km)-x(start.km),bottom-top);
  }
  for(const s of sections){
    if(s.length<2)continue;
    ctx.beginPath();ctx.moveTo(x(s[0].km),bottom);
    for(const p of s)ctx.lineTo(x(p.km),y(p.elevation));
    ctx.lineTo(x(s.at(-1).km),bottom);ctx.closePath();ctx.fillStyle='#d8eee5';ctx.fill();
    ctx.beginPath();ctx.moveTo(x(s[0].km),y(s[0].elevation));
    for(const p of s.slice(1))ctx.lineTo(x(p.km),y(p.elevation));
    ctx.strokeStyle='#156856';ctx.lineWidth=2.4;ctx.stroke();
  }
}
if(typeof module!=='undefined')module.exports={kmBetween,routeSamples,elevationGain,elevationSummary,cyclingClimbs,recordedElevationSegments,plotElevation};
