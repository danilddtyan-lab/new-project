'use strict';

// The average is weighted by interval duration; work is mechanical energy, not dietary calories.
function workoutMetrics(blocks, ftpWatts) {
  const minutes = blocks.reduce((sum, [, duration]) => sum + duration, 0);
  const weighted = blocks.reduce((sum, [, duration, percent]) => sum + duration * percent, 0);
  const averagePercent = minutes > 0 ? weighted / minutes : 0;
  const hasFtp = Number.isFinite(ftpWatts) && ftpWatts > 0;
  return {
    minutes,
    averagePercent,
    averageWatts: hasFtp ? ftpWatts * averagePercent / 100 : null,
    workKj: hasFtp ? ftpWatts * weighted * 60 / 100000 : null,
  };
}

const trainingForm = document.getElementById('training-form');
const workoutSelect = document.getElementById('workout-select');
const ftp = document.getElementById('training-ftp');
const detail = document.getElementById('workout-detail');
const trainingEn = document.documentElement.lang === 'en';
// Persist FTP locally only; private browsing or blocked storage must not disable workouts.
const ftpStorageKey = 'veloburo.training.ftp.v1';
try {
  const saved = Number(localStorage.getItem(ftpStorageKey));
  if (Number.isInteger(saved) && saved >= 1 && saved <= 1000) ftp.value = String(saved);
} catch (_) { /* Storage is optional. */ }

const formatPower = new Intl.NumberFormat(trainingEn?'en':'ru',{maximumFractionDigits:0});
const trainingText = trainingEn ? {
  minute:'min', power:'W', stage:'Stage', time:'Time', custom:'custom',
  adjustment:'Start with endurance work. ', file:'The plan and Zwift file are below.', join:'Join',
  telegram:name=>`Join ${name} on Telegram`,
  parts:(warmup,main,cooldown)=>`Warm up for ${warmup} min, ride for ${main} min and cool down for ${cooldown} min.`,
  intervals:minutes=>` Ride two ${minutes}-minute intervals with easy riding between them and before the cooldown.`,
  effort:{
    recovery:'Keep the pace easy enough to talk freely.',
    endurance:'Ride steadily at an effort that lets you speak in full sentences.',
    tempo:'On a steady climb, hold a pace that lets you speak in short phrases.',
  },
} : {
  minute:'мин', power:'Вт', stage:'Этап', time:'Время', custom:'подбор',
  adjustment:'Начните с работы на выносливость. ', file:'План и файл Zwift доступны ниже.', join:'Вступить',
  telegram:name=>`Вступить в ${name} в Telegram`,
  parts:(warmup,main,cooldown)=>`${warmup} мин разминки, ${main} мин основной работы, ${cooldown} мин заминки.`,
  intervals:minutes=>` Сделайте два отрезка по ${minutes} мин с лёгкой ездой между ними и до заминки.`,
  effort:outdoorEffort,
};
const englishBlocks = {
  'Разминка':'Warm-up', 'Ровная прокрутка':'Easy spin', 'Ровная работа':'Steady effort',
  'Темп':'Tempo', 'Восстановление':'Recovery', 'Заминка':'Cooldown',
};
const workoutTitle = workout => trainingEn ? workout.en.title : workout.title;
const workoutName = (workout,minutes) => `${workoutTitle(workout)} · ${minutes} ${trainingText.minute}`;

for (const workout of workouts) {
  const minutes = workout.blocks.reduce((total,[,duration]) => total+duration,0);
  workoutSelect.add(new Option(workoutName(workout,minutes),workout.id));
}

function currentWorkout() {
  return workouts.find(workout => workout.id === workoutSelect.value) || workouts[0];
}

function renderWorkout() {
  const workout = currentWorkout();
  const watts = ftp.validity.valid && ftp.value !== '' ? ftp.valueAsNumber : null;
  const totalMinutes = workout.blocks.reduce((total,[,minutes]) => total+minutes,0);
  const metrics = workoutMetrics(workout.blocks, watts);
  const summary = trainingEn ? {
    duration:'Duration', average:'Average target', energy:'Mechanical work',
    missing:'Enter FTP', note:'Planned values, not measured ride data. Mechanical work is not dietary energy.'
  } : {
    duration:'Длительность', average:'Средняя цель', energy:'Механическая работа',
    missing:'Укажите FTP', note:'Расчётные показатели, не данные заезда. Механическая работа не равна расходу калорий.'
  };
  const average = formatPower.format(metrics.averagePercent) + '% FTP';
  const chart = workout.blocks.map(([,minutes,percent]) =>
    `<span style="flex-grow:${minutes};height:${percent}%"></span>`).join('');
  const rows = workout.blocks.map(([label,minutes,percent]) =>
    `<tr><th scope="row">${trainingEn?englishBlocks[label]:label}</th><td>${minutes} ${trainingText.minute}</td><td>${percent}%</td>
      ${watts === null ? '' : `<td>${formatPower.format(watts*percent/100)} ${trainingText.power}</td>`}</tr>`).join('');
  detail.innerHTML = `<h3>${workoutName(workout,totalMinutes)}</h3><p>${trainingEn?workout.en.description:workout.description}</p>
    <dl class="training-summary">
      <div><dt>${summary.duration}</dt><dd>${metrics.minutes} ${trainingText.minute}</dd></div>
      <div><dt>${summary.average}</dt><dd>${metrics.averageWatts === null ? average : formatPower.format(metrics.averageWatts) + ' ' + trainingText.power}<small>${metrics.averageWatts === null ? '' : average}</small></dd></div>
      <div><dt>${summary.energy}</dt><dd>${metrics.workKj === null ? summary.missing : formatPower.format(metrics.workKj) + (trainingEn ? ' kJ' : ' кДж')}</dd></div>
    </dl>
    <p class="training-estimate-note">${summary.note}</p>
    <div class="workout-profile" aria-hidden="true">${chart}</div>
    <table><thead><tr><th scope="col">${trainingText.stage}</th><th scope="col">${trainingText.time}</th><th scope="col">% FTP</th>
      ${watts === null ? '' : `<th scope="col">${trainingText.power}</th>`}</tr></thead><tbody>${rows}</tbody></table>`;
}

trainingForm.addEventListener('submit',event => event.preventDefault());
trainingForm.addEventListener('input',renderWorkout);
// Clearing the field also clears the locally saved FTP.
ftp.addEventListener('input', () => {
  try {
    if (ftp.value === '') localStorage.removeItem(ftpStorageKey);
    else if (ftp.validity.valid) localStorage.setItem(ftpStorageKey, ftp.value);
  } catch (_) { /* Storage is optional. */ }
});
workoutSelect.addEventListener('change',renderWorkout);
document.getElementById('download-zwo').addEventListener('click',() => {
  const workout = currentWorkout();
  const steps = workout.blocks.map(([,minutes,percent]) =>
    `    <SteadyState Duration="${minutes*60}" Power="${(percent/100).toFixed(2)}"/>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
  <author>Veloburo</author>
  <name>${workout.exportName}</name>
  <sportType>bike</sportType>
  <workout>
${steps}
  </workout>
</workout_file>
`;
  const href = URL.createObjectURL(new Blob([xml],{type:'application/xml'}));
  const link = document.createElement('a');
  link.href = href;
  link.download = 'veloburo-'+workout.id+'.zwo';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href),1000);
});

renderWorkout();

const customWorkout = document.getElementById('personal-workout');
const customResult = document.getElementById('personal-workout-result');
customWorkout.addEventListener('submit',event => {
  event.preventDefault();
  const {level,goal,minutes,equipment} = Object.fromEntries(new FormData(customWorkout));
  const duration = Number(minutes);
  const actualGoal = goal === 'tempo' && (level === 'beginner' || duration < 35) ? 'endurance' : goal;
  const plan = workouts.find(workout => workout.id === workoutGoals[actualGoal]);
  const total = plan.blocks.reduce((sum,[,time]) => sum + time,0);
  const adjustment = actualGoal !== goal ? trainingText.adjustment : '';
  const name = workoutName(plan,duration);
  if (equipment === 'outdoors') {
    const warmup = Math.floor(duration * .2);
    const cooldown = Math.floor(duration * .15);
    const main = duration - warmup - cooldown;
    const intervals = actualGoal === 'tempo' ? trainingText.intervals(Math.floor(main / 3)) : '';
    customResult.textContent = `${adjustment}${name}. ${trainingText.parts(warmup,main,cooldown)} ${trainingText.effort[actualGoal]}${intervals}`;
    return;
  }
  const previous = workouts.findIndex(workout => workout.id === 'personal');
  if (previous !== -1) {
    workouts.splice(previous,1);
    workoutSelect.querySelector('option[value="personal"]').remove();
  }
  let elapsed = 0;
  let allocated = 0;
  const blocks = plan.blocks.map(([label,time,power]) => {
    elapsed += time;
    const next = Math.round(elapsed * duration / total);
    const length = next - allocated;
    allocated = next;
    return [label,length,power];
  }).filter(([,length]) => length > 0);
  workouts.push({...plan,id:'personal',blocks});
  workoutSelect.add(new Option(`${name} (${trainingText.custom})`,'personal'));
  workoutSelect.value = 'personal';
  renderWorkout();
  customResult.textContent = `${adjustment}${name}. ${trainingText.file}`;
});

if (trainingCommunities.length) {
  const community = document.getElementById('training-community');
  const links = document.getElementById('training-community-links');
  for (const group of trainingCommunities) {
    const card = document.createElement('article');
    card.className = 'card';
    const title = document.createElement('h3');
    title.textContent = group.name;
    const description = document.createElement('p');
    description.textContent = trainingEn ? group.en : group.description;
    const link = document.createElement('a');
    link.className = 'outline';
    link.href = group.url;
    link.textContent = trainingText.join;
    link.setAttribute('aria-label',trainingText.telegram(group.name));
    card.append(title,description,link);
    links.append(card);
  }
  community.hidden = false;
}
