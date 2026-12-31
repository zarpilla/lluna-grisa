# (1854) Arregla les textures de la roba (public/vet/r_*.webp), un sol cop:   python3 models/vet/relleu.py
#  - el relleu (r_nrm): en cuinar-lo, a les aixelles, a les espatlles i a la cremallera hi van quedar normals de través, que al joc fan taques negres: allà, pla; i la resta, amb el pendent limitat
#  - la tela de les butxaques noves (coll.py), amb el pespunt, en un racó lliure de l'atles
import os,numpy as np
from PIL import Image,ImageFilter
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/vet/'); MAX=.42; TRENCAT=.62; B=(X,Y,W,H)=(460, 1414, 200, 200)
obre=lambda n:np.asarray(Image.open(O+n+'.webp').convert('RGB')).astype(float)
def desa(a,n,q): Image.fromarray(np.clip(a+.5,0,255).astype('uint8')).save(O+n+'.webp',quality=q)
a=obre('r_nrm'); v=a/127.5-1; t=np.hypot(v[...,0],v[...,1]); mal=Image.fromarray(((t>TRENCAT)*255).astype('uint8')).filter(ImageFilter.MaxFilter(3))
k=np.asarray(mal.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(5))).astype(float)/255; f=np.where(t>1e-4,MAX*np.tanh(t/MAX)/np.maximum(t,1e-4),1)*(1-k); x,y=v[...,0]*f,v[...,1]*f; z=np.sqrt(np.maximum(0,1-x*x-y*y)); a=np.stack([x,y,z],2)*127.5+127.5; print('relleu trencat',round((t>TRENCAT).mean()*100,2),'%, aplanat',round((k>.5).mean()*100,2),'%')
a[Y-4:Y+H+4,X-4:X+W+4]=(127.5,127.5,255); desa(a,'r_nrm',90)
# la butxaca: a dalt, la solapa (30 %); a sota, la bossa. El pespunt, a 4 mm de la vora
m=np.ones((H+8,W+8)); yy,xx=np.mgrid[0:H,0:W]; s=round(W*.05)
def pespunt(y0,y1,dalt):
    r=np.zeros((H,W),bool); dins=(yy>=y0+s)&(yy<=y1-s)&(xx>=s)&(xx<=W-1-s)
    for q in (s,W-1-s): r|=(abs(xx-q)<1)&((yy//4)%2==0)&dins
    for q in ([y0+s] if dalt else [])+[y1-s]: r|=(abs(yy-q)<1)&((xx//4)%2==0)&dins
    return r
F=round(H*.3); m[4:-4,4:-4][pespunt(0,F,True)|pespunt(F,H-1,False)]=.62
for n,q in (('r_color',88),('r_color_gris',88)):
    a=obre(n); tela=np.median(a[1300:1386,704:854].reshape(-1,3),0); a[Y-4:Y+H+4,X-4:X+W+4]=tela*m[...,None]; desa(a,n,q)
a=obre('r_orm'); a[Y-4:Y+H+4,X-4:X+W+4]=np.median(a[1300:1386,704:854].reshape(-1,3),0); desa(a,'r_orm',85)
