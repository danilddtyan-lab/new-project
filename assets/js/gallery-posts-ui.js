'use strict';

const galleryEn = document.documentElement.lang === 'en';
const galleryRoot = document.body.dataset.root || './';
const galleryDate = new Intl.DateTimeFormat(galleryEn?'en-GB':'ru',{dateStyle:'long',timeZone:'UTC'});

function createGalleryCard(post) {
  return new Promise(resolve => {
    const image = new Image();
    const sourceSite = new URL(post.url,document.baseURI).hostname;
    const [titleText,alt] = galleryEn ? post.en : [post.title,post.alt];
    image.alt = alt+(galleryEn?' — source: ':' — источник: ')+post.author+', '+sourceSite;
    image.decoding = 'async';
    let fallback = post.original;
    function retryOrSkip() {
      if (fallback) {
        image.src = fallback;
        fallback = null;
      } else {
        resolve(null);
      }
    }
    image.addEventListener('error',retryOrSkip);
    image.addEventListener('load',() => {
      const {naturalWidth:width,naturalHeight:height} = image;
      const ratio = width / height;
      if (Math.min(width,height) < 1080 || ratio < .67 || ratio > 1.8) {
        retryOrSkip();
        return;
      }
      image.width = width;
      image.height = height;
      const article = document.createElement('article');
      article.className = 'travel-card';
      const link = document.createElement('a');
      link.href = post.url;
      link.setAttribute('aria-label',titleText+(galleryEn?', original photo':' · исходный снимок'));
      link.append(image);
      const copy = document.createElement('div');
      copy.className = 'rider-caption';
      const time = document.createElement('time');
      time.dateTime = post.date;
      time.className = 'meta';
      time.textContent = galleryDate.format(new Date(post.date));
      const title = document.createElement('h3');
      title.textContent = titleText;
      const original = document.createElement('a');
      original.href = post.url;
      original.textContent = post.license
        ? post.author+(galleryEn?' · original photo':' · оригинал')
        : (galleryEn?'Post by @':'Публикация @')+post.author;
      copy.append(time,title,original);
      if (post.license) {
        const credit = document.createElement('p');
        const license = document.createElement('a');
        license.href = post.licenseUrl;
        license.textContent = post.license;
        credit.append(license,galleryEn?' · cropped in the grid':' · кадрирование в сетке');
        copy.append(credit);
      }
      article.append(link,copy);
      resolve(article);
    });
    image.src = post.image.startsWith('./') ? galleryRoot+post.image.slice(2) : post.image;
  });
}

for (const [id,posts] of [['gallery-posts',galleryPosts],['route-photos',routePhotos]]) {
  const grid = document.getElementById(id);
  // A slow or failed image shouldn't block its neighbours. Insert each ready
  // card before the next one already rendered to preserve the editorial order.
  const cards = Array(posts.length).fill(null);
  posts.forEach((post, index) => {
    createGalleryCard(post).then(card => {
      if (!card) return;
      const nextCard = cards.slice(index + 1).find(Boolean) || null;
      grid.insertBefore(card, nextCard);
      cards[index] = card;
      grid.closest('section').hidden = false;
    });
  });
}
