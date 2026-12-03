'use strict';

const get = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const normalize = value => value.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const byId = new Map(frames.map(frame => [frame.id, frame]));
const frameLocale = frameEnglish?'en-GB':'ru';
const collator = new Intl.Collator(frameLocale);
const pageSize = 15;
const plurals = new Intl.PluralRules(frameLocale);
const wordForm = (count, one, few, many) => ({one, few, many})[plurals.select(count)] || many;
const frameMaterials = frameEnglish ? englishFrameMaterials : material;
const frameTerrain = frameEnglish ? englishFrameTerrain : terrain;
const frameRegions = frameEnglish ? englishFrameRegions : regionNames;
const frameProse = value => frameEnglish ? englishFrameProse[value] || value : value;
const frameName = value => frameEnglish ? englishFrameNames[value] || value : value;
const frameTitle = frame => frameName(frame.brand)+' '+frameName(frame.model);
const frameDate = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'});
const frameWords = frameEnglish ? {
  model:['model','models','models'], brand:['brand','brands','brands'], all:'All frames',
  missing:'No data', grams:'g', mm:'mm', front:'Front', rear:'Rear',
  clearance:mm=>`Up to ${mm} mm, overall clearance`, count:(shown,total)=>`Showing ${shown} of ${total}`,
  groups:{CN:'Chinese brands',EU:'European brands',RU:'Russian brands',OTHER:'Other brands'},
  weight:'Frame weight', tyre:'700C tyre clearance', checked:'Checked on', priceBasis:'Manufacturer price', rate:'exchange rate',
  archived:'Archived manufacturer price', save:'Save', add:'Compare', selected:'Selected',
  details:'Details', maker:'Manufacturer', noMatch:'No frames match. Try changing the filters.',
  compare:'Frames selected', compareOne:'Add one more frame to compare.', compareLimit:'Limit: 3 frames. Remove one before adding another.', property:'Specification', material:'Material', use:'Use',
  region:'Brand region', elsewhere:'Other regions', website:'Website',
} : {
  model:['модель','модели','моделей'], brand:['бренд','бренда','брендов'], all:'Все рамы',
  missing:'Нет данных', grams:'г', mm:'мм', front:'Спереди', rear:'Сзади',
  clearance:mm=>`До ${mm} мм, общий допуск`, count:(shown,total)=>`Показано ${shown} из ${total}`,
  groups:{CN:'Китайские бренды',EU:'Европейские бренды',RU:'Российские бренды',OTHER:'Другие бренды'},
  weight:'Вес рамы', tyre:'Покрышка 700C', checked:'Сверено', priceBasis:'цена производителя', rate:'курс на',
  archived:'архивная цена производителя', save:'В избранное', add:'Сравнить', selected:'В сравнении',
  details:'Подробнее', maker:'Производитель', noMatch:'Подходящих рам нет. Смените фильтры.',
  compare:'Рам для сравнения', compareOne:'Добавьте ещё одну раму, чтобы сравнить.', compareLimit:'Лимит: 3 рамы. Уберите одну из выбранных, чтобы добавить другую.', property:'Параметр', material:'Материал', use:'Назначение',
  region:'Регион бренда', elsewhere:'Другие регионы', website:'Сайт',
};
const catalogDate = date => frameEnglish ? frameDate.format(new Date(date+'T00:00:00Z')) : date.split('-').reverse().join('.');
const rateDate = frameEnglish ? catalogDate(priceRates.date.split('.').reverse().join('-')) : priceRates.date;
let limit = pageSize;
let activeTerrain = '';
let activeCollection = '';
let savedOnly = false;
let saved = new Set();
try {
  const stored = JSON.parse(localStorage.getItem('veloburo.saved') || '[]');
  if (Array.isArray(stored)) saved = new Set(stored.filter(id => byId.has(id)));
} catch {}
const compared = new Set();
const collectionButtons = [...document.querySelectorAll('[data-collection]')];
const catalogPriority = new Map(Object.keys(frameDetails).filter(id => frameDetails[id].pick).map((id,index) => [id,index]));
let availableFramePhotos = new Set();
const frameSpec = frame => (frame.brand === 'Mondince' && framePhotos.get(frame.id)?.spec) || frameSpecs[frame.id]?.source || frameDetails[frame.id]?.spec || framePhotos.get(frame.id)?.spec || frame.url;
const catalogQuery = new URLSearchParams(location.search);
const catalogLanguageLink = document.querySelector('.language-link');
if (catalogLanguageLink) {
  const alternate = new URL(catalogLanguageLink.href);
  alternate.search = location.search;
  function syncCatalogLanguageLink() {
    alternate.hash = location.hash;
    catalogLanguageLink.href = alternate.href;
  }
  syncCatalogLanguageLink();
  window.addEventListener('hashchange',syncCatalogLanguageLink);
}

get('photos-only').checked = catalogQuery.has('photos');
get('total').textContent = frames.length;
get('brand-total').textContent = brands.length;
get('model-label').textContent = wordForm(frames.length,...frameWords.model);
get('brand-label').textContent = wordForm(brands.length,...frameWords.brand);
for (const [key, label] of Object.entries(frameMaterials)) get('material').add(new Option(label,key));
for (const brand of brands.map(item=>item[0]).sort((a,b)=>collator.compare(frameName(a),frameName(b)))) {
  get('brand').add(new Option(frameName(brand),brand));
}
const requestedBrand = catalogQuery.get('brand');
const brandOption = brands.find(([brand])=>brand===requestedBrand || frameName(brand)===requestedBrand);
if (brandOption) get('brand').value = brandOption[0];
get('tabs').innerHTML = Object.entries({'':frameWords.all,...frameTerrain}).map(([key,label]) =>
  '<button type="button" data-terrain="'+key+'">'+label+'</button>').join('');

function frameWeight(spec) {
  if (!spec?.weightG) return frameWords.missing;
  const tolerance = spec.toleranceG ? ' ± '+spec.toleranceG : '';
  return spec.weightG+tolerance+' '+frameWords.grams+(spec.weightBasis ? ' ('+escapeHtml(frameProse(spec.weightBasis))+')' : '');
}

function frameClearance(spec) {
  const note = spec?.clearanceNote ? ' · '+escapeHtml(frameProse(spec.clearanceNote)) : '';
  if (spec?.frontMm || spec?.rearMm) {
    return [[frameWords.front,spec.frontMm],[frameWords.rear,spec.rearMm]]
      .filter(([, value])=>value).map(([side,value])=>`${side} ${value} ${frameWords.mm}`).join(' · ')+note;
  }
  return spec?.clearanceMm ? frameWords.clearance(spec.clearanceMm)+note : frameWords.missing;
}

function render(event) {
  // Media can arrive after a keyboard user has entered the results.
  const focusedCardAction = (event?.target || document.activeElement)?.closest?.('[data-action][data-frame]');
  const focusData = focusedCardAction && get('grid').contains(focusedCardAction) ? focusedCardAction.dataset : null;
  const filters = [get('q'), get('material'), get('brand'), get('region'), get('sort')];
  const [query, frameMaterial, brand, region, sort] = filters.map(input => input.value.trim());
  const photosOnly = get('photos-only').checked;
  const clearance = Math.max(Number(get('clearance').value), activeTerrain === 'G' ? 45 : 0);
  const words = normalize(query).split(/\s+/);
  const matching = frames.filter(frame =>
    (!activeTerrain || activeTerrain === frame.t) &&
    (!clearance || (frameSpecs[frame.id]?.clearanceMm ?? 0) >= clearance) &&
    (!activeCollection || frameDetails[frame.id]?.pick === activeCollection) &&
    (!frameMaterial || frameMaterial === frame.m) &&
    (!brand || brand === frame.brand) &&
    (!region || region === frame.region) &&
    (!savedOnly || saved.has(frame.id)) &&
    (!photosOnly || availableFramePhotos.has(frame.id)) &&
    words.every(word => [frame.brand+' '+frame.model,frameTitle(frame)].some(name=>normalize(name).includes(word))));
  if (sort !== 'featured') matching.sort((left,right) =>
    collator.compare(frameTitle(left),frameTitle(right)) * (sort === 'az' ? 1 : -1));
  else matching.sort((left,right) =>
    (frameSpecs[right.id]?.current === true ? 1 : frameSpecs[right.id]?.current === false ? -1 : 0) -
    (frameSpecs[left.id]?.current === true ? 1 : frameSpecs[left.id]?.current === false ? -1 : 0) ||
    Number(availableFramePhotos.has(right.id)) - Number(availableFramePhotos.has(left.id)) ||
    (catalogPriority.get(left.id) ?? catalogPriority.size) - (catalogPriority.get(right.id) ?? catalogPriority.size));
  const visible = matching.slice(0,limit);
  get('count').textContent = frameWords.count(visible.length,matching.length);
  get('saved-count').textContent = saved.size;
  get('saved-toggle').setAttribute('aria-pressed',savedOnly);
  get('more').hidden = matching.length <= limit;
  get('reset').hidden = !(activeTerrain || activeCollection || savedOnly || query || frameMaterial || brand || region || clearance || photosOnly || sort !== 'featured');
  get('tabs').querySelectorAll('button').forEach(button =>
    button.setAttribute('aria-pressed',button.dataset.terrain === activeTerrain));
  for (const button of collectionButtons) button.setAttribute('aria-pressed',button.dataset.collection === activeCollection);
  const groupCards = Object.entries(frameWords.groups).map(([regionKey,label]) => {
    const group = visible.filter(frame => frame.region === regionKey);
    if (!group.length) return '';
    return '<h3 class="group-heading">'+label+'</h3>'+group.map(frame => {
    const details = frameDetails[frame.id];
    const spec = frameSpecs[frame.id];
    const id = escapeHtml(frame.id);
    const selected = compared.has(frame.id);
    const starred = saved.has(frame.id);
    const description = spec?.note || details?.note;
    const title = escapeHtml(frameTitle(frame));
    return `<article class="card">
      ${renderFramePhoto(frame.id)}
      <p class="meta">${escapeHtml(frameName(frame.brand))}</p>
      <h3 tabindex="-1">${escapeHtml(frameName(frame.model))}</h3>
      <p>${frameMaterials[frame.m]} · ${frameTerrain[frame.t]}${frameRegions[frame.region] ? ' · '+frameRegions[frame.region] : ''}</p>
      <dl class="frame-facts">
        ${spec?.weightG ? '<div><dt>'+frameWords.weight+'</dt><dd>'+frameWeight(spec)+'</dd></div>' : ''}
        ${(spec?.frontMm || spec?.rearMm || spec?.clearanceMm) ? '<div><dt>'+frameWords.tyre+'</dt><dd>'+frameClearance(spec)+'</dd></div>' : ''}
      </dl>
      ${spec?.checked ? '<p class="meta">'+frameWords.checked+' '+catalogDate(spec.checked)+'</p>' : ''}
      ${description ? `<p>${escapeHtml(frameProse(description))}</p>` : ''}
      ${spec?.priceUsd ? `<p class="catalog-price">${dualPrice(spec.priceUsd,'USD')} <span>${frameWords.priceBasis}, ${frameWords.rate} ${rateDate}</span></p>` : details?.price ? `<p class="catalog-price">${escapeHtml(archivePrice(details.price))} <span>${frameWords.archived}</span></p>` : ''}
      <div class="card-actions">
        <button class="outline" type="button" data-action="save" data-frame="${id}" aria-label="${frameWords.save}: ${title}" aria-pressed="${starred}"><span aria-hidden="true">${starred?'♥':'♡'}</span></button>
        <button class="outline" type="button" data-action="compare" data-frame="${id}" aria-label="${frameWords.add}: ${title}" aria-pressed="${selected}" ${compared.size === 3 && !selected ? 'disabled' : ''}>${selected?'<span aria-hidden="true">✓</span> ':''}${frameWords.add}</button>
        <a href="${escapeHtml(frameSpec(frame))}" data-action="manufacturer" data-frame="${id}" aria-label="${frameWords.details}: ${title} · ${frameWords.maker}">${frameWords.details}</a>
      </div>${renderMarketLink(frame.id)}</article>`;
    }).join('');
  }).join('');
  get('grid').innerHTML = groupCards || '<p class="empty">'+frameWords.noMatch+'</p>';
  get('compare-bar').hidden = !compared.size;
  get('compare-open').disabled = compared.size < 2;
  get('compare-count').textContent = frameWords.compare+': '+compared.size+' / 3';
  const compareHelp = compared.size === 3 ? frameWords.compareLimit : compared.size === 1 ? frameWords.compareOne : '';
  if (get('compare-help').textContent !== compareHelp) get('compare-help').textContent = compareHelp;
  if (focusData) {
    const replacement = [...get('grid').querySelectorAll('[data-action][data-frame]')].find(button =>
      button.dataset.action === focusData.action && button.dataset.frame === focusData.frame);
    (replacement && !replacement.disabled ? replacement : get(savedOnly?'saved-toggle':'q')).focus({preventScroll:true});
  }
}
function refilter() {
  limit = pageSize;
  render();
}
for (const [name,event] of [['q','input'],['material','change'],['brand','change'],['region','change'],['clearance','change'],['photos-only','change'],['sort','change']]) {
  get(name).addEventListener(event,refilter);
}
get('tabs').addEventListener('click',event => {
  const button = event.target.closest('button');
  if (!button) return;
  activeTerrain = button.dataset.terrain;
  refilter();
});
for (const button of collectionButtons) button.addEventListener('click',() => {
  activeCollection = button.dataset.collection;
  refilter();
});
function clearFilters() {
  for (const field of ['q','material','brand','region','clearance']) get(field).value = '';
  get('sort').value = 'featured';
  get('photos-only').checked = false;
  activeTerrain = '';
  activeCollection = '';
}
get('saved-toggle').addEventListener('click',() => {
  savedOnly = !savedOnly;
  if (savedOnly) clearFilters();
  refilter();
  get('catalog').scrollIntoView();
});
get('reset').addEventListener('click',() => {
  clearFilters();
  savedOnly = false;
  refilter();
  get('q').focus();
});
get('more').addEventListener('click',() => {
  const previous = new Set([...get('grid').querySelectorAll('[data-action=save]')].map(button => button.dataset.frame));
  limit += pageSize;
  render();
  [...get('grid').querySelectorAll('[data-action=save]')].find(button => !previous.has(button.dataset.frame))?.closest('.card').querySelector('h3').focus();
});
get('grid').addEventListener('click',event => {
  const button = event.target.closest('button[data-action]');
  if (!button || !byId.has(button.dataset.frame)) return;
  const {action,frame} = button.dataset;
  if (action === 'save') {
    if (saved.has(frame)) saved.delete(frame);
    else saved.add(frame);
    try { localStorage.setItem('veloburo.saved',JSON.stringify([...saved])); } catch {}
  } else if (compared.has(frame)) compared.delete(frame);
  else if (compared.size < 3) compared.add(frame);
  render(event);
});
get('compare-clear').addEventListener('click',() => {
  compared.clear();
  render();
  get('q').focus();
});
get('compare-open').addEventListener('click',() => {
  const columns = [...compared].map(id => byId.get(id));
  get('compare-content').innerHTML = '<div class="table-wrap"><table><thead><tr><th scope="col">'+frameWords.property+'</th>'+
    columns.map(frame => '<th scope="col">'+escapeHtml(frameTitle(frame))+'</th>').join('')+
    '</tr></thead><tbody>'+[
      [frameWords.weight,frame => frameWeight(frameSpecs[frame.id])],
      [frameWords.tyre,frame => frameClearance(frameSpecs[frame.id])],
      [frameWords.material,frame => frameMaterials[frame.m]],
      [frameWords.use,frame => frameTerrain[frame.t]],
      [frameWords.region,frame => frameRegions[frame.region] || frameWords.elsewhere],
      [frameWords.website,frame => '<a href="'+escapeHtml(frameSpec(frame))+'">'+frameWords.maker+'</a>']
    ].map(([label,value]) => '<tr><th scope="row">'+label+'</th>'+
      columns.map(frame => '<td>'+value(frame)+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>';
  get('compare-dialog').showModal();
});

render();

productMedia.then(records => {
  availableFramePhotos = new Set(Object.keys(records).filter(id => byId.has(id) && records[id].some(isDisplayablePhoto)));
  const filter = get('photos-only');
  filter.disabled = !availableFramePhotos.size;
  if (filter.disabled) filter.checked = false;
  const label = get('photo-filter');
  if (label) label.hidden = filter.disabled;
  render();
});
