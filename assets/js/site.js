'use strict';

// Old bookmarks pointing to homepage anchors still open the corresponding sections.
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

// Keep the compact menu and its ARIA state in sync when toggling or resizing.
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
  // Escape returns focus to the control that opened the current disclosure.
  header.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    if (header.classList.contains('menu-open')) {
      event.preventDefault();
      setMenu(false);
      menuToggle.focus();
      return;
    }
    // On wider screens, “More” is a separate native details element.
    for (const section of menu.querySelectorAll('.nav-more[open]')) {
      if (!section.contains(event.target)) continue;
      event.preventDefault();
      section.open = false;
      section.querySelector('summary')?.focus();
      break;
    }
  });
}

// Play the cover film inline when possible; the link remains a direct fallback.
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
