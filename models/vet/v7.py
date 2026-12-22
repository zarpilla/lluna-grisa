# la Vet, etapa 7 (com iri_real/a7.py): posicions de repos i UV del cap, i les celles vistes de cara (a8.py en pinta la pell)
import bpy,os
import numpy as np
B=os.path.expanduser('~/.cache/tebia-tmp/vet/'); bpy.ops.wm.open_mainfile(filepath=B+'e1.blend'); o=bpy.data.objects['cos']; me=o.data; l=me.uv_layers[0].data; me.calc_loop_triangles()
er=o.vertex_groups['ears'].index; ear=[float(any(g.group==er for g in v.groups)) for v in me.vertices]; P=[];U=[];E=[]
for t in me.loop_triangles:
    if min(me.vertices[i].co.z for i in t.vertices)<1.30 or max(abs(me.vertices[i].co.x) for i in t.vertices)>.13: continue
    P.append([me.vertices[i].co[:] for i in t.vertices]); U.append([l[i].uv[:] for i in t.loops]); E.append([ear[i] for i in t.vertices])
c=bpy.data.objects['celles'].data; c.calc_loop_triangles()
np.savez(B+'cap.npz',P=P,U=U,E=E,C=[[c.vertices[i].co[:] for i in t.vertices] for t in c.loop_triangles]); print(len(P))
