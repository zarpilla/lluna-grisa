"""
Les sales de dins de la presa (presa.html), amb l'acabat definitiu: les mateixes caixes que el joc (sales.json, que surt de src/gris/presa/sales.ts),
amb materials de debò, els llums de cada sala i la llum d'aquests llums cuita.

    blender -b -P models/sales.py -- --render carpeta [--rapid] [--nomes vista]   imatges de control amb Cycles (vistes: les càmeres del joc)
    blender -b -P models/sales.py [-- --rapid]                                     public/sales: sales.glb, les textures i llum.json

Coordenades: les de sales.ts (x al llarg de la presa, y amunt, z del llac al riu); a Blender, (x, -z, y), com a cuina.py.

La llum: aquí dins no hi ha cel ni sol, només els llums. `_l` desa en el canal vermell quanta llum dels llums arriba a cada punt (directa i
rebots), en arrel quadrada i multiplicada per `guany` (llum.json), i el joc ho desfà. No depèn de la càmera: si es mou un llum o una paret,
s'ha de recoure. Les cares que no es poden veure (les de fora dels murs i les tapades per una altra caixa) no s'exporten.

Per refer sales.json (si canvien les caixes de sales.ts): obre presa.html i desa `JSON.stringify(__presa.caixes.llista)`.
"""
import math, os, sys, json, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, P, S, b, obj, tub

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'public', 'sales')
ARGS, RAPID = C.ARGS, C.RAPID
C.LLEU = True
CAIXES = json.load(open(os.path.join(AQUI, 'sales.json')))
rnd = random.Random(11)
FONS = 6.2
TONS = {'#8d8a82': 'mur', '#6f6c66': 'terra', '#9a978f': 'sostre', '#5b626a': 'ferro', '#a08a68': 'fusta', '#5c5546': 'llot', '#7c8a78': 'bomba',
        '#23211e': 'negre', '#55524c': 'tauler', '#66707a': 'armari', '#4b4f54': 'tauler', '#e6dfcd': 'paper'}
# cada caixa, a un dels atles segons on és: els de baix (la resclosa, les bombes, la gàbia i el túnel), el mig (comptadors i menjador),
# dalt (escales, oficines i caseta) i la pista (només es veu de lluny, darrere d'un vidre)
def atles_de(x, y, z, grup):
    if grup == 'pista' or x > 108.2: return 'pista'
    if y < 11.5 or x > 33.2: return 'baix'
    if y < 15.6 and x > 0.6: return 'mig'
    return 'dalt'
ATLES = {'baix': [], 'mig': [], 'dalt': [], 'pista': []}
DIFUSORS = []      # el vidre dels llums: no es cou, el joc el fa brillar
MIDES = {'baix': 4096, 'mig': 4096, 'dalt': 4096, 'pista': 1024}      # el color; la llum, la meitat
LLUMS = []          # (x, y, z, ample, fons, potència): els llums de sostre; el joc no els fa servir (són cuits)


def mats():
    K.mats()
    def sol(g):
        """L'alçada des del terra de la sala (atribut `sol` de cada caixa)."""
        a = g.n('ShaderNodeAttribute', attribute_name='sol'); return g.op('SUBTRACT', g.xyz()[2], a.outputs['Fac'])
    def encofrat(g, x, z, n):
        """Les marques de les taules de l'encofrat: franges horitzontals de 20 cm i juntes cada 2,4 m."""
        f = g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', z, g.op('MULTIPLY', n, .02)), .3)), .5))
        t = g.rampa(f, .47, .5)
        j = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', g.xyz()[0], g.xyz()[1]), 2.4)), .5)), .493, .499)
        return t, j
    # les parets: formigó encofrat, emblanquinat a dalt (pelat), un sòcol verd fosc a baix amb una ratlla, i humitat que puja del terra
    g = G('mur'); x, y, z = g.xyz(); h = sol(g); n1, n2, n3 = g.soroll(.7, 6), g.soroll(3.2, 8, .7), g.soroll(14, 4)
    fo = g.mes(g.rampa(n1, .3, .7), '#7b776f', '#99948a'); fo = g.mes(g.rampa(n2, .5, .75, 0, .45), fo, '#5f5b54')
    t, j = encofrat(g, x, z, n2); fo = g.mes(g.op('MULTIPLY', t, .12), fo, '#4f4b45'); fo = g.mes(g.op('MULTIPLY', j, .3), fo, '#45423d')
    calc = g.mes(n1, '#c9c4b6', '#dcd7ca'); pela = g.rampa(g.op('ADD', g.soroll(2.4, 8, .7), g.op('MULTIPLY', g.rampa(h, 1.4, 3.6), -.18)), .60, .63)
    dalt = g.mes(pela, calc, fo)
    socol = g.mes(n1, '#46594f', '#56695d'); socol = g.mes(g.rampa(g.soroll(4, 8, .7), .62, .66), socol, fo)
    vora = g.op('ADD', h, g.op('MULTIPLY', g.op('SUBTRACT', n3, .5), .006))
    col = g.mes(g.rampa(vora, 1.20, 1.205), socol, dalt); col = g.mes(g.op('MULTIPLY', g.rampa(vora, 1.20, 1.205), g.rampa(vora, 1.235, 1.23)), col, '#a79a63')
    hum = g.op('MULTIPLY', g.rampa(g.op('ADD', h, g.op('MULTIPLY', g.soroll(1.1, 6), .9)), 1.6, .3), .65); col = g.mes(hum, col, '#3d3a33', 'MULTIPLY')
    re = g.op('MULTIPLY', g.rampa(g.soroll(1., 5, .6, estira=(6, 6, .3)), .55, .72), .5); col = g.mes(re, col, '#5c5446')
    M['mur'] = g.fi(col, .9, g.op('SUBTRACT', g.op('MULTIPLY', n2, .6), g.op('ADD', g.op('MULTIPLY', t, .4), g.op('MULTIPLY', pela, .3))), .004, brut=.8, pols=.35)
    # el terra: formigó pintat d'un gris verdós, gastat pel pas, amb taques d'oli i juntes cada 3 m
    g = G('terra'); x, y, z = g.xyz(); n1, n2 = g.soroll(.9, 6), g.soroll(5, 8, .7)
    pint = g.mes(n1, '#5d635c', '#6c7369'); cru = g.mes(n2, '#7d7870', '#8f8a80')
    gast = g.rampa(g.op('ADD', g.soroll(1.6, 7, .65), g.op('MULTIPLY', n2, .25)), .52, .62); col = g.mes(gast, pint, cru)
    oli = g.op('MULTIPLY', g.rampa(g.soroll(.6, 4), .66, .72), .7); col = g.mes(oli, col, '#2b2924')
    jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', x, 3.)), .5)), .497, .4995); jy = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', y, 3.1)), .5)), .497, .4995)
    col = g.mes(g.op('MAXIMUM', jx, jy), col, '#2f2d29')
    M['terra'] = g.fi(col, g.rampa(gast, 0, 1, .55, .85), g.op('SUBTRACT', g.op('MULTIPLY', n2, .3), g.op('MAXIMUM', jx, jy)), .002, brut=.95, pols=.7)
    # el sostre: formigó emblanquinat, amb regalims de quan plou a dalt
    g = G('sostre'); n1 = g.soroll(.8, 6); col = g.mes(n1, '#b5b0a3', '#cbc6b9'); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(.5, 5), .6, .7), .6), col, '#8a7d62')
    M['sostre'] = g.fi(col, .93, g.soroll(9, 6), .002, brut=.6, pols=0)
    def pintat(nom, a, b_, rov, gasta='#6f4a32', q=.6, rug=.55, met=0.):
        g = G(nom); n1, n2 = g.soroll(1.2, 6), g.soroll(6, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.03), .35)), .7, .78); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .006, met, gasta=gasta, quantgasta=.7)
    pintat('ferro', '#40484f', '#525a61', '#6a4128'); pintat('armari', '#5d6a71', '#6f7d83', '#6a4128'); pintat('tauler', '#4c5450', '#5a635e', '#5e3d26', q=.3)
    pintat('bomba', '#5d7a67', '#6f8c78', '#6a4128', q=.45, rug=.45); pintat('groc', '#b48a2c', '#c99c38', '#5a3826', q=.5)
    g = G('llot'); n = g.soroll(2, 7, .7); M['llot'] = g.fi(g.mes(g.rampa(n, .3, .7), '#3e3d33', '#575446'), .35, n, .01, brut=.4, pols=0)
    g = G('llum'); M['llum'] = g.fi(g.mes(.0, '#f2e6cf', '#f2e6cf'), .4, pols=0, brut=0); t = g.t; t.nodes['bsdf'].inputs['Emission Color'].default_value = (1, .86, .66, 1); t.nodes['bsdf'].inputs['Emission Strength'].default_value = 6
    M['fusta'] = M['fusta_u']
    g = G('xapa'); x, y, z = g.xyz(); r1 = g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 95.)); r2 = g.op('SINE', g.op('MULTIPLY', g.op('SUBTRACT', x, y), 95.))
    bump = g.op('MULTIPLY', g.rampa(r1, .55, .9), g.rampa(r2, .55, .9)); n = g.soroll(4, 8, .7); col = g.mes(g.rampa(n, .3, .7), '#3e4246', '#575c60'); col = g.mes(g.op('MULTIPLY', bump, .4), col, '#7c8084')
    col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1.5, 6), .55, .7), .6), col, '#6a4128'); M['xapa'] = g.fi(col, .5, bump, .0015, .6, pols=.4)
    g = G('pintura'); n = g.soroll(3, 6); M['pintura'] = g.fi(g.mes(g.rampa(n, .3, .7), '#2f3431', '#3e4440'), .7, n, .0004, brut=.3, pols=.3)
    g = G('franja'); x, y, z = g.xyz(); f = g.rampa(g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 22.)), -.05, .05); n = g.soroll(5, 8, .7)
    col = g.mes(f, '#1f1e1c', '#c19a34'); col = g.mes(g.rampa(n, .62, .7), col, '#6d6a62'); M['franja'] = g.fi(col, .7, n, .0004, pols=.5)


# les escales de sales.ts (ESCALES i graons()): peu (x, y, z), quants graons, alt i fons de cada un, i d'on a on van de través
ESCALES = [((21.6, 2, 4.9), 27, 5 / 27, 6.1 / 27, 4.2, 5.6), ((1, 12, 4.95), 24, 4.4 / 24, .25, 4.15, 5.75), ((-6.2, 16.4, 1.3), 37, 6.8 / 37, 8.7 / 37, .5, 2.1)]


def graó(x, y, z, d, col, solida):
    if solida or col != '#5b626a': return False
    for (px, py, pz), n, alt, fons, z0, z1 in ESCALES:
        if abs(d - (z1 - z0)) < .01 and abs(z - (z0 + z1) / 2) < .01 and px - n * fons - .01 < x < px + .01: return True
    return False


def caixa(punts, mat, at):
    """Una peça de vuit cantons (three: x, y, z), en ordre: els quatre de sota i els quatre de sobre."""
    bm = bmesh.new(); vs = [bm.verts.new(P(*q)) for q in punts]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return obj('z', bm, mat, on=ATLES[at])


def escala(peu, n, alt, fons, z0, z1, at):
    """Una escala de ferro: dues zanques de planxa, els graons de xapa estriada (sense contrapetja) i un replà a dalt si cal."""
    px, py, pz = peu
    for i in range(n):
        x = px - (i + .5) * fons; y = py + (i + 1) * alt
        b(x, y - .035, (z0 + z1) / 2, fons + .015, .035, z1 - z0 - .03, 'xapa', bisell=.003, on=ATLES[at])
        b(px - (i + 1) * fons + .025, y - .085, (z0 + z1) / 2, .05, .05, z1 - z0 - .03, 'ferro', bisell=.003, on=ATLES[at])          # la costella de sota
    for zz in (z0 - .015, z1 + .015):                                     # les zanques, de terra fins a dalt
        a, c = (px + .05, py), (px - n * fons, py + n * alt); h_, t = .30, .012
        pts = [(a[0], a[1], zz - t), (c[0], c[1] - h_, zz - t), (c[0], c[1] - h_, zz + t), (a[0], a[1], zz + t)]
        pts += [(a[0] - .25, a[1] + .02 + .25 * alt / fons, zz - t), (c[0], c[1] + .05, zz - t), (c[0], c[1] + .05, zz + t), (a[0] - .25, a[1] + .02 + .25 * alt / fons, zz + t)]
        caixa([pts[0], pts[1], pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]], 'ferro', at)


def caixes():
    """Les caixes de sales.json, cadascuna amb el seu material i al seu atles."""
    for x, y, z, w, h, d, col, solida, gir, grup in CAIXES:
        if graó(x, y, z, d, col, solida): continue
        mat = TONS.get(col, 'mur'); at = atles_de(x, y + h / 2, z, grup)
        o = b(x, y, z, w, h, d, mat, bisell=.01 if mat in ('mur', 'terra', 'sostre') else .006, gir=gir, on=ATLES[at])
        sol_ = y if mat == 'mur' and h > 1.5 else y - 1
        o.data.attributes.new('sol', 'FLOAT', 'POINT').data.foreach_set('value', [sol_] * len(o.data.vertices))


def llum(x, y, z, w=1.2, d=.22, pot=55, at=None):
    """Un llum de sostre: la caixa, el difusor (que fa llum) i l'àrea que la cuina."""
    at = at or atles_de(x, y - .5, z, 'tot')
    b(x, y - .09, z, w + .06, .09, d + .06, 'ferro', on=ATLES[at]); b(x, y - .12, z, w, .03, d, 'llum', bisell=.004, on=DIFUSORS)
    for s in (-1, 1): b(x + s * w * .42, y - .02, z, .02, .02, .02, 'ferro', on=ATLES[at])
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w, d; l.energy = pot; l.color = (1, .84, .64)
    o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = P(x, y - .125, z); LLUMS.append((x, y, z, w, d, pot))


def llums():
    for x in (3.4, 7.6): llum(x, 11.1, 3.1)                                                   # 1 · la resclosa
    for x in (15, 20.5, 26, 31.2): llum(x, 10.6, 2.6, 1.6, .3, 140)                          # 2 · les bombes (alt)
    for x in (17.4, 23.5, 29): llum(x, 10.6, 5.2, 1.2, .22, 40)                              # (sobre la passera)
    for y in (4.6, 9.6, 14.6): llum(38.95, y, 5.2, .5, .18, 18, 'baix')                     # la gàbia: un a cada replà
    for x in (22.5, 26.5, 30.5): llum(x, 15.4, 3.1)                                           # 3 · els comptadors
    for x in (3, 7, 11, 15): llum(x, 15.4, 1.75, 1.2, .22, 45)                                # 5 · el menjador
    for x in (5, 13): llum(x, 15.4, 4.9, 1., .22, 30)                                          # (el passadís)
    for x in (-3.5, 3, 7.5, 14.5, 18, 21.5): llum(x, 20, 3.1, 1.2, .22, 65)                  # 6 · les oficines
    llum(11, 20, 3.1, 1.6, .3, 50)                                                             # (la taula de llum)
    llum(-17.8, 26.2, 3.1, 1., .22, 40)                                                        # 7 · la caseta
    llum(-10, 26.2, 1.15, .8, .2, 25, 'dalt')                                                  # (l'escala de dalt)
    for x in range(42, 99, 6): llum(x, 9.8, 4.35, .7, .16, 18, 'baix')                        # 4 · el túnel
    llum(104, 9.8, 4.35, 1.2, .22, 45, 'baix')
    for x, z in ((120, -6), (120, 14), (145, -6), (145, 14)): llum(x, 22, z, 3, .6, 4000, 'pista')


# ---- El que vesteix les sales: marcs a les portes, tubs pel sostre, caixes de llum, rètols i franges ----
PORTES = [('x', 10, 7, 3.3, 4.9, 2.3), ('x', 11.7, 7, 3.3, 4.9, 2.4), ('x', 33, 2, 2.4, 4.4, 2.4), ('x', 34.7, 2, 2.4, 4.4, 2.4), ('x', 34.7, 12, 2.4, 4.4, 2.4),
          ('x', 39, 7, 3.5, 5.2, 2.4), ('x', 33, 12, 2.4, 4.4, 2.4), ('x', 19.7, 12, 4.1, 5.7, 2.3), ('x', 18, 12, 4.1, 5.7, 2.3), ('x', .7, 12, 3.7, 6.2, 2.6),
          ('x', -6.5, 16.4, .5, 2.1, 2.3), ('x', -14.9, 23.2, .5, 2.1, 2.6), ('x', -21, 23.2, 2.4, 4, 2.3), ('x', 99.7, 7, 3.5, 5.2, 2.8), ('z', -.3, 7, 2.8, 8.2, 3.6)]
# (x0, x1, sostre, z del tub): les sales llargues, amb dos tubs a tocar de la paret del llac
SOSTRES = [(1, 10, 11.1, .3), (12, 33, 10.6, .3), (20, 33, 15.4, .3), (1, 18, 15.4, .3), (-6.2, 24, 20, .3), (39.3, 99.7, 9.8, 3.68), (-20.7, -14.9, 26.2, .3), (100, 108, 9.8, .8)]
# (text, x, y, z, mida, cap on mira): la pintura de les parets
RETOLS = [('COTA 7', 9.1, 9.7, 0, .28, 'z'), ('SALA DE BOMBES', 25.5, 8.7, 0, .5, 'z'), ('COTA 2', 13.4, 4.6, 0, .34, 'z'), ('MENJADOR', 9.6, 14.75, 0, .36, 'z'),
          ('OFICINES · COTA 16', 6, 19.25, 0, .34, 'z'), ('CASETA', -17.8, 25.5, 0, .3, 'z'), ('PISTA', 60, 9.0, 3.5, .3, 'z'), ('PISTA', 84, 9.0, 3.5, .3, 'z'),
          ('MUNTACÀRREGUES', 30.5, 9.2, 0, .3, 'z'), ('NO ES POT OBRIR AMB AIGUA', 5.5, 10.75, 0, .17, 'z')]


def marc(eix, on_, y0, a0, a1, h, at):
    """El marc de ferro d'una porta, a les dues cares de la paret (que fa 0,3)."""
    c = on_ + .15
    for a in (a0 - .045, a1 + .045):
        b(*(c, y0, a) if eix == 'x' else (a, y0, c), *((.38, h + .09, .09) if eix == 'x' else (.09, h + .09, .38)), 'ferro', on=ATLES[at])
    m = (a0 + a1) / 2; L = a1 - a0 + .18
    b(*(c, y0 + h, m) if eix == 'x' else (m, y0 + h, c), *((.38, .09, L) if eix == 'x' else (L, .09, .38)), 'ferro', on=ATLES[at])
    for s_ in (-1, 1):                                                       # la caixa de l'interruptor, a cada cara
        q = c + s_ * .19
        b(*(q, y0 + 1.25, a1 + .32) if eix == 'x' else (a1 + .32, y0 + 1.25, q), *((.06, .2, .14) if eix == 'x' else (.14, .2, .06)), 'armari', on=ATLES[at])


def tubs(x0, x1, sost, z, at):
    for k, (r, dz, dy, mat) in enumerate(((.075, 0, .25, 'ferro'), (.045, .22, .2, 'bomba'))):
        y = sost - dy - .02; tub([(x0 + .15, y, z + dz), (x1 - .15, y, z + dz)], r, mat, on=ATLES[at])
        x = x0 + .9 + k * .3
        while x < x1 - .5:
            b(x, y, z + dz, .05, sost - y, .04, 'ferro', bisell=.004, on=ATLES[at]); b(x, y - r - .02, z + dz, .05, .02, 2.2 * r, 'ferro', bisell=.004, on=ATLES[at]); x += 2.1


def retol(text, x, y, z, mida, cap, at):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = text; cu.size = mida; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .0015; cu.resolution_u = 3
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
    rot = Matrix.Rotation(math.pi / 2, 4, 'X'); bm.transform(Matrix.Translation(P(x, y, z + .006)) @ rot); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ATLES[at].append(obj('t', bm, 'pintura'))


def franja(x0, x1, y, z0, z1, at):
    b((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, .004, z1 - z0, 'franja', bisell=0, on=ATLES[at])


def brides(punts, r, mat, at, cada=2.8):
    """Les brides d'un tub recte: un anell una mica més gros cada `cada` metres."""
    for A, B in zip(punts, punts[1:]):
        A, B = Vector(A), Vector(B); L = (B - A).length; k = cada / 2
        while k < L - .3:
            q = A.lerp(B, k / L); d = (B - A).normalized() * .025; tub([tuple(q - d), tuple(q + d)], r * 1.45, 'ferro', on=ATLES[at]); k += cada


def canonades():
    # les bombes: quatre baixants de la paret del llac fins al tub del sostre, amb un colze
    for x in (13, 20.4, 25.3, 31.4):
        ps = [(x, 2, .3), (x, 10.1, .3), (x + .6, 10.31, .3)]; tub(ps, .085, 'bomba', on=ATLES['baix'], rodo=.35); brides(ps[:2], .085, 'bomba', 'baix', 2.2)
        b(x, 2, .3, .34, .08, .34, 'ferro', on=ATLES['baix'])                                   # el peu
    ps = [(12.3, 9.05, .22), (32.7, 9.05, .22)]; tub(ps, .06, 'ferro', on=ATLES['baix']); brides(ps, .06, 'ferro', 'baix', 3.1)
    for x in range(13, 33, 2): b(x, 8.9, .1, .04, .3, .2, 'ferro', bisell=.003, on=ATLES['baix'])
    # els comptadors: de cada rellotge en surt un tub de coure cap al sostre
    for x, y, r in ((24, 13.75, .3), (26.5, 13.75, .3), (29.6, 14.05, .62), (22, 14.1, .5), (31.6, 14.1, .4), (23.1, 14.6, .2), (25.2, 14.6, .2), (27.8, 14.6, .2)):
        tub([(x, y + r - .02, .27), (x, 15.0, .27), (x, 15.15, .12), (x, 15.4, .12)], .018, 'coure', on=ATLES['mig'], rodo=.08)
    # el menjador i les oficines: el tub de la calefacció, arran de terra, i els seus suports
    for x0, x1, y, at in ((1.2, 17.8, 12.14, 'mig'), (-6, 23.8, 16.54, 'dalt')):
        for dz in (.12, .22): tub([(x0, y + dz - .12, dz), (x1, y + dz - .12, dz)], .028, 'ferro', on=ATLES[at])
        x = x0 + .6
        while x < x1: b(x, y - .14, .15, .04, .14 + .12, .05, 'ferro', bisell=.003, on=ATLES[at]); x += 1.8
    # el túnel: una safata de cables a la paret del riu, amb tres cables
    b(69.5, 9.25, 5.06, 60.4, .02, .26, 'ferro', bisell=.004, on=ATLES['baix']); b(69.5, 9.25, 4.94, 60.4, .07, .015, 'ferro', bisell=.003, on=ATLES['baix'])
    for k, dz in enumerate((.0, .05, .1)): tub([(39.5, 9.29 + .006 * k, 5.0 + dz), (99.6, 9.29 + .006 * k, 5.0 + dz)], .016, 'negre', on=ATLES['baix'])
    for x in range(41, 100, 3): b(x, 9.27, 5.13, .03, .55, .03, 'ferro', bisell=.003, on=ATLES['baix'])


def vesteix():
    for eix, on_, y0, a0, a1, h in PORTES: marc(eix, on_, y0, a0, a1, h, atles_de(on_, y0 + 1, a0, 'tot'))
    for x0, x1, sost, z in SOSTRES: tubs(x0, x1, sost, z, atles_de((x0 + x1) / 2, sost - .5, z, 'tot'))
    for t, x, y, z, m, c in RETOLS: retol(t, x, y, z, m, c, atles_de(x, y, z, 'tot'))
    for (peu, n, alt, fons, z0, z1), at in zip(ESCALES, ('baix', 'dalt', 'dalt')): escala(peu, n, alt, fons, z0, z1, at)
    canonades()
    franja(15.22, 15.48, 7, 0, 4.1, 'baix'); franja(15.22, 15.48, 7, 5.7, FONS, 'baix'); franja(-5.25, -5.0, 16.4, 4.15, 5.75, 'dalt'); franja(-14.9, -14.65, 23.2, .5, 2.1, 'dalt')


def neteja():
    """Treu les cares que no es veuen: les que miren cap a fora (el raig no topa amb res) i les tapades (topa de seguida)."""
    tots = [o for v in ATLES.values() for o in v]; bm = bmesh.new()
    for o in tots: bm.from_mesh(o.data)
    bvh = BVHTree.FromBMesh(bm); bm.free(); n0 = n1 = 0
    for o in tots:
        bm = bmesh.new(); bm.from_mesh(o.data); fora = []
        for f in bm.faces:
            c, nn = f.calc_center_median(), f.normal; n0 += 1
            t = nn.orthogonal().normalized(); u = nn.cross(t); vis = False
            punts = [c] + [c.lerp(v.co, .85) for v in f.verts]                       # el centre i prop de cada cantó
            dirs = [nn] + [(nn + (t * math.cos(a) + u * math.sin(a)) * k).normalized() for k in (.6, 1.8) for a in (0, 1.57, 3.14, 4.71)]
            for p_ in punts:
                for d_ in dirs:
                    hit = bvh.ray_cast(p_ + nn * .003, d_, 400)
                    if hit[0] is not None and hit[3] > .004: vis = True; break
                if vis: break
            if not vis: fora.append(f)
        n1 += len(fora); bmesh.ops.delete(bm, geom=fora, context='FACES'); bm.to_mesh(o.data); bm.free()
    print('cares', n0, 'fora', n1, flush=True)


def desplega(o, marge=.0008):
    """Com C.desplega, però el que la càmera mira de lluny o mai de cara (el sostre, la paret del costat del riu) té menys texels."""
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    uv = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = uv; uv.active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    d, uvd = o.data, o.data.uv_layers['bake'].data; nm = [q.material.name for q in o.material_slots]
    for p_ in d.polygons:
        k = .45 if nm[p_.material_index] == 'sostre' or p_.normal.z < -.7 else .55 if p_.normal.y > .7 else 1.
        if k < 1:
            for l in p_.loop_indices: uvd[l].uv *= k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=marge, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')


def suau(a, r=2):
    """Treu el gra de la llum cuita: una mitjana de (2r+1)² píxels, només dins de cada illa (on hi ha llum)."""
    m = (a > 0).astype(np.float32); sa, sm = a.copy(), m.copy()
    for eix in (0, 1):
        sa = sum(np.roll(sa, k, eix) for k in range(-r, r + 1)); sm = sum(np.roll(sm, k, eix) for k in range(-r, r + 1))
    return np.where(m > 0, sa / np.maximum(sm, 1e-6), 0)


def cou():
    """Els atles: color i llum (`_l`); i sales.glb amb una malla per atles i els difusors."""
    os.makedirs(OUT, exist_ok=True); C.OUT = OUT
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    units, guany = {}, {}
    for nom, objs in ATLES.items(): units[nom] = o = C.uneix(objs, nom); desplega(o)
    for nom, o in units.items():
        d = MIDES[nom] // (4 if RAPID else 1)
        C.cycles(16); C.desa(C.cuina_([o], nom, d, 'EMIT', 'color'), nom + '.webp', 88)
        C.cycles(32 if RAPID else 256)
        a = C.pix(C.cuina_([o], nom + '_l', d // 2, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, flotant=True, marge=10))[..., :3].mean(2)
        a = suau(a)
        g_ = .92 / max(np.percentile(a[a > 0], 99.5), 1e-4); guany[nom] = float(g_)
        y = np.clip(a * g_, 0, 1) ** .5; im = bpy.data.images.new(nom + '_l', d // 2, d // 2); im.colorspace_settings.name = 'sRGB'
        im.pixels.foreach_set(np.stack([y, y, y, np.ones_like(y)], 2).astype(np.float32).ravel()); C.desa(im, nom + '_l.webp', 93)
        print('llum', nom, 'mitjana', float(a[a > 0].mean()), 'guany', g_, flush=True)
    json.dump({'guany': guany, 'llums': LLUMS}, open(os.path.join(OUT, 'llum.json'), 'w'))
    dif = C.uneix(DIFUSORS, 'difusors'); nu = bpy.data.materials.new('nu'); tots = list(units.values()) + [dif]
    bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        o.data.materials.clear(); o.data.materials.append(nu); o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
        for at in [at.name for at in o.data.attributes if at.name in ('sol', 'loc')]: o.data.attributes.remove(o.data.attributes[at])
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'sales.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print('SALES', {o.name: len(o.data.polygons) for o in tots}, flush=True)


def imatges():
    """Les vistes de control, des de les càmeres del joc."""
    C.cycles(32 if RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; S.render.resolution_x, S.render.resolution_y = 1280, 720
    VISTES = {'resclosa': ((1.45, 10.4, 5.75), (6.6, 8, 2.2), 64), 'bombes': ((30, 5.1, 5.75), (22, 2.8, 2.6), 57), 'bombes2': ((23.5, 10.1, 5.75), (15.5, 7.8, 2.6), 57),
              'gabia': ((35.35, 9.45, 5.0), (37.4, 7.9, 1.6), 70), 'tunel': ((75, 9.2, 4.9), (70.5, 8, 4.35), 57), 'comptadors': ((27.3, 14.85, 5.8), (23, 13.1, 1.6), 57),
              'menjador': ((5, 14.8, 5.8), (11.5, 13.1, 3), 57), 'oficines': ((4, 19.1, 5.7), (10.5, 17.3, 2.6), 57), 'replà': ((1.6, 19.3, 5.7), (-5.5, 17.2, 1.8), 62),
              'caseta': ((-15.15, 25.8, 5.8), (-19.4, 24.1, 2.4), 64), 'vidre': ((100.3, 9.4, 7.7), (122, 8.4, 3), 58)}
    for nom, (a, q, f) in VISTES.items():
        if '--nomes' in ARGS and nom not in ARGS[ARGS.index('--nomes') + 1].split(','): continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


def main():
    mats(); caixes(); llums(); vesteix(); neteja()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in ARGS: return imatges()
    cou()


main()
