'use strict';

const mediaRoot = document.body.dataset.root || './';
const mediaEn = document.documentElement.lang==='en';
const mediaUrl = raw => raw.startsWith('./') ? mediaRoot+raw.slice(2) : raw;
const mediaText = (photo, key) => (mediaEn && photo[key+'_en']) || photo[key];
const productMedia = fetch(mediaRoot+'data/product-media.json',{cache:'no-cache'})
  .then(response => response.ok ? response.json() : {})
  .catch(() => ({}));

function isDisplayablePhoto(photo) {
  return Boolean(photo.source && /^(?:https:\/\/[^\s]+|\.\/data\/images\/[\w/.–-]+\.(?:webp|jpe?g))$/i.test(photo.image_url || ''));
}

function photoPlaceholder(id,category,label) {
  const figure = document.createElement('figure');
  figure.className = 'product-photo photo-unavailable';
  figure.dataset.photo = id;
  figure.dataset.illustration = {
    'Рамы':'frame', 'Сумки':'bag', 'Покрышки':'tire',
    'Колёса':'wheel', 'Трансмиссии':'drivetrain',
    'Подбор':'bike', 'Тренировки':'training', 'Маршруты':'route'
  }[category] || 'bike';
  const caption = document.createElement('figcaption');
  caption.textContent = mediaEn ? 'Illustration' : label ? 'Схема · '+label : 'Схема · '+category;
  figure.append(caption);
  return figure;
}

productMedia.then(records => {
  function loadFigure(figure) {
    if (figure.dataset.photoReady) return;
    figure.dataset.photoReady = 'true';
    const photos = (records[figure.dataset.photo] || [])
      .filter(isDisplayablePhoto)
      .sort((left,right) => Number(Boolean(left.contextual))-Number(Boolean(right.contextual)) ||
        Number(right.verified)-Number(left.verified));
    if (!photos.length) return;
    const fallback = figure.firstElementChild;
    const image = new Image();
    image.loading = 'eager';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    const caption = document.createElement('figcaption');
    const controls = document.createElement('div');
    controls.className = 'product-photo-controls';
    let current = 0;
    let touchX;
    let triedPreview = false;

    // Update photo, credits and the current dot together.
    function show(index) {
      current = (index + photos.length) % photos.length;
      triedPreview = false;
      const photo = photos[current];
      caption.replaceChildren(mediaEn?'Photo: ':'Фото: ');
      const sourceUrl = photo.source_url || (photo.image_url.startsWith('https://') ? photo.image_url : '');
      const source = mediaText(photo,'source');
      for (const [name,url,prefix] of [[source,sourceUrl,''],[mediaText(photo,'license'),photo.license_url,' · ']]) {
        if (url) {
          const link = document.createElement('a');
          link.href = mediaUrl(url);
          link.textContent = name;
          caption.append(prefix,link);
        } else if (!prefix) caption.append(name);
      }
      const credit = mediaText(photo,'credit_note');
      if (credit) caption.append(' · ',credit);
      // Once the photo loads, describe the model, not the outgoing illustration.
      const model = figure.dataset.photoSubject;
      const modelAlt = model ? (mediaEn ? 'Photo of ' : 'Фото ')+model : '';
      const subject = (mediaEn ? photo.alt_en : photo.alt) || modelAlt ||
        mediaText(photo,'alt') || fallback.textContent.replace(/^Схема · /,'');
      const site = sourceUrl ? new URL(sourceUrl,document.baseURI).hostname : '';
      const photoSource = [source,site].filter(Boolean).join(', ');
      image.alt = photoSource ? subject+(mediaEn?' — source: ':' — источник: ')+photoSource : subject;
      image.src = mediaUrl(photo.image_url);
      for (const dot of controls.querySelectorAll('[data-photo-index]')) {
        dot.setAttribute('aria-current',String(Number(dot.dataset.photoIndex) === current));
      }
    }
    // Only multiple photos need controls and swipe handling.
    if (photos.length > 1) {
      function button(label,text,action) {
        const control = document.createElement('button');
        control.type = 'button';
        control.className = 'outline';
        control.setAttribute('aria-label',label);
        control.textContent = text;
        control.addEventListener('click',action);
        controls.append(control);
        return control;
      }
      button(mediaEn ? 'Previous photo' : 'Предыдущее фото','←',() => show(current-1));
      for (let index=0; index<photos.length; index++) {
        button((mediaEn ? 'Photo ' : 'Фото ')+(index+1),'•',() => show(index)).dataset.photoIndex = index;
      }
      button(mediaEn ? 'Next photo' : 'Следующее фото','→',() => show(current+1));
      image.addEventListener('pointerdown',event => {
        if (event.pointerType === 'touch') touchX = event.clientX;
      });
      image.addEventListener('pointercancel',() => { touchX = undefined; });
      image.addEventListener('pointerup',event => {
        if (touchX !== undefined && Math.abs(event.clientX-touchX) > 45) show(current+(event.clientX < touchX ? 1 : -1));
        touchX = undefined;
      });
    }
    // Replacing the whole figure disconnects the focused carousel button.
    // Leave controls in place during both image loads and fallback transitions.
    function renderPhoto(valid) {
      figure.classList.toggle('photo-unavailable', !valid);
      if (controls.parentNode !== figure) figure.append(controls);
      if (valid) {
        fallback.remove();
        if (image.parentNode !== figure) figure.insertBefore(image, controls);
        if (caption.parentNode !== figure) figure.insertBefore(caption, controls);
      } else {
        image.remove();
        caption.remove();
        if (fallback.parentNode !== figure) figure.insertBefore(fallback, controls);
      }
    }

    image.addEventListener('load',() => renderPhoto(image.naturalWidth > 0 && image.naturalHeight > 0));
    image.addEventListener('error',() => {
      const preview = photos[current].fallback_url;
      if (!triedPreview && preview && isDisplayablePhoto({image_url:preview,source:photos[current].source})) {
        triedPreview = true;
        image.src = mediaUrl(preview);
        return;
      }
      renderPhoto(false);
    });
    show(0);
  }
  for (const figure of document.querySelectorAll('[data-photo]')) loadFigure(figure);
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('[data-photo]')) loadFigure(node);
        for (const figure of node.querySelectorAll('[data-photo]')) loadFigure(figure);
      }
    }
  }).observe(document.body,{subtree:true,childList:true});
});
