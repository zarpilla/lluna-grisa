"""
La boia de recollida de la Kessel, a la vall negada (part 3 i part 5, negada.ts): una plataforma rodona que sura davant de la presa, amb la
barana, l'escala per pujar-hi de la barca, l'acoblament de la mànega de la guarda, la vàlvula (la roda groga) i el fanal (el llum és de three).

    blender -b -P models/boia.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/boia.py                                                 public/boia: boia.glb i les textures

Coordenades (les del joc, girades): l'origen és BOIA (negada.ts) arran d'aigua, y amunt, i +z cap a la guarda (DOC_DIR). L'acoblament és a
z = BOIA_R - 0,4, la vàlvula a z = BOIA_R - 0,95, com a negada.ts. A -z, on s'amarra la barca, la barana té un pas
(entre dos candeleros, a dalt de l'escala); el rètol (de three) és al tram del costat, cap a +x.
"""
import math, os, sys
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import peces_cisterna as P
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, roda_maniobra, R
from cuina import G, M

C.LLEU = True
BOIA_R = 1.9
FANAL = (-1.15, 1.95, -.75)            # on és el llum de three (negada.ts, `FANAL_BOIA`)
PROP = []


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.4, brut=.6, gruix=.003):
        g = G(nom); n1, n2 = g.soroll(2.2, 6), g.soroll(9, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .7, .78); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.75, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.3, brut=.5, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('casc', '#9c3f2b', '#b04d36', '#4a2a1c', '#8d8a84', q=.45, rug=.55, pols=.2, brut=.75)
    pintat('blanc', '#d8d3c4', '#e6e1d4', '#6a4a36', '#8d8a84', q=.35, rug=.6, pols=.25, brut=.7)
    pintat('coberta', '#575c61', '#62676c', '#4a3626', '#8a8e91', q=.3, rug=.75, met=.1, pols=.5, brut=.8, gruix=.0015)
    pintat('groc', '#b88f2e', '#c9a43a', '#5a3a26', '#8d8a84', q=.3, rug=.45, pols=.2, brut=.6)
    simple('alga', '#2c3326', '#3d4430', .8, esc=5, pols=0, brut=.6)
    simple('galva', '#7f8487', '#9a9fa2', .45, .7, esc=12, pols=.25, brut=.6, gasta='#5a4a3a')
    simple('goma', '#181818', '#262523', .7, esc=8, pols=.4, brut=.4)
    simple('negre', '#1d1c1b', '#2c2a28', .6, esc=6, pols=.3)
    simple('acer', '#8b8e90', '#b5b7b8', .3, .9, esc=8, pols=.3)
    simple('vidre', '#8f8a70', '#a8a284', .15, esc=3, pols=.2, brut=.3)
    simple('corda', '#8d7c5c', '#b3a27e', .95, esc=30, pols=.4)


def boia():
    on = PROP; r = BOIA_R
    # el buidat: el casc vermell, la línia d'algues de sota l'aigua, la franja blanca i la defensa de goma de dalt
    rev((0, -.6, 0), [(0, 0), (r * 1.04, 0), (r * 1.05, .1), (r * 1.03, .62)], 'alga', on, 'y', 72, tapa=False)
    rev((0, .02, 0), [(r * 1.03, 0), (r * 1.015, .1), (r * 1.01, .29)], 'casc', on, 'y', 72, False, False)
    anell((0, .16, 0), r * 1.012, r * 1.024, .07, 'blanc', on, 'y', 72)
    rev((0, .29, 0), [(r * .99, 0), (r * 1.045, .005), (r * 1.065, .04), (r * 1.045, .075), (r * .99, .08)], 'goma', on, 'y', 72, False, False)
    for k in range(16):
        a = k * math.tau / 16; tubx([((r + .07) * math.cos(a), .29, (r + .07) * math.sin(a)), ((r + .07) * math.cos(a), .37, (r + .07) * math.sin(a))], .01, 'galva', on, rodo=.01, n=6)
    # la coberta: la planxa estriada, el registre del mig, les juntes
    disc((0, .34, 0), r * .995, .03, 'coberta', on, 'y', 72)
    for k in range(6):
        a = k * math.tau / 6 + .3; caixa((r * .5 * math.cos(a), .372, r * .5 * math.sin(a)), (r * .98, .004, .012), 'negre', on, R(-a, 'y'), bis=0)
    rev((.35, .37, .2), [(0, 0), (.36, 0), (.36, .04), (.33, .05), (0, .05)], 'coberta', on, 'y', 40)
    for k in range(10):
        a = k * math.tau / 10; hexa((.35 + .31 * math.cos(a), .42, .2 + .31 * math.sin(a)), .016, .014, 'galva', on, 'y')
    caixa((.35, .435, .2), (.18, .02, .04), 'galva', on, bis=.004)
    # la barana: dues baranes i dotze candeleros, amb les bases cargolades; oberta entre els dos de -z, que és per on s'hi puja
    for k in range(12):
        a = k * math.tau / 12 + math.pi / 12; x, z = (r - .12) * math.cos(a), (r - .12) * math.sin(a)
        rev((x, .37, z), [(.06, 0), (.06, .015), (.03, .02), (.026, .06)], 'galva', on, 'y', 12, False)
        tubx([(x, .4, z), (x, 1.37, z)], .022, 'galva', on, rodo=.01, n=10)
    for y in (.9, 1.37):
        tubx([((r - .12) * math.cos(a), y, (r - .12) * math.sin(a)) for a in [-math.pi * 5 / 12 + k * math.tau * 11 / 12 / 66 for k in range(67)]], .024 if y > 1 else .017, 'galva', on, rodo=.001, n=10)
    # l'escala per pujar-hi de la barca (a -z, on s'amarra) i les dues bites per lligar-la
    ea = -math.pi / 2
    for s in (-1, 1):
        a = ea + s * .13; x, z = (r + .1) * math.cos(a), (r + .1) * math.sin(a)
        tubx([(x, -.45, z), (x, .3, z), (x * (r - .02) / (r + .1), .44, z * (r - .02) / (r + .1)), (x * (r - .16) / (r + .1), .37, z * (r - .16) / (r + .1))], .02, 'galva', on, rodo=.08, n=10)
    for k in range(5):
        y = -.35 + k * .17; p0, p1 = [((r + .1) * math.cos(ea + s * .13), y, (r + .1) * math.sin(ea + s * .13)) for s in (-1, 1)]
        tubx([p0, p1], .014, 'galva', on, rodo=.01, n=8)
    for a in (-math.pi / 2 - .5, -math.pi / 2 + 1.0):
        x, z = (r - .35) * math.cos(a), (r - .35) * math.sin(a)
        rev((x, .37, z), [(.09, 0), (.09, .02), (.055, .03), (.055, .2), (.075, .22), (.075, .25), (0, .25)], 'negre', on, 'y', 20)
        en(Matrix.Translation(P.V((x, .54, z))) @ R(-a, 'y')); tubx([(-.12, 0, 0), (.12, 0, 0)], .022, 'negre', on, rodo=.01, n=10); en(None)
    # una corda enrotllada a la bita de la dreta
    x, z = (r - .35) * math.cos(-math.pi / 2 + 1.0), (r - .35) * math.sin(-math.pi / 2 + 1.0)
    for k in range(3): tubx([(x + (.075 + .012 * k) * math.cos(t * math.tau / 24), .45 + k * .025, z + (.075 + .012 * k) * math.sin(t * math.tau / 24)) for t in range(25)], .012, 'corda', on, rodo=.001, n=6)
    # l'acoblament (+z): la brida cargolada, el cos, el cap d'enganxar amb les orelles i la tapa negra
    z = r - .4
    rev((0, .37, z), [(0, 0), (.34, 0), (.34, .04), (.3, .05), (0, .05)], 'galva', on, 'y', 32)
    for k in range(8): a = k * math.tau / 8; hexa((.29 * math.cos(a), .42, z + .29 * math.sin(a)), .02, .02, 'acer', on, 'y')
    rev((0, .42, z), [(.24, 0), (.24, .04), (.21, .07), (.21, .5), (.26, .52), (.26, .58), (.3, .6), (.32, .63), (.32, .66), (0, .66)], 'groc', on, 'y', 32)
    for k in range(3):
        a = k * math.tau / 3; caixa((.33 * math.cos(a), 1.06, z + .33 * math.sin(a)), (.1, .06, .05), 'galva', on, R(-a, 'y'), bis=.008)
    rev((0, 1.08, z), [(0, 0), (.18, 0), (.18, .06), (.15, .08), (0, .08)], 'negre', on, 'y', 28)
    caixa((0, 1.17, z), (.18, .03, .04), 'negre', on, bis=.008)
    for k in range(6): a = k * .5; tubx([(.17 + .02 * k, 1.1 - .06 * k, z + .05 * math.sin(a)), (.19 + .02 * k, 1.07 - .06 * k, z + .05 * math.sin(a + .5))], .007, 'acer', on, rodo=.001, n=6)
    # la vàlvula: el cos sobre la coberta, la tija i la roda groga (és la que es toca), i el tub cap a l'acoblament
    z = r - .95
    rev((0, .37, z), [(.12, 0), (.12, .14), (.09, .16), (.09, .22), (.06, .24)], 'galva', on, 'y', 20, False)
    tubx([(0, .32, z), (0, .32, r - .4)], .055, 'galva', on, rodo=.01, n=12)
    rev((0, .6, z), [(.03, 0), (.03, .23), (0, .23)], 'acer', on, 'y', 12)
    en(Matrix.Translation(P.V((0, .82, z))) @ R(-math.pi / 2, 'x')); roda_maniobra((0, 0, 0), .18, 'groc', on, 4); en(None)      # (el joc se'n separa la roda pel lloc on és, per girar-la: src/gris/volant.ts, 1886)
    # el fanal: la pota, el braç, la gàbia (el llum de dins és de three) i el capell
    x, y, z = FANAL
    rev((x, .37, z), [(.11, 0), (.11, .03), (.06, .05), (.05, 1.4), (.06, 1.42)], 'galva', on, 'y', 16, False)
    rev((x, y - .16, z), [(.09, 0), (.1, .03), (.1, .05), (0, .05)], 'negre', on, 'y', 20)
    for k in range(6): a = k * math.tau / 6; tubx([(x + .1 * math.cos(a), y - .12, z + .1 * math.sin(a)), (x + .1 * math.cos(a), y + .12, z + .1 * math.sin(a))], .008, 'negre', on, rodo=.001, n=6)
    rev((x, y - .12, z), [(.075, 0), (.075, .24)], 'vidre', on, 'y', 20, False, False)
    rev((x, y + .12, z), [(0, 0), (.13, 0), (.13, .02), (.06, .08), (.03, .1), (0, .11)], 'negre', on, 'y', 24)

def main():
    mats(); boia()
    if '--render' in Z.ARGS: Z.imatges({'boia': ((-4.5, 2.6, -4.2), (0, .6, 0), 45), 'davant': ((0, 2.4, 5.5), (0, .7, 0), 45)}); return
    Z.cou('boia', {'boia': ([C.uneix(PROP, 'boia')], 2048, None)}, mats, marge=.0012)


main()
