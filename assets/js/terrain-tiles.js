'use strict';
// Tile sample positions are in Web Mercator; decode raw Terrarium RGB values.
const TerrainTiles = (() => {
  const size=512;
  function pixel(lon,lat,z){
    const w=size*2**z;
    return [(lon+180)/360*w-.5,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*w-.5];
  }
  function remote() {
    const cache=new Map();
    function tile(z,row,col){
      const key=z+'/'+col+'/'+row;
      if(cache.has(key)){
        const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;
      }
      const result=(async()=>{
        const res=await fetch('https://tiles.mapterhorn.com/'+key+'.webp',{
          credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)
        });
        if(!res.ok)throw Error('Regional terrain tile unavailable');
        const image=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'});
        const c=document.createElement('canvas');c.width=c.height=size;
        if(image.width!==size||image.height!==size){image.close();throw Error('Wrong terrain tile dimensions');}
        const ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(image,0,0);image.close();
        const raw=ctx.getImageData(0,0,size,size).data;
        const values=new Float32Array(size*size);
        for(let i=0;i<values.length;i++)values[i]=raw[4*i]*256+raw[4*i+1]+raw[4*i+2]/256-32768;
        return values;
      })().catch(()=>{if(cache.get(key)===result)cache.delete(key);return null;});
      cache.set(key,result);
      if(cache.size>24)cache.delete(cache.keys().next().value);
      return result;
    }
    async function profile(points,z=9){
      const xy=points.map(([lon,lat])=>pixel(lon,lat,z));
      const key=(x,y)=>Math.floor(y/size)+':'+Math.floor(x/size);
      const groups=new Map();
      for(let i=0;i<xy.length;i++){
        const [x,y]=xy[i], a=Math.floor(x),b=Math.floor(y);
        for(const [u,v] of [[a,b],[a+1,b],[a,b+1],[a+1,b+1]]){
          const k=key(u,v);
          if(!groups.has(k))groups.set(k,new Set());
          groups.get(k).add(i);
        }
      }
      const values=new Array(xy.length).fill(0), bad=new Set(), keys=[...groups.keys()];
      for(let i=0;i<keys.length;i+=6)await Promise.all(keys.slice(i,i+6).map(async k=>{
        const [row,col]=k.split(':').map(Number), heights=await tile(z,row,col);
        for(const j of groups.get(k)){
          if(!heights){bad.add(j);continue;}
          const [x,y]=xy[j], a=Math.floor(x),b=Math.floor(y), f=x-a,g=y-b;
          for(const [u,v,w] of [[a,b,(1-f)*(1-g)],[a+1,b,f*(1-g)],[a,b+1,(1-f)*g],[a+1,b+1,f*g]]){
            if(key(u,v)===k)values[j]+=w*heights[(v-row*size)*size+u-col*size];
          }
        }
      }));
      return values.map((value,i)=>bad.has(i)?null:value);
    }
    return {profile};
  }
  return {pixel,remote};
})();
if(typeof module!=='undefined')module.exports=TerrainTiles;
