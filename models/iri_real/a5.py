# etapa 5: cuina les textures i exporta al joc
import bpy,bmesh,sys,os,json,math,time
sys.path.insert(0,os.path.expanduser('~/.cache/tebia-tmp/mh')); import a3,peces
from a3 import mat,posa
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
B=a3.B; R='/home/jordi/Documents/work/malaherbasoft/lluna-grisa/'; OUT=R+'public/models/'; TX=B+'cuinat/'; os.makedirs(TX,exist_ok=True)
Q=sys.argv[sys.argv.index('--')+1:]; QUE=Q[0]; J=QUE=='jaqueta'; MIDA=int(Q[1]); PR='j' if J else 'v'
sc,rig,f=a3.carrega(QUE,True); MAPA=json.loads(sc['mapa'])
if J: cabell.textura(TX) if 'cabell' in globals() else a3.cabell.textura(TX)
gname='jaqueta' if J else 'vestit'; bpy.data.objects.remove(f.pop('celles'),do_unlink=True)   # les celles van pintades a la pell (a8)
for k in list(f):
    if f[k] is None: f.pop(k)
peces.fes(sc,rig,f,J,mat,posa)
if J:   # pantalons verds
    m=f['pantalons'].data.materials[0]; t=m.node_tree; p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); l=p.inputs['Base Color'].links[0]; x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=.25; h.inputs['Value'].default_value=1.7; t.links.new(l.from_socket,h.inputs['Color']); t.links.new(h.outputs[0],x.inputs[6]); x.inputs[7].default_value=(.62,.60,.34,1); t.links.new(x.outputs[2],p.inputs['Base Color'])
def act(*os_):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=os_[0]
def ap(o,m): act(o); bpy.ops.object.modifier_apply(modifier=m)
def decima(o,k):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=k; ap(o,'d')
if 'goma' in f: posa(f['goma'],peces.pla('gomac',(.03,.03,.03),.7))
# ---- pesos
g=f[gname]
RIG=dict(casc='spine_03'); CAP={'cap','ulls','celles','pestanyes','cabell','casquet'}
rigids={'coll','visera','closca','marc','orella1','orella-1','llanterna','motxilla','tapa','ampolla1','ampolla-1','cap1','cap-1','cul1','cul-1','manega','caixeta','boto0','boto1','boto2','boto3','manega2','corretja1','corretja-1'} if not J else set()
tenen={'cap','mans','pantalons','botes',gname}
for k,o in f.items():
    if k in tenen: continue
    o.vertex_groups.clear(); n=len(o.data.vertices)
    if k in CAP or k in('goma',) or k in rigids or k in('trena','puntes'):
        if k in('trena','puntes','goma'):
            vh=o.vertex_groups.new(name='head'); ve=o.vertex_groups.new(name='spine_03'); hz=(rig.matrix_world@rig.pose.bones['head'].head).z
            for v in o.data.vertices: w=1-min(1,max(0,(hz+.01-v.co.z)/.09)); w=w*w*(3-2*w); vh.add([v.index],w,'REPLACE'); ve.add([v.index],1-w,'REPLACE')
        else: o.vertex_groups.new(name='head' if k in CAP else 'spine_03').add(range(n),1,'REPLACE')
    else:
        for q in MAPA: o.vertex_groups.new(name=q)
        m=o.modifiers.new('p','DATA_TRANSFER'); m.object=g; m.use_vert_data=True; m.data_types_verts={'VGROUP_WEIGHTS'}; m.vert_mapping='POLYINTERP_NEAREST'; m.layers_vgroup_select_src='ALL'; m.layers_vgroup_select_dst='NAME'; ap(o,'p')
# ---- malla de joc: l'alta queda nomes per cuinar-ne els plecs
alta=g.copy(); alta.data=g.data.copy(); alta.name='alta'; sc.collection.objects.link(alta); decima(g,.24 if J else .22)
for k,r in (('botes',.35),('mans',.5),('pestanyes',.40)): decima(f[k],r)
COS=[o for k,o in f.items() if k not in CAP|{'trena','puntes','visera','ulls'}]
for o in COS:
    for l in list(o.data.uv_layers): pass
    l=o.data.uv_layers.new(name='atles'); o.data.uv_layers.active=l
    if o.data.uv_layers.get('atles') is None: print('sense uv',o.name)
for o in COS: o.data.uv_layers['atles'].active=True
act(*COS); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0025,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
# ---- cuina
a3.escena(sc); sc.cycles.samples=10; sc.cycles.use_denoising=False
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o)
for k in CAP|{'visera','trena','puntes'}:
    if k in f: f[k].hide_render=True
mats={m for o in COS+[alta] for m in o.data.materials if m}
ims={n:bpy.data.images.new(f'{PR}_{n}',MIDA,MIDA,alpha=False,is_data=n!='color') for n in('color','nrm','rug','met')}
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
    desti(im); sc.render.bake.margin=6; sc.render.bake.use_clear=False; alta.hide_render=False
    bpy.ops.object.select_all(action='DESELECT'); alta.select_set(True); g.select_set(True); bpy.context.view_layer.objects.active=g
    for o in altres: o.hide_render= tipus!='EMIT'
    bpy.ops.object.bake(type=tipus,use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,margin=6,use_clear=False)
    for o in altres: o.hide_render=False
    alta.hide_render=True; act(*altres); bpy.ops.object.bake(type=tipus,use_selected_to_active=False,margin=6,use_clear=False)
t0=time.time(); emet('Base Color'); cuina(ims['color'],'EMIT'); emet('Roughness'); cuina(ims['rug'],'EMIT'); emet('Metallic'); cuina(ims['met'],'EMIT'); torna(); cuina(ims['nrm'],'NORMAL'); print('cuinat',round(time.time()-t0))
for n,i in ims.items(): i.filepath_raw=TX+f'{PR}_{n}.png'; i.file_format='PNG'; i.save()
# ---- grups amb el nom de Rocketbox, i una sola malla per material
def neteja(o,uv):
    if not o.data.uv_layers: o.data.uv_layers.new(name='x'); uv='x'
    for l in [l.name for l in o.data.uv_layers if l.name!=uv]: o.data.uv_layers.remove(o.data.uv_layers[l])
    o.data.uv_layers[0].name='UVMap'
    for a in [a.name for a in o.data.attributes if a.name in('costura',)]: o.data.attributes.remove(o.data.attributes[a])
    for q in [q.name for q in o.vertex_groups if q.name not in MAPA]: o.vertex_groups.remove(o.vertex_groups[q])
    for q in o.vertex_groups: q.name='Bip01 '+MAPA[q.name]
for k,o in f.items(): neteja(o,'atles' if o in COS else (o.data.uv_layers[0].name if o.data.uv_layers else ''))
bpy.data.objects.remove(alta,do_unlink=True); act(g,*altres); bpy.ops.object.join(); g.name=PR+'_roba'
fin=[g]; 
for k in ('trena','puntes','visera','cap','ulls','celles','pestanyes','cabell','casquet'):
    if k in f: f[k].name=(PR+'_' if k in('trena','puntes','visera') else '')+k; fin.append(f[k])
for o in fin: o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('m_'+o.name)); [setattr(p,'material_index',0) for p in o.data.polygons]; print(o.name,sum(len(p.vertices)-2 for p in o.data.polygons),'triangles')
arm=bpy.data.objects['iri']
for o in list(bpy.data.objects):
    if o not in fin and o is not arm: bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=B+f'e5-{PR}.blend')
