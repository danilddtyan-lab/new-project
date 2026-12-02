"""Create simplified, attributed local OSM road previews for three study areas."""
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import argparse, json, math, concurrent.futures

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'data/terrain/roads'
ENDPOINTS=[
 'https://overpass-api.de/api/interpreter',
 'https://overpass.kumi.systems/api/interpreter',
 'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
AREAS={
 'chunkurchak': ([74.48,42.54,74.75,42.78], [
  ([74.61634,42.64402],'Чункурчак','Chunkurchak')], 'https://chunkurchak.kg/location/'),
 'kegety': ([74.94,42.37,75.24,42.70], [
  ([75.11234,42.55227],'Ущелье Кегеты','Kegety Gorge'),([75.03290,42.42694],'Перевал Кегеты','Kegety Pass')], 'https://kyrgyzmap.com/ru/place/kegety-ru/'),
 'ortosai': ([74.53,42.725,74.74,42.85], [
  ([74.61638,42.8032],'Ортосайские холмы','Orto-Sai hills')], 'https://velomesto.kg/ortosairace'),
}
MAJOR='trunk|primary|secondary|tertiary|unclassified|residential|living_street'
FOOT='track|path|cycleway|footway'

def dist2(p,a,b):
    x,y=p;u,v=a;dx,dy=b[0]-u,b[1]-v
    length=dx*dx+dy*dy
    t=min(1,max(0,((x-u)*dx+(y-v)*dy)/length)) if length else 0
    return (x-u-t*dx)**2+(y-v-t*dy)**2

def simplify(line, limit2=.000125**2):
    if len(line)<3:return line
    maximum,idx=max((dist2(point,line[0],line[-1]),idx) for idx,point in enumerate(line[1:-1],1))
    if maximum<=limit2:return [line[0],line[-1]]
    return simplify(line[:idx+1],limit2)[:-1]+simplify(line[idx:],limit2)

def query(bounds):
    w,s,e,n=bounds
    q=f'[out:json][timeout:18];way["highway"~"^({MAJOR}|{FOOT})$"]["access"!~"^(private|no)$"]({s},{w},{n},{e});out geom({s},{w},{n},{e});'
    exc=None
    for endpoint in ENDPOINTS:
        try:
            with urlopen(Request(endpoint+'?'+urlencode({'data':q}),headers={'User-Agent':'Veloburo terrain editor / OSM-attributed preview'}),timeout=22) as r:
                d=json.load(r)
            if not d.get('elements') or d.get('remark'):
                raise ValueError('Missing or partial roads')
            return d
        except Exception as error: exc=error
    raise RuntimeError('No OSM endpoint returned results') from exc

def encode(line):
    result=[]
    prev=[0,0]
    for point in line:
        for i in range(2):
            value=round(point[i]*100000); delta=value-prev[i]; prev[i]=value
            code=(delta<<1)^(delta>>31)
            while code>=32:
                result.append(chr((32|(code&31))+63)); code>>=5
            result.append(chr(code+63))
    return ''.join(result)

def build(item, extract=None):
    name,(bounds,labels,source)=item
    d=extract if extract is not None else query(bounds)
    lines=[]
    for way in d['elements']:
        kind=way.get('tags',{}).get('highway')
        if not kind: continue
        segment=[]
        def flush():
            if len(segment)<2:return
            reduced=simplify(segment,.00019**2)
            length=sum(math.hypot(b[0]-a[0],b[1]-a[1]) for a,b in zip(reduced,reduced[1:]))
            if length>.0006:
                level='main' if kind in ('trunk','primary','secondary','tertiary') else 'road' if kind in MAJOR.split('|') else 'path'
                lines.append([level,encode(reduced)])
        for point in way.get('geometry',[]):
            if point:
                segment.append([round(point['lon'],5),round(point['lat'],5)])
            else:
                flush();segment=[]
        flush()
    if not lines:raise ValueError('Empty road preview')
    # Draw minor trails first so main roads stay readable; avoid a forest of short urban paths.
    lines.sort(key=lambda item:('path','road','main').index(item[0]))
    geo={'bounds':bounds,'roads':lines,'labels':[{'point':p,'ru':ru,'en':en} for p,ru,en in labels],
         'source':source,'format':'delta-polyline-lonlat-e5','dataSource':'https://www.openstreetmap.org/copyright','license':'ODbL-1.0',
         'dataDate':d.get('osm3s',{}).get('timestamp_osm_base')}
    text=json.dumps(geo,separators=(',',':'),ensure_ascii=False)
    (OUT/(name+'.json')).write_text(text+'\n',encoding='utf-8')
    print(name,len(lines),len(text.encode()),flush=True)

def local_extract(path):
    # Optional editor tool: pip install osmium. The browser uses only the resulting JSON.
    import osmium
    all_kinds=set((MAJOR+'|'+FOOT).split('|'))
    by_area={name:[] for name in AREAS}
    class Roads(osmium.SimpleHandler):
        def way(self, way):
            tags=way.tags
            kind=tags.get('highway')
            if kind not in all_kinds or tags.get('access') in ('private','no'):
                return
            points=[(p.lon,p.lat) for p in way.nodes if p.location.valid()]
            if len(points)<2:return
            xs=[p[0] for p in points];ys=[p[1] for p in points]
            lo_x,lo_y,hi_x,hi_y=min(xs),min(ys),max(xs),max(ys)
            for name,(bounds,_,_) in AREAS.items():
                w,s,e,n=bounds
                if lo_x>e or hi_x<w or lo_y>n or hi_y<s:continue
                geom=[{'lon':x,'lat':y} if w-.004<=x<=e+.004 and s-.004<=y<=n+.004 else None for x,y in points]
                if sum(p is not None for p in geom)>1:
                    by_area[name].append({'tags':{'highway':kind},'geometry':geom})
    with osmium.io.Reader(str(path)) as reader:
        date=reader.header().get('osmosis_replication_timestamp')
    Roads().apply_file(str(path),locations=True,idx='flex_mem')
    return {key:{'elements':ways,'osm3s':{'timestamp_osm_base':date}} for key,ways in by_area.items()}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf',type=Path,help='Geofabrik Kyrgyzstan regional .osm.pbf')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    if args.pbf:
        extract=local_extract(args.pbf)
        for item in AREAS.items():build(item,extract[item[0]])
    else:
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(build,AREAS.items()))
