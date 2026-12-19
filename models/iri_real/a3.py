# etapa 3: munta-ho tot en postura i fes una vista previa (sempre vestida)
import bpy,bmesh,sys,os,json,math
sys.path.insert(0,os.path.expanduser('~/.cache/tebia-tmp/mh'))
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
import cabell
B=os.path.expanduser('~/.cache/tebia-tmp/mh/')
def carrega(QUE='jaqueta',joc=False):
    bpy.ops.wm.open_mainfile(filepath=B+'e1.blend'); sc=bpy.context.scene; F1=sc['f1']; cos=bpy.data.objects['cos']; rig=next(o for o in bpy.data.objects if o.type=='ARMATURE' and o.name!='iri')
    with bpy.data.libraries.load(B+f'e2-{QUE}.blend') as (a,b): b.objects=[QUE]
    jq=bpy.data.objects[QUE]; sc.collection.objects.link(jq)
    sc.frame_set(F1); H=rig.matrix_world@rig.pose.bones['head'].matrix@rig.data.bones['head'].matrix_local.inverted()@rig.matrix_world.inverted(); Hi=H.inverted()
    bj=BVHTree.FromObject(jq,bpy.context.evaluated_depsgraph_get())
    def rec(p):
        q=H@p; h=bj.ray_cast(Vector((q.x,q.y+.4,q.z)),Vector((0,-1,0)))[0]; return (Hi@h).y if h else None
    pel=cabell.fes(cos,rec,joc)
    for o in pel: o.data.transform(H)
    # cap, coll i mans: la resta del cos no hi cal
    n=bpy.data.objects; z0=rig.data.bones['neck_01'].head_local.z; wr=abs(rig.data.bones['hand_l'].head_local.x); wz=rig.data.bones['hand_l'].head_local
    e=rig.data.bones['lowerarm_l'].head_local; d=(wz-e).normalized()
    def ma(c): q=Vector((abs(c.x),c.y,c.z)); return (q-wz).dot(d)>-.035 and q.x>.3
    def part(nom,si):
        o=cos.copy(); o.data=cos.data.copy(); o.name=nom; sc.collection.objects.link(o); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not si(v.co)],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
    cap=part('cap',lambda c:c.z>z0-.035 and abs(c.x)<.115); mans=part('mans',ma)
    bpy.data.objects.remove(cos,do_unlink=True)
    dg=bpy.context.evaluated_depsgraph_get(); fets={}
    for nom in ('cap','mans','ulls','celles','pestanyes','pantalons','botes'):
        o=n[nom]; me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); r=bpy.data.objects.new(nom+'_',me)
        for g in o.vertex_groups: r.vertex_groups.new(name=g.name)
        fets[nom]=r
    for nom in fets: bpy.data.objects.remove(n[nom],do_unlink=True)
    for nom,o in fets.items(): o.name=nom; sc.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    # els pantalons, per dins de les botes
    o=fets['pantalons']; bo=BVHTree.FromPolygons([v.co for v in fets['botes'].data.vertices],[p.vertices[:] for p in fets['botes'].data.polygons]); bx=[v.co for v in fets['botes'].data.vertices]
    zt=max(c.z for c in bx); print('bota',zt)
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=1,use_grid_fill=True,smooth=.6); bm.to_mesh(o.data); bm.free()
    # a cada alcada, el camal pren la forma de l'interior de la canya: ni surt per fora ni hi deixa cap buit
    N=48; zt=sorted(c.z for c in bx)[int(len(bx)*.995)]-.004; ZB=zt-.065; ALT=.075
    def radis(cs,C,f=max):
        q=[[] for _ in range(N)]; r=[0.]*N
        for c in cs: q[int((math.atan2(c.y-C[1],c.x-C[0])/math.tau+1)*N)%N].append(math.hypot(c.x-C[0],c.y-C[1]))
        r=[f(x) if x else 0. for x in q]
        for _ in range(N): r=[r[i] or max(r[i-1],r[(i+1)%N])*.999 for i in range(N)]
        for _ in range(3): r=[(r[i-1]+2*r[i]+r[(i+1)%N])/4 for i in range(N)]
        return r
    def caixa(cs): return ((min(c.x for c in cs)+max(c.x for c in cs))/2,(min(c.y for c in cs)+max(c.y for c in cs))/2)
    for sg,c in ((1,'l'),(-1,'r')):
        cb=[q for q in bx if q.x*sg>0]; fr=lambda cs,z,h: [q for q in cs if abs(q.z-z)<h]; CB={}; 
        def bota(z):
            k=round(min(z,zt-.02)/.01)
            if k not in CB: q=fr(cb,k*.01,.02); C=caixa(q); e=radis(q,C,min); CB[k]=(C,[min(e[i],1.03*sorted(e[(i+j)%N] for j in range(-7,8))[7]) for i in range(N)])
            return CB[k]
        vs=[v for v in o.data.vertices if v.co.x*sg>0 and v.co.z<zt+ALT]; orig=[v.co.copy() for v in vs]; CC={}
        def cama(z):
            k=round(z/.01)
            if k not in CC: q=fr(orig,k*.01,.02); C=caixa(q); CC[k]=(C,radis(q,C))
            return CC[k]
        for v,q in zip(vs,orig):
            Cc,rc=cama(q.z); Cb,rb=bota(q.z); a=math.atan2(q.y-Cc[1],q.x-Cc[0]); i=int((a/math.tau+1)*N)%N; rel=math.hypot(q.x-Cc[0],q.y-Cc[1])/max(rc[i],.005); R=(rb[i]-.005)*min(1,.9+.1*rel)
            k=1-max(0,min(1,(q.z-zt-.004)/(ALT-.004))); k=k*k*(3-2*k); v.co.x+=(Cb[0]+math.cos(a)*R-q.x)*k; v.co.y+=(Cb[1]+math.sin(a)*R-q.y)*k
            if q.z<zt+.03:
                for g in o.vertex_groups: g.remove([v.index])
                (o.vertex_groups.get('calf_'+c)).add([v.index],1,'REPLACE')
        bt=fets['botes']; alt=[v.index for v in bt.data.vertices if v.co.x*sg>0 and v.co.z>zt-.08]
        for g in bt.vertex_groups: g.remove(alt)
        bt.vertex_groups.get('calf_'+c).add(alt,1,'REPLACE')
    zt=ZB+.05
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<zt-.05],context='VERTS'); bm.to_mesh(o.data); bm.free()
    fets[QUE]=jq; fets.update({o.name:o for o in pel}); return sc,rig,fets
def mat(nom,col,rug=.7,img=None,nrm=None,alfa=False,esc=None,met=0):
    m=bpy.data.materials.new(nom); m.use_nodes=True; t=m.node_tree; p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value=rug; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Metallic'].default_value=met
    def im(f,dada=False):
        i=t.nodes.new('ShaderNodeTexImage'); i.image=f if not isinstance(f,str) else bpy.data.images.load(f,check_existing=True)
        if dada: i.image.colorspace_settings.name='Non-Color'
        if esc: i.projection='BOX'; i.projection_blend=.3; c=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(esc,)*3; t.links.new(c.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],i.inputs[0])
        return i
    if img:
        i=im(img); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*col,1); t.links.new(i.outputs[0],mx.inputs[6]); t.links.new(mx.outputs[2],p.inputs['Base Color'])
        if alfa: t.links.new(i.outputs[1],p.inputs['Alpha'])
    if nrm: i=im(nrm,True); k=t.nodes.new('ShaderNodeNormalMap'); t.links.new(i.outputs[0],k.inputs[1]); t.links.new(k.outputs[0],p.inputs['Normal'])
    return m
def posa(o,m): o.data.materials.clear(); o.data.materials.append(m); [setattr(p,'material_index',0) for p in o.data.polygons]
def escena(sc):
    sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=True; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices()
    for d in pr.devices: d.use=True
    sc.cycles.device='GPU'; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.5,.55,.62,1); bg.inputs[1].default_value=.6
    sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3; sun.data.angle=.02; sun.rotation_euler=(math.radians(50),0,math.radians(-40)); sc.collection.objects.link(sun)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; sc.view_settings.view_transform='AgX'; return cam
def vistes(sc,cam,pre,quines):
    V=dict(davant=(0,.95,1.55,60),tres=(38,.95,1.55,60),perfil=(90,.95,1.55,60),cos=(25,3.0,.86,50),darrere=(205,3.0,.86,50),tors=(20,1.5,1.2,50),clatell=(200,1.1,1.42,50),mans=(60,1.1,.85,50))
    for n in quines:
        a,dist,z,l=V[n]; r=math.radians(a); cam.data.lens=l; cam.location=(math.sin(r)*dist,-math.cos(r)*dist,z); cam.rotation_euler=(math.pi/2,0,r); sc.render.resolution_x,sc.render.resolution_y=560,760; sc.render.filepath=f'{B}{pre}-{n}.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    Q=sys.argv[sys.argv.index('--')+1:]
    import peces; QUE=Q[2]; J=QUE=='jaqueta'
    sc,rig,f=carrega(QUE); ic,it=cabell.textura(B)
    mc=mat('cabell',(1,1,1),.42,ic,alfa=True); mt=mat('trena',(1,1,1),.45,it)
    posa(f['cabell'],mc); posa(f['puntes'],mc); posa(f['trena'],mt); posa(f['goma'],mat('goma',(.02,.02,.02),.7))
    peces.fes(sc,rig,f,J,mat,posa)
    if J:
        m=f['pantalons'].data.materials[0]; t=m.node_tree; p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); l=p.inputs['Base Color'].links[0]; x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=.25; h.inputs['Value'].default_value=1.7; t.links.new(l.from_socket,h.inputs['Color']); t.links.new(h.outputs[0],x.inputs[6]); x.inputs[7].default_value=(.62,.60,.34,1); t.links.new(x.outputs[2],p.inputs['Base Color'])
    for nom,o in f.items(): print(nom,len(o.data.polygons))
    cam=escena(sc); vistes(sc,cam,Q[0],Q[1].split(','))
