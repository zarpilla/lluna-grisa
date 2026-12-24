"""
Els racons de la vall, fora de la història: el pou, la barca «La Puntual», el cartell amb el banc i el trampolí de la bassa seca.

    blender -b -P models/racons.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/racons.py                                               public/racons: racons.glb i les textures

Coordenades: cada racó és a x = 0, 20, 40 i 60 (el joc els torna a l'origen: RACONS, a src/gris/racons.ts), amb el terra a y = 0 i ja girat com
al joc. Les caixes que fan nosa també són a racons.ts.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, b, torn, tub, tela, pla
from carrer import F
from textos import text

POU, BARCA, CAVALLETS, REM, RETOL, TRAMPOLI, TAPA = [], [], [], [], [], [], []
C.LLEU = True
rnd = random.Random(5); K.rnd = random.Random(5)
GIR_BARCA = .75                                                     # (també a racons.ts)


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.001, metall=0., **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, metall, **k)
    simple('rovell', '#5d3826', '#8a5536', .85, 7, .003, pols=.35); simple('corda', '#8d7c5c', '#b3a27e', .95, 30, .004, pols=.4); simple('fosc', '#050607', '#0a0c0e', .9, pols=0, brut=0)
    simple('blanc', '#b9b1a0', '#d8d1c0', .6, gasta='#5d3826', quantgasta=.8); simple('vermell2', '#97402f', '#b35340', .6, gasta='#5d3826', quantgasta=.8)


def pou(x):
    on = POU
    for k in range(4):                                              # el coll, de carreus
        n = 13
        for i in range(n):
            a = (i + .5 * (k % 2) + rnd.uniform(-.04, .04)) * math.tau / n; r = .80 + rnd.uniform(-.012, .012)
            b(x + r * math.sin(a), -.45 + k * .335, r * math.cos(a), .40 + rnd.uniform(-.02, .015), .325, .30, 'pedra', .03, gir=a, on=on, sacs=.018)
    for i in range(11): a = i * math.tau / 11; b(x + .81 * math.sin(a), .885, .81 * math.cos(a), .475, .10, .40, 'pedra', .03, gir=a, on=on, sacs=.010)
    torn(x, -.5, 0, [(.70, 0), (.70, 1.30), (0, 1.30)], 'fosc', 28, on=on)                       # (no és un forat: a sota hi ha el terreny)
    for k in range(3): b(x + .30 + k * .185, .985, .02 * k, .17, .035, 1.5 - .14 * k, 'fusta_v', .008, gir=rnd.uniform(-.03, .03), on=on, sacs=.006)       # la tapa, mig posada
    for s in (-1, 1): b(x + s * .98, -.5, 0, .13, 2.75, .13, 'fusta_y', .012, on=on, sacs=.008)
    b(x, 2.16, 0, 2.3, .13, .12, 'fusta_u', .012, on=on, sacs=.008)
    for s in (-1, 1):                                               # la teulada de dues aigües
        for k in range(7): b(x - 1.02 + k * .34, 2.30, s * .36, .325, .03, .92, 'fusta_v' if k != 4 or s < 0 else 'rovell', .006, tomba=s * .62, on=on, sacs=.006)
    torn(x, 2.02, -.045, [(.13, 0), (.13, .02), (.10, .03), (.10, .06), (.13, .07), (.13, .09)], 'rovell', 20, (0, 0, 1), on); tub([(x, 2.16, 0), (x, 2.0, 0)], .014, 'rovell', on)
    tub([(x - .115, 2.02, 0), (x - .12, 1.4, .02), (x - .30, 1.06, .18), (x - .50, 1.03, .42)], .014, 'corda', on, .2, 8); tub([(x + .115, 2.02, 0), (x + .5, 1.5, .0), (x + .92, 1.25, .04)], .014, 'corda', on, .2, 8)
    for k in range(4): torn(x + .98, 1.16 + k * .03, 0, [(.10, 0), (.115, .014), (.10, .028)], 'corda', 16, on=on, tapa=False)
    torn(x - .60, .985, .48, [(.115, 0), (.15, .26), (.158, .26), (.158, .275), (.142, .275), (.108, .02), (0, .02)], 'zinc', 22, on=on)
    tub([(x - .75, 1.25, .48), (x - .74, 1.36, .56), (x - .60, 1.40, .62), (x - .46, 1.36, .56), (x - .45, 1.25, .48)], .007, 'rovell', on, .08, 8)


def barca(x):
    q = []
    def costat(s, t): t = .5 - .5 * math.cos(math.pi * t); z = (t - .5) * 4.2; a = .74 * max(.02, 1 - abs(t * 2 - 1) ** 2.6) ** .6; h = .58 + .22 * abs(t * 2 - 1) ** 2; e = (s - .5) * 2; return a * math.copysign(abs(e) ** .6, e), .46 + h * abs(e) ** 2.2, z
    tela(costat, 24, 30, 'p_verd', .045, q)
    for e in (-1, 1): tub([(lambda r: (r[0] * 1.02, r[1] + .01, r[2]))(costat(.5 + e * .5, t)) for t in [.02 + .96 * k / 18 for k in range(19)]], .032, 'fusta_y', q, .04, 6)
    b(0, .40, 0, .07, .09, 3.5, 'fusta_v', .01, on=q)
    for z in (-.95, .35, 1.25): b(0, .82, z, 1.25 - abs(z) * .22, .04, .25, 'fusta_u', .01, on=q)
    # l'entaulat del fons, on l'Iri fa força amb els peus (els rems són els de rem(): aquí n'hi havia dos més, que li travessaven les cames)
    for z in (-1.0, 0, 1.0): b(0, .488, z, .60, .022, .07, 'fusta_y', .005, on=q)
    for x_ in (-.215, 0, .215): b(x_, .51, 0, .195, .02, 2.7, 'fusta_u', .006, on=q, sacs=.004)
    qc = []
    for z in (-1.15, 1.15):                                         # els cavallets: a part, perquè la barca se'n pot treure (1395)
        b(0, .34, z, 1.5, .10, .12, 'fusta_u', .012, on=qc, sacs=.006)
        for s in (-1, 1):
            for e in (-1, 1): tub([(s * .60, .38, z), (s * .74, -.5, z + e * .42)], .042, 'fusta_y', qc, n=8)
            b(s * .52, .43, z, .20, .14, .10, 'fusta_u', .02, on=qc)
    for s in (-1, 1):                                               # els escàlems, on van els rems (racons.ts, ESCALEM)
        tub([(s * .765, .98, 0), (s * .765, 1.10, 0)], .013, 'rovell', q, n=8)
        tub([(s * .765, 1.17, -.05), (s * .765, 1.10, -.05), (s * .765, 1.10, .05), (s * .765, 1.17, .05)], .009, 'rovell', q, .025, 6)
    for s in (1, -1):                                               # el nom, a banda i banda
        g = F(s * .735, 0, s * math.pi / 2, q); g.b(0, .80, 0, 1.30, .20, .024, 'p_crem', .006); g.text(text('puntual'), 0, .90, .017, .15, 'lletrafosca')
    [b(0, .44, z, .17, .90, .07, 'fusta_y', .015, on=q) for z in (-2.11, 2.11)]; b(0, .60, 2.02, .08, 1.35, .08, 'fusta_y', .012, on=q); tub([(0, 1.86, 2.02), (0, 1.90, 1.80), (0, 1.80, 1.74)], .012, 'rovell', q, .06, 8)      # la campana, a proa
    torn(0, 1.55, 1.74, [(.105, 0), (.10, .012), (.078, .06), (.062, .14), (.045, .19), (.016, .205), (.016, .235), (0, .24)], 'llauto', 26, on=q); torn(0, 1.515, 1.74, [(0, 0), (.02, .012), (.022, .03), (.008, .05), (.006, .12)], 'ferro', 12, on=q)
    tub([(0, 1.52, 1.74), (.01, 1.36, 1.745), (.0, 1.22, 1.73)], .007, 'corda', q, .04, 6); torn(0, 1.19, 1.73, [(0, 0), (.016, .01), (.016, .03), (0, .045)], 'corda', 10, on=q)
    Z.recta(q, (0, GIR_BARCA, 0), (x, 0, 0)); BARCA.extend(q); Z.recta(qc, (0, GIR_BARCA, 0), (x, 0, 0)); CAVALLETS.extend(qc)


def rem(x):
    """Un rem, al llarg de +x amb l'escàlem a l'origen (el joc el torna a x = 0): el puny, la canya, el folre de corda i la pala pintada."""
    q = REM
    tub([(-.66, 0, 0), (-.50, 0, 0)], .019, 'fusta_v', q, n=10); tub([(-.50, 0, 0), (.30, 0, 0), (1.0, 0, 0)], .023, 'fusta_y', q, n=10); tub([(1.0, 0, 0), (1.06, 0, 0)], .019, 'fusta_y', q, n=10)
    torn(-.08, 0, 0, [(.027, 0), (.027, .16)], 'corda', 14, (1, 0, 0), q)
    b(1.30, -.065, 0, .52, .13, .018, 'p_verd', .006, on=q)
    Z.recta(q, (0, 0, 0), (x, 0, 0))


def retol(x):
    on = RETOL; g = F(x, -4.6, 0, on)                               # el cartell mira al sud; el banc, al nord
    for s in (-1, 1): g.b(s * 1.05, -.9, -.02, .11, 3.35, .11, 'fusta_y', .012, sacs=.006); tub([g.p(s * 1.05, 1.6, -.08), g.p(s * 1.05, -.4, -1.1)], .04, 'fusta_y', on, n=8)
    g.b(0, .95, .06, 2.75, 1.42, .04, 'cartell', .008); g.b(0, 1.02, .081, 2.62, .012, .004, 'lletra', 0); g.b(0, 2.29, .081, 2.62, .012, .004, 'lletra', 0)
    g.text(text('prohibitBanyar'), 0, 2.05, .089, .205, 'lletra'); g.text(text('noHiHaAigua'), 0, 1.72, .089, .165, 'lletra'); g.b(0, 1.52, .082, 1.9, .010, .004, 'lletra', 0)
    g.text(text('vetlla'), 0, 1.36, .089, .105, 'lletra'); g.text(text('siEnVeu'), 0, 1.17, .089, .085, 'lletra')
    for s in (-1, 1): b(x + s * .78, -.4, 0, .16, .80, .42, 'pedra', .02, on=on, sacs=.010); b(x + s * .78, .40, .19, .07, .52, .05, 'fusta_y', .01, on=on, tomba=-.16)
    for k in range(3): b(x, .405, -.16 + k * .145, 1.95, .045, .132, 'fusta_u', .010, on=on, sacs=.006)
    for k in range(2): b(x, .58 + k * .17, .235 + k * .03, 1.95, .13, .035, 'fusta_u', .010, on=on, sacs=.006)


def trampoli(x):
    on = TRAMPOLI; T = 3.03                                         # l'alçada de la plataforma: deu graons de 30 cm (PAS, a bruna.ts)
    for s in (-1, 1):
        tub([(x + s * .66, -1.2, -.62), (x + s * .66, T, -.62)], .036, 'blanc', on, n=8); tub([(x + s * .66, -1.6, .66), (x + s * .66, T, .66)], .036, 'blanc', on, n=8)
        tub([(x + s * .66, .15, -.62), (x + s * .66, 2.8, .66)], .018, 'rovell', on, n=8); tub([(x + s * .66, 2.8, -.62), (x + s * .66, .0, .66)], .018, 'rovell', on, n=8)
        # la barana
        tub([(x + s * .66, T, -.62), (x + s * .66, T + .95, -.62), (x + s * .66, T + .95, .66), (x + s * .66, T, .66)], .024, 'vermell2', on, .12, 10); tub([(x + s * .66, T + .5, -.62), (x + s * .66, T + .5, .66)], .015, 'vermell2', on, n=8)
        # l'escala de mà
        tub([(x + s * .21, -.8, -.76), (x + s * .21, T + .83, -.76), (x + s * .21, T + .95, -.66), (x + s * .21, T + .95, -.10), (x + s * .21, T + .83, -.02), (x + s * .21, T, -.02)], .021, 'vermell2', on, .1, 10)
    for k in range(1, 11): tub([(x - .21, k * .3, -.76), (x + .21, k * .3, -.76)], .0135, 'rovell', on, n=6)
    tub([(x - .66, 1.4, .66), (x + .66, 1.4, .66)], .018, 'rovell', on, n=8)
    for z in (-.62, .66): b(x, T - .13, z, 1.40, .08, .07, 'fusta_u', .01, on=on)
    for k in range(7): b(x, T - .05, -.60 + k * .212, 1.46, .05, .198, 'fusta_u', .008, on=on, sacs=.006)
    # el tauló: surt 3 m endavant i cau una mica
    b(x, T - .004, 1.55, .46, .042, 4.1, 'p_crem', .012, on=on, tomba=.0); b(x, T + .038, 2.95, .42, .006, 1.2, 'corda', .002, on=on); tub([(x - .30, T - .05, .80), (x + .30, T - .05, .80)], .04, 'rovell', on, n=10)
    # el pal que deia fins on arribava l'aigua
    for k in range(9): torn(x + 2.4, -3.2 + k * .5, 8.2, [(.055, 0), (.055, .5), (0, .5)], 'blanc' if k % 2 else 'vermell2', 14, on=on)


def main():
    mats(); pou(0); barca(20); retol(40); trampoli(60); rem(80)
    pla((-200, 0, -200), (200, 0, -200), (200, 0, 200), (-200, 0, 200), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    if '--render' in Z.ARGS:
        Z.imatges({'pou': ((-2.2, 2.0, 4.0), (0, 1.1, 0), 45), 'barca': ((23.6, 2.2, 3.6), (20, .9, 0), 45), 'retol': ((41.6, 1.9, 3.6), (40, 1.2, -2), 50), 'trampoli': ((55.5, 3.0, -4.5), (60.3, 2.2, 1), 55)}); return
    Z.cou('racons', {'racons': ([C.uneix(POU, 'pou'), C.uneix(BARCA, 'barca'), C.uneix(CAVALLETS, 'cavallets'), C.uneix(REM, 'rem'), C.uneix(RETOL, 'retol'), C.uneix(TRAMPOLI, 'trampoli')], 2048, None)}, mats, marge=.0012, sagna=2)


main()
