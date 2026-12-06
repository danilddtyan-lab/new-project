'use strict';

(() => {
  const link = document.querySelector('.language-link');
  if (!link) return;

  // Only term IDs are shared; skip links and unknown fragments stay local.
  const destination = link.getAttribute('href');
  const terms = new Set(Array.from(document.querySelectorAll('.frame-facts > [id]'),
    term => '#' + term.id));
  function syncTerm() {
    link.setAttribute('href', destination + (terms.has(location.hash) ? location.hash : ''));
  }

  // React to back/forward navigation and links opened on this page.
  syncTerm();
  window.addEventListener('hashchange', syncTerm);
})();
