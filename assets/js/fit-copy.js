'use strict';

const fitLang = document.documentElement.lang === 'en' ? 'en' : 'ru';
const fitEnglish = fitLang === 'en';
const fitCopy = {
  dataUnavailable: ['Таблицы производителей сейчас не загрузились. Модели не проверены, можно ориентироваться на тип велосипеда ниже.', 'The manufacturer data could not be loaded. No models have been checked; use the bike type below as a starting point.'],
  loadUnknown: ['Лимит нагрузки не подтверждён.', 'Load limit not verified.'],
  systemChecked: ['Велосипедист, багаж и велосипед: {total} кг при лимите {limit} кг{general}.', 'Rider, cargo and bicycle: {total} kg against a {limit} kg limit{general}.'],
  payloadChecked: ['Велосипедист и багаж: {total} кг при лимите {limit} кг{general}. Масса велосипеда в этом лимите не учитывается.', 'Rider and cargo: {total} kg against a {limit} kg limit{general}. The limit does not include the bicycle.'],
  payloadIncomplete: ['Лимит {limit} кг{general} относится к велосипедисту и багажу. Введите массу багажа или 0, если его нет.', 'The {limit} kg limit{general} covers rider and cargo. Enter cargo weight or 0 if you carry none.'],
  generalManual: [' по общему руководству марки', ' in the brand’s general manual'],
  systemIncomplete: ['Лимит {limit} кг{general} считается вместе с велосипедом и грузом. Для проверки нужны обе массы.', 'The {limit} kg limit{general} includes the bicycle and cargo. Enter both weights to check it.'],
  systemNeedsBike: ['Лимит {limit} кг{general} включает велосипед и багаж. Осталось ввести массу велосипеда.', 'The {limit} kg limit{general} includes the bicycle and cargo. Enter the bicycle weight to finish the check.'],
  systemNeedsCargo: ['Лимит {limit} кг{general} включает велосипед и багаж. Введите массу багажа или 0, если его нет.', 'The {limit} kg limit{general} includes the bicycle and cargo. Enter cargo weight or 0 if you carry none.'],
  advertisedWeight: ['В карточке: «подходит для веса до {limit} кг». Полная масса и отдельный лимит груза не подтверждены.', 'The product page lists “suitable for weights up to {limit} kg”. The total weight limit and a separate cargo limit are not verified.'],
  riderChecked: ['Вес велосипедиста: {rider} кг при лимите {limit} кг. Багаж и полная нагрузка не проверены.', 'Rider: {rider} kg against a {limit} kg rider limit. Cargo and total load have not been checked.'],
  roadClearance: [' До {width} мм на 700C без крыльев.', ' Up to {width} mm on 700C wheels without mudguards.'],
  size: ['Размер', 'Size'],
  sizeRange: ['{min}–{max} см', '{min}–{max} cm'],
  excludedTask: ['другое покрытие или задача: {count}', 'different terrain or intended use: {count}'],
  excludedSizeUnknown: ['нет таблицы ростовок: {count}', 'no size chart: {count}'],
  sizeSource: ['Ростовка', 'Size chart'],
  loadSource: ['Источник нагрузки', 'Weight limit source'],
  excludedSize: ['вне ростовки: {count}', 'outside the size chart: {count}'],
  excludedLoad: ['выше опубликованного значения веса: {count}', 'above the published weight limit: {count}'],
  excludedTire: ['недостаточный зазор для покрышки: {count}', 'insufficient tire clearance: {count}'],
  excludedTireUnknown: ['зазор не подтверждён: {count}', 'tire clearance not verified: {count}'],
  verified: ['По введённым данным в пределах опубликованных диапазонов', 'Within the published ranges for the values entered'],
  partial: ['Ростовка подходит, нагрузку нужно проверить', 'Size matches the chart; load still needs checking'],
  noMatch: ['В проверенной базе нет совпадения с этими условиями. Это не значит, что подходящего велосипеда не существует. Ниже тип велосипеда и параметры для дальнейшего поиска.', 'No match in our verified data for these inputs. That does not mean no suitable bicycle exists. Use the bike type and checks below as a starting point.'],
  excluded: ['Не показаны: {why}.', 'Not shown: {why}.'],
  reuseNone: ['Начните со сравнения готовых велосипедов и рам из списка.', 'Start by comparing complete bikes and framesets in the list.'],
  reuseMatch: ['Текущий тип велосипеда подходит для этого маршрута. Сначала проверьте, достаточно ли сменить покрышки или облегчить передачи.', 'Your current bike type suits this terrain. First check whether different tires or a lower gear would be enough.'],
  reuseOther: ['Сравните клиренс, передачи и крепления текущего велосипеда с требованиями маршрута перед заменой рамы.', 'Compare your current bike’s clearance, gearing and mounting points with the route’s requirements before changing frames.'],
  applied: ['Сценарий «{title}» применён.', '“{title}” preset applied.'],
  sizeMatch: ['по росту {size}', 'size {size} by height'],
  sizeUnknown: ['нет подтверждённой ростовки', 'size chart not verified'],
  clearance: ['зазор до {width} мм по источнику', 'up to {width} mm clearance according to the source'],
  price: ['{value} по источнику', '{value} according to the source'],
  noFrames: ['Среди моделей с известными параметрами совпадений нет. Проверьте допуски и цену у производителя.', 'None of the models with known specs match these filters. Check tolerances and pricing with the manufacturer.'],
  distanceTip: ['Для 100 км и больше проверьте удобство нескольких хватов и доступ к воде с багажом.', 'For rides of 100 km or more, check that you have several comfortable hand positions and can reach your water with luggage fitted.'],
  inseamTip: ['Сравните standover производителя с длиной ноги {value} см и проверьте запас при сходе с седла.', 'Compare the manufacturer’s standover height with your {value} cm inseam and check the clearance when you dismount.'],
  riderLoad: ['Вес велосипедиста {value} кг. Добавьте вес велосипеда, воды и всего багажа перед проверкой лимита нагрузки.', 'Rider weight: {value} kg. Add the bicycle, water and all luggage before checking the weight limit.'],
  cargoLoad: ['Велосипедист и багаж вместе весят {value} кг. Добавьте массу велосипеда и всё, что не учли в багаже.', 'Rider and luggage weigh {value} kg together. Add the weight of the bicycle and anything not counted as luggage.'],
  ready: ['Готовые велосипеды: Aspect и SHULZ', 'Complete bikes: Aspect and SHULZ'],
  warning: ['Это ориентир, не подтверждение посадки или безопасности. Бюджет в анкете относится только к фреймсетам.', 'This is a starting point, not a confirmation of fit or safety. The budget in the form applies to framesets only.'],
  currentBike: ['Текущий велосипед: ', 'Current bike: '],
  frame: ['Рама', 'Frame'],
  frameChecks: ['Сверьте длину ноги, standover и диапазон высоты седла.', 'Check inseam, standover height and the saddle-height range.'],
  frameList: ['Справочный список фреймсетов', 'Framesets for reference'],
  frameWarning: ['Это не подтверждённые совпадения по нагрузке и посадке.', 'These are not verified matches for load or fit.'],
  drivetrain: ['Трансмиссия', 'Drivetrain'],
  drivetrainChecks: ['Сверьте барабан, каретку и совместимость манеток, переключателя и кассеты.', 'Check the freehub, bottom bracket and compatibility between the shifters, derailleur and cassette.'],
  tires: ['Покрышки', 'Tires'],
  tiresChecks: ['Сверьте посадочный диаметр, ширину обода и зазор в раме и вилке.', 'Check wheel diameter, rim width, and clearance at both the frame and fork.'],
  example: ['Пример: ', 'Example: '],
  fitGuide: ['Гайд по ростовке, выносу и рулю MTB-дропбара', 'Drop-bar MTB fit, stem and handlebar guide (RU)'],
  frameFieldNote: ['Как выбрать раму', 'How to choose a frame'],
  bagFieldNote: ['Как выбрать и уложить сумки', 'How to choose and pack bags'],
  compare: ['Сравнить рамы', 'Compare frames (RU)'],
  tireCatalog: ['Каталог покрышек', 'Tire catalog (RU)'],
  bagCatalog: ['Каталог сумок', 'Bag catalog (RU)'],
  exampleRoute: ['Пример маршрута.', 'Example route.'],
  loadTitle: ['Проверьте нагрузку.', 'Check the load.'],
  loadChecks: ['Сверьте полную массу с лимитами производителя велосипеда, рамы и колёс, а нагрузку на багажник — с его отдельным лимитом.', 'Check the total weight against the limits published for the bike, frame and wheels, and check the rack against its own separate limit.']
};

function fitT(key, args = {}) {
  return fitCopy[key][fitEnglish ? 1 : 0].replace(/\{(\w+)\}/g, (_, name) => args[name]);
}

const fitConfigurationsEn = {
  road: {
    title: 'Touring bike for paved roads',
    gears: 'Start with a 2× drivetrain. A low gear helps on climbs with luggage.',
    tires: 'Choose slick or semi-slick tires. For a new build, consider 35–42 mm if there is enough clearance.'
  },
  roadpacking: {
    title: 'Road bikepacking with luggage',
    gears: 'For long days and loaded climbs, consider a 2× drivetrain. Choose a low gear that suits the steepest climbs.',
    tires: 'Consider puncture-resistant touring semi-slicks. Start around 38–45 mm, allowing space for mudguards if needed.'
  },
  gravel: {
    title: 'Gravel bike for mixed surfaces',
    gears: 'Choose a wide-range 1× for dirt, or a 2× if you ride a lot of pavement and prefer smaller gear steps.',
    tires: 'Look for a low-profile center tread and side knobs. Start around 40–50 mm.'
  },
  rough: {
    title: 'Hardtail for rocks and trails',
    gears: 'Consider an MTB 1× drivetrain with a wide-range cassette. Choose a chainring that suits the climbs and luggage weight.',
    tires: 'Choose pronounced knobs. Consider 2.25–2.6″, within the frame and fork clearances.'
  },
  sand: {
    title: 'Fat bike for loose surfaces',
    gearExample: 'Shimano Deore M6100, if compatible with the bottom bracket and chainline',
    gears: 'Consider an MTB 1× drivetrain with low gears. Match the crankset to the fat bike’s bottom bracket width and chainline.',
    tires: 'Consider high-volume tires around 4–5″ only if the frame, fork and rims support that size.'
  }
};

const fitPresetNamesEn = {
  touring: 'Paved-road bikepacking', endurance: 'Gravel rides over 100 km',
  enduro: 'Enduro and trail riding', commute: 'City commuting'
};

const fitGuidanceEn = {
  race: 'Race fit depends on flexibility, distance and terrain. Test it in person rather than choosing a size by height alone.',
  comfort: 'For easy riding, check that it feels comfortable to start, stop and reach the brake levers.',
  touring: 'Check luggage mounting points and mudguard clearance.',
  endurance: 'Check that you can ride comfortably for long periods on the hoods and change hand positions without shoulder strain.',
  enduro: 'For technical descents, start by considering a flat-bar mountain bike with a dropper post. For jumps and racing, check the frame’s intended-use category.',
  commute: 'For daily rides, check the mudguard and rack mounts.'
};

const fitRouteSamplesEn = {
  'https://www.komoot.com/smarttour/37049527': {
    title: 'Bishkek city loop', meta: '17 km · 160 m of climbing · mostly paved',
    detail: 'A loop from Oktyabrsky District on city streets and bike lanes. Walk your bike where indicated.',
    link: 'Map on Komoot'
  },
  'https://kyrgyzmap.com/ru/route/sary-mogol-daroot-korgon-cycle-ru/': {
    title: 'Sary-Mogol to Daroot-Korgon', meta: 'Alay Valley · about 61 km one way',
    detail: 'A paved ride between villages with views of the Trans-Alay Range. It can be a stage of an overnight trip; plan your return separately.',
    link: 'Map and GPX on KyrgyzMap (RU)'
  },
  'https://www.trailforks.com/trails/karagachevaya-322508/': {
    title: 'Karagachevaya trail', meta: 'Bishkek · about 1.1 km · easy dirt singletrack',
    detail: 'A short section with little elevation change. Use it to see how a loaded bike feels on a narrow dirt trail.',
    link: 'Trail profile on Trailforks'
  },
  'https://www.trailforks.com/trails/path-to-mountain-pass-elektro/': {
    title: 'Trail to Elektro Pass', meta: 'Issyk-Ata · about 2 km · intermediate MTB singletrack',
    detail: 'An example of a narrow mountain trail. Consider tire grip and stability when carrying luggage.',
    link: 'Trail profile on Trailforks'
  },
  'https://www.trailforks.com/route/salt-lake/': {
    title: 'Ak-Sai to Tuz-Kol', meta: 'About 21 km one way · dry canyons and lakeshore',
    detail: 'This route crosses loose sand along the southern shore of Issyk-Kul. The authors suggest arranging a transfer for the return.',
    link: 'Map on Trailforks'
  }
};
