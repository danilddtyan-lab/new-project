'use strict';
// Centres are visual anchors, not trailheads or verified access points.
const terrainPlaces=Object.freeze({
  bishkek:{center:[74.5698,42.8746],label:['Бишкек','Bishkek'],minLabelZoom:5.7},
  chunkurchak:{center:[74.61634,42.64402],zoom:12.3, label:['Чункурчак','Chunkurchak']},
  kegety:{center:[75.11234,42.55227],atlasBounds:[74.99,42.416,75.16,42.567],label:['Ущелье Кегеты','Kegety Gorge']},
  kegetyPass:{center:[75.0329,42.42694],label:['Перевал Кегеты','Kegety Pass']},
  ortosai:{center:[74.61638,42.8032],zoom:13,label:['Ортосайские холмы','Orto-Sai hills']},
  alaarcha:{center:[74.484558,42.547516],zoom:11.8,label:['Ала-Арча','Ala-Archa']},
  songkul:{center:[75.15,41.85],bounds:[74.87,41.70,75.44,42.00],label:['Сон-Куль','Song-Kul']},
  corridor:{bounds:[74.76,41.68,75.79,42.67]}
});
