'use strict';
const WeekendSaved=(() => {
  const key='veloburo:saved-rides:v1';
  const en=document.documentElement.lang==='en';
  let items=new Set();
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(data))items=new Set(data.filter(x=>typeof x==='string'));
  } catch { /* Continue without persistent storage. */ }
  function sync(){
    for(const button of document.querySelectorAll('[data-save-ride]')){
      const id=decodeURIComponent(button.dataset.saveRide), pressed=items.has(id);
      button.hidden=false;
      button.setAttribute('aria-pressed',String(pressed));
      button.textContent=pressed?(en?'Saved':'Сохранено'):(en?'Save':'Сохранить');
    }
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-save-ride]');
    if(!button)return;
    const id=decodeURIComponent(button.dataset.saveRide);
    if(items.has(id))items.delete(id);else items.add(id);
    try{localStorage.setItem(key,JSON.stringify([...items]));}catch{ /* Session only. */ }
    sync();
    document.dispatchEvent(new Event('veloburo-saved-change'));
  });
  sync();
  return {has:id=>items.has(id),sync};
})();
