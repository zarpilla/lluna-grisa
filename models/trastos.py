"""
Les coses que encara eren formes simples de three (1697, 1699): els marcs de les finestres amb gent, el que hi ha al mig de l'acoblament i dels vestidors de
Nimbus i dels comptadors de Cabal, i la ferralla de la gàbia, de la mànega i de les plataformes de l'hangar.

    blender -b -P models/trastos.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/trastos.py -- --quadres                    public/quadres (el quadre de sirenes, l'endoll i el desguàs)
    blender -b -P models/trastos.py [-- --rapid] [-- --atles nimbus,cabal]          public/trastos (el glb hi surt sempre sencer)

Al joc: src/gris/finestra.ts, cisterna/fondaria.ts, terminal/fondaria.ts, presa/sales.ts, cisterna/sales.ts, terminal/sales.ts i hangar/main.ts. Els marcs, al centre del forat,
amb la paret a z = 0; el que va per terra, al mig i a y = 0; el que penja de la gàbia, al centre del travesser; les reixes, al mig de baix, en el pla z = 0.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, lletra, loft, R, V, GB, ESPAI, obj
from cuina import G, M
from metall import planxa, fulla, contorn, rebló, cou_oclusio, aparta, T, _rodo
from textos import text as txt

C.LLEU = True
MARCS = {'marcMg': (2.3, 1.58), 'marcCap': (1.05, 1.4), 'marcCtl': (3.6, 1.1), 'marcTorn': (1.8, 1.4), 'marcCabina': (3.4, 1.7)}
ATLES = {'finestres': (list(MARCS), 2048), 'nimbus': (['reixaTerra', 'bombones', 'bombonaTerra', 'clauParet', 'manegaRotlle', 'seient', 'carret', 'embornal'], 2048),
         'cabal': (['carro', 'eines'], 1024), 'metall': (['travesser', 'reixaPou', 'reixaPorta', 'reixaPortaP', 'barraLlum', 'voraF', 'voraL', 'palancaBase', 'palanca'], 2048)}
# (1749, 1753, 1760) els quadres elèctrics i el sòcol del desguàs, a part (public/quadres): --quadres només cou aquests, sense tocar els altres
QUADRES = {'sirenes': (['sirenes', 'polsadorV', 'polsadorG', 'endoll'], 2048), 'desguas': (['socol', 'omplir'], 1024)}
P = {}


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.45, esc=1., met=0.):
        g = G(nom); n1, n2 = g.soroll(6 * esc, 6), g.soroll(24 * esc, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.006), .3)), .68, .77); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .0008, met, gasta=gasta, quantgasta=.85, pols=.25, brut=.8)
    def simple(nom, a, b_, rug, met=0., esc=20, brut=.6, gasta=None, pols=.15):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0004, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    def tela(nom, a, b_, esc=9):
        g = G(nom); n = g.soroll(esc, 6); x, y, z = g.xyz(); q = lambda c: g.op('SINE', g.op('MULTIPLY', c, 2200.)); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), .95, g.op('ADD', g.op('MULTIPLY', q(x), q(g.op('ADD', y, z))), n), .0004, pols=.2, brut=.7)
    pintat('marc', '#5a666a', '#69767a', '#5a3a26', '#a2a5a5'); pintat('marcC', '#6a6250', '#7a715d', '#5a3a26', '#a8a49a')
    pintat('bom_g', '#747c7d', '#878f90', '#6a4028', '#a5a8a8'); pintat('bom_b', '#3d5560', '#4b6570', '#6a4028', '#9ba1a3'); pintat('banda_g', '#9a7a30', '#ad8a3a', '#5a3a26', '#a5a8a8'); pintat('banda_c', '#cfc8b4', '#ded7c4', '#5a3a26', '#a5a8a8')
    pintat('vermell', '#94331f', '#ab4029', '#4a2a1c', '#8d8a84'); pintat('ferro', '#474d52', '#555c61', '#5a3a26', '#8f9294', met=.15); pintat('groc', '#a37d24', '#b78e30', '#4a2e1c', '#96948c'); pintat('vora', '#5d6366', '#6c7275', '#5c3c28', '#a3a6a6', esc=.6)
    simple('acer', '#7f8386', '#a0a4a6', .34, .4); simple('fosc', '#25282a', '#33373a', .5, .2); simple('goma', '#191a1b', '#262728', .72); simple('gomab', '#4a4030', '#5a4e3b', .7, esc=9); simple('llauto', '#8f6d30', '#b08a44', .36, .35, 14, .85, '#d0ad66'); simple('pou', '#08090a', '#0c0d0e', .9)
    simple('galva', '#7e8486', '#969c9e', .42, .3, 9, .8, '#b5b8b8'); simple('cartro', '#8a7452', '#a08760', .9, esc=9, pols=.4); simple('paper', '#cfc8b5', '#ded8c8', .85, esc=9)
    g = G('fusta'); x, y, z = g.xyz(); n = g.soroll(3, 6); v = g.op('ADD', g.op('SINE', g.op('ADD', g.op('MULTIPLY', z, 190.), g.op('MULTIPLY', n, 22.))), g.op('MULTIPLY', g.soroll(40, 6), .8)); M['fusta'] = g.fi(g.mes(g.rampa(v, -.9, 1.3), '#54402a', '#86694a'), .78, v, .0008, gasta='#a58a66', quantgasta=.7, pols=.35, brut=.9)
    g = G('llisto'); x, y, z = g.xyz(); n = g.soroll(3, 6); v = g.op('ADD', g.op('SINE', g.op('ADD', g.op('MULTIPLY', y, 210.), g.op('MULTIPLY', n, 20.))), g.op('MULTIPLY', g.soroll(40, 6), .8)); M['llisto'] = g.fi(g.mes(g.rampa(v, -.9, 1.3), '#7c6242', '#a5855c'), .55, v, .0005, gasta='#c0a479', quantgasta=.7, pols=.2, brut=.8)
    g = G('formigo'); n, m_ = g.soroll(1.6, 7), g.soroll(26, 7, .7); col = g.mes(g.rampa(n, .3, .7), '#77726a', '#969086'); col = g.mes(g.op('MULTIPLY', g.rampa(m_, .58, .7), .5), col, '#55514a'); M['formigo'] = g.fi(col, .93, m_, .0025, pols=.4, brut=.8)
    tela('tela', '#4c5352', '#5e6563'); tela('telac', '#71756c', '#858a80'); tela('lona', '#837a63', '#9b9179', 6); tela('blava', '#364854', '#465a67')
    simple('cuir', '#231f1c', '#352e28', .5, esc=9, brut=.8, gasta='#6a5c4e')


tubg = tubx


def tubx(punts, r, mat, on, rodo=.06, n=14):
    """Com el de peces_cisterna, però els que no arrodoneixen cantonades (corbes ja fetes, baules, barres) surten amb `n` costats i prou."""
    if rodo > .003: return tubg(punts, r, mat, on, rodo, n)
    L = [ESPAI[0] @ V(p) for p in punts]; tanca = len(L) > 3 and (L[0] - L[-1]).length < 1e-4; L = L[:-1] if tanca else L; k = len(L); bm = bmesh.new(); files = []; u = None
    for i, p in enumerate(L):
        t = ((L[(i + 1) % k] - L[i - 1]) if tanca else (L[min(i + 1, k - 1)] - L[max(i - 1, 0)])).normalized()
        u = (t.orthogonal() if u is None else u - t * u.dot(t)).normalized(); w = t.cross(u); files.append([bm.verts.new(p + (u * math.cos(a) + w * math.sin(a)) * r) for a in [math.tau * j / n for j in range(n)]])
    for i in range(k if tanca else k - 1):
        A, B = files[i], files[(i + 1) % k]; g = min(range(n), key=lambda q: (A[0].co - B[q].co).length) if tanca and i == k - 1 else 0
        for j in range(n): bm.faces.new((A[j], A[(j + 1) % n], B[(j + 1 + g) % n], B[(j + g) % n]))
    if not tanca: bm.faces.new(files[0][::-1]); bm.faces.new(files[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); return obj('tub', bm, mat, True, on)


# ─── Les finestres ─────────────────────────────────────────────────────────────

def anells(files, mat, on):
    """Contorns tancats, un darrere l'altre, amb el mateix nombre de punts: [(ample, alt, radi, z)…]."""
    bm = bmesh.new(); L = [[bm.verts.new((x, y, z)) for x, y in _rodo(w, h, r)] for w, h, r, z in files]
    for A, B in zip(L, L[1:]):
        for k in range(len(A)): bm.faces.new((A[k], A[(k + 1) % len(A)], B[(k + 1) % len(A)], B[k]))
    bm.transform(GB @ ESPAI[0]); return obj('a', bm, mat, on=on)


def marc(nom, w, h):
    """El marc d'una finestra de vaixell: la brida reblonada a la paret, el coll que surt, la goma i els galzes amb palometa que premen el vidre."""
    on = P[nom] = []; m = 'marcC' if nom == 'marcCabina' else 'marc'
    anells([(w + .25, h + .25, .16, -.002), (w + .25, h + .25, .16, .009), (w + .243, h + .243, .157, .012), (w + .12, h + .12, .11, .012), (w + .11, h + .11, .105, .016), (w + .105, h + .105, .103, .07), (w + .095, h + .095, .1, .078), (w + .035, h + .035, .085, .078), (w + .025, h + .025, .08, .072), (w + .02, h + .02, .078, .015)], m, on)
    anells([(w + .026, h + .026, .08, .056), (w - .012, h - .012, .066, .056), (w - .028, h - .028, .06, .05), (w - .034, h - .034, .058, .03)], 'goma', on)
    for costat, llarg in ((0, w), (1, h)):
        n = max(2, round(llarg / .17))
        for k in range(n):
            u = (k + .5) / n * llarg - llarg / 2
            for s in (-1, 1): p = (u, s * (h / 2 + .092), .012) if costat == 0 else (s * (w / 2 + .092), u, .012); rebló(*p, on, m, .011)
        n = max(1, round(llarg / .75))
        for k in range(n):                                                             # els galzes
            u = ((k + .5) / n - .5) * llarg
            for s in (-1, 1):
                en((T(u, s * (h / 2 + .03), .078) if costat == 0 else T(s * (w / 2 + .03), u, .078)) @ R((0 if s < 0 else math.pi) if costat == 0 else (-math.pi / 2 if s < 0 else math.pi / 2) * -1, 'z') )
                caixa((0, .012, .005), (.05, .075, .01), 'acer', on, bis=.002); rev((0, 0, .01), [(.0075, 0), (.0075, .024)], 'llauto', on, 'z', 10); hexa((0, 0, .01), .015, .008, 'llauto', on)
                for q in (-1, 1): caixa((q * .014, 0, .029), (.022, .006, .018), 'llauto', on, R(q * -.5, 'y'), bis=.0025)
                en(None)
    if w > 3: caixa((0, 0, .05), (.055, h + .02, .05), m, on, bis=.008); [rebló(0, y * h / 6, .075, on, m, .009) for y in range(-2, 3)]


# ─── La roba ───────────────────────────────────────────────────────────────────

def samarreta(n=44):
    """Una malla plana amb la forma d'una camisa de feina: el cos i les dues mànigues (en el pla xy de Blender)."""
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=n, y_segments=n, size=.44)
    dins = lambda x, y: (abs(x) < .25 and y < .33) or (abs(x) < .44 and .1 + .0 * x < y < .33 - .12 * max(0, abs(x) - .25))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not dins(v.co.x, v.co.y) or (abs(v.co.x) < .07 and v.co.y > .29)], context='VERTS'); return bm


def suau(ps, n=6):
    """Els punts d'una corba que passa per tots (Catmull-Rom)."""
    q = [V(p) for p in ps]; q = [q[0] * 2 - q[1]] + q + [q[-1] * 2 - q[-2]]; L = []
    for a, b_, c, d in zip(q, q[1:], q[2:], q[3:]): L += [tuple(.5 * (2 * b_ + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3)) for t in [j / n for j in range(n)]]
    return L + [tuple(ps[-1])]


def cau(topa, on, caigudes, mat_, k0=0):
    """Deixa caure peces de roba damunt del que hi ha; totes són una sola tela, que topa amb ella mateixa. caigudes: [(x, y, z, gir, inclina)…] (coordenades del joc)."""
    S = bpy.context.scene; topa.modifiers.new('c', 'COLLISION'); topa.collision.thickness_outer = .012; topa.collision.thickness_inner = .1; topa.collision.cloth_friction = 30; tot = bmesh.new(); capa = tot.faces.layers.int.new('k')
    for k, (x, y, z, gir, inc) in enumerate(caigudes):
        bm = samarreta()
        for v in bm.verts: v.co.z += .05 * noise.noise(v.co * 5 + V((k * 3.1 + k0, 0, 0))); v.co.x *= .82; v.co.y *= .82
        bm.transform(Matrix.Translation(GB @ V((x, y, z))) @ Matrix.Rotation(gir, 4, 'Z') @ Matrix.Rotation(inc, 4, 'X')); c = bm.faces.layers.int.new('k')
        for f in bm.faces: f[c] = k
        me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); tot.from_mesh(me)
    me = bpy.data.meshes.new('r'); tot.to_mesh(me); tot.free(); o = bpy.data.objects.new('roba', me); S.collection.objects.link(o)
    c = o.modifiers.new('t', 'CLOTH'); s = c.settings; s.quality = 14; s.mass = .2; s.bending_stiffness = 4; s.tension_stiffness = s.compression_stiffness = 15; s.shear_stiffness = 5; s.air_damping = 2; q = c.collision_settings; q.use_self_collision = True; q.self_distance_min = .008; q.distance_min = .008; q.collision_quality = 5; q.self_impulse_clamp = q.impulse_clamp = 1.
    S.frame_start, S.frame_end = 1, 90; c.point_cache.frame_start, c.point_cache.frame_end = 1, 90
    for f in range(1, 91): S.frame_set(f); bpy.context.view_layer.update()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); fi = bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(o); S.frame_set(1); topa.modifiers.clear()
    for k in range(len(caigudes)):                                      # cada peça, amb gruix i allisada
        bm = bmesh.new(); bm.from_mesh(fi); l = bm.faces.layers.int['k']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[l] != k], context='FACES')
        for _ in range(5): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('roba', bm, mat_[k % len(mat_)], True, on)


def plegada(c, w, d, plecs, gir, mat, on, llavor):
    """Una peça plegada: una tira de roba que va i ve, amb el llom a la banda de +z, i una mica d'ona."""
    g = .0125; cami = []
    for k in range(plecs):
        z0, z1 = (-d / 2, d / 2) if k % 2 == 0 else (d / 2, -d / 2); r = random.Random(llavor * 10 + k); e = .012 * r.random()
        cami += [(z0 + (z1 - z0) * (j / 8) * (1 - e), g * (k + .5)) for j in range(9)]
        if k < plecs - 1: s = 1 if z1 > 0 else -1; cami += [(z1 + s * g * .5 * math.sin(a), g * (k + .5) + g * .5 * (1 - math.cos(a))) for a in (math.pi * .25, math.pi * .5, math.pi * .75)]
    bm = bmesh.new(); n = 14; files = []
    for i, (z, y) in enumerate(cami):
        files.append([bm.verts.new((u * w / 2 * (1 + .012 * math.sin(i * .7 + llavor)), y + .004 * noise.noise(V((u * 2.2, z * 7, y * 60 + llavor))) - .003 * abs(u) ** 6 * y / (g * plecs) * 3, z)) for u in [j / (n / 2) - 1 for j in range(n + 1)]])
    for A, B in zip(files, files[1:]):
        for j in range(n): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=g * .8); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0] @ T(*c) @ R(gir, 'y')); return obj('plec', bm, mat, True, on)


def bota(x, z, gir, on, cau_=0):
    """Una bota de feina: la sola amb taló, la canya oberta, la llengüeta i els cordons."""
    en(T(x, .058 if cau_ else 0, z) @ R(gir, 'y') @ R(cau_, 'z'))
    def pila(files, mat, n=26, tanca=True):
        bm = bmesh.new(); L = []
        for y, ll, w, cz, p in files:
            v = []
            for k in range(n):
                a = k * math.tau / n; s, c = math.sin(a), math.cos(a); q = lambda t: math.copysign(abs(t) ** p, t); punta = 1 - .22 * max(0, -s) * (ll > .2); v.append(bm.verts.new((w / 2 * q(c) * punta * (1 + .0 * s), y, cz + ll / 2 * q(s))))
            L.append(v)
        for A, B in zip(L, L[1:]):
            for k in range(n): bm.faces.new((A[k], B[k], B[(k + 1) % n], A[(k + 1) % n]))
        if tanca: bm.faces.new(L[0]); bm.faces.new(L[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); return obj('b', bm, mat, True, on)
    pila([(.012, .285, .1, .03, .8), (.014, .295, .106, .03, .8), (.026, .295, .106, .03, .8), (.028, .285, .1, .03, .8)], 'goma'); pila([(0, .09, .094, -.068, .7), (.013, .092, .096, -.068, .7)], 'goma'); pila([(0, .15, .1, .095, .75), (.013, .15, .102, .095, .75)], 'goma')
    pila([(.026, .275, .096, .03, .85), (.045, .28, .1, .028, .85), (.068, .27, .099, .022, .88), (.088, .235, .092, .004, .92), (.106, .185, .086, -.022, .95), (.125, .15, .083, -.04, 1), (.155, .13, .084, -.05, 1), (.2, .128, .092, -.052, 1), (.24, .134, .1, -.052, 1), (.262, .14, .106, -.05, 1), (.268, .136, .102, -.05, 1), (.262, .122, .088, -.05, 1), (.2, .112, .078, -.052, 1), (.13, .1, .068, -.05, 1)], 'cuir')
    anell((0, .248, -.051), .0, .001, .001, 'cuir', on, 'y', 6)
    for k in range(6):
        y = .105 + k * .024; zz = {0: .068, 1: .04, 2: .024, 3: .019, 4: .02, 5: .022}[k]
        tubx([(-.024, y, zz - .006), (0, y + .004, zz + .004), (.024, y, zz - .006)], .0026, 'lona', on, rodo=.004, n=5)
        for s in (-1, 1): rev((s * .026, y, zz - .008), [(.0045, 0), (.003, .003)], 'llauto', on, (s * .5, .2, 1), 8)
    tubx([(.0, .228, .028), (.03, .21, .034), (.034, .17, .032)], .0024, 'lona', on, rodo=.01, n=5); tubx([(.0, .228, .028), (-.02, .2, .036), (-.03, .155, .036)], .0024, 'lona', on, rodo=.01, n=5); en(None)


# ─── Nimbus ────────────────────────────────────────────────────────────────────

def reixa_terra():
    on = P['reixaTerra'] = []; en(R(-math.pi / 2, 'x')); planxa(-.62, .62, -.62, .62, 'pou', on, .0005, .001, .0002)
    for s in (-1, 1): planxa(-.7, .7, s * .66 - .04, s * .66 + .04, 'galva', on, 0, .012, .003); planxa(s * .66 - .04, s * .66 + .04, -.62, .62, 'galva', on, 0, .012, .003)
    en(None)
    for k in range(25): caixa(((k - 12) * .05, .008, 0), (.008, .012, 1.24), 'galva', on, bis=.002)
    for k in range(-3, 4): caixa((0, .0075, k * .177), (1.24, .007, .012), 'galva', on, bis=.001)
    for a in (-1, 1):
        for b_ in (-1, -.33, .33, 1): hexa((a * .66, .012, b_ * .6), .013, .006, 'acer', on, 'y'); hexa((b_ * .6, .012, a * .66), .013, .006, 'acer', on, 'y')


def volant(r, mat, on):
    tubx([(r * math.cos(a), r * math.sin(a), 0) for a in [k * math.tau / 24 for k in range(25)]], .011 * (r / .06) ** .5, mat, on, rodo=.001, n=8); rev((0, 0, -.012), [(0, 0), (.014, 0), (.014, .02), (.009, .026), (0, .026)], 'acer', on, 'z', 14)
    for k in range(4): a = k * math.pi / 2 + .4; tubx([(0, 0, 0), (r * math.cos(a), r * math.sin(a), 0)], .0055, mat, on, rodo=.001, n=6)


def bombona(on, cos_, banda, m, gir=0):
    en(m @ R(gir, 'y'))
    rev((0, 0, 0), [(.12, .035), (.127, 0), (.138, 0), (.152, .03), (.155, .06), (.155, .96)], cos_, on, 'y', 36, False, False); rev((0, .96, 0), [(.155, 0), (.1555, .002), (.1555, .118), (.155, .12)], banda, on, 'y', 36, False, False)
    rev((0, 1.08, 0), [(.155, 0), (.155, .06), (.149, .12), (.134, .165), (.108, .2), (.075, .222), (.05, .235), (.045, .25), (.045, .27), (.038, .275), (0, .275)], cos_, on, 'y', 36, False, False)
    anell((0, 1.35, 0), .03, .046, .025, 'acer', on, 'y', 24); rev((0, 1.355, 0), [(.022, 0), (.024, .02), (.018, .035), (.018, .09), (.013, .095), (0, .095)], 'llauto', on, 'y', 20)
    rev((0, 1.41, 0), [(.014, 0), (.014, .035), (.019, .037), (.019, .06), (.015, .064), (0, .064)], 'llauto', on, 'x', 6); en(m @ R(gir, 'y') @ T(0, 1.47, 0) @ R(-math.pi / 2, 'x')); volant(.044, 'fosc', on); en(m @ R(gir, 'y'))
    for a in (.8, 2.4, 3.9, 5.5): tubx([(.047 * math.cos(a), 1.35, .047 * math.sin(a)), (.064 * math.cos(a), 1.4, .064 * math.sin(a)), (.064 * math.cos(a), 1.5, .064 * math.sin(a))], .0055, 'ferro', on, rodo=.02, n=8)      # la gàbia que protegeix la vàlvula
    tubx([(.064 * math.cos(k * math.tau / 24), 1.5, .064 * math.sin(k * math.tau / 24)) for k in range(25)], .006, 'ferro', on, rodo=.001, n=8)
    en(m @ R(gir, 'y') @ T(0, 0, .1553)); planxa(-.045, .045, .62, .75, 'paper', on, -.0014, .0022, .0003); lletra(txt('nimbus'), (0, .715, .0012), .018, 'fosc', on); lletra(txt('aigua') if banda == 'banda_c' else txt('aire'), (0, .68, .0012), .024, 'vermell', on); en(None)


def bombones():
    """Tres bombones dretes en un palet, lligades amb una corretja de cadena."""
    on = P['bombones'] = []
    for k in range(6): caixa((.004 * math.sin(k * 5), .125, -.3 + k * .12), (1.15, .022, .098), 'fusta', on, R(.008 * math.sin(k * 3.3), 'y'), bis=.004)
    for z in (-.3, 0, .3): caixa((0, .011, z), (1.15, .022, .1), 'fusta', on, bis=.004)
    for x in (-.52, 0, .52):
        caixa((x, .104, 0), (.1, .02, .7), 'fosc' if False else 'fusta', on, bis=.004)
        for z in (-.3, 0, .3): caixa((x, .058, z), (.1, .072, .1), 'fusta', on, bis=.005)
        for z in (-.3, .3): rev((x - .02, .136, z), [(.004, 0), (0, .001)], 'acer', on, 'y', 6); rev((x + .02, .136, z), [(.004, 0), (0, .001)], 'acer', on, 'y', 6)
    for c, b_, x, z, g in (('bom_g', 'banda_g', -.35, .03, .3), ('bom_b', 'banda_c', 0, -.09, 0), ('bom_g', 'banda_g', .34, .06, -.35)): bombona(on, c, b_, T(x, .137, z), g)
    # la cadena: baules una sí i una no, seguint el contorn
    F = [(-.512, .92, .03), (-.47, .915, .135), (-.36, .905, .191), (-.18, .885, .15), (0, .875, .085), (.17, .885, .165), (.33, .905, .222), (.45, .915, .18), (.503, .92, .06), (.47, .925, -.045), (.35, .925, -.1), (.17, .925, -.2), (0, .925, -.25), (-.17, .925, -.21), (-.36, .925, -.13), (-.48, .925, -.06), (-.512, .92, .03)]
    L = [V(F[0])]
    for a, b_ in zip(F, F[1:]):
        a, b_ = V(a), V(b_); d = b_ - a; t = 0.
        while (b_ - L[-1]).length > .026: L.append(L[-1] + (b_ - L[-1]).normalized() * .026)
    for i, (a, b_) in enumerate(zip(L, L[1:])):
        d = (b_ - a).normalized(); m = Matrix.Translation((a + b_) / 2) @ V((1, 0, 0)).rotation_difference(d).to_matrix().to_4x4() @ R(i % 2 * math.pi / 2, 'x'); en(m)
        tubx([(.012 * (1 if math.cos(t) > 0 else -1) * min(1, abs(math.cos(t)) * 1.4) + .006 * math.cos(t), .0085 * math.sin(t), 0) for t in [math.tau * j / 8 for j in range(9)]], .0028, 'acer', on, rodo=.001, n=5)
    en(None)


def bombona_terra():
    on = P['bombonaTerra'] = []; bombona(on, 'bom_b', 'banda_c', T(.7, .157, 0) @ R(math.pi / 2, 'z'), 1.2)
    for x in (-.35, .35):
        for s in (-1, 1):                                     # les falques
            bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((x - .045, 0, s * .075), (x + .045, 0, s * .075), (x - .045, 0, s * .2), (x + .045, 0, s * .2), (x - .045, .075, s * .2), (x + .045, .075, s * .2))]
            for f in ((0, 1, 3, 2), (2, 3, 5, 4), (0, 4, 5, 1), (0, 2, 4), (1, 5, 3)): bm.faces.new([vs[i] for i in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.003, segments=1, affect='EDGES'); bm.transform(GB); obj('falca', bm, 'fusta', on=on)


def clau_paret():
    """La presa d'aire de la paret: la placa cargolada, el cos de llautó amb el volant i el broc on es rosca la mànega (a y -0,1, z 0,075)."""
    on = P['clauParet'] = []; fulla(0, 0, .17, .2, .02, 0, .008, 'ferro', on)
    for x in (-.065, .065):
        for y in (-.08, .08): hexa((x, y, .008), .011, .007, 'acer', on)
    rev((0, 0, .008), [(.045, 0), (.045, .008), (.03, .014), (.03, .05), (.036, .054), (.036, .1), (.028, .108), (.016, .11), (.012, .15)], 'llauto', on, 'z', 28); en(T(0, 0, .155)); volant(.06, 'vermell', on); en(None)
    rev((0, -.02, .075), [(.022, 0), (.022, .03), (.027, .032), (.027, .058), (.02, .06), (.02, .08)], 'llauto', on, (0, -1, 0), 22); rev((0, -.088, .075), [(.029, 0), (.031, .004), (.031, .034), (.029, .04), (.0, .04)], 'acer', on, (0, -1, 0), 6)
    planxa(-.05, .05, .125, .16, 'paper', on, 0, .003, .001); lletra(txt('aire6'), (0, .1425, .0032), .013, 'fosc', on)


def manega_rotlle():
    """La mànega de recanvi, enrotllada a mà: voltes que no acaben d'encaixar, dos lligalls i un cap que s'escapa, amb el racor."""
    on = P['manegaRotlle'] = []; ps = []; N = 11
    for k in range(N * 36 + 1):
        a = k / 36 * math.tau; v = a / math.tau; capa, i = divmod(int(v), 4); t = v - int(v); q = (v % 4); r = .27 + .053 * (q if capa % 2 == 0 else 4 - q) + .008 * math.sin(a * 1.7 + capa); y = .027 + capa * .049 + .007 * math.sin(a * 2.3 + int(v))
        ps.append((math.cos(a) * r + .012 * math.sin(a * .21), y, math.sin(a) * r))
    ps = [(-.72, .027, .76), (-.45, .027, .8), (-.12, .027, .74), (.2, .027, .55), (.31, .027, .3), (.29, .027, .1)] + ps
    tubx(suau(ps[:7], 6) + ps[7:], .0245, 'gomab', on, rodo=.001, n=9)
    d = V((-1, 0, -.12)).normalized(); rev((-.7, .027, .762), [(.027, 0), (.03, .005), (.03, .035), (.027, .04)], 'acer', on, d, 18); rev(tuple(V((-.7, .027, .762)) + d * .04), [(.034, 0), (.036, .004), (.036, .03), (.034, .034), (.024, .034), (.022, .05), (.014, .05), (.013, .01), (0, .01)], 'llauto', on, d, 8)
    for a in (.7, 2.9, 4.8):
        c = V((math.cos(a) * .375, .1, math.sin(a) * .375)); u = V((math.cos(a), 0, math.sin(a))); tubx([tuple(c + u * (.145 * math.copysign(abs(math.cos(t)) ** .5, math.cos(t))) + V((0, -.015 + .088 * math.copysign(abs(math.sin(t)) ** .5, math.sin(t)), 0))) for t in [math.tau * j / 20 for j in range(21)]], .006, 'lona', on, rodo=.02, n=6)


def seient():
    """El banc dels vestidors, amb roba plegada i les botes de qui la va deixar."""
    on = P['seient'] = []
    for k in range(4): caixa((0, .432, -.2 + k * .133), (1.9, .034, .112), 'llisto', on, bis=.007)
    for x in (-.74, .74):
        tubx([(x, .0, -.24), (x, .4, -.2), (x, .4, .2), (x, .0, .24)], .017, 'ferro', on, rodo=.05, n=12); tubx([(x, .13, -.227), (x, .13, .227)], .012, 'ferro', on, rodo=.001, n=10); caixa((x, .411, 0), (.05, .008, .46), 'ferro', on, bis=.002)
        for z in (-.24, .24): rev((x, 0, z), [(.026, 0), (.026, .02), (.02, .03), (.0175, .03)], 'goma', on, 'y', 16)
        for k in range(4): rev((x, .449, -.2 + k * .133), [(.009, 0), (.006, .002), (0, .0025)], 'acer', on, 'y', 12)
    tubx([(-.74, .13, 0), (.74, .13, 0)], .012, 'ferro', on, rodo=.001, n=10)
    y = .45
    for i, (w, d, pl, g, m) in enumerate(((.44, .34, 5, .05, 'tela'), (.42, .33, 5, -.06, 'tela'), (.39, .31, 4, .1, 'telac'), (.36, .3, 3, -.03, 'blava'))): plegada((-.45, y, 0), w, d, pl, g, m, on, i + 1); y += pl * .0125 + .003
    bota(.3, .43, .2, on); bota(.62, .46, 1.0, on, math.pi / 2)


def carret():
    """El carret de la bugaderia: el marc de tub amb rodes giratòries, la bossa de lona penjada i roba de debò (cau damunt del munt i de la vora)."""
    on = P['carret'] = []; A, D, H = .46, .3, .8
    for y in (.13, H): tubx([(-A, y, -D), (A, y, -D), (A, y, D), (-A, y, D), (-A, y, -D)], .0135, 'galva', on, rodo=.03, n=12)
    for x in (-A, A):
        for z in (-D, D):
            tubx([(x, .1, z), (x, H, z)], .0135, 'galva', on, rodo=.001, n=12); rev((x, .1, z), [(.024, 0), (.024, .012), (.012, .016)], 'acer', on, 'y', 14); en(T(x, 0, z) @ R(x * 3 + z * 5, 'y'))
            for s in (-1, 1): caixa((s * .017, .07, .012), (.004, .065, .035), 'acer', on, bis=.001)
            rev((-.0125, .045, .02), [(.02, 0), (.04, .001), (.045, .006), (.045, .019), (.04, .024), (.02, .025)], 'goma', on, 'x', 22); rev((-.02, .045, .02), [(.006, 0), (.006, .04)], 'acer', on, 'x', 8); en(None)
    tubx([(-A, H, -D), (-A - .14, H + .13, -D), (-A - .14, H + .13, D), (-A, H, D)], .0135, 'galva', on, rodo=.05, n=12); rev((-A - .14, H + .13, -.17), [(.018, 0), (.02, .004), (.02, .336), (.018, .34)], 'goma', on, 'z', 16)
    # la bossa: les parets fan panxa entre els punts d'on penja, i la vora es doblega per sobre del tub
    def bossa(fons):
        bm = bmesh.new(); L = []; n = 72
        for y, k, on_ in ([(H - .05, 1.055, 1), (H + .005, 1.05, 1), (H + .021, 1.0, 1), (H + .005, .952, 1)] if not fons else []) + [(H - .06, .94, 1), (.62, .95, 0), (.48, .955, 0), (.34, .93, 0), (.24, .88, 0), (.2, .8, 0), (.19, .5, 0), (.19, .02, 0)]:
            v = []
            for i in range(n):
                a = i * math.tau / n; c, s = math.cos(a), math.sin(a); q = max(abs(c), abs(s)) ** .82; pl = .012 * math.sin(a * 9 + y * 5) * (1 - on_) + .004 * math.sin(a * 23) ; e = 1 / q; e = min(e, 1.3)
                v.append(bm.verts.new((A * k * c * e + pl * c, y + (.0 if on_ else .006 * math.sin(a * 5)), D * k * s * e + pl * s)))
            L.append(v)
        for a, b_ in zip(L, L[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b_[(i + 1) % n], b_[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.004); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); return bm
    sac = obj('sac', bossa(False), 'lona', True, on)
    # el que atura la roba: la bossa plena, d'una sola peça tancada (la vora, el clot i el munt), que no es veu
    bm = bmesh.new(); L = []; n = 48
    for y, k in ((.4, 1.), (.7, 1.02), (.8, 1.04), (.82, 1.), (.8, .95), (.72, .9), (.7, .8), (.735, .55), (.76, .3), (.765, .04)):
        v = []
        for i in range(n): a = i * math.tau / n; c_, s_ = math.cos(a), math.sin(a); e = min(1 / max(abs(c_), abs(s_)) ** .82, 1.3); v.append(bm.verts.new((A * k * c_ * e, y, D * k * s_ * e)))
        L.append(v)
    for a, b_ in zip(L, L[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b_[(i + 1) % n], b_[i]))
    bm.faces.new(L[0]); bm.faces.new(L[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); fora = []; ple = obj('ple', bm, 'tela', True, fora)
    cau(ple, on, [(-.14, .9, .02, .5, .15), (.16, .99, -.02, 2.2, -.15), (.0, 1.08, .03, 4.0, .2), (.2, 1.2, .14, 1.35, .15), (-.16, 1.3, -.02, 5.3, -.15)], ['tela', 'telac', 'blava', 'tela', 'telac']); bpy.data.objects.remove(ple)


def embornal():
    on = P['embornal'] = []; anell((0, 0, 0), .105, .135, .008, 'galva', on, 'y', 40); disc((0, .0005, 0), .106, .001, 'pou', on, 'y', 32)
    for k in range(-4, 5): x = k * .0235; caixa((x, .0035, 0), (.009, .007, 2 * math.sqrt(.107 ** 2 - x * x)), 'galva', on, bis=.001)
    caixa((0, .0035, 0), (.2, .006, .012), 'galva', on, bis=.001)
    for a in (0, 2.09, 4.19): hexa((.12 * math.cos(a), .008, .12 * math.sin(a)), .006, .003, 'acer', on, 'y')


# ─── Cabal ─────────────────────────────────────────────────────────────────────

def carro():
    """El carro de recanvis: dos prestatges de planxa amb vora, muntants d'angle i rodes; a sobre, caixes, un rotlle de cable, tubs i draps."""
    on = P['carro'] = []; A, D, H = .58, .42, .85
    for y in (.24, H - .05):
        caixa((0, y, 0), (2 * A, .012, 2 * D), 'ferro', on, bis=.003)
        for s in (-1, 1): caixa((0, y + .03, s * D), (2 * A, .07, .008), 'ferro', on, bis=.003); caixa((s * A, y + .03, 0), (.008, .07, 2 * D), 'ferro', on, bis=.003)
    for x in (-A, A):
        for z in (-D, D):
            sx, sz = (1 if x < 0 else -1), (1 if z < 0 else -1); caixa((x + sx * .016, .52, z - sz * .004), (.04, .78, .006), 'groc', on, bis=.002); caixa((x - sx * .004, .52, z + sz * .016), (.006, .78, .04), 'groc', on, bis=.002)
            for y in (.27, H - .02): hexa((x + sx * .018, y, z - sz * .008), .01, -.007 * sz, 'acer', on)
            en(T(x * .9, 0, z * .86) @ R(x * 4 + z * 3, 'y')); caixa((0, .135, 0), (.08, .008, .08), 'acer', on, bis=.002)
            for s in (-1, 1): caixa((s * .024, .1, .015), (.005, .08, .045), 'acer', on, bis=.001)
            rev((-.018, .06, .025), [(.02, 0), (.054, .001), (.06, .007), (.06, .029), (.054, .035), (.02, .036)], 'goma', on, 'x', 24); rev((-.03, .06, .025), [(.008, 0), (.008, .06)], 'acer', on, 'x', 8); en(None)
    tubx([(A, H - .02, -D + .05), (A + .12, H + .1, -D + .05), (A + .12, H + .1, D - .05), (A, H - .02, D - .05)], .014, 'ferro', on, rodo=.05, n=12)
    y = H - .043                                                       # a dalt
    caixa((-.32, y + .1, -.12), (.36, .2, .3), 'cartro', on, R(.08, 'y'), bis=.005); caixa((-.32, y + .2005, -.12), (.05, .002, .302), 'paper', on, R(.08, 'y'), bis=0); planxa(-.4, -.26, y + .06, y + .14, 'paper', on, .032, .0015, .0004)
    caixa((-.34, y + .26, -.1), (.24, .115, .2), 'cartro', on, R(-.2, 'y'), bis=.004)
    for k in range(5): tubx([(.13 + (.125 + .006 * math.sin(k * 2 + a)) * math.cos(a), y + .015 + k * .02 + .004 * math.sin(a * 2 + k), .14 + (.125 + .006 * math.cos(k + a)) * math.sin(a)) for a in [math.tau * j / 30 for j in range(31)]], .0105, 'goma', on, rodo=.002, n=8)
    for k in range(3): tubx([(.0 + .03 * k, y + .018, -.34 + k * .035), (.56, y + .018, -.3 + k * .035)], .0145, 'galva', on, rodo=.001, n=14)
    plegada((.42, y, -.1), .2, .16, 4, .4, 'telac', on, 9)
    y = .247                                                           # a baix
    for i, x in enumerate((-.4, -.17)): rev((x, y, -.1 + .1 * i), [(.09, 0), (.095, .005), (.095, .13), (.099, .134), (.099, .14), (.095, .144), (.095, .27), (.09, .278), (.088, .27), (0, .268)], ('bom_b', 'vermell')[i], on, 'y', 30); rev((x + .05, y + .268, -.1 + .1 * i), [(.02, 0), (.02, .015), (0, .017)], 'acer', on, 'y', 14)
    caixa((.25, y + .09, 0), (.44, .18, .34), 'fusta', on, R(-.06, 'y'), bis=.005)
    for z in (-.13, .13): caixa((.25, y + .19, z), (.45, .012, .06), 'fusta', on, R(-.06, 'y'), bis=.003)


def eines():
    """La caixa d'eines de planxa vermella, oberta com un acordió no: tancada, amb la nansa i una clau anglesa a sobre."""
    on = P['eines'] = []; en(T(0, 0, 0)); caixa((0, .09, 0), (.44, .17, .2), 'vermell', on, bis=.012); caixa((0, .185, 0), (.452, .035, .212), 'vermell', on, bis=.01); caixa((0, .168, 0), (.448, .005, .208), 'fosc', on, bis=.001)
    bm = bmesh.new(); F = [[bm.verts.new((x, .2 + h, z)) for z, h in ((-.1, 0), (-.05, .03), (.05, .03), (.1, 0))] for x in (-.222, .222)]
    for k in range(3): bm.faces.new((F[0][k], F[0][k + 1], F[1][k + 1], F[1][k]))
    bm.faces.new(F[0][::-1]); bm.faces.new(F[1]); bm.faces.new((F[0][0], F[1][0], F[1][3], F[0][3])); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.004, segments=2, affect='EDGES'); bm.transform(GB); obj('tapa', bm, 'vermell', on=on)
    for x in (-.14, .14): caixa((x, .165, .106), (.035, .055, .008), 'acer', on, bis=.002); caixa((x, .15, .112), (.026, .016, .008), 'acer', on, bis=.002)
    for x in (-.07, .07): caixa((x, .236, 0), (.022, .016, .03), 'acer', on, bis=.003)
    tubx([(-.07, .24, 0), (-.07, .285, 0), (.07, .285, 0), (.07, .24, 0)], .006, 'acer', on, rodo=.015, n=10); rev((-.045, .285, 0), [(.012, 0), (.013, .003), (.013, .087), (.012, .09)], 'goma', on, 'x', 14)
    en(None)


# ─── La ferralla ───────────────────────────────────────────────────────────────

def travesser():
    """El que penja del sostre de la gàbia: la biga d'una banda a l'altra i la politja de ganxo (origen, al mig de la biga)."""
    on = P['travesser'] = []
    for s in (-1, 1): caixa((0, s * .045, 0), (2.34, .01, .12), 'ferro', on, bis=.002)
    caixa((0, 0, 0), (2.34, .082, .012), 'ferro', on, bis=.001)
    for x in (-1.0, -.6, -.3, .3, .6, 1.0): caixa((x, 0, 0), (.008, .08, .112), 'ferro', on, bis=.001)
    for s in (-1, 1): caixa((s * 1.16, 0, 0), (.012, .16, .18), 'ferro', on, bis=.003); [hexa((s * 1.152, yy, zz), .012, -.009 * s, 'acer', on, 'x') for yy in (-.06, .06) for zz in (-.07, .07)]
    for s in (-1, 1):
        en(T(0, .12, s * .135) @ (R(math.pi, 'y') if s < 0 else Matrix())); rev((0, 0, 0), [(0, 0), (.235, 0), (.235, .018), (.23, .022), (.15, .022), (.142, .018), (.07, .018), (.064, .034), (.03, .036), (.026, .05), (0, .05)], 'groc', on, 'z', 44)
        for k in range(6): a = k * math.tau / 6; hexa((.19 * math.cos(a), .19 * math.sin(a), .022), .016, .012, 'acer', on)
        planxa(-.075, .075, -.33, -.1, 'ferro', on, .004, .012, .003); en(None)
    rev((0, .12, -.12), [(.19, 0), (.21, .01), (.175, .07), (.165, .09), (.165, .15), (.175, .17), (.21, .23), (.19, .24)], 'acer', on, 'z', 44)
    caixa((0, .07, .0), (.2, .02, .2), 'ferro', on, bis=.004)


def reixa(nom, w, h, on_marc=True):
    """Una reixa de barres verticals amb marc de passamà: d'x -w/2 a w/2, de y 0 a h."""
    on = P[nom] = []; n = round(w / (.18 if nom == 'reixaPou' else .125))
    for k in range(n + 1): x = -w / 2 + k * w / n; tubx([(x, 0, 0), (x, h, 0)], .0105, 'ferro', on, rodo=.001, n=10)
    for y in ((.2,) if nom == 'reixaPou' else (.02, h * .36, h * .72, h - .02)): caixa((0, y, 0), (w + .05, .045, .01), 'ferro', on, bis=.002); [rev((-w / 2 + k * w / n, y, .005), [(.018, 0), (.0165, .006), (.0105, .009)], 'ferro', on, 'z', 10) for k in range(n + 1)]
    if nom != 'reixaPou':
        for s in (-1, 1): caixa((s * (w / 2 + .012), h / 2, 0), (.035, h, .035), 'ferro', on, bis=.004)
        caixa((w / 2 - .09, 1.02, 0), (.13, .2, .05), 'ferro', on, bis=.006); rev((w / 2 - .09, 1.04, .025), [(.012, 0), (.012, .03)], 'acer', on, 'z', 12); tubx([(w / 2 - .09, 1.04, .055), (w / 2 - .2, 1.04, .055)], .009, 'acer', on, rodo=.001, n=10)
        for y in (.3, 2.0): rev((-w / 2 - .012, y, .022), [(.014, 0), (.014, .1)], 'acer', on, 'y', 12)


def barra_llum():
    """Un tram (1,96 m) del llum d'emergència de la mànega: la canal de planxa, les tapes i la gàbia de fil. El difusor, al mig (y -0,05), és del joc."""
    on = P['barraLlum'] = []; L = .98; caixa((0, -.008, 0), (2 * L, .016, .15), 'galva', on, bis=.003)
    for s in (-1, 1): caixa((0, -.028, s * .072), (2 * L, .045, .006), 'galva', on, bis=.002); caixa((s * (L - .02), -.04, 0), (.035, .075, .13), 'goma', on, bis=.006)
    for k in range(13): x = -.9 + k * .15; tubx([(x, -.045, -.074), (x, -.088, -.05), (x, -.088, .05), (x, -.045, .074)], .0028, 'acer', on, rodo=.015, n=6)
    for z in (-.05, 0, .05): tubx([(-.92, -.09, z), (.92, -.09, z)], .0028, 'acer', on, rodo=.001, n=6)


def vores():
    """La vora d'una plataforma: el perfil en U de sota, la planxa estriada que en surt i les cartel·les; de -llarg/2 a llarg/2, de y 0 a 0,146, cap a +z."""
    for nom, ll in (('voraF', 9.02), ('voraL', 9.5)):
        on = P[nom] = []; caixa((0, .134, -.01), (ll, .024, .06), 'vora', on, bis=.004); caixa((0, .063, -.02), (ll, .118, .012), 'vora', on, bis=.002); caixa((0, .008, -.004), (ll, .016, .044), 'vora', on, bis=.003)
        n = round(ll / .75)
        for k in range(n + 1): x = -ll / 2 + .02 + k * (ll - .04) / n; caixa((x, .069, -.002), (.012, .106, .036), 'vora', on, bis=.002)
        for k in range(n): x = -ll / 2 + (k + .5) * ll / n; hexa((x, .07, -.014), .016, .01, 'acer', on)


def palanca():
    """La palanca de la bomba de la cambra: el suport de dues galtes i, a part, la barra (al llarg de +z des de l'eix) amb el mànec travesser de fusta."""
    on = P['palancaBase'] = []
    for s in (-1, 1): caixa((s * .034, -.01, -.06), (.01, .15, .2), 'ferro', on, bis=.004); hexa((s * .039, 0, 0), .024, .012 * s, 'acer', on, 'x'); hexa((s * .039, -.05, -.12), .011, .008 * s, 'acer', on, 'x')
    caixa((0, -.05, -.155), (.1, .12, .014), 'ferro', on, bis=.004)
    on = P['palanca'] = []; rev((-.028, 0, 0), [(.022, 0), (.026, .003), (.026, .053), (.022, .056)], 'vermell', on, 'x', 24); tubx([(0, 0, .02), (0, .01, .16), (0, .0, .44)], .0145, 'vermell', on, rodo=.05, n=14)
    rev((0, 0, .425), [(.017, 0), (.024, .008), (.024, .075), (.02, .085), (0, .085)], 'acer', on, 'z', 18); rev((-.155, 0, .468), [(0, 0), (.012, 0), (.018, .006), (.0215, .05), (.02, .12), (.0165, .155), (.02, .19), (.0215, .26), (.018, .304), (.012, .31), (0, .31)], 'llisto', on, 'x', 22)


def sirenes():
    """(1753) El davant del quadre de sirenes de Cabal (4,2 × 1,3 m, al centre; la caixa és de terminal.py): el marc, la tapa cargolada amb la junta i les
    frontisses, l'anella de cada polsador, i els dos tubs que en surten cap al sostre. Els polsadors, a part: el bolet amb el coll cromat."""
    on = P['sirenes'] = []; W, H = 4.2, 1.3
    for s in (-1, 1): caixa((0, s * (H / 2 - .02), .006), (W, .05, .03), 'marc', on, bis=.005); caixa((s * (W / 2 - .02), 0, .006), (.05, H, .03), 'marc', on, bis=.005)
    fulla(0, 0, W - .16, H - .16, .03, 0, .013, 'marc', on, .003); contorn(0, 0, W - .13, H - .13, .035, .002, .006, 'goma', on)
    for x in [(k / 6 - .5) * (W - .24) for k in range(7)]:
        for y in (-1, 1): hexa((x, y * (H / 2 - .115), .013), .014, .009, 'acer', on)
    for s in (-1, 1): hexa((s * (W - .24) / 2, 0, .013), .014, .009, 'acer', on)
    for y in (-.36, .36): rev((-W / 2 + .062, y - .07, .02), [(0, 0), (.014, 0), (.014, .14), (0, .14)], 'acer', on, 'y', 12)
    for i in range(6):
        x = -1.7 + i * .68; fulla(x, -.1, .3, .27, .03, .013, .005, 'fosc', on, .002); rev((x, -.1, .018), [(.12, 0), (.12, .006), (.106, .016), (.098, .016), (.098, 0)], 'groc', on, 'z', 36, False, False)
        for a in (-1, 1):
            for b_ in (-1, 1): hexa((x + a * .13, -.1 + b_ * .115, .018), .007, .004, 'acer', on)
    planxa(-.42, .42, .22, .38, 'fosc', on, .013, .004, .001)                                       # la reixeta del brunzidor
    for k in range(9): caixa((-.36 + k * .09, .3, .018), (.05, .11, .004), 'pou', on, bis=0)
    for s in (-1, 1):
        x = s * 1.86; rev((x, H / 2 - .01, -.09), [(.045, 0), (.045, .03), (.036, .035), (.036, .07), (.03, .075)], 'acer', on, 'y', 18); tubx([(x, H / 2 + .05, -.09), (x, 1.66, -.09)], .024, 'ferro', on, rodo=.001, n=14)
        for y in (.95, 1.4): caixa((x, y, -.115), (.1, .03, .07), 'ferro', on, bis=.004)
    for nom, m in (('polsadorV', 'vermell'), ('polsadorG', 'ferro')):
        on = P[nom] = []; rev((0, 0, -.055), [(.05, 0), (.05, .03), (.044, .036), (.03, .038), (.03, .058)], 'acer', on, 'z', 28, False)
        rev((0, 0, -.002), [(.03, 0), (.07, .001), (.083, .007), (.087, .017), (.083, .028), (.068, .04), (.045, .048), (.02, .052), (0, .053)], m, on, 'z', 40, base=False)


def endoll():
    """(1749) La caixa de connexió de la paret d'on surten els cables dels comptadors: la tapa cargolada i el premsaestopes, a baix (surt a y -0,17, z 0,045)."""
    on = P['endoll'] = []; caixa((0, 0, .04), (.17, .22, .08), 'ferro', on, bis=.01); fulla(0, 0, .155, .205, .015, .08, .008, 'galva', on, .002)
    for x in (-.06, .06):
        for y in (-.085, .085): hexa((x, y, .088), .008, .005, 'acer', on)
    for x in (-.1, .1): caixa((x, 0, .004), (.035, .06, .008), 'ferro', on, bis=.002); hexa((x * 1.03, 0, .008), .008, .005, 'acer', on)
    planxa(-.045, .045, .0, .045, 'banda_g', on, .088, .002, .0006)
    rev((0, -.108, .045), [(.034, 0), (.034, .016), (.03, .018)], 'acer', on, (0, -1, 0), 6); rev((0, -.124, .045), [(.03, 0), (.03, .02), (.036, .024), (.034, .046), (.02, .05), (.017, .075)], 'goma', on, (0, -1, 0), 18)


def desguas():
    """(1760) El sòcol del quadre del desguàs, de formigó abocat (arestes menjades, un cop en una cantonada), i el suport de la placa OMPLIR EL TUB: la planxa i les dues
    abraçadores que la tenen al tub (de radi 0,09, al llarg de y; la placa, a z 0,125)."""
    on = P['socol'] = []; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * 3.1, (v.co.y + .5) * .2 - .04, v.co.z * .8))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.016, segments=2, affect='EDGES')
    for e_, n in ((0, 62), (2, 16)):
        L = 3.1 if e_ == 0 else .8
        for k in range(1, n): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V([(k / n - .5) * L if q == e_ else 0 for q in range(3)]), plane_no=V([1 if q == e_ else 0 for q in range(3)]), dist=1e-5)
    for y in (.04, .1): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V((0, y, 0)), plane_no=V((0, 1, 0)), dist=1e-5)
    for v in bm.verts:
        c = v.co; vora = max(0, 1 - max(0, min(1.55 - abs(c.x), .4 - abs(c.z))) / .03) if c.y > .12 else 0; men = max(0, noise.noise(c * 6) - .2) * .035
        cop = max(0, 1 - (c - V((-1.55, .16, .4))).length / .13); c.y -= vora * men + cop * .045; s = 1 - cop * .035; c.x *= s; c.z = c.z * (1 - cop * .09) + .003 * noise.noise(c * 5 + V((3, 0, 0)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('socol', bm, 'formigo', True, on)
    on = P['omplir'] = []; caixa((0, 0, .114), (.55, .15, .008), 'ferro', on, bis=.002)
    for y in (-.055, .055):
        tubx([(.1 * math.cos(a), y, .1 * math.sin(a)) for a in [math.pi * (1 + k / 16) for k in range(17)]], .007, 'acer', on, rodo=.001, n=8)
        for s in (-1, 1): tubx([(s * .1, y, 0), (s * .1, y, .112)], .007, 'acer', on, rodo=.001, n=8); hexa((s * .1, y, .118), .013, .008, 'acer', on)


def fes():
    mats()
    if '--quadres' in Z.ARGS: sirenes(); endoll(); return desguas()
    for n, (w, h) in MARCS.items(): marc(n, w, h)
    reixa_terra(); bombones(); bombona_terra(); clau_paret(); manega_rotlle(); seient(); carret(); embornal(); carro(); eines(); travesser(); reixa('reixaPou', 2.52, 1.2); reixa('reixaPorta', 2.0, 2.35); reixa('reixaPortaP', 1.7, 2.35); barra_llum(); vores(); palanca()


def main():
    fes(); llocs = aparta(P, 11.); X = lambda n, p: (llocs[n][0] + p[0], p[1], p[2])
    if '--render' in Z.ARGS:
        v = {'sirenes': ((-1.2, .5, 2.2), (-1.0, 0, 0), 50), 'polsadorV': ((.15, .12, .35), (0, 0, 0), 40), 'endoll': ((.3, .15, .5), (0, -.03, .04), 40), 'socol': ((-2.2, .8, 1.5), (-1.1, .05, 0), 50), 'omplir': ((.4, .25, .7), (0, 0, .05), 40)} if '--quadres' in Z.ARGS else {'marcMg': ((.9, .5, 1.7), (-.35, .15, 0), 45), 'bombones': ((1.1, 1.5, 2.2), (0, .75, 0), 45), 'bombonaTerra': ((-.9, 1., 1.6), (0, .15, 0), 45), 'clauParet': ((.35, .15, .5), (0, 0, .05), 40), 'manegaRotlle': ((.6, 1.1, 1.6), (-.1, .1, .15), 45), 'seient': ((.7, 1.15, 1.7), (.05, .32, .1), 42), 'carret': ((1., 1.6, 1.5), (0, .55, 0), 42), 'reixaTerra': ((.6, 1., 1.3), (0, 0, 0), 45),
             'carro': ((1.1, 1.5, 1.6), (0, .5, 0), 45), 'eines': ((.4, .5, .6), (0, .12, 0), 40), 'travesser': ((.7, -.3, 1.2), (0, .05, 0), 50), 'reixaPorta': ((1.6, 1.6, 2.6), (.2, 1.1, 0), 50), 'barraLlum': ((.5, -.7, .8), (-.2, -.03, 0), 40), 'voraF': ((-3.6, .5, 1.), (-4.2, .07, 0), 45), 'palanca': ((.35, .35, .75), (0, 0, .25), 45)}
        return Z.imatges({n: (X(n, a), X(n, b), f) for n, (a, b, f) in v.items()})
    if '--quadres' in Z.ARGS: return cou_oclusio('quadres', {a: (Z.ajunta({n: P[n] for n in l}), d) for a, (l, d) in QUADRES.items()}, llocs)
    vol = Z.ARGS[Z.ARGS.index('--atles') + 1].split(',') if '--atles' in Z.ARGS else list(ATLES)
    cou_oclusio('trastos', {a: (Z.ajunta({n: P[n] for n in ATLES[a][0]}), ATLES[a][1]) for a in vol}, llocs)


main()
