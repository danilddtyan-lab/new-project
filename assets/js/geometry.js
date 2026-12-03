'use strict';

const geometryForm = document.getElementById('geometry-form');
const geometryResult = document.getElementById('geometry-result');
const geometryEn = document.documentElement.lang === 'en';
const formatMm = new Intl.NumberFormat(geometryEn ? 'en' : 'ru',{maximumFractionDigits:1,signDisplay:'exceptZero'});

geometryForm.addEventListener('submit',event => {
  event.preventDefault();
  const values = new FormData(geometryForm);
  const reach = Number(values.get('candidateReach'))-Number(values.get('referenceReach'));
  const stack = Number(values.get('candidateStack'))-Number(values.get('referenceStack'));
  const lead = geometryEn ? 'New frame compared with your reference bike.' : 'Новая рама относительно удобного велосипеда.';
  const unit = geometryEn ? 'mm' : 'мм';
  geometryResult.textContent = `${lead} Reach: ${formatMm.format(reach)} ${unit}. Stack: ${formatMm.format(stack)} ${unit}.`;
  geometryResult.hidden = false;
});
geometryForm.addEventListener('input',() => { geometryResult.hidden = true; });
