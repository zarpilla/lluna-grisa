# la Vet, etapa 3: munta-ho tot en postura (cabell, ulleres, mànigues arremangades, cinturó i eines) i, cridat sol, en fa vistes
#   bash run.sh v3.py <prefix> <vistes, separades per comes>
import bpy,bmesh,sys,os,json,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
import cabell
B=os.path.expanduser('~/.cache/tebia-tmp/vet/'); P=B+'packs/'; TX=B+'tex/'
def act(*os_):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=os_[0]
def illes(bm):
    vist=set(); out=[]
    for v in bm.verts:
        if v in vist: continue
        pila,c=[v],[]; vist.add(v)
        while pila:
            x=pila.pop(); c.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in vist: vist.add(y); pila.append(y)
        out.append(c)
    return out
def obj(nom,vs,fs):
    me=bpy.data.meshes.new(nom); me.from_pydata(vs,[],fs); o=bpy.data.objects.new(nom,me); bpy.context.scene.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in me.polygons]; return o
def anella(nom,cami,amp,gruix,tanca=True,seg=None):
    """una cinta amb gruix que segueix `cami` [(punt, normal enfora)]"""
    vs=[]; fs=[]; n=len(cami)
    for i,(p,nr) in enumerate(cami):
        t=(cami[(i+1)%n][0]-cami[i-1][0]) if tanca else (cami[min(i+1,n-1)][0]-cami[max(i-1,0)][0]); t.normalize(); up=t.cross(nr).normalized(); nr=up.cross(t).normalized()
        for a,b in ((-amp/2,0),(amp/2,0),(amp/2,gruix),(-amp/2,gruix)): vs.append(p+up*a+nr*b)
    for i in range(n if tanca else n-1):
        j=(i+1)%n
        for k in range(4): fs.append((i*4+k,i*4+(k+1)%4,j*4+(k+1)%4,j*4+k))
    return obj(nom,vs,fs)
def caixa(nom,c,mida,eixos,bisell=.004):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.name=nom; o.scale=mida; bpy.ops.object.transform_apply(scale=True)
    m=o.modifiers.new('b','BEVEL'); m.width=bisell; m.segments=3; act(o); bpy.ops.object.modifier_apply(modifier='b')
    M=Matrix(eixos).transposed().to_4x4(); M.translation=c; o.data.transform(M); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
def carrega(joc=False):
    bpy.ops.wm.open_mainfile(filepath=B+'e1.blend'); sc=bpy.context.scene; F1=sc['f1']; cos=bpy.data.objects['cos']; rig=next(o for o in bpy.data.objects if o.type=='ARMATURE' and o.name!='vet')
    sc.frame_set(F1); H=rig.matrix_world@rig.pose.bones['head'].matrix@rig.data.bones['head'].matrix_local.inverted()@rig.matrix_world.inverted()
    pel=cabell.fes(cos,joc)
    for o in pel: o.data.transform(H)
    n=bpy.data.objects; z0=rig.data.bones['neck_01'].head_local.z
    bb=lambda nom:rig.matrix_world@rig.pose.bones[nom].head
    # el cap, i els avantbraços i les mans (porta les mànigues arremangades): la resta del cos no hi cal
    def part(nom,si):
        o=cos.copy(); o.data=cos.data.copy(); o.name=nom; sc.collection.objects.link(o); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not si(v.co)],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
    wz=rig.data.bones['hand_l'].head_local; e=rig.data.bones['lowerarm_l'].head_local; d=(wz-e).normalized()
    # el coll de la granota: al clatell tapa fins a 6 cm per sobre de z0 i, si hi ha massa pell a sota, surt quan camina; al davant s'obre més avall
    tall=lambda y:z0-.035+.06*min(1,max(0,(y+.06)/.04))
    part('cap',lambda c:c.z>tall(c.y) and abs(c.x)<.115); part('mans',lambda c:(Vector((abs(c.x),c.y,c.z))-e).dot(d)>.02 and abs(c.x)>.25)
    bpy.data.objects.remove(cos,do_unlink=True)
    dg=bpy.context.evaluated_depsgraph_get(); fets={}
    for nom in ('cap','mans','ulls','celles','pestanyes','granota','botes'):
        o=n[nom]; me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); r=bpy.data.objects.new(nom+'_',me)
        for g in o.vertex_groups: r.vertex_groups.new(name=g.name)
        fets[nom]=r
    for nom in fets: bpy.data.objects.remove(n[nom],do_unlink=True)
    for nom,o in fets.items(): o.name=nom; sc.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    gr=fets['granota']
    # ---- les cames de la granota, per dins de les botes (com els pantalons de l'Iri, a iri_real/a3.py)
    o=gr; bx=[v.co for v in fets['botes'].data.vertices]
    N=48; zt=sorted(c.z for c in bx)[int(len(bx)*.995)]-.004; ALT=.075; print('bota',zt)
    def radis(cs,Cc,f=max):
        q=[[] for _ in range(N)]
        for c in cs: q[int((math.atan2(c.y-Cc[1],c.x-Cc[0])/math.tau+1)*N)%N].append(math.hypot(c.x-Cc[0],c.y-Cc[1]))
        r=[f(x) if x else 0. for x in q]
        for _ in range(N): r=[r[i] or max(r[i-1],r[(i+1)%N])*.999 for i in range(N)]
        for _ in range(3): r=[(r[i-1]+2*r[i]+r[(i+1)%N])/4 for i in range(N)]
        return r
    def mig(cs): return ((min(c.x for c in cs)+max(c.x for c in cs))/2,(min(c.y for c in cs)+max(c.y for c in cs))/2)
    for sg,c in ((1,'l'),(-1,'r')):
        cb=[q for q in bx if q.x*sg>0]; fr=lambda cs,z,h: [q for q in cs if abs(q.z-z)<h]; CB={}
        def bota(z):
            k=round(min(z,zt-.02)/.01)
            if k not in CB: q=fr(cb,k*.01,.02); Cc=mig(q); r_=radis(q,Cc,min); CB[k]=(Cc,[min(r_[i],1.03*sorted(r_[(i+j)%N] for j in range(-7,8))[7]) for i in range(N)])
            return CB[k]
        vs=[v for v in o.data.vertices if v.co.x*sg>0 and v.co.z<zt+ALT]; orig=[v.co.copy() for v in vs]; CC={}
        def cama(z):
            k=round(z/.01)
            if k not in CC: q=fr(orig,k*.01,.02); Cc=mig(q); CC[k]=(Cc,radis(q,Cc))
            return CC[k]
        for v,q in zip(vs,orig):
            Cc,rc=cama(q.z); Cb,rb=bota(q.z); a=math.atan2(q.y-Cc[1],q.x-Cc[0]); i=int((a/math.tau+1)*N)%N; rel=math.hypot(q.x-Cc[0],q.y-Cc[1])/max(rc[i],.005); R=(rb[i]-.005)*min(1,.9+.1*rel)
            k=1-max(0,min(1,(q.z-zt-.004)/(ALT-.004))); k=k*k*(3-2*k); v.co.x+=(Cb[0]+math.cos(a)*R-q.x)*k; v.co.y+=(Cb[1]+math.sin(a)*R-q.y)*k
            if q.z<zt+.03:
                for g in o.vertex_groups: g.remove([v.index])
                o.vertex_groups.get('calf_'+c).add([v.index],1,'REPLACE')
        bt=fets['botes']; alt=[v.index for v in bt.data.vertices if v.co.x*sg>0 and v.co.z>zt-.08]
        for g in bt.vertex_groups: g.remove(alt)
        bt.vertex_groups.get('calf_'+c).add(alt,1,'REPLACE')
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<zt-.065],context='VERTS'); bm.to_mesh(o.data); bm.free()
    # ---- les mànigues, arremangades fins sota el colze, amb el doblec
    peces={}
    for c,sg in (('l',1),('r',-1)):
        el=bb('lowerarm_'+c); ma=bb('hand_'+c); d=(ma-el).normalized(); TALL=.045
        bm=bmesh.new(); bm.from_mesh(gr.data); bm.verts.ensure_lookup_table()
        mort=[v for v in bm.verts if v.co.x*sg>.2 and (v.co-el).dot(d)>TALL]; bmesh.ops.delete(bm,geom=mort,context='VERTS')
        vora=[v.co.copy() for v in bm.verts if v.is_boundary and v.co.x*sg>.2 and (v.co-el).dot(d)>TALL-.04]
        bm.to_mesh(gr.data); bm.free()
        # el doblec: un anell gruixut al voltant de l'avantbraç, a l'altura del tall
        u=d.cross(Vector((0,0,1))).normalized(); w=d.cross(u); cami=[]; NV=40
        rr=[(v-el-d*(v-el).dot(d)) for v in vora]; Rm=max(.04,sum(r.length for r in rr)/max(1,len(rr)))
        for i in range(NV):
            a=2*math.pi*i/NV; dir_=u*math.cos(a)+w*math.sin(a); r=max([x.length for x in rr if x.normalized().dot(dir_)>.95] or [Rm]); cami.append((el+d*(TALL-.012)+dir_*(r+.002),dir_))
        dob=anella(f'doblec{c}',cami,.042,.009); peces[f'doblec{c}']=dob
    # ---- el cinturó, a la cintura, arran de la granota
    pv=bb('pelvis'); zc=pv.z+.10; band=[v.co for v in gr.data.vertices if abs(v.co.z-zc)<.012 and math.hypot(v.co.x-pv.x,v.co.y-pv.y)<.2]
    Cc=Vector((sum(v.x for v in band)/len(band),sum(v.y for v in band)/len(band),zc)); NC=64; cami=[]
    for i in range(NC):
        a=2*math.pi*i/NC; dir_=Vector((math.sin(a),-math.cos(a),0)); r=max([(Vector((v.x,v.y,zc))-Cc).length for v in band if (Vector((v.x,v.y,zc))-Cc).normalized().dot(dir_)>.97] or [.14]); cami.append((Cc+dir_*(r+.003),dir_))
    for _ in range(3): cami=[((cami[i-1][0]+cami[i][0]*2+cami[(i+1)%NC][0])/4,cami[i][1]) for i in range(NC)]
    peces['cinturo']=anella('cinturo',cami,.040,.0045)
    radi=lambda a:next(p for p,_ in [cami[int(round(a/(2*math.pi)*NC))%NC]])
    def lloc(a,dz=0,fora=0):
        p=radi(a); dir_=Vector((math.sin(a),-math.cos(a),0)); t=Vector((0,0,1)).cross(dir_)
        return p+dir_*fora+Vector((0,0,dz)),(t,Vector((0,0,1)),dir_)
    p,E=lloc(0,0,.006); peces['sivella']=caixa('sivella',p,(.050,.036,.006),E,.002)
    # la bossa d'eines (dreta de la Vet, -X) i la petita del darrere; la clau anglesa, penjada a l'esquerra
    p,E=lloc(-1.45,-.045,.022); peces['bossa']=caixa('bossa',p,(.085,.105,.040),E,.008)
    p2,_=lloc(-1.45,.012,.024); peces['tapa']=caixa('tapa',p2,(.088,.030,.044),E,.006)
    p,E=lloc(2.6,-.025,.016); peces['bosseta']=caixa('bosseta',p,(.060,.070,.028),E,.006)
    p,E=lloc(1.42,-.075,.012); t,up,fo=E
    cl=[caixa('clau',p,(.016,.17,.006),E,.002)]
    for dz,r in ((.085,.018),(-.085,.015)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r,depth=.008); o=bpy.context.object; M=Matrix((t,up,fo)).transposed().to_4x4(); M.translation=p+up*dz; o.data.transform(M); o.matrix_world=Matrix(); cl.append(o)
    act(*cl); bpy.ops.object.join(); peces['clau']=cl[0]; cl[0].name='clau'
    fets.update(peces)
    fets.update({o.name:o for o in pel}); return sc,rig,fets
def mat(nom,col,rug=.7,img=None,nrm=None,alfa=False,esc=None,met=0,sat=None):
    m=bpy.data.materials.new(nom); m.use_nodes=True; t=m.node_tree; p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value=rug; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Metallic'].default_value=met
    def im(f,dada=False):
        i=t.nodes.new('ShaderNodeTexImage'); i.image=f if not isinstance(f,str) else bpy.data.images.load(f,check_existing=True)
        if dada: i.image.colorspace_settings.name='Non-Color'
        if esc: i.projection='BOX'; i.projection_blend=.3; c=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(esc,)*3; t.links.new(c.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],i.inputs[0])
        return i
    if img:
        i=im(img); src=i.outputs[0]
        if sat is not None: h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=sat[0]; h.inputs['Value'].default_value=sat[1]; t.links.new(src,h.inputs['Color']); src=h.outputs[0]
        mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*col,1); t.links.new(src,mx.inputs[6]); t.links.new(mx.outputs[2],p.inputs['Base Color'])
        if alfa: t.links.new(i.outputs[1],p.inputs['Alpha'])
    if nrm: i=im(nrm,True); k=t.nodes.new('ShaderNodeNormalMap'); t.links.new(i.outputs[0],k.inputs[1]); t.links.new(k.outputs[0],p.inputs['Normal'])
    return m
def posa(o,m): o.data.materials.clear(); o.data.materials.append(m); [setattr(p,'material_index',0) for p in o.data.polygons]
def materials(f,cab,mon):
    """els materials de les peces (els de MakeHuman es queden per a la pell i els ulls); serveixen per a les vistes i per cuinar"""
    G=P+'suits03/clothes/elvs_male_coveralls_1/'
    blau=mat('granota',(.30,.46,.82),.85,B+'granota.png',G+'normals.png',sat=(.12,3.0))
    for k in ('granota','doblecl','doblecr'): posa(f[k],blau)
    for k in ('doblecl','doblecr'):
        o=f[k]; me=o.data
        if not me.uv_layers: me.uv_layers.new(name='uv')
    W=P+'shoes03/clothes/punkduck_winter_boots/'
    posa(f['botes'],mat('botes',(.035,.032,.030),.7,W+'winterboots.png',sat=(.2,.9)))
    cuir=lambda n,c: mat(n,c,.62,TX+'Leather037/Leather037_1K-JPG_Color.jpg',TX+'Leather037/Leather037_1K-JPG_NormalGL.jpg',esc=14)
    for k,c in (('cinturo',(.55,.38,.26)),('bossa',(.62,.47,.32)),('tapa',(.62,.47,.32)),('bosseta',(.50,.36,.25)),('tira',(.48,.32,.22))): posa(f[k],cuir(k,c))
    for k in ('sivella','copes'): posa(f[k],mat(k,(.05,.05,.05),.55) if k=='copes' else mat(k,(.30,.27,.22),.38,met=1))
    posa(f['clau'],mat('clau',(.62,.63,.65),.35,met=1))
    v=mat('vidres',(.04,.06,.05),.05); p=next(x for x in v.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); p.inputs['Transmission Weight'].default_value=.0; posa(f['vidres'],v)
    posa(f['cabell'],mat('cabell',(1,1,1),.55,cab,alfa=True)); posa(f['monyos'],mat('monyo',(1,1,1),.58,mon))
def escena(sc):
    sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=True; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
    for d in pr.devices: d.use=True
    sc.cycles.device='GPU'; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.5,.55,.62,1); bg.inputs[1].default_value=.6
    sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3; sun.data.angle=.02; sun.rotation_euler=(math.radians(50),0,math.radians(-40)); sc.collection.objects.link(sun)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; sc.view_settings.view_transform='AgX'; return cam
V=dict(davant=(0,.95,1.58,60),tres=(38,.95,1.58,60),perfil=(90,.95,1.58,60),cos=(25,3.0,.88,50),darrere=(205,3.0,.88,50),tors=(20,1.5,1.2,50),clatell=(200,1.0,1.62,50),mans=(60,1.1,.85,50),dalt=(150,.8,1.85,60),cintura=(-40,1.2,1.0,50))
def vistes(sc,cam,pre,quines):
    for n in quines:
        a,dist,z,l=V[n]; r=math.radians(a); cam.data.lens=l; cam.location=(math.sin(r)*dist,-math.cos(r)*dist,z); cam.rotation_euler=(math.pi/2-(.45 if n=='dalt' else 0),0,r); sc.render.resolution_x,sc.render.resolution_y=560,760; sc.render.filepath=f'{B}{pre}-{n}.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    Q=sys.argv[sys.argv.index('--')+1:]
    sc,rig,f=carrega(); cab,mon=cabell.textura(B); materials(f,cab,mon)
    for o in bpy.data.objects:
        if o.type=='ARMATURE': o.hide_render=True
    for nom,o in f.items(): print(nom,len(o.data.polygons))
    cam=escena(sc); vistes(sc,cam,Q[0],Q[1].split(','))
