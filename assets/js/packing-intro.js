'use strict';

const packingStory = document.querySelector('[data-packing-story]');
if (packingStory) {
  const photo = packingStory.querySelector('[data-packing-photo]');
  const relief = packingStory.querySelector('[data-packing-relief]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const roomForStage = matchMedia('(min-height: 620px)');
  const supportsMotion = () => !reducedMotion.matches && roomForStage.matches;
  let frame = 0;

  function drawPackingScene() {
    frame = 0;
    const animate = supportsMotion();
    packingStory.classList.toggle('has-packing-motion', animate);
    if (!animate) {
      photo.inert = relief.inert = false;
      packingStory.style.removeProperty('--unpack');
      return;
    }
    const {top, height} = packingStory.getBoundingClientRect();
    const length = height - packingStory.firstElementChild.offsetHeight;
    const progress = Math.min(1, Math.max(0, -top / Math.max(1, length)));
    const reveal = Math.min(1, Math.max(0, (progress - 0.45) / 0.42));
    packingStory.style.setProperty('--unpack', reveal.toFixed(3));
    photo.inert = reveal >= .65 && !photo.contains(document.activeElement);
    relief.inert = reveal < .65 && !relief.contains(document.activeElement);
  }

  function schedulePackingScene() {
    if (!frame) frame = requestAnimationFrame(drawPackingScene);
  }

  packingStory.addEventListener('click', event => {
    const point = event.target.closest('[data-pack-target]');
    if (!point) return;
    const contents = document.getElementById(point.dataset.packTarget);
    if (contents) contents.open = true;
  });
  for (const details of document.querySelectorAll('.packing-list details')) {
    details.addEventListener('toggle', () => {
      if (details.open && location.hash === '#' + details.id) details.querySelector('summary').focus({preventScroll: true});
    });
  }

  window.addEventListener('scroll', schedulePackingScene, {passive: true});
  window.addEventListener('resize', schedulePackingScene);
  reducedMotion.addEventListener('change', drawPackingScene);
  roomForStage.addEventListener('change', drawPackingScene);
  drawPackingScene();
}
