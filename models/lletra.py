"""
La lletra dels rètols dels models (la de Blender), en triangles, perquè el joc els pugui escriure en qualsevol llengua (src/gris/retols.ts).
Surt a src/gris/retols/lletra.json: per a cada caràcter, quant avança i els triangles, en deumil·lèsimes de la mida (i a la clau buida, a quina alçada
queda la línia de base d'un rètol centrat). Només cal tornar-la a fer
si una llengua nova demana un caràcter que no hi és (CARACTERS).

    blender -b -P models/lletra.py
"""
import json, os
import bpy

CARACTERS = ''.join(chr(c) for c in range(33, 127)) + ''.join(chr(c) for c in range(0xA1, 0x180) if c != 0xAD) + 'ȘșȚț–—‘’‚“”„…•€™−'
E = 10000
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene


def malla(t, mig=False):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = 1; cu.resolution_u = 4; cu.fill_mode = 'FRONT'
    if mig: cu.align_x = cu.align_y = 'CENTER'
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    v = [(x.co.x, x.co.y) for x in me.vertices]; i = [tuple(t.vertices) for t in me.loop_triangles]; bpy.data.objects.remove(o); return v, i


barra = max(x for x, _ in malla('|')[0])      # fins on arriba una barra: diu quant avança el caràcter que porta al davant
bases = [round(min(y for _, y in malla(c, True)[0]) * E) for c in ('H', 'HÇ', 'HÀg')]; print('base', bases)      # on queda la línia de base d'un rètol centrat
lletres = {'': [round(min(y for _, y in malla('H', True)[0]) * E), [], []], ' ': [round((max(x for x, _ in malla('| |')[0]) - max(x for x, _ in malla('||')[0])) * E), [], []]}
for c in CARACTERS:
    v, tris = malla(c); q, nou, on = [], {}, []
    for x, y in v:                             # (els punts repetits, un sol cop)
        k = (round(x * E), round(y * E)); on.append(nou.setdefault(k, len(nou)))
    for k in nou: q += k
    i = []
    for a, b, d in tris:
        A, B, D = v[a], v[b], v[d]; s = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); t = (on[a], on[b], on[d])
        if len(set(t)) == 3: i += t if s > 0 else (t[0], t[2], t[1])
    lletres[c] = [round((max(x for x, _ in malla(c + '|')[0]) - barra) * E), q, i]
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'gris', 'retols', 'lletra.json'); os.makedirs(os.path.dirname(f), exist_ok=True)
json.dump(lletres, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('LLETRA', len(lletres), 'caràcters', os.path.getsize(f), 'bytes')
