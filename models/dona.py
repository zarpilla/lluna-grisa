"""
La dona dels nivells (src/gris/barri/, tasques 1691 i 1850): el cos de Medical_Female_02 i el cap de Business_Female_01, de Microsoft Rocketbox (MIT), que
tenen el mateix esquelet. La bata es tenyeix d'abric gris blavós i el cabell és fosc; la gorra de llana, la bufanda, les botes, la motxilla i el fanalet són fets aquí. Els moviments, de
captura (Rocketbox), amb el braç dret sempre endavant, que duu el fanalet. El guix de les mans el posa el joc (src/gris/barri/persona.ts).

    bash models/rocketbox.sh                                 baixa els models i les animacions a models/cache/
    blender -b -P models/dona.py [-- --render carpeta [d3 d8...]]       public/models/dona.glb i .json, i public/dona/*.webp
"""
import json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector, noise
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); PUB = os.path.join(AQUI, '..', 'public'); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
sys.path.insert(0, AQUI); import botes as Botes
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.fps = 30
ANIMS = {'dreta': 'f_idle_neutral_02', 'mira': 'f_idle_look_around_02', 'camina': 'f_walk_neutral', 'corre': 'f_run_neutral', 'ofereix': 'f_idle_neutral_02', 'parla': 'f_gestic_talk_neutral_01', 'escolta': 'f_gestic_listen_neutral_01'}


# ─── El cos ──────────────────────────────────────────────────────────────────
def importa(n):
    abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{CACHE}/dona/{n}.fbx'); nous = set(bpy.data.objects) - abans; S.render.fps = 30
    a = next(o for o in nous if o.type == 'ARMATURE'); m = next(o for o in nous if o.type == 'MESH'); a.animation_data_clear()
    bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); m.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return a, m


def queda(o, noms, sense=lambda f, uv: False):
    """Només les cares d'aquests materials."""
    ids = {i for i, m in enumerate(o.data.materials) if any(n in m.name for n in noms)}; bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv.active
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ids or sense(f, uv)], context='FACES'); bm.to_mesh(o.data); bm.free()


def placa(f, uv): u, v = (sum(l[uv].uv[k] for l in f.loops) / len(f.loops) for k in (0, 1)); return .52 < u < .67 and v > .92      # la targeta de l'hospital


def blens(f, uv): u, v = (sum(l[uv].uv[k] for l in f.loops) / len(f.loops) for k in (0, 1)); return 'opacity' in cap.data.materials[f.material_index].name and not (.43 < u < .68 and v < .28)      # els blens solts, que al joc fan taques: només en queden les pestanyes


def monyo(f, uv): u, v = (sum(l[uv].uv[k] for l in f.loops) / len(f.loops) for k in (0, 1)); return 'head' in cap.data.materials[f.material_index].name and (u > .7 and v < .37 or u > .33 and v < .155 or .13 < u < .34 and .15 < v < .38 - (u - .1) * .55 or f.calc_center_median().y > .1)      # el monyo i la goma, sota la gorra: el seu tros de textura és ara el de la llana


arm, cos = importa('Medical_Female_02'); arm2, cap = importa('Business_Female_01'); queda(cos, ('body',), placa); queda(cap, ('head', 'opacity'), lambda f, uv: blens(f, uv) or monyo(f, uv))
print('esquelets: com a molt', max((arm.data.bones[b.name].head_local - b.head_local).length for b in arm2.data.bones if b.name in arm.data.bones and 'Finger' not in b.name), 'm de diferència')
for m in list(cap.modifiers): cap.modifiers.remove(m)
bpy.data.objects.remove(arm2)
B = lambda o: BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())


def malla(nom, vs, fs, uvs, pes):
    me = bpy.data.meshes.new(nom); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); l = me.uv_layers.new(name=cos.data.uv_layers.active.name)
    for p in me.polygons:
        for i, v in zip(p.loop_indices, p.vertices): l.data[i].uv = uvs[v]
        p.use_smooth = True
    for i, v in enumerate(vs):
        for os_, w in pes(Vector(v)).items():
            if w > .01: (o.vertex_groups.get(os_) or o.vertex_groups.new(name=os_)).add([i], w, 'REPLACE')
    return o


def interp(x, P): return next((a[1] + (b[1] - a[1]) * (lambda t: t * t * (3 - 2 * t))((x - a[0]) / (b[0] - a[0])) for a, b in zip(P, P[1:]) if a[0] <= x <= b[0]), P[0][1] if x < P[0][0] else P[-1][1])


def motxilla():
    """Una bossa de roba a l'esquena, amb la tapa i dues tires que segueixen la bata."""
    bm = bmesh.new(); pes = lambda v: {'Bip01 Spine2': .7, 'Bip01 Spine1': .3}
    def bloc(c, m, r, inclina=0.):
        n0 = set(bm.verts); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Matrix.Rotation(inclina, 4, 'X') @ Matrix.Diagonal((*m, 1))); ns = [v for v in bm.verts if v not in n0]
        bmesh.ops.bevel(bm, geom=list({e for v in ns for e in v.link_edges}), offset=r, segments=3, affect='EDGES', profile=.6)
    y = max(p.co.y for p in cos.data.vertices if 1.15 < p.co.z < 1.35 and abs(p.co.x) < .1); bloc((0, y + .055, 1.21), (.27, .12, .33), .035, -.06); bloc((0, y + .062, 1.345), (.285, .14, .09), .03, -.06); bloc((0, y + .125, 1.15), (.17, .05, .15), .02, -.06); [bloc((s * .06, y + .137, 1.29), (.022, .012, .1), .004, -.06) for s in (-1, 1)]
    for s in (-1, 1):
        P = [Vector(p) for p in ((s * .09, y + .02, 1.37), (s * .095, .09, 1.47), (s * .1, .02, 1.5), (s * .105, -.06, 1.45), (s * .11, -.12, 1.35), (s * .125, -.12, 1.24), (s * .165, -.04, 1.15), (s * .15, .06, 1.1), (s * .1, y + .02, 1.09))]; L = []
        for a, b in zip(P, P[1:]): L += [a.lerp(b, k / 6) for k in range(6)]
        L.append(P[-1]); F = []
        N = [B_COS.find_nearest(p)[:2] for p in L]; N = [(q + n * .009, n) for q, n in N]
        for _ in range(8): N = [N[0]] + [((a[0] + b[0] * 2 + c[0]) / 4, (a[1] + b[1] * 2 + c[1]).normalized()) for a, b, c in zip(N, N[1:], N[2:])] + [N[-1]]
        L = [q for q, _ in N]
        for i, (c, nn) in enumerate(N):
            e = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]).normalized().cross(nn).normalized() * .019; F.append([bm.verts.new(c + e), bm.verts.new(c + e + nn * .006), bm.verts.new(c - e + nn * .006), bm.verts.new(c - e)])
        for A, C in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % 4], C[(k + 1) % 4], C[k])) for k in range(4)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.verts.index_update(); vs = [tuple(v.co) for v in bm.verts]; fs = [tuple(v.index for v in f.verts) for f in bm.faces]
    return malla('motxilla', vs, fs, [(.87 + v[0] * .4, .1 + (v[2] - 1.05) * .5) for v in vs], pes)


def fanalet():
    """El fanalet de mà, penjat del zero: el joc el porta a la mà, sempre dret."""
    bm = bmesh.new()
    def rev(P, n=18):
        F = [[bm.verts.new((math.cos(math.tau * i / n) * r, math.sin(math.tau * i / n) * r, z)) for i in range(n)] for r, z in P]; [bm.faces.new((A[i], A[(i + 1) % n], C[(i + 1) % n], C[i])) for A, C in zip(F, F[1:]) for i in range(n)]
    rev([(.001, -.27), (.052, -.27), (.055, -.262), (.052, -.235), (.034, -.225), (.034, -.215)]); rev([(.034, -.125), (.05, -.12), (.046, -.105), (.022, -.085), (.02, -.07), (.001, -.066)])
    for a in range(4): c, s = math.cos(a * math.pi / 2 + .4) * .044, math.sin(a * math.pi / 2 + .4) * .044; bmesh.ops.create_cone(bm, segments=6, radius1=.003, radius2=.003, depth=.12, matrix=Matrix.Translation((c, s, -.175)))
    for k in range(12):
        a, b = (math.pi * q / 12 for q in (k, k + 1)); p, q = Vector((math.cos(a) * .047, 0, math.sin(a) * .1 - .1)), Vector((math.cos(b) * .047, 0, math.sin(b) * .1 - .1)); bmesh.ops.create_cone(bm, segments=6, radius1=.0032, radius2=.0032, depth=(q - p).length * 1.1, matrix=Matrix.LocRotScale((p + q) / 2, (q - p).to_track_quat('Z', 'Y'), None))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('fanalet'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('fanalet', me); S.collection.objects.link(o); return o


def _surt(axis, d, bvhs, llarg=.4):
    """On és la superfície de fora, des d'un eix cap a `d`."""
    r = 0
    for t in bvhs:
        p, _, _, dist = t.ray_cast(axis + d * llarg, -d, llarg)
        if p: r = max(r, llarg - dist)
    return r


LLANA = lambda u, v: (.53 + .13 * abs((u * 7) % 2 - 1), .926 + .068 * max(0, min(1, v)))      # el tros de textura que era la targeta de l'hospital


def bufanda(tons=2.1, gruix=.017, alt=.031):
    """Una bufanda de llana: dues voltes al coll i un cap que penja per davant."""
    bv = [B(cos), B(cap)]; NA, NS = 34, 12; R = []
    n = int(NA * tons)
    for i in range(n + 1):
        a = -.5 + math.tau * i / NA; k = i / n; d = Vector((math.sin(a), -math.cos(a), 0)); z = 1.452 + .062 * (1 - math.cos(a)) / 2 + .03 * k + .006 * math.sin(a * 2 + 1)
        R.append([a, k, d, z, min(.1, max(.06, max(_surt(Vector((0, .02, z + dz)), d, bv) for dz in (-.02, 0, .02))))])
    for _ in range(5): r = [q[4] for q in R]; [q.__setitem__(4, (r[max(i - 1, 0)] + 2 * r[i] + r[min(i + 1, n)]) / 4) for i, q in enumerate(R)]
    vs, uvs = [], []
    for i, (a, k, d, z, r) in enumerate(R):
        pr = min(1, 6 * min(k, 1 - k) + .25)
        for s in range(NS):
            f = math.tau * s / NS; pl = 1 + .16 * math.sin(3 * f + a * 3.1) + .1 * math.sin(5 * f - a * 5.3); o = r + .012 + .010 * k + gruix * pr * math.cos(f) * pl + .006 * math.sin(a * 5 + k * 9)
            p = Vector((0, .02, z)) + d * o; p.z += alt * math.sin(f) * pl; vs.append(tuple(p)); uvs.append(LLANA(i / 9, .5 + .5 * math.sin(f)))
    fs = [(i * NS + s, (i + 1) * NS + s, (i + 1) * NS + (s + 1) % NS, i * NS + (s + 1) % NS) for i in range(n) for s in range(NS)]; fs += [tuple(range(NS)), tuple(range(n * NS, n * NS + NS))[::-1]]
    m0 = len(vs); L = 15
    for i in range(L + 1):
        t = i / L; z = 1.455 - .31 * t; x = .045 + .018 * math.sin(t * 3); w = .036 + .008 * t
        for s in range(NS):
            f = math.tau * s / NS; X = x + w * math.cos(f); h = max(_surt(Vector((X + dx, .02, z + dz)), Vector((0, -1, 0)), bv[:1]) for dx in (-.02, 0, .02) for dz in (-.015, .015))
            vs.append((X, .02 - h - .013 - .009 * math.sin(f) * 1 - .004 * math.sin(X * 160 + t * 2) - .02 * max(0, 1 - t * 5), z)); uvs.append(LLANA(t * 5, .5 + .5 * math.cos(f)))
    fs += [(m0 + i * NS + s, m0 + i * NS + (s + 1) % NS, m0 + (i + 1) * NS + (s + 1) % NS, m0 + (i + 1) * NS + s) for i in range(L) for s in range(NS)]; fs += [tuple(range(m0 + L * NS, m0 + L * NS + NS))]
    def pes(v): c = interp(v.z, [(1.43, 0), (1.54, .75)]); q = interp(v.z, [(1.2, .7), (1.42, 0)]) * (1 - c); return {'Bip01 Neck': c, 'Bip01 Spine1': q, 'Bip01 Spine2': 1 - c - q}
    o = malla('bufanda', vs, fs, uvs, pes); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); return o


PUNT = (.745, .985, .02, .325)                                                        # el tros de la textura del cap amb la llana de la gorra (u, v)


def gorra(NC=48, NT=34, gruix=.011):
    """Una gorra de llana de canalé, amb la gira: del front al clatell, tapant la part de dalt de les orelles."""
    NF = NC * 4; C0 = Vector((0, .035, 1.63)); bv = [B(cap)]; VORA = [(0, 1.67), (.6, 1.663), (1.1, 1.63), (1.5, 1.592), (2., 1.57), (2.5, 1.56), (math.pi, 1.56)]; H = []      # per a cada costat (0, el front; pi, el clatell), a quina alçada s'acaba
    crani = lambda d: max(((d.x / .076) ** 2 + (d.y / .094) ** 2 + (d.z / .102) ** 2) ** -.5 if d.z > -.75 else .07, _surt(C0, d, bv, .2) * (1 if d.y < .3 else max(0, 1 - (d.y - .3) / .2)))      # (al darrere, on hi havia el monyo, un crani rodó)
    dir_ = lambda i, e: Vector((math.sin(math.tau * i / NF) * math.cos(e), -math.cos(math.tau * i / NF) * math.cos(e), math.sin(e))); FI = []
    for i in range(NF):
        f = math.tau * i / NF; z = interp(abs(math.atan2(math.sin(f), math.cos(f))), VORA); lo, hi = -1.45, 1.5
        for _ in range(14): e = (lo + hi) / 2; lo, hi = (e, hi) if (C0 + dir_(i, e) * crani(dir_(i, e))).z < z else (lo, e)
        FI.append(lo)
    for _ in range(40): FI = [(FI[i - 1] + 2 * FI[i] + FI[(i + 1) % NF]) / 4 for i in range(NF)]
    for i in range(NF): H.append([(d, crani(d)) for d in (dir_(i, math.pi / 2 + (FI[i] - math.pi / 2) * j / NT) for j in range(NT + 1))])
    R = [[q[1] + gruix for q in F] for F in H]
    for _ in range(26): R = [[max(H[i][j][1] + .003, (R[i][j] * 2 + R[i - 1][j] + R[(i + 1) % NF][j] + R[i][max(j - 1, 0)] + R[i][min(j + 1, NT)]) / 6) for j in range(NT + 1)] for i in range(NF)]
    dalt = sum(R[i][0] for i in range(NF)) / NF; vs, uvs = [], []; J0 = int(NT * .78)
    for j in range(NT + 2):
        for i in range(NF):
            k = min(j, NT); d, r0 = H[i][k]; canal = (0, .7, 1, .7)[i % 4]; r = dalt + (R[i][k] - dalt) * min(1, k / 4) + .0018 * canal * min(1, k / 6) + .0025 * noise.noise(d * 5) + (.0055 if k >= J0 else 0) - (.0025 if k == NT else 0); vs.append(tuple(C0 + d * (r if j <= NT else r0 - .003)))
            uvs.append((PUNT[0] + (PUNT[1] - PUNT[0]) * (1 - abs(i / 32 % 2 - 1)), PUNT[2] + (PUNT[3] - PUNT[2]) * (1 - min(j, NT) / NT)))
    o = malla('gorra', vs, [(j * NF + i, j * NF + (i + 1) % NF, (j + 1) * NF + (i + 1) % NF, (j + 1) * NF + i) for j in range(NT + 1) for i in range(NF)], uvs, lambda v: {'Bip01 Head': 1}); o.data.uv_layers.active.name = cap.data.uv_layers.active.name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:NF], dist=.004); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); t = B(o)
    for v in cap.data.vertices:                                                      # el que hi queda a sota (cabell, punta de les orelles), que no la travessi
        d = v.co - C0; l = d.length; p = t.ray_cast(C0, d.normalized(), .3)[3] if l > .03 else None
        if p and l > p - .006: v.co = C0 + d * ((p - .006) / l)
    return o


B_COS = B(cos); ROBA = [bufanda(), motxilla()]; FANAL = fanalet(); GORRA = gorra()


def sense_arrecades(q):
    """Les dues arrecades són pintades (al color i al relleu): la pell del voltant, a sobre."""
    h, w = q.shape[:2]; r = .0125 * w; m = int(r * 1.6)
    for cu in (.2555, .7445):
        cy, cx = int((1 - .386) * h), int(cu * w); z = q[cy - m:cy + m + 1, cx - m:cx + m + 1]; y, x = np.mgrid[-m:m + 1, -m:m + 1]; d = np.hypot(x, y); an = np.arctan2(y, x); V_ = [(z[int(m + r * math.sin(t)), int(m + r * math.cos(t)), :3].copy(), t) for t in np.linspace(-math.pi, math.pi, 32, endpoint=False)]
        P = np.array([[r * math.cos(t), r * math.sin(t)] for _, t in V_]); W = 1 / (np.hypot(x[..., None] - P[:, 0], y[..., None] - P[:, 1]) ** 2 + 4); nou = (W @ np.array([c for c, _ in V_])) / W.sum(2, keepdims=True); k = np.clip((r - d) / (r * .3), 0, 1)[..., None]; z[..., :3] = z[..., :3] * (1 - k) + nou * k


# ─── Les textures ────────────────────────────────────────────────────────────
BOTES = (((.68, .8, .75, .835), (.2, .15, .11)), ((.2, .25, .76, .82), (.075, .068, .062)))
PELL = (.8, .76, .74)
CABELL = lambda l, br, fil: np.array([1., .86, .76]) * (.03 + np.minimum(np.minimum(l, .15), np.maximum(.04, .27 - l)) * (1. + .5 * br) + .03 * fil * br)
BLAU = np.array([.225, .265, .3])


def punt(q):
    """El tros de la llana: (on és, l'alçada del punt). Vuit canals d'ample, i els punts en espiga."""
    h, w = q.shape[:2]; u0, u1, v0, v1 = PUNT; z = q[int((v0 - .008) * h):int((v1 + .008) * h), int((u0 - .008) * w):int((u1 + .008) * w)]; H_, W_ = z.shape[:2]; y, x = np.mgrid[0:H_, 0:W_]; x = (x / W_ * (u1 - u0 + .016) - .008) / (u1 - u0) * 8; y = y / H_ * 46
    c = np.abs(np.sin(math.pi * x)); return z, c ** .7 * (.62 + .38 * np.abs(np.sin(math.pi * (y + 1.1 * np.abs((x * 2) % 1 - .5)))))


def textures():
    def llegeix(n): im = bpy.data.images.load(f'{CACHE}/dona/{n}.tga'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
    def desa(a, n, mida, q=88):
        h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.clip(a, 0, 1).astype('f').ravel()); im.scale(mida, mida * h // w); S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.quality = q; S.render.image_settings.color_mode = 'RGBA' if n == 'cabell' else 'RGB'; S.view_settings.view_transform = 'Raw'; os.makedirs(f'{PUB}/dona', exist_ok=True); im.save_render(f'{PUB}/dona/{n}.webp', scene=S)
    def soroll(h, w, e, s):
        r = np.random.default_rng(s); g = r.random((e + 1, e + 1)); y, x = np.linspace(0, e, h, endpoint=False), np.linspace(0, e, w, endpoint=False); i, j = y.astype(int), x.astype(int); fy, fx = (y - i)[:, None], (x - j)[None]; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        return (g[i][:, j] * (1 - fx) + g[i][:, j + 1] * fx) * (1 - fy) + (g[i + 1][:, j] * (1 - fx) + g[i + 1][:, j + 1] * fx) * fy
    a = llegeix('body'); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); sat = c.max(2, keepdims=True) - c.min(2, keepdims=True); blau = np.clip((c[..., 2:] - c[..., :1] - .05) * 12, 0, 1); pell = np.clip((c[..., :1] - c[..., 2:] - .1) * 10, 0, 1)
    n = sum(soroll(h, w, e, e) / k for e, k in ((6, 2), (17, 4), (60, 5), (200, 8)))[..., None]; n = (n - n.min()) / (n.max() - n.min()); gris = (1 - blau) * (1 - pell); clar = np.clip((l - .16) * 8, 0, 1)
    bata = np.array([.27, .3, .34]) * (l * 1.15) * (.72 + .5 * n); taca = np.clip((n - .56) * 9, 0, 1) * .4; bata = bata * (1 - taca) + np.array([.13, .135, .14]) * taca; pant = np.array([.215, .21, .195]) * np.clip(.45 + l * 5.5, .4, 1.9) * (.78 + .44 * n)
    camisa = np.array([.36, .37, .37]) * l * (1.05 + .2 * n); MA = np.array([.52, .355, .235]); a[..., :3] = c * pell * (MA / np.array([(c[..., k:k+1] * (pell > .9)).sum() / (pell > .9).sum() for k in range(3)])) + camisa * blau * (1 - pell) + gris * (bata * clar + pant * (1 - clar)); 
    y0, y1, x0, x1 = int(.918 * h), h, int(.518 * w), int(.672 * w); yy, xx = np.mgrid[y0:y1, x0:x1]; p = 11 * w / 2048; canal = np.abs(np.sin(math.pi * xx / p)); gra = np.abs(np.sin(math.pi * (yy + 3 * np.abs((xx / p) % 1 - .5) * p) / (p * .8)))
    a[y0:y1, x0:x1, :3] = np.array([.6,.55,.45]) * ((.62 + .3 * canal * (.6 + .4 * gra)) * (.86 + .28 * n[y0:y1, x0:x1, 0]))[..., None]
    for (u0, u1, v0, v1), to in BOTES: q = a[int(v0 * h):int(v1 * h), int(u0 * w):int(u1 * w)]; k = n[int(v0 * h):int(v1 * h), int(u0 * w):int(u1 * w)]; q[..., :3] = np.array(to) * (.6 + .8 * k)      # on eren les sabates
    desa(a, 'cos', 2048)
    for t, m in (('body_n', 1024), ('f014_head_n', 1024)):
        q = llegeix(t); nx, ny = q[..., 0] - .5, q[..., 1] - .5; s = float((np.gradient(nx, axis=0) * np.gradient(ny, axis=1)).sum()); print(t, 'verd', 'amunt' if s > 0 else 'avall', s)
        if s < 0: q[..., 1] = 1 - q[..., 1]
        if t == 'body_n': H_, W_ = q.shape[:2]; q[int(.918 * H_):, int(.518 * W_):int(.672 * W_), :3] = (.5, .5, 1); [q.__setitem__((slice(int(v0 * H_), int(v1 * H_)), slice(int(u0 * W_), int(u1 * W_)), slice(0, 3)), (.5, .5, 1)) for (u0, u1, v0, v1), _ in BOTES]
        if t != 'body_n': sense_arrecades(q); z, k = punt(q); k = k * z.shape[1] / 60; N_ = np.dstack([-np.gradient(k, axis=1), -np.gradient(k, axis=0), np.ones(k.shape)]); z[..., :3] = N_ / np.linalg.norm(N_, axis=2, keepdims=True) * .5 + .5
        desa(q, {'body_n': 'cos_n', 'f014_head_n': 'cap_n'}[t], m, 90)
    a = llegeix('f014_head'); sense_arrecades(a); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); y, x = np.mgrid[0:h, 0:w]; u, v = x / w, 1 - y / h
    cara = np.clip(1.6 - 1.6 * np.maximum(np.abs(u - .505) / .2, np.abs(v - .42) / .26) ** 4, 0, 1); ulls = ((u < .2) | (u < .33) & (v > .85)) & (v > .6); orella = (np.abs(np.abs(u - .5) - .25) < .045) & (v > .3) & (v < .43)
    ulls &= ~((u > .13) & (v < .83)); pel = np.clip((.27 - l) * 9 + 2 * ((u > .13) & (u < .22) & (v > .65) & (v < .83))[..., None], 0, 1) * (1 - np.maximum(cara, np.maximum(ulls, orella)))[..., None]; br = soroll(h, w, 40, 3)[..., None]; fil = soroll(h, w, 260, 5)[..., None]
    a[..., :3] = np.where((ulls & (u >= .0))[..., None], c, c * np.array(PELL)) * (1 - pel) + CABELL(l, br, fil) * pel; z, k = punt(a); z[..., :3] = BLAU * ((.5 + .62 * k) * (.8 + .4 * soroll(*k.shape, 60, 9)))[..., None]; desa(a, 'cap', 2048)
    a = llegeix('f014_opacity'); l = a[..., :3].mean(2, keepdims=True); pest = ((v > .72) & (u > .43) & (u < .68))[..., None]; a[..., :3] = np.where(pest, a[..., :3], CABELL(l, br, fil)); desa(a, 'cabell', 1024, 90)


# ─── Els moviments ───────────────────────────────────────────────────────────
orde = []; pend = list(arm.data.bones)
while pend:
    for b in list(pend):
        if b.parent is None or b.parent in orde: orde.append(b); pend.remove(b)
TURMELL, PEUS = .1, {}
REST = {b.name: b.matrix_local.copy() for b in orde}; FILLS = {b.name: [x.name for x in b.children_recursive] for b in orde}; ARREL = 'Bip01 Pelvis'; INFO = {}


def cadena(Q, t0):
    pos = {}
    for b in orde: base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; pos[b.name] = Matrix.LocRotScale(t0 if b.name == ARREL else base.translation, Q[b.name], None)
    return pos


def apunta(Q, t0, os_, fill, cap_a, w=1.):
    """Gira un os (i els que en pengen) perquè miri cap a una direcció."""
    pos = cadena(Q, t0); d = pos[fill].translation - pos[os_].translation; g = Quaternion().slerp(d.rotation_difference(Vector(cap_a)), w)
    for n in [os_] + FILLS[os_]: Q[n] = g @ Q[n]


def animacions():
    arm.animation_data_create()
    DITS = {}
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for nom, fx in ANIMS.items():
        abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{CACHE}/anim/{fx}.fbx'); S.render.fps = 30; nous = set(bpy.data.objects) - abans; aa = next(o for o in nous if o.type == 'ARMATURE'); f0, f1 = (int(x) for x in aa.animation_data.action.frame_range)
        if nom == 'ofereix': f1 = f0 + 45
        act = bpy.data.actions.new(nom); act.use_fake_user = True; arm.animation_data.action = act; pel = lambda: aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation; S.frame_set(f0); p0 = pel(); S.frame_set(f1); via = pel() - p0; via.z = 0; ant = {}; mes = []; locs = []; tur = []
        if nom not in ('camina', 'corre'): via = Vector()
        for fr in range(f0, f1 + 1):
            S.frame_set(fr); W = aa.matrix_world.to_quaternion(); Q = {b.name: (W @ aa.pose.bones[b.name].matrix.to_quaternion() if b.name in aa.pose.bones else None) for b in orde}
            for b in orde:
                if Q[b.name] is None: Q[b.name] = (Q[b.parent.name] @ REST[b.parent.name].to_quaternion().inverted() @ REST[b.name].to_quaternion())
            d = pel() - p0 - via * ((fr - f0) / (f1 - f0)); t0 = Vector((d.x, d.y, 0)) + Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, pel().z)); mes.append([(aa.matrix_world @ aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation) for c in 'LR'])
            bal = .06 * math.sin(math.tau * (fr - f0) / (f1 - f0)); apunta(Q, t0, 'Bip01 R UpperArm', 'Bip01 R Forearm', (-.22, -.32 + bal, -.92)); apunta(Q, t0, 'Bip01 R Forearm', 'Bip01 R Hand', (-.02, -.93, .12 + bal * .6)); apunta(Q, t0, 'Bip01 R Hand', 'Bip01 R Finger2', (.05, -.95, -.2))
            for n in FILLS['Bip01 R Hand']: Q[n] = Q['Bip01 R Hand'] @ DITS.setdefault(n, Q['Bip01 R Hand'].inverted() @ Q[n])      # els dits que porten el fanal, sempre igual (els de qui parla s'obren)
            for k in range(1, 5):                                                    # el puny, al voltant de la nansa
                for s, g in (('', 55), ('1', 80), ('2', 50)): n = f'Bip01 R Finger{k}{s}'; eix = Q[n] @ Vector((0, 0, 1)); q = Quaternion(eix, math.radians(g) * PUNY); [Q.__setitem__(m, q @ Q[m]) for m in [n] + FILLS[n]]
            if nom == 'ofereix': w = min(1, (fr - f0) / 24); w = w * w * (3 - 2 * w); apunta(Q, t0, 'Bip01 L UpperArm', 'Bip01 L Forearm', (.12, -.5, -.86), w); apunta(Q, t0, 'Bip01 L Forearm', 'Bip01 L Hand', (-.12, -.97, .12), w); apunta(Q, t0, 'Bip01 L Hand', 'Bip01 L Finger2', (-.1, -.98, .05), w)
            pos = cadena(Q, t0); tur.append(min(pos[f'Bip01 {c} Foot'].translation.z for c in 'LR')); nom == 'dreta' and fr == f0 and PEUS.update({c: pos[f'Bip01 {c} Foot'].copy() for c in 'LR'} | {c + 't': pos[f'Bip01 {c} Toe0'].translation.copy() for c in 'LR'})
            for b in orde:
                base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; bs = base.inverted() @ pos[b.name]; q = bs.to_quaternion(); pb = arm.pose.bones[b.name]
                if b.name in ant and q.dot(ant[b.name]) < 0: q.negate()
                ant[b.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=fr - f0 + 1)
                if b.name == ARREL: locs.append((pb, bs.translation.copy(), fr - f0 + 1))
        puja = REST[ARREL].to_quaternion().inverted() @ Vector((0, 0, TURMELL - min(tur))); print(nom, 'turmell', round(min(tur), 3))      # la sola de la bota, a terra
        for pb, l, f in locs: pb.location = l + puja; pb.keyframe_insert('location', frame=f)
        for o in nous: bpy.data.objects.remove(o, do_unlink=True)
        INFO[nom] = {'velocitat': round(via.length / ((f1 - f0) / 30), 3), 'durada': round((f1 - f0) / 30, 3)}; tr = arm.animation_data.nla_tracks.new(); tr.name = nom; tr.strips.new(nom, 1, act); arm.animation_data.action = None
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)


# ─── Els pantalons i les botes ───────────────────────────────────────────────
suau = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
CANYA = .56                                                                          # fins on arriba la bota: del turmell (0) al genoll (1)


def pantalons():
    """Els de vestir, fets de feina: més amples, i ficats a la bota, amb la roba que hi cau per damunt. Les sabates, fora."""
    bm = bmesh.new(); bm.from_mesh(cos.data); uv = bm.loops.layers.uv.active; mig = lambda f, k: sum(l[uv].uv[k] for l in f.loops) / len(f.loops)
    cames = lambda: [f for f in bm.faces if mig(f, 1) < .385 and abs(mig(f, 0) - .5) > .195 and max(v.co.z for v in f.verts) < 1.05]
    P_ = set(cames()); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in P_ and max(v.co.z for v in f.verts) < .35], context='FACES')
    for _ in range(2): bmesh.ops.subdivide_edges(bm, edges=list({e for f in cames() for e in f.edges if max(v.co.z for v in e.verts) < .75}), cuts=1, use_grid_fill=True)
    fora = []
    for v in {v for f in cames() for v in f.verts}:
        c = 'L' if v.co.x > 0 else 'R'; t, q, m = (REST[f'Bip01 {c} {n}'].translation for n in ('Foot', 'Calf', 'Thigh')); d = q - t; k = (v.co - t).dot(d) / d.length_squared
        a = t + d * k if k < 1 else q + (m - q) * min(1, (v.co.z - q.z) / (m.z - q.z)); e = v.co - a; e.z = 0; R_ = e.length; an = math.atan2(e.y, e.x)
        if k < CANYA - .2: fora.append(v); continue
        if R_ < 1e-4 or v.co.z > .8: continue
        ample = R_ + .011 * (1 - suau(v.co.z, .6, .8)); r_ = .052 + (ample - .052) * suau(k, CANYA - .03, CANYA + .13) + .013 * math.exp(-((k - CANYA - .12) / .075) ** 2) * (1 + .5 * math.sin(an * 2 + (c == 'L')))
        r_ += .0035 * math.sin(k * 46 + 1.7 * math.sin(an + (c == 'L') * 2)) * suau(k, CANYA, CANYA + .1) * (1 - suau(k, 1.1, 1.5)); v.co.x, v.co.y = a.x + e.x / R_ * r_, a.y + e.y / R_ * r_
    bmesh.ops.delete(bm, geom=fora, context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=cames()); bm.to_mesh(cos.data); bm.free()
    k = cos.data.attributes.get('custom_normal'); k and cos.data.attributes.remove(k); [setattr(p, 'use_smooth', True) for p in cos.data.polygons]


CUIR = lambda v: (.74 + .04 * math.sin(v.y * 17 + v.x * 9), .792 + .03 * math.sin(v.z * 13 + v.y * 5)); SOLA = lambda v: (.225 + .02 * math.sin(v.y * 9), .79); CORDO = lambda v: (.6 + .05 * math.sin(v.x * 50), .96)      # els dos trossos de textura de les sabates, i la llana


def botes():
    """(models/botes.py)"""
    r = []; COLOR = {'cuir': CUIR, 'sola': SOLA, 'cordo': CORDO}
    Botes.fes(REST, PEUS, TURMELL, CANYA, lambda t, vs, fs, pes: r.append(malla('bota', [tuple(v) for v in vs], fs, [COLOR[t](v) for v in vs], pes))); return r


PUNY = 1.; textures(); animacions(); print(INFO); S.frame_set(1); pantalons(); ROBA += botes()
for o in ROBA + [cap]:
    if o in ROBA: o.data.materials.append(next(m for m in cos.data.materials if 'body' in m.name))
GORRA.data.materials.append(next(m for m in cap.data.materials if 'head' in m.name)); bpy.ops.object.select_all(action='DESELECT'); GORRA.select_set(True); cap.select_set(True); bpy.context.view_layer.objects.active = cap; bpy.ops.object.join()
bpy.ops.object.select_all(action='DESELECT')
for o in ROBA: o.select_set(True)
cos.select_set(True); bpy.context.view_layer.objects.active = cos; bpy.ops.object.join(); cos.name = 'cos'; cap.name = 'cap'; arm.name = 'dona'
for o in (cos, cap):
    o.parent = arm
    if not any(m.type == 'ARMATURE' for m in o.modifiers): o.modifiers.new('a', 'ARMATURE').object = arm
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.material_slot_remove_unused()
for o in (cos, cap): print(o.name, len(o.data.polygons), [m.name for m in o.data.materials])
if '--render' in ARGS:
    D = ARGS[ARGS.index('--render') + 1]
    def mat(m, f, alfa=False):
        m.use_nodes = True; T = m.node_tree; T.nodes.clear(); s = T.nodes.new('ShaderNodeOutputMaterial'); b = T.nodes.new('ShaderNodeBsdfPrincipled'); T.links.new(b.outputs[0], s.inputs[0]); t = T.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(f'{PUB}/dona/{f}.webp')); T.links.new(t.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .85; alfa and T.links.new(t.outputs[1], b.inputs['Alpha'])
        if not alfa: x = T.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(os.path.abspath(f'{PUB}/dona/{f}_n.webp')); x.image.colorspace_settings.name = 'Non-Color'; n = T.nodes.new('ShaderNodeNormalMap'); T.links.new(x.outputs[0], n.inputs[1]); T.links.new(n.outputs[0], b.inputs['Normal'])
    for m in list(cos.data.materials) + list(cap.data.materials): mat(m, 'cos' if 'body' in m.name else 'cap' if 'head' in m.name else 'cabell', 'opac' in m.name)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .36, .4, 1); L = bpy.data.lights.new('s', 'SUN'); L.energy = 3; lo = bpy.data.objects.new('s', L); lo.rotation_euler = (.9, .2, .5); S.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; S.render.engine = 'BLENDER_EEVEE'; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.resolution_x, S.render.resolution_y = 480, 720
    def foto(f, anim, fr, p, q, lens):
        if len(ARGS) > 2 and f[:2] not in ARGS[2:]: return
        for t in arm.animation_data.nla_tracks: t.mute = t.name != anim
        S.frame_set(fr); FANAL.location = arm.pose.bones['Bip01 R Finger2'].matrix.translation; co.location = p; co.rotation_euler = (Vector(q) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; S.render.filepath = os.path.join(D, f); bpy.ops.render.render(write_still=True)
    foto('d1.png', 'camina', 8, (-1.6, -3.4, 1.4), (0, 0, .92), 50); foto('d2.png', 'camina', 22, (1.5, 3.4, 1.5), (0, 0, .92), 50); foto('d3.png', 'dreta', 10, (-.35, -1., 1.62), (0, 0, 1.6), 75); foto('d8.png', 'dreta', 10, (-1.05, .1, 1.62), (0, .03, 1.6), 80); foto('d4.png', 'ofereix', 44, (1.4, -3.2, 1.4), (0, 0, .92), 50); foto('d5.png', 'corre', 8, (-3.6, -.6, 1.2), (0, 0, .92), 50); foto('d6.png', 'dreta', 10, (-.8, -1.35, .55), (0, 0, .33), 50); foto('d7.png', 'camina', 8, (-1.5, -.7, .45), (0, 0, .33), 50); sys.exit()
FANAL.location = (0, 0, 0); json.dump(INFO, open(f'{PUB}/models/dona.json', 'w'), indent=1); bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{PUB}/models/dona.glb', export_format='GLB', export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True, export_def_bones=False, export_optimize_animation_size=True, export_materials='PLACEHOLDER', export_apply=False); print('mida', os.path.getsize(f'{PUB}/models/dona.glb') // 1024, 'KB')
