# Les formes de la cara de l'Iri (boca per lletres, somriure i celles), les dents i la llengua, per empeltar-les a una còpia del seu model (empelta.mjs).
#   blender -b -P models/boca/formes.py     (amb BLENDER_USER_RESOURCES al Blender que té MPFB: ~/.cache/tebia-tmp/mh/bl)
# El cap del joc ve de la malla de MakeHuman (models/iri_real/a1.py): es busca quin vèrtex de la base és cada un dels seus, i s'hi porten els objectius de MakeHuman (CC0).
import bpy,os,json,importlib,re
import numpy as np
from mathutils.kdtree import KDTree
B=os.path.expanduser('~/.cache/tebia-tmp/mh/'); W_=os.path.expanduser('~/.cache/tebia-tmp/boca/'); AQ=os.path.dirname(os.path.abspath(__file__)); D=B+'bl/extensions/user_default/mpfb/data/targets/'
NB=13380
def co(o): a=np.empty(len(o.data.vertices)*3,'f8'); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def mon(o,a): M=np.array(o.matrix_world); return a@M[:3,:3].T+M[:3,3]
# 1. el cos en postura (e1.blend): l'índex de cada vèrtex és el de MakeHuman
bpy.ops.wm.open_mainfile(filepath=B+'e1.blend'); bpy.context.scene.frame_set(bpy.context.scene['f1']); c=bpy.data.objects['cos']; assert len(c.data.vertices)==NB,len(c.data.vertices)
ev=c.evaluated_get(bpy.context.evaluated_depsgraph_get()); POST=mon(ev,co(ev))
# 2. el cap del joc
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=W_+'iri.glb'); k=next(o for o in bpy.data.objects if o.name=='cap'); arm=k.find_armature()
CAP=CW=mon(k,co(k)); print('cap',len(CAP),'world min',CW.min(0),'post max',POST.max(0))
kt=KDTree(NB); [kt.insert(p,i) for i,p in enumerate(POST)]; kt.balance(); mou=np.zeros(3)
for _ in range(60): r=[kt.find(p+mou) for p in CW]; q=np.array([x[0] for x in r])-(CW+mou); mou+=np.median(q,0)+(q.mean(0)-np.median(q,0))*.5      # (el model exportat va amb la sola a zero)
print('desplaçament',mou); r=[kt.find(p+mou) for p in CW]; I=np.array([x[1] for x in r]); di=np.array([x[2] for x in r]); print('distància al vèrtex de la base: mitjana %.5f p99 %.5f màx %.5f'%(di.mean(),np.percentile(di,99),di.max()))
# 3. la mateixa cara en repòs, amb dents, llengua i els objectius
src=open(os.path.join(AQ,'../iri_real/a1.py')).read(); src=src[:src.index("HS.set_character_skin")]; exec(compile(src,'a1','exec'))
def mh(f,t):
    a=set(bpy.data.objects); HS.add_mhclo_asset(P+'makehuman_system_assets/'+f,h,asset_type=t,subdiv_levels=0); return (set(bpy.data.objects)-a).pop()
rig=HS.add_builtin_rig(h,'game_engine'); dents=mh('teeth/teeth_base/teeth_base.mhclo','Teeth'); lleng=mh('tongue/tongue01/tongue01.mhclo','Tongue')
R0=mon(h,co(h)); gi={g.name:g.index for g in h.vertex_groups}; DB=[v.index for v in h.data.vertices if any(g.group==gi['helper-lower-teeth'] for g in v.groups)]
def objectiu(noms):
    d=np.zeros_like(R0)
    for f,w in noms.items():
        f=f if '/' in f else 'expression/units/caucasian/'+f; p=D+f+'.target.gz'; assert os.path.exists(p),p
        TS.load_target(h,p,weight=1.0,name='prova'); kb=h.data.shape_keys.key_blocks[-1]; a=np.empty(len(R0)*3,'f8'); kb.data.foreach_get('co',a); b=np.empty(len(R0)*3,'f8'); h.data.shape_keys.reference_key.data.foreach_get('co',b); d+=w*((a-b).reshape(-1,3)@np.array(h.matrix_world)[:3,:3].T); h.shape_key_remove(kb)
    return d
# del repòs de MakeHuman al cap del joc: un gir i una mida (els vèrtexs de la cara, que van sencers amb el cap)
m=(di<.002)&(R0[I][:,2]>R0[DB].mean(0)[2]-.03); A=R0[I][m]; Bc=CAP[m]; ca,cb=A.mean(0),Bc.mean(0); U,S,Vt=np.linalg.svd((A-ca).T@(Bc-cb)); s=np.sign(np.linalg.det(Vt.T@U.T)); G=Vt.T@np.diag([1,1,s])@U.T; e=(S*[1,1,s]).sum()/((A-ca)**2).sum(); res=np.linalg.norm((A-ca)@G.T*e+cb-Bc,axis=1); print('ajust: escala %.4f error mitjà %.5f màx %.5f (%d vèrtexs)'%(e,res.mean(),res.max(),m.sum()))
porta=lambda x:(x-ca)@G.T*e+cb
F={'oberta':{'mouth-open':1},'rodona':{'mouth-open':.42,'mouth-pursing':.75,'mouth-protusion':.45},'estirada':{'mouth-open':.22,'mouth-retraction':.55,'mouth-parling':.45,'mouth-corner-puller':.12},
 'tancada':{'mouth-compression':.6},'dents':{'mouth-open':.10,'mouth-elevation':.45,'mouth-parling':.25},'somriu':{'mouth-corner-puller':1},
 'celles_amunt':{'eyebrows-left-up':1,'eyebrows-right-up':1},'celles_avall':{'eyebrows-left-down':1,'eyebrows-right-down':1},'pena':{'eyebrows-left-inner-up':1,'eyebrows-right-inner-up':1}}
yup=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
out={'cap':yup(CAP),'I':I}
for n,q in F.items():
    d=objectiu(q); out['f_'+n]=yup(d[I]@G.T*e); out['m_'+n]=yup((d[DB].mean(0)@G.T*e)[None])[0]; print(n,'màx mm %.1f'%(1000*np.linalg.norm(d[:NB],axis=1).max()),'dents de baix mm',np.round(1000*d[DB].mean(0),1))
for n,o in (('dents',dents),('llengua',lleng)):
    o.data.calc_loop_triangles(); V=mon(o,co(o)); T=np.array([t.vertices for t in o.data.loop_triangles]); z=V[:,2]
    out['v_'+n]=yup(porta(V)); out['t_'+n]=T; out['b_'+n]=(z<(z.min()+z.max())/2).astype(float) if n=='dents' else np.ones(len(V)); print(n,len(V),len(T))
json.dump({q:np.round(a,6).tolist() for q,a in out.items()},open(W_+'formes.json','w')); print('FET')
