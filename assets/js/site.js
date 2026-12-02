'use strict';

const legacySections = {
  selection:'selection.html', catalog:'catalog.html', dropbar:'catalog.html#dropbar',
  gallery:'gallery.html', marketplace:'marketplace.html', lev:'lev.html',
  bags:'bags.html', wheels:'wheels.html', tires:'tires.html', drivetrains:'drivetrains.html',
  guide:'catalog.html#guide'
};
if (document.body.dataset.page === 'home' && document.documentElement.lang !== 'en') {
  function redirectOldSection() {
    const section = location.hash.slice(1);
    if (Object.hasOwn(legacySections,section)) location.replace('./'+legacySections[section]);
  }
  window.addEventListener('hashchange',redirectOldSection);
  redirectOldSection();
}

const menuToggle = document.querySelector('.journal-toggle');
if (menuToggle) {
  const header = menuToggle.closest('header');
  const menu = document.getElementById('journal-nav');
  const compactNav = matchMedia('(max-width:1160px)');
  header.classList.add('has-toggle');
  menuToggle.hidden = false;
  function setMenu(open) {
    menuToggle.setAttribute('aria-expanded',String(open));
    header.classList.toggle('menu-open',open);
    menu.querySelectorAll('.nav-more').forEach(item => { item.open = open && compactNav.matches; });
  }
  compactNav.addEventListener('change', () => setMenu(false));
  menuToggle.addEventListener('click',() => setMenu(menuToggle.getAttribute('aria-expanded') === 'false'));
  header.addEventListener('keydown',event => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) {
      setMenu(false);
      menuToggle.focus();
    }
  });
}

const coverFilm = document.getElementById('cover-film');
if (coverFilm) {
  const cover = coverFilm.closest('section');
  const playLink = cover.querySelector('.film-play');
  playLink.addEventListener('click',async event => {
    event.preventDefault();
    try {
      await coverFilm.play();
      cover.classList.add('playing');
      coverFilm.focus();
    } catch {
      location.assign(playLink.href);
    }
  });
  coverFilm.addEventListener('ended',() => {
    cover.classList.remove('playing');
    playLink.focus();
  });
}
