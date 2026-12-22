# la Vet, etapa 5: pesos, malla de joc i textures cuinades (tota la roba en un atles)   -- bash run.sh v5.py 2048
import bpy,bmesh,sys,os,json,math,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import v3,cabell
from v3 import act
B=v3.B; TX=B+'cuinat/'; os.makedirs(TX,exist_ok=True); MIDA=int(sys.argv[sys.argv.index('--')+1:][0])
sc,rig,f=v3.carrega(True); MAPA=json.loads(sc['mapa'])
cab,mon=cabell.textura(TX); v3.materials(f,cab,mon)
bpy.data.objects.remove(f.pop('celles'),do_unlink=True)   # les celles van pintades a la pell (v8)
def ap(o,m): act(o); bpy.ops.object.modifier_apply(modifier=m)
def decima(o,k):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=k; ap(o,'d')
g=f['granota']
# ---- pesos: el cap i el que hi porta, al cap; les peces rígides de la cintura, als malucs; la resta, com la granota
CAP={'cap','ulls','pestanyes','cabell','monyos','tira','copes','vidres'}; MALUC={'sivella','bossa','tapa','bosseta','clau'}
tenen={'mans','granota','botes'}
for k,o in f.items():
    if k in tenen: continue
    o.vertex_groups.clear(); n=len(o.data.vertices)
    if k in CAP: o.vertex_groups.new(name='head').add(range(n),1,'REPLACE')
    elif k in MALUC: o.vertex_groups.new(name='pelvis').add(range(n),1,'REPLACE')
    else:
        for q in MAPA: o.vertex_groups.new(name=q)
        m=o.modifiers.new('p','DATA_TRANSFER'); m.object=g; m.use_vert_data=True; m.data_types_verts={'VGROUP_WEIGHTS'}; m.vert_mapping='POLYINTERP_NEAREST'; m.layers_vgroup_select_src='ALL'; m.layers_vgroup_select_dst='NAME'; ap(o,'p')
# el cap: els grups de MakeHuman, però només el del cap (com l'Iri, els ulls i les parpelles els posa v6)
o=f['cap']; vs=range(len(o.data.vertices)); o.vertex_groups.clear(); o.vertex_groups.new(name='head').add(vs,1,'REPLACE')
# ---- malla de joc: l'alta de la granota només serveix per cuinar-ne els plecs i la costura
alta=g.copy(); alta.data=g.data.copy(); alta.name='alta'; sc.collection.objects.link(alta); decima(g,.35)
for k,r in (('botes',.5),('mans',.5),('pestanyes',.40)): decima(f[k],r)
APART={'cap','mans','ulls','pestanyes','cabell','monyos','vidres'}; COS=[o for k,o in f.items() if k not in APART]   # la tira i les copes de les ulleres, a l'atles
for o in COS:
    l=o.data.uv_layers.new(name='atles'); o.data.uv_layers.active=l
act(*COS); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0025,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
# ---- cuina
v3.escena(sc); sc.cycles.samples=10; sc.cycles.use_denoising=False
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o)
for k in APART: f[k].hide_render=True
mats={m for o in COS+[alta] for m in o.data.materials if m}
ims={n:bpy.data.images.new(f'r_{n}',MIDA,MIDA,alpha=False,is_data=n!='color') for n in('color','nrm','rug','met')}
def desti(im):
    for m in mats:
        t=m.node_tree; n=t.nodes.get('_desti') or t.nodes.new('ShaderNodeTexImage'); n.name='_desti'; n.image=im; t.nodes.active=n
surt={}
for m in mats:
    t=m.node_tree; o=next(x for x in t.nodes if x.type=='OUTPUT_MATERIAL' and x.is_active_output); p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); surt[m.name]=(o,p)
def emet(camp):
    for m in mats:
        t=m.node_tree; o,p=surt[m.name]; e=t.nodes.get('_em') or t.nodes.new('ShaderNodeEmission'); e.name='_em'; c=e.inputs[0]
        for l in list(c.links): t.links.remove(l)
        i=p.inputs[camp]
        if i.links: t.links.new(i.links[0].from_socket,c)
        else: v=i.default_value; c.default_value=tuple(v) if hasattr(v,'__len__') else (v,v,v,1)
        t.links.new(e.outputs[0],o.inputs[0])
def torna():
    for m in mats: o,p=surt[m.name]; m.node_tree.links.new(p.outputs[0],o.inputs[0])
altres=[o for o in COS if o is not g]
def cuina(im,tipus):
    desti(im); alta.hide_render=False
    act(g); alta.select_set(True); bpy.context.view_layer.objects.active=g
    for o in altres: o.hide_render=tipus!='EMIT'
    bpy.ops.object.bake(type=tipus,use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,margin=6,use_clear=False)
    for o in altres: o.hide_render=False
    alta.hide_render=True; act(*altres); bpy.ops.object.bake(type=tipus,use_selected_to_active=False,margin=6,use_clear=False)
t0=time.time(); emet('Base Color'); cuina(ims['color'],'EMIT'); emet('Roughness'); cuina(ims['rug'],'EMIT'); emet('Metallic'); cuina(ims['met'],'EMIT'); torna(); cuina(ims['nrm'],'NORMAL'); print('cuinat',round(time.time()-t0))
for n,i in ims.items(): i.filepath_raw=TX+f'r_{n}.png'; i.file_format='PNG'; i.save()
# ---- grups amb el nom de Rocketbox, i una sola malla per material
def neteja(o,uv):
    if not o.data.uv_layers: o.data.uv_layers.new(name='x'); uv='x'
    for l in [l.name for l in o.data.uv_layers if l.name!=uv]: o.data.uv_layers.remove(o.data.uv_layers[l])
    o.data.uv_layers[0].name='UVMap'
    for q in [q.name for q in o.vertex_groups if q.name not in MAPA]: o.vertex_groups.remove(o.vertex_groups[q])
    for q in o.vertex_groups: q.name='Bip01 '+MAPA[q.name]
for k,o in f.items(): neteja(o,'atles' if o in COS else (o.data.uv_layers[0].name if o.data.uv_layers else ''))   # el cap i les mans, amb les UV de MakeHuman: fan servir la mateixa pell
bpy.data.objects.remove(alta,do_unlink=True); act(g,*altres); bpy.ops.object.join(); g.name='roba'
fin=[g]
for k in ('cap','mans','ulls','pestanyes','cabell','monyos','vidres'): f[k].name=k; fin.append(f[k])
for o in fin: o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('m_'+o.name)); [setattr(p,'material_index',0) for p in o.data.polygons]; print(o.name,sum(len(p.vertices)-2 for p in o.data.polygons),'triangles')
arm=bpy.data.objects['vet']
for o in list(bpy.data.objects):
    if o not in fin and o is not arm: bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=B+'e5.blend')
