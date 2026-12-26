"""
El vestit de l'Iri, deixat a terra al costat de la Llavor quan se'l treu (src/gris/lloc.ts, 1628): la roba plegada, i les peces rígides tal com les porta posades:
es treuen de public/models/iri-real.glb, amb les seves textures (public/iri/v_*.webp).
Si iri-real.glb ja està comprimit, primer: node eines/comprimeix.mjs --desfes models/iri-real

    blender -b -P models/vestit.py -- --render carpeta [--rapid]
    blender -b -P models/vestit.py                                      public/vestit: plegat (la roba, amb textures pròpies), equip, casc i visera

L'origen és a terra, al mig de la roba; el casc té l'origen a sota, a terra (al joc és un objecte a part: se l'endú sol).
"""
import math, os, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import V, R, GB
from cuina import G, M, S, obj
from metall import cou_oclusio, T

ROBA = []


def mats():
    g = G('roba'); n1, n2 = g.soroll(3, 6), g.soroll(16, 6, .7); col = g.mes(g.rampa(n1, .3, .7), '#a87c46', '#c0935a'); col = g.mes(g.op('MULTIPLY', g.rampa(n2, .55, .8), .3), col, '#d0ab74')
    col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(2, 6, .7), .58, .75), .45), col, '#7d6040')
    M['roba'] = g.fi(col, .85, g.soroll(90, 6, .7), .0015, 0, pols=.25, brut=.75)
    g = G('gris'); n = g.soroll(9, 6); M['gris'] = g.fi(g.mes(g.rampa(n, .3, .7), '#4a4744', '#5d5955'), .8, g.soroll(70, 4), .001, 0, pols=.25, brut=.6)


def capa(cx, cz, w, d, y0, h, gir, llavor, plecs=2):
    """Una capa de roba plegada: una llesca tova, amb els plecs marcats pels costats, arrugues a sobre i les cantonades ensorrades."""
    bm = bmesh.new(); nx, nz, ny = 64, 48, 10
    # una caixa subdividida, sense la cara de sota
    def p(a, b_, c):                                                    # a, b_: -1..1 a dalt; c: 0..1 d'alçada
        r = h * .5; s = Vector((llavor * 7.3, llavor * 3.1, 0)); q = Vector((a * w * 3, b_ * d * 3, c)); vora = max(abs(a), abs(b_)); cant = max(0, abs(a) + abs(b_) - 1.35) / .65
        ins = r * (1 - math.sqrt(max(0, 1 - (2 * c - 1) ** 2))) * .9 + .007 * (1 - abs(math.sin(math.pi * plecs * c))) ** 3 * (.6 + noise.noise(q * 1.7 + s))
        bony = .016 * noise.noise(q * .8 + s) + .007 * noise.noise(Vector((q.x * 2.5 + q.y, q.y * .7, 0)) * 1.6 + s) + .0035 * noise.noise(q * 6 + s); solc = .006 * max(0, 1 - abs(noise.noise(Vector((q.x * .5 - q.y * .9, q.x * .25, 3)) * 1.5 + s)) * 9)
        x = a * (w / 2 - ins * (abs(a) if vora == abs(a) else .3)) + .008 * noise.noise(q * 1.3 + s + Vector((9, 0, 0))) * abs(a); z = b_ * (d / 2 - ins * (abs(b_) if vora == abs(b_) else .3)) + .008 * noise.noise(q * 1.3 + s + Vector((0, 9, 0))) * abs(b_)
        x *= 1 - .09 * cant; z *= 1 - .11 * cant
        y = y0 + h * c + (bony - solc) * c - .028 * cant * c; return Vector((x, y, z))
    vs = {}
    def vert(i, j, k):
        t = (i, j, k)
        if t not in vs: vs[t] = bm.verts.new(p(2 * i / nx - 1, 2 * j / nz - 1, k / ny))
        return vs[t]
    for i in range(nx):
        for j in range(nz): bm.faces.new((vert(i, j, ny), vert(i, j + 1, ny), vert(i + 1, j + 1, ny), vert(i + 1, j, ny)))
        for k in range(ny):
            bm.faces.new((vert(i, 0, k), vert(i, 0, k + 1), vert(i + 1, 0, k + 1), vert(i + 1, 0, k))); bm.faces.new((vert(i, nz, k), vert(i + 1, nz, k), vert(i + 1, nz, k + 1), vert(i, nz, k + 1)))
    for j in range(nz):
        for k in range(ny): bm.faces.new((vert(0, j, k), vert(0, j + 1, k), vert(0, j + 1, k + 1), vert(0, j, k + 1))); bm.faces.new((vert(nx, j, k), vert(nx, j, k + 1), vert(nx, j + 1, k + 1), vert(nx, j + 1, k)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ T(cx, 0, cz) @ R(gir, 'y')); return obj('capa', bm, 'roba', True, ROBA)


def maniga(punts, amples, gruix, mat, llavor):
    """Una màniga aplanada que segueix uns punts, amb arrugues de través."""
    n, m = 60, 28; bm = bmesh.new(); files = []; P_ = [V(q) for q in punts]
    def cami(t):
        t *= len(P_) - 1; i = min(int(t), len(P_) - 2); f = t - i; a, b_, c, d = P_[max(0, i - 1)], P_[i], P_[i + 1], P_[min(len(P_) - 1, i + 2)]
        return .5 * ((2 * b_) + (c - a) * f + (2 * a - 5 * b_ + 4 * c - d) * f * f + (3 * b_ - a - 3 * c + d) * f ** 3)
    for i in range(n + 1):
        t = i / n; c = cami(t); d = (cami(min(1, t + .01)) - cami(max(0, t - .01))).normalized(); l = d.cross(V((0, 1, 0))).normalized(); u = l.cross(d); w = amples[0] + (amples[1] - amples[0]) * t; tanca = min(1, min(t, 1 - t) * 25 + .55)
        files.append([bm.verts.new(c + l * math.cos(a) * w / 2 * tanca + u * (math.copysign(abs(math.sin(a)) ** .7, math.sin(a)) * gruix / 2 * tanca + (.006 * noise.noise(Vector((t * 14, math.cos(a) * 1.5, llavor))) + .004 * noise.noise(Vector((t * 34, math.cos(a) * 2, llavor)))) * (math.sin(a) > -.1))) for a in [math.tau * k / m for k in range(m)]])
    for A, B in zip(files, files[1:]):
        for k in range(m): bm.faces.new((A[k], A[(k + 1) % m], B[(k + 1) % m], B[k]))
    for f in (files[0], files[-1][::-1]): bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); return obj('maniga', bm, mat, True, ROBA)


def roba():
    capa(0, 0, .62, .46, 0, .075, .0, 1, 2); capa(.012, .006, .59, .43, .066, .07, .05, 2, 2); capa(-.008, -.004, .56, .41, .128, .062, -.04, 3, 2)
    y = .196; maniga([(-.2, y, -.17), (-.1, y + .01, -.09), (.05, y + .012, .03), (.17, y + .006, .13)], (.15, .11), .035, 'roba', 4); maniga([(.2, y, -.16), (.1, y + .016, -.08), (-.05, y + .032, .04), (-.16, y + .01, .13)], (.15, .11), .035, 'roba', 5)


def equip():
    """Les peces rígides del vestit de l'Iri, separades per trossos i posades a terra (coordenades de Blender: la cara mira a -y)."""
    abans = set(S.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(C.AQUI, '..', 'public', 'models', 'iri-real.glb')); nous = [o for o in S.objects if o not in abans]
    vr = next(o for o in nous if o.name.startswith('v_roba')); vv = next(o for o in nous if o.name.startswith('v_visera')); noms = [g.name for g in vr.vertex_groups]
    def quieta(o, fora=None):
        m = bpy.data.meshes.new_from_object(o); w = o.matrix_world.copy(); m.transform(w); return m
    for o in (vr, vv):
        for q in [q for q in o.modifiers]: o.modifiers.remove(q)
    me = quieta(vr); par = list(range(len(me.vertices)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    pos = {}
    for v in me.vertices:
        k = tuple(round(c, 6) for c in v.co); par[f(v.index)] = f(pos.setdefault(k, v.index))
    for e in me.edges: par[f(e.vertices[0])] = f(e.vertices[1])
    grups = {}
    for v in me.vertices: grups.setdefault(f(v.index), []).append(v.index)
    qui = {}
    for k, vs in grups.items():
        co = [me.vertices[i].co for i in vs]; lo, hi = Vector([min(c[a] for c in co) for a in range(3)]), Vector([max(c[a] for c in co) for a in range(3)]); w = {}
        for i in vs:
            for q in vr.data.vertices[i].groups: w[noms[q.group]] = w.get(noms[q.group], 0) + q.weight
        os_ = max(w, key=w.get); mig = (lo + hi) / 2; cost = 'R' if mig.x < 0 else 'L'
        if len(vs) > 9000: continue                                     # la roba
        if os_ == 'Casc': r = 'casc'
        elif hi.z < .32: r = 'bota' + cost
        elif lo.y > .05 and lo.z > .9: r = 'motxilla'
        elif lo.z > 1.29 and hi.z < 1.40 and hi.x - lo.x > .2: r = 'coll'
        elif hi.z < .93 and abs(mig.x) > .28: r = 'guant' + cost
        else: continue
        for i in vs: qui[i] = r
    trossos = {}
    for r in sorted(set(qui.values())):
        bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if qui.get(v.index) != r], context='VERTS'); m = bpy.data.meshes.new(r); bm.to_mesh(m); bm.free(); trossos[r] = m
    trossos['visera'] = quieta(vv)
    def mou(m, mat): m.transform(mat)
    def caixa_(m): return Vector([min(v.co[a] for v in m.vertices) for a in range(3)]), Vector([max(v.co[a] for v in m.vertices) for a in range(3)])
    MT = Matrix.Translation; Rz, Rx, Ry = (lambda a: Matrix.Rotation(a, 4, 'Z')), (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y'))
    # el casc, dret, amb l'origen a sota
    lo, hi = caixa_(trossos['casc']); m = MT((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)); mou(trossos['casc'], m); mou(trossos['visera'], m)
    def posa(r, rot, on, terra=True):                                    # centrat a (x, y) de Blender i recolzat a z
        t = trossos[r]; lo, hi = caixa_(t); mou(t, rot @ MT(-(lo + hi) / 2)); lo, hi = caixa_(t); mou(t, MT((on[0], on[1], on[2] - lo.z)))
    posa('motxilla', Rz(math.pi + .15) @ Rx(-.2), (.04, .36, -.01)); posa('botaL', Rz(.35), (.47, .02, 0)); posa('botaR', Rz(-.1), (.6, -.07, 0))
    posa('coll', Rz(.4) @ Rx(-.06), (-.03, .06, .215)); posa('guantL', Rz(1.9) @ Rx(math.pi / 2) @ Rz(1.35), (.13, -.11, .222)); posa('guantR', Rz(2.35) @ Rx(math.pi / 2) @ Rz(-1.35), (.0, -.125, .23))
    for o in nous: bpy.data.objects.remove(o)
    surt = {}
    for k, rs in {'equip': [r for r in trossos if r not in ('casc', 'visera')], 'casc': ['casc'], 'visera': ['visera']}.items():
        os_ = []
        for r in rs: o = bpy.data.objects.new(r, trossos[r]); S.collection.objects.link(o); os_.append(o)
        o = C.uneix(os_, k) if len(os_) > 1 else os_[0]; o.name = o.data.name = k; o.data.uv_layers[0].name = 'bake'; surt[k] = o
        for a in [a.name for a in o.data.color_attributes]: o.data.color_attributes.remove(o.data.color_attributes[a])
    return surt


def main():
    mats(); roba(); e = equip()
    if '--render' in Z.ARGS:
        m = bpy.data.materials.new('v'); m.use_nodes = True; t = m.node_tree; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(C.AQUI, '..', 'public', 'iri', 'v_color.webp')); u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'bake'; t.links.new(u.outputs[0], i.inputs[0])
        t.links.new(i.outputs[0], next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
        for o in e.values(): o.data.materials.clear(); o.data.materials.append(m)
        for k in ('casc', 'visera'): e[k].data.transform(Matrix.Translation((-.5, -.14, 0)) @ Matrix.Rotation(.6, 4, 'Z'))
        e['visera'].data.materials.clear(); n = bpy.data.materials.new('vis'); n.use_nodes = True; next(x for x in n.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.05, .03, .012, 1); e['visera'].data.materials.append(n)
        Z.imatges({'vestit': ((-.7, 1.1, 1.7), (.02, .12, 0), 34), 'vestit2': ((.9, .7, .95), (0, .15, 0), 40)}); return
    cou_oclusio('vestit', {'plegat': (Z.ajunta({'plegat': ROBA}), 1024)}, sense=list(e.values()))


main()
