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
  const pending=new Map();
  const warnings=new Set();

  // Read the latest snapshot rather than replaying an older queued storage event.
  // Keep this tab's unpersisted toggles on top if a browser has blocked writes.
  function refresh(){
    try {
      items=decode(localStorage.getItem(key));
    } catch { return false; }
    for(const [id,pressed] of pending){
      if(pressed)items.add(id);else items.delete(id);
    }
    return true;
  }
  refresh();

  // Update route and weekend buttons together; the catalog also listens for filter changes.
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
    try { if(event.storageArea!==localStorage)return; } catch { return; }
    if(refresh())notify();
  });

  // Label the temporary fallback explicitly if the browser blocks storage.
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-save-ride]');
    if(!button)return;
    const id=decodeURIComponent(button.dataset.saveRide);
    const canRead=refresh();
    const pressed=!items.has(id);
    pending.set(id,pressed);
    if(pressed)items.add(id);else items.delete(id);

    // Never overwrite persisted rides when their current value could not be read.
    let persisted=false;
    if(canRead){
      try {
        localStorage.setItem(key,JSON.stringify([...items]));
        persisted=true;
      } catch { /* Keep pending changes until a later write succeeds. */ }
    }
    if(persisted){
      pending.clear();
      for(const status of warnings)status.textContent='';
      warnings.clear();
    } else {
      let status=button.parentElement.querySelector('[data-save-status]');
      if(!status){
        status=document.createElement('p');
        status.dataset.saveStatus='';
        status.setAttribute('role','status');
        button.after(status);
      }
      warnings.add(status);
      status.textContent=en?'Saved changes only last while this page is open.':'Сохранение действует только пока открыта страница.';
    }
    notify();
  });
  sync();
  return {has:id=>items.has(id),sync};
})();
