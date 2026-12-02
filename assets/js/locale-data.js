'use strict';
const englishRoutes = {
  "https://www.komoot.com/smarttour/37049527": {
    "title": "Bishkek City Loop",
    "points": "Oktyabrsky District → city streets and bike lanes → Oktyabrsky District",
    "detail": "A city loop with sections where you’ll need to walk your bike."
  },
  "https://kyrgyzmap.com/route/toktogul-torkent-valley-cycle/": {
    "title": "Toktogul to Torkent",
    "points": "Toktogul → Torkent",
    "detail": "Ride toward the Toktogul Reservoir. The distance is one way, so plan your return in advance."
  },
  "https://kyrgyzmap.com/ru/route/sary-mogol-daroot-korgon-cycle-ru/": {
    "title": "Sary-Mogol to Daroot-Korgon",
    "points": "Sary-Mogol → Daroot-Korgon",
    "detail": "Ride west through the Alay Valley with views of the Trans-Alay Range. The distance is one way."
  },
  "https://www.komoot.com/smarttour/20163204": {
    "title": "Loop to the Flagpole Viewpoint",
    "points": "Bishkek-2 → flagpole viewpoint → Bishkek",
    "detail": "A loop from the city into the foothills. You may need to dismount on the steep section."
  },
  "https://kyrgyzmap.com/route/suusamyr-kozhomkul-kyzyl-oi-cycle/": {
    "title": "Suusamyr to Kyzyl-Oi via Kozhomkul",
    "points": "Suusamyr → Kozhomkul → Kyzyl-Oi",
    "detail": "Ride from the open valley into the Kokomeren Gorge. Check conditions after rain and plan transport from the finish."
  },
  "https://bikepackingkyrgyzstan.cc/silk_road_ancient_cities_eng": {
    "title": "Bishkek and the Ancient Cities of the Chuy Valley",
    "points": "Bishkek → Krasnaya Rechka → Ak-Beshim → Burana → Bishkek.",
    "detail": "Malik Alymkulov’s one- or two-day route includes 90.5 km of unpaved riding according to his guide. Download the track from the route page and confirm overnight stops in advance."
  },
  "https://velomesto.kg/ortosairace": {
    "title": "Orto-Sai Hills Loop",
    "points": "Hills beyond the flagpole → dirt roads → hills beyond the flagpole",
    "detail": "A self-guided loop following the published track. The course markers were for race day."
  },
  "https://www.trailforks.com/route/salt-lake/": {
    "title": "Ak-Sai to Tuz-Kol via the Canyons",
    "points": "Ak-Sai → south-shore canyons → Tuz-Kol",
    "detail": "Expect dirt and loose sand. Arrange a return transfer or plan a separate ride back."
  },
  "https://kyrgyzmap.com/route/research-freebike-kara-suu-lake-road-bike/": {
    "title": "From Kara-Suu Lake to the Toktogul Road",
    "points": "West shore of Kara-Suu Lake → junction with the Toktogul road",
    "detail": "An unpaved mountain ride. Arrange transport to the start and check the track for possible river crossings."
  },
  "https://www.komoot.com/smarttour/15097615": {
    "title": "Loop to Yntymak-2 Park",
    "points": "Microdistrict 8 → Yntymak-2 → Microdistrict 8",
    "detail": "A short city loop. You’ll need to walk your bike on some sections."
  },
  "https://bikepacking.com/routes/tian-shan-traverse-kyrgyzstan/": {
    "title": "Tian Shan Traverse",
    "meta": "987 km · 14,935 m of climbing · about 20 days · 95% unpaved",
    "detail": "Cross the Tian Shan toward Bishkek. The highest point is 3,840 m. Expect remote stretches with few shops and some river crossings."
  },
  "https://bikepacking.com/routes/the-celestial-divide/": {
    "title": "The Celestial Divide",
    "meta": "1,067 km · 20,236 m of climbing · about 20 days · 70% unpaved",
    "detail": "Malik Alymkulov’s north-to-south route crosses the inner Tian Shan to the Alay. It can be extended toward the Pamirs if you check border and access conditions separately."
  },
  "https://bikepacking.com/routes/expedition-alay/": {
    "title": "Expedition Alay",
    "meta": "467 km · 7,573 m of climbing · about 8 days · 85% unpaved",
    "detail": "A loop from Osh via Koy-Jol and Jiptik Pass. At higher elevations, some sections require pushing or carrying your bike."
  },
  "https://bikepacking.com/routes/at-bashi-circuit/": {
    "title": "At-Bashi Circuit",
    "meta": "386 km · 5,020 m of climbing · about 7 days · 85% unpaved",
    "detail": "A loop through the Naryn Region via Tash-Rabat and the area around Chatyr-Kul. Check border-zone access and pass conditions in advance."
  },
  "https://bikepackingkyrgyzstan.cc/bishkek_eastern_compass_route_ru": {
    "title": "Bishkek Eastern Compass",
    "meta": "Loop from Bishkek · multi-day route",
    "detail": "A route through the Chuy Valley and the valleys near Issyk-Kul and Kochkor. Check the track for sections you’ll need to walk and possible exit points."
  }
};
const englishBuilds = {
  "shulz-advent": {
    "title": "Budget drop-bar MTB",
    "descriptions": [
      "Steel SHULZ Boys Don’t Cry designed for drop bars.",
      "Stock steel fork, 15×100. Rear axle: 12×142.",
      "microSHIFT Advent X 1×10, BS-M10-R bar-end shifter, RD-M6205GM derailleur, Prowheel Charm FD04S-TT 34T crank, SHULZ 11–46 cassette and KMC X10 chain."
    ],
    "compatibility": "Check the 73 mm bottom bracket shell against the crankset and confirm HG cassette mounting.",
    "linkLabels": [
      "Frameset",
      "Factory build"
    ]
  },
  "twitter-sentyeh": {
    "title": "Electronic gravel build",
    "descriptions": [
      "Aluminium Twitter G2 MAX.",
      "Stock carbon fork, 12×100. Rear axle: 12×142.",
      "SENTYEH ECS PRO Road 1×13. ECS shifters and rear derailleur, EVE 11–45 cassette, compatible 13-speed chain and BSA 68 crankset with approximately 40 teeth."
    ],
    "compatibility": "Check kit contents, the freehub required by the cassette and chainring compatibility. Hydraulic levers require compatible Flat Mount brakes.",
    "linkLabels": [
      "Frameset",
      "SENTYEH ECS PRO",
      "Twitter G2 Max factory builds"
    ]
  },
  "salsa-fargo": {
    "title": "Mountain trail drop-bar build",
    "descriptions": [
      "2026 steel Salsa Fargo for drop bars.",
      "Stock Cutthroat Deluxe carbon fork. Boost 15×110 and 12×148 axles.",
      "GRX RX610 shifters, RD-RX822-SGS derailleur, Shimano MT510 34T crankset, Deore M6100 10–51 cassette and M6100 chain."
    ],
    "compatibility": "Use a Micro Spline freehub and Shimano BB52 bottom bracket for BSA 73. The GRX/Deore mix follows the factory Fargo GRX 610.",
    "linkLabels": [
      "Frameset",
      "Factory specification"
    ]
  },
  "state-sword": {
    "title": "Steel drop-bar all-road build",
    "descriptions": [
      "State 4130 All-Road UDH with external routing. Roomy tyres for forest roads and easy trails.",
      "Stock steel fork. 12×100 and 12×142 axles; stated frameset clearance: 700×2.25″ or 650b×2.4″.",
      "microSHIFT Sword 1×10, Sword 40T crankset, 11–48 cassette and 10-speed chain."
    ],
    "compatibility": "Use an HG freehub, BSA 68 bottom bracket for a 24 mm spindle and road-pull Flat Mount brakes.",
    "linkLabels": [
      "Frameset",
      "Drivetrain",
      "State 4130 All-Road factory builds"
    ]
  },
  "spcycle-grx": {
    "title": "Gravel build for unpaved roads",
    "descriptions": [
      "Carbon SPCycle G028. Stated tyre clearance up to 700×57C.",
      "Stock carbon fork, 12×100. Rear axle: 12×142.",
      "GRX RX610 shifters, FC-RX610-1 38T crank, RD-RX822-SGS derailleur, Shimano 10–51 cassette and 12-speed HG chain."
    ],
    "compatibility": "Use a Micro Spline freehub and T47 bottom bracket for a 24 mm Shimano spindle. Before ordering, confirm your exact shell width and 38T chainring clearance with SPCycle.",
    "linkLabels": [
      "Frameset",
      "Drivetrain"
    ]
  }
};
