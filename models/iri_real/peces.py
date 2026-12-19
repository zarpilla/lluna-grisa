# el que es cus o es munta a sobre de la roba simulada
import bpy,bmesh,math,os
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
B=os.path.expanduser('~/.cache/tebia-tmp/mh/')
def obj(nom,vs,fs,uv=None,suau=True):
    m=bpy.data.meshes.new(nom); m.from_pydata(vs,[],fs); m.update()
    if uv:
        l=m.uv_layers.new(name='cinta')
        for lp in m.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    o=bpy.data.objects.new(nom,m); bpy.context.scene.collection.objects.link(o); [setattr(p,'use_smooth',suau) for p in m.polygons]; return o
def voltes(o):
    bm=bmesh.new(); bm.from_mesh(o.data); es={e for e in bm.edges if e.is_boundary}; out=[]
    while es:
        e=es.pop(); c=[e.verts[0],e.verts[1]]
        while True:
            q=next((x for x in c[-1].link_edges if x in es),None)
            if not q: break
            es.discard(q); c.append(q.other_vert(c[-1]))
        out.append([v.co.copy() for v in (c[:-1] if c[0] is c[-1] else c)])
    bm.free(); return [x for x in out if len(x)>20]
def remostra(P,n):
    P=P+[P[0]]; L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    out=[];j=0
    for i in range(n):
        s=L[-1]*i/n
        while L[j+1]<s: j+=1
        out.append(P[j].lerp(P[j+1],(s-L[j])/max(1e-6,L[j+1]-L[j])))
    for _ in range(4): out=[(out[i-1]+out[i]*2+out[(i+1)%n])/4 for i in range(n)]
    return out,L[-1]
def banda(nom,P,perfil,n=96,soroll=0.,eix=None):
    """anells a partir d'una vora: perfil=[(al llarg de l'eix, cap enfora)]"""
    P,L=remostra(P,n); C=sum(P,Vector())/n; vs=[];uv=[]
    for j,(h,r) in enumerate(perfil):
        for i,p in enumerate(P):
            d=p-C; d=(d-eix*d.dot(eix)).normalized(); q=p+eix*h+d*r
            if soroll: q+=d*noise.noise(q*55)*soroll+Vector((0,0,1))*noise.noise(q*48+Vector((9,0,0)))*soroll
            vs.append(q); uv.append((i/n*L,h+r*.3))
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(perfil)-1) for i in range(n)]
    for i,x in enumerate(uv): pass
    o=obj(nom,vs,fs,uv); l=o.data.uv_layers[0]
    for p in o.data.polygons:
        us=[l.data[k].uv[0] for k in p.loop_indices]
        if max(us)-min(us)>L/2:
            for k in p.loop_indices:
                if l.data[k].uv[0]<L/2: l.data[k].uv[0]+=L
    return o
def caixa(nom,c,mida,r=.02,rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0)); o=bpy.context.object; o.name=nom; o.scale=mida; bpy.ops.object.transform_apply(scale=True)
    m=o.modifiers.new('b','BEVEL'); m.width=r; m.segments=4; bpy.ops.object.modifier_apply(modifier='b'); M=Matrix.Translation(c)@(rot.to_matrix().to_4x4() if rot else Matrix()); o.data.transform(M); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
def tub(nom,P,r,k=10,ondes=0.):
    for _ in range(3): P=[P[0]]+sum([[a.lerp(b,.5),b] for a,b in zip(P,P[1:])],[]); P=[P[0]]+[(P[i-1]+P[i]*2+P[i+1])/4 for i in range(1,len(P)-1)]+[P[-1]]
    vs=[];n=len(P); u=Vector((0,0,1))
    for i in range(n):
        t=(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized(); a=t.cross(u); a=a.normalized() if a.length>.05 else Vector((1,0,0)); b=t.cross(a); rr=r*(1+(ondes if i%2 else 0)); vs+=[P[i]+(a*math.cos(6.2832*j/k)+b*math.sin(6.2832*j/k))*rr for j in range(k)]
    return obj(nom,vs,[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)])
def pegat(nom,bv,x0,x1,z0,z1,gruix,y0=-1,n=14,vora=.004,caiguda=0):
    """un tros cosit a sobre, projectat des del davant (y0=-1) o del darrere (1)"""
    vs=[];uv=[]; s=1 if y0<0 else -1
    for j in range(n+1):
        for i in range(n+1):
            u,v=i/n,j/n; x=x0+(x1-x0)*u; z=z0+(z1-z0)*v; h=bv.ray_cast(Vector((x,y0,z)),Vector((0,s,0)))[0]
            if h is None: h=Vector((x,vs[-1].y if vs else 0,z))
            d=min(u*(x1-x0),(1-u)*(x1-x0),v*(z1-z0),(1-v)*(z1-z0)) if x1>x0 else 0; k=-.002+(gruix+.002)*min(1,max(0,d)/vora); vs.append(h-Vector((0,s*(k),0))); uv.append((x-x0,z-z0))
    N=n+1; fs=[(j*N+i,j*N+i+1,(j+1)*N+i+1,(j+1)*N+i) for j in range(n) for i in range(n)]; fs=fs if s>0 else [f[::-1] for f in fs]; o=obj(nom,vs,fs,uv); o['mida']=(x1-x0,z1-z0); return o
# ---- materials (es cuinen despres)
def nodes(m): t=m.node_tree; return t,next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
def N(t,tipus,**k):
    n=t.nodes.new(tipus)
    for a,b in k.items():
        if a in n.bl_rna.properties: setattr(n,a,b)
    return n
def teixit(nom,base,clar,fosc,tex,esc,rug,fr=.5,costura=True,brut=None):
    """tela o cuir: gra de fotografia, desgastada on sobresurt i fosca als plecs; la brutícia puja des dels peus"""
    m=bpy.data.materials.new(nom); m.use_nodes=True; t,p=nodes(m); L=t.links.new
    co=N(t,'ShaderNodeTexCoord'); mp=N(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(esc,)*3; L(co.outputs['Object'],mp.inputs[0])
    def im(f,d): i=N(t,'ShaderNodeTexImage',projection='BOX',projection_blend=.3); i.image=bpy.data.images.load(B+f'tex/{tex}/{tex}_1K-JPG_{f}.jpg',check_existing=True); i.image.colorspace_settings.name='Non-Color' if d else 'sRGB'; L(mp.outputs[0],i.inputs[0]); return i
    ds=im('Displacement',True)
    def mescla(a,b,f,mode='MIX'):
        x=N(t,'ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for s,v in ((6,a),(7,b)):
            if isinstance(v,tuple): x.inputs[s].default_value=(*v,1)
            else: L(v,x.inputs[s])
        if isinstance(f,(int,float)): x.inputs[0].default_value=f
        else: L(f,x.inputs[0])
        return x.outputs[2]
    def rampa(v,a,b): r=N(t,'ShaderNodeMapRange',interpolation_type='SMOOTHSTEP'); r.inputs[1].default_value=a; r.inputs[2].default_value=b; L(v,r.inputs[0]); return r.outputs[0]
    def mul(a,b):
        r=N(t,'ShaderNodeMath',operation='MULTIPLY'); L(a,r.inputs[0]); 
        if isinstance(b,(int,float)): r.inputs[1].default_value=b
        else: L(b,r.inputs[1])
        return r.outputs[0]
    n1=N(t,'ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=7; n1.inputs['Detail'].default_value=8; n1.inputs['Roughness'].default_value=.65; L(co.outputs['Object'],n1.inputs[0])
    n2=N(t,'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=38; n2.inputs['Detail'].default_value=6; L(co.outputs['Object'],n2.inputs[0])
    g=N(t,'ShaderNodeNewGeometry'); ao=N(t,'ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.035
    us=mul(rampa(g.outputs['Pointiness'],.495,.545),rampa(n2.outputs[0],.35,.65))
    c=mescla(base,clar,mul(rampa(n1.outputs[0],.45,.72),.55)); c=mescla(c,fosc,mul(rampa(n1.outputs[0],.55,.28),.55)); c=mescla(c,clar,mul(us,.75)); c=mescla(fosc,c,rampa(ao.outputs['AO'],.15,.8))
    gr=N(t,'ShaderNodeMapRange'); gr.inputs[1].default_value=.2; gr.inputs[2].default_value=.8; gr.inputs[3].default_value=.78; gr.inputs[4].default_value=1.15; L(ds.outputs[0],gr.inputs[0]); c=mescla(c,gr.outputs[0],1,'MULTIPLY')
    if brut:
        sx=N(t,'ShaderNodeSeparateXYZ'); L(co.outputs['Object'],sx.inputs[0]); c=mescla(c,brut[0],mul(rampa(sx.outputs[2],brut[1],0.),mul(rampa(n1.outputs[0],.2,.7),brut[2])))
    al=ds.outputs[0]
    if costura:
        at=N(t,'ShaderNodeAttribute',attribute_name='costura'); c=mescla(c,fosc,at.outputs['Fac'])
        s=N(t,'ShaderNodeMath',operation='SUBTRACT'); L(al,s.inputs[0]); L(at.outputs['Fac'],s.inputs[1]); al=s.outputs[0]
    L(c,p.inputs['Base Color'])
    rr=N(t,'ShaderNodeMapRange'); rr.inputs[3].default_value=rug+.12; rr.inputs[4].default_value=rug-.10; L(n2.outputs[0],rr.inputs[0]); L(rr.outputs[0],p.inputs['Roughness'])
    b=N(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=fr; b.inputs['Distance'].default_value=.0012; L(al,b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); return m
def cintes(nom,col,fosc,pas,rug,tipus='ribs',met=0):
    m=bpy.data.materials.new(nom); m.use_nodes=True; t,p=nodes(m); L=t.links.new; uv=N(t,'ShaderNodeUVMap'); uv.uv_map='cinta'; sx=N(t,'ShaderNodeSeparateXYZ'); L(uv.outputs[0],sx.inputs[0])
    w=N(t,'ShaderNodeMath',operation='MULTIPLY'); w.inputs[1].default_value=6.2832/pas; L(sx.outputs[0 if tipus=='ribs' else 1],w.inputs[0]); s=N(t,'ShaderNodeMath',operation='SINE'); L(w.outputs[0],s.inputs[0]); r=N(t,'ShaderNodeMapRange'); r.inputs[1].default_value=-.7; r.inputs[2].default_value=.7; L(s.outputs[0],r.inputs[0])
    x=N(t,'ShaderNodeMix',data_type='RGBA'); x.inputs[6].default_value=(*fosc,1); x.inputs[7].default_value=(*col,1); L(r.outputs[0],x.inputs[0]); L(x.outputs[2],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rug; p.inputs['Metallic'].default_value=met
    b=N(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=1; b.inputs['Distance'].default_value=.002; L(r.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); return m
def pla(nom,col,rug,met=0,bony=0,esc=200,var=.25):
    m=bpy.data.materials.new(nom); m.use_nodes=True; t,p=nodes(m); L=t.links.new; co=N(t,'ShaderNodeTexCoord'); n=N(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=esc; n.inputs['Detail'].default_value=7; L(co.outputs['Object'],n.inputs[0])
    ao=N(t,'ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.03; r=N(t,'ShaderNodeMapRange'); r.inputs[3].default_value=1-var; r.inputs[4].default_value=1+var; r.inputs[1].default_value=.3; r.inputs[2].default_value=.7; L(n.outputs[0],r.inputs[0]); u=N(t,'ShaderNodeMath',operation='MULTIPLY'); a2=N(t,'ShaderNodeMapRange'); a2.inputs[3].default_value=.45; L(ao.outputs['AO'],a2.inputs[0]); L(r.outputs[0],u.inputs[0]); L(a2.outputs[0],u.inputs[1])
    x=N(t,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); x.inputs[0].default_value=1; x.inputs[6].default_value=(*col,1); L(u.outputs[0],x.inputs[7]); L(x.outputs[2],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rug; p.inputs['Metallic'].default_value=met
    if bony: b=N(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=bony; b.inputs['Distance'].default_value=.004; L(n.outputs[0],b.inputs['Height']); L(b.outputs[0],p.inputs['Normal'])
    return m
def costures(o,f):
    a=o.data.attributes.new('costura','FLOAT','POINT'); 
    for i,v in enumerate(o.data.vertices): a.data[i].value=f(v)
def bx(o,pare,pes={}):     # a quin os va (rigid)
    o['os']=pare
def fes(sc,rig,f,J,mat,posa):
    import a3
    g=f['jaqueta' if J else 'vestit']; noms={q.index:q.name for q in g.vertex_groups}; V=sorted(voltes(g),key=lambda P:-sum(p.z for p in P)/len(P)); print('voltes',[(len(P),round(sum(p.z for p in P)/len(P),2)) for P in V])
    # pessics de la simulacio: s'allisen nomes on el teixit fa angles impossibles
    bm=bmesh.new(); bm.from_mesh(g.data); bm.normal_update(); mal=set()
    for e in bm.edges:
        if len(e.link_faces)==2 and e.calc_face_angle(0)>1.2: mal.update(e.verts)
    for _ in range(2): mal|={e.other_vert(v) for v in mal for e in v.link_edges}
    mal=[v for v in mal if not v.is_boundary]; print('pessics',len(mal))
    for _ in range(40): bmesh.ops.smooth_vert(bm,verts=mal,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.to_mesh(g.data); bm.free()
    coll=V[0]; pu=sorted([P for P in V[1:] if sum(p.z for p in P)/len(P)>.6 and abs(sum(p.x for p in P)/len(P))>.17],key=lambda P:sum(p.x for p in P)); baix=[P for P in V[1:] if all(P is not q for q in pu)]
    if len(pu)==1: q=[Vector((-p.x,p.y,p.z)) for p in pu[0]]; pu=sorted(pu+[q],key=lambda P:sum(p.x for p in P)); print('puny, per simetria')
    bv=BVHTree.FromObject(g,bpy.context.evaluated_depsgraph_get()); pb=lambda n:rig.matrix_world@rig.pose.bones[n].head
    def linia(v):
        w=sum(q.weight for q in v.groups if noms[q.group].startswith(('upperarm','lowerarm'))); d=abs(w-.5); return max(0,1-d/.10)
    Zc=sum(p.z for p in coll)/len(coll); up=Vector((0,0,1)); cr=lambda l:(pb('hand_'+l)-pb('lowerarm_'+l)).normalized()
    if J:
        costures(g,linia)
        posa(g,teixit('cuir',(.20,.078,.030),(.36,.165,.075),(.050,.018,.009),'Leather037',4,.52,.5))
        f['cinturo']=banda('cinturo',max(baix,key=len),[(.006,-.002),(.0,-.001),(-.012,-.004),(-.03,-.007),(-.048,-.011),(-.054,-.014),(-.054,-.022)],160,eix=up); rib=cintes('punt',(.085,.036,.018),(.028,.012,.007),.0055,.9); posa(f['cinturo'],rib)
        for l,P in zip('rl',pu): f['puny_'+l]=banda('puny_'+l,P,[(-.006,.002),(.0,.001),(.012,-.003),(.03,-.006),(.042,-.008),(.044,-.013)],64,eix=cr(l)); posa(f['puny_'+l],rib)
        f['coll']=banda('coll',coll,[(-.022,.022),(-.018,.034),(-.008,.037),(.004,.031),(.014,.021),(.019,.010),(.015,.001),(.004,-.004),(-.01,-.004),(-.03,-.002)],120,.0065,up); posa(f['coll'],pla('borreguet',(.62,.52,.37),.95,bony=.8,esc=170,var=.3))
        z0=sum(p.z for p in max(baix,key=len))/len(max(baix,key=len)); zt=min(p.z for p in coll if abs(p.x)<.03)
        f['tapeta']=pegat('tapeta',bv,-.013,.030,z0-.0,zt-.004,.0045,n=26); posa(f['tapeta'],g.data.materials[0]); bt=BVHTree.FromObject(f['tapeta'],bpy.context.evaluated_depsgraph_get())
        f['crema']=pegat('crema',bv,-.020,-.012,z0-.0,zt-.004,.0035,n=26,vora=.001); posa(f['crema'],cintes('llauto',(.55,.42,.20),(.06,.045,.03),.0042,.35,'v',1))
        for i,x in (('r',-.093),('l',.093)):
            f['but_'+i]=pegat('but_'+i,bv,x-.045,x+.045,1.085,1.185,.0035); f['sol_'+i]=pegat('sol_'+i,bv,x-.048,x+.048,1.155,1.192,.0075)
            for k in ('but_','sol_'): posa(f[k+i],g.data.materials[0])
            f['bot_'+i]=caixa('bot_'+i,f['sol_'+i].data.vertices[2*15+7].co+Vector((0,-.004,0)),(.010,.006,.010),.0028); posa(f['bot_'+i],bpy.data.materials['llauto2'] if 'llauto2' in bpy.data.materials else pla('llauto2',(.5,.37,.17),.35,1))
        f['pegat']=pegat('pegat',bv,.070,.104,1.215,1.249,.0028,n=8); posa(f['pegat'],pla('groc',(.62,.40,.07),.85,bony=.3,esc=400))
        posa(f['mans'],teixit('guant',(.055,.026,.014),(.15,.08,.045),(.015,.007,.004),'Leather037',6,.55,.5,False))
        return
    # ---- el vestit de fora
    def juntes(v):
        x=max((q.weight,noms[q.group]) for q in v.groups); return linia(v)
    costures(g,juntes); POLS=(.20,.185,.165)
    tela=teixit('lona',(.47,.255,.085),(.60,.40,.20),(.13,.065,.025),'Fabric030',5,.86,.8,True,(POLS,.75,.8)); posa(g,tela); fosca=teixit('lona2',(.085,.075,.065),(.17,.15,.13),(.02,.018,.016),'Fabric030',5,.8,.8,False,(POLS,.5,.6)); gris=pla('metall',(.30,.30,.30),.42,.85,.04,260,.10); clar=pla('esmalt',(.55,.52,.45),.42,0,.03,240,.10); taronja=pla('taronja',(.50,.12,.03),.5,0,.03,240,.12); goma=pla('cautxu',(.035,.035,.036),.62)
    for l,P in zip('rl',pu): f['anell_'+l]=banda('anell_'+l,P,[(-.02,.001),(-.018,.006),(-.004,.007),(0,.004),(.006,.004),(.008,.007),(.016,.006),(.018,-.004)],48,eix=cr(l)); posa(f['anell_'+l],gris)
    # les polaines volten la vora del vestit i la bota, la que surti mes
    bt=[v.co for v in f['botes'].data.vertices]
    for i,P in enumerate(baix):
        Q,_=remostra(P,64); c0=sum(Q,Vector())/64; zz=c0.z; bb=[c for c in bt if c.x*c0.x>0 and abs(c.z-zz)<.04]; R_=[]
        for p in Q:
            d=p-c0; d.z=0; d.normalize(); e=Vector((-d.y,d.x,0)); rb=max([(c-c0).dot(d) for c in bb if abs((c-c0).dot(e))<.010 and (c-c0).dot(d)>0] or [0]); R_.append(max(Vector((p.x-c0.x,p.y-c0.y,0)).length,rb+.0065))
        for _ in range(3): R_=[max(R_[k],(R_[k-1]+R_[(k+1)%64])/2) for k in range(64)]
        for k,p in enumerate(Q): d=p-c0; d.z=0; d.normalize(); P_=c0+d*R_[k]; Q[k]=Vector((P_.x,P_.y,zz))
        baix[i]=Q
    for i,P in enumerate(baix): f[f'polaina{i}']=banda(f'polaina{i}',P,[(.024,-.006),(.020,.003),(.004,.005),(-.028,.005),(-.034,.003),(-.036,-.008)],64,eix=up); posa(f[f'polaina{i}'],fosca)
    C=sum(coll,Vector())/len(coll); ul=[v.co for v in f['ulls'].data.vertices]; ul=sum(ul,Vector())/len(ul); hd=Vector((0,ul.y+.078,ul.z-.008)); R=.150
    # el coll: un anell rodo de metall i, a sobre, el casc
    def anell(nom,c,perf,n=64,ax=(1,1)):
        vs=[c+Vector((math.cos(6.2832*i/n)*r*ax[0],math.sin(6.2832*i/n)*r*ax[1],h)) for h,r in perf for i in range(n)]; k=len(perf); return obj(nom,vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(k-1) for i in range(n)])
    cz=hd.z-.135; cc=Vector((0,(C.y+hd.y)/2,cz)); f['coll']=anell('coll',cc,[(-.055,.112),(-.03,.122),(-.004,.126),(0,.132),(.018,.132),(.022,.126),(.030,.124),(.030,.108)]); posa(f['coll'],gris)
    f['pit']=banda('pit',coll,[(-.02,.012),(.0,.018),(.02,.015),(.035,.008)],96,eix=up); posa(f['pit'],tela)
    # casc: closca darrere i visera davant, d'una esfera una mica allargada
    def esf(u,v,r): return hd+Vector((math.sin(u)*math.cos(v)*r*.96,-math.cos(u)*math.cos(v)*r*1.04,math.sin(v)*r*1.06+.004))
    NU,NV=64,40; vf=lambda j:-1.02+(1.5708+1.02)*j/NV
    def tros(nom,si,r):
        vs=[esf(2*math.pi*i/NU,vf(j),r) for j in range(NV+1) for i in range(NU)]; fs=[]
        for j in range(NV):
            for i in range(NU):
                u=2*math.pi*(i+.5)/NU; u=u-2*math.pi if u>math.pi else u; v=vf(j+.5)
                if si(u,v): fs.append((j*NU+i,j*NU+(i+1)%NU,(j+1)*NU+(i+1)%NU,(j+1)*NU+i))
        o=obj(nom,vs,fs); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005); bm.to_mesh(o.data); bm.free(); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
    dins=lambda u,v:(abs(u)/1.28)**3.2+(abs(v-.06)/(.80))**3.2<1
    f['visera']=tros('visera',lambda u,v:dins(u*.97,(v-.06)*.97+.06),R*.985); c=f['closca']=tros('closca',lambda u,v:not dins(u,v),R); posa(c,clar)
    m=c.modifiers.new('g','SOLIDIFY'); m.thickness=.007; m.offset=1; bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.context.view_layer.objects.active=c; bpy.ops.object.modifier_apply(modifier='g')
    mv=bpy.data.materials.new('visera'); mv.use_nodes=True; t,p=nodes(mv); p.inputs['Base Color'].default_value=(.9,.78,.55,1); p.inputs['Roughness'].default_value=.05; p.inputs['Transmission Weight'].default_value=1; p.inputs['IOR'].default_value=1.02; p.inputs['Alpha'].default_value=.25; p.inputs['Coat Weight'].default_value=1; posa(f['visera'],mv)
    # marc de la visera
    cam=[]
    for i in range(72):
        a=2*math.pi*i/72; ca,sa=math.cos(a),math.sin(a); q=(abs(ca)**3.2+abs(sa)**3.2)**(-1/3.2); cam.append(esf(1.28*q*ca,.06+.80*q*sa,R+.004))
    k=8; vs=[]
    for i in range(72):
        tg=(cam[(i+1)%72]-cam[i-1]).normalized(); nr=(cam[i]-hd).normalized(); x=tg.cross(nr); vs+=[cam[i]+(x*math.cos(6.2832*j/k)*.0085+nr*math.sin(6.2832*j/k)*.006) for j in range(k)]
    f['marc']=obj('marc',vs,[(i*k+j,i*k+(j+1)%k,((i+1)%72)*k+(j+1)%k,((i+1)%72)*k+j) for i in range(72) for j in range(k)]); posa(f['marc'],goma)
    for s in (1,-1): f[f'orella{s}']=caixa(f'orella{s}',hd+Vector((s*R*1.0,.035,-.005)),(.028,.06,.06),.012); posa(f[f'orella{s}'],taronja)
    f['llanterna']=caixa('llanterna',hd+Vector((R*.86,-.055,.085)),(.034,.055,.034),.012); posa(f['llanterna'],gris)
    # motxilla
    def darrere(x,z): h=bv.ray_cast(Vector((x,1,z)),Vector((0,-1,0)))[0]; return h.y if h else 0
    yb=max(darrere(0,z) for z in (1.0,1.1,1.2)); mo=Vector((0,yb+.066,1.10)); f['motxilla']=caixa('motxilla',mo,(.29,.13,.40),.03); posa(f['motxilla'],clar); f['tapa']=caixa('tapa',mo+Vector((0,.062,-.04)),(.20,.02,.24),.008); posa(f['tapa'],fosca)
    for s in (1,-1): f[f'ampolla{s}']=tub(f'ampolla{s}',[mo+Vector((s*.172,0,z)) for z in (-.185,-.18,-.08,.08,.165,.17)],.040,18); posa(f[f'ampolla{s}'],taronja); f[f'cap{s}']=caixa(f'cap{s}',mo+Vector((s*.172,0,.185)),(.05,.05,.03),.01); posa(f[f'cap{s}'],gris); f[f'cul{s}']=caixa(f'cul{s}',mo+Vector((s*.172,0,-.185)),(.066,.066,.02),.009); posa(f[f'cul{s}'],gris)
    f['manega']=tub('manega',[mo+Vector((.06,.0,.20)),mo+Vector((.09,-.01,.26)),cc+Vector((.135,.07,.0)),cc+Vector((.125,.03,.008))],.011,10,.16); posa(f['manega'],goma)
    # corretges, caixa del pit i genolleres
    for s in (1,-1):
        vs=[];uv=[];pts=[]
        for i in range(25):
            a=i/24*math.pi; y=-math.cos(a); z=1.02+.0*i; 
        for z in [.95+.02*i for i in range(19)]:
            h=bv.ray_cast(Vector((s*.095,-1,z)),Vector((0,1,0)))[0]
            if h: pts.append(h+Vector((0,-.006,0)))
        top=bv.ray_cast(Vector((s*.098,.0,2)),Vector((0,0,-1)))[0]; pts=[p for p in pts if p.z<top.z-.03]+[top+Vector((0,-.035,.004)),top+Vector((0,0,.007)),top+Vector((0,.04,.002)),Vector((s*.098,darrere(s*.098,top.z-.05)+.006,top.z-.05)),Vector((s*.098,yb+.01,mo.z+.16))]
        for i,p in enumerate(pts):
            for q in (-1,1): vs.append(p+Vector((q*.019,0,0))); uv.append((q*.019,i*.02))
        o=obj(f'corretja{s}',vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(pts)-1)],uv); m=o.modifiers.new('g','SOLIDIFY'); m.thickness=.005; m.offset=0; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='g'); f[f'corretja{s}']=o; posa(o,fosca)
    h=bv.ray_cast(Vector((0,-1,1.09)),Vector((0,1,0)))[0]; pc=h+Vector((0,-.028,0)); f['caixeta']=caixa('caixeta',pc,(.165,.062,.105),.012); posa(f['caixeta'],clar)
    for i,(x,z,mt) in enumerate(((-.05,.022,gris),(-.015,.022,gris),(.045,.02,goma),(-.05,-.025,taronja))): f[f'boto{i}']=caixa(f'boto{i}',pc+Vector((x,-.034,z)),(.022,.014,.022) if i<2 or i==3 else (.055,.006,.034),.0045 if i!=2 else .002); posa(f[f'boto{i}'],mt)
    f['manega2']=tub('manega2',[pc+Vector((.075,-.005,.0)),pc+Vector((.13,-.02,.03)),cc+Vector((.15,-.07,-.05)),cc+Vector((.11,-.075,.0))],.009,10,.16); posa(f['manega2'],goma)
    P=[]
    for i in range(96):
        a=6.2832*i/96; d=Vector((math.cos(a),math.sin(a),0)); h=bv.ray_cast(Vector((0,0,.945))+d*.205,-d)[0]; P.append(h if h else P[-1])
    f['cinturo']=banda('cinturo',P,[(-.022,-.002),(-.020,.006),(.020,.006),(.022,-.002)],96,eix=up); posa(f['cinturo'],fosca)
    f['sivella']=caixa('sivella',min(P,key=lambda p:p.y+abs(p.x))+Vector((0,-.010,0)),(.052,.012,.042),.004); posa(f['sivella'],gris)
    for s in (1,-1):
        bx_=min(P,key=lambda p:(p-Vector((s*.15,-.03,.945))).length); f[f'bossa{s}']=caixa(f'bossa{s}',bx_+Vector((s*.018,-.01,-.055)),(.05,.10,.115),.012); posa(f[f'bossa{s}'],fosca)
    # botes i guants, mes gruixuts
    for n_,gr in (('botes',.006),('mans',.0055)):
        o=f[n_]; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004)
        for _ in range(5 if n_=='mans' else 1): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.35,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        bm.normal_update(); 
        for v in bm.verts: v.co+=v.normal*gr
        bm.to_mesh(o.data); bm.free()
    posa(f['mans'],fosca); posa(f['botes'],teixit('bota',(.10,.075,.05),(.24,.19,.14),(.025,.018,.012),'Leather037',5,.65,.6,False,(POLS,.35,.9)))
    for k in ('pantalons','trena','puntes','goma'): bpy.data.objects.remove(f.pop(k),do_unlink=True)
