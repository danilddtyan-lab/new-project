"""Generate attributed OSM bicycle/MTB relation lines from PBF or Overpass JSON.

Never joins disconnected ways or generates routes. Geometry is simplified for
display and must not be used as GPX, access information, or turn-by-turn data.
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import math
from build_bishkek_roads import simplify

ROOT=Path(__file__).resolve().parents[1]
CENTER=(74.5698,42.8746)
RADIUS=300

def covered(point):
    lon,lat=map(math.radians,point)
    x,y=map(math.radians,CENTER)
    a=math.sin((lat-y)/2)**2+math.cos(lat)*math.cos(y)*math.sin((lon-x)/2)**2
    return (2*6371.0088*math.asin(math.sqrt(a)))<=RADIUS

def interpolate(a,b,t):
    return [a[i]+t*(b[i]-a[i]) for i in range(2)]

def crossing(a,b):
    # a is inside, b outside
    lo,hi=0.0,1.0
    for _ in range(20):
        mid=(lo+hi)/2
        if covered(interpolate(a,b,mid)):lo=mid
        else:hi=mid
    return interpolate(a,b,lo)

def clip(line):
    parts=[]
    current=[]
    for a,b in zip(line,line[1:]):
        ia,ib=covered(a),covered(b)
        if ia and not current:current=[a]
        if ib:current.extend([b] if ia else [crossing(b,a),b])
        if ia and not ib:
            current.append(crossing(a,b));parts.append(current);current=[]
    if current:parts.append(current)
    for part in parts:
        reduced=[list(map(lambda x:round(x,5),p)) for p in simplify(part,.00011**2)]
        if len(set(map(tuple,reduced)))>1:yield reduced

def overpass(path):
    data=json.loads(path.read_text())
    if data.get('remark') or not isinstance(data.get('elements'),list):raise ValueError('Partial Overpass response')
    relations={}
    for rel in data['elements']:
        if rel.get('type')!='relation':continue
        ways=[]
        for member in rel.get('members',()):
            if member.get('type')!='way' or member.get('role') in ('alternate','alternative','proposed'):continue
            line=[]
            for n in member.get('geometry',()):
                if n:line.append([n['lon'],n['lat']])
                elif line:ways.append(line);line=[]
            if line:ways.append(line)
        relations[rel['id']]=(rel['tags'], ways)
    return relations, data.get('osm3s',{}).get('timestamp_osm_base')

def pbf(path):
    import osmium
    relations={}
    needed=set()
    class Relations(osmium.SimpleHandler):
        def relation(self,r):
            if r.tags.get('type')=='route' and r.tags.get('route') in ('bicycle','mtb'):
                ids=list(dict.fromkeys(m.ref for m in r.members if m.type=='w' and m.role not in ('alternate','alternative','proposed')))
                relations[r.id]=(dict(r.tags),ids);needed.update(ids)
    Relations().apply_file(path)
    ways={}
    class Ways(osmium.SimpleHandler):
        def way(self,w):
            if w.id not in needed:return
            runs=[];line=[]
            for n in w.nodes:
                if n.location.valid():line.append([n.lon,n.lat])
                elif line:runs.append(line);line=[]
            if line:runs.append(line)
            ways[w.id]=runs
    Ways().apply_file(path,locations=True,idx='sparse_mem_array')
    with osmium.io.Reader(path) as reader:
        date=reader.header().get('osmosis_replication_timestamp')
    return {i:(tags,[line for way in ids for line in ways.get(way,())])
            for i,(tags,ids) in relations.items()},date

def features(relations):
    for i,(tags,ways) in sorted(relations.items()):
        if tags.get('type')!='route' or tags.get('route') not in ('bicycle','mtb'):continue
        if tags.get('state') in ('proposed','planned','construction','disused','abandoned'):continue
        lines=[part for way in ways for part in clip(way)]
        if lines:
            fields={k:tags[k][:150] for k in ('route','name','name:ru','name:en','ref','network') if tags.get(k)}
            yield {'type':'Feature','properties':{'osm_id':i,**fields},
                   'geometry':{'type':'MultiLineString','coordinates':lines}}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input',type=Path,nargs='+')
    parser.add_argument('--scope',required=True)
    parser.add_argument('--output',type=Path,default=ROOT/'data/terrain/cycling-routes.geojson')
    args=parser.parse_args()
    combined={};dates={}
    for path in args.input:
        rels,date=(pbf if path.suffix=='.pbf' else overpass)(path)
        for i,(tags,ways) in rels.items():
            previous=combined.get(i)
            unique={tuple(map(tuple,line)):line for line in (previous[1] if previous else [])+ways}
            combined[i]=(tags,list(unique.values()))
        dates[path.name]=date
    rows=list(features(combined))
    result={'type':'FeatureCollection','features':rows,
            'scope':args.scope,'snapshotDates':dates,'sources':'https://www.openstreetmap.org/copyright','license':'ODbL-1.0'}
    args.output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(len(rows),args.output.stat().st_size,[(r['properties'].get('name'),r['properties']['osm_id']) for r in rows])

if __name__=='__main__':main()
