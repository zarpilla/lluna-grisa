"""
Botes de feina de cordons (1850), per a qui porti l'esquelet de Rocketbox: la dona dels nivells (dona.py). Es fan sobre el peu
tal com es posa a terra quan està dret (`PEUS`: les matrius de 'L' i 'R', i on és la punta, 'Lt' i 'Rt') i es tornen a la postura del model (`REST`).
"""
import math
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

suau = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))


def fes(REST, PEUS, TURMELL, CANYA, malla, gran=1., ample=1.):
    """`malla(tipus, vèrtexs, cares, pes)` les recull: tipus, «cuir», «sola» o «cordo»; pes(v), {os: pes}. `gran`: el peu; `ample`: la canya."""
    def peca(bm, tipus, pes): bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.verts.index_update(); malla(tipus, [v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], pes); bm.free()
    for c in 'LR':
        M = PEUS[c]; f = PEUS[c + 't'] - M.translation; f.z = 0; f.normalize(); l = Vector((0, 0, 1)).cross(f); G = Matrix((f, l, Vector((0, 0, 1)))).transposed().to_4x4(); G.translation = (M.translation.x, M.translation.y, M.translation.z - TURMELL); G = G @ Matrix.Scale(gran, 4); aR = REST[f'Bip01 {c} Foot'] @ M.inverted() @ G; iM = aR.inverted()
        t, q = REST[f'Bip01 {c} Foot'].translation, REST[f'Bip01 {c} Calf'].translation; bm = bmesh.new(); A20 = [math.tau * i / 20 for i in range(20)]; X, Y = Vector((1, 0, 0)), Vector((0, 1, 0)); eix = lambda k: t.lerp(q, k) + Vector((0, .004, 0))
        def os_(v, c=c, t=t, q=q, iM=iM): p = iM @ v; k = suau((v - t).dot((q - t).normalized()), .0, .075); d = suau(p.x, .085, .14) * (1 - k); return {f'Bip01 {c} Calf': k, f'Bip01 {c} Toe0': d, f'Bip01 {c} Foot': 1 - k - d}
        def tub(F): V_ = [[bm.verts.new(p) for p in a] for a in F]; [bm.faces.new((A[i], A[(i + 1) % 20], C[(i + 1) % 20], C[i])) for A, C in zip(V_, V_[1:]) for i in range(20)]; bm.faces.new(V_[0]); bm.faces.new(V_[-1][::-1])
        CAN = ((-.1, .049, .058), (.05, .049, .057), (.2, .053, .06), (.38, .06, .067), (CANYA - .05, .065, .073), (CANYA - .035, .07, .078), (CANYA, .07, .078)); tub([[eix(k) + (X * math.cos(a) * rx + Y * math.sin(a) * ry) * (1 + (ample - 1) * suau(k, .1, CANYA)) for a in A20] for k, rx, ry in CAN])
        PUNTA = ((-.075, .024, .07), (-.06, .036, .1), (-.02, .041, .13), (.03, .042, .122), (.08, .045, .098), (.125, .049, .084), (.165, .047, .076), (.19, .037, .063), (.203, .019, .047)); tub([[aR @ Vector((x, math.cos(a) * w, .02 + (h - .02) * (.5 + .5 * math.sin(a)) ** .8)) for a in A20] for x, w, h in PUNTA])
        me = bpy.data.meshes.new('b'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .005; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 6; m.factor = .5; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .13
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(me); arbre = BVHTree.FromBMesh(bm); peca(bm, 'cuir', os_)
        def llosa(X0, z0, z1): P = [(x, s * w) for s, L in ((1, X0), (-1, X0[::-1])) for x, w in L]; bm = bmesh.new(); B_ = [[bm.verts.new(aR @ Vector((x, y, z))) for x, y in P] for z in (z0, z1)]; n = len(P); [bm.faces.new((B_[0][i], B_[0][(i + 1) % n], B_[1][(i + 1) % n], B_[1][i])) for i in range(n)]; bm.faces.new(B_[0]); bm.faces.new(B_[1]); peca(bm, 'sola', os_)
        PEU = [(-.084, .012), (-.076, .03), (-.05, .042), (0, .044), (.05, .046), (.1, .052), (.14, .054), (.175, .046), (.2, .03), (.212, .01)]; llosa(PEU, .014, .031); llosa([p for p in PEU if p[0] < .01], 0, .015); llosa([p for p in PEU if p[0] > .06], .001, .015)
        davant = (aR.to_3x3() @ X).normalized(); costat = (aR.to_3x3() @ Y).normalized(); bm = bmesh.new()       # els cordons, en creu: de l'empenya fins a dalt de la canya
        R3 = aR.to_3x3().normalized(); emp = [Vector((math.cos(g), 0, math.sin(g))) for g in (.62, .92, 1.2)]; N_ = [aR @ (Vector((.02, 0, .05)) + e * .2) for e in emp] + [eix(k) + davant * .15 for k in (.17, .27, .37, .46)]; dirs = [-(R3 @ e) for e in emp] + [-davant] * 4; fila = []
        for p, d in zip(N_, dirs): fila.append([next(((h + n_ * .002, n_) for h, n_, _, _ in [arbre.ray_cast(p + costat * s * .019, d)] if h), None) for s in (-1, 1)])
        for A, C in zip(fila, fila[1:]):
            for i, j in ((0, 1), (1, 0)):
                if not (A[i] and C[j]): continue
                a, b_ = A[i][0], C[j][0]; mig_ = (a + b_) / 2; h = arbre.find_nearest(mig_); mig_ = h[0] + h[1] * .0045
                for u_, w_ in ((a, mig_), (mig_, b_)): bmesh.ops.create_cone(bm, segments=6, radius1=.0024, radius2=.0024, depth=(w_ - u_).length * 1.08, matrix=Matrix.LocRotScale((u_ + w_) / 2, (w_ - u_).to_track_quat('Z', 'Y'), None))
        peca(bm, 'cordo', os_)
