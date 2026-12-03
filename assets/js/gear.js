'use strict';

const gearRoot = document.getElementById('gear-sections');
const gearEn = document.documentElement.lang === 'en';
const gearIds = new Set(gearRoot.dataset.section.split(/\s+/));
const gearRequested = gearSections.filter(section => gearIds.has(section.id));
const gearCopy = gearEn ? {
  more: 'Product details', shop: 'Bags at FreeTour', stock: 'See the shop for prices and availability.',
  allBags: 'All bags', allModels: 'All models', search: 'Brand or model',
  filters: {bags: 'Mount', tires: 'Surface'}, use: 'Use',
  count: (shown, total) => `Showing ${shown} of ${total}`, empty: 'No models match. Try changing the filters.',
} : {
  more: 'Подробнее', shop: 'Сумки в FreeTour', stock: 'Цена и наличие указаны в карточке магазина.',
  allBags: 'Все сумки', allModels: 'Все модели', search: 'Бренд или модель',
  filters: {bags: 'Крепление', tires: 'Покрытие'}, use: 'Назначение',
  count: (shown, total) => `Карточек в каталоге: ${shown} из ${total}`, empty: 'Нет подходящих моделей. Измените фильтры.',
};

const gearUse = use => gearEn ? englishGearUses[use] || use : use;
const gearName = (brand, name) => gearEn
  ? englishGearNames[brand+'/'+name] || name.replace(/(\d),(\d)/g, '$1.$2').replace(/ л$/, ' L')
  : name;

function gearCard([brand,name,use,detail,url], category, shop = false) {
  const id = brand+'/'+name;
  const model = gearName(brand,name);
  const description = gearEn ? englishGearDetails[(shop ? 'shop:' : '')+id] || detail : detail;
  return [
    '<article class="card">',
    photoPlaceholder(id,category).outerHTML,
    '<p class="meta">'+brand+' · '+gearUse(use)+'</p><h3>'+model+'</h3><p'+(gearEn && description === detail ? ' lang="ru"' : '')+'>'+description+'</p>',
    '<div class="product-links">'+(url ? '<a href="'+url+'">'+gearCopy.more+'</a>' : ''),
    shop ? '' : renderMarketLink(id),'</div></article>'
  ].join('');
}

function renderGearSection({id,title,caption,items}) {
  const isBagCatalog = id === 'bags';
  const [sectionTitle, sectionCaption] = gearEn ? englishGearSections[id] : [title,caption];
  const shop = isBagCatalog
    ? '<section class="freetour-bags" id="freetour-bags" aria-labelledby="freetour-bags-title">'+
      '<h3 id="freetour-bags-title">'+gearCopy.shop+'</h3>'+
      '<p>'+gearCopy.stock+'</p><div class="grid">'+
      freeTourBags.map(item => gearCard(item,title,true)).join('')+'</div></section>'
    : '';
  const label = isBagCatalog ? gearCopy.allBags : gearCopy.allModels;
  const available = isBagCatalog ? [...freeTourBags,...items] : items;
  const search = id === 'bags' || id === 'tires'
    ? '<label class="gear-filter">'+gearCopy.search+'<input type="search"></label>' : '';
  const filterLabel = gearCopy.filters[id] || gearCopy.use;
  return '<section class="gear gear-catalog" id="'+id+'" aria-labelledby="'+id+'-title">'+
    '<h2 id="'+id+'-title">'+sectionTitle+'</h2><p class="standfirst">'+sectionCaption+'</p>'+search+
    '<label class="gear-filter">'+filterLabel+'<select><option value="">'+label+'</option>'+
    [...new Set(available.map(item => item[2]))].map(use => '<option value="'+use+'">'+gearUse(use)+'</option>').join('')+
    '</select></label><p class="statusline" role="status"></p>'+shop+
    '<div class="grid">'+items.map(item => gearCard(item,title)).join('')+'</div></section>';
}

gearRoot.innerHTML = gearRequested.map(renderGearSection).join('');

// The translated page renders the same catalogue anchors. Preserve the active
// catalogue section, but do not carry the skip link or unrelated fragments.
const gearLanguageLink = document.querySelector('.language-link');
if (gearLanguageLink) {
  const languageUrl = new URL(gearLanguageLink.href);
  const sectionHashes = new Set(gearRequested.map(({id}) => '#' + id));
  if (gearIds.has('bags')) sectionHashes.add('#freetour-bags');
  const syncGearLanguageLink = () => {
    languageUrl.hash = sectionHashes.has(location.hash) ? location.hash : '';
    gearLanguageLink.href = languageUrl.href;
  };
  syncGearLanguageLink();
  window.addEventListener('hashchange', syncGearLanguageLink);
}

for (const {id,items} of gearRequested) {
  const section = document.getElementById(id);
  const select = section.querySelector('select');
  const search = section.querySelector('input[type=search]');
  const available = id === 'bags' ? [...freeTourBags,...items] : items;
  const cards = [...section.querySelectorAll('.card')];
  const shop = section.querySelector('.freetour-bags');
  const status = section.querySelector('[role=status]');
  function filterGear() {
    let count = 0;
    const terms = search?.value.trim().toLocaleLowerCase().split(/\s+/) || [];
    cards.forEach((card,index) => {
      const [brand,model,use] = available[index];
      const product = (brand+' '+model+' '+gearName(brand,model)).toLocaleLowerCase();
      card.hidden = (Boolean(select.value) && use !== select.value) ||
        !terms.every(word => product.includes(word));
      if (!card.hidden) count++;
    });
    if (shop) shop.hidden = cards.slice(0,freeTourBags.length).every(card => card.hidden);
    status.textContent = count ? gearCopy.count(count,available.length) : gearCopy.empty;
  }
  select.addEventListener('change',filterGear);
  search?.addEventListener('input',filterGear);
  filterGear();
}
