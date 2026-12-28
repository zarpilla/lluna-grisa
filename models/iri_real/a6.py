# etapa 6: les dues robes i els moviments en un sol fitxer
import bpy,sys,os,json,math
from mathutils import Vector,Matrix,Quaternion
B=os.path.expanduser('~/.cache/tebia-tmp/mh/'); R='/home/jordi/Documents/work/malaherbasoft/lluna-grisa/'; CACHE=R+'models/cache/'; OUT=R+'public/models/'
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
INFO={}; ANIMS={'dreta':'f_idle_neutral_01','dreta2':'f_idle_neutral_02','dreta3':'f_idle_look_around_02','dreta4':'f_idle_breathe_01','dreta5':'f_idle_neutral_03','dreta6':'f_idle_dust_01','dreta7':'f_idle_neutral_04','dreta8':'f_idle_neutral_05','camina':'f_walk_neutral','camina2':'f_walk_fast_01','camina3':'f_walk_self-assured','corre':'f_run_neutral','esprinta':'f_run_fast_01'}
# (1390) els gestos de tocar coses: trossos de clips de Rocketbox, de quiet fins al contacte (src/bruna.ts, GESTOS)
ANIMS.update({'g_ajup':('f_crouch_in',13,52),'g_taula':('f_work_table',7,40),'g_pit':('f_work_mid',7,34),'g_agafa':('f_documents_take',25,52),'g_alt':('f_knock_door',4,28),'g_estira':('f_try_door_inwards',19,139),'g_empeny':('f_try_door_outwards',16,148)})
# NOMES=dreta6,dreta7: només aquests clips, a models/cache/clips-<qui>.glb, per empeltar-los al GLB que ja hi ha (models/empelta.mjs) sense refer-lo
NOMES=[n for n in os.environ.get('NOMES','').split(',') if n]
if NOMES: ANIMS={n:f for n,f in ANIMS.items() if n=='dreta' or n in NOMES}   # la dreta hi va sempre: és la referència
bo=[b for b in arm.data.bones if b.name!='Bip01']; orde=[]; pend=list(bo)
while pend:
    for b in list(pend):
        if b.parent is None or b.parent.name=='Bip01' or b.parent in orde: orde.append(b); pend.remove(b)
rest={b.name:b.matrix_local.copy() for b in arm.data.bones}; P0=W@rest['Bip01 Pelvis'].translation
for pb in arm.pose.bones: pb.rotation_mode='QUATERNION'
arm.animation_data_create(); ref=None; sc.render.fps=30
# els peus de MakeHuman miren 11 graus mes endins que els de Rocketbox, i les botes 4 mes: s'obren des del maluc (i el genoll hi va) i al turmell
OBRE={'dreta':(2,8),'dreta2':(2,8),'dreta3':(2,8),'dreta4':(2,8),'dreta5':(2,8),'dreta6':(2,8),'dreta7':(2,8),'dreta8':(2,8),'camina':(2,8),'camina2':(2,8),'camina3':(2,8),'corre':(5,13),'esprinta':(5,10)}
OBRE.update({n:(2,8) for n in ANIMS if n.startswith('g_')})
def cadena(Q,t0):
    pos={}
    for b in orde:
        if b.name=='Bip01 Pelvis' or b.parent is None or b.parent.name not in pos: t,base=t0,rest[b.name]
        else: base=pos[b.parent.name]@rest[b.parent.name].inverted()@rest[b.name]; t=base.translation
        pos[b.name]=Matrix.LocRotScale(t,Q[b.name],Vector((1,1,1)))
    return pos
def gira(eix,graus): return Quaternion(eix.normalized(),math.radians(graus))
for nom,fx in ANIMS.items():
    fx,tros=(fx,None) if isinstance(fx,str) else (fx[0],fx[1:])
    abans=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=CACHE+f'anim/{fx}.fbx'); sc.render.fps=30; nous=set(bpy.data.objects)-abans; aa=next(o for o in nous if o.type=='ARMATURE'); f0,f1=(int(x) for x in aa.animation_data.action.frame_range)
    if tros: f0,f1=tros
    act=bpy.data.actions.new(nom); act.use_fake_user=True; arm.animation_data.action=act; mes=[]
    rot=lambda: aa.matrix_world.to_quaternion(); pel=lambda: aa.matrix_world@aa.pose.bones['Bip01 Pelvis'].matrix.translation
    if ref is None: sc.frame_set(FI); ref=(pel(),rot().inverted()); k=P0.z/ref[0].z; print('cames',k)
    sc.frame_set(f0); p0=pel(); sc.frame_set(f1); viatge=pel()-p0; viatge.z=0
    if tros: viatge=Vector((0,0,0))   # un gest no camina: el que es mou el maluc es queda
    for fr in range(f0,f1+1):
        sc.frame_set(fr); D=ref[1]@rot(); pe,pd=(aa.matrix_world@aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation for c in 'LR'); mes.append((fr,aa.matrix_world.translation.copy(),pe,pd)); 
        Q={b.name:D@aa.pose.bones[b.name].matrix.to_quaternion() for b in orde}      # la inclinacio i el balanceig dels malucs (D) son a l'objecte de Rocketbox, no als ossos
        d=pel()-viatge*((fr-f0)/(f1-f0))-ref[0]; t0=Wi@Vector((P0.x+d.x*k,P0.y+d.y*k,P0.z+d.z*k)); pos=cadena(Q,t0)
        for c,sg in (('L',1),('R',-1)):
            N=lambda n:f'Bip01 {c} {n}'; h,g,p=(pos[N(n)].translation for n in ('Thigh','Calf','Foot')); g1=gira(h-p,sg*OBRE[nom][0]); g2=gira(g1@(g-p),sg*OBRE[nom][1])
            for n in ('Thigh','Calf','Foot','Toe0'): Q[N(n)]=(g2@g1 if n in ('Foot','Toe0') else g1)@Q[N(n)]
        pos=cadena(Q,t0)
        for b in orde:
            M=pos[b.name]; base=rest[b.name] if b.name=='Bip01 Pelvis' or b.parent is None or b.parent.name not in pos else pos[b.parent.name]@rest[b.parent.name].inverted()@rest[b.name]
            pb=arm.pose.bones[b.name]; bs=base.inverted()@M; qq=bs.to_quaternion()
            if fr>f0 and qq.dot(ant[b.name])<0: qq=-qq
            if fr==f0 and b is orde[0]: ant={}
            ant[b.name]=qq.copy(); pb.rotation_quaternion=qq; pb.keyframe_insert('rotation_quaternion',frame=fr-f0+1)
            if b.name=='Bip01 Pelvis': pb.location=bs.translation; pb.keyframe_insert('location',frame=fr-f0+1)
    for o in nous: bpy.data.objects.remove(o,do_unlink=True)
    dur=(f1-f0)/30; av=mes[-1][1]-mes[0][1]; av.z=0; en=av.normalized() if av.length>.05 else Vector((0,-1,0)); esq=max(mes,key=lambda m:(m[2]-m[3]).dot(en)); vol=max(mes,key=lambda m:min(m[2].z,m[3].z))
    INFO[nom]={'velocitat':round(av.length/dur*k,3),'durada':round(dur,3),'esquerre':round((esq[0]-f0)/(f1-f0),3),'vol':round((vol[0]-f0)/30,3)}
    tr=arm.animation_data.nla_tracks.new(); tr.name=nom; tr.strips.new(nom,1,act); arm.animation_data.action=None
for pb in arm.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0)
if NOMES:
    for o in ms: bpy.data.objects.remove(o,do_unlink=True)
    json.dump(INFO,open(CACHE+'clips-iri-real.json','w'),indent=1); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=CACHE+'clips-iri-real.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_yup=True,export_def_bones=False,export_optimize_animation_size=True)
    print(INFO); sys.exit()
# la trena: cinc ossos (i un a la punta) que el joc mou amb fisica (src/trena.ts). El primer penja del cap
tv=[W.inverted()@v.co for v in bpy.data.objects['j_trena'].data.vertices]; tz=lambda v:(W@v).z; z1=max(map(tz,tv)); z0=min(map(tz,tv)); NT=5
def mig(z): q=[W@v for v in tv if abs(tz(v)-z)<.02]; return sum(q,Vector())/len(q)
J=[mig(z1-.035-(z1-.035-z0-.006)*i/NT) for i in range(NT+1)]; J.append(J[-1]+(J[-1]-J[-2])*.4)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones; ant_=eb['Bip01 Head']
for i in range(NT+1): e=eb.new(f'Trena{i+1}'); e.head=Wi@J[i]; e.tail=Wi@J[i+1]; e.parent=ant_; ant_=e
# ulls i parpelles: un os a cada globus i un altre, al mateix lloc, per a la parpella de dalt (src/bruna.ts, ulls)
MIG=.01535; CU={c:Vector((MIG+q*.02875,-.1598,1.4862)) for c,q in (('L',1),('R',-1))}; RU=.01515
for c in CU:
    for n in ('Ull','Parpella'): e=eb.new(n+c); e.head=Wi@CU[c]; e.tail=Wi@(CU[c]+Vector((0,-.02,0))); e.parent=eb['Bip01 Head']
bpy.ops.object.mode_set(mode='OBJECT')
def corba(x,P): return next((a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]) for a,b in zip(P,P[1:]) if a[0]<=x<=b[0]),P[0][1] if x<P[0][0] else P[-1][1])
DALT=[(-.95,-10),(-.7,-2),(-.5,4),(-.3,8),(-.1,9),(.3,9),(.5,8),(.7,3),(.95,-6)]; BAIX=[(-.95,-12),(-.7,-17),(-.5,-19.5),(-.3,-21.5),(.3,-22),(.5,-20.5),(.7,-14.5),(.95,-8)]   # vores de l'ull obert, en graus, segons x
TANCA=30
def ull(o,pes):
    for c,C in CU.items():
        G=o.vertex_groups.new(name=('Ull' if o.name=='ulls' else 'Parpella')+c); H=o.vertex_groups['Bip01 Head']
        for v in o.data.vertices:
            d=v.co-C; d.x*=1 if c=='L' else -1; w=pes(d)
            if w<=.002: continue
            for q in o.vertex_groups: q.remove([v.index])
            G.add([v.index],w,'REPLACE')
            if w<1: H.add([v.index],1-w,'REPLACE')
def parpella(d):                                              # 1 a la vora, 0 al plec; als racons baixa menys, perquè l'ull hi es mes estret
    x=d.x/RU; r=d.length/RU; a=math.degrees(math.atan2(d.z,-d.y)); u,l=corba(x,DALT),corba(x,BAIX)
    if d.y>0 or r>1.9 or abs(x)>1.1 or a<(u+l)/2 or a>u+18 or r>1.5: return 0
    t=max(0,min(1,(a-u-3)/14)); return (1-t*t*(3-2*t))*max(0,u-l-1)/TANCA
def pestanya(d):
    x=max(-.95,min(.95,d.x/RU)); a=math.degrees(math.atan2(d.z,-d.y)); u,l=corba(x,DALT),corba(x,BAIX)
    return max(0,u-l-1)/TANCA if abs(d.x)<.028 and a>(u+l)/2 else 0
ull(bpy.data.objects['ulls'],lambda d:1 if abs(d.x)<.02 else 0); ull(bpy.data.objects['cap'],parpella); ull(bpy.data.objects['pestanyes'],pestanya)
def penja(o,vs):
    for q in o.vertex_groups: q.remove(vs)
    G=[o.vertex_groups.get(n) or o.vertex_groups.new(name=n) for n in ['Bip01 Head']+[f'Trena{i+1}' for i in range(NT)]]
    for i in vs:
        c=o.data.vertices[i].co; z=c.z; k=max(-.5,min(NT-.501,next((j+(J[j].z-z)/(J[j].z-J[j+1].z) for j in range(NT) if z>J[j+1].z),NT-.501))); c_=max(0,k+.5); j=int(c_); f=c_-j; f=f*f*(3-2*f); G[j].add([i],1-f,'REPLACE')
        if f>0: G[min(NT,j+1)].add([i],f,'ADD')
for n in ('j_trena','j_puntes'): o=bpy.data.objects[n]; penja(o,list(range(len(o.data.vertices))))
# la goma es dins de la malla de la roba: es l'illa de 84 vertexs
o=bpy.data.objects['j_roba']; bm=bmesh.new(); bm.from_mesh(o.data); vist=set(); gomes=[]
for v in bm.verts:
    if v in vist: continue
    pila,c=[v],[]; vist.add(v)
    while pila:
        x=pila.pop(); c.append(x.index)
        for e in x.link_edges:
            y=e.other_vert(x)
            if y not in vist: vist.add(y); pila.append(y)
    if len(c)==84: gomes.append(c)
bm.free(); print('goma',len(gomes),[[round(x,3) for x in o.data.vertices[c[0]].co] for c in gomes],'trena',[[round(x,3) for x in j] for j in J]); penja(o,gomes[0])
# el casc: un os propi, fill de l'esquena, perquè es pugui treure (src/bruna.ts, casc). Són les illes de v_roba que només van amb l'esquena i
# són a l'altura del cap (la closca, el marc, les orelles i el llum; el coll es queda), i la visera sencera
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones
CC=Vector((0,-.07,1.50)); e=eb.new('Casc'); e.head=Wi@CC; e.tail=Wi@(CC+Vector((0,0,.15))); e.parent=eb['Bip01 Spine2']; bpy.ops.object.mode_set(mode='OBJECT')
def alCasc(o,vs):
    for q in o.vertex_groups: q.remove(vs)
    (o.vertex_groups.get('Casc') or o.vertex_groups.new(name='Casc')).add(vs,1,'REPLACE')
o=bpy.data.objects['v_roba']; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); dl=bm.verts.layers.deform.active; vist=set(); casc=[]; S2=o.vertex_groups['Bip01 Spine2'].index
for v in bm.verts:
    if v in vist: continue
    pila,c=[v],[]; vist.add(v)
    while pila:
        x=pila.pop(); c.append(x)
        for e_ in x.link_edges:
            y=e_.other_vert(x)
            if y not in vist: vist.add(y); pila.append(y)
    m=sum((o.matrix_world@x.co for x in c),Vector())/len(c)
    if m.z>1.42 and (m-CC).length<.2 and all(set(k for k,w in x[dl].items() if w>.01)<={S2} for x in c): casc+=[x.index for x in c]
bm.free(); print('casc',len(casc))
# les plaques dels malucs (dues illes petites a l'altura de la mà) tenien pes a l'avantbraç: quan aixeca els braços (el casc), s'estiraven fins als guants
bm=bmesh.new(); bm.from_mesh(o.data); vist=set(); PV=o.vertex_groups['Bip01 Pelvis'].index; BR=[o.vertex_groups[f'Bip01 {c} {n}'] for c in 'LR' for n in ('UpperArm','Forearm','Hand') if f'Bip01 {c} {n}' in o.vertex_groups]; np_=0
for v in bm.verts:
    if v in vist: continue
    pila,c=[v],[]; vist.add(v)
    while pila:
        x=pila.pop(); c.append(x.index)
        for e_ in x.link_edges:
            y=e_.other_vert(x)
            if y not in vist: vist.add(y); pila.append(y)
    m=sum((o.matrix_world@o.data.vertices[k].co for k in c),Vector())/len(c)
    if len(c)<400 and m.z<1.0 and abs(m.x)>.12 and sum(any(g.group==PV and g.weight>.05 for g in o.data.vertices[k].groups) for k in c)>len(c)/2:
        for q in BR: q.remove(c)
        np_+=1
bm.free(); print('plaques',np_)
alCasc(o,casc); o=bpy.data.objects['v_visera']; alCasc(o,list(range(len(o.data.vertices))))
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
