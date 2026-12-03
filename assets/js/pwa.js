'use strict';
(() => {
  const root = new URL('../../', document.currentScript.src);
  const install = document.querySelector('[data-pwa-install]');
  const state = document.querySelector('[data-pwa-status]');
  const standalone = matchMedia('(display-mode: standalone)');
  const en = document.documentElement.lang === 'en';
  let promptEvent = null;
  let isInstalled = standalone.matches;

  // Site pages still run online if service-worker registration is unavailable.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(new URL('sw.js', root)).catch(() => {
      // The public site remains usable if the browser blocks service workers.
    });
  }

  // Installation wins over callbacks from any native prompt already in flight.
  function installed() {
    isInstalled = true;
    promptEvent = null;
    if (install) install.hidden = true;
    if (state) state.textContent = en ? 'Veloburo is installed.' : '«Велобюро» установлено.';
  }
  if (isInstalled) installed();

  // Only install pages take ownership of Chrome’s deferred prompt.
  addEventListener('beforeinstallprompt', event => {
    if (!install || isInstalled || standalone.matches) return;
    event.preventDefault();
    promptEvent = event;
    install.hidden = false;
  });
  addEventListener('appinstalled', installed);

  // Each browser event is single-use; Chrome’s menu is the fallback.
  install?.addEventListener('click', async () => {
    if (!promptEvent || isInstalled) return;
    const event = promptEvent;
    promptEvent = null;
    install.hidden = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (!isInstalled && choice.outcome !== 'accepted' && state) state.textContent = en ? 'You can still use the Chrome menu below.' : 'Установку можно повторить через меню Chrome.';
    } catch {
      if (!isInstalled && state) state.textContent = en ? 'Use the Chrome menu below to install.' : 'Для установки воспользуйся меню Chrome.';
    }
  });
})();
