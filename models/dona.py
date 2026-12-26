"""
La dona dels nivells (src/gris/barri/, tasca 1691): el cos de Medical_Female_02 i el cap de Female_Adult_09, de Microsoft Rocketbox (MIT), que tenen el
mateix esquelet. La bata es tenyeix de roba de feina i el cabell es torna mig gris; la caputxa, la motxilla i el fanalet són fets aquí. Els moviments, de
captura (Rocketbox), amb el braç dret sempre endavant, que duu el fanalet. El guix de les mans el posa el joc (src/gris/barri/persona.ts).

    bash models/rocketbox.sh                                 baixa els models i les animacions a models/cache/
    blender -b -P models/dona.py [-- --render carpeta]       public/models/dona.glb i .json, i public/dona/*.webp
"""
import json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); PUB = os.path.join(AQUI, '..', 'public'); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.fps = 30
ANIMS = {'dreta': 'f_idle_neutral_02', 'mira': 'f_idle_look_around_02', 'camina': 'f_walk_neutral', 'corre': 'f_run_neutral', 'ofereix': 'f_idle_neutral_02'}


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


arm, cos = importa('Medical_Female_02'); arm2, cap = importa('Female_Adult_09'); queda(cos, ('body',), placa); queda(cap, ('head', 'opacity'))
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


def caputxa():
    """Anells horitzontals oberts per davant: el coll, que cau per les espatlles, i la caputxa, folgada."""
    N, zs = 40, [1.405, 1.425, 1.45, 1.475, 1.5, 1.53, 1.56, 1.59, 1.62, 1.65, 1.68, 1.71, 1.735, 1.755, 1.77, 1.779]; vs, uvs = [], []
    for j, z in enumerate(zs):
        rx = interp(z, [(1.405, .185), (1.45, .165), (1.5, .118), (1.56, .112), (1.65, .116), (1.71, .098), (1.755, .06), (1.779, .012)]); ry = interp(z, [(1.405, .145), (1.45, .135), (1.5, .118), (1.56, .165), (1.65, .178), (1.71, .152), (1.755, .1), (1.779, .02)])
        obre = interp(z, [(1.405, .1), (1.47, .16), (1.53, .75), (1.6, 1.0), (1.68, .9), (1.74, .4), (1.779, 0)]); cy = interp(z, [(1.405, .02), (1.5, .035), (1.6, .05), (1.779, .045)])
        for i in range(N + 1):
            t = i / N; a = obre + (math.tau - 2 * obre) * t; pl = .0045 * math.sin(a * 9 + z * 40) * (1 if z < 1.7 else .3) + .004 * math.sin(a * 4 - z * 70)
            vs.append((math.sin(a) * (rx + pl), cy - math.cos(a) * (ry + pl), z - .012 * math.cos(a) * (z < 1.44))); uvs.append((.38 + .22 * t, .62 + .22 * j / len(zs)))
    n = N + 1; fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(N)]
    def pes(v): h = interp(v.z, [(1.47, 0), (1.56, 1)]); c = interp(v.z, [(1.42, 0), (1.5, 1)]) * (1 - h); return {'Bip01 Head': h, 'Bip01 Neck': c, 'Bip01 Spine2': 1 - h - c}
    o = malla('caputxa', vs, fs, uvs, pes)
    for v in o.data.vertices:                                                        # les espatlles no la travessen
        if v.co.z < 1.5:
            p, nn, _, d = B_COS.find_nearest(v.co)
            if p and (v.co - p).dot(nn) < .012: v.co = p + nn * .012
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = .007; m.offset = 1; m = None; bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return o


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


B_COS = B(cos); ROBA = [caputxa(), motxilla()]; FANAL = fanalet()


# ─── Les textures ────────────────────────────────────────────────────────────
def textures():
    def llegeix(n): im = bpy.data.images.load(f'{CACHE}/dona/{n}.tga'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
    def desa(a, n, mida, q=88):
        h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.clip(a, 0, 1).astype('f').ravel()); im.scale(mida, mida * h // w); S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.quality = q; S.render.image_settings.color_mode = 'RGBA' if n == 'cabell' else 'RGB'; S.view_settings.view_transform = 'Raw'; os.makedirs(f'{PUB}/dona', exist_ok=True); im.save_render(f'{PUB}/dona/{n}.webp', scene=S)
    def soroll(h, w, e, s):
        r = np.random.default_rng(s); g = r.random((e + 1, e + 1)); y, x = np.linspace(0, e, h, endpoint=False), np.linspace(0, e, w, endpoint=False); i, j = y.astype(int), x.astype(int); fy, fx = (y - i)[:, None], (x - j)[None]; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        return (g[i][:, j] * (1 - fx) + g[i][:, j + 1] * fx) * (1 - fy) + (g[i + 1][:, j] * (1 - fx) + g[i + 1][:, j + 1] * fx) * fy
    a = llegeix('body'); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); sat = c.max(2, keepdims=True) - c.min(2, keepdims=True); blau = np.clip((c[..., 2:] - c[..., :1] - .05) * 12, 0, 1); pell = np.clip((c[..., :1] - c[..., 2:] - .1) * 10, 0, 1)
    n = sum(soroll(h, w, e, e) / k for e, k in ((6, 2), (17, 4), (60, 5), (200, 8)))[..., None]; n = (n - n.min()) / (n.max() - n.min()); gris = (1 - blau) * (1 - pell); clar = np.clip((l - .16) * 8, 0, 1)
    bata = np.array([.47, .385, .26]) * (l * 1.15) * (.72 + .5 * n); taca = np.clip((n - .56) * 9, 0, 1) * .4; bata = bata * (1 - taca) + np.array([.17, .14, .11]) * taca; pant = c * np.array([1.25, 1.1, .95]) + np.array([.03, .027, .022]) * n
    camisa = np.array([.62, .57, .48]) * l * (1.05 + .2 * n); a[..., :3] = c * pell + camisa * blau * (1 - pell) + gris * (bata * clar + pant * (1 - clar)); desa(a, 'cos', 2048)
    for t, m in (('body_n', 1024), ('head_n', 1024)):
        q = llegeix(t); nx, ny = q[..., 0] - .5, q[..., 1] - .5; s = float((np.gradient(nx, axis=0) * np.gradient(ny, axis=1)).sum()); print(t, 'verd', 'amunt' if s > 0 else 'avall', s)
        if s < 0: q[..., 1] = 1 - q[..., 1]
        desa(q, {'body_n': 'cos_n', 'head_n': 'cap_n'}[t], m, 90)
    a = llegeix('head'); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); y, x = np.mgrid[0:h, 0:w]; u, v = x / w, 1 - y / h; cara = np.clip(1.6 - 1.6 * np.maximum(np.abs(u - .505) / .19, np.abs(v - .4) / .24) ** 4, 0, 1)[..., None]; ulls = ((u < .37) & (v > .6))[..., None]      # (els ulls i la boca, a baix a l'esquerra)
    pel = np.clip((.47 - l) * 7, 0, 1) * (1 - cara) * (1 - ulls); br = soroll(h, w, 40, 3)[..., None]; cab = l * np.array([1.42, 1.36, 1.28]) * (.85 + .35 * br); p = c * (1 - .12) + l * .12; a[..., :3] = p * (1 - pel) + cab * pel; desa(a, 'cap', 2048)
    a = llegeix('opacity'); l = a[..., :3].mean(2, keepdims=True); a[..., :3] = l * np.array([1.4, 1.34, 1.26]); desa(a, 'cabell', 1024, 90)


# ─── Els moviments ───────────────────────────────────────────────────────────
orde = []; pend = list(arm.data.bones)
while pend:
    for b in list(pend):
        if b.parent is None or b.parent in orde: orde.append(b); pend.remove(b)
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
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for nom, fx in ANIMS.items():
        abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{CACHE}/anim/{fx}.fbx'); S.render.fps = 30; nous = set(bpy.data.objects) - abans; aa = next(o for o in nous if o.type == 'ARMATURE'); f0, f1 = (int(x) for x in aa.animation_data.action.frame_range)
        if nom == 'ofereix': f1 = f0 + 45
        act = bpy.data.actions.new(nom); act.use_fake_user = True; arm.animation_data.action = act; pel = lambda: aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation; S.frame_set(f0); p0 = pel(); S.frame_set(f1); via = pel() - p0; via.z = 0; ant = {}; mes = []
        if nom not in ('camina', 'corre'): via = Vector()
        for fr in range(f0, f1 + 1):
            S.frame_set(fr); W = aa.matrix_world.to_quaternion(); Q = {b.name: (W @ aa.pose.bones[b.name].matrix.to_quaternion() if b.name in aa.pose.bones else None) for b in orde}
            for b in orde:
                if Q[b.name] is None: Q[b.name] = (Q[b.parent.name] @ REST[b.parent.name].to_quaternion().inverted() @ REST[b.name].to_quaternion())
            d = pel() - p0 - via * ((fr - f0) / (f1 - f0)); t0 = Vector((d.x, d.y, 0)) + Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, pel().z)); mes.append([(aa.matrix_world @ aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation) for c in 'LR'])
            bal = .06 * math.sin(math.tau * (fr - f0) / (f1 - f0)); apunta(Q, t0, 'Bip01 R UpperArm', 'Bip01 R Forearm', (-.22, -.32 + bal, -.92)); apunta(Q, t0, 'Bip01 R Forearm', 'Bip01 R Hand', (-.02, -.93, .12 + bal * .6)); apunta(Q, t0, 'Bip01 R Hand', 'Bip01 R Finger2', (.05, -.95, -.2))
            for k in range(1, 5):                                                    # el puny, al voltant de la nansa
                for s, g in (('', 55), ('1', 80), ('2', 50)): n = f'Bip01 R Finger{k}{s}'; eix = Q[n] @ Vector((0, 0, 1)); q = Quaternion(eix, math.radians(g) * PUNY); [Q.__setitem__(m, q @ Q[m]) for m in [n] + FILLS[n]]
            if nom == 'ofereix': w = min(1, (fr - f0) / 24); w = w * w * (3 - 2 * w); apunta(Q, t0, 'Bip01 L UpperArm', 'Bip01 L Forearm', (.12, -.5, -.86), w); apunta(Q, t0, 'Bip01 L Forearm', 'Bip01 L Hand', (-.12, -.97, .12), w); apunta(Q, t0, 'Bip01 L Hand', 'Bip01 L Finger2', (-.1, -.98, .05), w)
            pos = cadena(Q, t0)
            for b in orde:
                base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; bs = base.inverted() @ pos[b.name]; q = bs.to_quaternion(); pb = arm.pose.bones[b.name]
                if b.name in ant and q.dot(ant[b.name]) < 0: q.negate()
                ant[b.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=fr - f0 + 1)
                if b.name == ARREL: pb.location = bs.translation; pb.keyframe_insert('location', frame=fr - f0 + 1)
        for o in nous: bpy.data.objects.remove(o, do_unlink=True)
        INFO[nom] = {'velocitat': round(via.length / ((f1 - f0) / 30), 3), 'durada': round((f1 - f0) / 30, 3)}; tr = arm.animation_data.nla_tracks.new(); tr.name = nom; tr.strips.new(nom, 1, act); arm.animation_data.action = None
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)


PUNY = 1.; textures(); animacions(); print(INFO)
for o in ROBA + [cap]:
    if o in ROBA: o.data.materials.append(next(m for m in cos.data.materials if 'body' in m.name))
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
        for t in arm.animation_data.nla_tracks: t.mute = t.name != anim
        S.frame_set(fr); FANAL.location = arm.pose.bones['Bip01 R Finger2'].matrix.translation; co.location = p; co.rotation_euler = (Vector(q) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; S.render.filepath = os.path.join(D, f); bpy.ops.render.render(write_still=True)
    foto('d1.png', 'camina', 8, (-1.6, -3.4, 1.4), (0, 0, .92), 50); foto('d2.png', 'camina', 22, (1.5, 3.4, 1.5), (0, 0, .92), 50); foto('d3.png', 'dreta', 10, (-.35, -1., 1.62), (0, 0, 1.55), 50); foto('d4.png', 'ofereix', 44, (1.4, -3.2, 1.4), (0, 0, .92), 50); foto('d5.png', 'corre', 8, (-3.6, -.6, 1.2), (0, 0, .92), 50); sys.exit()
FANAL.location = (0, 0, 0); json.dump(INFO, open(f'{PUB}/models/dona.json', 'w'), indent=1); bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{PUB}/models/dona.glb', export_format='GLB', export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True, export_def_bones=False, export_optimize_animation_size=True, export_materials='PLACEHOLDER', export_apply=False); print('mida', os.path.getsize(f'{PUB}/models/dona.glb') // 1024, 'KB')
