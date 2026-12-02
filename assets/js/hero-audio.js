'use strict';
(() => {
  const button=document.querySelector('[data-hero-audio]');
  if(!button)return;
  const audio=button.parentElement.querySelector('audio');
  const message=button.parentElement.querySelector('[data-hero-audio-status]');
  const en=document.documentElement.lang==='en';
  let pending=false;
  button.hidden=false;
  function refresh(){
    const playing=!audio.paused&&!audio.ended;
    button.setAttribute('aria-pressed',String(playing));
    button.textContent=playing?(en?'Stop sound':'Выключить звук'):(en?'Play sound':'Включить звук');
  }
  for(const name of ['playing','pause','ended'])audio.addEventListener(name,refresh);
  button.addEventListener('click',async()=>{
    if(!audio.paused){audio.pause();return;}
    if(pending)return;
    pending=true;message.textContent='';
    try { await audio.play(); }
    catch { message.textContent=en?'Sound is unavailable.':'Не удалось включить звук.'; }
    finally { pending=false;refresh(); }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();});
})();
