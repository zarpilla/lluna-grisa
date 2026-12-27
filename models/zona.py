"""
El que comparteixen les zones soltes de la vall (nau.py, presa.py): els materials, posar una peça al seu lloc i el bake, amb la mateixa
llum que el carrer (carrer.py): color, normal, rugositat, `_l` (cel i rebots) i `_d` (la versió dibuixada). Surt a public/<nom>/.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuina as C
import carrer as K
import textos
from cuina import G, M, P, S

ARGS, RAPID = C.ARGS, C.RAPID
EIX = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # de three (y amunt) a Blender


def posa(objs, m):
    """Aplica una matriu de three a unes peces ja fetes. Desa abans on era cada punt (atribut `loc`), per als materials."""
    q = EIX @ m @ EIX.inverted()
    for o in objs: recorda(o); o.data.transform(q); o.data.update()


def recorda(o):
    if 'loc' in o.data.attributes: return
    co = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', co); o.data.attributes.new('loc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', co)


def loc(g):
    a = g.n('ShaderNodeAttribute', attribute_name='loc'); return g.xyz(a.outputs['Vector'])


def recta(objs, gir=(0, 0, 0), a=(0, 0, 0), pivot=(0, 0, 0)):
    """Mou unes peces sense desar-ne el lloc: gir (x, y, z) com a three, al voltant de `pivot`."""
    from mathutils import Euler
    m = Matrix.Translation(Vector(pivot) + Vector(a)) @ Euler(gir, 'XYZ').to_matrix().to_4x4() @ Matrix.Translation(-Vector(pivot)); q = EIX @ m @ EIX.inverted()
    for o in objs: o.data.transform(q); o.data.update()


def talla(o, eines):
    """Buida `o` amb unes peces tancades; les parets noves són del material de l'eina."""
    for e in eines:
        for q in e.data.materials:
            if q.name not in [x.name for x in o.data.materials]: o.data.materials.append(q)
        m = o.modifiers.new('talla', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = e; m.material_mode = 'TRANSFER'
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        o.modifiers.move(o.modifiers.find('talla'), 0); bpy.ops.object.modifier_apply(modifier='talla'); bpy.data.objects.remove(e)


def imatges(vistes, sol=3.1):
    """--render carpeta [--nomes vista]: imatges de control amb Cycles. vistes: {nom: (des d'on, cap on, angle)}"""
    C.mon(1); so = C.sol(); so.data.energy = sol; C.cycles(24 if RAPID else 96); S.view_settings.exposure = .1; S.world.node_tree.nodes['Background'].inputs[1].default_value = .8
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_end = 2000; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; S.render.resolution_x, S.render.resolution_y = 1280, 720
    for nom, (a, q, f) in vistes.items():
        if '--nomes' in ARGS and nom not in ARGS[ARGS.index('--nomes') + 1].split(','): continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


def ajunta(parts):
    """Unes quantes malles que es mouen per separat, ajuntades per desplegar-les i coure-les (si es couen una darrere l'altra, el marge de cada
    una trepitja les anteriors). `cou` les torna a separar en exportar. parts: {nom: objectes}"""
    for i, k in enumerate(parts): parts[k] = o = C.uneix(parts[k], k); o.data.attributes.new('part', 'INT', 'FACE').data.foreach_set('value', [i] * len(o.data.polygons))
    noms = list(parts); tot = C.uneix(list(parts.values()), 'tot'); tot['parts'] = ','.join(noms); return tot


def separa(tot):
    surt = []
    for i, k in enumerate(tot['parts'].split(',')):
        o = tot.copy(); o.data = tot.data.copy(); S.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); l = bm.faces.layers.int['part']
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[l] != i], context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.attributes.remove(o.data.attributes['part']); del o['parts']; surt.append(o)
    noms = tot['parts'].split(','); bpy.data.objects.remove(tot)
    for o, k in zip(surt, noms): o.name = o.data.name = k
    return surt


def cou(nom, atles, mats, sense=(), marge=.0009, llums={}, sagna=None):
    """atles: {nom: (objectes units, mida, uv pròpies o None)}; sense: els que només s'exporten (els vidres). llums: {nom: (mostres, guany)}. Les malles han de portar ja el nom.
    sagna: píxels que cada objecte vessa fora dels seus trossos (si en són més que el marge entre trossos, tenyeix els altres objectes de l'atles)."""
    if sagna: C.SAGNA = sagna
    C.OUT = K.OUT = os.path.join(C.AQUI, '..', 'public', nom); os.makedirs(C.OUT, exist_ok=True)
    textos.a_atles({n: objs for n, (objs, _, _) in atles.items()}); textos.nomes()
    for n, (objs, _, uv) in atles.items():
        if uv is None: C.desplega(objs, marge); continue
        for o in objs:
            l = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = l
            for q in o.data.loops: l.data[q.index].uv = uv(o.data.vertices[q.vertex_index].co)
    for o in sense: o.hide_render = True
    so = C.sol(); so.hide_render = True
    for n, (objs, d, _) in atles.items():
        d = d // 4 if RAPID else d; C.cycles(16); C.desa(C.cuina_(objs, n, d, 'EMIT', 'color'), n + '.webp', 88)
        C.desa(C.cuina_(objs, n + '_n', d // 2, 'NORMAL', colorspace='Non-Color', normal_space='TANGENT'), n + '_n.webp', 88); C.desa(C.cuina_(objs, n + '_r', d // 4, 'EMIT', 'rug', 'Non-Color'), n + '_r.webp', 88)
        K.llum(objs, n + '_l', d // 2, so, *llums.get(n, ()))
    abans = {m: k for k, m in M.items()}; K.DIBUIX = True; C.estil_dibuix(); mats()
    for o in S.objects:
        for q in (o.material_slots if o.type == 'MESH' else ()): q.material = M[abans[q.material]]
    C.cycles(4)
    for n, (objs, d, _) in atles.items(): C.desa(C.cuina_(objs, n + '_d', (d // 4 if RAPID else d) // 2, 'EMIT', 'color'), n + '_d.webp', 90)
    nu = bpy.data.materials.new('nu'); tots = [p for objs, _, _ in atles.values() for o in objs for p in (separa(o) if 'parts' in o else [o])] + list(sense)
    bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        o.hide_render = False; o.data.materials.clear(); o.data.materials.append(nu); o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
        if 'loc' in o.data.attributes: o.data.attributes.remove(o.data.attributes['loc'])
    bpy.ops.export_scene.gltf(filepath=os.path.join(C.OUT, nom + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print(nom.upper(), 'cares', {o.name: len(o.data.polygons) for o in tots}, flush=True)
