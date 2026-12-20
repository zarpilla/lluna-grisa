"""
L'antena de dalt de la presa: la presa d'aigua del tub blau, la purga, la turbina, el quadre i el pal amb el plat que gira.

    blender -b -P models/antena.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/antena.py                                                 public/antena: antena.glb i les textures

Coordenades: les de presa.py (x al llarg de la presa, y l'alçada de debò, z cap al llac; origen a PRESA). Les peces que es mouen surten com a
malles soltes, ja al seu lloc; el joc (src/gris/antena.ts) sap al voltant de quin punt giren.
"""
import math, os, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, b, torn, tub, tela, pla
from carrer import F, cable

C.LLEU = True
GIR = math.atan2(-40 - 268, 230 + 242); POSE = Matrix.Rotation(GIR, 4, 'Y')
D, Z0 = 23.2, -3.7                                                   # el terra de dalt i la ratlla on hi ha les màquines
FIX, RODA, PURGA, AGULLA, PALANCA, CAP, MANETA, TAPA = [[] for _ in range(8)]


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.001, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    simple('ferral', '#3b3d3f', '#55575a', .6, gasta='#6a4030', quantgasta=.9, pols=.4); simple('blau', '#4d6f79', '#658a92', .5, gasta='#5a3322', quantgasta=1., pols=.4); simple('groc', '#b98a2c', '#d1a13d', .5, gasta='#5a3826', quantgasta=1., pols=.2)
    simple('casc', '#68776b', '#8a9a8a', .5, gasta='#4a3a2c', quantgasta=1., pols=.4); simple('formigo2', '#7d7a73', '#9b968b', .92, 3, .004, pols=.5); simple('plat', '#a9a89f', '#cbc9bd', .5, 2, .002, gasta='#7a5238', quantgasta=1., pols=.3)


def anella(c, r, gruix, mat, on, n=28): tub([(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r, c[2]) for a in [2 * math.pi * k / n for k in range(n + 1)]], gruix, mat, on, .01, 8)


def aigua():
    """Del tub blau gros a la turbina, amb la roda vermella (l'entrada) i la purga, que aboca darrere la presa."""
    y = D + 1.15
    tub([(35.5, 26.3, Z0), (35.5, y, Z0), (38.74, y, Z0)], .11, 'blau', FIX, .3, 18); torn(35.5, 25.75, Z0, [(.11, 0), (.22, .01), (.22, .10), (.17, .12), (.17, .4), (0, .41)], 'ferral', 18, None, FIX)
    for x in (36.2, 37.0, 37.45, 37.95, 38.6): torn(x - .035, y, Z0, [(.112, 0), (.17, .004), (.17, .066), (.112, .07)], 'ferral', 18, (1, 0, 0), FIX)
    for x in (36.05, 38.46): b(x, D, Z0, .09, 1.06, .09, 'ferral', .01, on=FIX); b(x, D, Z0, .26, .03, .26, 'ferral', .005, on=FIX); b(x, D + 1.0, Z0, .26, .05, .28, 'ferral', .01, on=FIX)
    torn(36.6, y, Z0 - .17, [(.15, 0), (.19, .03), (.19, .28), (.11, .34), (.05, .35), (.05, .50), (0, .5)], 'ferral', 22, (0, 0, 1), FIX)
    c = (36.6, y, Z0 + .42); anella(c, .24, .024, 'vermell', RODA)
    for k in range(5): a = 2 * math.pi * k / 5 + .3; tub([c, (c[0] + math.cos(a) * .24, c[1] + math.sin(a) * .24, c[2])], .014, 'vermell', RODA, n=8)
    torn(36.6, y, Z0 + .37, [(.05, 0), (.05, .08), (.03, .10), (0, .10)], 'ferral', 14, (0, 0, 1), RODA)
    # la purga
    tub([(37.7, y, Z0), (37.7, D + .34, Z0), (37.7, D + .34, -5.62)], .07, 'ferral', FIX, .16, 14); torn(37.7, D + .34, -5.46, [(.072, 0), (.11, .0), (.11, .08), (.072, .08)], 'ferral', 14, (0, 0, -1), FIX)
    torn(37.7, D + .78, Z0 - .09, [(.10, 0), (.12, .02), (.12, .17), (.05, .20), (.035, .21), (.035, .27), (0, .27)], 'llauto', 18, (0, 0, 1), FIX)
    tub([(37.7, D + .72, Z0 + .17), (37.7, D + .80, Z0 + .18), (37.7, D + 1.08, Z0 + .21)], .019, 'groc', PURGA, .03, 10); torn(37.7, D + .78, Z0 + .15, [(.034, 0), (.034, .035), (0, .04)], 'ferral', 12, (0, 0, 1), PURGA)
    q = F(37.7, Z0 + .02, 0, FIX); q.b(.36, D + .66, 0, .34, .20, .012, 'cartell', .004); q.text('PURGA', .36, D + .745, .009, .085, 'lletra')


def turbina():
    b(39.55, D - .02, Z0 - .12, 1.5, .36, 1.35, 'formigo2', .04, on=FIX)
    c = (39.3, D + 1.02); torn(*c, Z0 - .34, [(.0, 0), (.50, 0), (.64, .07), (.68, .20), (.64, .33), (.50, .40), (.30, .42), (.26, .50), (.12, .52), (0, .53)], 'casc', 40, (0, 0, 1), FIX)
    for k in range(14): a = 2 * math.pi * k / 14; torn(c[0] + math.cos(a) * .55, c[1] + math.sin(a) * .55, Z0 + .03, [(.032, 0), (.032, .045), (0, .05)], 'ferral', 6, (0, 0, 1), FIX)
    for s in (-1, 1): b(39.3 + s * .42, D + .3, Z0 - .14, .14, .34, .34, 'casc', .02, on=FIX)
    torn(39.3, D + 1.02, Z0 - .36, [(.30, 0), (.36, .04), (.36, .62), (.28, .68), (0, .70)], 'ferral', 28, (0, 0, -1), FIX)
    for k in range(9): torn(39.3, D + 1.02, Z0 - .48 - k * .055, [(.36, 0), (.385, .005), (.385, .02), (.36, .025)], 'ferral', 28, (0, 0, -1), FIX)
    tub([(39.55, D + .42, Z0 + .10), (39.55, D + .06, Z0 + .32), (39.9, D + .04, Z0 + .34), (40.25, D + .04, Z0 + .1)], .09, 'ferral', FIX, .12, 12)
    # el quadre: el rellotge, la palanca i el llum
    q = F(40.6, Z0, 0, FIX); q.b(0, D, 0, .74, .10, .46, 'formigo2', .02); q.b(0, D + .1, 0, .66, 1.72, .36, 'casc', .025); q.b(0, D + .16, .185, .58, 1.6, .012, 'casc', .01); q.b(0, D + 1.82, .03, .78, .04, .50, 'ferral', .01)
    torn(40.6, D + 1.46, Z0 + .19, [(.17, 0), (.17, .035), (.15, .045), (.145, .02), (0, .02)], 'ferral', 30, (0, 0, 1), FIX); torn(40.6, D + 1.46, Z0 + .19, [(.145, 0), (.145, .022), (0, .0225)], 'esmalt', 30, (0, 0, 1), FIX)
    for k in range(9): a = math.radians(225 - k * 33.75); q.b(math.cos(a) * .118, D + 1.46 + math.sin(a) * .118 - .009, .214, .014, .018, .003, 'vermell' if k > 5 else 'negre', 0, tomba=0)
    tub([(40.6, D + 1.46, Z0 + .222), (40.6 - .085, D + 1.46 - .085, Z0 + .222)], .0055, 'vermell', AGULLA, n=6); torn(40.6, D + 1.46, Z0 + .214, [(.014, 0), (.014, .016), (0, .018)], 'negre', 10, (0, 0, 1), AGULLA)
    q.b(0, D + .70, .195, .30, .46, .02, 'negre', .008)
    for y in (D + .80, D + 1.06): q.b(0, y - .03, .215, .16, .06, .035, 'llauto', .006)
    for s in (-1, 1): tub([(40.6 + s * .06, D + .78, Z0 + .235), (40.6 + s * .06, D + .93, Z0 + .40)], .011, 'llauto', PALANCA, n=8)
    tub([(40.6 - .085, D + .93, Z0 + .40), (40.6 + .085, D + .93, Z0 + .40)], .013, 'llauto', PALANCA, n=8); tub([(40.6, D + .93, Z0 + .40), (40.6, D + 1.00, Z0 + .475)], .022, 'vermell', PALANCA, n=10)
    q.b(0, D + .50, .192, .44, .12, .012, 'cartell', .004); q.text('ANTENA', 0, D + .555, .200, .075, 'lletra'); q.text('RES. A KESSEL S.A.', 0, D + .42, .193, .032, 'lletra')


def pal():
    x, z = 42.4, Z0; b(x, D - .02, z, 1.3, .34, 1.3, 'formigo2', .05, on=FIX); H = D + 6.3; r = lambda y: .40 - .27 * min(1, (y - D) / 5.4)
    def peu(k, y): a = math.pi / 4 + k * math.pi / 2; return x + math.cos(a) * r(y), y, z + math.sin(a) * r(y)
    for k in range(4): tub([peu(k, D + .3), peu(k, D + 5.4)], .032, 'ferral', FIX, n=8)
    ys = [D + .35, D + 1.0, D + 1.65, D + 2.3, D + 2.95, D + 3.6, D + 4.2, D + 4.8, D + 5.4]
    for y in ys: [tub([peu(k, y), peu((k + 1) % 4, y)], .018, 'ferral', FIX, n=6) for k in range(4)]
    for i, (y0, y1) in enumerate(zip(ys, ys[1:])): [tub([peu((k + i) % 4, y0), peu((k + i + 1) % 4, y1)], .013, 'ferral', FIX, n=6) for k in range(4)]
    tub([(x, D + .3, z), (x, H, z)], .045, 'acer', FIX, n=14); b(x, D + 5.36, z, .42, .05, .42, 'ferral', .01, on=FIX)
    for p in ((x + 2.6, z - 1.1), (x + 2.6, z + .9), (x - 1.0, z - 1.1)): cable((x, D + 5.3, z), (p[0], D + .05, p[1]), FIX, .05, .009); b(p[0], D, p[1], .22, .10, .22, 'formigo2', .02, on=FIX)
    # la capsa de la manovella
    b(x, D + .98, z + .42, .30, .36, .24, 'casc', .02, on=FIX); tub([(x, D + 1.16, z + .30), (x, D + 1.16, z)], .035, 'ferral', FIX, n=10); torn(x, D + 1.16, z + .54, [(.06, 0), (.06, .03), (.03, .035), (.03, .09), (0, .09)], 'ferral', 16, (0, 0, 1), FIX)
    tub([(x, D + 1.16, z + .63), (x, D + .88, z + .63)], .018, 'ferral', MANETA, n=8); torn(x, D + 1.16, z + .60, [(.04, 0), (.04, .05), (0, .055)], 'ferral', 14, (0, 0, 1), MANETA); tub([(x, D + .88, z + .61), (x, D + .88, z + .80)], .028, 'vermell', MANETA, n=12)
    # els altaveus, cap al poble i cap a la nau
    for s in (-1, 1):
        o = []; torn(0, 0, 0, [(.05, 0), (.07, .02), (.07, .20), (.06, .24), (.10, .38), (.19, .50), (.30, .56), (.29, .565), (.17, .50), (.08, .38), (0, .3)], 'plat', 24, (0, 0, 1), o); Z.recta(o, (.12, s * .6, 0), (x + s * .22, D + 4.0, z + .25)); FIX.extend(o); tub([(x, D + 4.0, z), (x + s * .22, D + 4.0, z + .27)], .025, 'ferral', FIX, n=8)
    # el plat
    c = (x, H + .35, z); tub([(x, H - .05, z), (x, H + .35, z)], .062, 'ferral', CAP, n=14); o = []
    def par(s, t): a = 2 * math.pi * s; r_ = .06 + 1.34 * t; return math.cos(a) * r_, math.sin(a) * r_, .22 + .30 * (r_ / 1.4) ** 2
    tela(par, 40, 8, 'plat', .012, o)
    for k in range(8): a = 2 * math.pi * k / 8; tub([(math.cos(a) * r_, math.sin(a) * r_, .19 + .30 * (r_ / 1.4) ** 2) for r_ in (.06, .5, .95, 1.4)], .018, 'ferral', o, .02, 6)
    for r_ in (.7, 1.4): tub([(math.cos(a) * r_, math.sin(a) * r_, .20 + .30 * (r_ / 1.4) ** 2) for a in [2 * math.pi * k / 40 for k in range(41)]], .022, 'ferral', o, .01, 6)
    for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6): tub([(math.cos(a) * 1.36, math.sin(a) * 1.36, .5), (math.cos(a) * .06, math.sin(a) * .06, 1.35)], .014, 'ferral', o, n=6)
    torn(0, 0, 1.2, [(.05, 0), (.10, .04), (.10, .24), (0, .26)], 'vermell', 16, (0, 0, 1), o); b(0, -.16, .1, .26, .32, .26, 'ferral', .03, on=o)
    Z.recta(o, (-.30, 0, 0), c); CAP.extend(o)


def main():
    mats(); aigua(); turbina(); pal()
    for x0, x1, y, z0, z1 in ((30, 50, D, -5.3, 5.3),): pla((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    tub([(35.5, 26.6, 5.6), (35.5, 26.6, -7.)], .62, 'blau', TAPA, n=20); b(40, D, 4.95, 20, .75, .35, 'formigo2', 0, on=TAPA)
    PARTS = {'antena': FIX, 'roda': RODA, 'purga': PURGA, 'agulla': AGULLA, 'palanca': PALANCA, 'cap': CAP, 'maneta': MANETA}
    Z.posa(sum(PARTS.values(), []) + TAPA, POSE)
    if '--render' in Z.ARGS:
        q = lambda x, y, z: tuple(POSE @ Vector((x, y, z)))
        Z.imatges({'tot': (q(37, D + 3.2, 5.5), q(40, D + 2.6, Z0), 62), 'maquines': (q(38.6, D + 1.9, -.3), q(38.7, D + .95, Z0), 60), 'quadre': (q(41, D + 1.6, -2.1), q(40.8, D + 1.1, Z0), 50)}); return
    Z.cou('antena', {'antena': ([Z.ajunta(PARTS)], 2048, None)}, mats, marge=.0012)


main()
