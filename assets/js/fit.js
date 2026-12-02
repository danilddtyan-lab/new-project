'use strict';

const get = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const byId = new Map(frames.map(frame => [frame.id,frame]));
const frameSpec = frame => frameDetails[frame.id]?.spec || frame.url;
const fitRoot = document.body.dataset.root || './';
const readyBikes = fetch(fitRoot+'data/fit-bikes.json',{cache:'no-cache'}).then(response => {
  if (!response.ok) throw Error('Bike data unavailable');
  return response.json();
}).then(data => Array.isArray(data.models) ? data : null).catch(() => null);
const fmtKg = x => x.toLocaleString(fitLang,{maximumFractionDigits:1});
let fitRequest = 0;

// Explain each displayed fit and count why the remaining models were filtered out.
function readyBikeResults(data, input) {
  if (!data) return '<p>'+fitT('dataUnavailable')+'</p>';
  const tally = {task:0, size:0, 'size-unknown':0, overload:0, tire:0, 'tire-unknown':0};
  const good = [], partial = [];
  for (const model of data.models) {
    const fit = assessBike(model, input);
    if (Object.hasOwn(tally, fit.status)) tally[fit.status]++;
    if (!fit.sizes) continue;
    const label = escapeHtml([model.brand,model.name,model.year].filter(Boolean).join(' '));
    const sizes = fit.sizes.map(s => escapeHtml(s.label)+' ('+
      escapeHtml(fitT('sizeRange',{min:s.min,max:s.max}))+')').join(' / ');
    let detail = fitT('loadUnknown');
    const limit = fit.limit ? fmtKg(fit.limit.kg) : '';
    const general = fit.limit?.general ? fitT('generalManual') : '';
    if (fit.status === 'load-checked') {
      detail = fitT(fit.limit.basis==='system'?'systemChecked':'payloadChecked', {total:fmtKg(fit.totalKg),limit,general});
    } else if (fit.status === 'load-incomplete') {
      const next = fit.limit.basis === 'system'
        ? {both:'systemIncomplete',bike:'systemNeedsBike',cargo:'systemNeedsCargo'}[fit.need]
        : 'payloadIncomplete';
      detail = fitT(next, {limit,general});
    } else if (fit.limit?.basis === 'unspecified') {
      detail = fitT('advertisedWeight', {limit});
    } else if (fit.status === 'rider-checked') {
      detail = fitT('riderChecked',{rider:fmtKg(input.weight),limit});
    }
    if (model.clearanceMm) detail += fitT('roadClearance', {width:model.clearanceMm});
    const link = (href, text) => '<a href="'+escapeHtml(href)+'">'+text+'</a>';
    const row = '<li><strong>'+link(model.source,label)+'</strong> · '+fitT('size')+' '+sizes+'<br>'+escapeHtml(detail)+
      '<br><span class="fit-sources">'+link(model.sizeSource,fitT('sizeSource'))+(model.limit?.source?' · '+link(model.limit.source,fitT('loadSource')):'')+'</span></li>';
    (fit.status === 'load-checked' ? good : partial).push(row);
  }
  const exclusions = [['task','excludedTask'],['size','excludedSize'],['size-unknown','excludedSizeUnknown'],['overload','excludedLoad'],['tire','excludedTire'],['tire-unknown','excludedTireUnknown']]
    .filter(([status]) => tally[status])
    .map(([status,key]) => fitT(key, {count:tally[status]}));
  return (good.length?'<h4>'+fitT('verified')+'</h4><ul class="fit-matches">'+good.join('')+'</ul>':'')+
    (partial.length?'<h4>'+fitT('partial')+'</h4><ul class="fit-matches">'+partial.join('')+'</ul>':'')+
    (!good.length&&!partial.length?'<p>'+fitT('noMatch')+'</p>':'')+
    (exclusions.length?'<p class="fit-notice">'+fitT('excluded',{why:exclusions.join(' · ')})+'</p>':'');
}


const configurations = {
  road: {
    gearExample:'Shimano GRX RX820 2×12', tireExample:'Schwalbe Marathon Almotion',
    title:'Туринг для асфальта', models:['Seaboard/CX01','SHULZ/The Lightning','Poseidon/X','Canyon/Grizl AL'],
    gears:'Начните с 2×. Кассета с лёгкой передачей пригодится на подъёмах с багажом.',
    tires:'Гладкие или полуслики. Ориентир для новой сборки — 35–42 мм при подходящем клиренсе.'
  },
  roadpacking: {
    gearExample:'Shimano GRX RX820 2×12', tireExample:'Schwalbe Marathon Almotion',
    title:'Дорожный байкпакинг с багажом', models:['SHULZ/The Lightning','State Bicycle Co./4130 All-Road','Seaboard/CX01','Fairlight/Secan'],
    gears:'Для длинных перегонов и подъёмов с грузом рассмотрите 2×. Подберите лёгкую нижнюю передачу под крутизну маршрута.',
    tires:'Туристические полуслики с защитой от проколов. Ориентир — 38–45 мм с запасом под крылья, если они нужны.'
  },
  gravel: {
    gearExample:'Shimano GRX RX820 1×12', tireExample:'Schwalbe G-One Bite',
    title:'Гравийник для смешанных дорог', models:['Twitter/G2 MAX','Seaboard/GR02','SPCycle/G028'],
    gears:'1× с широким диапазоном для грунта или 2×, если много асфальта и важны небольшие шаги между передачами.',
    tires:'Мелкий центральный протектор и боковые грунтозацепы. Ориентир — 40–50 мм.'
  },
  rough: {
    gearExample:'Shimano Deore M6100 1×12', tireExample:'Schwalbe Nobby Nic',
    title:'Хардтейл для камней и троп', models:['State Bicycle Co./4130 Trail','TanTan Seraph/FM529','Marin/Pine Mountain'],
    gears:'MTB 1× с широкой кассетой. При выборе звезды учитывайте крутизну подъёмов и вес багажа.',
    tires:'Выраженные грунтозацепы. Ориентир — 2,25–2,6″, в пределах допусков рамы и вилки.'
  },
  sand: {
    gearExample:'Shimano Deore M6100, если совместим с кареткой и чейнлайном', tireExample:'Schwalbe Jumbo Jim',
    title:'Фэтбайк для рыхлого покрытия', models:['Trek/Farley','Salsa/Mukluk','Surly/Wednesday'],
    gears:'MTB 1× с лёгкими передачами. Подберите систему под ширину каретки и чейнлайн фэтбайка.',
    tires:'Объёмные покрышки около 4–5″, если рама, вилка и обода рассчитаны на такой размер.'
  }
};

function recommend(input) {
  const route = fitEnglish ? {...configurations[input.surface],...fitConfigurationsEn[input.surface]} : configurations[input.surface];
  const height = Number(input.height);
  const weight = Number(input.weight);
  const luggage = Number(input.luggage);
  const match = {
    road:['road','gravel'],roadpacking:['road','gravel'],gravel:['gravel','rough'],rough:['rough','sand'],sand:['sand']
  }[input.surface].includes(input.bike);
  const reuse = fitT(input.bike === 'none' ? 'reuseNone' : match ? 'reuseMatch' : 'reuseOther');
  return {route,height,weight,luggage,reuse};
}
const bikeFitForm = get('fit-form');
for (const preset of fitPresets) {
  const button = document.createElement('button');
  button.className = 'outline';
  button.type = 'button';
  const presetTitle = fitEnglish ? fitPresetNamesEn[preset.values.style] : preset.title;
  button.textContent = presetTitle;
  button.addEventListener('click', () => {
    for (const [key,value] of Object.entries(preset.values)) bikeFitForm.elements[key].value = value;
    bikeFitForm.elements.surface.dispatchEvent(new Event('change'));
    get('preset-status').textContent = fitT('applied',{title:presetTitle});
    if (bikeFitForm.checkValidity()) bikeFitForm.requestSubmit();
  });
  get('fit-presets').append(button);
}
bikeFitForm.addEventListener('submit',async event => {
  event.preventDefault();
  const input = Object.fromEntries(new FormData(event.currentTarget));
  const {route,height,weight,luggage,reuse} = recommend(input);
  const result = get('fit-result');
  const id = ++fitRequest;
  const data = await readyBikes;
  if (id !== fitRequest) return;
  const bikeInput = {height,weight,luggage:input.luggage===''?null:luggage,
    bikeWeight:input.bikeWeight===''?null:Number(input.bikeWeight),tire:Number(input.tire),style:input.style,surface:input.surface};
  const completeBikes = readyBikeResults(data,bikeInput);
  const routeExample = selectedRouteExample || kyrgyzRoutes[input.surface];
  const candidates = input.surface === 'gravel' ? [...new Set([...route.models, ...Object.keys(frameSpecs).filter(id => byId.get(id)?.t === 'G')])] : route.models;
  const models = candidates.filter(id => {
    const spec = frameSpecs[id];
    if (!byId.has(id)) return false;
    const sizeMatches = !spec?.sizes || spec.sizes.some(([min,max]) => height >= min && height <= max);
    return sizeMatches && (!input.tire || (spec?.clearanceMm ?? 0) >= Number(input.tire))
      && (!input.budget || (spec?.kitUsd ?? Infinity) <= Number(input.budget)*(input.budgetCurrency === 'KGS' ? 1/priceRates.USD : 1));
  }).map(id => {
    const frame = byId.get(id);
    const spec = frameSpecs[id];
    const size = spec?.sizes?.find(([min,max]) => height >= min && height <= max);
    const facts = [size ? fitT('sizeMatch',{size:size[2]}) : fitT('sizeUnknown'),
      spec?.clearanceMm && fitT('clearance',{width:spec.clearanceMm}),
      spec?.kitUsd && fitT('price',{value:dualPrice([spec.kitUsd],'USD')})].filter(Boolean);
    return '<li><a href="'+escapeHtml(spec?.source || frameSpec(frame))+'">'+escapeHtml(frame.brand+' '+frame.model)+'</a>'+ (facts.length ? ' · '+facts.join(' · ') : '') +'</li>';
  }).join('') || '<li>'+fitT('noFrames')+'</li>';
  const distanceTip = Number(input.distance) >= 100 ? fitT('distanceTip') : '';
  const inseamTip = input.inseam ? fitT('inseamTip',{value:Number(input.inseam)}) : '';
  const load = input.luggage === '' ? fitT('riderLoad',{value:weight.toLocaleString(fitLang)}) :
    fitT('cargoLoad',{value:fmtKg(weight+luggage)});
  const guidance = (fitEnglish ? fitGuidanceEn : fitGuidance)[input.style];
  result.innerHTML = `<h3>${route.title}</h3>
    <section class="fit-complete-bikes" aria-labelledby="complete-bikes-title">
      <h3 id="complete-bikes-title">${fitT('ready')}</h3>
      <p class="fit-notice">${fitT('warning')}</p>
      ${completeBikes}
    </section>
    <p>${input.model.trim() ? fitT('currentBike')+escapeHtml(input.model.trim())+'. ' : ''}${reuse}</p>
    <div class="result-grid">
      <article><h3>${fitT('frame')}</h3><p>${fitT('frameChecks')}</p><details><summary>${fitT('frameList')}</summary><p>${fitT('frameWarning')}</p><ul>${models}</ul></details></article>
      <article><h3>${fitT('drivetrain')}</h3><p>${route.gears} ${fitT('drivetrainChecks')}</p><p class="example">${fitT('example')}${route.gearExample}.</p></article>
      <article><h3>${fitT('tires')}</h3><p>${route.tires} ${fitT('tiresChecks')}</p><p class="example">${fitT('example')}${route.tireExample}.</p></article>
    </div>
    <p>${[guidance,distanceTip,inseamTip].filter(Boolean).join(" ")}</p>
    <p><a href="${fitRoot}fit-guide.html">${fitT('fitGuide')}</a> ·
    <a href="./field-notes/frames.html">${fitT('frameFieldNote')}</a> · <a href="./field-notes/bags.html">${fitT('bagFieldNote')}</a></p>
    <p><a href="${fitRoot}catalog.html">${fitT('compare')}</a> · <a href="${fitRoot}gear.html#tires">${fitT('tireCatalog')}</a> · <a href="${fitRoot}gear.html#bags">${fitT('bagCatalog')}</a></p>
    <p class="result-route"><strong>${fitT('exampleRoute')}</strong> <a href="${routeExample.url}">${routeExample.title}</a></p>
    <p><strong>${fitT('loadTitle')}</strong> ${load} ${fitT('loadChecks')}</p>`;
  result.hidden = false;
  result.focus();
});
