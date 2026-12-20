"""
La Bruna: model propi, fet per veure's de prop (tercera persona) i rigat per a mocap.

    ~/.local/opt/blender-5.2.5-linux-x64/blender -b -P models/bruna.py [-- --qui=iri] [-- --render carpeta [--pose=corre:8]]

L'esquelet és el de Rocketbox (Microsoft, MIT; models/cache/LLICENCIA-rocketbox.md) tal com és en repòs, sense els
ossos de la cara: així les animacions de captura de moviment de Rocketbox s'hi apliquen corba a corba, sense
reorientar res. El cos de referència de Rocketbox només serveix per prendre mides (les seccions de cada os) i per
copiar-ne els pesos de la pell; la malla, la roba, la cara i el cabell són d'aquí.

Coordenades (com a Rocketbox): mira cap a -Y, l'esquerra és +X, Z amunt, en metres abans d'escalar (1,72 m sense
cabell); al final tot s'escala a 1,62 m.

Fa models/cache/ (fora de git) amb `npm run rocketbox`. Exporta public/models/bruna.glb amb les animacions:
dreta, camina, corre, esprinta (en el lloc: el moviment de l'arrel es treu).
"""
import math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion, noise

AQUI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(AQUI, 'cache')
OUT = os.path.join(AQUI, '..', 'public', 'models')
ALCADA = 1.62
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUI = next((a[6:] for a in ARGS if a.startswith('--qui=')), 'bruna')   # 'iri': el mateix cos i moviments, vestida com a la Resclosa 90
IRI = QUI == 'iri'
ANIMS = {   # nom al joc: (fitxer de cache/anim, primer i últim fotograma del cicle o None)
    'dreta': ('f_idle_neutral_01', None),
    'camina': ('f_walk_neutral_01', None),
    'corre': ('f_run_neutral', None),
    'esprinta': ('f_run_fast_01', None),
}
COS = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LEye', 'REye', 'MJaw']
for c in 'LR':
    COS += [f'{c} Clavicle', f'{c} UpperArm', f'{c} Forearm', f'{c} Hand', f'{c} Thigh', f'{c} Calf', f'{c} Foot', f'{c} Toe0']
    COS += [f'{c} Finger{d}{k}' for d in range(5) for k in ('', '1', '2')]
COS = {'Bip01 ' + n for n in COS} | {'Bip01'}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


# ─── La referència ─────────────────────────────────────────────────────────────

def importa_referencia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(CACHE, 'esquelet.fbx'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    ref = next(o for o in bpy.data.objects if o.type == 'MESH')
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY': bpy.data.objects.remove(o, do_unlink=True)
    # fora les cartes del cabell (el material «opacity»): ni mides ni pesos
    me = ref.data; op = [i for i, m in enumerate(me.materials) if 'opacity' in m.name]
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in op], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(me); bm.free()
    arm.name = 'bruna'; arm.data.name = 'bruna'
    if arm.animation_data: arm.animation_data_clear()
    return arm, ref


class Mides:
    """Seccions del cos de referència: per a cada os, el centre i els radis (de costat i de davant a darrere) a cada
    tros del segment que va del cap de l'os al cap del fill."""

    def __init__(self, arm, ref):
        self.cap = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
        W = ref.matrix_world
        noms = {g.index: g.name for g in ref.vertex_groups}
        self.per_os = {}
        cos = {i for i, m in enumerate(ref.data.materials) if 'body' in m.name}
        vcos = {k for f in ref.data.polygons if f.material_index in cos for k in f.vertices}
        for v in ref.data.vertices:
            if not v.groups or v.index not in vcos: continue
            g = max(v.groups, key=lambda g: g.weight)
            self.per_os.setdefault(noms[g.group], []).append(W @ v.co)

    def p(self, n): return self.cap['Bip01 ' + n].copy()

    def seccions(self, ossos, a, b, n=8, costat=Vector((1, 0, 0)), s0=0., s1=1., marge=.12, pct=.06):
        """Radis al llarg del segment a→b (punts), amb els vèrtexs dels `ossos`. Torna [(centre, u, w, ru, rw)]."""
        a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d /= L
        u = (costat - d * costat.dot(d)).normalized(); w = d.cross(u)
        pts = [v for o in ossos for v in self.per_os.get('Bip01 ' + o, [])]
        out = []
        for i in range(n):
            s = s0 + (s1 - s0) * i / (n - 1); amp = (s1 - s0) / (n - 1) * .75 + .02
            sel = [v for v in pts if abs((v - a).dot(d) / L - s) < amp + marge * (i in (0, n - 1))]
            c = a + d * L * s
            if len(sel) < 6: out.append((c, u, w, None, None)); continue
            xs = sorted((v - c).dot(u) for v in sel); ys = sorted((v - c).dot(w) for v in sel)
            q = lambda l, f: l[min(len(l) - 1, max(0, int(f * len(l))))]
            x0, x1, y0, y1 = q(xs, pct), q(xs, 1 - pct), q(ys, pct), q(ys, 1 - pct)
            out.append((c + u * (x0 + x1) / 2 + w * (y0 + y1) / 2, u, w, (x1 - x0) / 2, (y1 - y0) / 2))
        # forats: interpola
        for i, s in enumerate(out):
            if s[3] is None:
                ve = [o for o in out if o[3] is not None]
                k = min(ve, key=lambda o: (o[0] - s[0]).length)
                out[i] = (s[0], s[1], s[2], k[3], k[4])
        return out


# ─── Peces ─────────────────────────────────────────────────────────────────────

def loft(nom, anells, segs=24, tapa=(True, True)):
    """Una malla tancada d'anells: [(centre, u, w, ru, rw)] o amb una funció de forma f(angle) -> factor."""
    bm = bmesh.new(); files = []
    for an in anells:
        c, u, w, ru, rw = an[:5]; f = an[5] if len(an) > 5 else None
        fila = []
        for k in range(segs):
            t = 2 * math.pi * k / segs; m = f(t) if f else 1
            fila.append(bm.verts.new(c + u * math.cos(t) * ru * m + w * math.sin(t) * rw * m))
        files.append(fila)
    for f0, f1 in zip(files, files[1:]):
        for k in range(segs):
            bm.faces.new((f0[k], f0[(k + 1) % segs], f1[(k + 1) % segs], f1[k]))
    if tapa[0]: bm.faces.new(list(reversed(files[0])))
    if tapa[1]: bm.faces.new(files[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); return o


def esfera(c, r, rot=None):
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=c)
    o = bpy.context.object; o.scale = r
    if rot: o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o


def tub(*pts, seg=None):
    """Punts (x, y, z, radi): esferes seguides, prou juntes perquè es fonguin."""
    out = []
    for a, b in zip(pts, pts[1:]):
        n = seg or max(2, int((Vector(a[:3]) - Vector(b[:3])).length / (min(a[3], b[3]) * .35)))
        for i in range(n + 1):
            t = i / n
            out.append(esfera([a[k] + (b[k] - a[k]) * t for k in range(3)], a[3] + (b[3] - a[3]) * t))
    return out


def infla(secs, g, fx=1., fy=1.):
    return [(c, u, w, ru * fx + g, rw * fy + g) for c, u, w, ru, rw in secs]


MATS = {}


CLASSES = {}   # els materials del model final: el color va al color de vèrtex; només en canvien la rugositat i el metall


def classe(rug, brillo):
    k = 'metall' if brillo else 'brillant' if rug < .3 else 'mig' if rug < .65 else 'mat'
    if k not in CLASSES:
        CLASSES[k] = material('_' + k, '#ffffff', {'metall': .35, 'brillant': .15, 'mig': .5, 'mat': .85}[k], brillo=.6 if brillo else 0)
    return CLASSES[k]


def material(nom, color=None, rug=.8, sheen=0., brillo=0.):
    if nom in MATS: return MATS[nom]
    m = bpy.data.materials.new(nom); m.use_nodes = True
    m['hex'], m['rug'], m['brillo'] = color, rug, brillo
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(color); p.inputs['Roughness'].default_value = rug
    if brillo: p.inputs['Metallic'].default_value = brillo
    # (a Cycles, el color de vèrtex fa d'oclusió; al joc el multiplica three.js)
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    mu = m.node_tree.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1
    mu.inputs[6].default_value = lin(color)
    m.node_tree.links.new(vc.outputs['Color'], mu.inputs[7]); m.node_tree.links.new(mu.outputs[2], p.inputs['Base Color'])
    MATS[nom] = m; return m


PECES = []   # (objecte, com es pesa: None = de la referència, o {os: pes})


def peca(nom, objs, mat, vox=.006, suau=3, cares=2500, arruga=0., pes=None, remesh=True):
    objs = objs if isinstance(objs, list) else [objs]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = nom
    if remesh:
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox
        bpy.ops.object.modifier_apply(modifier='r')
    if suau:
        m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = suau; bpy.ops.object.modifier_apply(modifier='s')
    if arruga:
        for v in o.data.vertices:
            n = noise.noise(Vector((v.co.x * 9, v.co.y * 9, v.co.z * 26))) + .4 * noise.noise(v.co * 30)
            v.co += v.normal * n * arruga
    if len(o.data.polygons) > cares:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cares / len(o.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth()
    o.data.materials.clear(); o.data.materials.append(mat)
    PECES.append((o, pes)); return o


# ─── La Bruna ──────────────────────────────────────────────────────────────────

PELL, CABELL = '#c48a66', '#3a2216'
JAQUETA, FOLRE, PANTALO, BOTA, CUIR, MOCADOR, GUANT, LLAUTO = '#2f5a5e', '#c9b48a', '#6a5c48', '#3b2a1e', '#8a5631', '#c2552c', '#5b4130', '#b08a3e'
if IRI:
    PELL, CABELL = '#c98f6b', '#2d1b12'
    JAQUETA, FOLRE, PANTALO, BOTA, CUIR, MOCADOR, GUANT, LLAUTO = '#6f4527', '#cbb894', '#4d5231', '#2c211a', '#8a5631', '#cbb894', '#3b2a1f', '#b08a3e'
JAQFOSC = '#54331d' if IRI else '#244548'
V = lambda x, y, z: Vector((x, y, z))


def bvh(*objs):
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    for o in objs:
        t = bmesh.new(); t.from_mesh(o.data); t.transform(o.matrix_world)
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return BVHTree.FromBMesh(bm)


def sobre(B, punts, dirs, off):
    """Cada punt, portat a la superfície de B: raig des de fora en la direcció `dirs` (un vector o un per punt)."""
    out = []
    for i, q in enumerate(punts):
        d = (dirs[i] if isinstance(dirs, list) else dirs).normalized()
        hit, n, _, _ = B.ray_cast(q - d * .5, d, 1.)
        out.append(hit + n * off if hit else q)
    return out


def talla(o, *tallants):
    for t in tallants:
        m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = t
        try: m.solver = 'EXACT'
        except TypeError: pass
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b')
        bpy.data.objects.remove(t, do_unlink=True)


def uneix(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return bpy.context.object


def remesh(o, vox):
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='r'); return o


def corda(pts, r, pas=.45):
    """Esferes de radi r (o (rx, ry, rz)) prou juntes al llarg dels punts perquè facin un cordó llis."""
    rr = r if isinstance(r, (int, float)) else min(r); out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int((b - a).length / (rr * pas)))
        out += [esfera(a.lerp(b, i / n), r) for i in range(n)]
    return out + [esfera(pts[-1], r)]


def superel(n):
    return lambda t: 1 / (abs(math.cos(t)) ** n + abs(math.sin(t)) ** n) ** (1 / n)


def bota(M, c):
    s = 1 if c == 'L' else -1
    f, t = M.p(f'{c} Foot'), M.p(f'{c} Toe0')
    taló = V(f.x - s * .002, f.y + .045, 0); punta = V(t.x + s * .012, t.y - .062, 0)
    d = (punta - taló); d.z = 0
    # (s, mitja amplada, mitja alçada)
    perfil = [(0, .028, .03), (.06, .04, .046), (.3, .044, .056), (.55, .05, .042), (.78, .047, .032), (.93, .036, .026), (1, .018, .016)]
    u = V(1, 0, 0); dd = d.normalized(); u = (u - dd * u.dot(dd)).normalized(); w = dd.cross(u)
    an = [(taló + d * k + V(0, 0, h + .012), u, w, a, h, superel(2.8)) for k, a, h in perfil]
    peu = loft('peu' + c, an, segs=28)
    sola = loft('sola' + c, [(taló + d * k + V(0, 0, .009), u, w, a + .005, .009, superel(4)) for k, a, h in perfil], segs=28)
    ca = M.seccions([f'{c} Calf'], M.p(f'{c} Calf'), M.p(f'{c} Foot'), n=6, s0=.5, s1=1.0)
    canya = loft('canya' + c, infla(ca, .024, 1.1, 1.1) + [(f + V(0, .015, -.02), u, w, .046, .05)])
    vora = loft('vora' + c, [(ca[0][0] + V(0, 0, z), ca[0][1], ca[0][2], ca[0][3] * 1.1 + .03, ca[0][4] * 1.1 + .03) for z in (-.015, .012)])
    peca('bota' + c, [canya, peu, vora], material('bota', BOTA, .5), vox=.005, suau=3, cares=2200)
    peca('sola' + c, [sola], material('sola', '#211813', .85), vox=.004, suau=1, cares=700)


def cap_iri(M):
    """El cap de l'Iri: el de la Resclosa 90 (volum net, ulls petits i foscos), amb una mica més de detall. La trena penja per
    l'esquena: de dalt va amb el cap i, a mesura que baixa, amb el tors."""
    cap_ = {'Bip01 Head': 1}; pell = material('pell', PELL, .55)
    peca('cara', [esfera(V(0, .032, 1.645), (.073, .090, .094)), esfera(V(0, .0, 1.597), (.061, .058, .062)), esfera(V(0, .006, 1.552), (.049, .049, .042)), esfera(V(0, -.030, 1.531), (.022, .019, .017)),
                  *[esfera(V(s * .031, -.022, 1.580), (.022, .022, .024)) for s in (1, -1)]] + tub((0, -.054, 1.606, .0068), (0, -.0655, 1.581, .0095)), pell, vox=.003, suau=9, cares=5000, pes=cap_)
    peca('orelles', [esfera(V(s * .071, .03, 1.597), (.009, .017, .025), rot=(0, s * .25, 0)) for s in (1, -1)], pell, vox=.0025, suau=3, cares=800, pes=cap_)
    peca('coll', tub((0, .045, 1.43, .05), (0, .036, 1.54, .044)), pell, vox=.004, suau=3, cares=1200)
    Bc = bvh(PECES[-3][0])
    cara = lambda x, z, off=0.: sobre(Bc, [V(x, 0, z)], Y_, off)[0]
    Y_ = V(0, 1, 0)
    for s in (1, -1):
        q = cara(s * .0275, 1.606)
        peca(f'ull{s}', [esfera(q + V(0, .0015, 0), (.0088, .0052, .0112))], material('ulls', '#1a110d', .12), remesh=False, suau=0, pes=cap_)
        peca(f'lluc{s}', [esfera(q + V(.0028, -.0036, .0042), (.0019, .0014, .0021))], material('lluc', '#fff6ea', .3), remesh=False, suau=0, pes=cap_)
        parp = [cara(s * (.0275 + dx), 1.6165 - abs(dx - .001) * .38, .0012) for dx in (-.011, -.006, 0, .006, .0115)]
        peca(f'parpella{s}', corda(parp, .0016), material('parpella', '#3a2015', .7), vox=.0012, suau=1, cares=300, pes=cap_)
        cel = [cara(s * x, z, .001) for x, z in ((.012, 1.6335), (.021, 1.6375), (.031, 1.6375), (.041, 1.632))]
        peca(f'cella{s}', corda(cel, (.0030, .0028, .0034)), material('cabell', CABELL, .5), vox=.0014, suau=2, cares=400, pes=cap_)
    boca = [cara(x, 1.5515 + abs(x) * .09 + x * .05, .0002) for x in (-.0145, -.008, 0, .008, .0145)]
    peca('boca', corda(boca, (.0026, .0020, .0021)), material('boca', '#8a4a3a', .6), vox=.0012, suau=2, cares=400, pes=cap_)
    # el cabell: estirat enrere, amb la clenxa al mig i dos flocs que emmarquen la cara
    casc = esfera(V(0, .042, 1.654), (.082, .098, .099)); talla(casc, esfera(V(0, -.088, 1.572), (.092, .088, .112)))
    flocs = [casc]
    for s in (1, -1):
        for k in range(6):
            a = k / 5; flocs += tub((s * .004, -.035 + a * .05, 1.741 + a * .006, .0075), (s * (.044 + a * .012), -.030 + a * .055, 1.717, .0085), (s * .074, .004 + a * .06, 1.655, .0085), (s * .05, .105, 1.595 + a * .03, .010), seg=8)
        flocs += tub((s * .046, -.034, 1.708, .0065), (s * .066, -.029, 1.655, .0065), (s * .070, -.020, 1.605, .0048), (s * .068, -.016, 1.573, .0028), seg=8)
    flocs += tub((0, .10, 1.63, .045), (0, .132, 1.60, .034))
    peca('cabell', flocs, material('cabell'), vox=.004, suau=3, cares=5000, arruga=.0016, pes=cap_)
    cami = [V(0, .136, 1.60), V(0, .165, 1.545), V(0, .205, 1.48), V(0, .222, 1.40), V(0, .220, 1.32), V(0, .208, 1.245)]
    # de les espatlles avall, reposa sobre la jaqueta i es mou amb ella (el mateix pes que la roba de sota)
    Bj = bvh(next(o for o, _ in PECES if o.name.startswith('jaqueta')))
    cami[2:] = sobre(Bj, cami[2:], V(0, -1, 0), .013)
    for i, (a, b) in enumerate(zip(cami, cami[1:])):     # la trena, per trams: cada un amb el seu pes
        t = []
        for k in range(4):
            f = k / 4; c = a.lerp(b, f); n = i * 4 + k; g = .0245 * (1 - .45 * n / 19); d = 1 if n % 2 else -1
            t.append(esfera(c + V(d * g * .45, 0, 0), (g, g * .85, g * 1.35), rot=(0, d * .5, 0)))
        peca(f'trena{i}', t, material('cabell'), vox=.0035, suau=2, cares=700, pes=[cap_, {'Bip01 Head': .6, 'Bip01 Spine2': .4}, None, None, None][i])
    f = cami[-1]; peca('goma', [esfera(f + V(0, 0, -.010), (.0145, .0145, .008))], material('goma', '#c9563a', .7), vox=.0025, suau=1, cares=200)
    peca('cua', tub((f.x, f.y, f.z - .016, .013), (f.x, f.y + .002, f.z - .045, .015), (f.x, f.y, f.z - .073, .004)), material('cabell'), vox=.0035, suau=2, cares=300)


def cap(M):
    """El cap, esculpit sobre les fites de la referència (els ulls de l'esquelet)."""
    E = [M.p('LEye'), M.p('REye')]
    cap_ = {'Bip01 Head': 1}
    sys.path.insert(0, AQUI); import cara as C
    pell, ulls, pestanyes, celles = C.fes([tuple(e) for e in E], PELL)
    PECES.append((pell, cap_)); pell.data.materials.append(material('pell', PELL, .5))
    for u in ulls:
        u.data.materials.append(material('ull', '#ffffff', .12)); PECES.append((u, cap_))
    for k, pts in enumerate(pestanyes):
        peca(f'pestanyes{k}', tub(*[(q.x, q.y, q.z, .0009 + .0006 * i / len(pts)) for i, q in enumerate(pts)], seg=3), material('pestanyes', '#140c08', .6), vox=.0009, suau=1, cares=500, pes=cap_)
    for k, pts in enumerate(celles):
        peca(f'cella{k}', tub(*[(q.x, q.y, q.z, r) for q, r in pts], seg=4), material('cabell', CABELL, .6), vox=.0012, suau=1, cares=500, pes=cap_)
    peca('orelles', [esfera(V(s * .073, .03, 1.6), (.008, .018, .028), rot=(0, s * .25, 0)) for s in (1, -1)], material('pell'), vox=.0025, suau=3, cares=1200, pes=cap_)
    peca('coll', tub((0, .045, 1.43, .05), (0, .036, 1.53, .046)), material('pell'), vox=.004, suau=3, cares=1200)
    # El cabell: una mitja melena fins a la mandíbula, de flocs, i un serrell de costat
    casc = esfera(V(0, .041, 1.652), (.081, .1, .098))
    talla(casc, esfera(V(0, -.105, 1.57), (.084, .085, .098)))
    flocs = [casc]
    for k in range(17):
        a = math.radians(-112 + 224 * k / 16)          # 0 = darrere
        x, y = math.sin(a), math.cos(a)
        r0 = V(x * .078, .04 + y * .096, 1.665); r1 = V(x * .087, .045 + y * .1, 1.585); r2 = V(x * .088, .05 + y * .085, 1.515 + .01 * abs(x))
        flocs += tub((*r0, .017), (*r1, .02), (*r2, .011), seg=7)
    def front(x, z, off):   # el punt de davant del casc a (x, z), una mica enfora
        k = 1 - (x / .081) ** 2 - ((z - 1.652) / .098) ** 2
        return V(x, .041 - .1 * math.sqrt(max(k, 0)) - off, z)
    for k in range(9):      # el serrell: de la ratlla (a la dreta) cap a l'esquerra, fins a la cella
        x0, z0 = -.036 + k * .0058, 1.742 - k * .004
        cami = [front(min(.068, x0 + .075 * t * t + .02 * t), z0 - .058 * t - .034 * t * t, .006 + .005 * math.sin(math.pi * t)) for t in [i / 9 for i in range(10)]]
        flocs += tub(*[(q.x, q.y, q.z, (.0088 - .0003 * k) * (1 - .55 * (i / 9) ** 2)) for i, q in enumerate(cami)])
    for k in range(14):     # flocs per damunt, de la coroneta cap enrere i als costats
        a = math.radians(-120 + 240 * k / 13); x, y = math.sin(a), math.cos(a)
        cami = [V(-.02 + x * .075 * t, .03 + y * .095 * t, 0) for t in [i / 6 for i in range(7)]]
        cami = [V(q.x, q.y, 1.652 + .098 * math.sqrt(max(0, 1 - (q.x / .081) ** 2 - ((q.y - .041) / .1) ** 2)) + .002) for q in cami]
        flocs += tub(*[(q.x, q.y, q.z, .011 - .006 * i / 6) for i, q in enumerate(cami)])
    peca('cabell', flocs, material('cabell', CABELL, .5), vox=.004, suau=3, cares=5000, arruga=.002, pes={'Bip01 Head': 1})
    return bvh(PECES[-1][0])


def fes(M):
    p = M.p
    X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
    # ── Cames: pantalons i botes
    pant = []
    for c in 'LR':
        cu = M.seccions([f'{c} Thigh'], p(f'{c} Thigh'), p(f'{c} Calf'), n=8, s0=-.05, s1=1.02)
        ca = M.seccions([f'{c} Calf'], p(f'{c} Calf'), p(f'{c} Foot'), n=8, s0=0, s1=.62)
        pant.append(loft('cama' + c, infla(cu, .016, 1.05, 1.05) + infla(ca, .02, 1.1, 1.1)))
    mal = M.seccions(['Pelvis', 'Spine'], p('Pelvis') + V(0, 0, -.13), p('Spine1'), n=6, s0=0, s1=.6)
    pant.append(loft('malucs', infla(mal, .016)))
    pantalons = peca('pantalons', pant, material('pantalo', PANTALO, .92), vox=.007, suau=4, cares=3800, arruga=.004)
    for c in 'LR': bota(M, c)
    # ── Jaqueta curta, amb coll alt, punys i vora
    tors = M.seccions(['Pelvis', 'Spine', 'Spine1', 'Spine2'], p('Pelvis') + V(0, 0, -.07), p('Neck') + V(0, 0, .0), n=10, pct=.03)
    jaq = infla(tors, .016, .97, 1.02)
    for i, g in ((0, .03), (1, .016), (2, .006)): jaq[i] = (*jaq[i][:3], jaq[i][3] + g, jaq[i][4] + g)   # el baix, obert
    cos = [loft('tors', jaq)]
    punys = []
    for c in 'LR':
        bra = M.seccions([f'{c} UpperArm'], p(f'{c} UpperArm'), p(f'{c} Forearm'), n=7, s0=-.05, s1=1.0, costat=Y)
        av = M.seccions([f'{c} Forearm'], p(f'{c} Forearm'), p(f'{c} Hand'), n=7, s0=0, s1=.84, costat=Y)
        cos.append(loft('maniga' + c, infla(bra, .018) + infla(av, .016)))
        cos.append(esfera(p(f'{c} UpperArm') + V(0, .008, .012), (.058, .062, .055)))
        a, b = av[-1][0], av[-1][0] + (p(f'{c} Hand') - p(f'{c} Forearm')).normalized() * .03
        punys.append(loft('puny' + c, [(a, *av[-1][1:3], av[-1][3] + .024, av[-1][4] + .024), (b, *av[-1][1:3], av[-1][3] + .022, av[-1][4] + .022)]))
    jaqueta = peca('jaqueta', cos, material('jaqueta', JAQUETA, .5 if IRI else .72), vox=.0065, suau=4, cares=6500, arruga=.0022 if IRI else .004)
    vz = jaq[0][0].z
    punys.append(loft('vora', [(jaq[0][0] + V(0, 0, dz), jaq[0][1], jaq[0][2], jaq[0][3] + .014, jaq[0][4] + .014) for dz in (0, .04)]))
    peca('punys', punys, material('jaquetafosc', JAQFOSC, .8), vox=.005, suau=2, cares=1400)
    B = bvh(jaqueta)
    # tapeta de la cremallera i butxaques de pit
    t = sobre(B, [V(.012, 0, z) for z in [vz + .02 + k * .02 for k in range(30)] if z < p('Neck').z - .02], Y, .002)
    peca('tapeta', corda(t, (.009, .004, .009)), material('jaquetafosc'), vox=.003, suau=2, cares=600)
    for s in (1, -1):
        q = sobre(B, [V(s * .075, 0, 1.31)], Y, .0)[0]
        peca(f'butxaca{s}', [esfera(q + V(0, -.004, dz), (.036, .007, .009)) for dz in (-.01, 0, .01)] + [esfera(q + V(0, -.006, .018), (.039, .006, .008))], material('jaquetafosc'), vox=.003, suau=2, cares=500)
    # ── Mocador gruixut al coll: un anell damunt del coll alt i un nus de costat amb dues puntes
    n = p('Neck'); anell = []
    for k in range(28):
        a = 2 * math.pi * k / 28
        anell.append(esfera(n + V(math.cos(a) * .086, math.sin(a) * .084 - .004, -.004 + .016 * math.sin(a)), (.034, .034, .032)))
    nus = V(.05, -.075, n.z - .04)
    puntes = [sobre(B, [nus + V(dx * k / 5, 0, -k * .025) for k in range(6)], Y, .012) for dx in (.02, -.012)]
    moc = anell + ([] if IRI else [esfera(nus, (.03, .024, .028))])
    for pu, r in zip([] if IRI else puntes, (.024, .02)):
        moc += corda(pu, (r, .009, r))
    peca('mocador', moc, material('mocador', MOCADOR, .95), vox=.005, suau=3, cares=2600, arruga=.003)
    if not IRI:
        # ── Bossa de cuir al maluc dret i la corretja creuada des de l'espatlla esquerra
        bpy.ops.mesh.primitive_cube_add(location=(-.168, -.005, .87)); bo = bpy.context.object; bo.scale = (.03, .1, .085)
        bpy.ops.object.transform_apply(scale=True); m = bo.modifiers.new('bv', 'BEVEL'); m.width = .022; m.segments = 4
        bpy.ops.object.modifier_apply(modifier='bv')
        bpy.ops.mesh.primitive_cube_add(location=(-.2, -.005, .918)); ta = bpy.context.object; ta.scale = (.006, .104, .05)
        bpy.ops.object.transform_apply(scale=True); m = ta.modifiers.new('bv', 'BEVEL'); m.width = .005; m.segments = 2; bpy.ops.object.modifier_apply(modifier='bv')
        peca('bossa', [bo, ta], material('cuir', CUIR, .55), vox=.004, suau=2, cares=1200)
        peca('sivella', [esfera(V(-.207, -.005, .895), (.004, .012, .011))], material('llauto', LLAUTO, .35, brillo=.6), remesh=False, suau=0)
        e0 = V(.115, .03, n.z - .01); fi = V(-.165, -.005, .96)
        davant = sobre(B, [e0.lerp(fi, k / 16) for k in range(1, 16)], Y, .005)
        darrere = sobre(B, [e0.lerp(fi + V(0, .02, 0), k / 16) for k in range(1, 16)], -Y, .005)
        dalt = sobre(B, [e0 + V(0, dy, 0) for dy in (-.04, -.02, 0, .02, .04, .06)], -Z, .005)
        cor = corda(davant, (.016, .006, .016)) + corda(darrere, (.016, .006, .016)) + corda(dalt, (.016, .016, .005))
        peca('corretja', cor, material('cuir'), vox=.0035, suau=2, cares=1400)
    else:
        for x, z, c, r in ((.078, 1.345, '#c9a23a', .019), (.074, 1.30, '#3f7f8c', .016)):
            q = sobre(B, [V(x, 0, z)], Y, .001)[0]
            peca(f'pegat{z}', [esfera(q, (r, .0035, r * .86))], material('pegat' + c, c, .85), vox=.002, suau=1, cares=300)
    # ── Guants i dits, sobre els ossos dels dits
    for c in 'LR':
        h = p(f'{c} Hand'); m = [esfera(h.lerp(p(f'{c} Finger2'), .55), (.021, .04, .043))]
        for d in range(5):
            ch = [p(f'{c} Finger{d}{k}') for k in ('', '1', '2')]
            fi = ch[-1] + (ch[-1] - ch[-2]) * .9
            r = .0085 if d else .0095
            m += tub((*(h.lerp(ch[0], .4)), r * 1.2), (*ch[0], r), (*ch[1], r * .95), (*ch[2], r * .9), (*fi, r * .8), seg=4)
        peca('guant' + c, m, material('guant', GUANT, .75), vox=.004, suau=2, cares=1600)
    if IRI: return cap_iri(M)
    # ── El cap i les ulleres d'aviador, damunt del cabell
    Bc = cap(M)
    for s in (1, -1):
        cc = sobre(Bc, [V(s * .034, 0, 1.703)], Y, .006)[0]
        bpy.ops.mesh.primitive_torus_add(major_radius=.019, minor_radius=.0055, location=cc, rotation=(math.radians(62), 0, s * .25))
        peca(f'ullera{s}', [bpy.context.object], material('llauto', LLAUTO, .35, brillo=.6), vox=.0025, suau=1, cares=900, pes={'Bip01 Head': 1})
        peca(f'vidre{s}', [esfera(cc + V(0, .001, -.001), (.016, .006, .015), rot=(math.radians(-28), 0, s * .25))], material('vidre', '#4d6f6a', .06), remesh=False, suau=0, pes={'Bip01 Head': 1})
    cinta = sobre(Bc, [V(.0, .04, 1.66) + V(math.cos(a) * .2, math.sin(a) * .2, .045 * -math.sin(a)) for a in [k * math.pi / 22 for k in range(44)]],
                  [V(-math.cos(a), -math.sin(a), .2 * math.sin(a)) for a in [k * math.pi / 22 for k in range(44)]], .003)
    peca('cinta', corda(cinta + cinta[:1], (.0045, .0045, .0065)), material('cinta', '#5e4330', .7), vox=.0025, suau=1, cares=900, pes={'Bip01 Head': 1})


# ─── Pesos, esquelet, animacions ───────────────────────────────────────────────

def pesa(arm, ref):
    for o, pes in PECES:
        o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted()
        if pes:
            for n, w in pes.items():
                o.vertex_groups.new(name=n).add(list(range(len(o.data.vertices))), w, 'REPLACE')
        else:
            for g in ref.vertex_groups: o.vertex_groups.new(name=g.name)
            m = o.modifiers.new('dt', 'DATA_TRANSFER'); m.object = ref; m.use_vert_data = True
            m.data_types_verts = {'VGROUP_WEIGHTS'}; m.vert_mapping = 'POLYINTERP_NEAREST'
            m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='dt')
            # els ossos de la cara, al cap
            cap = o.vertex_groups['Bip01 Head']
            for g in list(o.vertex_groups):
                if g.name in COS: continue
                for v in o.data.vertices:
                    for e in v.groups:
                        if e.group == g.index and e.weight > 0: cap.add([v.index], e.weight, 'ADD')
                o.vertex_groups.remove(g)
            bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
        # ombra suau cuita al color de vèrtex: més fosc el que mira avall i els plecs
        m = o.data.materials[0]; c = lin(m['hex'])
        o.data.materials[0] = classe(m['rug'], m['brillo'])
        propis = o.get('vc')
        if propis:
            ao = o.data.color_attributes['Color']; prev = [tuple(ao.data[i].color) for i in range(len(o.data.vertices))]
        else:
            ao = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for v in o.data.vertices:
            k = .78 + .22 * max(0, min(1, .55 + .45 * v.normal.z))
            k *= .9 + .1 * min(1, abs(noise.noise(v.co * 40)) * 2 + .3)
            cc = prev[v.index] if propis else c
            ao.data[v.index].color = (cc[0] * k, cc[1] * k, cc[2] * k, 1)
        mo = o.modifiers.new('a', 'ARMATURE'); mo.object = arm
    bpy.data.objects.remove(ref, do_unlink=True)
    cos = uneix([o for o, _ in PECES]); cos.name = 'bruna_cos'
    PECES[:] = [(cos, None)]
    # treu els ossos de la cara (els pesos ja són al cap)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for e in list(arm.data.edit_bones):
        if e.name not in COS: arm.data.edit_bones.remove(e)
    bpy.ops.object.mode_set(mode='OBJECT')


def fcurves(a):
    if hasattr(a, 'fcurves') and len(a.fcurves): return list(a.fcurves), a.fcurves
    out = []
    for l in a.layers:
        for s in l.strips:
            for cb in s.channelbags: out += [(fc, cb.fcurves) for fc in cb.fcurves]
    return out


INFO = {}


def animacions(arm):
    """Passa cada animació de Rocketbox a l'esquelet de la Bruna. Els fitxers d'animació tenen l'esquelet en repòs en
    T, i la Bruna, en A: no es poden copiar les corbes. Per a cada fotograma, cada os de la Bruna pren l'orientació
    (a l'espai de l'esquelet) que té el mateix os a l'animació; la posició li ve de la cadena. La pelvis, a més,
    pren l'alçada real (al fitxer, la duu l'objecte) i el balanceig, però no l'avanç: les animacions van en el lloc."""
    sc = bpy.context.scene; sc.render.fps = 30
    arm.animation_data_create()
    ossos = []
    pend = [b for b in arm.data.bones if b.name in COS and b.name != 'Bip01']
    while pend:
        for b in list(pend):
            if b.parent is None or b.parent.name in [o.name for o in ossos] or b.parent.name not in COS:
                ossos.append(b); pend.remove(b)
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    Wi = arm.matrix_world.inverted()
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    ZERO = Quaternion((0, 0, 1), math.radians(90))                        # (els objectes de Rocketbox són girats -90° quan està dreta)
    for nom, (fitxer, rang) in ANIMS.items():
        abans = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=os.path.join(CACHE, 'anim', fitxer + '.fbx'))
        sc.render.fps = 30
        nous = set(bpy.data.objects) - abans
        aa = next(o for o in nous if o.type == 'ARMATURE')
        f0, f1 = (int(x) for x in (rang or aa.animation_data.action.frame_range))
        act = bpy.data.actions.new(nom); act.use_fake_user = True
        arm.animation_data.action = act
        mesura = []    # (fotograma, posició de l'objecte, peu esquerre i dret al món)
        for f in range(f0, f1 + 1):
            sc.frame_set(f)
            pe, pd = (aa.matrix_world @ aa.pose.bones[f'Bip01 {c} Foot'].matrix.translation for c in 'LR')
            mesura.append((f, aa.matrix_world.translation.copy(), pe, pd))
            pos = {}; D = ZERO @ aa.matrix_world.to_quaternion()      # la inclinació i el balanceig dels malucs són a l'objecte, no als ossos
            for b in ossos:
                n = b.name; pa = aa.pose.bones[n]
                R = D @ pa.matrix.to_quaternion()
                if b.parent is None or b.parent.name not in pos:
                    w = aa.matrix_world @ pa.matrix.translation            # al món, amb l'objecte
                    t = D @ pa.matrix.translation                       # a l'esquelet de l'animació
                    t.z = (Wi @ Vector((0, 0, w.z))).z                    # alçada: la del món
                    base = rest[n]
                else:
                    base = pos[b.parent.name] @ rest[b.parent.name].inverted() @ rest[n]
                    t = base.translation
                M = Matrix.LocRotScale(t, R, Vector((1, 1, 1)))
                pos[n] = M
                basis = base.inverted() @ M
                pb = arm.pose.bones[n]
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=f - f0 + 1, group=n)
                if b.parent is None or b.parent.name not in COS:
                    pb.location = basis.translation
                    pb.keyframe_insert('location', frame=f - f0 + 1, group=n)
        for o in nous:
            if o.type == 'ARMATURE' and o.animation_data and o.animation_data.action: bpy.data.actions.remove(o.animation_data.action)
            bpy.data.objects.remove(o, do_unlink=True)
        # per al joc: la velocitat natural, en quina fase el peu esquerre va més endavant i quan vola
        k = ALCADA / 1.72; dur = (f1 - f0) / 30
        avanç = mesura[-1][1] - mesura[0][1]; avanç.z = 0; endavant = avanç.normalized() if avanç.length > .05 else Vector((0, -1, 0))
        esq = max(mesura, key=lambda m: (m[2] - m[3]).dot(endavant))
        vol = max(mesura, key=lambda m: min(m[2].z, m[3].z))
        INFO[nom] = {'velocitat': round(avanç.length / dur * k, 3), 'durada': round(dur, 3),
                     'esquerre': round((esq[0] - f0) / (f1 - f0), 3), 'vol': round((vol[0] - f0) / 30, 3)}
        tr = arm.animation_data.nla_tracks.new(); tr.name = nom
        tr.strips.new(nom, 1, act)
        arm.animation_data.action = None
        print('anim', nom, f1 - f0 + 1, 'fotogrames')
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)


def escala(arm):
    k = ALCADA / 1.72
    arm.scale = arm.scale * k; arm.location = arm.location * k


# ─── Render de control ─────────────────────────────────────────────────────────

def render(arm, on):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 64; s.cycles.use_denoising = True
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = True
    s.cycles.device = 'GPU'; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    for n in s.world.node_tree.nodes:
        if n.type == 'BACKGROUND': n.inputs[0].default_value = (.32, .27, .36, 1); n.inputs[1].default_value = .6
    for loc, e, c in (((-2, -2.5, 3), 260, (1, .9, .75)), ((2.5, 1.5, 2), 160, (.6, .7, 1)), ((0, -3, .8), 30, (1, 1, 1))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = 1.2; l.color = c; o = bpy.data.objects.new('l', l); o.location = loc; s.collection.objects.link(o)
        o.rotation_euler = (Vector((0, 0, .9)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    terra = bpy.data.meshes.new('t'); terra.from_pydata([(-5, -5, 0), (5, -5, 0), (5, 5, 0), (-5, 5, 0)], [], [(0, 1, 2, 3)])
    t = bpy.data.objects.new('t', terra); s.collection.objects.link(t); t.data.materials.append(material('terra', '#6f6a5a', .9))
    pose = next((a for a in ARGS if a.startswith('--pose=')), None)
    for x in arm.animation_data.nla_tracks: x.mute = True
    arm.data.pose_position = 'POSE' if pose else 'REST'
    if pose:
        nom, f = pose[7:].split(':'); tr = arm.animation_data.nla_tracks
        for x in tr: x.mute = x.name != nom
        s.frame_set(int(f))
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co
    vistes = [(0, 3.4, .85, 50, 'davant'), (40, 3.4, .85, 50, 'tres-quarts'), (90, 3.4, .85, 50, 'perfil'), (180, 3.4, .85, 50, 'darrere'), (25, .9, 1.53, 50, 'cara'), (0, .62, 1.515, 50, 'cara-davant'), (70, .62, 1.515, 50, 'cara-perfil'), (15, .32, 1.515, 50, 'cara-ulls'), (35, 3.6, 2.25, 50, 'joc')]
    for a, dist, z, lens, n in vistes:
        cam.lens = lens * (1.6 if n.startswith('cara') else 1)
        s.render.resolution_x, s.render.resolution_y = (700, 700) if n.startswith('cara') or n == 'joc' else (560, 900)
        r = math.radians(a); co.location = (-math.sin(r) * dist, -math.cos(r) * dist, z)
        co.rotation_euler = (math.radians(90) - (math.atan2(z - 1.0, dist) if n == 'joc' else 0), 0, -r)
        s.render.filepath = os.path.join(on, f'{QUI}-{n}.png'); bpy.ops.render.render(write_still=True)


def main():
    arm, ref = importa_referencia()
    ref.modifiers.clear()
    animacions(arm)
    M = Mides(arm, ref)
    fes(M)
    pesa(arm, ref)
    escala(arm)
    tris = sum(len(o.data.polygons) for o, _ in PECES)
    print('BRUNA peces', len(PECES), 'cares', tris, 'materials', len(MATS))
    if '--render' in ARGS: return render(arm, ARGS[ARGS.index('--render') + 1])
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    import json
    json.dump(INFO, open(os.path.join(OUT, QUI + '.json'), 'w'), indent=1)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, QUI + '.glb'), export_format='GLB', export_animation_mode='NLA_TRACKS',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_skins=True, export_yup=True,
                              export_def_bones=False, export_optimize_animation_size=True)


main()
