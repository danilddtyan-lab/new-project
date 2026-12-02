"""Build and validate a small, isolated Kegety DEM proof of concept.

Requires Python 3, NumPy, Pillow and curl. Optional Matplotlib produces a
same-camera preview. No page or production terrain dataset is changed.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import numpy as np
from PIL import Image
import build_bishkek_dem as source

BOUNDS = (74.995, 42.407, 75.155, 42.567)
SIZE = 513
POINTS = {'gorge': (75.1123416667, 42.5522666667),
          'pass': (75.032897417635, 42.426943081617)}
REPO = Path(__file__).resolve().parents[1]

def interpolate(grid, xs, ys):
    iy, ix = ys.astype(int), xs.astype(int)
    jy, jx = np.minimum(iy+1,grid.shape[0]-1), np.minimum(ix+1,grid.shape[1]-1)
    fx, fy = (xs-ix)[None,:], (ys-iy)[:,None]
    return (grid[iy[:,None],ix]*(1-fx)+grid[iy[:,None],jx]*fx)*(1-fy)+(grid[jy[:,None],ix]*(1-fx)+grid[jy[:,None],jx]*fx)*fy

def source_patch(xs, ys):
    px,py=source.pixel_x(xs),source.pixel_y(ys)
    n=source.SOURCE_SIZE
    minx,miny=int(px.min())//n,int(py.min())//n
    maxx,maxy=(int(px.max())+1)//n,(int(py.max())+1)//n
    tile_ids=[(x,y) for y in range(miny,maxy+1) for x in range(minx,maxx+1)]
    grid=np.empty(((maxy-miny+1)*n,(maxx-minx+1)*n),dtype=np.float32)
    records=[]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for x,y,tile,record in pool.map(source.retrieve,tile_ids):
            u,v=(x-minx)*n,(y-miny)*n
            grid[v:v+n,u:u+n]=tile
            records.append(record)
    return interpolate(grid,px-minx*n,py-miny*n),records

def old_patch(xs, ys):
    folder=REPO/'data/terrain/bishkek-detail'
    m=json.loads((folder/'metadata.json').read_text())
    w,s,e,n=m['bounds']
    px=(xs-w)/(e-w)*(m['width']-1)
    py=(n-ys)/(n-s)*(m['height']-1)
    size=m['tileSize']
    left,top=int(px.min())//size,int(py.min())//size
    right,bottom=(int(px.max())+1)//size,(int(py.max())+1)//size
    grid=np.empty(((bottom-top+1)*size,(right-left+1)*size),dtype=np.float32)
    for row in range(top,bottom+1):
        for col in range(left,right+1):
            with Image.open(folder/'tiles'/f'{row}-{col}.png') as im:
                a=np.asarray(im,dtype=np.uint16)
                x,y=(col-left)*size,(row-top)*size
                grid[y:y+size,x:x+size]=a[:,:,0]*256+a[:,:,1]
    return interpolate(grid,px-left*size,py-top*size)

def preview(before,after,width_km,length_km,out):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.colors import LightSource, LinearSegmentedColormap
    plt.rcParams['font.family']='DejaVu Sans'
    fig=plt.figure(figsize=(13,5.8),facecolor='#13252f',dpi=145)
    fig.text(.04,.94,'Кегеты · тест детализации рельефа',color='#f1f5f2',fontsize=20,weight='bold')
    fig.text(.04,.897,'Один участок, один ракурс и освещение. Поверхность из данных высот, без спутниковой текстуры.',color='#bbd1d0',fontsize=10)
    colors=LinearSegmentedColormap.from_list('kegety',[
        '#4c5d48','#6b7655','#827d5f','#9f8f75','#ad9e89','#c9c4b8'])
    take=np.r_[np.arange(0,SIZE-1,2),SIZE-1]
    x,y=np.meshgrid(np.linspace(0,width_km,SIZE)[take],np.linspace(length_km,0,SIZE)[take])
    lo=min(before.min(),after.min())
    hi=max(before.max(),after.max())
    for i,(z,title) in enumerate([(before,'Региональная сетка · ~140 м'),(after,'Локальная сетка · ~26 × 35 м')]):
        a=fig.add_axes([.036+i*.492,.075,.456,.77],projection='3d',facecolor='#13252f',computed_zorder=False)
        z=z[np.ix_(take,take)]
        rgba=LightSource(azdeg=310,altdeg=38).shade(z,cmap=colors,vmin=lo,vmax=hi,vert_exag=.45,dx=width_km*1000/(len(take)-1),dy=length_km*1000/(len(take)-1),blend_mode='soft')
        a.plot_surface(x,y,z/1000,facecolors=rgba,rcount=len(take),ccount=len(take),linewidth=0,antialiased=False,shade=False)
        a.view_init(elev=31,azim=-65)
        a.set_box_aspect((width_km,length_km,(hi-lo)/1000*1.35),zoom=1.38)
        a.set(xlim=(0,width_km),ylim=(0,length_km),zlim=(lo/1000,hi/1000))
        a.set_axis_off()
        fig.text(.04+i*.492,.837,title,color='#f1f5f2',fontsize=12,weight='bold')
    fig.text(.04,.045,'Данные: Mapterhorn / Copernicus WorldDEM-30. Это тест геометрии, не рабочая навигационная карта.',color='#bbd1d0',fontsize=9)
    fig.savefig(out/'kegety-detail-preview.png',facecolor=fig.get_facecolor())

def web_assets(grid, output, width_km, length_km):
    """Emit little-endian elevation rasters and a fallback hillshade."""
    output.mkdir(parents=True, exist_ok=True)
    for stride in (2, 4):
        small = np.rint(grid[::stride, ::stride]).astype('<u2')
        (output/f'dem-{small.shape[0]}.bin').write_bytes(small.tobytes())
    dy, dx = np.gradient(grid, length_km*1000/(SIZE-1), width_km*1000/(SIZE-1))
    sun = np.clip((.52*dx + .43*dy + .68) / np.sqrt(1+dx**2+dy**2),0,1)
    t = np.clip((grid-2100)/2200,0,1)[...,None]
    rgb = ((1-t)*[97,118,83]+t*[192,181,160])*(.48+.85*sun[...,None])
    shade = Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    shade.resize((720,980),Image.Resampling.BICUBIC).save(output/'relief.webp',quality=84)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--web-assets',type=Path)
    args=parser.parse_args()
    out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    source.ZOOM=11;source.WORLD_PIXELS=source.SOURCE_SIZE*2**source.ZOOM
    source.CACHE=out/'source-cache';source.CACHE.mkdir(exist_ok=True)
    w,s,e,n=BOUNDS;xs=np.linspace(w,e,SIZE);ys=np.linspace(n,s,SIZE)
    detailed,tiles=source_patch(xs,ys)
    previous=old_patch(xs,ys)
    width_km=source.angular_distance((s+n)/2,w,(s+n)/2,e)
    length_km=source.angular_distance(s,(w+e)/2,n,(w+e)/2)
    assert np.isfinite(detailed).all() and 800<detailed.min()<detailed.max()<5200
    check={}
    for name,(lon,lat) in POINTS.items():
        i,j=round((lon-w)/(e-w)*(SIZE-1)),round((n-lat)/(n-s)*(SIZE-1))
        check[name]={'point':[lon,lat],'pilotMetres':round(detailed[j,i]),'regionalMetres':round(previous[j,i])}
    assert 1000<check['gorge']['pilotMetres']<3200
    assert 3300<check['pass']['pilotMetres']<4200
    m={'bounds':BOUNDS,'wgs84':True,'grid':[SIZE,SIZE],'sizeKm':[round(width_km,2),round(length_km,2)],
       'spacingMetres':[round(width_km*1000/(SIZE-1),1),round(length_km*1000/(SIZE-1),1)],
       'minMetres':round(detailed.min()),'maxMetres':round(detailed.max()),'checks':check,
       'sourceZoom':source.ZOOM,'tileManifest':tiles,'credit':source.CREDIT,'liabilityNotice':source.LIABILITY,
       'license':source.DATA_LICENSE,'attribution':source.SOURCE_ATTRIBUTION}
    (out/'metadata.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
    Image.fromarray(np.rint(detailed).astype(np.uint16)).save(out/'kegety-dem-metres.png')
    if args.web_assets: web_assets(detailed,args.web_assets,width_km,length_km)
    if args.render: preview(previous,detailed,width_km,length_km,out)
    print(json.dumps({k:m[k] for k in ('sizeKm','spacingMetres','minMetres','maxMetres','checks')},ensure_ascii=False),flush=True)

if __name__=='__main__':main()
