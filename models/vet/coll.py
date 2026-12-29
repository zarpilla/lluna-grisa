# (1854) El coll i les espatlles de la granota, sencers, i les butxaques del pit, noves: els de l'original, abans d'alleugerir-la (en alleugerir-la, al coll hi quedaven dents, i a l'espatlla, talls)
#   bash run.sh coll.py            escriu coll.json: les peces noves i quins triangles del vet.glb hi sobren. Després, node models/vet/coll.mjs
import bpy,bmesh,sys,os,json
from mathutils.bvhtree import BVHTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import v3
GRUIX=.0011; PUJA=.0185                 # mitja tela del coll; i el que puja v6 en exportar
sc,rig,f=v3.carrega(True); MAPA=json.loads(sc['mapa']); g=f['granota']; act=v3.act; glb=lambda c:[round(c[0],5),round(c[2]+PUJA,5),round(-c[1],5)]; nrm=lambda n:[round(n[0],4),round(n[2],4),round(-n[1],4)]
def peces(me):
    """De quina peça de costura és cada cara (illes de la textura): 0, el coll; 1, el cos i les mànigues; 2, la resta (la cremallera i la seva tira); 3, les butxaques del pit."""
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
    que={k:0 if q[1]>.7 and .8<q[3]<.86 and q[2]<.35 else 1 if q[2]<.41 and q[3]-q[1]>.3 else 3 if q[0]>.4 and q[2]<.5 and q[1]>.76 and q[3]<.82 else 2 for k,q in cx.items()}; print('coll: illes',[sum(x==k for x in que.values()) for k in range(4)]); return [que[cap(clau(p.loop_indices[0]))] for p in me.polygons]
def dins(c): return min(c.z-1.29,.16-abs(c.x),max(abs(c.x)-.022,c.y+.06))             # fins on arriba l'espatlla nova: metres cap endins de la vora
P,N,T,W=[],[],[],[]
def pes(o,v): return {'Bip01 '+MAPA[o.vertex_groups[q.group].name]:round(q.weight,4) for q in v.groups if q.weight>1e-3 and o.vertex_groups[q.group].name in MAPA}
def peca(si):
    o=g.copy(); o.data=g.data.copy(); sc.collection.objects.link(o); no=[p.index for p in o.data.polygons if not si(o.data,p)]
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in no],context='FACES'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
que=peces(g.data); c=peca(lambda me,p:que[p.index]==0); e=peca(lambda me,p:que[p.index]==1 and max(dins(me.vertices[i].co) for i in p.vertices)>-.012)
# ---- què hi sobra: el coll vell i l'espatlla vella (els triangles que hi són sencers)
alta=g.data.copy(); arbre=[BVHTree.FromPolygons([v.co for v in alta.vertices],[tuple(p.vertices) for p in alta.polygons if que[p.index]==k]) for k in range(4)]
m=g.modifiers.new('d','DECIMATE'); m.ratio=.35; h=g; act(h); bpy.ops.object.modifier_apply(modifier='d'); me=h.data; me.calc_loop_triangles(); vell=[]      # com v5
for t in me.loop_triangles:
    q=[me.vertices[i].co for i in t.vertices]; x=(q[0]+q[1]+q[2])/3
    if x.z<1.1: continue
    d=[sum(a.find_nearest(y)[3] for y in q+[x]) for a in arbre]; k=d.index(min(d))
    if k==3 or x.z>1.28 and k==0 or x.z>1.28 and k==1 and min(map(dins,q))>0: vell.append(glb(x))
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
# ---- les butxaques: la bossa i la solapa, arran del pit de joc (les d'abans s'aixecaven com una ala). UV: el racó de relleu.py
U=[None]*len(P); X,Y,AM,AL=(460, 1414, 200, 200); from mathutils import Vector
pit=[tuple(t.vertices) for t in me.loop_triangles if .02<abs(sum(me.vertices[i].co.x for i in t.vertices)/3)<.17 and glb(sum((me.vertices[i].co for i in t.vertices),Vector())/3) not in vell]; A=BVHTree.FromPolygons([v.co for v in me.vertices],pit)
def davant(x,z): h=A.ray_cast(Vector((x,-.4,z)),Vector((0,1,0))); return h if h[0] else None
def alt(x,z): return davant(x,z)[0].y
def pesos(x,z):
    _,_,i,_=davant(x,z); r={}; q=[(me.vertices[j],1/((me.vertices[j].co.xz-Vector((x,z))).length+.002)) for j in pit[i]]
    for v,k in q:
        for o,w_ in pes(g,v).items(): r[o]=r.get(o,0)+w_*k
    t=sum(r.values()); return {o:round(w_/t,4) for o,w_ in r.items()}
def full(nx,nz,on,gruix,v0,v1):            # una làmina: on(a,b) dona (x,z), amb a i b de 0 a 1, de dins a fora i de dalt a baix
    Q=[[on(a/nx,b/nz) for a in range(nx+1)] for b in range(nz+1)]; y=[[alt(*q) for q in f_] for f_ in Q]
    y0=y
    for _ in range(3): y=[[min(y0[b][a],sum(y[max(0,min(nz,b+d))][max(0,min(nx,a+e))] for d in(-1,0,1) for e in(-1,0,1))/9) for a in range(nx+1)] for b in range(nz+1)]
    V=[[Vector((Q[b][a][0],y[b][a]-gruix,Q[b][a][1])) for a in range(nx+1)] for b in range(nz+1)]; uv=lambda a,b:[round((X+AM*(a/nx))/2048,5),round((Y+AL*(v0+(v1-v0)*b/nz))/2048,5)]; k=len(P)
    def tri(*i):                           # cap enfora: segons la normal del primer punt
        a,b,c=(Vector(P[j]) for j in i); T.extend(i if (b-a).cross(c-a).dot(Vector(N[i[0]]))>0 else i[::-1])
    for b in range(nz+1):
        for a in range(nx+1):
            n=(V[b][min(nx,a+1)]-V[b][max(0,a-1)]).cross(V[min(nz,b+1)][a]-V[max(0,b-1)][a]).normalized(); n=n if n.y<0 else -n; P.append(glb(V[b][a])); N.append(nrm(n)); W.append(pesos(*Q[b][a])); U.append(uv(a,b))
    for b in range(nz):
        for a in range(nx): i=k+b*(nx+1)+a; tri(i,i+1,i+nx+1); tri(i+1,i+nx+2,i+nx+1)
    vora=[(a,0) for a in range(nx+1)]+[(nx,b) for b in range(1,nz+1)]+[(a,nz) for a in range(nx-1,-1,-1)]+[(0,b) for b in range(nz-1,-1,-1)]; m_=sum((V[b][a] for a,b in vora),Vector())/len(vora)
    for (a,b),(c_,d) in zip(vora,vora[1:]):
        n=V[d][c_]-V[b][a]; n=Vector((n.z,0,-n.x)).normalized(); n=n if n.dot(V[b][a]-m_)>0 else -n; j=len(P)
        for (e_,h_),f_ in (((a,b),0),((c_,d),0),((c_,d),1),((a,b),1)): P.append(glb(V[h_][e_]+Vector((0,(gruix+.0015)*f_,0)))); N.append(nrm(n)); W.append(pesos(*Q[h_][e_])); U.append(uv(e_,h_))
        tri(j,j+1,j+2); tri(j,j+2,j+3)
abans=len(T)//3
for x0,x1 in ((.050,.117),(-.056,-.123)):
    s=1 if x1>x0 else -1
    def bossa(a,b): z=1.222-.084*b; e_=max(0,.011-.084*(1-b)); return x0+s*e_+(x1-x0-2*s*e_)*a,z            # els racons de baix, tallats
    def solapa(a,b): return x0-s*.002+(x1-x0+s*.004)*a,1.227-(.024+.007*(1-abs(2*a-1)))*b                     # acaba una mica en punta
    full(16,18,bossa,.0022,.3,1); full(16,7,solapa,.0042,0,.3)
print('coll: butxaques',len(T)//3-abans,'triangles')
json.dump(dict(p=P,n=N,t=T,w=W,uv=U,coll=[k0,n],vell=vell),open(os.path.dirname(os.path.abspath(__file__))+'/coll.json','w'),separators=(',',':')); print('coll:',len(P),'vèrtexs,',len(T)//3,'triangles (espatlla',nE,'); hi sobren',len(vell))
