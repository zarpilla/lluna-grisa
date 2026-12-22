# el cabell de la Vet: estirat cap amunt, amb la clenxa al mig, i dos monyos de corda torçada a dalt del cap; i les ulleres de
# treball, amb la tira de cuir, posades al cap. Coordenades de repòs de MakeHuman (cap dret). Ve de models/iri_real/cabell.py.
import bpy,bmesh,math,random,os
import numpy as np
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
def textura(path):
    """les cintes (cabell, quatre columnes amb transparència) i la corda dels monyos (opaca): negre, amb reflexos freds"""
    rng=np.random.default_rng(7); N=1024; W=512; out=np.zeros((N,W,4),np.float32); col=np.zeros((N,W)); alf=np.zeros((N,W))
    yy=np.arange(N)[:,None]/N
    for m in range(900):
        x0=rng.random()*W; amp=rng.normal()*5; fr=rng.random()*1.5+.4; ph=rng.random()*7; w=rng.random()*.8+.7; c=rng.random()
        xs=x0+amp*np.sin(yy[:,0]*fr*6.28+ph); d=np.abs((np.arange(W)[None]-xs[:,None]+W/2)%W-W/2); k=np.clip(1.2-d/w,0,1); col=col*(1-k)+(.25+.75*c)*k
    for q in range(4):
        a,b=q*W//4,(q+1)*W//4; u=(np.arange(b-a)+.5)/(b-a); dens=np.clip((.5-np.abs(u-.5))*(3.2 if q<3 else 1.5),0,1)
        fil=np.repeat(rng.random(43),3)[:b-a]; fil=np.pad(fil,(0,max(0,b-a-len(fil))),'edge'); punta=np.clip((1-yy[:,0])*5,0,1)*np.clip(yy[:,0]*14,0,1)
        alf[:,a:b]=np.clip((dens[None]*punta[:,None]*1.25-fil[None]*.85)*6,0,1)
    A=np.array([.006,.005,.005]); Z=np.array([.050,.042,.040]); out[...,:3]=A+(Z-A)*col[...,None]**1.7; out[...,3]=alf
    def desa(nom,arr):
        im=bpy.data.images.new(nom,W,N,alpha=True); im.colorspace_settings.name='sRGB'; s=np.clip(arr.copy(),0,1); s[...,:3]=np.where(s[...,:3]<.0031308,s[...,:3]*12.92,1.055*s[...,:3]**(1/2.4)-.055); im.pixels.foreach_set(s.ravel()); im.filepath_raw=path+nom+'.png'; im.file_format='PNG'; im.save(); return im
    op=out.copy(); op[...,3]=1; return desa('cabell',out),desa('monyo',op)
# el cap de la Vet és 3,4 cm més amunt que el de l'Iri: la mateixa línia del cabell, pujada; amb la cara nova (2026-12-22) el cap baixa 2,7 cm (CAPZ)
CAPZ=-.027
DZ=.034+CAPZ
FRONT=float(os.environ.get('FRONT','.008'))   # quant baixa la línia del cabell al front (a les temples, res)
def _baixa(y): return FRONT*min(1,max(0,(-.075-y)/.035))
LINIA=[(y,z+DZ-_baixa(y) if z<1.69 else 1.75) for y,z in [(-.20,1.600),(-.135,1.5815),(-.1215,1.5765),(-.1125,1.555),(-.104,1.543),(-.095,1.534),(-.0895,1.521),(-.087,1.508),(-.081,1.495),(-.071,1.483),(-.064,1.474),(-.058,1.474),(-.050,1.487),(-.036,1.487),(-.029,1.474),(-.025,1.461),(-.017,1.450),(-.004,1.441),(.012,1.434),(.10,1.428),(.10,1.70),(-.20,1.70)]]
def dins(y,z):
    """distància amb signe a la línia (positiva, dins del cabell); val per a nombres i per a matrius"""
    y=np.asarray(y,float); z=np.asarray(z,float); d=np.full(y.shape,9.); s=np.zeros(y.shape,bool); n=len(LINIA)
    for i in range(n):
        (ay,az),(by,bz)=LINIA[i],LINIA[(i+1)%n]; ey,ez=by-ay,bz-az; t=np.clip(((y-ay)*ey+(z-az)*ez)/(ey*ey+ez*ez),0,1); d=np.minimum(d,np.hypot(y-ay-ey*t,z-az-ez*t))
        if az!=bz: s^=((az>z)!=(bz>z))&(y<(by-ay)*(z-az)/(bz-az)+ay)
    return np.where(s,d,-d)
C=Vector((0,-.037,1.559+CAPZ))
def fes(cos,joc=False):
    NN=11 if joc else 13; random.seed(5); me=cos.data
    earg=cos.vertex_groups['ears'].index; ear=[any(g.group==earg for g in v.groups) for v in me.vertices]
    cap=[p for p in me.polygons if all(me.vertices[i].co.z>1.41+CAPZ for i in p.vertices) and not any(ear[i] for i in p.vertices)]
    bv=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices[:] for p in cap])
    def rad(d):
        h=bv.ray_cast(C+d*.4,-d)[0]
        return (h-C).length if h else None
    # on van els monyos: a dalt, una mica enrere i a cada costat
    MON={}
    for s in (1,-1):
        d=Vector((s*.62,.30,.73)).normalized(); MON[s]=(C+d*rad(d),d)
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if ear[v.index] or v.co.z<1.41+DZ*.9 or v.co.y<-.16],context='VERTS')
    bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=3,use_grid_fill=True); me=bpy.data.meshes.new('cuir'); bm.to_mesh(me); bm.free()
    sf=[p for p in me.polygons if dins(p.center.y,p.center.z)>.0005]
    acc=[]; s=0
    for p in sf: s+=p.area; acc.append(s)
    def arrel():
        import bisect
        p=sf[bisect.bisect(acc,random.random()*s)]; vs=[me.vertices[i].co for i in p.vertices]; a,b=random.random(),random.random()
        return (vs[0]*(1-a)+vs[1]*a)*(1-b)+(vs[3]*(1-a)+vs[2]*a)*b if len(vs)==4 else (vs[0]+vs[1]+vs[2])/3
    verts=[];faces=[];uvs=[]
    def cinta(cam,w0,q,v0=0,v1=1):
        b0=len(verts); n=len(cam)
        for i,(p,nr) in enumerate(cam):
            t=(cam[min(i+1,n-1)][0]-cam[max(i-1,0)][0]).normalized(); x=t.cross(nr).normalized(); w=w0*(.75+.25*math.sin(math.pi*min(1,i/(n-1)*1.3)))
            verts.extend((p-x*w/2,p+x*w/2)); v=v0+(v1-v0)*i/(n-1); uvs.extend(((q/4+.004,v),((q+1)/4-.004,v)))
        for i in range(n-1): k=b0+2*i; faces.append((k,k+1,k+3,k+2))
    def cami(r,alt,nn=13,mou=0.):
        # del naixement al monyo del seu costat, arran del cap (pel cercle màxim): la clenxa és al mig
        sd=1 if r.x>0 else -1; B,Td=MON[sd]; d0=(r-C).normalized(); out=[]; rr=(r-C).length; f=random.random()*9
        for i in range(nn):
            t=i/(nn-1); d=d0.slerp(Td,t*.97); x=rad(d); rr=x if x and (i==0 or abs(x-rr)<.03) else rr
            h=alt*min(1,t*5+.12)+.0032*min(1,t*9+.28); p=C+d*(rr+h)
            if mou: p+=Vector((noise.noise(Vector((f,t*3,0))),noise.noise(Vector((f,t*3,5))),noise.noise(Vector((f,t*3,9)))))*mou*t
            out.append((p,d))
        for _ in range(2): out=[out[0]]+[((out[i-1][0]+out[i][0]*2+out[i+1][0])/4,out[i][1]) for i in range(1,nn-1)]+[out[-1]]
        # per sobre de l'orella, no a través
        if r.y<-.04 and abs(r.x)>.045:
            for i in range(1,nn):
                p,d=out[i]; zm=1.5085+DZ-((p.y+.045)/.030)**2*.026
                if abs(p.x)>.03 and p.z<zm: p=p.copy(); p.z+=(zm-p.z)*min(1,i/2); d=(p-C).normalized(); x=rad(d); out[i]=(C+d*((x if x and x<.12 else (p-C).length)+.003+alt),d)
        for i in range(1,nn-1):
            p,_=out[i]; d=(p-C).normalized(); x=rad(d)
            if x and (p-C).length-x<.03: p=C+d*max((p-C).length,x+.0012+alt*.5+.0012*min(1,i/3)); out[i]=(p,d)
        return out
    for i in range(1200 if joc else 2100):
        r=arrel()
        if abs(r.x)<.003: continue
        cinta(cami(r,.0012+.005*random.random()**1.3,NN),random.uniform(.009,.015) if joc else random.uniform(.007,.013),random.randrange(3))
    sfs=set(p.index for p in sf); cnt={}
    for p in sf:
        for a,b in p.edge_keys: cnt[(a,b)]=cnt.get((a,b),0)+1
    vora=[k for k,n in cnt.items() if n==1 and me.vertices[k[0]].co.z>1.43+DZ and all(abs(dins(me.vertices[i].co.y,me.vertices[i].co.z))<.005 for i in k)]
    for i in range(700 if joc else 1100):
        a,b=random.choice(vora); r=me.vertices[a].co.lerp(me.vertices[b].co,random.random())
        if abs(r.x)<.003: continue
        cinta(cami(r,.0012+.0035*random.random(),NN),random.uniform(.004,.009),random.randrange(4))
    for i in range(40):
        r=arrel()
        if abs(r.x)>.003: cinta(cami(r,.006+.004*random.random(),NN,.010),.0035,3)
    def obj(nom):
        m=bpy.data.meshes.new(nom); m.from_pydata(verts,[],faces); l=m.uv_layers.new(name='uv')
        for lp in m.loops: l.data[lp.index].uv=uvs[lp.vertex_index]
        o=bpy.data.objects.new(nom,m); bpy.context.scene.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in m.polygons]; return o
    cb=obj('cabell')
    cb.data.normals_split_custom_set_from_vertices([((v.co-C).normalized()+Vector((0,0,.05))).normalized() for v in cb.data.vertices])
    verts.clear();faces.clear();uvs.clear()
    # els monyos: una corda de tres cabdells torçada, enrotllada en espiral, de la base cap amunt i cap endins
    for sd,(B,n) in MON.items():
        e1=n.cross(Vector((0,1,0))).normalized(); e2=n.cross(e1); M=520 if joc else 1500; ce=[]; VOLTES=3.4
        for i in range(M):
            s=i/(M-1); th=s*VOLTES*2*math.pi+(0 if sd>0 else math.pi); ro=.031*(1-.78*s**1.15); hz=.004+.036*math.sin(min(1,s*1.05)*math.pi/2)
            ce.append(B+n*hz+(e1*math.cos(th)+e2*math.sin(th))*ro)
        K=6 if joc else 8; pas=.026; L=sum((ce[i+1]-ce[i]).length for i in range(M-1)); acu=0.
        for m in range(3):
            b0=len(verts); acu=0.
            for i in range(M):
                s=i/(M-1)
                if i: acu+=(ce[i]-ce[i-1]).length
                t=(ce[min(i+1,M-1)]-ce[max(i-1,0)]).normalized(); x=(B+n*.02-ce[i]); x=(x-t*x.dot(t)).normalized(); nn_=t.cross(x)
                th=2*math.pi*(acu/pas+m/3); g=.0105*(1-.35*s)*min(1,.6+s*12)
                c=ce[i]+(x*math.cos(th)+nn_*math.sin(th))*g*.30
                for k in range(K):
                    a=2*math.pi*k/K; fl=1+.06*noise.noise(Vector((k*1.7,s*60,m*7+sd))); verts.append(c+(x*math.cos(a)+nn_*math.sin(a))*g*.78*fl); uvs.append((k/K*.5+m*.17,acu/L*14))
            for i in range(M-1):
                for k in range(K): a=b0+i*K+k; b=b0+i*K+(k+1)%K; faces.append((a,b,b+K,a+K))
    mo=obj('monyos')
    l=mo.data.uv_layers[0]
    for p in mo.data.polygons:
        us=[l.data[i].uv[0] for i in p.loop_indices]
        if max(us)-min(us)>.3:
            for i in p.loop_indices:
                if l.data[i].uv[0]<min(us)+.2: l.data[i].uv[0]+=.5
    verts.clear();faces.clear();uvs.clear()
    # les ulleres: la tira rodeja el cap per sobre del cabell (davant, al capdamunt del front; darrere, sota els monyos)
    tira=[]; NT=96
    for i in range(NT):
        a=2*math.pi*i/NT; dh=Vector((math.sin(a),-math.cos(a),0)); el=math.radians(52-30*(1-math.cos(a))/2)      # a=0, davant
        d=(dh*math.cos(el)+Vector((0,0,math.sin(el)))).normalized(); x=rad(d) or .1; tira.append(C+d*(x+.0085))
    for _ in range(6): tira=[(tira[i-1]+tira[i]*2+tira[(i+1)%NT])/4 for i in range(NT)]
    tv=[]; tf=[]
    for i,p in enumerate(tira):
        t=(tira[(i+1)%NT]-tira[i-1]).normalized(); nr=(p-C).normalized(); up=t.cross(nr).normalized()
        for a,b in ((-.0125,-.0016),(.0125,-.0016),(.0125,.0016),(-.0125,.0016)): tv.append(p+up*a+nr*b)
    for i in range(NT):
        for k in range(4): a=i*4+k; b=i*4+(k+1)%4; c=((i+1)%NT)*4+(k+1)%4; d=((i+1)%NT)*4+k; tf.append((a,b,c,d))
    me_=bpy.data.meshes.new('tira'); me_.from_pydata(tv,[],tf); ti=bpy.data.objects.new('tira',me_); bpy.context.scene.collection.objects.link(ti)
    # les dues copes, sobre la tira al front, mirant enfora i amunt
    copes=[]; vidres=[]
    for s in (1,-1):
        a=s*.40; i=int(round(a/(2*math.pi)*NT))%NT; p=tira[i]; nr=(p-C).normalized(); t=(tira[(i+1)%NT]-tira[i-1]).normalized(); up=t.cross(nr).normalized()
        bpy.ops.mesh.primitive_cylinder_add(vertices=28,radius=.0215,depth=.016,location=(0,0,0)); cp=bpy.context.object
        bm=bmesh.new(); bm.from_mesh(cp.data); dalt=[v for v in bm.verts if v.co.z>0]
        for v in dalt: v.co.x*=.93; v.co.y*=.93
        bmesh.ops.inset_region(bm,faces=[f for f in bm.faces if f.normal.z>.9],thickness=.0035,depth=0); bm.to_mesh(cp.data); bm.free()
        m=Matrix((t,up,nr)).transposed().to_4x4(); m.translation=p+nr*.0085; cp.data.transform(m); cp.matrix_world=Matrix(); cp.name=f'copa{s}'; copes.append(cp)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=10,radius=.017,location=(0,0,0)); vd=bpy.context.object; bm=bmesh.new(); bm.from_mesh(vd.data)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<.0125],context='VERTS'); bm.to_mesh(vd.data); bm.free(); vd.data.transform(Matrix.Translation((0,0,-.0045))); vd.data.transform(m); vd.matrix_world=Matrix(); vd.name=f'vidre{s}'; vidres.append(vd)
    # el pont entre les dues copes
    p1,p2=copes[0].data.vertices[0].co,copes[1].data.vertices[0].co
    bpy.ops.object.select_all(action='DESELECT')
    for o in copes: o.select_set(True)
    bpy.context.view_layer.objects.active=copes[0]; bpy.ops.object.join(); cp=copes[0]; cp.name='copes'
    bpy.ops.object.select_all(action='DESELECT')
    for o in vidres: o.select_set(True)
    bpy.context.view_layer.objects.active=vidres[0]; bpy.ops.object.join(); vd=vidres[0]; vd.name='vidres'
    for o in (ti,cp,vd): [setattr(p,'use_smooth',True) for p in o.data.polygons]
    return cb,mo,ti,cp,vd
