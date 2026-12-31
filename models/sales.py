"""
Les sales de dins de la presa (presa.html), amb l'acabat definitiu: les mateixes caixes que el joc (sales.json, que surt de src/gris/presa/sales.ts),
amb materials de debò, els llums de cada sala i la llum d'aquests llums cuita.

    blender -b -P models/sales.py -- --render carpeta [--rapid] [--nomes vista]   imatges de control amb Cycles (vistes: les càmeres del joc)
    blender -b -P models/sales.py [-- --rapid] [-- --atles dalt]                    public/sales: sales.glb, les textures i llum.json (`--atles`: només es couen aquests;
                                                                                    abans: node eines/comprimeix.mjs --desfes sales/sales)

Coordenades: les de sales.ts (x al llarg de la presa, y amunt, z del llac al riu); a Blender, (x, -z, y), com a cuina.py.

La llum: aquí dins no hi ha cel ni sol, només els llums. `_l` desa en el canal vermell quanta llum dels llums arriba a cada punt (directa i
rebots), en arrel quadrada i multiplicada per `guany` (llum.json), i el joc ho desfà. No depèn de la càmera: si es mou un llum o una paret,
s'ha de recoure. Les cares que no es poden veure (les de fora dels murs i les tapades per una altra caixa) no s'exporten.

Per refer sales.json (si canvien les caixes de sales.ts): `npx tsx models/caixes-presa.mts`.
"""
import math, os, sys, json, random, struct, subprocess
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textos import text
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import textos
import carrer as K
from cuina import G, M, P, S, b, obj, tub

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'public', 'sales')
ARGS, RAPID = C.ARGS, C.RAPID
C.LLEU = True
CAIXES = json.load(open(os.path.join(AQUI, 'sales.json')))
CANTINA = '--sense-cantina' not in ARGS
NOMES = None                                          # cisterna.py --nomes: només aquests atles es couen; els altres es queden (textures i guany)
rnd = random.Random(11)
FONS = 6.2; PISOS = (1.2, 2, 7, 12, 16.4, 23.2)      # els terres de la presa
TONS = {'#61666a': 'moll', '#8d8a82': 'mur', '#6f6c66': 'terra', '#9a978f': 'sostre', '#5b626a': 'ferro', '#a08a68': 'fusta', '#5c5546': 'llot', '#7c8a78': 'bomba',
        '#23211e': 'negre', '#55524c': 'tauler', '#66707a': 'armari', '#4b4f54': 'tauler', '#e6dfcd': 'paper', '#d2cdbf': 'esmalt', '#7a6a52': 'armari'}
# les caixes que fan de cos (el joc hi topa) però que aquí es fan de debò: la bomba, l'armari, la taula de llum, la calaixera i la consola de la caseta
MODEL = {'#7c8a78', '#66707a', '#4b4f54', '#7a6a52'}
# cada caixa, a un dels atles segons on és: els de baix (la resclosa, les bombes, la gàbia i el túnel), el mig (comptadors i menjador),
# dalt (escales, oficines i caseta) i la pista (només es veu de lluny, darrere d'un vidre)
def atles_de(x, y, z, grup):
    if grup == 'pista' or x > 108.2: return 'pista'
    if y < 11.5 or x > 33.2: return 'baix'
    if y < 15.6 and x > 0.6: return 'mig'
    return 'dalt'
ATLES = {'baix': [], 'mig': [], 'dalt': [], 'pista': []}
DIFUSORS = []      # el vidre dels llums: no es cou, el joc el fa brillar
MIDES = {'baix': 4096, 'mig': 4096, 'dalt': 4096, 'pista': 4096}      # el color; la llum, la meitat
PES = {}           # material → quants texels té, respecte dels altres (desplega); si no hi és, segons cap on mira
EXTRA = {}         # atles → una funció(malla, mida) que en cou una altra llum a part (proa.py) i en torna el guany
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
    calc = g.mes(n1, '#c9c4b6', '#dcd7ca'); pela = g.rampa(g.op('ADD', g.soroll(4.5, 9, .72), g.op('MULTIPLY', g.rampa(h, 1.4, 3.6), -.18)), .64, .66)
    dalt = g.mes(pela, calc, fo)
    socol = g.mes(n1, '#46594f', '#56695d'); socol = g.mes(g.rampa(g.soroll(4, 8, .7), .62, .66), socol, fo)
    vora = g.op('ADD', h, g.op('MULTIPLY', g.op('SUBTRACT', n3, .5), .006))
    col = g.mes(g.rampa(vora, 1.20, 1.205), socol, dalt); col = g.mes(g.op('MULTIPLY', g.rampa(vora, 1.20, 1.205), g.rampa(vora, 1.235, 1.23)), col, '#a79a63')
    hum = g.op('MULTIPLY', g.rampa(g.op('ADD', h, g.op('MULTIPLY', g.soroll(2.6, 8, .65), .8)), 1.25, .2), .45); col = g.mes(hum, col, '#3d3a33', 'MULTIPLY')
    re = g.op('MULTIPLY', g.rampa(g.soroll(1., 5, .6, estira=(9, 9, .35)), .58, .74), .38); col = g.mes(re, col, '#5c5446')
    M['mur'] = g.fi(col, .9, g.op('SUBTRACT', g.op('MULTIPLY', n2, .6), g.op('ADD', g.op('MULTIPLY', t, .4), g.op('MULTIPLY', pela, .3))), .004, brut=.8, pols=.35)
    # el terra: formigó pintat d'un gris verdós, gastat pel pas, amb taques d'oli i juntes cada 3 m
    g = G('terra'); x, y, z = g.xyz(); n1, n2 = g.soroll(.9, 6), g.soroll(5, 8, .7)
    pint = g.mes(n1, '#5d635c', '#6c7369'); cru = g.mes(n2, '#7d7870', '#8f8a80')
    gast = g.rampa(g.op('ADD', g.soroll(3.6, 9, .72), g.op('MULTIPLY', n2, .25)), .56, .68); col = g.mes(g.op('MULTIPLY', gast, .3), pint, cru)
    oli = g.op('MULTIPLY', g.rampa(g.soroll(1.9, 8, .6), .68, .74), .4); col = g.mes(oli, col, '#2b2924')
    jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', x, 3.)), .5)), .497, .4995); jy = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', y, 3.1)), .5)), .497, .4995)
    col = g.mes(g.op('MAXIMUM', jx, jy), col, '#2f2d29')
    M['terra'] = g.fi(col, g.rampa(gast, 0, 1, .55, .85), g.op('SUBTRACT', g.op('MULTIPLY', n2, .3), g.op('MAXIMUM', jx, jy)), .002, brut=.95, pols=.25)
    # el sostre: formigó emblanquinat, amb regalims de quan plou a dalt
    g = G('sostre'); n1 = g.soroll(.8, 6); col = g.mes(n1, '#b5b0a3', '#cbc6b9'); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1.4, 8, .65), .6, .72), .32), col, '#8a7d62')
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
    pintat('grecada', '#79837f', '#8b9591', '#6a4a32', q=.35, rug=.5)
    pintat('portaf', '#5a2c22', '#6e3a2c', '#2e1f18', q=.45, rug=.55)
    pintat('abric', '#2d3a4f', '#3a4a63', '#1d2430', gasta=None, q=.2, rug=.45); pintat('abric2', '#8a6a2c', '#a5823a', '#4a3a20', gasta=None, q=.2, rug=.45)
    g = G('moll'); x, y, z = g.xyz(); n1 = g.soroll(1.1, 6); col = g.mes(g.rampa(n1, .3, .7), '#5f6460', '#6c716c')      # la planxa del moll de la pista, a peces d'1,2 m (cabal_t, a terminal.py)
    j = g.op('MAXIMUM', *(g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', q, 1.2)), .5)), .493, .499) for q in (x, y))); col = g.mes(j, col, '#3e423f')
    taca = g.rampa(g.soroll(.5, 4), .62, .66); col = g.mes(g.op('MULTIPLY', taca, .5), col, '#3b403d'); M['moll'] = g.fi(col, g.rampa(taca, 0, 1, .5, .15), g.op('SUBTRACT', 0., j), .001, pols=0, brut=.5)
    g = G('formigo'); n, m_ = g.soroll(1.6, 7), g.soroll(26, 7, .7); col = g.mes(g.rampa(n, .3, .7), '#77726a', '#969086'); col = g.mes(g.op('MULTIPLY', g.rampa(m_, .58, .7), .5), col, '#55514a'); M['formigo'] = g.fi(col, .93, m_, .0025, pols=.4, brut=.8)
    pintat('llauto', '#6f6040', '#877550', '#4a3b22', gasta='#c9ac66', q=.4, rug=.4)
    g = G('manega'); n = g.soroll(5, 8, .7); M['manega'] = g.fi(g.mes(g.rampa(n, .35, .7), '#1d1e1f', '#34342f'), .5, n, .001, brut=.5, pols=.5)
    g = G('goma'); n = g.soroll(8, 6); M['goma'] = g.fi(g.mes(n, '#191918', '#262523'), .55, n, .001, pols=.6)
    g = G('bota'); n = g.soroll(3, 6); M['bota'] = g.fi(g.mes(g.rampa(n, .3, .7), '#2a3128', '#3a4336'), .38, g.soroll(9, 6), .0008, pols=.5, brut=.9)
    g = G('corda'); n = g.soroll(40, 4); M['corda'] = g.fi(g.mes(n, '#7d6c50', '#a08d6c'), .9, n, .002, brut=.8, pols=.3)
    pintat('draga', '#56606a', '#6a747e', '#3b2a22', q=.35, rug=.5); pintat('draga2', '#3e454d', '#4c545c', '#3b2a22', q=.3, rug=.5)
    g = G('pintura'); n = g.soroll(3, 6); M['pintura'] = g.fi(g.mes(g.rampa(n, .3, .7), '#2f3431', '#3e4440'), .7, n, .0004, brut=.3, pols=.3)
    g = G('franja'); x, y, z = g.xyz(); f = g.rampa(g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 22.)), -.05, .05); n = g.soroll(5, 8, .7)
    col = g.mes(f, '#1f1e1c', '#c19a34'); col = g.mes(g.rampa(n, .62, .7), col, '#6d6a62'); M['franja'] = g.fi(col, .7, n, .0004, pols=.5)


# les escales de sales.ts (ESCALES i graons()): peu (x, y, z), quants graons, alt i fons de cada un, i d'on a on van de través
ESCALES = [((21.6, 2, 4.9), 27, 5 / 27, 6.1 / 27, 4.2, 5.6), ((1, 12, 4.95), 24, 4.4 / 24, .25, 4.15, 5.75), ((-6.2, 16.4, 1.3), 37, 6.8 / 37, 8.7 / 37, .5, 2.1)]


def graó(x, y, z, d, col, solida):
    if col != '#5b626a': return False          # (l'últim graó topa, 1695)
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


FETA = lambda x, y: (11.9 < y < 12.8 and 1 < x < 9.7) or (16.3 < y < 17.4 and 2 < x < 7)


def caixes():
    """Les caixes de sales.json, cadascuna amb el seu material i al seu atles."""
    for x, y, z, w, h, d, col, solida, gir, grup in CAIXES:
        if graó(x, y, z, d, col, solida): continue
        if col in MODEL or (col == '#5b626a' and abs(x + 16.2) < .05 and abs(z - 5.3) < .05): continue
        if col == '#a08a68' and abs(x + 18.35) < .05 and abs(z - 4.85) < .05: continue                    # la caixa de la caseta: caixa_fusta()
        if col in ('#a08a68', '#d2cdbf', '#e6dfcd') and FETA(x, y): continue                              # la taula, els bancs, la cuineta i els escriptoris: mobles()
        if col == '#8d8a82' and y == 2 and z in (1, 2) and x in (17.5, 28.5, 18.55): continue                 # (1750) els daus dels dipòsits i del tub: diposits()
        mat = TONS.get(col, 'mur'); at = atles_de(x, y + h / 2, z, grup)
        o = b(x, y, z, w, h, d, mat, bisell=.01 if mat in ('mur', 'terra', 'sostre') else .006, gir=gir, on=ATLES[at])
        # la ratlla del sòcol es mesura des del terra de la sala: una llinda (o el tros de damunt d'una porta) no en té (1722)
        sol_ = y if at == 'pista' else max([p for p in PISOS if p <= y + .01], default=y) if mat == 'mur' and h > 1.5 else y - 1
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
    for x in (113, 125):
        for z in (-6, 3, 12): llum(x, PH - .62, z, 2.4, .5, 1000, 'pista')                      # (penjats de les bigues)
    ombra_guarda()


# ---- El que vesteix les sales: marcs a les portes, tubs pel sostre, caixes de llum, rètols i franges ----
PORTES = [('x', 10, 7, 3.3, 4.9, 2.3), ('x', 11.7, 7, 3.3, 4.9, 2.4), ('x', 33, 2, 2.4, 4.4, 2.4), ('x', 34.7, 2, 2.4, 4.4, 2.4), ('x', 34.7, 12, 2.4, 4.4, 2.4),
          ('x', 39, 7, 3.5, 5.2, 2.4), ('x', 33, 12, 2.4, 4.4, 2.4), ('x', 19.7, 12, 4.1, 5.7, 2.3), ('x', 18, 12, 4.1, 5.7, 2.3), ('x', .7, 12, 3.7, 6.2, 2.6),
          ('x', -6.5, 16.4, .5, 2.1, 2.3), ('x', -14.9, 23.2, .5, 2.1, 2.6), ('x', -21, 23.2, 2.4, 4, 2.3), ('x', 99.7, 7, 3.5, 5.2, 2.8), ('z', -.3, 7, 2.8, 8.2, 3.6)]
# (x0, x1, sostre, z del tub): les sales llargues, amb dos tubs a tocar de la paret del llac
SOSTRES = [(1, 10, 11.1, .3), (12, 33, 10.6, .3), (20, 33, 15.4, .3), (1, 18, 15.4, .3), (-6.2, 24, 20, .3), (39.3, 99.7, 9.8, 3.68), (-20.7, -14.9, 26.2, .3), (100, 108, 9.8, .8)]
# (text, x, y, z, mida, cap on mira): la pintura de les parets
# (1849) només les cotes: un rètol que diu el nom del lloc on ja ets sobra
RETOLS = [(text('cota74'), 9.1, 9.7, 0, .28, 'z'), (text('cota69'), 13.4, 4.6, 0, .34, 'z'), (text('cota83'), 6, 19.25, 0, .34, 'z')]


def marc(eix, on_, y0, a0, a1, h, at):
    """El marc de ferro d'una porta, a les dues cares de la paret (que fa 0,3). (1828) Surt un centímetre cap a dins de l'obertura: al mateix pla que la paret, pampalluguejava."""
    c = on_ + .15
    for a in (a0 - .035, a1 + .035):
        b(*(c, y0, a) if eix == 'x' else (a, y0, c), *((.38, h + .09, .09) if eix == 'x' else (.09, h + .09, .38)), 'ferro', on=ATLES[at])
    m = (a0 + a1) / 2; L = a1 - a0 + .18
    b(*(c, y0 + h - .01, m) if eix == 'x' else (m, y0 + h - .01, c), *((.38, .09, L) if eix == 'x' else (L, .09, .38)), 'ferro', on=ATLES[at])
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
    loc = textos.punts(bm); rot = Matrix.Rotation(math.pi / 2, 4, 'X'); bm.transform(Matrix.Translation(P(x, y, z + .006)) @ rot); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ATLES[at].append(textos.marca(obj('t', bm, 'pintura'), text, mida, 1, loc))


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


def cil(x, y, z, r, l, eix, mat, at, n=24):
    """Un cilindre de radi r i llargada l, que comença a (x, y, z) i va cap a +eix ('x', 'y' o 'z')."""
    e = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[eix]; return C.torn(x, y, z, [(0, 0), (r, 0), (r, l), (0, l)], mat, n, e, ATLES[at])


def anell(x, y, z, r, eix, mat, at, gruix=.03, ample=.04):
    e = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[eix]; return C.torn(x, y, z, [(r - .01, 0), (r + gruix, 0), (r + gruix, ample), (r - .01, ample)], mat, 32, e, ATLES[at])


def caixa_fusta(x, y, z, on, w=.5, h=.45):
    """(1673) Una caixa d'embalar: tres taulons per cara amb escletxes, muntants als cantons, la tapa de quatre posts amb dos travessers (una de soltada) i dues
    nanses de corda. Fa el mateix que la caixa del joc, que és on es topa."""
    m = w / 2; b(x, y + .03, z, w - .07, h - .07, w - .07, 'negre', on=on)                                      # el fons fosc que es veu per les escletxes
    for k in range(3):
        yy = y + .025 + k * .134
        for s in (-1, 1):
            b(x, yy, z + s * (m - .022), w - .05, .122, .018, 'fusta_u', bisell=.004, gir=(k - 1) * s * .006, on=on)
            b(x + s * (m - .022), yy, z, .018, .122, w - .05, 'fusta_v', bisell=.004, gir=(1 - k) * s * .006, on=on)
    for sx in (-1, 1):
        for sz in (-1, 1):                                                                                      # els muntants, per fora, i els claus
            b(x + sx * (m - .035), y, z + sz * (m - .006), .07, h - .025, .012, 'fusta_y', bisell=.003, on=on); b(x + sx * (m - .006), y, z + sz * (m - .035), .012, h - .025, .07, 'fusta_y', bisell=.003, on=on)
            for k in range(3):
                for d in (-.016, .016): b(x + sx * (m - .035) + d, y + .08 + k * .134, z + sz * (m + .001), .007, .007, .003, 'ferro', bisell=0, on=on)
    for k in range(4):                                                                                          # la tapa: la tercera post s'ha desclavat d'un cap
        b(x, y + h - .025 + (.004 if k == 2 else 0), z - m + .066 + k * .123, w + .01, .018, .115, 'fusta_u', bisell=.004, gir=.05 if k == 2 else (k % 2) * .008, on=on)
    for s in (-1, 1): b(x + s * .15, y + h - .008, z, .055, .014, w - .02, 'fusta_v', bisell=.003, on=on)
    for s in (-1, 1): tub([(x + s * (m + .002), y + .3, z - .08), (x + s * (m + .02), y + .26, z - .06), (x + s * (m + .024), y + .235, z), (x + s * (m + .02), y + .26, z + .06), (x + s * (m + .002), y + .3, z + .08)], .009, 'corda', on=on, rodo=.02)


def cadira(x, y, z, gir, at):
    """Una cadira de tub i fusta corbada: el seient, el respatller i quatre potes obertes. Mira cap a -z si `gir` és 0."""
    c, s_ = math.cos(gir), math.sin(gir); q = lambda u, v, w: (x + u * c + w * s_, y + v, z - u * s_ + w * c); L = ATLES[at]
    b(x, y + .45, z, .4, .02, .39, 'fusta', bisell=.008, gir=gir, on=L); p = q(0, .72, .2); b(p[0], p[1], p[2], .38, .15, .016, 'fusta', bisell=.006, gir=gir, tomba=0, on=L)
    for u in (-.175, .175):
        tub([q(u, 0, .22), q(u, .44, .17), q(u, .88, .225)], .011, 'ferro', on=L, rodo=.1); tub([q(u, 0, -.2), q(u, .435, -.16), q(u, .435, .17)], .011, 'ferro', on=L, rodo=.04)
        for w in (.22, -.2): p = q(u, 0, w); C.torn(p[0], p[1], p[2], [(0, 0), (.015, 0), (.015, .025), (0, .025)], 'goma', 10, None, L)
    tub([q(-.175, .2, -.18), q(.175, .2, -.18)], .008, 'ferro', on=L)


def mobles():
    """(1698) El menjador i els escriptoris. Fan el mateix que les caixes del joc."""
    L = ATLES['mig']
    # la taula de la cantina: el sobre de cinc posts, cantell de llautó i tres cavallets de ferro
    for k in range(5): b(7.1, 12.745, 1.14 + k * .28, 5.0, .035, .274, 'fusta_u', bisell=.005, on=L)
    for zz in (.995, 2.405): b(7.1, 12.735, zz, 5.0, .048, .012, 'llauto', bisell=.002, on=L)
    for x in (5.0, 7.1, 9.2):
        for s_ in (-1, 1): tub([(x, 12, 1.7 + s_ * .55), (x, 12.7, 1.7 + s_ * .34)], .022, 'ferro', on=L); b(x, 12, 1.7 + s_ * .55, .08, .012, .08, 'ferro', bisell=.003, on=L)
        b(x, 12.695, 1.7, .05, .04, 1.2, 'ferro', bisell=.004, on=L); tub([(x, 12.22, 1.7 - .48), (x, 12.22, 1.7 + .48)], .016, 'ferro', on=L)
    tub([(5, 12.22, 1.7), (9.2, 12.22, 1.7)], .016, 'ferro', on=L)
    for z0 in (.42, 2.62):                                                             # els dos bancs
        for k in range(2): b(7.05, 12.415, z0 + .078 + k * .164, 4.5, .034, .156, 'fusta_u', bisell=.007, on=L)
        for x in (5.15, 7.05, 8.95):
            for s_ in (-1, 1): tub([(x, 12, z0 + .16 + s_ * .17), (x, 12.4, z0 + .16 + s_ * .1)], .015, 'ferro', on=L)
            b(x, 12.395, z0 + .16, .045, .02, .28, 'ferro', bisell=.003, on=L); tub([(x, 12.16, z0 + .02), (x, 12.16, z0 + .3)], .011, 'ferro', on=L)
    # la cuineta: el sòcol, tres portes i un calaix, el taulell d'acer amb la pica i els fogons, i les rajoles de darrere
    b(2.05, 12, .3, 1.64, .1, .54, 'negre', on=L); b(2.05, 12.1, .31, 1.7, .76, .6, 'esmalt', bisell=.006, on=L); b(2.05, 12.86, .325, 1.74, .035, .65, 'acer', bisell=.006, on=L)
    for k, x in enumerate((1.49, 2.05, 2.61)):
        b(x, 12.13, .618, .54, .5 if k == 1 else .7, .02, 'esmalt', bisell=.006, on=L); b(x + (.0 if k == 1 else .19 * (1 - k)), 12.5 if k == 1 else 12.6, .64, .16 if k == 1 else .02, .02 if k == 1 else .14, .02, 'acer', bisell=.006, on=L)
    b(2.05, 12.66, .618, .54, .17, .02, 'esmalt', bisell=.006, on=L)
    b(2.45, 12.893, .33, .44, .006, .4, 'negre', bisell=.002, on=L); anell_q = [(2.23, .13), (2.67, .13), (2.67, .53), (2.23, .53), (2.23, .13)]; tub([(x, 12.9, z) for x, z in anell_q], .009, 'acer', on=L, rodo=.03)
    tub([(2.45, 12.89, .09), (2.45, 13.12, .09), (2.45, 13.16, .2), (2.45, 13.1, .27)], .012, 'acer', on=L, rodo=.05)
    for x in range(8):
        for y in range(3): b(1.31 + x * .212, 12.9 + y * .152, .008, .208, .148, .012, 'esmalt', bisell=.003, on=L)
    # els dos escriptoris: el sobre, un bloc de calaixos a la dreta, les potes a l'esquerra, el travesser de darrere i la cadira
    L = ATLES['dalt']
    for i in range(2):
        x = 3.2 + i * 2.6; b(x, 17.255, 1.1, 2.0, .045, 1.2, 'fusta_u', bisell=.008, on=L); b(x, 17.3, 1.1, 1.5, .006, .8, 'tauler', bisell=.002, on=L); b(x, 16.75, .6, 1.8, .5, .02, 'fusta_u', bisell=.004, on=L)
        b(x + .7, 16.5, 1.08, .46, .75, 1.0, 'armari', bisell=.006, on=L); b(x + .7, 16.4, 1.08, .4, .1, .9, 'negre', on=L)
        for k, (y, h) in enumerate(((16.52, .32), (16.86, .17), (17.05, .17))): b(x + .7, y, 1.59, .43, h - .015, .02, 'armari', bisell=.005, on=L); b(x + .7, y + h * .55, 1.612, .13, .018, .022, 'acer', bisell=.005, on=L)
        for zz in (.6, 1.6): b(x - .92, 16.4, zz, .05, .86, .05, 'ferro', bisell=.005, on=L)
        b(x - .92, 16.55, 1.1, .03, .03, .96, 'ferro', bisell=.004, on=L); cadira(x, 16.4, 2.0, .25 - i * .6, 'dalt')


def cantina():
    """(1838) L'altra meitat del menjador: el taulell de servei amb l'aigua comptada, la nevera, una taula petita amb la partida a mitges i dues jaquetes."""
    M_ = 'mig'; L = ATLES[M_]; T_ = lambda x, y, z, p, mat, n=20, e=None: C.torn(x, y, z, p, mat, n, e, L)
    # el taulell: el sòcol, el cos esmaltat amb quatre portes, el sobre d'acer i la barana on corren les safates
    x0, x1, z0, z1 = 12.0, 14.8, .3, .92; X = (x0 + x1) / 2; W = x1 - x0
    b(X, 12, .6, W - .1, .1, .5, 'negre', on=L); b(X, 12.1, .6, W - .04, .76, .58, 'esmalt', bisell=.006, on=L); b(X, 12.86, .61, W, .035, .64, 'acer', bisell=.006, on=L); b(X, 12.895, .295, W, .1, .015, 'acer', bisell=.004, on=L)
    for k in range(4): xx = x0 + .37 + k * .687; b(xx, 12.14, .895, .65, .68, .02, 'esmalt', bisell=.006, on=L); b(xx + (.26 if k % 2 == 0 else -.26), 12.55, .915, .02, .16, .02, 'acer', bisell=.006, on=L)
    for dz in (1.02, 1.1, 1.18): tub([(x0 + .02, 12.84, dz), (x1 - .02, 12.84, dz)], .011, 'acer', on=L)
    for xx in (x0 + .25, X, x1 - .25): b(xx, 12.815, 1.06, .025, .02, .28, 'acer', bisell=.003, on=L)
    # a sobre: les safates, els plats, els gots de cap per avall i els coberts
    for k in range(9): b(12.42 + .006 * ((k * 7) % 5 - 2), 12.896 + k * .012, .6 + .005 * ((k * 5) % 4 - 2), .42, .008, .3, 'tauler' if k % 3 else 'ferro', bisell=.003, gir=.02 * ((k * 3) % 5 - 2), on=L)
    b(12.42, 13.0, .6, .42, .02, .3, 'tauler', bisell=.006, gir=.05, on=L)
    for k in range(8): T_(12.92, 12.896 + k * .016, .58, [(0, 0), (.07, 0), (.125, .014), (.125, .018), (.066, .006), (0, .006)], 'esmalt', 26)
    for k in range(4): T_(13.18, 12.896 + k * .022, .5, [(0, 0), (.04, 0), (.08, .05), (.077, .05), (.036, .005), (0, .005)], 'esmalt', 24)
    for k, (dx, dz) in enumerate(((0, 0), (.085, .01), (.17, -.005), (.04, .085), (.13, .09))): T_(13.4 + dx, 12.896, .5 + dz, [(0, .09), (.03, .09), (.035, 0), (.032, 0), (.028, .086), (0, .086)], 'vidre', 16)
    b(13.45, 12.896, .76, .3, .012, .17, 'fusta', on=L)
    for dx, dz, w, d in ((0, -.08, .3, .012), (0, .08, .3, .012), (-.145, 0, .012, .17), (.145, 0, .012, .17), (0, 0, .012, .16)): b(13.45 + dx, 12.905, .76 + dz, w, .07, d, 'fusta', bisell=.003, on=L)
    for k in range(9): s_ = -1 if k % 2 else 1; b(13.45 + s_ * .07 + .008 * (k - 4), 12.925 + .004 * (k % 4), .76 + .006 * (k % 3), .018, .003, .14, 'acer', bisell=.001, gir=.12 * (k % 5 - 2), on=L)
    # el dipòsit de l'aigua, sobre un suport: la tapa, el nivell de vidre, l'aixeta, i a la canonada el comptador (la Kessel també compta la dels seus)
    b(14.3, 12.896, .56, .36, .16, .34, 'ferro', bisell=.008, on=L); T_(14.3, 13.056, .56, [(0, 0), (.165, 0), (.17, .012), (.17, .43), (.16, .445), (.12, .465), (.05, .475), (.05, .49), (0, .49)], 'esmalt', 36); anell(14.3, 13.1, .56, .17, 'y', 'acer', M_, .006, .02); anell(14.3, 13.46, .56, .17, 'y', 'acer', M_, .006, .02)
    cil(14.3, 13.12, .72, .016, .11, 'z', 'llauto', M_, 14); T_(14.3, 13.085, .82, [(0, 0), (.011, 0), (.013, .05), (0, .05)], 'llauto', 12); cil(14.3, 13.135, .8, .009, .04, 'y', 'llauto', M_, 10); b(14.3, 13.17, .8, .07, .012, .014, 'vermell', bisell=.004, on=L)
    tub([(14.2, 13.16, .72), (14.2, 13.16, .745), (14.2, 13.42, .745), (14.2, 13.42, .72)], .006, 'vidre', on=L, rodo=.012)
    tub([(14.47, 13.12, .5), (14.62, 13.12, .5), (14.62, 13.12, .3), (14.62, 13.95, .3), (14.62, 13.95, .02)], .014, 'llauto', on=L, rodo=.04)
    T_(14.62, 13.6, .31, [(0, 0), (.062, 0), (.066, .01), (.066, .05), (.06, .058), (.054, .05), (0, .05)], 'llauto', 28, (0, 0, 1)); T_(14.62, 13.6, .361, [(0, 0), (.052, 0), (.052, .002), (0, .002)], 'esmalt', 24, (0, 0, 1)); b(14.62, 13.608, .366, .06, .018, .004, 'negre', bisell=0, on=L)
    # la nevera, a la cantonada: el cos rodonet, la porta, la maneta, la reixeta de baix i un paper enganxat
    b(17.45, 12.04, .62, .66, 1.36, .56, 'esmalt', bisell=.045, on=L)
    b(17.45, 12.2, .915, .645, 1.19, .055, 'esmalt', bisell=.02, on=L); b(17.45, 12.06, .905, .58, .11, .02, 'negre', bisell=.004, on=L)
    for k in range(4): b(17.45, 12.075 + k * .024, .917, .54, .009, .008, 'acer', bisell=.002, on=L)
    b(17.2, 12.82, .965, .03, .2, .02, 'acer', bisell=.008, on=L); b(17.2, 12.84, .95, .022, .03, .03, 'acer', bisell=.003, on=L); b(17.2, 12.97, .95, .022, .03, .03, 'acer', bisell=.003, on=L)
    b(17.52, 13.0, .945, .15, .21, .002, 'paper', bisell=0, on=L); T_(17.52, 13.19, .946, [(0, 0), (.012, 0), (.01, .008), (0, .008)], 'vermell', 12, (0, 0, 1)); b(17.5, 13.4, .6, .3, .2, .22, 'fusta', bisell=.006, gir=.1, on=L)
    # la taula petita, separada de la paret, amb la partida a mitges: dues mans de cartes, la baralla i dues tasses
    xt, zt = 15.75, 2.2; T_(xt, 12, zt, [(0, 0), (.24, 0), (.24, .012), (.06, .03), (.035, .06), (.03, .66), (.06, .7), (.2, .715), (0, .715)], 'ferro', 32); T_(xt, 12.715, zt, [(0, 0), (.4, 0), (.41, .008), (.41, .026), (.4, .034), (0, .034)], 'fusta_u', 48)
    anell(xt, 12.72, zt, .41, 'y', 'llauto', M_, .004, .022); cadira(xt - .52, 12, zt + .1, -math.pi / 2 - .1, M_); cadira(xt + .75, 12, zt - .32, math.pi / 2 + .75, M_)
    carta = lambda x, z, g_, y=0, m='paper': b(x, 12.7492 + y, z, .058, .0008, .088, m, bisell=0, gir=g_, on=L)
    for k in range(4): carta(xt - .24 + .004 * k, zt - .06 + .034 * k, 1.57 + .16 * (k - 1.5), .001 * k, 'vermell')
    for k in range(3): carta(xt + .22, zt - .14 + .036 * k, 1.4 + .2 * k, .001 * k, 'vermell')
    for k in range(6): carta(xt + .02 + .001 * (k % 3), zt - .2, .1 + .01 * (k % 4), .0009 * k, 'vermell')
    for k, (dx, dz, g_) in enumerate(((-.05, .02, .3), (.05, .06, -.2), (.0, .13, .9))): carta(xt + dx, zt + dz, g_, .0009 * k)
    for dx, dz in ((-.2, .22), (.26, .14)): T_(xt + dx, 12.749, zt + dz, [(0, 0), (.032, 0), (.038, .075), (.035, .075), (.03, .006), (0, .006)], 'esmalt', 20); tub([(xt + dx + .035, 12.765, zt + dz), (xt + dx + .062, 12.775, zt + dz), (xt + dx + .062, 12.8, zt + dz), (xt + dx + .036, 12.81, zt + dz)], .005, 'esmalt', on=L, rodo=.012)
    # el penja-robes de la paret del fons, amb dues jaquetes
    b(17.985, 13.68, 2.35, .03, .1, 1.3, 'fusta', bisell=.006, on=L)
    for zz in (1.85, 2.18, 2.52, 2.85): cil(17.9, 13.72, zz, .012, .08, 'x', 'acer', M_, 10); T_(17.9, 13.72, zz, [(0, 0), (.02, 0), (.02, .012), (0, .012)], 'acer', 12, (1, 0, 0))
    abric(17.79, 13.72, 1.85, 'abric', 5, M_); abric(17.79, 13.72, 2.52, 'abric2', 9, M_)


def abric(x, y, z, mat, llavor, at):
    """(1719) Un impermeable penjat d'un ganxo per la beta del coll: (x, y, z) és el ganxo i la sala és cap a -x. El cos cau en canals que s'obren cap avall, les
    espatlles van caigudes, les mànigues pengen buides i la caputxa es plega damunt l'esquena."""
    from mathutils import noise
    r = random.Random(llavor); on = ATLES[at]; F = [r.uniform(0, 6.28) for _ in range(8)]
    def tela(files, gruix=.007, tapa=False):
        bm = bmesh.new(); L = [[bm.verts.new(P(*q)) for q in f] for f in files]; n = len(L[0])
        for A, B in zip(L, L[1:]):
            for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
        if tapa: bm.faces.new(L[0]); bm.faces.new(L[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if gruix: bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=gruix); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return obj('abric', bm, mat, True, on)
    def corba(T_, t):                                        # interpolació suau per punts (t, valor)
        for (a, va), (b_, vb) in zip(T_, T_[1:]):
            if t <= b_: u = (t - a) / (b_ - a); u = u * u * (3 - 2 * u); return va + (vb - va) * u
        return T_[-1][1]
    AMP = [(0, .04), (.04, .085), (.1, .15), (.17, .188), (.27, .172), (.55, .165), (1, .205)]; FON = [(0, .03), (.05, .05), (.15, .07), (.3, .075), (1, .095)]; LL = 1.12; N = 56; inc = r.uniform(-.02, .02)
    def cos_(t, a):
        w, d = corba(AMP, t), corba(FON, t); q = .02 + .3 * max(0, t - .1) ** .9; c, s = math.cos(a), math.sin(a)
        ona = math.sin(a * 5 + F[0] + .7 * math.sin(t * 3 + F[1])) * .6 + math.sin(a * 9 + F[2] - t * 1.2) * .4 + .5 * noise.noise(Vector((c * 2, s * 2 + llavor, t * 3)))
        k = 1 + q * ona; px = -.075 - .004 + d * s * k * (1.15 if s < 0 else .8); pz = w * math.copysign(abs(c) ** .8, c) * (1 + (k - 1) * .45)
        caiguda = .085 * (abs(pz) / .17) ** 2 * (1 - t)                                # les espatlles, més avall que el coll
        return (min(x + .182, x + .16 + px), y - .05 - LL * t - caiguda - .012 * math.sin(a * 5 + F[0]) * t, z + pz + inc * t)
    tela([[cos_(t, 2 * math.pi * k / N) for k in range(N)] for t in [(j / 34) ** 1.15 for j in range(35)]])
    for s_ in (-1, 1):                                       # les mànigues: buides, una mica doblegades pel colze
        files = []; g = r.uniform(.012, .04)
        for j in range(23):
            t = j / 22; cx_ = x + .085 - g * math.sin(t * math.pi) - .02 * t; cy = y - .135 - .7 * t; cz = z + s_ * (.115 + .072 * math.sin(min(1, t * 4.5) * math.pi / 2)) + inc * t
            ra, rb = corba([(0, .03), (.12, .056), (.3, .054), (1, .047)], t), corba([(0, .03), (.15, .05), (.55, .036), (1, .042)], t); arr = .16 * math.exp(-((t - .5) / .16) ** 2) + .05
            files.append([(cx_ + rb * math.sin(a) * (1 + arr * math.sin(t * 46 + F[3] + 1.5 * math.cos(a))), cy + .012 * math.cos(a) * s_, cz + ra * .82 * math.cos(a) * (1 + .1 * math.sin(a * 3 + F[4] + t * 4))) for a in [2 * math.pi * k / 20 for k in range(20)]])
        tela(files)
    files = []                                               # la caputxa: una bossa buida i xafada, que cau del coll en punxa, amb plecs de través
    for j in range(25):
        t = j / 24; w = corba([(0, .06), (.18, .112), (.45, .118), (.8, .075), (1, .02)], t); d = corba([(0, .012), (.3, .024), (.7, .03), (1, .008)], t)
        files.append([(x + .062 - .022 * math.sin(t * 1.9) + d * math.sin(a) * (1 + .1 * math.sin(a * 3 + F[5])) - .009 * math.sin(t * 17 + 2.4 * abs(math.cos(a)) + F[5]) * math.sin(math.pi * t), y - .055 - .27 * t + .05 * math.cos(a) ** 2 * (t - .75) * (1 - t) * 2, z + w * math.cos(a) * (1 + .05 * math.sin(a * 4 + F[6] + t * 5)) + (inc + .02 * math.sin(F[7])) * t) for a in [2 * math.pi * k / 36 for k in range(36)]])
    tela(files, 0, True)
    tub([(x + .06, y - .06, z - .025), (x + .01, y + .012, z - .008), (x + .01, y + .012, z + .008), (x + .06, y - .06, z + .025)], .005, 'corda', on=on, rodo=.02)      # la beta


def bota(x, y, z, gir, llavor, at, caiguda=False):
    """(1752) Una bota de goma, amb la punta cap a -x (gir 0): la sola amb taló, el peu amb l'empenya, el turmell amb els plecs i la canya oberta, tova, amb la vora gruixuda."""
    from mathutils import noise
    N = 28; on = ATLES[at]; M_ = Matrix.Translation(P(x, y + (.062 if caiguda else 0), z)) @ Matrix.Rotation(gir, 4, 'Z') @ (Matrix.Rotation(1.45, 4, 'X') if caiguda else Matrix())
    def pila(files, mat, dalt=True):
        """files: (alçada, punta, taló, mig ample): un contorn d'ou per alçada, de la sola a la vora."""
        bm = bmesh.new(); L = []
        for h, p, t, w in files:
            m, l = (t - p) / 2, (t + p) / 2; F = []
            for k in range(N):
                a = math.tau * k / N; c, s_ = math.cos(a), math.sin(a); ex = .8; X = l + m * math.copysign(abs(c) ** ex, c); q = (X - p) / (t - p); amp = w * (1 - .16 * max(0, .5 - abs(q - .42)) * (h < .1)) * (1.06 if q < .4 and h < .1 else 1); Y = amp * math.copysign(abs(s_) ** ex, s_)
                pl = .0035 * math.sin(h * 150 + 2 * c + llavor) * math.exp(-((h - .15) / .045) ** 2) + (.006 * noise.noise(Vector((c * 1.4, s_ * 1.4 + llavor, h * 9))) if h > .12 else 0); f = 1 + pl / max(.03, m); F.append(bm.verts.new((l + (X - l) * f, Y * f, h)))
            L.append(F)
        for A, B in zip(L, L[1:]):
            for k in range(N): bm.faces.new((A[k], A[(k + 1) % N], B[(k + 1) % N], B[k]))
        bm.faces.new(L[0][::-1]); bm.faces.new(L[-1]); bm.transform(M_); return obj('bota', bm, mat, True, on)
    pila([(0, -.2, .062, .046), (.016, -.203, .064, .049), (.02, -.2, .062, .047)], 'negre')
    pila([(.018, -.194, .057, .044), (.045, -.194, .058, .046), (.062, -.186, .057, .0455), (.078, -.165, .056, .0445), (.092, -.132, .056, .043), (.108, -.1, .0565, .0425), (.125, -.078, .057, .0425), (.145, -.066, .057, .043), (.165, -.061, .057, .0445), (.19, -.061, .058, .047), (.23, -.064, .06, .05), (.28, -.067, .063, .053), (.325, -.069, .065, .055),
          (.327, -.074, .07, .06), (.343, -.074, .07, .06), (.345, -.07, .066, .056), (.34, -.064, .06, .05), (.24, -.06, .056, .046)], 'bota')      # la canya torna cap endins: és buida


def pupitre():
    """(1758) El pupitre de les lectures: quatre potes amb travessers, el prestatge de sota, el calaix, el sobre inclinat amb el llistó, i a sobre el llibre obert i el llapis."""
    L = ATLES['mig']; X, Y, Z_, t = 22.5, 13.05, 2.6, .25; q = lambda v, n: (Y - v * math.sin(t) + n * math.cos(t), Z_ + v * math.cos(t) + n * math.sin(t))
    def pla(u, v, n, w, h, d, mat, bi=.004): y, z = q(v, n); b(X + u, y, z, w, h, d, mat, bisell=bi, tomba=t, on=L)
    for xx in (-.38, .38):
        for zz, h in ((-.24, 1.05), (.24, .95)):
            b(X + xx, 12, Z_ + zz, .055, h, .055, 'fusta_y', bisell=.005, on=L); b(X + xx, 12, Z_ + zz, .06, .02, .06, 'goma', bisell=.003, on=L)
        b(X + xx, 12.2, Z_, .03, .06, .43, 'fusta_v', bisell=.004, on=L); b(X + xx, 12.86, Z_, .028, .1, .43, 'fusta_v', bisell=.004, on=L)
    for zz in (-.24, .24): b(X, 12.84, Z_ + zz, .71, .1, .026, 'fusta_u', bisell=.004, on=L)
    b(X, 12.25, Z_, .74, .018, .46, 'fusta_u', bisell=.003, on=L); b(X, 12.852, Z_ + .256, .4, .076, .014, 'fusta_u', bisell=.004, on=L); C.torn(X, 12.89, Z_ + .262, [(0, 0), (.008, 0), (.007, .014), (.014, .02), (.012, .03), (0, .032)], 'llauto', 14, (0, 0, 1), L)
    for k, (w, m) in enumerate(((.3, 'vermell'), (.27, 'armari'), (.28, 'abric'))): b(X - .15 + .02 * k, 12.268 + .034 * k, Z_ - .02, w, .032, .22, m, bisell=.004, gir=.07 * (k - 1), on=L)      # els llibres dels altres anys
    for k in range(3): pla(0, (k - 1) * .2, 0, .92, .028, .198, 'fusta_u', .003)
    pla(0, .306, .028, .88, .018, .016, 'fusta_u', .004)
    pla(-.06, -.02, .028, .56, .006, .39, 'vermell', .002)                                                                   # les tapes; les pàgines fan panxa a banda i banda del llom
    for s_ in (-1, 1):
        bm = bmesh.new(); F = []
        for v in (-.2, .16):
            perf = [(u, .036 + .02 * math.sin(math.pi * min(1, u / .265) ** .55) - .006 * (u / .265)) for u in [.265 * k / 12 for k in range(13)]]; perf = [(.0, .034)] + perf + [(.268, .034)]
            F.append([bm.verts.new(P(X - .06 + s_ * u, *q(v, n))) for u, n in perf])
        for k in range(len(F[0]) - 1): bm.faces.new((F[0][k], F[0][k + 1], F[1][k + 1], F[1][k]))
        for f in F: bm.faces.new(f)
        bm.faces.new((F[0][0], F[1][0], F[1][-1], F[0][-1])); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        obj('pagines', bm, 'paper', False, L)
        bm = bmesh.new()                                                                                                       # les lectures, ratlla a ratlla, seguint la panxa del full
        for k in range(11):
            v = -.155 + k * .027; pf = [(X - .06 + s_ * u, n + .0008) for u, n in perf if .035 < u < .235 - .045 * ((k * 5) % 3)]; F = [[bm.verts.new(P(u, *q(w, n))) for u, n in pf] for w in (v, v + .003)]
            for j in range(len(pf) - 1): bm.faces.new((F[0][j], F[1][j], F[1][j + 1], F[0][j + 1]) if s_ > 0 else (F[0][j], F[0][j + 1], F[1][j + 1], F[1][j]))
        obj('lectures', bm, 'pintura', False, L)
    y, z = q(.28, .034); C.torn(X + .14, y, z, [(0, 0), (.0045, 0), (.0045, .13), (.001, .15), (0, .15)], 'groc', 6, (1, 0, 0), L); C.torn(X + .13, y, z, [(0, 0), (.0046, 0), (.0046, .012), (0, .012)], 'vermell', 8, (1, 0, 0), L)


# les baranes de sales.ts (barana(a, c)): el joc hi posa les seves només amb les caixes grises
BARANES = [((15.45, 7, 0), (15.45, 7, 4.1)), ((15.45, 7, 5.7), (15.45, 7, FONS)), ((21.5, 2.1, 4.2), (15.5, 7, 4.2)), ((21.5, 2.1, 5.6), (15.5, 7, 5.6)), ((37.65, 7, 3.45), (39, 7, 3.45)), ((1, 12.1, 4.12), (-5, 16.45, 4.12)),
           ((1, 12.1, 5.8), (-5, 16.45, 5.8)), ((-4.95, 16.4, 3.75), (-.05, 16.4, 3.75)), ((.05, 16.4, 3.75), (.05, 16.4, FONS)), ((-6.4, 16.6, 2.08), (-14.9, 23.2, 2.08)), ((-15, 23.2, 2.3), (-15, 23.2, 2.3))]


def baranes():
    """(1759) Les baranes, de tub: el passamà baixa pels dos caps fent el muntant, el travesser del mig, els muntants i les platines cargolades (a les escales, travessen el graó)."""
    for a, c in BARANES:
        A, C_ = Vector(a), Vector(c); l = (C_ - A).length; sota = 0 if a[1] == c[1] else .2; on = ATLES[atles_de((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + .5, a[2], None)]; am = lambda p, h: (p.x, p.y + h, p.z)
        if l < .1: tub([am(A, 0), am(A, .95)], .022, 'ferro', on=on); C.torn(A.x, A.y + .94, A.z, [(.022, 0), (.02, .018), (0, .026)], 'ferro', 14, None, on)
        else: tub([am(A, -sota), am(A, .95), am(C_, .95), am(C_, -sota)], .023, 'ferro', on=on, rodo=.09); tub([am(A, .5), am(C_, .5)], .017, 'ferro', on=on)
        n = max(1, round(l / 1.2)) if l > .1 else 0
        for i in range(n + 1):
            p = A.lerp(C_, i / n) if n else A
            if 0 < i < n: tub([am(p, -sota), am(p, .94)], .018, 'ferro', on=on)
            if n: C.torn(p.x, p.y + .488, p.z, [(.018, 0), (.028, .004), (.028, .02), (.018, .024)], 'ferro', 14, None, on, tapa=False)                # el maniguet on creua el travesser
            if not sota:
                C.torn(p.x, p.y, p.z, [(0, 0), (.055, 0), (.055, .008), (.03, .012), (.03, .03), (0, .03)], 'ferro', 20, None, on)
                for k in range(4): w = math.tau * (k + .5) / 4; C.torn(p.x + math.cos(w) * .042, p.y + .008, p.z + math.sin(w) * .042, [(0, 0), (.007, 0), (.007, .006), (0, .006)], 'acer', 6, None, on)


def diposits():
    """(1750) On s'aguanten els dipòsits i els tubs de les bombes: la solera de formigó, el faldó amb cartel·les i perns, els cavallets del tub d'entrada i el cos de la vàlvula;
    i els visors (el vidre és del joc, que diu si hi passa aigua): dues brides i quatre tirants."""
    A = 'baix'; L = ATLES[A]
    for x in (17.5, 28.5):
        mur_ = x > 20                                                                    # (el segon té al davant el muret del tub: no n'ha de sortir res)
        b(x, 2, .9 if mur_ else 1.13, 2.74, .2, 1.84 if mur_ else 2.3, 'formigo', bisell=.025, on=L)
        if not mur_: C.torn(x, 2.2, 1.0, [(1.15, 0), (1.31, 0), (1.31, .025), (1.15, .025)], 'tub', 64, None, L, tapa=False)
        for k in range(16):
            a = math.tau * (k + .5) / 16; c, s_ = math.cos(a), math.sin(a)
            if .02 < 1 + s_ * 1.3 < (1.75 if mur_ else 9):
                b(x + c * 1.215, 2.22, 1 + s_ * 1.215, .13, .2, .016, 'tub', bisell=.003, gir=-a, on=L); w = a + .1; C.torn(x + math.cos(w) * 1.25, 2.225, 1 + math.sin(w) * 1.25, [(0, 0), (.026, 0), (.026, .02), (.013, .021), (.013, .05), (0, .05)], 'acer', 6, None, L)
    for x in (18.95, 21.0):                                                             # els cavallets
        b(x, 2, 2, .3, .02, .4, 'ferro', bisell=.004, on=L); b(x, 2.02, 2, .1, .72, .012, 'ferro', bisell=.002, on=L)
        for s_ in (-1, 1): b(x + s_ * .05, 2.02, 2, .012, .72, .16, 'ferro', bisell=.002, on=L)
        b(x, 2.74, 2, .2, .02, .3, 'ferro', bisell=.004, on=L); C.torn(x - .04, 3, 2, [(.198, 0), (.213, 0), (.213, .08), (.198, .08)], 'ferro', 32, (1, 0, 0), L, tapa=False)
        for s_ in (-1, 1): b(x, 2.76, 2 + s_ * .13, .08, .1, .06, 'ferro', bisell=.004, on=L)
    C.torn(19.27, 3, 2, [(0, 0), (.3, 0), (.3, .035), (.22, .04), (.27, .12), (.29, .23), (.27, .34), (.22, .42), (.3, .425), (.3, .46), (0, .46)], 'bomba', 36, (1, 0, 0), L)      # la vàlvula d'entrada
    b(19.5, 3.22, 2.02, .2, .26, .2, 'bomba', bisell=.02, on=L); C.torn(19.5, 3.35, 2.1, [(0, 0), (.055, 0), (.055, .03), (.022, .035), (.022, .2), (0, .2)], 'acer', 18, (0, 0, 1), L)
    for (x, y, z), e in (((20.6, 3, 2), (1, 0, 0)), ((25.2, 3, 2), (1, 0, 0)), ((29.1, 3, 2), (1, 0, 0)), ((31.9, 6.8, 2), (0, 1, 0)), ((26.3, 3, 1), (0, 0, 1))):
        c, E = Vector((x, y, z)), Vector(e); u = Vector((0, 0, 1)) if e[2] == 0 else Vector((1, 0, 0)); w = E.cross(u)
        for s_ in (-1, 1): C.torn(*(c + E * (s_ * .235 - .02)), [(.2, 0), (.29, 0), (.29, .04), (.2, .04)], 'ferro', 32, e, L, tapa=False)
        for k in range(4):
            a = math.tau * (k + .5) / 4; o = (u * math.cos(a) + w * math.sin(a)) * .262; tub([tuple(c + o - E * .285), tuple(c + o + E * .285)], .011, 'acer', on=L)
            for s_ in (-1, 1): C.torn(*(c + o + E * (s_ * .268 - .012)), [(0, 0), (.022, 0), (.022, .024), (0, .024)], 'acer', 6, e, L)


def objectes():
    A = 'baix'
    # ---- la bomba gran: la voluta (de cara, eix z), les brides amb cargols, els peus i les boques ----
    cil(22.9, 3.6, .95, .95, 1.8, 'z', 'bomba', A, 48)
    for zz in (.93, 2.72):
        anell(22.9, 3.6, zz, .95, 'z', 'bomba', A, .07, .05)
        for k in range(18): a = k * math.tau / 18; cil(22.9 + math.cos(a) * .99, 3.6 + math.sin(a) * .99, zz - .02, .022, .09, 'z', 'acer', A, 8)
    for xx in (22.15, 23.65): b(xx, 2.5, 1.85, .3, .3, 1.5, 'bomba', on=ATLES[A])
    for x0, s_ in ((21.68, 1), (23.86, -1)):
        cil(x0 if s_ > 0 else 23.86, 3, 2, .23, .26, 'x', 'bomba', A); anell(x0 if s_ > 0 else 24.08, 3, 2, .22, 'x', 'bomba', A, .07, .04)
    b(22.9, 4.2, 2.74, .5, .3, .02, 'llauto', bisell=.003, on=ATLES[A])                    # la placa
    # ---- els dos dipòsits: virolles, cèrcols, cúpula, boca d'home i una escala de gat ----
    for x in (17.5, 28.5):
        C.torn(x, 2, 1.0, [(0, 0), (1.15, 0), (1.15, 6.0), (1.05, 6.3), (.75, 6.55), (0, 6.65)], 'tub', 64, None, ATLES[A])
        for y in (2.6, 3.8, 5.0, 6.2, 7.4)[x > 20:]: anell(x, y, 1.0, 1.15, 'y', 'tub', A, .025, .05)
        cil(x + .4, 8.45, 1.0, .25, .12, 'y', 'tub', A); anell(x + .4, 8.55, 1.0, .25, 'y', 'acer', A, .04, .03)
        for xx in (x - .22, x + .22): b(xx, 4.2, 2.3, .04, 4.3, .04, 'ferro', bisell=.004, on=ATLES[A])
        for y in np.arange(4.4, 8.4, .3): b(x, y, 2.3, .44, .03, .03, 'ferro', bisell=.003, on=ATLES[A])
        for y in (4.6, 7.8): b(x, y, 2.22, .52, .04, .16, 'ferro', bisell=.003, on=ATLES[A])
    diposits()
    # ---- els tubs de les bombes (el joc hi posa un visor de vidre al mig, que diu si hi passa aigua) i la vàlvula de tres vies ----
    tub([(18.3, 3, 1.2), (18.3, 3, 2), (19.5, 3, 2)], .2, 'tub', on=ATLES[A], rodo=.27, n=28); anell(18.3, 3, 1.8, .2, 'z', 'tub', A, .06, .05)      # el d'entrada surt del dipòsit amb un colze (1750)
    for x0, x1 in ((19.5, 21.7), (24.1, 26.3), (26.3, 31.9)):
        cil(x0, 3, 2, .2, x1 - x0, 'x', 'tub', A, 28)
        for xx in (x0 + .05, x1 - .09): anell(xx, 3, 2, .2, 'x', 'tub', A, .05, .04)
    cil(31.9, 2.8, 2, .2, 7.8, 'y', 'tub', A, 28); cil(26.3, 3, 0, .2, 2, 'z', 'tub', A, 28); anell(26.3, 3, 1.6, .2, 'z', 'tub', A, .05, .04)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=.34); bm.transform(Matrix.Translation(P(26.3, 3, 2))); obj('vàlvula', bm, 'tub', True, ATLES[A])
    # (1831) a sobre de la bola, la caixa d'engranatges amb l'eix de la roda, i el quadrant inclinat amb les dues sortides marcades (la roda i la fletxa són peces)
    L = ATLES[A]; C.torn(26.3, 3.3, 2, [(0, 0), (.17, 0), (.17, .03), (.12, .035), (.12, .05), (0, .05)], 'tub', 28, None, L)
    for k in range(6): cil(26.3 + math.cos(k * math.tau / 6) * .145, 3.335, 2 + math.sin(k * math.tau / 6) * .145, .013, .014, 'y', 'acer', A, 8)
    b(26.3, 3.35, 2, .24, .22, .24, 'bomba', bisell=.015, on=L); cil(26.3, 3.46, 2.12, .055, .05, 'z', 'ferro', A, 20); cil(26.3, 3.46, 2.12, .02, .27, 'z', 'acer', A, 14)
    cil(26.3, 3.56, 1.98, .035, .17, 'y', 'ferro', A, 16)
    nx = (0, math.sin(.87), math.cos(.87)); QUAD = lambda u, v, w=0: (26.3 + u, 3.74 + v * math.cos(.87) + w * nx[1], 1.98 - v * math.sin(.87) + w * nx[2])
    C.torn(*QUAD(0, 0, -.02), [(0, 0), (.2, 0), (.205, .01), (.205, .026), (.19, .03), (.185, .022), (0, .022)], 'negre', 40, nx, L)
    for (u, v) in ((.155, 0), (0, .155)): C.torn(*QUAD(u, v, .002), [(0, 0), (.018, 0), (.018, .002), (0, .002)], 'esmalt', 16, nx, L)
    # ---- la resclosa: tres abrics penjats (un groc) i botes de goma a sota ----
    for k, zz in enumerate((.65, 1.65, 2.15)):
        mat = 'abric2' if k == 1 else 'abric'
        abric(9.79, 8.72, zz, mat, 3 + k, A)
    for k, (zz, dx, gir) in enumerate(((.55, 0, .12), (1.1, -.05, -.18), (1.6, -.02, .05), (2.3, -.1, .3))):
        for s_ in (-1, 1): bota(9.56 + dx + s_ * .015 * (k - 1), 7.0, zz + s_ * .068, gir + s_ * .09, 3 * k + s_, A, k == 3 and s_ > 0)
    # ---- la gàbia: les guies de ferro, de dalt a baix ----
    for x in (35.17, 37.53):
        for zz in (.66, 5.32): b(x, 1.2, zz, .12, 17.4, .1, 'ferro', bisell=.005, on=ATLES[A]); b(x, 1.2, zz, .03, 17.4, .16, 'ferro', bisell=.003, on=ATLES[A])
    # ---- els comptadors: l'armari d'amagar-se (dues portes, maneta, reixeta) ----
    M_ = 'mig'
    # (1836) en L: el de sempre, més llarg i de tres portes, i un altre de gairell que tanca el racó pel costat del menjador
    b(29.45, 12.04, 4.65, 2.9, 1.72, .6, 'armari', on=ATLES[M_]); b(29.45, 12, 4.65, 2.8, .06, .55, 'negre', on=ATLES[M_])
    for k in range(3):
        xx = 28.49 + k * .96
        b(xx, 12.15, 4.34, .93, 1.55, .025, 'armari', bisell=.008, on=ATLES[M_]); b(xx + (.36 if k != 1 else -.36), 12.75, 4.31, .03, .22, .03, 'acer', bisell=.006, on=ATLES[M_])
        for y in np.arange(13.25, 13.6, .06): b(xx, y, 4.325, .5, .018, .012, 'negre', bisell=.002, on=ATLES[M_])
        if k: b(xx - .48, 12.06, 4.965, .06, 1.68, .03, 'ferro', bisell=.005, on=ATLES[M_])                                           # el darrere, que és el que es veu quan s'hi amaga: els plafons, els reforços i els reblons
        e = .28 if k == 0 else 0; b(xx + e, 12.12, 4.952, .88 - 2 * e, 1.56, .012, 'armari', bisell=.005, on=ATLES[M_]); b(xx + e, 12.24, 4.962, .68 - 2 * e if k else .2, 1.32, .01, 'armari', bisell=.004, on=ATLES[M_])
        for y in (12.18, 12.88, 13.58): b(xx + e, y, 4.966, .84 - 2 * e, .05, .022, 'ferro', bisell=.005, on=ATLES[M_]); [cil(xx + e + j * (.2 if k else .1), y + .025, 4.976, .011, .006, 'z', 'acer', M_, 8) for j in ((-2, -1, 0, 1, 2) if k else (-1, 0, 1))]
    b(30.2, 13.0, 4.975, .3, .2, .006, 'esmalt', bisell=.002, on=ATLES[M_])
    b(28.275, 12.04, 5.575, .55, 1.72, 1.25, 'armari', on=ATLES[M_]); b(28.275, 12, 5.575, .5, .06, 1.2, 'negre', on=ATLES[M_])
    for zz in (5.27, 5.88):
        b(27.99, 12.15, zz, .025, 1.55, .59, 'armari', bisell=.008, on=ATLES[M_]); b(27.965, 12.75, zz + (.2 if zz < 5.5 else -.2), .03, .22, .03, 'acer', bisell=.006, on=ATLES[M_])
        for y in np.arange(13.25, 13.6, .06): b(27.975, y, zz, .012, .018, .36, 'negre', bisell=.002, on=ATLES[M_])
    b(28.556, 12.12, 5.58, .012, 1.56, 1.15, 'armari', bisell=.005, on=ATLES[M_])
    for y in (12.18, 12.88, 13.58): b(28.566, y, 5.58, .022, .05, 1.1, 'ferro', bisell=.005, on=ATLES[M_]); [cil(28.576, y + .025, 5.58 + j * .25, .011, .006, 'x', 'acer', M_, 8) for j in (-2, -1, 0, 1, 2)]
    for (x, y, zz, w, h, d, g_) in ((28.3, 13.76, 5.75, .4, .26, .5, .06), (30.35, 13.76, 4.66, .55, .22, .4, -.08), (29.75, 13.76, 4.64, .36, .3, .36, .1)): b(x, y, zz, w, h, d, 'fusta', bisell=.006, gir=g_, on=ATLES[M_])      # les capses de sobre
    # ---- el vidre glaçat del menjador: els travessers, els muntants i el bastiment del pas (1718) ----
    for x0, x1 in ((1, 9), (10.4, 18)):
        for y, h in ((12.9, .06), (14.54, .06)): b((x0 + x1) / 2, y, 3.55, x1 - x0, h, .16, 'ferro', bisell=.008, on=ATLES[M_])
        x = x0 + 1.6
        while x < x1 - .5: b(x, 12.95, 3.55, .05, 1.6, .09, 'ferro', bisell=.006, on=ATLES[M_]); x += 1.6
    for xx in (8.96, 10.44): b(xx, 12, 3.55, .11, 2.46, .2, 'ferro', bisell=.01, on=ATLES[M_])
    b(9.7, 14.34, 3.55, 1.59, .11, .2, 'ferro', bisell=.01, on=ATLES[M_])
    for xx in (1.03, 17.97): b(xx, 12.95, 3.55, .06, 1.6, .12, 'ferro', bisell=.006, on=ATLES[M_])
    # ---- el menjador: la cuineta, l'olla, el pa, les cadires amb respatller i un prestatge ----
    for xx in (1.42, 1.84): C.torn(xx, 12.895, .33, [(0, 0), (.16, 0), (.16, .015), (.1, .02), (0, .02)], 'negre', 20, None, ATLES[M_])
    C.torn(6.3, 12.78, 1.7, [(0, 0), (.17, 0), (.18, .02), (.18, .2), (.19, .21), (0, .21)], 'acer', 28, None, ATLES[M_]); cil(6.3, 12.99, 1.7, .025, .04, 'y', 'negre', M_, 10)
    b(5.5, 12.78, 1.45, .32, .1, .16, 'palla', bisell=.04, sacs=.006, on=ATLES[M_]); C.torn(9.1, 12.78, 1.6, [(0, 0), (.07, 0), (.075, .18), (.05, .22), (0, .22)], 'esmalt', 16, None, ATLES[M_])
    mobles()
    if CANTINA: cantina()
    b(4.5, 13.7, .16, 3.0, .04, .3, 'fusta', on=ATLES[M_])
    for k in range(7): C.torn(3.2 + k * .42, 13.74, .15, [(0, 0), (.06, 0), (.065, .14), (.04, .17), (0, .17)], 'esmalt' if k % 2 else 'vidre', 14, None, ATLES[M_])
    # ---- les oficines: la calaixera de plànols, la taula de llum, flexos als escriptoris ----
    D = 'dalt'
    b(11.5, 16.4, .22, 8.4, 1.05, .45, 'armari', on=ATLES[D])
    for k in range(8):
        for f in range(7): b(7.85 + k * 1.05, 16.52 + f * .13, .455, 1.0, .11, .02, 'armari', bisell=.006, on=ATLES[D]); b(7.85 + k * 1.05, 16.57 + f * .13, .475, .16, .025, .025, 'acer', bisell=.006, on=ATLES[D])
    for xx in (7.95, 14.05):
        for zz in (1.95, 4.25): b(xx, 16.4, zz, .08, .78, .08, 'ferro', bisell=.006, on=ATLES[D])
    b(11, 17.1, 3.1, 6.2, .15, 2.4, 'ferro', on=ATLES[D]); b(11, 16.55, 3.1, 6.0, .04, 2.2, 'ferro', on=ATLES[D])
    for x in (3.9, 6.5):
        C.torn(x, 17.34, .75, [(0, 0), (.08, 0), (.08, .02), (0, .03)], 'negre', 16, None, ATLES[D]); tub([(x, 17.36, .75), (x - .05, 17.75, .9), (x - .25, 17.82, 1.05)], .01, 'negre', on=ATLES[D], rodo=.02)
        C.torn(x - .27, 17.68, 1.07, [(.0, .15), (.05, .15), (.11, 0), (.12, -.005), (.0, -.005)], 'esmalt', 18, None, ATLES[D])
    # ---- la caseta: la consola, inclinada, amb botons i dos rellotges ----
    b(-16.2, 23.2, 5.3, .8, .8, .8, 'armari', on=ATLES[D]); b(-16.2, 23.98, 5.25, .8, .06, .9, 'tauler', tomba=-.35, on=ATLES[D])
    for k in range(6): C.torn(-16.45 + (k % 3) * .25, 24.05, 4.95 + (k // 3) * .25, [(0, 0), (.03, 0), (.03, .03), (0, .03)], 'vermell' if k == 1 else 'esmalt', 10, None, ATLES[D])
    caixa_fusta(-18.35, 23.2, 4.85, ATLES[D])
    # ---- 1378: cada sala amb la seva feina ----
    # les bombes: el banc de treball amb el cargol de banc i la caixa d'eines, el tauler d'eines a la paret, tres bidons i la taca d'oli de la bomba
    b(29.3, 2.85, 5.75, 2.0, .06, .7, 'fusta', on=ATLES[A])
    for xx in (28.4, 30.2):
        for zz in (5.48, 6.02): b(xx, 2, zz, .06, .85, .06, 'ferro', bisell=.004, on=ATLES[A])
    b(29.3, 2.25, 5.75, 1.9, .04, .6, 'ferro', bisell=.004, on=ATLES[A])
    b(28.6, 2.91, 5.6, .14, .12, .12, 'acer', on=ATLES[A]); b(28.6, 3.03, 5.6, .26, .05, .06, 'acer', on=ATLES[A])               # el cargol de banc
    b(29.9, 2.91, 5.75, .5, .2, .24, 'vermell', on=ATLES[A]); b(29.9, 3.11, 5.75, .3, .03, .03, 'negre', on=ATLES[A])            # la caixa d'eines
    b(29.3, 3.25, 6.16, 2.0, 1.1, .03, 'tauler', on=ATLES[A])
    for k in range(9):
        x = 28.5 + k * .2; h = (.22, .3, .18, .34, .26, .2, .3, .16, .28)[k]
        b(x, 3.95 - h, 6.13, .035, h, .02, 'acer', bisell=.004, on=ATLES[A]); b(x, 3.95, 6.13, .09, .05, .02, 'acer', bisell=.004, on=ATLES[A])
    cil(29.6, 3.55, 6.12, .16, .04, 'z', 'goma', A, 20)                                                                       # un rotlle de cinta
    for x, zz, mat in ((31.7, 5.6, 'groc'), (32.35, 5.55, 'vermell'), (31.95, 4.95, 'groc')):
        C.torn(x, 2, zz, [(0, 0), (.29, 0), (.3, .02), (.3, .88), (.29, .9), (0, .9)], mat, 28, None, ATLES[A])
        for y in (2.3, 2.6): anell(x, y, zz, .3, 'y', mat, A, .012, .025)
    b(22.9, 2.001, 3.7, 1.7, .003, 1.1, 'llot', bisell=0, on=ATLES[A]); b(24.3, 2.001, 4.2, .6, .003, .45, 'llot', bisell=0, on=ATLES[A])
    # els comptadors: el pupitre on s'apunten les lectures, el llibre obert i el llapis, el tamboret, i els fulls de cada dia clavats a la paret
    pupitre()
    C.torn(22.5, 12, 3.4, [(0, 0), (.16, 0), (.12, .02), (.1, .6), (.17, .62), (.17, .66), (0, .66)], 'ferro', 16, None, ATLES[M_])
    for k in range(5): b(24.6 + k * .42, 13.3 + (k % 2) * .05, 6.17, .3, .42, .005, 'paper', gir=(k - 2) * .03, on=ATLES[M_])
    # les oficines: la prestatgeria dels arxivadors, el cubell dels plànols enrotllats, piles de papers als escriptoris i el rellotge
    for xx in (1.3, 4.9): b(xx, 16.4, 5.95, .05, 2.0, .4, 'ferro', bisell=.004, on=ATLES[D])
    for y in (16.45, 17.1, 17.75, 18.35): b(3.1, y, 5.95, 3.6, .03, .4, 'ferro', bisell=.004, on=ATLES[D])
    cols = ('armari', 'abric', 'groc', 'abric2', 'armari', 'vermell', 'abric', 'armari')
    for f, y in enumerate((16.48, 17.13, 17.78)):
        x = 1.45
        while x < 4.7:
            w = .07 + rnd.random() * .03; b(x + w / 2, y, 5.98, w, .3 + rnd.random() * .03, .3, cols[rnd.randrange(len(cols))], bisell=.004, on=ATLES[D]); x += w + .005
            if rnd.random() < .08: x += .2
    C.torn(6.4, 16.4, 5.6, [(0, 0), (.22, 0), (.22, .5), (0, .5)], 'ferro', 20, None, ATLES[D])
    for k in range(7): a = k * math.tau / 7; cil(6.4 + math.cos(a) * .12, 16.45, 5.6 + math.sin(a) * .12, .035, .85 + rnd.random() * .3, 'y', 'paper', D, 10)
    for x in (3.4, 6.0):
        for k in range(3): b(x + k * .04, 17.34 + k * .02, 1.35, .3, .02, .22, 'paper', gir=k * .2, on=ATLES[D])
    # el rellotge: la caixa, l'esfera amb les dotze marques i les agulles (les deu i deu)
    C.torn(4.6, 18.75, .0, [(0, 0), (.2, 0), (.2, .05), (.185, .062), (.172, .05), (.172, .035), (0, .035)], 'negre', 40, (0, 0, 1), ATLES[D]); cil(4.6, 18.75, .03, .17, .008, 'z', 'esmalt', D, 40)
    for k in range(12): a = k * math.tau / 12; tub([(4.6 + math.sin(a) * r_, 18.75 + math.cos(a) * r_, .039) for r_ in ((.128 if k % 3 == 0 else .142), .158)], .004 if k % 3 else .006, 'negre', on=ATLES[D])
    for a, r_, g_ in ((-.95, .085, .006), (1.05, .13, .0045)): tub([(4.6 - math.sin(a) * .02, 18.75 - math.cos(a) * .02, .044), (4.6 + math.sin(a) * r_, 18.75 + math.cos(a) * r_, .044)], g_, 'negre', on=ATLES[D])
    baranes(); pista()


# la pista (sales.ts, zona 4): el terra, el sostre i on hi ha la Guarda 3 (dreta sobre el moll, amb l'escotilla cap a +z, com a terminal/sales.ts)
PY, PH, PX0, PX1, PZ0, PZ1, GX, GZ = 4, 16, 108.3, 134, -11, 16, 118.5, 0


def pista():
    """(1748) La pista de darrere del vidre: un moll com els de Cabal (models/terminal.py), baix, amb la passarel·la; i l'hangar, amb la porta gran al fons."""
    import terminal as Te      # (amb el seu propi `sales`: no toca els atles d'aquí)
    L = ATLES['pista']; Te.passarella(GX); pas = Te.ATLES['hangar']; Z.recta(pas, a=(0, PY, GZ - 7.5)); L.extend(pas)
    m0, m1, n0, n1 = GX - 4.5, GX + 4.5, GZ - 4.5, GZ + 5; y = PY + .155
    for xx in (m0, m1): b(xx, PY, (n0 + n1) / 2, .06, .16, n1 - n0 + .06, 'ferro', bisell=.008, on=L)                       # el cantell del moll, de ferro
    for zz in (n0, n1): b(GX, PY, zz, m1 - m0, .16, .06, 'ferro', bisell=.008, on=L)
    franja(m0 + .04, m0 + .34, y, n0 + .04, n1 - .04, 'pista'); franja(m0 + .34, m1 - .04, y, n1 - .34, n1 - .04, 'pista')     # les franges de perill: de cara al vidre i a la banda de la passarel·la
    manega()
    # les parets: el sòcol de formigó, la xapa grecada amb les corretges i els pilars en I
    at = 'pista'; W = PX1 - PX0; D = PZ1 - PZ0; xm, zm = (PX0 + PX1) / 2, (PZ0 + PZ1) / 2; h0, h1 = PY + 1.6, PH - .1
    for zz, s_ in ((PZ0, 1), (PZ1, -1)):
        b(xm, h0, zz + s_ * .02, W, h1 - h0, .04, 'grecada', bisell=0, on=L); b(xm, PY, zz + s_ * .1, W, 1.6, .2, 'mur', bisell=.01, on=L); b(xm, h0, zz + s_ * .13, W, .06, .26, 'ferro', bisell=.004, on=L)
        for k in range(int(W / .6)): b(PX0 + .5 + k * .6, h0 + .06, zz + s_ * .06, .16, h1 - h0 - .06, .08, 'grecada', bisell=.02, on=L)
        for yy in (8.6, 12.2): b(xm, yy, zz + s_ * .15, W, .18, .1, 'ferro', bisell=.004, on=L)
        for x in (PX0 + 1.7, 116, 122, 128, PX1 - .4): pilar(x, zz + s_ * .3, 'z')
    b(PX1 - .02, h0, zm, .04, h1 - h0, D, 'grecada', bisell=0, on=L); g0, g1, gh = GZ - 5, GZ + 9, 8.6                      # el fons, amb la porta gran: catorze metres, de lames
    for a, c in ((PZ0, g0), (g1, PZ1)):
        b(PX1 - .1, PY, (a + c) / 2, .2, 1.6, c - a, 'mur', bisell=.01, on=L); b(PX1 - .13, h0, (a + c) / 2, .26, .06, c - a, 'ferro', bisell=.004, on=L)
    for k in range(int(D / .6)):
        zz = PZ0 + .3 + k * .6; y0 = h0 + .06 if not g0 - .3 < zz < g1 + .3 else PY + gh + .7; b(PX1 - .06, y0, zz, .08, h1 - y0, .16, 'grecada', bisell=.02, on=L)
    for zz in (PZ0 + .4, g0 - .35, g1 + .35, PZ1 - .4): pilar(PX1 - .3, zz, 'x')
    for k in range(10): b(PX1 - .14 - (k % 2) * .03, PY + .1 + k * (gh - .1) / 10, (g0 + g1) / 2, .1, (gh - .1) / 10 - .03, g1 - g0, 'portaf', bisell=.02, on=L)
    b(PX1 - .28, PY + gh, (g0 + g1) / 2, .5, .6, g1 - g0 + .2, 'ferro', bisell=.02, on=L)                                          # el calaix de la persiana
    b(PX1 - .24, PY, (g0 + g1) / 2, .14, .1, g1 - g0, 'negre', bisell=.02, on=L)
    franja(PX1 - 1.1, PX1 - .7, PY + .003, g0, g1, 'pista')
    # el sostre: les bigues que aguanten els llums
    for x in (113, 119, 125, 131): b(x, PH - .6, zm, .08, .6, D, 'ferro', bisell=.004, on=L); b(x, PH - .62, zm, .36, .04, D, 'ferro', bisell=.004, on=L)
    # a la paret de l'esquerra: el tub del dipòsit, el baixant amb la clau de pas i l'armari elèctric
    ps = [(PX0 + .5, 7.4, PZ0 + .75), (PX1 - .8, 7.4, PZ0 + .75)]; tub(ps, .22, 'bomba', on=L); brides(ps, .22, 'ferro', at, 4.0)
    ps = [(119.4, 7.4, PZ0 + .75), (119.4, PY + 1.1, PZ0 + .75), (119.4, PY + .9, PZ0 + 1.3)]; tub(ps, .11, 'bomba', on=L, rodo=.2); b(119.4, PY, PZ0 + .75, .5, 1.0, .5, 'armari', bisell=.01, on=L); anell(119.4, PY + 1.6, PZ0 + .9, .2, 'z', 'vermell', at)
    b(124.6, PY + .1, PZ0 + .5, 1.6, 2.2, .5, 'armari', bisell=.015, on=L); b(124.6, PY + .15, PZ0 + .76, .012, 2.1, .01, 'negre', bisell=0, on=L)


def manega():
    """(1748) La mànega de la guarda (la de manega.ts: goma amb anelles i la boca de metall): surt del cap del dipòsit, s'enrotlla a mà al davant del moll,
    dues voltes a terra i dues a sobre, i la boca queda estirada, regalimant (el toll, a presa/sales.ts)."""
    L = ATLES['pista']; Y, R = PY + .15, .115; cx, cz = 115.72, .6; ps = [(117.0, Y + .66, .0), (116.86, Y + .64, -.03), (116.72, Y + .5, -.12), (116.6, Y + .27, -.27), (116.42, Y + .13, -.42)]
    ss = lambda t: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, t)))
    for k in range(0, 1501, 12):                                                                                     # cap endins per terra i cap enfora per sobre, sense quadrar del tot
        a = math.radians(-90 - k); v = k / 360; q = v / 2 if v < 2.05 else 1 - (v - 2.05) / 2.05; r = 1.04 - .5 * max(0, min(1, q)) + .016 * math.sin(a * 1.7) * ss(v * 3); alt = ss((v - 1.85) / .35) * (.205 + .012 * math.sin(a * 2.3))
        ps.append((cx + math.cos(a) * r + .05 * alt, Y + R + alt, cz + math.sin(a) * r + .12 * alt))
    ps += [(114.56, Y + .3, .5), (114.44, Y + .18, .95), (114.47, Y + R, 1.4), (114.72, Y + R, 1.85), (114.98, Y + R, 2.25), (115.0, Y + R, 2.6), (114.92, Y + R, 2.88)]
    Q = [P(*p) for p in ps]; C_ = []                                                                                  # la corba (Catmull-Rom), a passos iguals
    for i in range(len(Q) - 1):
        a, b_, c, d = Q[max(i - 1, 0)], Q[i], Q[i + 1], Q[min(i + 2, len(Q) - 1)]
        for j in range(12): t = j / 12; C_.append(.5 * (2 * b_ + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3))
    C_.append(Q[-1]); s = [0]
    for a, b_ in zip(C_, C_[1:]): s.append(s[-1] + (b_ - a).length)
    n = int(s[-1] / .03); co = np.array([v[:] for v in C_]); G_ = [Vector(np.array([np.interp(s[-1] * i / n, s, co[:, e]) for e in range(3)])) for i in range(n + 1)]
    bm = bmesh.new(); N = 12; ant = None; u = Vector((0, 0, 1))
    for i, p_ in enumerate(G_):
        t = (G_[min(i + 1, n)] - G_[max(i - 1, 0)]).normalized(); u = (u - t * u.dot(t)).normalized(); w = t.cross(u); r = R if i % 3 else R * .87        # una anella cada 9 cm
        fila = [bm.verts.new(p_ + (u * math.cos(k * math.tau / N) + w * math.sin(k * math.tau / N)) * r) for k in range(N)]
        if ant: [bm.faces.new((ant[k], ant[(k + 1) % N], fila[(k + 1) % N], fila[k])) for k in range(N)]
        ant = fila
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('manega', bm, 'manega', True, L); print('manega', round(s[-1], 1), 'm', flush=True)
    # els dos racors: el del dipòsit, cargolat, i la boca, amb el coll, dues orelles i el forat
    C.torn(117.16, Y + .66, 0, [(0, 0), (.21, 0), (.21, .05), (.15, .06), (.15, .24), (.12, .25)], 'acer', 24, (-1, 0, 0), L)
    for k in range(6): a = k * math.tau / 6; C.torn(117.11, Y + .66 + math.sin(a) * .18, math.cos(a) * .18, [(0, 0), (.02, 0), (.02, .02), (0, .02)], 'ferro', 6, (-1, 0, 0), L)
    d = Vector((-.24, 0, .97)).normalized(); f = Vector((114.95, Y + R + .025, 2.8)); c = tuple(d)
    C.torn(*f, [(.118, 0), (.135, .01), (.135, .16), (.15, .17), (.15, .24), (.135, .25), (.135, .34), (.095, .34), (.09, .12), (0, .12)], 'llauto', 28, c, L)
    for s_ in (-1, 1): q = f + d * .2; l = Vector((d.z, 0, -d.x)) * s_; tub([tuple(q + l * .13), tuple(q + l * .2), tuple(q + l * .21 - d * .13)], .016, 'acer', on=L, rodo=.03, n=8)


def pilar(x, z, cap, a=.46, f=.5):
    """Un pilar en I de la pista, de terra a sostre: l'ànima perpendicular a la paret (`cap`: l'eix de la paret cap enfora) i la franja de perill al peu."""
    L = ATLES['pista']; m = lambda u, v: (u, v) if cap == 'z' else (v, u); h = PH - PY
    def q(du, dv, y, w, hh, d, mat, bi=.004): (X, Zz), (ww, dd) = (x + m(du, dv)[0], z + m(du, dv)[1]), m(w, d); b(X, y, Zz, ww, hh, dd, mat, bisell=bi, on=L)
    q(0, 0, PY, .06, h, f, 'ferro')
    for s_ in (-1, 1): q(0, s_ * f / 2, PY, a, h, .035, 'ferro')
    q(0, 0, PY, a + .2, .04, f + .2, 'ferro')
    for s_ in (-1, 1): q(0, s_ * (f / 2 + .021), PY + .04, a, 1.2, .006, 'franja', 0)


def ombra_guarda():
    """La guarda la posa el joc; aquí només hi ha un bulto que en fa l'ombra al moll mentre es cou (no és a cap atles: no s'exporta)."""
    no = []; y = PY + .15 + 2.88
    for (dx, dy, dz), r in (((0, .2, 0), (1.55, 1.9, 1.75)), ((0, 2.0, -2.8), (.5, .5, .5)), ((0, 2.0, 2.8), (.5, .5, .5)), ((0, -1.9, -2.9), (.5, .5, .5)), ((0, -1.9, 2.9), (.5, .5, .5))):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1); bm.transform(Matrix.Translation(P(GX + dx, y + dy, GZ + dz)) @ Matrix.Diagonal((r[0], r[2], r[1], 1))); obj('ombra', bm, 'ferro', True, no)


PECES = {}


def peca(nom):
    PECES.setdefault(nom, []); return PECES[nom]


def porta(nom, x0, x1, y0, y1, z0, z1, fin=None):
    """Una porta de planxa: el full, els reforços de les dues cares, la maneta i, si cal, el marc d'una finestra (y0, y1, a0, a1)."""
    L = peca(nom); prim = 'x' if x1 - x0 < z1 - z0 else 'z'; gx, gz = (x1 - x0, z1 - z0)
    b((x0 + x1) / 2, y0, (z0 + z1) / 2, gx, y1 - y0, gz, 'portaf', bisell=.012, on=L)
    for s_ in (-1, 1):
        c = ((x0 + x1) / 2 + s_ * (gx / 2 + .012), (z0 + z1) / 2) if prim == 'x' else ((x0 + x1) / 2, (z0 + z1) / 2 + s_ * (gz / 2 + .012))
        ample = (z1 - z0) if prim == 'x' else (x1 - x0)
        for y in (y0 + .12, (y0 + y1) / 2, y1 - .12):
            if fin and fin[0] - .1 < y < fin[1] + .1: continue
            b(c[0], y - .04, c[1], *((.03, .08, ample - .1) if prim == 'x' else (ample - .1, .08, .03)), 'portaf', bisell=.008, on=L)
        for a in (-1, 1):
            q = (c[0], c[1] + a * (ample / 2 - .06)) if prim == 'x' else (c[0] + a * (ample / 2 - .06), c[1])
            b(q[0], y0 + .02, q[1], *((.03, y1 - y0 - .04, .07) if prim == 'x' else (.07, y1 - y0 - .04, .03)), 'portaf', bisell=.008, on=L)
        m = (c[0] + (s_ * .04 if prim == 'x' else 0), c[1] - (ample / 2 - .18) + (s_ * .04 if prim == 'z' else 0)) if prim == 'x' else (c[0] - (ample / 2 - .18), c[1] + s_ * .04)
        b(m[0], y0 + 1.0, m[1], .04, .26, .04, 'acer', bisell=.01, on=L)
        if fin:
            f0, f1, a0, a1 = fin
            for yy in (f0 - .04, f1): b(c[0], yy, (a0 + a1) / 2, .04, .05, a1 - a0 + .1, 'acer', bisell=.006, on=L)
            for aa in (a0 - .05, a1 + .05): b(c[0], f0 - .04, aa, .04, f1 - f0 + .09, .05, 'acer', bisell=.006, on=L)


def roda(nom, x, y, z, r, eix, mat='vermell'):
    """Una roda de maniobra: la llanta, cinc radis, el botó del mig i una maneta."""
    L = peca(nom); e = {'x': (1, 0, 0), 'z': (0, 0, 1)}[eix]
    q = lambda a: (x, y + math.sin(a) * r, z + math.cos(a) * r) if eix == 'x' else (x + math.cos(a) * r, y + math.sin(a) * r, z)
    tub([q(k * math.tau / 40) for k in range(41)], .03 * (r / .24) ** .5, mat, on=L, rodo=.001, n=10)
    for k in range(5):
        a = k * math.tau / 5; d = (math.cos(a) * r, math.sin(a) * r)
        q = (x, y + d[1], z + d[0]) if eix == 'x' else (x + d[0], y + d[1], z)
        tub([(x, y, z), q], .014 * (r / .24) ** .5, mat, on=L, rodo=.001, n=8)
    C.torn(x - (.04 if eix == 'x' else 0), y, z - (.04 if eix == 'z' else 0), [(0, 0), (.05, 0), (.05, .08), (0, .08)], 'acer', 16, e, L)
    q = (x + .04, y, z + r) if eix == 'x' else (x + r, y, z + .04); C.torn(*q, [(0, 0), (.018, 0), (.018, .12), (0, .12)], 'negre', 10, e, L)


def palanca(nom, x, y, z, h):
    """Una palanca: la barra, la bola de dalt i el casquet de baix (gira pel mig, com al joc)."""
    L = peca(nom); C.torn(x, y - h / 2, z, [(0, 0), (.018, 0), (.018, h), (0, h)], 'acer', 12, None, L)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.045); bm.transform(Matrix.Translation(P(x, y + h / 2, z))); obj('bola', bm, 'vermell', True, L)
    C.torn(x, y - h / 2, z, [(0, 0), (.035, 0), (.035, .07), (0, .07)], 'negre', 12, None, L)


def palanca_banc(i, x, y, z):
    """(1594) Les palanques del banc dels comptadors (comptadors.ts): la barra i el pom giren des de l'eix, a 7 cm de la base (palanca0…); la base
    cargolada, les dues galtes que fan de guia i l'eix es queden (palancaBase0…)."""
    L = peca('palanca' + str(i)); e = y + .07
    C.torn(x, e, z, [(0, 0), (.018, 0), (.016, .3), (.014, .38), (0, .38)], 'acer', 12, None, L)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.04); bm.transform(Matrix.Translation(P(x, e + .39, z))); obj('bola', bm, 'vermell', True, L)
    C.torn(x - .026, e, z, [(0, 0), (.028, 0), (.028, .052), (0, .052)], 'negre', 14, (1, 0, 0), L)
    B = peca('palancaBase' + str(i))
    b(x, y, z, .16, .025, .36, 'ferro', bisell=.004, on=B)
    for sx in (-1, 1): b(x + sx * .032, y + .015, z, .012, .11, .26, 'ferro', bisell=.003, on=B)
    C.torn(x - .045, e, z, [(0, 0), (.018, 0), (.018, .09), (0, .09)], 'acer', 14, (1, 0, 0), B)
    for dx in (-.06, .06):
        for dz in (-.14, .14): C.torn(x + dx, y + .025, z + dz, [(0, 0), (.012, 0), (.012, .008), (0, .008)], 'acer', 8, None, B)
    for dz, mat in ((-.11, 'groc'), (.11, 'vermell')): b(x, y + .025, z + dz, .05, .003, .03, mat, bisell=0, on=B)


def fa_peces():
    porta('portaFora', 2.7, 8.3, 7, 10.7, .02, .16); porta('portaDins', 10.02, 10.16, 7, 9.35, 3.2, 5)
    porta('portaMenjador', 19.75, 19.9, 12, 14.35, 4.05, 5.75, (13.25, 14.05, 4.45, 5.35)); porta('portaDalt', -6.36, -6.24, 16.4, 18.75, .45, 2.15); porta('portaCaseta', -20.86, -20.74, 23.2, 25.55, 2.35, 4.05)
    roda('rodaA', 1.2, 8.1, 2.5, .24, 'x'); roda('rodaE', 19.5, 3.35, 2.3, .24, 'z'); roda('rodaF', 26.3, 3.46, 2.38, .22, 'z'); roda('volant', 22.9, 3.6, 3.25, .576, 'z', 'ferro')
    palanca('palancaB', 8.9, 8.2, 5.9, .5); palanca('palancaP', 30.3, 3.4, 2.4, .6); palanca('fre', 37.3, 1.15, 1.7, .55)
    for i, x in enumerate((24, 26.5, 29.6)): palanca_banc(i, x, 12.5, .5)
    # (1831) la fletxa del quadrant, en repòs cap al tub del muntacàrregues (+x), al pla inclinat (INCLINA, a sales.ts)
    L = peca('fletxa'); se, co = math.sin(.87), math.cos(.87); q = lambda u, v, w: P(26.3 + u, 3.74 + v * co + w * se, 1.98 - v * se + w * co)
    perfil = [(-.13, -.02), (.05, -.02), (.05, -.06), (.17, 0), (.05, .06), (.05, .02), (-.13, .02)]; bm = bmesh.new(); vs = [[bm.verts.new(q(u, v, w)) for u, v in perfil] for w in (.014, .026)]
    for f in ((0, 1, 5, 6), (2, 3, 4), (1, 2, 4, 5)): bm.faces.new([vs[1][k] for k in f]); bm.faces.new([vs[0][k] for k in f[::-1]])
    for k in range(7): bm.faces.new((vs[0][k], vs[0][(k + 1) % 7], vs[1][(k + 1) % 7], vs[1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('cap', bm, 'groc', on=L); C.torn(26.3, 3.74 + .02 * se, 1.98 + .02 * co, [(0, 0), (.025, 0), (.025, .014), (0, .014)], 'acer', 14, (0, se, co), L)
    # la gàbia: el terra de xapa, quatre pals, el marc de dalt, la tela de les bandes i l'enganx del cable
    L = peca('gabia'); b(36.35, -.12, 3.1, 2.4, .12, 4.3, 'xapa', bisell=.01, on=L)
    for x in (35.18, 37.52):
        for zz in (1, 5.2): b(x, 0, zz, .08, 2.7, .08, 'ferro', bisell=.006, on=L)
    for zz in (1, 5.2): b(36.35, 2.66, zz, 2.42, .08, .08, 'ferro', bisell=.006, on=L)
    for x in (35.18, 37.52): b(x, 2.66, 3.1, .08, .08, 4.28, 'ferro', bisell=.006, on=L)
    for y in (.5, 1.0): b(36.35, y, 1, 2.4, .04, .04, 'ferro', bisell=.004, on=L); b(36.35, y, 5.2, 2.4, .04, .04, 'ferro', bisell=.004, on=L); b(37.52, y, 2.2, .04, .04, 2.4, 'ferro', bisell=.004, on=L); b(35.18, y, 1.65, .04, .04, 1.25, 'ferro', bisell=.004, on=L); b(35.18, y, 4.88, .04, .04, .65, 'ferro', bisell=.004, on=L)
    for x in np.arange(35.3, 37.45, .12): b(x, 0, 1, .012, 1.0, .012, 'ferro', bisell=0, on=L); b(x, 0, 5.2, .012, 1.0, .012, 'ferro', bisell=0, on=L)
    b(36.35, 2.7, 2.1, .3, .25, .3, 'ferro', on=L)
    # el contrapès: el marc del dipòsit (el vidre i l'aigua són del joc)
    L = peca('dip')
    for x in (37.7, 38.9):
        for zz in (1.15, 3.05): b(x, 0, zz, .06, 2, .06, 'ferro', bisell=.005, on=L)
    for y in (-.03, 1.97):
        for zz in (1.15, 3.05): b(38.3, y, zz, 1.26, .06, .06, 'ferro', bisell=.005, on=L)
        for x in (37.7, 38.9): b(x, y, 2.1, .06, .06, 1.96, 'ferro', bisell=.005, on=L)
    b(38.3, 2.0, 2.1, .3, .25, .3, 'ferro', on=L)
    # la politja: llanta amb gola, sis radis i el boixó
    L = peca('politja')
    for zz, rr in ((2.02, .95), (2.18, .95)): tub([(37.32 + math.cos(k * math.tau / 48) * rr, 17.2 + math.sin(k * math.tau / 48) * rr, zz) for k in range(49)], .035, 'ferro', on=L, rodo=.001, n=10)
    tub([(37.32 + math.cos(k * math.tau / 48) * .9, 17.2 + math.sin(k * math.tau / 48) * .9, 2.1) for k in range(49)], .07, 'ferro', on=L, rodo=.001, n=10)
    for k in range(6): a = k * math.tau / 6; tub([(37.32, 17.2, 2.1), (37.32 + math.cos(a) * .9, 17.2 + math.sin(a) * .9, 2.1)], .03, 'ferro', on=L, rodo=.001, n=8)
    C.torn(37.32, 17.2, 1.95, [(0, 0), (.12, 0), (.12, .3), (0, .3)], 'acer', 20, (0, 0, 1), L)


def cou_peces():
    """--peces: les peces que es mouen, cada una amb el seu nom, en un sol atles de color (peces.webp); la llum la posa el joc."""
    os.makedirs(OUT, exist_ok=True); C.OUT = OUT; noms = list(PECES)
    # tot en una malla per desplegar i coure (com les sales), i després es torna a partir per peces (atribut `peca` de cada cara)
    for i, nom in enumerate(noms):
        o = C.uneix(PECES[nom], nom); at = o.data.attributes.new('peca', 'INT', 'FACE'); at.data.foreach_set('value', [i] * len(o.data.polygons)); PECES[nom] = o
    tot = C.uneix([PECES[n] for n in noms], 'peces'); tot.data.attributes.new('sol', 'FLOAT', 'POINT')
    desplega(tot, .004); d = 512 if RAPID else 2048; C.cycles(16)
    C.desa(C.cuina_([tot], 'peces', d, 'EMIT', 'color'), 'peces.webp', 90); C.desa(C.cuina_([tot], 'peces_r', d // 2, 'EMIT', 'rug', 'Non-Color'), 'peces_r.webp', 90)
    tots = []
    for i, nom in reversed(list(enumerate(noms))):
        bpy.ops.object.select_all(action='DESELECT'); tot.select_set(True); bpy.context.view_layer.objects.active = tot
        if i == 0: tot.name = tot.data.name = nom; tots.append(tot); break
        abans = set(bpy.data.objects); bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(tot.data); lay = bm.faces.layers.int['peca']
        for f in bm.faces: f.select_set(f[lay] == i)
        bmesh.update_edit_mesh(tot.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
        nou = (set(bpy.data.objects) - abans).pop(); nou.name = nou.data.name = nom; tots.append(nou)
    nu = bpy.data.materials.new('nu'); bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        o.data.materials.clear(); o.data.materials.append(nu); o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
        for at in [at.name for at in o.data.attributes if at.name in ('sol', 'loc', 'peca')]: o.data.attributes.remove(o.data.attributes[at])
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'peces.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print('PECES', {o.name: len(o.data.polygons) for o in tots}, flush=True)


def vesteix():
    for eix, on_, y0, a0, a1, h in PORTES: marc(eix, on_, y0, a0, a1, h, atles_de(on_, y0 + 1, a0, 'tot'))
    for x0, x1, sost, z in SOSTRES: tubs(x0, x1, sost, z, atles_de((x0 + x1) / 2, sost - .5, z, 'tot'))
    for t, x, y, z, m, c in RETOLS: retol(t, x, y, z, m, c, atles_de(x, y, z, 'tot'))
    for (peu, n, alt, fons, z0, z1), at in zip(ESCALES, ('baix', 'dalt', 'dalt')): escala(peu, n, alt, fons, z0, z1, at)
    canonades()
    objectes()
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
    if 'parm' in o.data.uv_layers:      # (tunel.py) el que porta el seu desplegat, en metres: smart_project el tallava a trossets i la llum hi feia pedaços
        bpy.ops.object.mode_set(mode='OBJECT'); d = o.data; n = len(d.loops); a, z = np.empty(2 * n, np.float32), np.empty(2 * n, np.float32); d.uv_layers['parm'].data.foreach_get('uv', a); d.uv_layers['bake'].data.foreach_get('uv', z)
        a, z = a.reshape(n, 2), z.reshape(n, 2); te = a[:, 0] > 0; z[te] = a[te]; d.uv_layers['bake'].data.foreach_set('uv', z.ravel()); d.uv_layers.active = d.uv_layers['bake']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    d, uvd = o.data, o.data.uv_layers['bake'].data; nm = [q.material.name for q in o.material_slots]
    for p_ in d.polygons:
        k = PES[nm[p_.material_index]] if nm[p_.material_index] in PES else 2.2 if nm[p_.material_index] in ('manega', 'llauto') else .45 if nm[p_.material_index] == 'sostre' or p_.normal.z < -.7 else .55 if p_.normal.y > .7 else 1.
        if k != 1:
            for l in p_.loop_indices: uvd[l].uv *= k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=marge, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')


def suau(a, r=2):
    """Treu el gra de la llum cuita: una mitjana de (2r+1)² píxels, només dins de cada illa (on hi ha llum)."""
    m = (a > 0).astype(np.float32); sa, sm = a.copy(), m.copy()
    for eix in (0, 1):
        sa = sum(np.roll(sa, k, eix) for k in range(-r, r + 1)); sm = sum(np.roll(sm, k, eix) for k in range(-r, r + 1))
    return np.where(m > 0, sa / np.maximum(sm, 1e-6), 0)


def llegeix_glb(cami):
    with open(cami, 'rb') as f: d = f.read()
    n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20 + n]), d[28 + n:]


def empelta(vell, nou, cami, noms):
    """Escriu a `cami` el glb `nou` amb les malles `noms` de `vell`: els atles que no es recouen han de conservar els UV amb què es van coure, i el desplegat
    de Blender no surt sempre igual."""
    out, bin_ = {'asset': nou[0]['asset'], 'scene': 0, 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': nou[0].get('materials', [])}, bytearray()
    for o in nou[0]['nodes']:
        j, d = vell if o['name'] in noms else nou; o = dict(next(q for q in j['nodes'] if q['name'] == o['name'])); m = json.loads(json.dumps(j['meshes'][o['mesh']]))
        def copia(i):
            a = dict(j['accessors'][i]); v = dict(j['bufferViews'][a['bufferView']]); k = v.get('byteOffset', 0); bin_.extend(b'\0' * (-len(bin_) % 4)); v['byteOffset'], v['buffer'] = len(bin_), 0
            bin_.extend(d[k:k + v['byteLength']]); out['bufferViews'].append(v); a['bufferView'] = len(out['bufferViews']) - 1; out['accessors'].append(a); return len(out['accessors']) - 1
        for p_ in m['primitives']: p_['attributes'] = {k: copia(i) for k, i in p_['attributes'].items()}; p_['indices'] = copia(p_['indices'])
        out['meshes'].append(m); o['mesh'] = len(out['meshes']) - 1; out['nodes'].append(o)
    bin_.extend(b'\0' * (-len(bin_) % 4)); out['scenes'] = [{'nodes': list(range(len(out['nodes'])))}]; out['buffers'] = [{'byteLength': len(bin_)}]
    t = json.dumps(out, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(cami, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bin_)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))


def cou():
    """Els atles: color i llum (`_l`); i sales.glb amb una malla per atles i els difusors."""
    os.makedirs(OUT, exist_ok=True); C.OUT = OUT
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    units, guany = {}, {}
    for nom, objs in ATLES.items(): units[nom] = o = C.uneix(objs, nom); desplega(o)
    # amb NOMES s'hi empelten malles del glb que hi ha: si està comprimit (npm run build), surt un fitxer malmès
    if NOMES: subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'eines', 'comprimeix.mjs'), '--desfes', os.path.basename(os.path.normpath(OUT)) + '/sales'], check=True)
    info = json.load(open(os.path.join(OUT, 'llum.json'))) if NOMES else {}; vell, extra = info.get('guany', {}), info.get('extra', {})
    for nom, o in units.items():
        if NOMES and nom not in NOMES: guany[nom] = vell[nom]; print('es queda', nom, flush=True); continue
        d = MIDES[nom] // (4 if RAPID else 1)
        C.cycles(16); C.desa(C.cuina_([o], nom, d, 'EMIT', 'color'), nom + '.webp', 88)
        C.cycles(32 if RAPID else 256)
        a = C.pix(C.cuina_([o], nom + '_l', d // 2, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, flotant=True, marge=10))[..., :3].mean(2)
        a = suau(a)
        g_ = .92 / max(np.percentile(a[a > 0], 99.5), 1e-4); guany[nom] = float(g_)
        y = np.clip(a * g_, 0, 1) ** .5; im = bpy.data.images.new(nom + '_l', d // 2, d // 2); im.colorspace_settings.name = 'sRGB'
        im.pixels.foreach_set(np.stack([y, y, y, np.ones_like(y)], 2).astype(np.float32).ravel()); C.desa(im, nom + '_l.webp', 93)
        print('llum', nom, 'mitjana', float(a[a > 0].mean()), 'guany', g_, flush=True)
        if nom in EXTRA: extra[nom] = EXTRA[nom](o, d)
    json.dump({'guany': guany, 'llums': LLUMS, **({'extra': extra} if extra else {})}, open(os.path.join(OUT, 'llum.json'), 'w'))
    dif = C.uneix(DIFUSORS, 'difusors'); nu = bpy.data.materials.new('nu'); tots = list(units.values()) + [dif]
    bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        o.data.materials.clear(); o.data.materials.append(nu); o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
        for at in [at.name for at in o.data.attributes if at.name in ('sol', 'loc', 'sy')]: o.data.attributes.remove(o.data.attributes[at])
    glb = os.path.join(OUT, 'sales.glb'); vell = llegeix_glb(glb) if NOMES else None
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'sales.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    if NOMES: empelta(vell, llegeix_glb(glb), glb, [n for n in units if n not in NOMES])
    print('SALES', {o.name: len(o.data.polygons) for o in tots}, flush=True)


def imatges():
    """Les vistes de control, des de les càmeres del joc."""
    C.cycles(32 if RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; S.render.resolution_x, S.render.resolution_y = 1280, 720
    VISTES = {'resclosa': ((1.45, 10.4, 5.75), (6.6, 8, 2.2), 64), 'bombes': ((30, 5.1, 5.75), (22, 2.8, 2.6), 57), 'bombes2': ((23.5, 10.1, 5.75), (15.5, 7.8, 2.6), 57),
              'gabia': ((35.35, 9.45, 5.0), (37.4, 7.9, 1.6), 70), 'tunel': ((75, 9.2, 4.9), (70.5, 8, 4.35), 57), 'comptadors': ((27.3, 14.85, 5.8), (23, 13.1, 1.6), 57),
              'menjador': ((5, 14.8, 5.8), (11.5, 13.1, 3), 57), 'oficines': ((4, 19.1, 5.7), (10.5, 17.3, 2.6), 57), 'replà': ((1.6, 19.3, 5.7), (-5.5, 17.2, 1.8), 62),
              'caseta': ((-15.15, 25.8, 5.8), (-19.4, 24.1, 2.4), 64), 'vidre': ((100.3, 9.4, 7.7), (122, 8.4, 3), 58), 'pista': ((108.4, 8.7, 4.4), (117.6, 6.2, .6), 66), 'manega': ((111.8, 7, 4), (115.4, 4.4, 1.2), 42),
              'cantina': ((12.6, 14.5, 2.9), (7.6, 12.9, 1.6), 50), 'cuineta': ((4.2, 13.9, 2.6), (2, 12.7, .4), 45), 'escriptoris': ((6.6, 18.3, 4.2), (4.4, 17, .9), 55), 'armari': ((31.6, 14.6, 6.), (28.8, 12.8, 5.2), 60), 'ele': ((23.5, 14.6, 5.4), (29, 12.8, 4.9), 45), 'vàlvula': ((29.6, 4.9, 5.0), (26.3, 3.2, 1.6), 40), 'menjador2': ((10.6, 14.6, 2.9), (15.5, 12.7, 1.5), 60), 'menjador3': ((8.2, 14.4, 5.6), (15, 12.9, 1.5), 55),
              'abrics': ((8.1, 8.9, 2.6), (9.9, 8.1, 1.3), 50), 'passadis': ((12.8, 14.9, 5.7), (7, 13, 3.6), 62), 'caixa': ((-17.3, 24.3, 3.7), (-18.35, 23.4, 4.85), 40),
              'botes': ((8.9, 7.75, 2.3), (9.55, 7.12, 1.4), 50), 'pupitre': ((23.5, 13.7, 3.7), (22.5, 12.75, 2.6), 42), 'diposit': ((20.9, 4, 5.4), (18.6, 2.9, 1.4), 58), 'llibre': ((22.6, 13.75, 3.0), (22.46, 13.07, 2.6), 40), 'visors': ((26.5, 4.2, 5), (26.5, 2.8, 1.6), 62)}
    for nom, (a, q, f) in VISTES.items():
        if '--nomes' in ARGS and nom not in ARGS[ARGS.index('--nomes') + 1].split(','): continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


def main():
    global NOMES
    if '--atles' in ARGS: NOMES = ARGS[ARGS.index('--atles') + 1].split(',')
    if '--peces' in ARGS: mats(); fa_peces(); return cou_peces()
    mats(); caixes(); llums(); vesteix(); neteja()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in ARGS: return imatges()
    cou()


if __name__ == '__main__': main()
