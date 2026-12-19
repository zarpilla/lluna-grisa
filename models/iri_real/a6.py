# etapa 6: les dues robes i els moviments en un sol fitxer
import bpy,sys,os,json,math
from mathutils import Vector,Matrix
B=os.path.expanduser('~/.cache/tebia-tmp/mh/'); R='/home/jordi/Documents/work/malaherbasoft/tebia/'; CACHE=R+'models/cache/'; OUT=R+'public/models/'
bpy.ops.wm.open_mainfile(filepath=B+'e5-j.blend'); sc=bpy.context.scene; MAPA=json.loads(sc['mapa']); FI=sc['fi']
with bpy.data.libraries.load(B+'e5-v.blend') as (a,b): b.objects=[n for n in a.objects if n.startswith('v_')]
for o in b.objects: sc.collection.objects.link(o)
arm=bpy.data.objects['iri']; ms=[o for o in bpy.data.objects if o.type=='MESH']; W=arm.matrix_world.copy(); Wi=W.inverted()
import bmesh
for nom,cada in (('pestanyes',3),):
    o=bpy.data.objects[nom]; bm=bmesh.new(); bm.from_mesh(o.data); vist=set(); illes=[]
    for f in bm.faces:
        if f in vist: continue
        pila,c=[f],[]; vist.add(f)
        while pila:
            x=pila.pop(); c.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in vist: vist.add(y); pila.append(y)
        illes.append(c)
    print(nom,'illes',len(illes))
    if len(illes)>60: bmesh.ops.delete(bm,geom=[f for i,c in enumerate(illes) if i%cada for f in c],context='FACES')
    bm.to_mesh(o.data); bm.free()
z=min(v.co.z for v in bpy.data.objects['j_roba'].data.vertices); print('sola',z)
INFO={}; ANIMS={'dreta':'f_idle_neutral_01','camina':'f_walk_neutral_01','corre':'f_run_neutral','esprinta':'f_run_fast_01'}
bo=[b for b in arm.data.bones if b.name!='Bip01']; orde=[]; pend=list(bo)
while pend:
    for b in list(pend):
        if b.parent is None or b.parent.name=='Bip01' or b.parent in orde: orde.append(b); pend.remove(b)
rest={b.name:b.matrix_local.copy() for b in arm.data.bones}; P0=W@rest['Bip01 Pelvis'].translation
for pb in arm.pose.bones: pb.rotation_mode='QUATERNION'
arm.animation_data_create(); ref=None; sc.render.fps=30
LEG=None
for nom,fx in ANIMS.items():
    abans=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=CACHE+f'anim/{fx}.fbx'); sc.render.fps=30; nous=set(bpy.data.objects)-abans; aa=next(o for o in nous if o.type=='ARMATURE'); f0,f1=(int(x) for x in aa.animation_data.action.frame_range)
    act=bpy.data.actions.new(nom); act.use_fake_user=True; arm.animation_data.action=act; mes=[]
    if ref is None: sc.frame_set(FI); pa=aa.pose.bones['Bip01 Pelvis']; ref=(pa.matrix.translation.copy(),(aa.matrix_world@pa.matrix.translation).z); k=P0.z/ref[1]; print('cames',k)
    for fr in range(f0,f1+1):
        sc.frame_set(fr); pe,pd=(aa.matrix_world@aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation for c in 'LR'); mes.append((fr,aa.matrix_world.translation.copy(),pe,pd)); pos={}
        for b in orde:
            pa=aa.pose.bones[b.name]; q=pa.matrix.to_quaternion()
            if b.name=='Bip01 Pelvis' or b.parent is None or b.parent.name not in pos:
                d=W.to_3x3()@(pa.matrix.translation-ref[0]); w=(aa.matrix_world@pa.matrix.translation).z; t=Wi@Vector((P0.x+d.x*k,P0.y+d.y*k,P0.z+(w-ref[1])*k)); base=rest[b.name]
            else: base=pos[b.parent.name]@rest[b.parent.name].inverted()@rest[b.name]; t=base.translation
            M=Matrix.LocRotScale(t,q,Vector((1,1,1))); pos[b.name]=M; bs=base.inverted()@M; pb=arm.pose.bones[b.name]; qq=bs.to_quaternion()
            if fr>f0 and qq.dot(ant[b.name])<0: qq=-qq
            if fr==f0 and b is orde[0]: ant={}
            ant[b.name]=qq.copy(); pb.rotation_quaternion=qq; pb.keyframe_insert('rotation_quaternion',frame=fr-f0+1)
            if b.name=='Bip01 Pelvis': pb.location=bs.translation; pb.keyframe_insert('location',frame=fr-f0+1)
    for o in nous: bpy.data.objects.remove(o,do_unlink=True)
    dur=(f1-f0)/30; av=mes[-1][1]-mes[0][1]; av.z=0; en=av.normalized() if av.length>.05 else Vector((0,-1,0)); esq=max(mes,key=lambda m:(m[2]-m[3]).dot(en)); vol=max(mes,key=lambda m:min(m[2].z,m[3].z))
    INFO[nom]={'velocitat':round(av.length/dur*k,3),'durada':round(dur,3),'esquerre':round((esq[0]-f0)/(f1-f0),3),'vol':round((vol[0]-f0)/30,3)}
    tr=arm.animation_data.nla_tracks.new(); tr.name=nom; tr.strips.new(nom,1,act); arm.animation_data.action=None
for pb in arm.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
for o in ms:
    o.parent=arm; o.matrix_parent_inverse=Wi; m=o.modifiers.new('a','ARMATURE'); m.object=arm
    bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.select_all(action='DESELECT')
for o in ms: bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); o.select_set(False)
arm.location.z-=z
json.dump(INFO,open(OUT+'iri-real.json','w'),indent=1); print(INFO)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT+'iri-real.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_skins=True,export_yup=True,export_def_bones=False,export_optimize_animation_size=True,export_materials='PLACEHOLDER',export_apply=False)
print('mida',os.path.getsize(OUT+'iri-real.glb')//1024,'KB')
