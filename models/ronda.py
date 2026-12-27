"""
La ronda de la Kessel, a Cabal i al barri (src/gris/ronda.ts, tasca 1691): un cos de Microsoft Rocketbox (MIT; Female_Adult_04, que és també l'esquelet de
la Vet i l'Iri), amb la caçadora tenyida de roba encerada, i a sobre el vestit, fet aquí: els baixos de l'abric i l'esclavina, que cauen amb la simulació
de roba, la caputxa, la màscara de goma amb dues ulleres rodones i dos filtres, el cinturó amb les bosses i el fanal. Caminar i estar dret, de captura.

    bash models/rocketbox.sh                                  baixa els models i les animacions a models/cache/
    blender -b -P models/ronda.py [-- --render carpeta]       public/models/ronda.glb i .json, i public/ronda/*.webp
"""
import json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); PUB = os.path.join(AQUI, '..', 'public'); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.fps = 30
ANIMS = {'dreta': 'm_idle_neutral_02', 'mira': 'f_idle_look_around_02', 'camina': 'm_walk_neutral_01'}
R = lambda a, e: Matrix.Rotation(a, 4, e)
T = lambda *p: Matrix.Translation(p)


# ─── El cos: el de sota, amb la caçadora inflada, i el cap, que només es veu com un passamuntanyes ─────────────────
bpy.ops.import_scene.fbx(filepath=f'{CACHE}/esquelet.fbx'); S.render.fps = 30
arm = next(o for o in S.objects if o.type == 'ARMATURE'); cos = next(o for o in S.objects if o.type == 'MESH'); arm.animation_data_clear(); [bpy.data.objects.remove(o) for o in list(S.objects) if o.type == 'EMPTY']
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); cos.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def queda(o, nom):
    ids = {i for i, m in enumerate(o.data.materials) if nom in m.name}; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ids], context='FACES'); bm.to_mesh(o.data); bm.free()


cap = cos.copy(); cap.data = cos.data.copy(); S.collection.objects.link(cap); queda(cos, 'body'); queda(cap, 'head')
B = lambda o: BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
for o in (cos, cap):
    for m in list(o.modifiers): o.modifiers.remove(m)
for v in cos.data.vertices:                                                          # roba gruixuda: tors i mànigues, uns mil·límetres més enfora
    z, x = v.co.z, abs(v.co.x); k = max(0, min(1, (z - .98) / .06)) * max(0, min(1, (.5 - x) / .04)); v.co += v.normal * (.02 * k)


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


def anells(nom, F, uv, pes):
    """Una malla de roba per anells: F[j][i] són els punts."""
    n = len(F[0]); vs = [p for a in F for p in a]; return malla(nom, vs, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(F) - 1) for i in range(n - 1)], [uv(i / (n - 1), j / (len(F) - 1)) for j in range(len(F)) for i in range(n)], pes)


def cau(o, fixos, frames, rigid=8.):
    """Deixa caure la roba damunt del cos (simulació), i l'hi deixa."""
    g = o.vertex_groups.new(name='fix'); [g.add([i], w, 'REPLACE') for i, w in fixos.items()]
    c = o.modifiers.new('c', 'CLOTH'); q = c.settings; q.quality = 10; q.mass = .45; q.tension_stiffness = q.compression_stiffness = 25; q.shear_stiffness = 12; q.bending_stiffness = rigid; q.air_damping = 2; q.vertex_group_mass = 'fix'; q.pin_stiffness = 5
    c.collision_settings.distance_min = .006; c.collision_settings.collision_quality = 4; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .004; c.point_cache.frame_start, c.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1): S.frame_set(f)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; o.vertex_groups.remove(o.vertex_groups['fix']); S.frame_set(1)


def gruix(o, g, nivell=1):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    if nivell: m = o.modifiers.new('s', 'SUBSURF'); m.levels = nivell
    m = o.modifiers.new('g', 'SOLIDIFY'); m.thickness = g; m.offset = 1
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()      # cap enfora: el joc només pinta el dret
    for p in o.data.polygons: p.use_smooth = True


def pesos(o, pes):
    o.vertex_groups.clear()
    for v in o.data.vertices:
        for n, w in pes(v.co).items():
            if w > .01: (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], w, 'REPLACE')


suau = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
cos.modifiers.new('col', 'COLLISION'); cos.collision.thickness_outer = .012; cos.collision.cloth_friction = 12
ROBA_UV = lambda u, v: (.36 + .28 * abs((u * 3) % 2 - 1), .92 - .22 * v)            # el drap de l'esquena de la caçadora, tres cops i en mirall


def abric():
    """De la cintura a mitja cama, creuat per davant: es deixa caure amb vol de sobres i fa els plecs ell sol."""
    N, M = 110, 34; F = []
    for j in range(M + 1):
        t = j / M; z = 1.075 - .78 * t; rx, ry = .163 + .19 * t, .134 + .2 * t; a0, a1 = -.42, math.tau + .3; A = []
        for i in range(N + 1):
            a = a0 + (a1 - a0) * i / N; e = .012 * (i / N); on = .012 * math.sin(a * 11) * suau(t, 0, .25); A.append((math.sin(a) * (rx + e + on), .02 - math.cos(a) * (ry + e + on), z))
        F.append(A)
    def pes(v):                                                                       # l'acompanyen les cuixes i, a baix, una mica les cames
        k, d, g = .92 * suau(-v.z, -1.0, -.66), suau(v.x, -.1, .1), .45 * suau(-v.z, -.56, -.36); return {'Bip01 Pelvis': 1 - k, 'Bip01 L Thigh': k * d * (1 - g), 'Bip01 R Thigh': k * (1 - d) * (1 - g), 'Bip01 L Calf': k * d * g, 'Bip01 R Calf': k * (1 - d) * g}
    o = anells('abric', F, ROBA_UV, pes); n = N + 1; cau(o, {j * n + i: 1. for j in range(3) for i in range(n)}, 70, 4.); gruix(o, .006, 0); pesos(o, pes); return o


def esclavina():
    """La capa curta de les espatlles: del coll fins a mig pit."""
    N, M = 90, 16; F = []
    for j in range(M + 1):
        t = j / M; z = 1.49 - .2 * t ** 1.4; rx, ry = interp(t, [(0, .075), (.45, .2), (1, .34)]), interp(t, [(0, .075), (.45, .16), (1, .24)]); a0 = .1; F.append([(math.sin(a) * rx, .055 - math.cos(a) * ry, z + .012) for a in (a0 + (math.tau - 2 * a0) * i / N for i in range(N + 1))])
    o = anells('esclavina', F, ROBA_UV, lambda v: {'Bip01 Spine2': 1}); n = N + 1; cau(o, {j * n + i: 1. for j in range(3) for i in range(n)}, 60, 5.); gruix(o, .006, 1)
    def pes(v): c = suau(v.z, 1.42, 1.5) * .8; k = .62 * suau(abs(v.x), .13, .28); b = 'L' if v.x > 0 else 'R'; return {'Bip01 Neck': c, f'Bip01 {b} UpperArm': k * (1 - c), 'Bip01 Spine2': (1 - k) * (1 - c)}
    pesos(o, pes); return o


def caputxa():
    N, zs = 48, [1.425, 1.44, 1.46, 1.48, 1.5, 1.53, 1.56, 1.59, 1.62, 1.65, 1.68, 1.71, 1.735, 1.758, 1.775, 1.786]; F = []
    for z in zs:
        rx = interp(z, [(1.425, .15), (1.46, .135), (1.5, .114), (1.56, .113), (1.65, .117), (1.71, .1), (1.758, .062), (1.786, .012)]); ry = interp(z, [(1.425, .135), (1.46, .128), (1.5, .12), (1.56, .165), (1.65, .18), (1.71, .158), (1.758, .105), (1.786, .02)])
        obre = interp(z, [(1.425, .06), (1.48, .1), (1.53, .55), (1.6, .82), (1.68, .66), (1.72, .36), (1.75, .1), (1.765, 0)]); cy = interp(z, [(1.425, .045), (1.5, .042), (1.6, .05), (1.786, .045)]); A = []
        for i in range(N + 1):
            a = obre + (math.tau - 2 * obre) * i / N; pl = .005 * math.sin(a * 9 + z * 40) * (1 if z < 1.7 else .3) + .004 * math.sin(a * 4 - z * 70); vora = .012 * math.exp(-min(i, N - i) / 1.6) * (z > 1.5); A.append((math.sin(a) * (rx + pl + vora * .4), cy - math.cos(a) * (ry + pl + vora), z))
        F.append(A)
    pes = lambda v: (lambda h, c: {'Bip01 Head': h, 'Bip01 Neck': c * (1 - h), 'Bip01 Spine2': (1 - c) * (1 - h)})(suau(v.z, 1.47, 1.56), suau(v.z, 1.42, 1.49)); o = anells('caputxa', F, ROBA_UV, pes); gruix(o, .008, 1); pesos(o, pes); return o


# ─── La màscara, el cinturó, el fanal: peces dures, amb el color als vèrtexs ───────────────────────────────────────
PECES = {}                                                                           # material → bmesh amb pesos
COL = {'goma': (.022, .022, .022), 'cuir': (.075, .045, .026), 'bota': (.05, .036, .026), 'metall': (.32, .29, .24), 'filtre': (.33, .3, .235), 'vermell': (.27, .05, .025), 'sola': (.03, .026, .022), 'vidre': (.012, .014, .014), 'llauto': (.42, .29, .12)}; ON = {'goma': 'cuir', 'cuir': 'cuir', 'bota': 'cuir', 'filtre': 'cuir', 'sola': 'cuir', 'vermell': 'cuir', 'metall': 'metall', 'llauto': 'metall', 'vidre': 'vidre'}


def afegeix(bm, col, os_):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); d = PECES.setdefault(ON[col], []); bm.verts.index_update(); d.append(([v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], COL[col], os_)); bm.free()


def torn(P, m, col, os_, n=28):
    """Un perfil (r, z) que gira al voltant de l'eix z de `m`."""
    bm = bmesh.new(); F = [[bm.verts.new(m @ Vector((math.cos(math.tau * i / n) * r, math.sin(math.tau * i / n) * r, z))) for i in range(n)] for r, z in P]; [bm.faces.new((A[i], A[(i + 1) % n], C[(i + 1) % n], C[i])) for A, C in zip(F, F[1:]) for i in range(n)]; afegeix(bm, col, os_)


def bloc(m, mides, r, col, os_):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((*mides, 1))); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=3, affect='EDGES', profile=.6); afegeix(bm, col, os_)


def mascara():
    H = 'Bip01 Head'; bm = bmesh.new(); bm.from_mesh(cap.data); bm.normal_update()    # la cara mateixa, inflada i allisada: la goma s'hi ajusta
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (1.505 < v.co.z < 1.665 and v.co.y < .02 and abs(v.co.x) < .075)], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0006)
    for v in bm.verts: v.co += Vector((v.co.x * 1.2, (v.co.y - .06), (v.co.z - 1.58) * .3)).normalized() * .013
    for _ in range(14): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.006); afegeix(bm, 'goma', H)
    for s in (-1, 1):
        u = T(s * .036, -.068, 1.613) @ R(s * .2, 'Z') @ R(math.pi / 2, 'X')          # l'eix z surt de la cara
        torn([(.03, -.02), (.037, -.018), (.037, .006), (.035, .01)], u, 'goma', H); torn([(.0365, .004), (.0385, .007), (.0385, .014), (.036, .018), (.032, .018), (.031, .013)], u, 'llauto', H); torn([(.0325, .012), (.026, .0165), (.016, .0195), (.0005, .021)], u, 'vidre', H)
        for k in range(6): torn([(.0005, .0205), (.002, .02), (.0022, .017)], u @ R(k * math.tau / 6 + .3, 'Z') @ T(.0352, 0, 0), 'metall', H, 6)
        f = T(s * .043, -.086, 1.537) @ R(s * .72, 'Z') @ R(math.pi / 2 + .32, 'X')
        torn([(.018, -.012), (.02, .01), (.027, .014), (.027, .018)], f, 'goma', H); torn([(.03, .016), (.0345, .019), (.0345, .044), (.033, .047), (.029, .048), (.028, .0455)], f, 'filtre', H, 32); torn([(.0349, .026), (.0352, .027), (.0352, .032), (.0349, .033)], f, 'vermell', H, 32); torn([(.0285, .0455), (.02, .0462), (.0005, .0462)], f, 'metall', H, 24)
        for r in (.008, .015, .022): torn([(r - .0016, .046), (r - .001, .0478), (r + .001, .0478), (r + .0016, .046)], f, 'goma', H, 24)
    v = T(0, -.1, 1.548) @ R(math.pi / 2 + .25, 'X'); torn([(.022, -.014), (.022, .004), (.02, .008), (.014, .009), (.013, .013), (.0005, .0135)], v, 'goma', H, 24); torn([(.0225, -.002), (.0238, -.001), (.0238, .003), (.0225, .004)], v, 'metall', H, 24)


def cinturo(B_ROBA):
    P = 'Bip01 Pelvis'; n = 72; L = []
    for i in range(n):
        d = Vector((math.sin(math.tau * i / n), -math.cos(math.tau * i / n), 0)); q = max((h[0].xy - Vector((0, .02))).length for h in (B_ROBA.ray_cast(Vector((0, .02, z)) + d * .6, -d, .6) for z in (1.03, 1.05, 1.07, 1.085)) if h[0]); L.append(q)
    L = [max(L[(i + k) % n] for k in (-1, 0, 1)) for i in range(n)]
    for _ in range(3): L = [(L[i - 1] + 2 * L[i] + L[(i + 1) % n]) / 4 for i in range(n)]
    on = lambda a, e, z: (lambda q: Vector((math.sin(a) * q, .02 - math.cos(a) * q, z)))(L[round(a / math.tau * n) % n] + e)
    bm = bmesh.new(); F = [[bm.verts.new(on(math.tau * i / n, e, z)) for e, z in ((-.004, 1.032), (.007, 1.032), (.009, 1.036), (.009, 1.078), (.007, 1.082), (-.004, 1.082))] for i in range(n)]; [bm.faces.new((F[i][k], F[i][(k + 1) % 6], F[(i + 1) % n][(k + 1) % 6], F[(i + 1) % n][k])) for i in range(n) for k in range(6)]; afegeix(bm, 'cuir', P)
    p = on(0, .011, 1.057)
    for dx, dz, mx, mz in ((-.026, 0, .006, .06), (.026, 0, .006, .06), (0, .027, .058, .006), (0, -.027, .058, .006), (.004, 0, .005, .05)): bloc(T(p.x + dx, p.y, p.z + dz), (mx, .006, mz), .0015, 'llauto', P)
    for a, m in ((1.1, (.085, .045, .1)), (1.72, (.07, .04, .085)), (-1.25, (.11, .05, .13))):
        q = on(a % math.tau, .012 + m[1] / 2, 1.03); g = T(*q) @ R(a, 'Z'); bloc(g @ T(0, 0, -m[2] * .32), m, .011, 'cuir', P); bloc(g @ T(0, -.004, m[2] * .02), (m[0] * 1.05, m[1] * 1.08, m[2] * .42), .01, 'cuir', P); bloc(g @ T(0, -m[1] * .56, -m[2] * .16), (.012, .006, .03), .002, 'cuir', P); torn([(.0005, .004), (.005, .003), (.006, 0)], g @ T(0, -m[1] * .57, -m[2] * .2) @ R(math.pi / 2, 'X'), 'llauto', P, 10)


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



# ─── Els moviments ───────────────────────────────────────────────────────────
PUNY, TURMELL, PEUS = 1., .1, {}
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
        act = bpy.data.actions.new(nom); act.use_fake_user = True; arm.animation_data.action = act; pel = lambda: aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation; S.frame_set(f0); p0 = pel(); S.frame_set(f1); via = pel() - p0; via.z = 0; ant = {}; mes = []; locs = []; tur = []
        if nom not in ('camina', 'corre'): via = Vector()
        for fr in range(f0, f1 + 1):
            S.frame_set(fr); W = aa.matrix_world.to_quaternion(); Q = {b.name: (W @ aa.pose.bones[b.name].matrix.to_quaternion() if b.name in aa.pose.bones else None) for b in orde}
            for b in orde:
                if Q[b.name] is None: Q[b.name] = (Q[b.parent.name] @ REST[b.parent.name].to_quaternion().inverted() @ REST[b.name].to_quaternion())
            d = pel() - p0 - via * ((fr - f0) / (f1 - f0)); t0 = Vector((d.x, d.y, 0)) + Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, pel().z)); mes.append([(aa.matrix_world @ aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation) for c in 'LR'])
            bal = .06 * math.sin(math.tau * (fr - f0) / (f1 - f0)); apunta(Q, t0, 'Bip01 R UpperArm', 'Bip01 R Forearm', (-.22, -.32 + bal, -.92)); apunta(Q, t0, 'Bip01 R Forearm', 'Bip01 R Hand', (-.02, -.93, .12 + bal * .6)); apunta(Q, t0, 'Bip01 R Hand', 'Bip01 R Finger2', (.05, -.95, -.2))
            for k in range(1, 5):                                                    # el puny, al voltant de la nansa
                for s, g in (('', 55), ('1', 80), ('2', 50)): n = f'Bip01 R Finger{k}{s}'; eix = Q[n] @ Vector((0, 0, 1)); q = Quaternion(eix, math.radians(g) * PUNY); [Q.__setitem__(m, q @ Q[m]) for m in [n] + FILLS[n]]
            pos = cadena(Q, t0); tur.append(min(pos[f'Bip01 {c} Foot'].translation.z for c in 'LR')); nom == 'dreta' and fr == f0 and PEUS.update({c: pos[f'Bip01 {c} Foot'].copy() for c in 'LR'} | {c + 't': pos[f'Bip01 {c} Toe0'].translation.copy() for c in 'LR'})
            for b in orde:
                base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; bs = base.inverted() @ pos[b.name]; q = bs.to_quaternion(); pb = arm.pose.bones[b.name]
                if b.name in ant and q.dot(ant[b.name]) < 0: q.negate()
                ant[b.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=fr - f0 + 1)
                if b.name == ARREL: locs.append((pb, bs.translation.copy(), fr - f0 + 1))
        puja = REST[ARREL].to_quaternion().inverted() @ Vector((0, 0, TURMELL - min(tur))); print(nom, 'turmell', round(min(tur), 3))
        for pb, l, f in locs: pb.location = l + puja; pb.keyframe_insert('location', frame=f)
        for o in nous: bpy.data.objects.remove(o, do_unlink=True)
        INFO[nom] = {'velocitat': round(via.length / ((f1 - f0) / 30), 3), 'durada': round((f1 - f0) / 30, 3)}; tr = arm.animation_data.nla_tracks.new(); tr.name = nom; tr.strips.new(nom, 1, act); arm.animation_data.action = None
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)



animacions(); print(INFO); S.frame_set(1)


def botes():
    """Botes de feina, fetes sobre el peu tal com es posa a terra quan està dret, i tornades a la postura del model."""
    bm = bmesh.new(); bm.from_mesh(cos.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .2 or .47 < v.co.z < .97 and abs(v.co.x) < .3], context='VERTS'); bm.to_mesh(cos.data); bm.free()
    for c in 'LR':
        M = PEUS[c]; f = PEUS[c + 't'] - M.translation; f.z = 0; f.normalize(); l = Vector((0, 0, 1)).cross(f); G = Matrix((f, l, (0, 0, 1))).transposed().to_4x4(); G.translation = (M.translation.x, M.translation.y, M.translation.z - TURMELL); aR = REST[f'Bip01 {c} Foot'] @ M.inverted() @ G      # endavant, de costat i amunt, amb l'origen a terra
        t, q = REST[f'Bip01 {c} Foot'].translation, REST[f'Bip01 {c} Calf'].translation; bm = bmesh.new()
        def tub(F):
            V_ = [[bm.verts.new(p) for p in a] for a in F]; [bm.faces.new((A[i], A[(i + 1) % 20], C[(i + 1) % 20], C[i])) for A, C in zip(V_, V_[1:]) for i in range(20)]; bm.faces.new(V_[0]); bm.faces.new(V_[-1][::-1])
        A20 = [math.tau * i / 20 for i in range(20)]; X, Y = Vector((1, 0, 0)), Vector((0, 1, 0)); eix = lambda k: t.lerp(q, k) + Vector((0, .004, 0))
        tub([[eix(k) + X * math.cos(a) * rx + Y * math.sin(a) * ry for a in A20] for k, rx, ry in ((-.1, .05, .06), (.05, .05, .058), (.2, .054, .062), (.4, .062, .07), (.58, .069, .078), (.62, .071, .08))])      # la canya
        tub([[aR @ Vector((x, dy + math.cos(a) * w, .02 + (h - .02) * (.5 + .5 * math.sin(a)) ** .8)) for a in A20] for x, w, h, dy in ((-.075, .024, .07, 0), (-.06, .036, .1, 0), (-.02, .042, .13, 0), (.03, .043, .125, 0), (.08, .046, .1, 0), (.125, .05, .083, 0), (.165, .047, .072, 0), (.19, .036, .06, 0), (.203, .018, .045, 0))])      # el peu
        me = bpy.data.meshes.new('b'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); S.collection.objects.link(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .006; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 9; m.factor = .5; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .16
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bm = bmesh.new(); bm.from_mesh(me); bpy.data.objects.remove(o); iM = aR.inverted()
        def os_(v, c=c, t=t, q=q, iM=iM): p = iM @ v; k = suau((v - t).dot((q - t).normalized()), .0, .075); d = suau(p.x, .085, .14) * (1 - k); return {f'Bip01 {c} Calf': k, f'Bip01 {c} Toe0': d, f'Bip01 {c} Foot': 1 - k - d}
        afegeix(bm, 'bota', os_)
        def llosa(X0, z0, z1, col, e=0.):
            P = [(x, s * (w + e)) for s, L in ((1, X0), (-1, X0[::-1])) for x, w in L]; bm = bmesh.new(); B_ = [[bm.verts.new(aR @ Vector((x, y, z))) for x, y in P] for z in (z0, z1)]; n = len(P); [bm.faces.new((B_[0][i], B_[0][(i + 1) % n], B_[1][(i + 1) % n], B_[1][i])) for i in range(n)]; bm.faces.new(B_[0]); bm.faces.new(B_[1]); afegeix(bm, col, os_)
        PEU = [(-.084, .012), (-.076, .03), (-.05, .042), (0, .044), (.05, .046), (.1, .052), (.14, .054), (.175, .046), (.2, .03), (.212, .01)]; llosa(PEU, .014, .03, 'sola'); llosa([p for p in PEU if p[0] < .01], 0, .015, 'sola'); llosa([p for p in PEU if p[0] > .06], .001, .015, 'sola')
        for k, rx, ry in ((.2, .058, .066), (.4, .066, .074)):                       # dues corretges, amb la sivella a fora
            bm = bmesh.new(); F = [[bm.verts.new(eix(k + dk) + X * math.cos(a) * (rx + e) + Y * math.sin(a) * (ry + e)) for e, dk in ((-.004, -.022), (.003, -.022), (.003, .022), (-.004, .022))] for a in A20]; [bm.faces.new((F[i][j], F[i][(j + 1) % 4], F[(i + 1) % 20][(j + 1) % 4], F[(i + 1) % 20][j])) for i in range(20) for j in range(4)]; afegeix(bm, 'cuir', os_)
            s = 1 if c == 'L' else -1; bloc(T(*(eix(k) + X * s * (rx + .005))) @ R(math.pi / 2, 'Z'), (.026, .006, .026), .002, 'llauto', f'Bip01 {c} Calf')


botes(); mascara(); ABRIC = abric(); CAPA = esclavina(); CAPUTXA = caputxa(); cos.modifiers.clear(); bpy.context.view_layer.update(); cinturo(B(ABRIC)); FANAL = fanalet()
def peces():
    r = []
    for mat, L in PECES.items():
        vs, fs, cs, os_ = [], [], [], []
        for v, f, c, o in L: k = len(vs); vs += v; fs += [tuple(i + k for i in q) for q in f]; cs += [c] * len(v); os_ += [o(p) if callable(o) else {o: 1} for p in v]
        ob = malla(mat, [tuple(v) for v in vs], fs, [(0, 0)] * len(vs), lambda v: {}); [(ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n)).add([i], w, 'REPLACE') for i, D_ in enumerate(os_) for n, w in D_.items() if w > .01]; ob['cs'] = 1; r.append((ob, cs))
    return r
DURES = peces()


# ─── Les textures: la caçadora, de roba encerada amb pols; les mans, guants ────────────────────────────────────────
def textures():
    def llegeix(n): im = bpy.data.images.load(f'{CACHE}/ronda/{n}.tga'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
    def desa(a, n, mida, q):
        h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.clip(a, 0, 1).astype('f').ravel()); im.scale(mida, mida); s = S.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = 'RGB'; S.view_settings.view_transform = 'Raw'; os.makedirs(f'{PUB}/ronda', exist_ok=True); im.save_render(f'{PUB}/ronda/{n}.webp', scene=S)
    def soroll(h, w, e, s):
        r = np.random.default_rng(s); g = r.random((e + 1, e + 1)); y, x = np.linspace(0, e, h, endpoint=False), np.linspace(0, e, w, endpoint=False); i, j = y.astype(int), x.astype(int); fy, fx = (y - i)[:, None], (x - j)[None]; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        return (g[i][:, j] * (1 - fx) + g[i][:, j + 1] * fx) * (1 - fy) + (g[i + 1][:, j] * (1 - fx) + g[i + 1][:, j + 1] * fx) * fy
    a = llegeix('body'); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); y, x = np.mgrid[0:h, 0:w]; u, v = (x + .5) / w, (y + .5) / h; n = sum(soroll(h, w, e, e) / k for e, k in ((7, 2), (19, 4), (70, 5), (240, 7)))[..., None]; n = (n - n.min()) / (n.max() - n.min())
    ma = (((u < .185) | (u > .815)) & (v > .725))[..., None]; cames = (v < .43)[..., None] & ((u < .33) | (u > .67))[..., None]; peu = (~ma) & (v > .72)[..., None] & ((u < .32) | (u > .68))[..., None]
    drap = np.array([.4, .335, .235]) * np.clip(.52 + l * 2.6, .4, 1.5) * (.78 + .42 * n); taca = np.clip((n - .6) * 8, 0, 1) * .35; drap = drap * (1 - taca) + np.array([.15, .12, .09]) * taca; pant = np.array([.2, .17, .13]) * np.clip(.4 + l * 1.5, .3, 1.5) * (.8 + .4 * n); guant = np.array([.115, .08, .055]) * np.clip(.35 + l * 1.1, .4, 1.4) * (.8 + .4 * n); bota = np.array([.13, .095, .07]) * np.clip(.6 + l * 5, .5, 2) * (.7 + .6 * n)
    a[..., :3] = np.where(ma, guant, np.where(cames, pant, np.where(peu, bota, drap))); desa(a, 'cos', 2048, 86)
    q = llegeix('body_n'); nx, ny = q[..., 0] - .5, q[..., 1] - .5; s = float((np.gradient(nx, axis=0) * np.gradient(ny, axis=1)).sum()); print('normals: verd', 'amunt' if s > 0 else 'avall', s)
    if s < 0: q[..., 1] = 1 - q[..., 1]
    desa(q, 'cos_n', 1024, 90)


textures()
# roba: el cos i les tres peces, amb la mateixa textura; dures: per material
def junta(o, L, nom):
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in L + [o]]; bpy.context.view_layer.objects.active = o
    if L: bpy.ops.object.join()
    o.name = o.data.name = nom
for o in (cos, cap): o.data.materials.clear()
for o in (cos, cap):                                                                 # les normals de l'FBX, fora: les peces que s'hi ajunten en quedarien sense
    k = o.data.attributes.get('custom_normal'); print('normals pròpies', bool(k)); k and o.data.attributes.remove(k); [setattr(q, 'use_smooth', True) for q in o.data.polygons]
OBJ = [cos, ABRIC, CAPA, CAPUTXA, cap] + [o for o, _ in DURES]
for o in OBJ:                                                                        # l'ombra que es fan entre elles, als vèrtexs
    for k in [x.name for x in o.data.color_attributes]: o.data.color_attributes.remove(o.data.color_attributes[k])      # (el de l'FBX, tot blanc)
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; o.data.materials.clear(); m = bpy.data.materials.new('m_' + o.name); m.use_nodes = True; o.data.materials.append(m)
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; w = bpy.data.worlds.new('w'); S.world = w; w.light_settings.distance = .35; FANAL.hide_render = True; S.render.bake.target = 'VERTEX_COLORS'
for o in OBJ: bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
FANAL.hide_render = False
def tenyeix(o, f):
    d = o.data.color_attributes['Col'].data; ao = [x.color[0] for x in d]; E = [[] for _ in d]
    for e in o.data.edges: a, b = e.vertices; E[a].append(b); E[b].append(a)
    for _ in range(2): ao = [(ao[i] + sum(ao[k] for k in E[i]) / len(E[i])) / 2 if E[i] else ao[i] for i in range(len(ao))]
    for i, x in enumerate(d): c = f(i, o.data.vertices[i].co); k = .28 + .72 * ao[i]; x.color = (c[0] * k, c[1] * k, c[2] * k, 1)
pols = lambda i, p: (lambda k: (1 + .75 * k, 1 + .72 * k, 1 + .66 * k))(suau(-p.z, -.75, -.3) * .8)     # la pols de Cabal, de mitja cama avall
for o in (cos, ABRIC, CAPA, CAPUTXA): tenyeix(o, pols)
tenyeix(cap, lambda i, p: COL['goma'])
for o, cs in DURES: tenyeix(o, lambda i, p: [x * (1 + 1.3 * suau(-p.z, -.34, -.02)) + .035 * suau(-p.z, -.3, -.0) for x in cs[i]])
cuir = next(o for o, _ in DURES if o.name == 'cuir'); junta(cuir, [cap], 'cuir'); junta(cos, [ABRIC, CAPA, CAPUTXA], 'roba'); MESHES = [cos] + [o for o, _ in DURES]
arm.name = 'ronda'
for o in MESHES:
    print(o.name, 'colors', [x.name for x in o.data.color_attributes]); o.data.color_attributes.active_color = o.data.color_attributes['Col']; o.modifiers.clear(); o.parent = arm; o.modifiers.new('a', 'ARMATURE').object = arm; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); m = o.data.materials[0]; o.data.materials.clear(); o.data.materials.append(m); print(o.name, len(o.data.polygons), len(o.data.vertices))
if '--render' in ARGS:
    D = ARGS[ARGS.index('--render') + 1]
    for o in MESHES:
        m = o.data.materials[0]; t = m.node_tree; t.nodes.clear(); s = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], s.inputs[0]); c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; b.inputs['Roughness'].default_value = {'roba': .9, 'cuir': .55, 'metall': .4, 'vidre': .08}[o.name]; b.inputs['Metallic'].default_value = .85 * (o.name == 'metall')
        if o.name != 'roba': t.links.new(c.outputs[0], b.inputs[0]); continue
        x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(os.path.abspath(f'{PUB}/ronda/cos.webp')); k = t.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs[0].default_value = 1; t.links.new(x.outputs[0], k.inputs[6]); t.links.new(c.outputs[0], k.inputs[7]); t.links.new(k.outputs[2], b.inputs[0])
        y = t.nodes.new('ShaderNodeTexImage'); y.image = bpy.data.images.load(os.path.abspath(f'{PUB}/ronda/cos_n.webp')); y.image.colorspace_settings.name = 'Non-Color'; n = t.nodes.new('ShaderNodeNormalMap'); t.links.new(y.outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal'])
    fm = bpy.data.materials.new('f'); fm.diffuse_color = (.1, .12, .1, 1); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.08, .1, .08, 1); FANAL.data.materials.append(fm)
    w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .5, .52, 1); L = bpy.data.lights.new('s', 'SUN'); L.energy = 3; lo = bpy.data.objects.new('s', L); lo.rotation_euler = (.9, .2, -.6); S.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; S.render.engine = 'BLENDER_EEVEE'; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.resolution_x, S.render.resolution_y = 480, 720; os.makedirs(D, exist_ok=True)
    def foto(f, anim, fr, p, q, lens):
        for t in arm.animation_data.nla_tracks: t.mute = t.name != anim
        S.frame_set(fr); FANAL.location = arm.pose.bones['Bip01 R Finger2'].matrix.translation; co.location = p; co.rotation_euler = (Vector(q) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; S.render.filepath = os.path.join(D, f); bpy.ops.render.render(write_still=True)
    foto('r1.png', 'dreta', 10, (-1., -3.5, 1.), (0, 0, .9), 62); foto('r4.png', 'dreta', 10, (-.3, -.95, 1.6), (0, 0, 1.55), 50)
    for i, f in enumerate((4, 12, 20, 28)): foto(f'c{i}.png', 'camina', f, (-2.6, -2.4, 1.) if i % 2 else (2.9, 2., 1.), (0, 0, .9), 62)
    sys.exit()
FANAL.location = (0, 0, 0); json.dump(INFO, open(f'{PUB}/models/ronda.json', 'w'), indent=1); bpy.ops.object.select_all(action='SELECT'); lo = [bpy.data.objects.remove(o) for o in list(S.objects) if o.type in ('LIGHT', 'CAMERA')]
bpy.ops.export_scene.gltf(filepath=f'{PUB}/models/ronda.glb', export_format='GLB', export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True, export_def_bones=False, export_optimize_animation_size=True, export_materials='PLACEHOLDER', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_apply=False); print('mida', os.path.getsize(f'{PUB}/models/ronda.glb') // 1024, 'KB')
