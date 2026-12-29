# (1854) El coll i les espatlles de la granota, sencers: els de l'original, abans d'alleugerir-la (en alleugerir-la, al coll hi quedaven dents, i a l'espatlla, talls)
#   bash run.sh coll.py            escriu coll.json: les peces noves i quins triangles del vet.glb hi sobren. Després, node models/vet/coll.mjs
import bpy,bmesh,sys,os,json
from mathutils.bvhtree import BVHTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import v3
GRUIX=.0011; PUJA=.0185                 # mitja tela del coll; i el que puja v6 en exportar
sc,rig,f=v3.carrega(True); MAPA=json.loads(sc['mapa']); g=f['granota']; act=v3.act; glb=lambda c:[round(c[0],5),round(c[2]+PUJA,5),round(-c[1],5)]; nrm=lambda n:[round(n[0],4),round(n[2],4),round(-n[1],4)]
def peces(me):
    """De quina peça de costura és cada cara (illes de la textura): 0, el coll; 1, el cos i les mànigues; 2, la resta (la cremallera i la seva tira)."""
    l=me.uv_layers[0].data; par={}
    def cap(a):
        while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
        return a
    clau=lambda i:(me.loops[i].vertex_index,round(l[i].uv[0],5),round(l[i].uv[1],5))
    for p in me.polygons:
        a=cap(clau(p.loop_indices[0]))
        for i in p.loop_indices[1:]: par[cap(clau(i))]=a
    cx={}
    for p in me.polygons:
        q=cx.setdefault(cap(clau(p.loop_indices[0])),[9,9,-9,-9])
        for i in p.loop_indices: u=l[i].uv; q[:]=[min(q[0],u[0]),min(q[1],u[1]),max(q[2],u[0]),max(q[3],u[1])]
    que={k:0 if q[1]>.7 and .8<q[3]<.86 and q[2]<.35 else 1 if q[2]<.41 and q[3]-q[1]>.3 else 2 for k,q in cx.items()}; print('coll: illes',[sum(x==k for x in que.values()) for k in range(3)]); return [que[cap(clau(p.loop_indices[0]))] for p in me.polygons]
def dins(c): return min(c.z-1.29,.16-abs(c.x),max(abs(c.x)-.022,c.y+.06))             # fins on arriba l'espatlla nova: metres cap endins de la vora
P,N,T,W=[],[],[],[]
def pes(o,v): return {'Bip01 '+MAPA[o.vertex_groups[q.group].name]:round(q.weight,4) for q in v.groups if q.weight>1e-3 and o.vertex_groups[q.group].name in MAPA}
def peca(si):
    o=g.copy(); o.data=g.data.copy(); sc.collection.objects.link(o); no=[p.index for p in o.data.polygons if not si(o.data,p)]
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in no],context='FACES'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
que=peces(g.data); c=peca(lambda me,p:que[p.index]==0); e=peca(lambda me,p:que[p.index]==1 and max(dins(me.vertices[i].co) for i in p.vertices)>-.012)
# ---- què hi sobra: el coll vell i l'espatlla vella (els triangles que hi són sencers)
alta=g.data.copy(); arbre=[BVHTree.FromPolygons([v.co for v in alta.vertices],[tuple(p.vertices) for p in alta.polygons if que[p.index]==k]) for k in range(3)]
m=g.modifiers.new('d','DECIMATE'); m.ratio=.35; h=g; act(h); bpy.ops.object.modifier_apply(modifier='d'); me=h.data; me.calc_loop_triangles(); vell=[]      # com v5
for t in me.loop_triangles:
    q=[me.vertices[i].co for i in t.vertices]; x=(q[0]+q[1]+q[2])/3
    if x.z<1.28: continue
    d=[sum(a.find_nearest(y)[3] for y in q+[x]) for a in arbre]; k=d.index(min(d))
    if k==0 or k==1 and min(map(dins,q))>0: vell.append(glb(x))
# ---- l'espatlla: a la vora s'enfonsa 3 mm sota la que hi queda
e_=e.data; bm=bmesh.new(); bm.from_mesh(e_); bm.normal_update(); s=1 if sum(v.normal.z for v in bm.verts if abs(v.co.x)>.06 and v.co.z>1.33)>0 else -1; bm.to_mesh(e_); bm.free()
k0=len(P)
for v in e_.vertices: n=v.normal*s; x=max(0,min(1,(.014-dins(v.co))/.02)); P.append(glb(v.co-n*.003*x)); N.append(nrm(n)); W.append(pes(e,v))
e_.calc_loop_triangles(); T+=[k0+i for t in e_.loop_triangles for i in (t.vertices if s>0 else t.vertices[::-1])]; nE=len(T)//3
# ---- el coll: suavitzat, i amb gruix
c.modifiers.clear(); m=c.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=1; m.boundary_smooth='PRESERVE_CORNERS'; act(c); bpy.ops.object.modifier_apply(modifier='s'); w=[pes(c,v) for v in c.data.vertices]
bm=bmesh.new(); bm.from_mesh(c.data); bmesh.ops.triangulate(bm,faces=bm.faces); bm.verts.ensure_lookup_table(); bm.normal_update(); n=len(bm.verts); k0=len(P)
for s in (1,-1):
    for v in bm.verts: P.append(glb(v.co+v.normal*GRUIX*s)); N.append(nrm(v.normal*s)); W.append(w[v.index])
    for q in bm.faces: i=[k0+v.index+(0 if s>0 else n) for v in q.verts]; T+=i if s>0 else i[::-1]
for a_ in bm.edges:                     # el cantell
    if not a_.is_boundary: continue
    lo=a_.link_loops[0]; a,b=lo.vert,lo.link_loop_next.vert; d=(b.co-a.co).cross(lo.face.normal).normalized(); k=len(P)
    for v,s in ((a,1),(b,1),(b,-1),(a,-1)): P.append(glb(v.co+v.normal*GRUIX*s)); N.append(nrm(d)); W.append(w[v.index])
    T+=[k,k+2,k+1,k,k+3,k+2]
json.dump(dict(p=P,n=N,t=T,w=W,coll=[k0,n],vell=vell),open(os.path.dirname(os.path.abspath(__file__))+'/coll.json','w'),separators=(',',':')); print('coll:',len(P),'vèrtexs,',len(T)//3,'triangles (espatlla',nE,'); hi sobren',len(vell))
