# cabells estirats enrere i una trena. Coordenades de repos de MH (cap dret). Torna objectes 'cabell' (cintes) i 'trena' (tubs)
import bpy,bmesh,math,random,os
import numpy as np
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
def textura(path):
    rng=np.random.default_rng(3); N=1024; W=512; out=np.zeros((N,W,4),np.float32); col=np.zeros((N,W)); alf=np.zeros((N,W))
    def suau(a,k): 
        for _ in range(3): a=(np.roll(a,k,0)+a+np.roll(a,-k,0))/3
        return a
    yy=np.arange(N)[:,None]/N; xx=np.arange(W)[None]/W
    for m in range(900):
        x0=rng.random()*W; amp=rng.normal()*5; fr=rng.random()*1.5+.4; ph=rng.random()*7; w=rng.random()*.8+.7; c=rng.random()
        xs=x0+amp*np.sin(yy[:,0]*fr*6.28+ph); d=np.abs((np.arange(W)[None]-xs[:,None]+W/2)%W-W/2); k=np.clip(1.2-d/w,0,1); col=col*(1-k)+(.25+.75*c)*k
    for q in range(4):          # quatre cintes: opaques al mig, desfilades a les vores i a les puntes
        a,b=q*W//4,(q+1)*W//4; u=(np.arange(b-a)+.5)/(b-a); dens=np.clip((.5-np.abs(u-.5))*(3.2 if q<3 else 1.5),0,1)
        fil=np.repeat(rng.random(43),3)[:b-a]; fil=np.pad(fil,(0,max(0,b-a-len(fil))),'edge'); punta=np.clip((1-yy[:,0])*5,0,1)*np.clip(yy[:,0]*14,0,1)
        alf[:,a:b]=np.clip((dens[None]*punta[:,None]*1.25-fil[None]*.85)*6,0,1)
    A=np.array([.020,.0115,.0075]); Z=np.array([.135,.078,.046]); out[...,:3]=A+(Z-A)*col[...,None]**1.6; out[...,3]=alf
    def desa(nom,arr,srgb=True):
        im=bpy.data.images.new(nom,W,N,alpha=True); im.colorspace_settings.name='sRGB'; s=np.clip(arr.copy(),0,1); s[...,:3]=np.where(s[...,:3]<.0031308,s[...,:3]*12.92,1.055*s[...,:3]**(1/2.4)-.055); im.pixels.foreach_set(s.ravel()); im.filepath_raw=path+nom+'.png'; im.file_format='PNG'; im.save(); return im
    op=out.copy(); op[...,3]=1; return desa('cabell',out),desa('trena',op)
# la linia del cabell, vista de costat (y,z): front, templa, patilla, per sota de l'arrel de l'orella i clatell
LINIA=[(-.20,1.600),(-.135,1.5815),(-.1215,1.5765),(-.1125,1.555),(-.104,1.543),(-.095,1.534),(-.0895,1.521),(-.087,1.508),(-.081,1.495),(-.071,1.483),(-.064,1.474),(-.058,1.474),(-.050,1.487),(-.036,1.487),(-.029,1.474),(-.025,1.461),(-.017,1.450),(-.004,1.441),(.012,1.434),(.10,1.428),(.10,1.70),(-.20,1.70)]
def dins(y,z):
    """distancia amb signe a la linia (positiva, dins del cabell); val per a nombres i per a matrius"""
    y=np.asarray(y,float); z=np.asarray(z,float); d=np.full(y.shape,9.); s=np.zeros(y.shape,bool); n=len(LINIA)
    for i in range(n):
        (ay,az),(by,bz)=LINIA[i],LINIA[(i+1)%n]; ey,ez=by-ay,bz-az; t=np.clip(((y-ay)*ey+(z-az)*ez)/(ey*ey+ez*ez),0,1); d=np.minimum(d,np.hypot(y-ay-ey*t,z-az-ez*t))
        if az!=bz: s^=((az>z)!=(bz>z))&(y<(by-ay)*(z-az)/(bz-az)+ay)
    return np.where(s,d,-d)
def fes(cos,recolza,joc=False):
    NN=11 if joc else 13; random.seed(5); me=cos.data; sc=cos.vertex_groups['scalp'].index; vg=[any(g.group==sc and g.weight>.3 for g in v.groups) for v in me.vertices]
    earg=cos.vertex_groups['ears'].index; ear=[any(g.group==earg for g in v.groups) for v in me.vertices]
    cap=[p for p in me.polygons if all(me.vertices[i].co.z>1.38 for i in p.vertices) and not any(ear[i] for i in p.vertices)]
    bv=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices[:] for p in cap]); C=Vector((0,-.035,1.525))
    def rad(d):
        h=bv.ray_cast(C+d*.4,-d)[0]
        return (h-C).length if h else None
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if ear[v.index] or v.co.z<1.41 or v.co.y<-.16],context='VERTS')
    bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=3,use_grid_fill=True); me=bpy.data.meshes.new('cuir'); bm.to_mesh(me); bm.free()
    sf=[p for p in me.polygons if dins(p.center.y,p.center.z)>.0005]; T=Vector((0,.052,1.462)); Td=(T-C).normalized()
    acc=[]; s=0
    for p in sf: s+=p.area; acc.append(s)
    def arrel():
        import bisect
        p=sf[bisect.bisect(acc,random.random()*s)]; vs=[me.vertices[i].co for i in p.vertices]; a,b=random.random(),random.random()
        return (vs[0]*(1-a)+vs[1]*a)*(1-b)+(vs[3]*(1-a)+vs[2]*a)*b if len(vs)==4 else (vs[0]+vs[1]+vs[2])/3
    verts=[];faces=[];uvs=[]
    def cinta(cam,w0,q,u2=1.,v0=0,v1=1):
        b0=len(verts); n=len(cam)
        for i,(p,nr) in enumerate(cam):
            t=(cam[min(i+1,n-1)][0]-cam[max(i-1,0)][0]).normalized(); x=t.cross(nr).normalized(); w=w0*(.75+.25*math.sin(math.pi*min(1,i/(n-1)*1.3)))
            verts.extend((p-x*w/2,p+x*w/2)); v=v0+(v1-v0)*i/(n-1); uvs.extend(((q/4+.004,v),((q+1)/4-.004,v)))
        for i in range(n-1): k=b0+2*i; faces.append((k,k+1,k+3,k+2))
    def cami(r,alt,nn=13,mou=0.):
        d0=(r-C).normalized(); ang=d0.angle(Td); baix=max(0,min(1,(1.56-r.z)/.07)); out=[]; rr=(r-C).length; costat=0; f=random.random()*9; l0=math.asin(max(-1,min(1,d0.x))); f0=math.atan2(-d0.y,d0.z); fT=math.atan2(-Td.y,Td.z); costat=max(0,min(1,(abs(l0)-.55)/.45)); costat=costat*costat*(3-2*costat)   # als costats, recte enrere: el cami pel capdamunt hi faria un remoli
        for i in range(nn):
            t=i/(nn-1); ph=f0+(fT-f0)*t; la=l0*(1-t**1.6); d=Vector((math.sin(la),-math.sin(ph)*math.cos(la),math.cos(ph)*math.cos(la))); g=d0.slerp(Td,t); d=(d*(1-costat)+g*costat).normalized(); x=rad(d); rr=x if x and (i==0 or abs(x-rr)<.03) else rr
            h=alt*min(1,t*5+.12)*(1+.5*t)+.0032*min(1,t*9+.28); p=C+d*(rr+h)
            if mou: p+=Vector((noise.noise(Vector((f,t*3,0))),noise.noise(Vector((f,t*3,5))),noise.noise(Vector((f,t*3,9)))))*mou*t
            out.append((p,d))
        # suavitza
        for _ in range(2): out=[out[0]]+[((out[i-1][0]+out[i][0]*2+out[i+1][0])/4,out[i][1]) for i in range(1,nn-1)]+[out[-1]]
        # els blens de la templa i la patilla passen per sobre de l'orella, no a traves
        if r.y<-.04 and abs(r.x)>.045:
            for i in range(1,nn):
                p,d=out[i]; zm=1.5085-((p.y+.045)/.030)**2*.026
                if abs(p.x)>.03 and p.z<zm: p=p.copy(); p.z+=(zm-p.z)*min(1,i/2); d=(p-C).normalized(); x=rad(d); out[i]=(C+d*((x if x and x<.12 else (p-C).length)+.003+alt),d)
        # ni la suavitzada ni la corda entre dos punts poden enfonsar el blen dins del cap
        for i in range(1,nn-1):
            p,_=out[i]; d=(p-C).normalized(); x=rad(d)
            if x and (p-C).length-x<.03: p=C+d*max((p-C).length,x+.0012+alt*.5+.0012*min(1,i/3)); out[i]=(p,d)
        return out
    for i in range(1200 if joc else 2100):
        r=arrel(); cinta(cami(r,.0015+.0065*random.random()**1.3,NN),random.uniform(.009,.015) if joc else random.uniform(.007,.013),random.randrange(3))
    # la linia del front: arrels a la vora del cabell
    sfs=set(p.index for p in sf); cnt={}
    for p in sf:
        for a,b in p.edge_keys: cnt[(a,b)]=cnt.get((a,b),0)+1
    vora=[k for k,n in cnt.items() if n==1 and me.vertices[k[0]].co.z>1.43 and all(abs(dins(me.vertices[i].co.y,me.vertices[i].co.z))<.005 for i in k)]
    for i in range(700 if joc else 1100):
        a,b=random.choice(vora); r=me.vertices[a].co.lerp(me.vertices[b].co,random.random()); r=r+(T-r)*random.random()*.10; cinta(cami(r,.0015+.004*random.random(),NN),random.uniform(.004,.009),random.randrange(4))
    for i in range(45): cinta(cami(arrel(),.007+.004*random.random(),NN,.012),.0035,3)
    def obj(nom):
        m=bpy.data.meshes.new(nom); m.from_pydata(verts,[],faces); l=m.uv_layers.new(name='uv'); 
        for lp in m.loops: l.data[lp.index].uv=uvs[lp.vertex_index]
        o=bpy.data.objects.new(nom,m); bpy.context.scene.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in m.polygons]; return o
    cb=obj('cabell')
    # normals cap enfora: el cabell es llegeix com un volum
    cb.data.normals_split_custom_set_from_vertices([((v.co-C).normalized()+Vector((0,0,.05))).normalized() for v in cb.data.vertices])
    verts.clear();faces.clear();uvs.clear()
    # la trena: cap enrere i avall, recolzada a l'esquena
    L=.33; N=150; ce=[]
    for i in range(N):
        s=i/(N-1); y=.052+.016*math.sin(min(1,s*3)*math.pi/2); z=1.470-L*s; p=Vector((.004*math.sin(s*5),y,z)); y2=recolza(p) if recolza else None
        if y2 is not None: p.y=max(p.y,y2+.014)
        ce.append(p)
    for _ in range(14): ce=[ce[0]]+[(ce[i-1]+ce[i]*2+ce[i+1])/4 for i in range(1,N-1)]+[ce[-1]]
    K=10; pas=.052
    for m in range(3):
        b0=len(verts)
        for i in range(N):
            s=i/(N-1); t=(ce[min(i+1,N-1)]-ce[max(i-1,0)]).normalized(); x=Vector((1,0,0)); n=x.cross(t).normalized(); x=t.cross(n)
            th=2*math.pi*(L*s/pas/2+m/3); g=(.0155*(1-.5*s))*min(1,.55+s*6) if s<.9 else .0078*(1-(s-.9)*2); A=g*.95 if s<.9 else g*.2
            c=ce[i]+x*A*math.sin(th)+n*g*.50*math.sin(2*th)
            for k in range(K):
                a=2*math.pi*k/K; fl=1+.06*noise.noise(Vector((k*1.7,s*30,m*7))); verts.append(c+(x*math.cos(a)*g*.72+n*math.sin(a)*g*.60)*fl); uvs.append((k/K*.5+m*.17,s*2.2))
        for i in range(N-1):
            for k in range(K): a=b0+i*K+k; b=b0+i*K+(k+1)%K; faces.append((a,b,b+K,a+K))
    tr=obj('trena')
    l=tr.data.uv_layers[0]
    for p in tr.data.polygons:
        us=[l.data[i].uv[0] for i in p.loop_indices]
        if max(us)-min(us)>.3:
            for i in p.loop_indices:
                if l.data[i].uv[0]<min(us)+.2: l.data[i].uv[0]+=.5
    verts.clear();faces.clear();uvs.clear()
    # pels solts de la trena i la punta
    for i in range(170):
        punta=i<90; s0=.9 if punta else random.random()*.85; j=int(s0*(N-1)); ln=random.uniform(.05,.085) if punta else random.uniform(.02,.05); a=random.uniform(0,6.28); rr=.004 if punta else .0135*(1-.5*s0); dv=Vector((math.cos(a),math.sin(a)*.8,0)); p=ce[j]+dv*rr; cam=[]
        for k in range(6): t=k/5; cam.append((p+Vector((0,0,-ln*t))+dv*(.004*math.sin(t*3) if punta else .009*t*t)+Vector((noise.noise(Vector((i,t*2,0))),noise.noise(Vector((i,t*2,4))),0))*.006*t,dv))
        cinta(cam,.007 if punta else .003,random.randrange(3) if punta else 3)
    pt=obj('puntes')
    bpy.ops.mesh.primitive_torus_add(major_radius=.0085,minor_radius=.0035,major_segments=14,minor_segments=6,location=ce[int(.895*N)]); go=bpy.context.object; go.name='goma'; go.data.transform(go.matrix_world); go.matrix_world=Matrix()
    return cb,tr,pt,go
