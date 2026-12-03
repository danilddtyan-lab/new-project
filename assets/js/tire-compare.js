'use strict';

(function () {
  // ETRTO: width and bead-seat diameter, not the outside diameter.
  function readSize(value) {
    const result=String(value).trim().match(/^(\d{2,3})\s*[-\u2010-\u2014\u2212]\s*(\d{3})$/u);
    if(!result) return null;
    const [,w,d]=result, width=Number(w), bsd=Number(d);
    return width>=10&&width<=200&&bsd>=100&&bsd<=900?{width,bsd}:null;
  }
  function optionalNumber(value,min,max) {
    const text=String(value).trim();
    if(!text) return null;
    if(!/^\d{1,4}(?:[,.]\d{1,2})?$/.test(text)) return NaN;
    const number=Number(text.replace(',','.'));
    return number>=min&&number<=max?number:NaN;
  }
  function compare(values) {
    const a=readSize(values.current), b=readSize(values.next);
    if(!a||!b) return {error:'size'};
    for(const [key,item] of [['current',a],['next',b]]) {
      const w=optionalNumber(values[key+'Width']??'',10,200);
      const d=optionalNumber(values[key+'Diameter']??'',item.bsd+.01,item.bsd+450);
      if(Number.isNaN(w)||Number.isNaN(d)) return {error:'measure'};
      item.measuredWidth=w!==null;item.measuredDiameter=d!==null;
      item.width=w??item.width;
      item.diameter=d??item.bsd+2*item.width;
      item.sectionHeight=(item.diameter-item.bsd)/2;
    }
    const side=optionalNumber(values.sideGap??'',0,150), top=optionalNumber(values.topGap??'',0,150);
    if(Number.isNaN(side)||Number.isNaN(top)) return {error:'measure'};
    const widthDelta=b.width-a.width, diameterDelta=b.diameter-a.diameter;
    const sameBsd=a.bsd===b.bsd;
    // Don't mix estimated with measured sizes for the frame/fork calculation.
    const clearance={
      side:sameBsd&&side!==null&&a.measuredWidth&&b.measuredWidth?side-widthDelta/2:null,
      top:sameBsd&&top!==null&&a.measuredDiameter&&b.measuredDiameter?top-diameterDelta/2:null,
    };
    return {a,b,widthDelta,diameterDelta,sameBsd,clearance,clearanceRequested:side!==null||top!==null};
  }

  if(typeof module==='object'&&module.exports) module.exports={readSize,compare};
  if(typeof document==='undefined') return;
  const root=document.querySelector('[data-tyre-lab]');
  if(!root)return;
  const lang=document.documentElement.lang==='en'?'en':'ru';
  const en=lang==='en';
  const copy=en?{
    size:'Enter both ETRTO sizes, for example 45-622.',
    measure:'Check the measurements. Outer diameter must be larger than bead-seat diameter.',
    mismatch:'Different bead-seat diameters: these tyres do not fit the same rim.',
    delta:'Change with the new tyre',width:'width',diameter:'outer diameter',unit:'mm',
    estimated:'At least one dimension is estimated.',
    estimate:'Estimated remaining clearance',side:'side',top:'above the tread',
    need:'To estimate clearance, compare the same bead-seat diameter and enter both corresponding measurements.',
    tight:'The estimate leaves no clearance at one or more points.',
  }:{
    size:'Введи обе маркировки ETRTO, например 45-622.',
    measure:'Проверь замеры. Наружный диаметр должен быть больше посадочного.',
    mismatch:'Посадочные диаметры разные: эти покрышки не подходят к одному ободу.',
    delta:'С новой покрышкой',width:'ширина',diameter:'наружный диаметр',unit:'мм',
    estimated:'Как минимум один размер рассчитан приблизительно.',
    estimate:'Примерный оставшийся зазор',side:'сбоку',top:'над протектором',
    need:'Для оценки зазора нужен одинаковый посадочный диаметр и оба соответствующих фактических замера.',
    tight:'По оценке в одной или нескольких точках зазора не остаётся.',
  };
  const form=root.querySelector('[data-tyre-form]');
  const error=root.querySelector('[data-tyre-error]'), result=root.querySelector('[data-tyre-result]');
  const summary=root.querySelector('[data-tyre-summary]'), gap=root.querySelector('[data-tyre-clearance]');
  const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  const signed=value=>(value>0?'+':'')+fmt.format(value)+' '+copy.unit;
  function attr(selector,values) {
    const node=root.querySelector(selector);
    for(const [name,value] of Object.entries(values))node.setAttribute(name,String(value));
  }
  function render() {
    const data=compare(Object.fromEntries(new FormData(form)));
    const message=copy[data.error]||'';
    error.hidden=!message;error.textContent=message;
    result.hidden=!!message;
    if(message)return;
    const {a,b,widthDelta,diameterDelta,sameBsd,clearance,clearanceRequested}=data;
    const sideScale=185/Math.max(a.diameter,b.diameter);
    const crossScale=Math.min(215/Math.max(a.width,b.width),155/Math.max(a.sectionHeight,b.sectionHeight));
    for(const [key,tyre] of [['a',a],['b',b]]) {
      attr('[data-tyre-'+key+'-bsd]',{r:tyre.bsd*sideScale/2});
      attr('[data-tyre-'+key+'-outer]',{r:tyre.diameter*sideScale/2});
      const ry=tyre.sectionHeight*crossScale/2;
      attr('[data-tyre-'+key+'-cross]',{cy:186-ry,ry,rx:tyre.width*crossScale/2});
    }
    const measured=[a,b].every(tyre=>tyre.measuredWidth&&tyre.measuredDiameter);
    summary.textContent=copy.delta+': '+copy.width+' '+signed(widthDelta)+', '+
      copy.diameter+' '+signed(diameterDelta)+'. '+(!measured?copy.estimated+' ':'')+(!sameBsd?copy.mismatch:'');
    const estimates=Object.entries(clearance).filter(([,v])=>v!==null);
    gap.hidden=!clearanceRequested;
    gap.textContent=estimates.length?copy.estimate+': '+estimates
      .map(([key,value])=>copy[key]+' '+fmt.format(value)+' '+copy.unit).join(', ')+'. '+
      (estimates.some(([,v])=>v<=0)?copy.tight:''):copy.need;
  }
  // Keep values when changing language within this tab, without putting
  // measurements in the URL or sharing them with other tabs or the server.
  const storageKey='veloburo:tire-compare:v1';
  const fields=[...form.querySelectorAll('input[name]')];
  const details=form.querySelector('details');
  try {
    const saved=JSON.parse(sessionStorage.getItem(storageKey));
    if(saved?.values) {
      for(const field of fields) {
        const value=saved.values[field.name];
        if(typeof value==='string'&&value.length<=field.maxLength) field.value=value;
      }
      details.open=saved.expanded===true;
    }
  } catch { /* Private browsing may block storage; comparison remains usable. */ }
  function remember() {
    try {
      const values=Object.fromEntries(fields.map(field=>[field.name,field.value]));
      sessionStorage.setItem(storageKey,JSON.stringify({values,expanded:details.open}));
    } catch { /* Keep the form functional if storage disappears. */ }
  }
  details.addEventListener('toggle',remember);
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('input',()=>{render();remember();});
  form.hidden=false;render();
})();
