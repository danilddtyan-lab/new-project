'use strict';
// Each brand stores its site and a comma-delimited list of model|material|terrain rows.
// The short material and terrain codes are defined below and validated in tests.
const brands = [
['Surly','https://surlybikes.com/','Ogre|S|E,Bridge Club|S|E,Disc Trucker|S|E,Midnight Special|S|G,Straggler|S|G,Grappler|S|E,Karate Monkey|S|M,Krampus|S|M,Preamble|S|G,Wednesday|S|F,Ice Cream Truck|S|F'],
['Salsa','https://www.salsacycles.com/','Fargo|S|E,Fargo Ti|T|E,Cutthroat|C|E,Journeyer|A|G,Warbird|C|G,Warroad|C|G,Timberjack|A|M,Timberjack Ti|T|M,Mukluk|A|F,Beargrease|C|F,Fargo 32 Ti|T|E,Fargo 32 Steel|S|E,Spearfish C DLX|C|M,Blackthorn 145 C|C|M,Blackthorn 145|A|M,Flyway C DLX|C|G,Vaya|S|E,Stormchaser|A|G,Heyday! C|C|F'],
['Bombtrack','https://www.bombtrack.com/','Beyond|S|E,Beyond+|S|M,Beyond+ ADV|S|E,Hook|S|G,Hook EXT|S|G,Hook EXT C|C|G,Hook EXT Ti|T|G,Hook AL|A|G,Arise|S|G,Audax|S|G,Audax AL|A|G,Beyond AL|A|E'],
['Brother Cycles','https://www.brothercycles.com/','Big Bro|S|M,Mehteh|S|G,Kepler|S|G,Mr Wooden|S|E,Stroma|S|G'],
['Fairlight','https://fairlightcycles.com/','Secan|S|G,Faran|S|E,Holt|S|M,Holt 2.0|S|M,Strael|S|G'],
['Curve','https://www.curvecycling.com/','Kevin of Steel|S|G,GXR (Kevin)|T|G,GMX+|T|E,Big Kev|T|E,UPROCK|T|M'],
['Kona','https://www.konaworld.com/','Sutra|S|E,Sutra LTD|S|E,Sutra ULTD|S|E,Unit|S|M,Unit X|S|M,Rove|S|G,Rove LTD|S|G,Libre CR|C|G,Honzo ESD|S|M'],
['Mondince','https://www.mondincecycle.com/products/carbon-gravel-bike-frame','FM356|C|G,FM376|C|G,FM366|C|G,FM346|C|G,FM336|C|G,FM326|C|G,FM316|C|G,FM306|C|G,FM296|C|G,FM286|C|G,FM266|C|G,FM166|C|G'],
['Moots','https://moots.com/','Routt 45|T|G,Routt RSL|T|G'],
['Ritchey','https://ritcheylogic.com/','Outback|S|G,Outback Break-Away|S|G,Ascent|S|E,Swiss Cross|S|G,Ultra|S|M,P-29er|S|M'],
['Wilde','https://www.wildebikes.com/','Supertramp|S|E,Rambler|S|G,Rambler SL|S|G,Dream Engine|T|G,Earth Ship Steel|S|G,Earth Ship Titanium|T|G,Wayfinder|S|M'],
['Otso','https://otsocycles.com/','Fenrir Stainless|S|E,Fenrir Titanium|T|E,Waheela C|C|G,Warakin Stainless|S|G,Warakin Titanium|T|G,Voytek|C|F,Arctodus|S|F'],
['Esker','https://eskercycles.com/','Hayduke|S|M,Hayduke Ti|T|M,Japhy|S|M,Lorana|T|M'],
['All-City','https://allcitycycles.com/','Gorilla Monsoon|S|G,Space Horse|S|G,Cosmic Stallion|S|G,Cosmic Stallion Ti|T|G,Nature Cross|S|G,Electric Queen|S|M'],
['Marin','https://www.marinbikes.com/','Pine Mountain|S|M,Four Corners|S|E,Nicasio|S|G,Headlands|C|G,Gestalt X|A|G'],
['Trek','https://www.trekbikes.com/','Checkpoint SL|C|G,Checkpoint ALR|A|G,Checkpoint ALR Gen 3|A|G,1120|A|E,920|A|E,Farley|A|F'],
['Rodeo Labs','https://www.rodeo-labs.com/','Flaanimal 5.0|S|G,Flaanimal Ti|T|G,Trail Donkey|C|G'],
['Specialized','https://www.specialized.com/','Diverge STR|C|G,Diverge Carbon|C|G,Diverge 4|C|G,Crux|C|G,Chisel Hardtail|A|M'],
['Cannondale','https://www.cannondale.com/','Topstone Carbon|C|G,Topstone Alloy|A|G'],
['Cervélo','https://www.cervelo.com/','Áspero|C|G,Áspero-5|C|G'],
['OPEN','https://opencycle.com/','U.P.|C|G,UPPER|C|G,WI.DE.|C|G'],
['ENVE','https://enve.com/','MOG|C|G'],
['Niner','https://www.ninerbikes.com/','RLT 9|A|G,RLT 9 Steel|S|G,RLT 9 RDO|C|G'],
['Hudski','https://hudskibikes.com/','Doggler|A|E'],
['Velo Orange','https://velo-orange.com/','Pass Hunter|S|G,Polyvalent|S|E,Piolet|S|E,Neutrino|S|E'],
['Tumbleweed','https://tumbleweed.cc/','Prospector|S|E,Stargazer|S|E,Sunliner|S|E'],
['Singular','https://singularcycles.com/','Gryphon|S|E,Peregrine|S|G,Swift|S|M'],
['Genesis','https://www.genesisbikes.co.uk/','Tour de Fer|S|E,Croix de Fer|S|G,Fugio|S|G'],
['Nordest','https://nordestcycles.com/','Albarda|S|G,Sardinha|S|E,Super Albarda|T|G,Bardino|S|M'],
['Soma','https://www.somafab.com/','Wolverine|S|G,Grand Randonneur|S|E,Jawbone|S|E,Double Cross|S|G'],
['Kinesis UK','https://www.kinesisbikes.co.uk/','Tripster ATR|T|G,Tripster AT|A|G,Tripster AT Plus|A|G,G2|A|G'],
['3T','https://www.3t.bike/','Exploro RaceMax|C|G,Exploro Ultra|C|G,Extrema Italia|C|G'],
['Mason','https://masoncycles.cc/','Bokeh|A|G,Bokeh Ti|T|G,Exposure|S|G,ISO|S|E,Raw|S|M'],
['Tout Terrain','https://tout-terrain.de/','Outback|S|E,Scrambler|S|G,Silkroad|S|E,Blueridge|S|E'],
['Pelago','https://pelagobicycles.com/','Stavanger|S|G,Sibbo|A|G'],
['Vitus','https://vitusbikes.com/','Substance CRS|C|G,Substance VRS|A|G,Sentier|A|M'],
['Giant','https://www.giant-bicycles.com/','Revolt Advanced|C|G,Revolt|A|G,XTC Advanced|C|M'],
['Santa Cruz','https://www.santacruzbicycles.com/','Stigmata|C|G,Chameleon|A|M,Highball|C|M'],
['Bearclaw','https://bearclawbicycleco.com/','Thunderhawk|T|G,Beaux Jaxon|T|E,Towmak|T|F'],
['Chumba','https://chumbausa.com/','Terlingua Steel|S|G,Terlingua Titanium|T|G,Sendero Steel|S|M,Sendero Titanium|T|M'],
['Stooge','https://stoogecycles.co.uk/','Scrambler|S|M,Speedbomb|S|M,Dirt Tracker|S|M'],
['State Bicycle Co.','https://www.statebicycle.com/','4130 All-Road|S|G,4130 Trail|S|M,6061 All-Road|A|G,Carbon All-Road|C|G'],
['Seaboard','https://tsunamibicycle.com/','GR02|A|G,CX01|S|G,CX03|S|G,GC05|S|G'],
['TanTan Seraph','https://www.tantancycling.com/','GR048|C|G,GR201|C|G,GR257|C|G,FM529|C|M,FM080|C|M,FM121|C|M'],
['VeloBuild','https://www.velobuild.com/','GF-001|C|G,GF-002|C|G,GF-003|C|G,CX-002|C|G'],
['Poseidon','https://www.poseidonbike.com/','Redwood|A|E,X|A|G'],
['SPCycle','https://amp.sp-cycle.com/Carbon-Cyclocross-Gravel-Frame-c57268/','G028|C|G,G058|C|G,G068|C|G,G026|C|G,G056|C|G,G069|C|G'],
['Tideace','https://tideacebike.com/collections/gravel-bike-frame','FM-GV208|C|G,FM-GV201|C|G,FM-CX072|C|G,FM-CR060|C|G,FM-M039|C|M'],
['Twitter','https://www.twitterbikefactory.com/collections/gravel-bike','Gravel V1|C|G,Gravel V3|C|G,G2 MAX|A|G'],
['LightCarbon','https://www.lightcarbon.com/','LCG071-D|C|G,LCG071-PRO|C|G,LCG072-D|C|G,LCG073-D|C|G,LCG087-D|C|G'],
['ICAN','https://icancycling.com/','Graro|C|G'],
['Carbonda','https://www.carbonda.com/','CFR696|C|G,CFR707|C|G'],
['Winspace','https://www.winspace.cc/','G5|C|G'],
['YOELEO','https://www.yoeleobike.com/','Altera G21|C|G'],
['GRIND Cycles','https://grindcycles.com/collections/gravel','GR1ST|C|G,TRACE|C|G,GRIT|C|G'],
['SHULZ','https://shulz.ru/catalog/all/framesets','The Lightning|S|G,Boys Don’t Cry|S|E'],
['Сусанин','https://t.me/s/susaninbikes','Адвенчур|S|E,Трейл|S|M'],
['Canyon','https://www.canyon.com/','Grizl CF|C|G,Grizl AL|A|G,Grail CF SL|C|G,Exceed CF|C|M'],
['Rose','https://www.rosebikes.com/','Backroad|C|G,Backroad AL|A|G,Backroad FF|C|G'],
['Sour','https://sour.bike/','Purple Haze|S|G,Clueless|S|G,Crumble|S|M,Big Fun|S|M'],
['Cotic','https://www.cotic.co.uk/','Cascade|S|E,Escapade|S|G,Solaris|S|M,BFe|S|M'],
['Stanforth','https://www.stanforthbikes.co.uk/','Kibo|S|E,Skyelander|S|E'],
['Ribble','https://www.ribblecycles.co.uk/','Gravel Ti|T|G,Gravel AL|A|G,Gravel SL|C|G,Ultra Grit|C|G'],
['Basso','https://bassobikes.com/','Palta|C|G,Tera|A|G'],
['Wilier','https://www.wilier.com/','Rave SLR|C|G,Jena|C|G,Adlar|C|G'],
['Ridley','https://www.ridley-bikes.com/','Kanzo Adventure|C|G,Kanzo Fast|C|G,Kanzo A|A|G'],
['Rondo','https://rondo.cc/','Ruut CF|C|G,Ruut AL|A|G,Ruut ST|S|G,Bogan|S|E'],
['8bar','https://8bar-bikes.com/','MITTE 3in1|A|G,TFLSBERG|S|E'],
['Cinelli','https://www.cinelli-milano.com/','Hobootleg|S|E,Hobootleg Geo|S|E,Tutto Mini|S|E,King Zydeco|C|G,Zydeco|A|G'],
['Bergamont','https://www.bergamont.com/','Grandurance RD|A|E,Grandurance Elite|C|G'],
['Focus','https://www.focus-bikes.com/','Atlas 6|A|G,Atlas 8|C|G'],
['Cube','https://www.cube.eu/','Nuroad|A|G,Nuroad C:62|C|G'],
['Van Rysel','https://www.decathlon.com/','GRVL AF|A|G'],
['Kellys','https://kellysbike.com/','Soot|A|G'],
['Whyte','https://whytebikes.com/pages/gravel','Verro|A|G'],
['Argon 18','https://www.argon18.com/','Anti Matter|C|G'],
['Orbea','https://www.orbea.com/','Terra OMR|C|G,Terra Hydro|A|G,Alma OMR|C|M'],
['Megamo','https://www.megamo.com/','West|C|G,Jakar|A|G'],
['Lapierre','https://www.lapierrebikes.com/','Crosshill|A|G,Crosshill CF|C|G'],
['Origine','https://www.origine-cycles.com/','Graxx|C|G,Trail|A|G'],
['Chiru','https://www.chirubikes.com/','Kegeti|T|E,Divider|T|E']
];
// Only regions exposed as dedicated filters are listed; all other brands use OTHER.
const regionBrands = {
  CN:'Mondince,SPCycle,Tideace,Twitter,LightCarbon,ICAN,Carbonda,Winspace,YOELEO,Seaboard,TanTan Seraph,VeloBuild',
  EU:'GRIND Cycles,Bombtrack,Brother Cycles,Fairlight,Genesis,Nordest,Kinesis UK,3T,Mason,Tout Terrain,Pelago,Vitus,Stooge,OPEN,Canyon,Rose,Sour,Cotic,Stanforth,Ribble,Basso,Wilier,Ridley,Rondo,8bar,Cinelli,Bergamont,Focus,Cube,Van Rysel,Kellys,Whyte,Orbea,Megamo,Lapierre,Origine,Chiru',
  RU:'Сусанин,SHULZ'
};
const brandRegions = new Map(Object.entries(regionBrands).flatMap(([region,names]) =>
  names.split(',').map(name => [name,region])));
const regionNames = {CN:'Китай',EU:'Европа',RU:'Россия'};
const material = {S:'Сталь',T:'Титан',A:'Алюминий',C:'Карбон'};
const terrain = {G:'Гравий',E:'Туринг',M:'Трейлы / MTB',F:'Фэтбайк'};
// A stable brand/model ID connects each card to photos, specs and comparisons.
const frames = brands.flatMap(([brand,url,models]) => models.split(',').map(entry => {
  const [model,m,t] = entry.replace(/\u200b/g,'').split('|');
  return {brand,url,model,m,t,region:brandRegions.get(brand)||'OTHER',id:brand+'/'+model};
}));
