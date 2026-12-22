import json,os
from PIL import Image,ImageDraw,ImageFilter
# la Vet, etapa 8 (com iri_real/a8.py): els webp del joc i la pell, amb el fons del cabell i les celles pintats
B=os.path.expanduser('~/.cache/tebia-tmp/vet/'); O='/home/jordi/Documents/work/malaherbasoft/lluna-grisa/public/vet/'; os.makedirs(O,exist_ok=True)
import numpy as np
def omple(im,bo):
    """on la cuina no ha trobat res (rugositat 0: aixelles i plecs), hi posa el que hi ha al voltant"""
    A=np.asarray(im,float); A=A.reshape(A.shape[0],A.shape[1],-1); niv=[(A*bo[...,None],bo.astype(float))]
    while niv[-1][0].shape[0]>4:
        a,w=niv[-1]; s=lambda x:x[0::2,0::2]+x[1::2,0::2]+x[0::2,1::2]+x[1::2,1::2]; niv.append((s(a),s(w)))
    a,w=niv[-1]; r=a/np.maximum(w,1e-6)[...,None]
    for a,w in niv[-2::-1]:
        g=np.repeat(np.repeat(r,2,0),2,1); k=np.clip(w,0,1)[...,None]; r=np.where(k>0,a/np.maximum(w,1e-6)[...,None],g)
    return Image.fromarray(np.clip(r+.5,0,255).astype('uint8').squeeze())
def dreta(im,top=.62):
    """els plecs tancats de la simulacio donen normals gairebe de costat, que reflecteixen el cel com un mirall: cap passa de 38 graus"""
    n=np.asarray(im,float)/127.5-1; l=np.linalg.norm(n,axis=2,keepdims=True); n/=np.maximum(l,1e-3); xy=n[...,:2]; m=np.linalg.norm(xy,axis=2,keepdims=True); m=np.where(n[...,2:]<0,1.,m); xy=xy*np.minimum(1,top/np.maximum(m,1e-3)); z=np.sqrt(np.maximum(0,1-(xy**2).sum(2,keepdims=True)))
    return Image.fromarray(np.clip((np.concatenate([xy,z],2)+1)*127.5+.5,0,255).astype('uint8'))
for p in 'r':
    o=lambda n,m: Image.open(B+f'cuinat/{p}_{n}.png').convert(m)
    r=o('rug','L'); bo=np.asarray(r)>8; print(p,'sense cuinar',round(100*(1-bo.mean()),1),'%')
    omple(o('color','RGB'),bo).save(O+f'{p}_color.webp',quality=88); dreta(omple(o('nrm','RGB'),bo)).save(O+f'{p}_nrm.webp',quality=90)
    Image.merge('RGB',(Image.new('L',r.size,255),omple(r,bo),omple(o('met','L'),bo))).save(O+f'{p}_orm.webp',quality=85)
# ---- la pell: hi van pintats el fons del cabell (aixi no hi ha forats entre els blens) i les celles, pel a pel
import numpy as np
import sys; AQ=os.path.dirname(os.path.abspath(__file__)); m=open(AQ+'/cabell.py').read(); e={'np':np,'os':os}; exec(m[m.index('CAPZ='):m.index('C=Vector')],e); dins=e['dins']
s=Image.open(B+'packs/makehuman_system_assets/skins/young_african_female/young_darkskinned_female_diffuse.png').convert('RGB'); W,H=s.size; q=np.load(B+'cap.npz'); pos=np.zeros((H,W,3)); ore=np.zeros((H,W)); ple=np.zeros((H,W),bool)
for P,U,E in zip(q['P'],q['U'],q['E']):
    x=U[:,0]*W-.5; y=(1-U[:,1])*H-.5; x0,x1=max(0,int(x.min())-2),min(W,int(x.max())+4); y0,y1=max(0,int(y.min())-2),min(H,int(y.max())+4); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
    if abs(d)<1e-9: continue
    Y,X=np.mgrid[y0:y1,x0:x1]; a=((y[1]-y[2])*(X-x[2])+(x[2]-x[1])*(Y-y[2]))/d; b=((y[2]-y[0])*(X-x[2])+(x[0]-x[2])*(Y-y[2]))/d; c=1-a-b; mar=1.5/max(1,abs(d)**.5); dn=(a>=-mar)&(b>=-mar)&(c>=-mar); est=(a>=0)&(b>=0)&(c>=0); posa=est|(dn&~ple[y0:y1,x0:x1])
    v=a[...,None]*P[0]+b[...,None]*P[1]+c[...,None]*P[2]; pos[y0:y1,x0:x1][posa]=v[posa]; ore[y0:y1,x0:x1][posa]=(a*E[0]+b*E[1]+c*E[2])[posa]; ple[y0:y1,x0:x1]|=est
CLAR=float(os.environ.get('CLAR','.5'))   # exponent: 1, el to de MakeHuman; menys, més clara
toca=pos[...,2]>0; rng=np.random.default_rng(4)
def soroll(mx,my):   # suau, a partir d'una graella petita
    g=Image.fromarray((rng.random((my,mx))*255).astype('uint8')).resize((W,H),Image.BICUBIC); return np.asarray(g,float)/255-.5
D=dins(pos[...,1],pos[...,2])+soroll(W//8,H//8)*.0025+soroll(W,H)*.005
k=np.clip((D+.0035)/.0085,0,1)*toca*np.clip(1-ore*1.6,0,1); k=k*k*(3-2*k)
A=np.asarray(s,float)/255; A=A**CLAR; cab=np.array([.045,.036,.034])*(1+soroll(W//2,H//9)*.5)[...,None]; A=A*(1-k[...,None]*.96)+cab*k[...,None]*.96
# celles: un mapa de cara (x,z) amb cada pel dibuixat a 4x
C=q['C']; e=20000; x0,z0=C[...,0].min()-.002,C[...,2].min()-.002; w,h=int((C[...,0].max()+.002-x0)*e),int((C[...,2].max()+.002-z0)*e); im=Image.new('L',(w,h),0); dr=ImageDraw.Draw(im)
for t in C: dr.polygon([((p[0]-x0)*e,(p[2]-z0)*e) for p in t],fill=255)
f1=np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)),float)/255; f2=np.asarray(im.filter(ImageFilter.GaussianBlur(11)),float)/255; dens=np.clip(f1*.55+f2*.75,0,1)
X=((pos[...,0]-x0)*e).astype(int); Z=((pos[...,2]-z0)*e).astype(int); ok=toca&(X>=0)&(X<w)&(Z>=0)&(Z<h)&(pos[...,1]<-.09); kc=np.zeros((H,W)); kc[ok]=dens[Z[ok],X[ok]]; kc*=.82
A=A*(1-kc[...,None])+np.array([.040,.030,.026])*kc[...,None]
# fora del cap, la pell de MakeHuman tal qual (aclarida): la fan servir els avantbraços i les mans
Image.fromarray((np.clip(A,0,1)*255).astype('uint8')).save(O+'pell.webp',quality=92); print('pell',W,H)
for n in('cabell','monyo'): Image.open(B+f'cuinat/{n}.png').save(O+f'{n}.webp',quality=90)
Image.open(B+'packs/makehuman_system_assets/eyes/materials/brown_eye.png').convert('RGBA').resize((512,512)).save(O+'ull.webp',quality=90)
print({f:os.path.getsize(O+f)//1024 for f in os.listdir(O)})
