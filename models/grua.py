"""
El carro de la grua del taller de Cabal (1630): va a cavall de la biga, amb quatre rodes, el motor, el tambor i un balancí amb els dos ganxos.

    blender -b -P models/grua.py -- --render carpeta [--rapid]
    blender -b -P models/grua.py                                   public/grua

L'origen, el del `carro` de src/gris/terminal/sales.ts, a (8; 5,1; 4,8): la biga va de y 0,3 a 0,6 i de z -0,2 a 0,2, i els cables (de three)
surten de y -0,25, a x -0,6 i 1,6.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, hexa, tubx, en, R
from cuina import G, M
from metall import planxa, cou_oclusio

C.LLEU = True


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5):
        g = G(nom); n1, n2 = g.soroll(1.8, 6), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .7, .79); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .0025, 0., gasta=gasta, quantgasta=.7, pols=.2, brut=.7)
    def simple(nom, a, b_, rug, met=0., esc=6, brut=.6):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=.15, brut=brut)
    pintat('groc', '#b88f2e', '#c9a43a', '#5a3a26', '#8d8a84'); pintat('ferro', '#474d52', '#53595e', '#4f3222', '#94989a', q=.35); pintat('motor', '#4d5a52', '#58655c', '#4f3222', '#8c8c84', q=.35)
    pintat('vermell', '#b03e28', '#c24d34', '#4a2a1c', '#8d8a84', q=.35)
    simple('acer', '#7d8184', '#9a9da0', .35, .35, esc=9); simple('negre', '#1c1c1b', '#2a2927', .55); simple('blanc', '#d8d3c4', '#e6e1d4', .5)


def carro(on):
    # les dues galtes, a banda i banda de la biga, amb les rodes que roden per sobre i els eixos
    for s in (-1, 1):
        caixa((0, .32, s * .27), (1.0, .96, .03), 'groc', on, bis=.006)
        for x in (-.47, .47): caixa((x, .32, s * .3), (.05, .96, .05), 'groc', on, bis=.006)
        for x in (-.3, .3):
            rev((x, .67, s * .285), [(.055, 0), (.055, .03), (.04, .045), (0, .045)] if s > 0 else [(.055, 0), (.055, -.03), (.04, -.045), (0, -.045)], 'ferro', on, 'z', 18)
            for k in range(5): a = k * math.tau / 5; hexa((x + .075 * math.cos(a), .67 + .075 * math.sin(a), s * .285 - (.0 if s > 0 else .008)), .011, .01, 'acer', on)
        for x in (-.4, -.2, 0, .2, .4): hexa((x, -.1, s * .285 - (0 if s > 0 else .01)), .014, .011, 'acer', on)
        caixa((0, .12, s * .292), (.5, .14, .008), 'blanc', on, bis=.002)
        for k in range(6): caixa((-.17 + k * .068, .12, s * .297), (.035, .06, .003), 'negre', on, bis=.0)
    for x in (-.3, .3):
        tubx([(x, .67, -.26), (x, .67, .26)], .022, 'acer', on, rodo=.001, n=12)
        for z in (-.13, .13): rev((x, .67, z - .03), [(.05, 0), (.085, 0), (.085, .012), (.07, .014), (.07, .06), (.05, .06)], 'acer', on, 'z', 24)
    # sota la biga: el travesser, el tambor amb el cable enrotllat, el reductor i el motor amb les aletes
    caixa((0, .235, 0), (.96, .03, .52), 'groc', on, bis=.005)
    for x in (-.34, .2): caixa((x, .06, 0), (.03, .34, .36), 'ferro', on, bis=.005)
    rev((-.325, .05, 0), [(0, 0), (.15, 0), (.15, .02), (.11, .022), (.11, .49), (.15, .492), (.15, .512), (0, .512)], 'ferro', on, 'x', 30)
    for k in range(20): anell((-.29 + k * .0225, .05, 0), .108, .122, .02, 'negre', on, 'x', 22)
    caixa((.29, .05, 0), (.15, .3, .3), 'motor', on, bis=.02)
    for a in (-1, 1):
        for b in (-1, 1): hexa((a * .055 + .29, .05 + b * .12, .15), .01, .008, 'acer', on)
    rev((.365, .05, 0), [(0, 0), (.1, 0), (.1, .24), (.085, .26), (0, .26)], 'motor', on, 'x', 26)
    for k in range(14): a = k * math.tau / 14; caixa((.48, .05 + .108 * math.cos(a), .108 * math.sin(a)), (.2, .026, .008), 'motor', on, R(a, 'x'), bis=.002)
    caixa((-.43, .06, 0), (.13, .26, .28), 'ferro', on, bis=.012); caixa((-.5, .06, 0), (.012, .22, .24), 'ferro', on, bis=.004); hexa((-.45, .12, .14), .02, .02, 'vermell', on)
    tubx([(-.43, .19, .1), (-.43, .215, .1), (.45, .215, .19), (.45, .14, .05)], .011, 'negre', on, rodo=.03, n=8)
    # el balancí: dos cables curts del tambor, la biga petita i, a cada punta, la politja i el ganxo
    for x in (-.2, .1): tubx([(x, -.06, .1), (x + .02, -.15, .02)], .009, 'negre', on, rodo=.001, n=8)
    caixa((.5, -.19, 0), (2.5, .1, .05), 'groc', on, bis=.006)
    for y in (-.142, -.238): caixa((.5, y, 0), (2.5, .014, .13), 'groc', on, bis=.004)
    for x in (-.2, .12): caixa((x, -.13, 0), (.09, .08, .05), 'ferro', on, bis=.008)
    for x in (.45, .95): tubx([(x, -.14, 0), (x - .28 if x > .6 else x - .1, .2, 0)], .012, 'acer', on, rodo=.001, n=10)
    for x in (-.6, 1.6):
        for s in (-1, 1): caixa((x, -.24, s * .055), (.13, .18, .012), 'vermell', on, bis=.01)
        rev((x, -.25, -.04), [(.02, 0), (.055, 0), (.045, .02), (.045, .06), (.055, .08), (.02, .08)], 'acer', on, 'z', 22); tubx([(x, -.25, -.07), (x, -.25, .07)], .014, 'acer', on, rodo=.001, n=10)
        rev((x, -.4, 0), [(0, 0), (.026, 0), (.026, .07), (.014, .075), (.014, .1), (0, .1)], 'acer', on, 'y', 16)
        p = [(x + .055 * math.sin(a), -.475 + .055 * math.cos(a), 0) for a in [math.radians(t) for t in range(0, 271, 30)]]; tubx([(x, -.39, 0), *p], .015, 'vermell', on, rodo=.02, n=10)


def main():
    P = {'carro': []}; mats(); carro(P['carro'])
    if '--render' in Z.ARGS: return Z.imatges({'carro': ((2.3, -.9, 2.3), (.35, .1, 0), 42), 'darrere': ((-1.8, .3, -2.0), (.2, .1, 0), 44)})
    cou_oclusio('grua', {'grua': (Z.ajunta(P), 1024)})


main()
