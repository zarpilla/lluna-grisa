# la Vet, etapa 1: cos, granota i botes de MakeHuman, postura de repos de Rocketbox, esquelet (com models/iri_real/a1.py)
import bpy,os,sys,math,importlib,bmesh,json
from mathutils import Vector,Matrix,Quaternion
CACHE='/home/jordi/Documents/work/malaherbasoft/lluna-grisa/models/cache/'
B=os.path.expanduser('~/.cache/tebia-tmp/vet/'); P=B+'packs/'; D=B+'bl/extensions/user_default/mpfb/data/targets/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
S='bl_ext.user_default.mpfb.services.'
HS=importlib.import_module(S+'humanservice').HumanService; TS=importlib.import_module(S+'targetservice').TargetService
h=HS.create_human(macro_detail_dict=dict(gender=0.0,age=0.6,muscle=0.62,weight=0.5,proportions=0.6,height=0.52,cupsize=0.3,firmness=0.6,race=dict(asian=.133,caucasian=.7,african=.167)))
# la Vet: cara quadrada i seriosa, pòmuls alts, barbeta marcada; la barreja de les cares A, B i D (2026-12-22): nas estret, una mica d'arc, llavis mitjans
CARA={'chin/chin-width-incr':.2,'chin/chin-prominent-incr':.15,'head/head-square':.25,'mouth/mouth-angles-down':.08,'cheek/{}-cheek-bones-incr':.4,'eyes/{}-eye-height2-decr':.15,'eyes/{}-eye-bag-decr':.1,'neck/neck-scale-horiz-incr':.1,
 'nose/nose-hump-incr':.1,'nose/nose-scale-vert-incr':.05,'nose/nose-point-width-decr':.08,'eyes/{}-eye-corner1-up':.05,'mouth/mouth-lowerlip-volume-incr':.08}
for k,w in CARA.items():
    for c in ('lr' if '{}' in k else 'x'):
        f=D+k.format(c)+'.target.gz'; assert os.path.exists(f),f; TS.load_target(h,f,weight=w)
TS.bake_targets(h)
HS.set_character_skin(P+'makehuman_system_assets/skins/young_african_female/young_african_female.mhmat',h,skin_type='MAKESKIN')
rig=HS.add_builtin_rig(h,'game_engine')
def mh(f,t,sub=0): 
    a=set(bpy.data.objects); HS.add_mhclo_asset(P+f,h,asset_type=t,subdiv_levels=sub); return (set(bpy.data.objects)-a).pop()
peces={'ulls':mh('makehuman_system_assets/eyes/high-poly/high-poly.mhclo','Eyes'),
 'celles':mh('eyebrows01/eyebrows/mindfront_eyebrows_05/mindfront_eyebrows_05.mhclo','Eyebrows'),'pestanyes':mh('eyelashes01/eyelashes/mindfront_eyelashes_02/mindfront_eyelashes_02.mhclo','Eyelashes'),
 'granota':mh('suits03/clothes/elvs_male_coveralls_1/elvs_male_coveralls_1.mhclo','Clothes'),'botes':mh('shoes03/clothes/punkduck_winter_boots/punkduck_winter_boots.mhclo','Clothes')}
for n,o in peces.items(): o.name=n; print(n,len(o.data.vertices),[m.type for m in o.modifiers],len(o.vertex_groups))
h.name='cos'
# fora ajudants
for m in list(h.modifiers):
    if m.type!='ARMATURE': h.modifiers.remove(m)
bm=bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index>=13380],context='VERTS'); bm.to_mesh(h.data); bm.free()
for n,o in list(peces.items()):
    for m in list(o.modifiers):
        if m.type!='ARMATURE': o.modifiers.remove(m)
# --- Rocketbox
MAPA={'pelvis':'Pelvis','spine_01':'Spine','spine_02':'Spine1','spine_03':'Spine2','neck_01':'Neck','head':'Head'}
for c in 'LR':
    l=c.lower()
    for a,b in (('clavicle','Clavicle'),('upperarm','UpperArm'),('lowerarm','Forearm'),('hand','Hand'),('thigh','Thigh'),('calf','Calf'),('foot','Foot'),('ball','Toe0')): MAPA[f'{a}_{l}']=f'{c} {b}'
    for i,a in enumerate(('thumb','index','middle','ring','pinky')):
        for k in range(3): MAPA[f'{a}_0{k+1}_{l}']=f'{c} Finger{i}{k or ""}'
INV={v:k for k,v in MAPA.items()}
abans=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=CACHE+'esquelet.fbx'); nous=set(bpy.data.objects)-abans
arm=next(o for o in nous if o.type=='ARMATURE')
for o in nous:
    if o is not arm: bpy.data.objects.remove(o,do_unlink=True)
if arm.animation_data: arm.animation_data_clear()
abans=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=CACHE+'anim/f_idle_neutral_01.fbx'); nous=set(bpy.data.objects)-abans
aa=next(o for o in nous if o.type=='ARMATURE'); FI=int(aa.animation_data.action.frame_range[0])+5; bpy.context.scene.frame_set(FI)
W=arm.matrix_world; Wr=W.to_quaternion(); rb=arm.data.bones
idle={n:aa.pose.bones['Bip01 '+n].matrix.to_quaternion() for n in INV}; rest={n:rb['Bip01 '+n].matrix_local.to_quaternion() for n in INV}
# per cosir i per al repos: els bracos i les cames, una mica mes oberts que a l'idle (si no, la manega toca el tronc)
for n in idle:
    sg=1 if n[0]=='L' else -1
    if n[:2] in('L ','R ') and n[2:] not in ('Clavicle',):
        an=math.radians(-4 if n[2:] in('Thigh','Calf') else 0 if n[2:] in('Foot','Toe0') else -20)*sg; q=Quaternion((0,1,0),an); idle[n]=(Wr.inverted()@q@Wr)@idle[n]
prb={n:W@rb['Bip01 '+n].head_local for n in INV}
for o in nous: bpy.data.objects.remove(o,do_unlink=True)
pmh={n:rig.matrix_world@rig.data.bones[INV[n]].head_local for n in INV}; tmh={n:rig.matrix_world@rig.data.bones[INV[n]].tail_local for n in INV}
print('RB pelvis',prb['Pelvis'],'MH',pmh['Pelvis'])
fill={'Pelvis':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head'}
for c in 'LR':
    fill.update({f'{c} Clavicle':f'{c} UpperArm',f'{c} UpperArm':f'{c} Forearm',f'{c} Forearm':f'{c} Hand',f'{c} Thigh':f'{c} Calf',f'{c} Calf':f'{c} Foot',f'{c} Foot':f'{c} Toe0'})
    for i in range(5): fill.update({f'{c} Finger{i}':f'{c} Finger{i}1',f'{c} Finger{i}1':f'{c} Finger{i}2'})
def marc(p,c):
    x=(p[f'{c} Finger2']-p[f'{c} Hand']).normalized(); y=p[f'{c} Finger1']-p[f'{c} Finger4']; y=(y-x*y.dot(x)).normalized(); z=x.cross(y); return Matrix((x,y,z)).transposed().to_quaternion()
delta={}
for n in INV:
    R=Wr@(idle[n]@rest[n].inverted())@Wr.inverted()
    if n[2:] in('Hand',): Sw=marc(prb,n[0])@marc(pmh,n[0]).inverted()
    elif n in fill and ('Arm' in n or 'Forearm' in n or 'Finger' in n or 'Thigh' in n or 'Calf' in n):
        Sw=(pmh[fill[n]]-pmh[n]).rotation_difference(prb[fill[n]]-prb[n])
        if 'Finger' in n: H=marc(prb,n[0])@marc(pmh,n[0]).inverted(); Sw=(H@(pmh[fill[n]]-pmh[n])).rotation_difference(prb[fill[n]]-prb[n])@H
        if 'Forearm' in n:     # mitja torsio de la ma
            H=marc(prb,n[0])@marc(pmh,n[0]).inverted(); q=H@Sw.inverted(); ax=(prb[fill[n]]-prb[n]).normalized(); tw=2*math.atan2(Vector((q.x,q.y,q.z)).dot(ax),q.w); tw=(tw+math.pi)%(2*math.pi)-math.pi; Sw=Quaternion(ax,tw*.5)@Sw; print('torsio',n,math.degrees(tw))
    elif n.endswith('2') and 'Finger' in n: Sw=None
    else: Sw=Quaternion()
    delta[n]=(R,Sw)
for n in INV:
    if delta[n][1] is None: delta[n]=(delta[n][0],delta[n[:-1]+'1'][1])
D_={n:R@S_ for n,(R,S_) in delta.items()}
# anima el rig de MH: repos -> postura
sc=bpy.context.scene; rw=rig.matrix_world.to_quaternion(); pos={}
pend=[b for b in rig.data.bones if b.name in MAPA]; orde=[]
while pend:
    for b in list(pend):
        if b.parent is None or b.parent in orde or b.parent.name not in MAPA: orde.append(b); pend.remove(b)
F0,F1=1,60
for pb in rig.pose.bones: pb.rotation_mode='QUATERNION'
for b in orde:
    n=MAPA[b.name]; R=(rw.inverted()@D_[n]@rw)@b.matrix_local.to_quaternion()
    base=pos[b.parent.name]@b.parent.matrix_local.inverted()@b.matrix_local if b.parent and b.parent.name in pos else b.matrix_local.copy()
    pos[b.name]=Matrix.LocRotScale(base.translation,R,Vector((1,1,1))); pb=rig.pose.bones[b.name]
    pb.rotation_quaternion=(1,0,0,0); pb.keyframe_insert('rotation_quaternion',frame=F0); q=(base.inverted()@pos[b.name]).to_quaternion(); q=-q if q.w<0 else q
    pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=F1)
# esquelet final: orientacions de Rocketbox a l'idle, posicions de MH en postura
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
eb=arm.data.edit_bones
for b in list(eb):
    if b.name not in {'Bip01 '+n for n in INV}|{'Bip01'}: eb.remove(b)
Wi=W.inverted(); llarg={b.name:b.length for b in eb}
for b in eb: b.use_connect=False
for n in INV:
    e=eb['Bip01 '+n]; l=e.length; e.matrix=Matrix.LocRotScale(Wi@(rig.matrix_world@pos[INV[n]].translation),idle[n],Vector((1,1,1))); e.length=l
bpy.ops.object.mode_set(mode='OBJECT')
err=max((Wr@arm.data.bones['Bip01 '+n].matrix_local.to_quaternion()).rotation_difference(Wr@idle[n]).angle for n in INV); print('error orientacio',err)
arm.name='vet'; arm.data.name='vet'; sc['f1']=F1; sc['fi']=FI; sc['mapa']=json.dumps(MAPA); sc['rb_pelvis']=list(prb['Pelvis']); sc['mh_pelvis']=list(pmh['Pelvis'])
bpy.ops.wm.save_as_mainfile(filepath=B+'e1.blend')
