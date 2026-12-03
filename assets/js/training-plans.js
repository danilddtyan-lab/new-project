'use strict';

const workouts = [
  {
    id:'easy-35', title:'Лёгкая прокрутка', exportName:'Veloburo Easy Spin',
    description:'После перерыва или между нагрузочными днями. Держите усилие лёгким, чтобы спокойно разговаривать.',
    en:{title:'Easy spin',description:'After a break or between hard days. Keep the effort easy enough to talk comfortably.'},
    blocks:[['Разминка',8,45],['Ровная прокрутка',20,55],['Заминка',7,45]]
  },
  {
    id:'base-50', title:'База для байкпакинга', exportName:'Veloburo Endurance',
    description:'Ровная работа на выносливость. Дышите спокойно и держите удобный каденс без резких ускорений.',
    en:{title:'Bikepacking endurance',description:'Steady endurance work. Breathe comfortably and hold a smooth cadence without sudden accelerations.'},
    blocks:[['Разминка',10,50],['Ровная работа',35,65],['Заминка',5,45]]
  },
  {
    id:'tempo-55', title:'Темп для длинных подъёмов', exportName:'Veloburo Tempo Climbs',
    description:'Для тех, кто уже регулярно крутит станок. Три устойчивых усилия с лёгким восстановлением между ними.',
    en:{title:'Tempo for long climbs',description:'For riders who already train regularly indoors. Three sustained efforts with easy recoveries between them.'},
    blocks:[['Разминка',10,55],['Темп',10,83],['Восстановление',4,50],['Темп',10,83],['Восстановление',4,50],['Темп',10,83],['Заминка',7,45]]
  }
];

const trainingCommunities = [
  {name:'Open Ride KG', description:'Анонсы велотренировок и совместных заездов в Кыргызстане.', en:'Announcements for training sessions and group rides in Kyrgyzstan.', url:'https://t.me/open_ride_kg'},
  {name:'KOMON', description:'Русскоязычный чат о домашних тренировках, велостанках и заездах в Zwift.', en:'Russian-language chat about indoor training, smart trainers and Zwift rides.', url:'https://t.me/komon_zwift'}
];
const workoutGoals = {recovery:'easy-35', endurance:'base-50', tempo:'tempo-55'};
const outdoorEffort = {
  recovery:'Держите лёгкий темп, при котором можно свободно говорить.',
  endurance:'Езжайте ровно. Держите усилие, при котором можете говорить полными фразами.',
  tempo:'На спокойном подъёме держите устойчивый темп, при котором можете говорить короткими фразами.'
};
