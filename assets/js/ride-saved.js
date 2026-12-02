'use strict';
const WeekendSaved=(() => {
  const key='veloburo:saved-rides:v1';
  const en=document.documentElement.lang==='en';

  // Broken or unavailable storage must not stop route discovery.
  function decode(raw) {
    try {
      const data=JSON.parse(raw);
      return new Set(Array.isArray(data)?data.filter(x=>typeof x==='string'):[]);
    } catch { return new Set(); }
  }
  let items=new Set();
  try { items=decode(localStorage.getItem(key)); } catch { /* Continue without persistent storage. */ }

  function sync(){
    for(const button of document.querySelectorAll('[data-save-ride]')){
      const id=decodeURIComponent(button.dataset.saveRide), pressed=items.has(id);
      button.hidden=false;
      button.setAttribute('aria-pressed',String(pressed));
      button.textContent=pressed?(en?'Saved':'Сохранено'):(en?'Save':'Сохранить');
    }
  }
  function notify(){
    sync();
    document.dispatchEvent(new Event('veloburo-saved-change'));
  }

  // Keep the list and active filters in sync when another tab makes a change.
  window.addEventListener('storage',event=>{
    if(event.key!==key&&event.key!==null)return;
    items=decode(event.newValue);
    notify();
  });

  // Label the temporary fallback explicitly if the browser blocks storage.
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-save-ride]');
    if(!button)return;
    const id=decodeURIComponent(button.dataset.saveRide);
    if(items.has(id))items.delete(id);else items.add(id);
    let status=button.parentElement.querySelector('[data-save-status]');
    try {
      localStorage.setItem(key,JSON.stringify([...items]));
      if(status) status.textContent='';
    } catch {
      if(!status){
        status=document.createElement('p');
        status.dataset.saveStatus='';
        status.setAttribute('role','status');
        button.after(status);
      }
      status.textContent=en?'Saved changes only last while this page is open.':'Сохранение действует только пока открыта страница.';
    }
    notify();
  });
  sync();
  return {has:id=>items.has(id),sync};
})();
