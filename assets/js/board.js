'use strict';

const boardRepo = 'danilddtyan-lab/new-project';
const boardPrefix = '[Барахолка] ';
const boardGrid = document.getElementById('board-grid');
const boardStatus = document.getElementById('board-status');
const boardFilter = document.getElementById('board-filter');
const boardRefresh = document.getElementById('board-refresh');
const boardDialog = document.getElementById('board-dialog');
const boardEn = document.documentElement.lang === 'en';
const boardCopy = boardEn ? {
  loading:'Loading listings…', empty:'There are no open listings yet.',
  filtered:'There are no listings of this type yet.', error:'The feed is unavailable. Open the listings on GitHub.',
  open:'Open listing and comments', city:'City', price:'Price', negotiable:'Negotiable',
  photo:'Attach photos if needed. Use the comments to get in touch.',
  kinds:{'Продам':'For sale','Куплю':'Wanted'},
} : {
  loading:'Загружаем объявления…', empty:'Пока нет открытых объявлений.',
  filtered:'В этой категории пока нет объявлений.', error:'Лента временно недоступна. Откройте объявления на GitHub.',
  open:'Открыть объявление и комментарии', city:'Город', price:'Цена', negotiable:'по договорённости',
  photo:'При необходимости прикрепите фото. Для связи используйте комментарии.',
  kinds:{'Продам':'Продам','Куплю':'Куплю'},
};
let boardEntries = null;

function renderBoard() {
  if (!boardEntries) return;
  const filtered = boardEntries.filter(item => !boardFilter.value ||
    item.title.startsWith(boardPrefix+boardFilter.value+' · '));
  boardStatus.textContent = filtered.length ? '' : boardFilter.value ? boardCopy.filtered : boardCopy.empty;
  const cards = filtered.map(item => {
    const article = document.createElement('article');
    article.className = 'card';
    const heading = document.createElement('h3');
    const title = item.title.slice(boardPrefix.length);
    const separator = title.indexOf(' · ');
    const kind = boardCopy.kinds[title.slice(0,separator)];
    heading.textContent = kind+title.slice(separator);
    const link = document.createElement('a');
    link.href = 'https://github.com/'+boardRepo+'/issues/'+item.number;
    link.textContent = boardCopy.open;
    article.append(heading,link);
    return article;
  });
  boardGrid.replaceChildren(...cards);
}

async function loadBoard() {
  boardRefresh.disabled = true;
  boardStatus.textContent = boardCopy.loading;
  try {
    const response = await fetch('https://api.github.com/repos/'+boardRepo+'/issues?state=open&per_page=100', {
      headers:{Accept:'application/vnd.github+json'}
    });
    if (!response.ok) throw new Error('GitHub '+response.status);
    const issues = await response.json();
    boardEntries = issues.filter(item => Number.isSafeInteger(item.number) &&
      !item.pull_request && typeof item.title === 'string' &&
      /^(Продам|Куплю) · /.test(item.title.slice(boardPrefix.length)) && item.title.startsWith(boardPrefix));
    renderBoard();
  } catch {
    boardStatus.textContent = boardCopy.error;
  } finally {
    boardRefresh.disabled = false;
  }
}

boardFilter.addEventListener('change',renderBoard);
boardRefresh.addEventListener('click',loadBoard);
document.getElementById('board-open').addEventListener('click',() => boardDialog.showModal());
document.getElementById('board-form').addEventListener('submit',event => {
  event.preventDefault();
  const fields = event.currentTarget;
  for (const name of ['product','city','description']) {
    if (!fields.elements[name].value.trim()) {
      fields.elements[name].focus();
      return;
    }
  }
  const {kind,product,city,price,description} = Object.fromEntries(new FormData(fields));
  const draft = new URL('https://github.com/'+boardRepo+'/issues/new');
  draft.searchParams.set('title',boardPrefix+kind+' · '+product.trim()+' · '+city.trim());
  draft.searchParams.set('body',`**${boardCopy.city}:** ${city.trim()}\n**${boardCopy.price}:** ${price.trim() || boardCopy.negotiable}\n\n${description.trim()}\n\n<!-- ${boardCopy.photo} -->`);
  window.location.assign(draft.href);
});

const boardObserver = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  boardObserver.disconnect();
  if (!boardRefresh.disabled && !boardEntries) loadBoard();
}, {rootMargin:'300px'});
boardObserver.observe(boardGrid.parentElement);
