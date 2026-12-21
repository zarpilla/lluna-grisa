"""
L'embarcador del poble: una passera de fusta que entrava a l'embassament, les barques i el rètol de la Kessel.

    blender -b -P models/moll.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/moll.py                                                 public/moll: moll.glb i les textures

Coordenades: l'origen, a MOLL (mides.ts), arran de riba; y és l'alçada de debò (la del joc) i la passera va cap a z negatiu. La malla `xoc` són
les caixes que no es veuen.
"""
import math, os, sys, random
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, b, torn, tub, tela, pla
from carrer import F, cable
from textos import text

PROP, XOC, TAPA = [], [], []
C.LLEU = True
rnd = random.Random(8); K.rnd = random.Random(8)
T, L = 14.7, 27.                                                    # l'alçada de la passera i fins on arriba


def mats():
    K.mats()
    g = G('pal'); x, y, z = Z.loc(g); n1, n2 = g.soroll(1.2, 7, .65), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), '#6a5b49', '#8b7a63'); zz = g.op('ADD', z, g.op('MULTIPLY', n1, .5))
    for y_, q in ((13.6, .55), (12.5, .9), (9.6, .4)): col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', g.rampa(zz, y_ - .22, y_), g.rampa(zz, y_ + .10, y_ + .03)), q), col, '#c9c3b3')
    col = g.mes(g.rampa(zz, 12.6, 12.0, 0, .75), col, g.mes(n2, '#33342b', '#4a4c3a')); M['pal'] = g.fi(col, .9, n2, .006, pols=.3)
    def simple(nom, a, b_, rug, esc=6, gruix=.001, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    simple('rovell', '#5d3826', '#8a5536', .85, 7, .003, pols=.35); simple('corda', '#8d7c5c', '#b3a27e', .95, 30, .004, pols=.4)


def x(u, v, w, d, y0, y1): b(u, y0, v, w, y1 - y0, d, 'pal', 0, on=XOC)


def passera():
    z = 3.2; k = 0
    while z > -L:
        d = rnd.uniform(.17, .23); k += 1
        if k not in (41, 42, 77, 98, 99, 100): b(rnd.uniform(-.03, .03), T - .05, z - d / 2, 2.2 + rnd.uniform(-.06, .06), .05, d - .018, 'fusta_u', .008, gir=rnd.gauss(0, .008), tomba=0, on=PROP, sacs=.008)
        z -= d
    for s in (-1, 1): b(s * .82, T - .24, (3.2 - L) / 2, .10, .19, L + 3.2, 'fusta_v', .012, on=PROP, sacs=.006)
    for k in range(8):
        z = 1.6 - k * 3.95
        for s in (-1, 1): torn(s * 1.06, 2.5 if k > 1 else 8, z, [(.12, 0), (.115, 6), (.10, T + (.95 if k % 2 == 0 else .12) - (2.5 if k > 1 else 8)), (0, T + (.97 if k % 2 == 0 else .14) - (2.5 if k > 1 else 8))], 'pal', 14, None, PROP)
        b(0, T - .40, z, 2.35, .17, .12, 'fusta_u', .012, on=PROP)
        if k > 1: tub([(-1.06, T - .6, z), (1.06, T - 3.2, z)], .05, 'pal', PROP, n=6); tub([(1.06, T - .6, z), (-1.06, T - 3.2, z)], .05, 'pal', PROP, n=6)
    for s in (-1, 1):                                              # la corda que fa de barana, caiguda en un tram
        for k in range(0, 6, 2):
            if s == 1 and k == 2: continue
            cable((s * 1.06, T + .86, 1.6 - k * 3.95), (s * 1.06, T + .86, 1.6 - (k + 2) * 3.95), PROP, .22, .017)
    tub([(1.06, T + .86, 1.6 - 2 * 3.95), (1.14, T + .3, -7.2), (1.2, T - .9, -7.6), (1.22, T - 2.4, -7.7)], .017, 'corda', PROP, .3, 6)
    for s in (-1, 1): tub([(s * .24, T + .75, -L + .05), (s * .24, T + .80, -L - .08), (s * .24, T - 6.8, -L - .10)], .024, 'rovell', PROP, .06, 8)      # l'escala de mà del cap: arribava a l'aigua
    for k in range(21): tub([(-.24, T - .3 - k * .31, -L - .10), (.24, T - .3 - k * .31, -L - .10)], .016, 'rovell', PROP, n=6)
    torn(-.78, T, -L + .7, [(.10, 0), (.10, .05), (.055, .08), (.055, .24), (.09, .28), (.09, .33), (0, .35)], 'ferro', 18, None, PROP)
    x(0, (3.2 - L) / 2, 2.3, L + 3.2, T - .35, T)
    for s in (-1, 1): x(s * 1.12, (1.6 - L) / 2, .08, L + 1.6, T, T + 1.)
    x(0, -L - .02, 2.3, .08, T, T + 1.)


def barca(p, gir, tomba, color, rems=True, cap=0.):
    q = []
    def costat(s, t): t = .5 - .5 * math.cos(math.pi * t); z = (t - .5) * 4.2; a = .74 * max(.02, 1 - abs(t * 2 - 1) ** 2.6) ** .6; h = .58 + .22 * abs(t * 2 - 1) ** 2; e = (s - .5) * 2; return a * math.copysign(abs(e) ** .6, e), h * abs(e) ** 2.2, z
    tela(costat, 22, 26, color, .045, q)
    for e in (-1, 1): tub([(lambda r: (r[0] * 1.02, r[1] + .01, r[2]))(costat(.5 + e * .5, t)) for t in [.02 + .96 * k / 16 for k in range(17)]], .032, 'fusta_y', q, .04, 6)
    for z in (-.95, .35, 1.25): b(0, .36, z, 1.25 - abs(z) * .22, .04, .25, 'fusta_u', .01, on=q)
    if rems:
        for s in (-1, 1): tub([(s * .30, .44, -1.5), (s * .20, .46, 1.1)], .022, 'fusta_y', q, n=8); b(s * .33, .42, -1.75, .13, .03, .55, 'fusta_v', .012, on=q)
    Z.recta(q, (cap, 0, tomba)); Z.recta(q, (0, gir, 0), p); PROP.extend(q)


def riba():
    R = 15.0                                                        # el terra, on hi ha el rètol
    g = F(-2.6, 3.6, .25, PROP)
    for s in (-1, 1): g.b(s * .72, R - 1.2, 0, .09, 2.9, .09, 'fusta_y', .01)
    g.b(0, R + .75, .06, 1.75, .86, .04, 'cartell', .008); g.text(text('prohibitPescar'), 0, R + 1.36, .083, .145, 'lletra'); g.text(text('aiguaKessel'), 0, R + 1.13, .083, .088, 'lletra'); g.b(0, R + 1.02, .082, 1.4, .010, .004, 'lletra', 0); g.text(text('graciesMirar'), 0, R + .87, .083, .080, 'lletra'); x(-2.6, 3.6, 1.7, .25, R - 1, R + 1.7)
    barca((-6.4, R + .74, 6.4), 1.9, math.pi - .10, 'p_coral', False); x(-6.4, 6.4, 3.8, 1.7, R - 1., R + .8)
    barca((2.35, 9.12, -15.5), .22, .30, 'p_blau', cap=-.36); tub([(1.12, T - .1, -14.3), (1.3, 12.9, -14.2), (1.75, 11.3, -14.), (2.6, 10.55, -13.6)], .016, 'corda', PROP, .4, 6)


def main():
    mats(); passera(); riba()
    pla((-200, 2.5, -200), (200, 2.5, -200), (200, 2.5, 200), (-200, 2.5, 200), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    for o in XOC: o.hide_render = True
    if '--render' in Z.ARGS: Z.imatges({'tot': ((-9, 17.5, 9), (0, 13, -8), 55), 'riba': ((0, 15.9, 10), (0, 14.3, 0), 55), 'sota': ((9, 12, -22), (0, 11.5, -12), 55)}); return
    Z.cou('moll', {'moll': ([C.uneix(PROP, 'moll')], 2048, None)}, mats, [C.uneix(XOC, 'xoc')], marge=.0012)


main()
