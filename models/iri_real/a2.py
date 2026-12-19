# etapa 2: roba simulada, d'un patro ample.  -- jaqueta|vestit
import bpy,bmesh,sys,os,json,math,time
from mathutils import Vector,noise
from mathutils.bvhtree import BVHTree
B=os.path.expanduser('~/.cache/tebia-tmp/mh/'); Q=sys.argv[sys.argv.index('--')+1:]; QUE=Q[0]; J=QUE=='jaqueta'
bpy.ops.wm.open_mainfile(filepath=B+'e1.blend'); sc=bpy.context.scene; F1=sc['f1']
cos=bpy.data.objects['cos']; rig=next(o for o in bpy.data.objects if o.type=='ARMATURE' and o.name!='iri'); M=rig.matrix_world
bn=lambda n:M@rig.data.bones[n].head_local
def ap(o,m): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier=m)
pz=bn('pelvis').z; nk=bn('neck_01'); K=.026 if J else .034
g=cos.copy(); g.data=cos.data.copy(); g.name=QUE; sc.collection.objects.link(g); g.modifiers.clear(); g.data.materials.clear(); g.vertex_groups.clear()
bv=BVHTree.FromPolygons([v.co for v in cos.data.vertices],[p.vertices[:] for p in cos.data.polygons])
nn=[v.normal.copy() for v in g.data.vertices]
for v,n in zip(g.data.vertices,nn): v.co+=n*.014
m=g.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.0125; ap(g,'r')
bm=bmesh.new(); bm.from_mesh(g.data)
def talla(co,no,si):
    vs=[v for v in bm.verts if si(v.co)]; s=set(vs); bmesh.ops.bisect_plane(bm,geom=vs+[e for e in bm.edges if e.verts[0] in s and e.verts[1] in s]+[f for f in bm.faces if all(v in s for v in f.verts)],plane_co=co,plane_no=no,clear_outer=True,dist=1e-4)
def illa():
    vist=set(); mill=[]
    for v in bm.verts:
        if v in vist: continue
        pila,c=[v],[]; vist.add(v)
        while pila:
            x=pila.pop(); c.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in vist: vist.add(y); pila.append(y)
        if len(c)>len(mill): mill=c
    s=set(mill); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in s],context='VERTS')
w={l:bn('hand_'+l) for l in 'lr'}; e={l:bn('lowerarm_'+l) for l in 'lr'}; BX=pz-.005
def talls():
    talla(nk+Vector((0,0,.030 if J else .030)),Vector((0,-.3,1)),lambda c:abs(c.x)<.15 and c.z>nk.z-.1)
    for l in 'lr': d=(w[l]-e[l]).normalized(); sg=1 if l=='l' else -1; talla(w[l]-d*(.03 if J else .012),d,lambda c:c.x*sg>.3 and c.z>.6)
    if J: talla(Vector((0,0,BX)),Vector((0,0,-1)),lambda c:abs(c.x)<.3)
    else: talla(Vector((0,0,.17)),Vector((0,0,-1)),lambda c:abs(c.x)<.4 and c.z<.4)
    illa()
talls()
def vora(v):
    c=v.co; l='l' if c.x>0 else 'r'; d=(w[l]-e[l]).normalized(); a=abs(c.x)>.28 and c.z>.65
    return (nk.z+.03-c.z if abs(c.x)<.12 and c.z>nk.z-.15 else 1),((w[l]-c).dot(d)-(.03 if J else .012) if a else 1),(1 if a else c.z-(BX if J else .17))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
for it in range(14):
    for _ in range(4 if it<12 else 1): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    for v in bm.verts:
        co,no,_,_=bv.find_nearest(v.co); d=(v.co-co).dot(no); a,b,c=vora(v); k=K*(1-.5*max(1-ss(0,.06,a),1-ss(0,.06,b),(1-ss(0,.07,c))*(.75 if J else 1)))
        if abs(v.co.x)>.24: k*=.8
        if d<k: v.co+=no*(k-d)*.8
# la roba no segueix el pit ni la cintura: cau recta des del punt mes sortit
front={}
for v in bm.verts:
    if abs(v.co.x)<.17 and BX<v.co.z<nk.z-.05: front.setdefault((v.normal.y<0,round(abs(v.co.x)/.02)),[]).append(v)
for (da,_),vs in front.items():
    vs.sort(key=lambda v:-v.co.z); y=None
    for v in vs:
        if abs(v.normal.y)<.35: continue
        c=v.co.y; y=c if y is None else (min(c,y+.0016) if da else max(c,y-.0016)); kk=.8*min(1,(abs(v.normal.y)-.35)/.3)*ss(0,.10 if J else .02,v.co.z-BX); v.co.y=c+(y-c)*kk
for _ in range(14): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary and abs(v.co.x)<.2 and v.co.z>BX],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
if Q[1]=='1': bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=1,use_grid_fill=True,smooth=1)
bm.to_mesh(g.data); bm.free(); print('verts',len(g.data.vertices),flush=True)
# pesos: del cos, suavitzats
for q in cos.vertex_groups:
    if q.name in rig.data.bones: g.vertex_groups.new(name=q.name)
m=g.modifiers.new('p','DATA_TRANSFER'); m.object=cos; m.use_vert_data=True; m.data_types_verts={'VGROUP_WEIGHTS'}; m.vert_mapping='POLYINTERP_NEAREST'; m.layers_vgroup_select_src='ALL'; m.layers_vgroup_select_dst='NAME'; ap(g,'p')
bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=.5,repeat=12 if Q[1]!='1' else 25); bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
bm=bmesh.new(); bm.from_mesh(g.data); VO=[vora(v) for v in bm.verts]; BR=[abs(v.co.x)>.22 and v.co.z>.7 for v in bm.verts]; bm.free()
# en postura, i el cos tambe: la tela nomes s'ha d'assentar
sc.frame_set(F1); m=g.modifiers.new('a','ARMATURE'); m.object=rig; ap(g,'a')
for o in (cos,bpy.data.objects['pantalons']):
    if o.data.shape_keys: o.shape_key_clear()
    for m in [x.name for x in o.modifiers if x.type=='ARMATURE']: ap(o,m)
bm=bmesh.new(); bm.from_mesh(g.data)
for _ in range(6): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
bv=BVHTree.FromPolygons([v.co for v in cos.data.vertices],[p.vertices[:] for p in cos.data.polygons])
for v in bm.verts:
    co,no,_,_=bv.find_nearest(v.co); d=(v.co-co).dot(no)
    if d<.008: v.co+=no*(.008-d)
bm.to_mesh(g.data); bm.free()
# el que no deixa passar la tela es el mateix patro, una mica mes endins (aixi no s'hi marca el cos)
xoc=g.copy(); xoc.data=g.data.copy(); xoc.name='xoc'; sc.collection.objects.link(xoc); ns=[v.normal.copy() for v in xoc.data.vertices]
for v,q in zip(xoc.data.vertices,ns): v.co-=q*(.011 if J else .014)
gp=g.vertex_groups.new(name='_pin'); gs=g.vertex_groups.new(name='_creix')
for i,(a,b,c) in enumerate(VO):
    p=max(1-ss(.004,.03,a),1-ss(.004,.02,b),1-ss(.004,.02,c)); gp.add([i],p,'REPLACE'); gs.add([i],(1 if BR[i] else (.7 if J else .85))*(1-p),'REPLACE')
g.vertex_groups['_pin']; cl=g.modifiers.new('tela','CLOTH'); s=cl.settings; c=cl.collision_settings
s.quality=8; s.mass=.5; s.tension_stiffness=s.compression_stiffness=30; s.shear_stiffness=12; s.bending_stiffness=2.2 if J else 3.5; s.tension_damping=s.compression_damping=s.shear_damping=10; s.bending_damping=.8; s.air_damping=1.5
s.vertex_group_mass='_pin'; s.pin_stiffness=1; s.vertex_group_shrink='_creix'; s.shrink_min=0; s.shrink_max=-.11 if J else -.15
c.use_collision=True; c.collision_quality=3; c.distance_min=.004; c.use_self_collision=False
N=45; cl.point_cache.frame_start=1; cl.point_cache.frame_end=N; sc.frame_end=N
for o in [xoc]: o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.004; o.collision.cloth_friction=12
t=time.time()
for f in range(1,N+1): sc.frame_set(f)
print('simulat',round(time.time()-t),'s'); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(g.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
n=bpy.data.objects.new(QUE,me); noms=[q.name for q in g.vertex_groups]
for q in noms: n.vertex_groups.new(name=q)
sc.collection.objects.link(n)
for o in list(bpy.data.objects):
    if o is not n: bpy.data.objects.remove(o,do_unlink=True)
n.name=QUE; [setattr(p,'use_smooth',True) for p in me.polygons]; bpy.ops.wm.save_as_mainfile(filepath=B+f'e2-{QUE}.blend')
