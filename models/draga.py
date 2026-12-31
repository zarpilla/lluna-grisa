"""
L'holograma de la Draga, a la taula de llum de la presa (1942): el model de Vesper (vesper/models/blender/draga.py), amb més detall de forma i sense textures.

    blender -b -P models/draga.py          # public/sales/draga.glb

Tot és de debò, en metres: x a estribord, y cap a proa, z amunt (al glTF, y amunt i la proa a -z). El joc (src/gris/presa/holograma.ts) en fa servir:
  casc, rotol                les cares del buc (vidre) i el nom de la torre
  entra, surt, mestra        l'aire: de la boca als dipòsits, i dels dipòsits a la mestra i a la vall; i la roda de la vàlvula mestra
  l_fort, l_fi               les arestes del buc: la silueta i el detall
  l_entra, l_surt, l_mestra  les arestes dels tubs i de la vàlvula
"""
import math, os, sys
import bmesh, bpy
from mathutils import Vector as V
AQUI = os.path.dirname(os.path.abspath(__file__)); VESPER = os.path.normpath(os.path.join(AQUI, '../../vesper/models/blender/draga.py')); SURT = os.path.normpath(os.path.join(AQUI, '../public/sales/draga.glb'))
sys.path.insert(0, os.path.dirname(VESPER)); TAU = math.tau

# El model de Vesper, tret del final (que el desa allà) i de les caixes de xoc
codi = open(VESPER).read().split("\nfinish('draga'")[0]; _f = __file__; __file__ = VESPER; exec(compile(codi, VESPER, 'exec'), globals()); __file__ = _f
from comu import make, _catmull  # noqa: E402
import comu  # noqa: E402

def fora(*prefixos):
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and any(o.name.startswith(p) for p in prefixos): bpy.data.objects.remove(o)
# el que es refà, i el que de prop no diu res (panells solts, finestres, plaques, llums, guardes de falca)
fora('faixa', 'panell', 'fin', 'boca', 'gola', 'dent', 'diposit', 'cinxa', 'bressol', 'tub_valv', 'roda', 'radi_roda', 'canonada_llom', 'torre', 'kessel', 'pal_torre', 'llum_torre', 'tovera', 'flama', 'h_', 'mestra_', 'mano', 'pad_')
M = FOSC; LIN = {'l_fort': [], 'l_fi': [], 'l_entra': [], 'l_surt': [], 'l_mestra': []}
def recta(c, *p): LIN[c] += [(V(a), V(b)) for a, b in zip(p, p[1:])]
def anell(c, o, r, u, w, n=48, a0=0, a1=TAU): o, u, w = V(o), V(u), V(w); recta(c, *[o + (u * math.cos(a0 + (a1 - a0) * k / n) + w * math.sin(a0 + (a1 - a0) * k / n)) * r for k in range(n + 1)])
def corba(c, pts, **k): recta(c, *_catmull(pts, 6))
def caixa(nom, o, d, b=0, **k): return box(nom, o, d, M, b, **k)
X_, Y_, Z_ = (1, 0, 0), (0, 1, 0), (0, 0, 1)

# ─── El buc: quadernes, planxes i carener ──────────────────────────────────────
PROF = [(52, -232), (62, -200), (64, -120), (64, 120), (58, 160), (50, 190), (44, 204)]
def R(y):
    for (r0, y0), (r1, y1) in zip(PROF, PROF[1:]):
        if y <= y1: return r0 + (r1 - r0) * max(0, (y - y0) / (y1 - y0))
    return PROF[-1][0]
SEN = math.sin(math.pi / 3)
def hexa(y, g=0.): r = R(y) + g; return [V((r * math.cos(k * TAU / 6), y, r * SZ * math.sin(k * TAU / 6))) for k in range(6)]
def quaderna(c, y, g=.3):
    h = hexa(y, g)
    for k in range(6):
        a, b = h[k], h[(k + 1) % 6]
        if HY0 <= y <= HY1 and k in (2, 3):      # a babord hi ha l'hangar obert: la quaderna s'hi atura
            t = (a.z - (HZ1 if k == 2 else HZ0)) / (a.z - b.z) if a.z != b.z else 0
            if k == 2: recta(c, a, a.lerp(b, min(1, t)))
            else: t = (HZ0 - a.z) / (b.z - a.z); recta(c, a.lerp(b, max(0, t)), b)
        else: recta(c, a, b)
for y in range(-222, 200, 21): quaderna('l_fi', y)
for y in (-180, -110, 80, 150):                                                                                   # les quatre faixes, amb gruix
    lathe(f'faixa{y}', [(R(y) + .2, y - 4), (R(y) + 2.4, y - 4), (R(y) + 2.4, y + 4), (R(y) + .2, y + 4)], M, segs=6, scale=(1, 1, SZ))
ys = [-222, -200, -160, -120, -70, 50, 90, 120, 160, 190]
for k in range(6):                                                                                                # dues costures al llarg de cada cara
    for t in (1 / 3, 2 / 3):
        p = [(y, hexa(y, .3)[k].lerp(hexa(y, .3)[(k + 1) % 6], t)) for y in ys]
        for (y0, a), (y1, b) in zip(p, p[1:]):
            if not (k in (2, 3) and y0 >= HY0 and y1 <= HY1): recta('l_fi', a, b)
for s, y0, y1 in ((1, -168, -122), (1, -98, -20), (1, 0, 68), (-1, -168, -122), (-1, 92, 138), (1, 92, 138)):      # radiadors als flancs, amb les seves lames
    x = s * (R((y0 + y1) / 2) * .80); z = -R(y0) * SZ * .36; caixa(f'radiador{s}{y0}', (x, (y0 + y1) / 2, z), (5, y1 - y0, 13), .0, rot=(0, s * -.89, 0))
caixa('quilla', (0, -20, -TOP - 4), (12, 330, 9)); caixa('quilla2', (0, -20, -TOP - 10), (5, 300, 4))
for y in (-150, 130): caixa(f'pota{y}', (0, y, -TOP - 7), (30, 16, 13), 0)

# ─── La boca: el coll, el con amb costelles, els pistons, les dents i el ventilador ─
solidify(lathe('boca', [(41, 200), (52, 222), (66, 244), (75, 256)], M, segs=32), 2.5)
lathe('boca_vora', [(72, 254), (78, 256), (78, 261), (72, 261)], M, segs=32)
lathe('boca_coll', [(46, 196), (50, 196), (50, 206), (46, 206)], M, segs=32); lathe('boca_mig', [(60, 232), (62.5, 232), (64.5, 237), (62, 237)], M, segs=32)
CON = [(43.5, 202), (54.5, 222), (68.5, 244), (76, 254)]
for k in range(16):
    a = TAU * (k + .5) / 16; u = V((math.cos(a), 0, math.sin(a))); t = V((-math.sin(a), 0, math.cos(a)))
    for s in (-1, 1): recta('l_fi', *[u * (r + 2.2) + V((0, y, 0)) + t * s * 1.3 for r, y in CON])
    lathe(f'dent{k}', [(3.4, 0), (0, 15)], M, (math.cos(a) * 65, 246, math.sin(a) * 65), 4)
for k in range(8):
    a = TAU * k / 8; u = V((math.cos(a), 0, math.sin(a) * .9)); tube(f'pisto{k}', [u * 53 + V((0, 194, 0)), u * 62 + V((0, 214, 0)), u * 71 + V((0, 236, 0))], 1.7, M); caixa(f'pisto_b{k}', u * 53 + V((0, 192, 0)), (6, 7, 6))
lathe('gola', [(8, 214), (8, 204), (40, 204)], M, segs=32); lathe('gola_nas', [(0, 226), (5, 222), (8, 214)], M, segs=12)
for k in range(10):                                                                                               # les pales
    a = TAU * k / 10; p = [V((math.cos(a + .55 * t) * (8 + 32 * t), 207 + 5 * (1 - t), math.sin(a + .55 * t) * (8 + 32 * t))) for t in (0, .25, .5, .75, 1)]; q = [v + V((math.cos(a + 1.9), -.45, math.sin(a + 1.9))) * (4 + 5 * i / 4) for i, v in enumerate(p)]
    bm = bmesh.new(); A, B = [bm.verts.new(v) for v in p], [bm.verts.new(v) for v in q]
    for i in range(4): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    make(f'pala{k}', bm, [M])

# ─── Els vuit dipòsits, amb les cintes, el bressol, l'escala i la vàlvula ──────
DIP = [(s, y) for y in (-150, -80, -10, 60) for s in (-1, 1)]; ZD, RD = TOP + 17, 24
for n, (s, y) in enumerate(DIP, 1):
    o = (s * 30, y, ZD); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=RD); bmesh.ops.translate(bm, verts=bm.verts, vec=o); make(f'diposit{n}', bm, [M])
    for g in (-1.6, 1.6): anell('l_fort', V(o) + V((0, 0, g)), RD + .4, X_, Y_); anell('l_fort', V(o) + V((0, g, 0)), RD + .4, X_, Z_)
    for z in (-15, 13): anell('l_fi', V(o) + V((0, 0, z)), math.sqrt(RD * RD - z * z) + .3, X_, Y_, 36)
    anell('l_fi', o, RD + .3, Y_, Z_)
    lathe(f'bressol{n}', [(15, 0), (19, 0), (21, 9), (18.5, 9)], M, (o[0], y, TOP - .5), 24, up=True)
    lathe(f'tapa{n}', [(0, 2.4), (4, 2.4), (4, 0)], M, (o[0], y, ZD + RD - .6), 14, up=True)
    x = o[0] + s * (RD + 3); tube(f'tub_valv{n}', [(o[0] + s * 18, y, ZD - 7), (x, y, ZD - 4)], 1.5, M)
    lathe(f'roda{n}', [(4.4, -.6), (5.4, -.6), (5.4, .6), (4.4, .6)], M, (x + s, y, ZD - 4), 16, rot=(0, 0, math.pi / 2))
    for q in range(2): recta('l_fi', V((x + s, y, ZD - 4)) - V((0, math.cos(q * math.pi / 2), math.sin(q * math.pi / 2))) * 4.6, V((x + s, y, ZD - 4)) + V((0, math.cos(q * math.pi / 2), math.sin(q * math.pi / 2))) * 4.6)
def barana(pts, alt=5., pas=9.):
    pts = [V(p) for p in pts]
    for a, b in zip(pts, pts[1:]):
        n = max(1, round((b - a).length / pas))
        for h_ in (alt, alt * .55): recta('l_fi', a + V((0, 0, h_)), b + V((0, 0, h_)))
        for k in range(n + 1): p = a.lerp(b, k / n); recta('l_fi', p, p + V((0, 0, alt)))
for s in (-1, 1): barana([(s * 56, -166, TOP * .62 + 2), (s * 56, -96, TOP * .62 + 2)] if s > 0 else [(-56, -166, TOP * .62 + 2), (-56, -96, TOP * .62 + 2)])

# ─── La torre del pont ─────────────────────────────────────────────────────────
caixa('torre_peu', (0, -204, TOP + 5), (58, 58, 12), 2); caixa('torre', (0, -206, TOP + 35), (42, 44, 54), 2); caixa('torre_coll', (0, -204, TOP + 61.5), (48, 48, 4))
caixa('torre_pont', (0, -197, TOP + 69.5), (62, 34, 13), 2.4); caixa('torre_sostre', (0, -199, TOP + 76.8), (50, 26, 2.4)); caixa('torre_visera', (0, -178.6, TOP + 74.5), (60, 4, 1.4))
for x in range(-24, 25, 8): recta('l_fi', (x, -179.6, TOP + 66), (x, -179.6, TOP + 73))
for z in (66, 73): recta('l_fort', (-28, -179.6, TOP + z), (28, -179.6, TOP + z))
for s in (-1, 1):
    for z in (22, 36, 50): recta('l_fi', (s * 21.2, -226, TOP + z), (s * 21.2, -186, TOP + z))
    text(f'rotol{s}', 'KESSEL', 11, CREMA, (s * 22, -206, TOP + 43), (math.pi / 2, 0, s * math.pi / 2), depth=.1); caixa(f'ala{s}', (s * 36, -200, TOP + 68.5), (12, 12, 4))
barana([(-24, -211, TOP + 78), (24, -211, TOP + 78), (24, -187, TOP + 78), (-24, -187, TOP + 78), (-24, -211, TOP + 78)], 4, 8)
tube('pal', [(0, -206, TOP + 78), (0, -206, TOP + 100), (0, -206, TOP + 119)], .8, M)
for z, a in ((96, 9), (104, 6), (111, 3.5)): recta('l_fort', (-a, -206, TOP + z), (a, -206, TOP + z))
lathe('antena', [(0, 0), (4, .8), (7, 3), (6.6, 3.4), (3.6, 1.5), (0, .8)], M, (15, -203, TOP + 84), 20, rot=(-.7, 0, .5)); tube('antena_pal', [(15, -203, TOP + 78), (15, -203, TOP + 84)], .8, M)

# ─── Els motors ────────────────────────────────────────────────────────────────
lathe('popa', [(50, -232), (46, -240), (40, -246), (0, -246)], M, segs=6, scale=(1, 1, SZ))
for i, (x, z) in enumerate(((-29, -10), (29, -10), (-13, 17), (13, 17))):
    r = 1. if i < 2 else .8; f = lambda p: [(a * r, y) for a, y in p]
    lathe(f'motor{i}', f([(17, -236), (17, -247), (11, -250)]), M, (x, 0, z), 24); lathe(f'tovera{i}', f([(10, -249), (13.5, -255), (17, -262), (18.6, -268), (17.4, -268), (12, -255), (8, -250)]), M, (x, 0, z), 24)
    for y, q in ((-255, 13.9), (-262, 17.4)): anell('l_fi', (x, y, z), q * r, X_, Z_, 32)
    for k in range(12): a = TAU * k / 12; u = V((math.cos(a), 0, math.sin(a))); recta('l_fi', *[V((x, y, z)) + u * q * r for q, y in ((10.3, -249.5), (13.9, -255), (17.4, -262), (18.8, -268))])

# ─── L'hangar de babord: el marc, el terra, tres guardes i la cabina ───────────
cy = (HY0 + HY1) / 2
def marc(c, x, g=0.): recta(c, (x, HY0 - g, HZ0 - g), (x, HY1 + g, HZ0 - g), (x, HY1 + g, HZ1 + g), (x, HY0 - g, HZ1 + g), (x, HY0 - g, HZ0 - g))
XF = HX1; marc('l_fi', XF)
def xbuc(z): return -(R(0) * (1 - abs(z) / (R(0) * SZ * SEN) * .5))                                                # la cara del buc, a babord, a l'alçada z
for g in (0, 2.2): recta('l_fort', *[(xbuc(z) - .4, y, z) for y, z in ((HY0 - g, HZ0 - g), (HY1 + g, HZ0 - g), (HY1 + g, 0), (HY1 + g, HZ1 + g), (HY0 - g, HZ1 + g), (HY0 - g, 0), (HY0 - g, HZ0 - g))])
for y, z in ((HY0, HZ0), (HY1, HZ0), (HY1, HZ1), (HY0, HZ1)): recta('l_fi', (xbuc(z), y, z), (XF, y, z))
for y in range(-52, 50, 17): recta('l_fi', (XF, y, HZ1), (xbuc(HZ1), y, HZ1))
for y in (24, 39):                                                                                                # les guardes: el buc, les ales i l'ull
    caixa(f'guarda{y}', (XF - 18, y, HZ0 + 6), (14, 4.4, 4.4), 1); caixa(f'guarda_ala{y}', (XF - 15, y, HZ0 + 5.4), (7, 11, .8)); caixa(f'guarda_pota{y}', (XF - 18, y, HZ0 + 1.6), (6, 5, 3))

# ─── L'aire: de la boca al llom, i dels dipòsits a la mestra i a la vall ───────
MX, MY, MZ = XF - 6, -6, HZ0 + 17; AIRE_ = []
def tub(nom, pts, r): AIRE_.append(tube('aire_' + nom, pts, r, M).name)
tub('tronc', [(0, 203, 0), (0, 168, 0), (0, 128, 8), (0, 104, 30), (0, 84, TOP + 5), (0, 40, TOP + 6), (0, -40, TOP + 6), (0, -110, TOP + 6), (0, -152, TOP + 6)], 4.4)
for n, (s, y) in enumerate(DIP, 1):
    tub(f'entra{n}', [(0, y, TOP + 6), (s * 5, y, TOP + 7), (s * 10, y, TOP + 10)], 2.2)                          # del tronc al dipòsit
    tub(f'baixa{n}', [(s * 30, y, TOP + 2), (s * 30, y, 34), (s * 27, y, 27)], 2.)                                # del dipòsit al col·lector
for s in (-1, 1): tub(f'collector{s}', [(s * 27, -152, 27), (s * 27, -80, 27), (s * 27, -10, 27), (s * 27, 62, 27)], 3.2)
for k, dy in enumerate((-9, 9)):
    tub(f'creua{k}', [(27, MY + dy * 3, 27), (0, MY + dy * 2.4, 27), (-22, MY + dy, 25), (XF - 5, MY + dy, 12), (XF - 5, MY + dy * .8, MZ + 8)], 2.6)
tub('vall', [(XF - 4, MY, MZ - 6), (XF - 4, MY, -40), (XF - 4, MY + 2, -62), (XF - 4, MY + 16, -86), (XF - 4, MY + 48, -112), (XF - 4, MY + 66, -132), (XF - 4, MY + 72, -150)], 9.)
AIRE_.append(lathe('aire_boca', [(8.5, 4), (12, -2), (19, -12), (17.5, -12), (11, -2), (8, 4)], M, (XF - 4, MY + 72, -150), 28, up=True).name)
for z, y, r in ((-46, MY, 10.4), (-152, MY + 72, 12.6)): AIRE_.append(lathe(f'aire_brida{z}', [(r, -1.4), (r + 2.4, -1.4), (r + 2.4, 1.4), (r, 1.4)], M, (XF - 4, y, z), 24, up=True).name)
AIRE_.append(caixa('aire_colector', (XF - 4, MY, MZ - 1), (6, 28, 15), 1).name)
ME = [lathe('mestra_roda', [(9.4, -1.4), (12, -1.4), (12, 1.4), (9.4, 1.4)], M, (MX - 5, MY, MZ), 32, rot=(0, 0, math.pi / 2)).name, lathe('mestra_boixa', [(0, -2.6), (3.2, -2.6), (3.2, 2.6), (0, 2.6)], M, (MX - 5, MY, MZ), 16, rot=(0, 0, math.pi / 2)).name]
for q in range(3): ME.append(caixa(f'mestra_radi{q}', (MX - 5, MY, MZ), (1.6, 21, 1.8), 0, rot=(q * math.pi / 3, 0, 0)).name)

# ─── Desar: les cares per grups, i les arestes vives en línies ─────────────────
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); GR = {'casc': bmesh.new(), 'rotol': bmesh.new(), 'entra': bmesh.new(), 'surt': bmesh.new(), 'mestra': bmesh.new()}
FORT = ('buc', 'faixa', 'boca', 'torre', 'radiador', 'quilla', 'motor', 'tovera', 'popa', 'ala'); talls = set(comu.CUTTERS)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in talls]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3)
    g = ('entra' if o.name.startswith(('aire_tronc', 'aire_entra')) else 'surt') if o.name in AIRE_ else 'mestra' if o.name in ME else 'rotol' if o.name.startswith('rotol') else 'casc'; c = {'entra': 'l_entra', 'surt': 'l_surt', 'mestra': 'l_mestra'}.get(g) or ('l_fort' if o.name.startswith(FORT) else 'l_fi')
    if g != 'rotol' and not o.name.startswith(('diposit', 'mestra_radi')):
        for e in b.edges:
            if len(e.link_faces) != 2 or e.calc_face_angle(0) > math.radians(31): LIN[c].append((e.verts[0].co.copy(), e.verts[1].co.copy()))
    m2 = bpy.data.meshes.new('t'); b.to_mesh(m2); GR[g].from_mesh(m2); b.free()
def abast(g, k): v = [w.co[k] for w in GR[g].verts]; return min(v), max(v)
eslora = abast('casc', 1); boca = max(abs(v.co.x) for v in GR['casc'].verts) * 2; print('eslora %.1f · boca %.1f · alçada, sense antena ni quilla %.1f (al plànol, 529, 156 i 158)' % (eslora[1] - eslora[0], boca, TOP + TOP + 78))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def nou(nom, me): o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
for g, b in GR.items():
    me = bpy.data.meshes.new(g); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(me); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(31)); nou(g, me); print(g, len(me.polygons), 'triangles')
def linies(nom, segs):
    me = bpy.data.meshes.new(nom); vs, idx, ed = [], {}, set()
    for a, b in segs:
        k = []
        for p in (a, b):
            q = tuple(round(v, 2) for v in p)
            if q not in idx: idx[q] = len(vs); vs.append(q)
            k.append(idx[q])
        if k[0] != k[1]: ed.add((min(k), max(k)))
    me.from_pydata(vs, sorted(ed), []); nou(nom, me); print(nom, len(ed), 'arestes')
for c, s in LIN.items(): linies(c, s)
os.makedirs(os.path.dirname(SURT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=SURT, export_format='GLB', use_mesh_edges=True, export_materials='NONE', export_texcoords=False, export_yup=True); print(SURT, os.path.getsize(SURT) // 1024, 'KB')
