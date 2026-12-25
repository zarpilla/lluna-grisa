"""
La runa que sura al llac (part 3, a rem fins a la boia: 1650, 1657): un tros de teulada, el dipòsit d'aigua del poble i un tram de moll, que la riuada
es va endur. Fan ombra al focus de la presa (negada.ts, OMBRES): uns 8,4 m d'ample (x), 2,6 m per damunt de l'aigua (y = 0), i gruix cap a z.
    blender -b -P models/runa.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/runa.py                                               public/runa
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, tubx, en, R, V
from cuina import G, M
from metall import cou_oclusio, aparta, T

C.LLEU = True
P = {}


def mats():
    def m(nom, a, b_, rug, esc=3, met=0., brut=.9, gasta=None, quant=.85):
        g = G(nom); n = g.soroll(esc, 8); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 6, 5), .003, met, pols=.2, brut=brut, gasta=gasta, quantgasta=quant)
    def rovell(nom, a, b_, rug):
        g = G(nom); n1, n2 = g.soroll(1.2, 6), g.soroll(5, 9, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .35)), .56, .68)
        M[nom] = g.fi(g.mes(ro, col, '#5a3320'), rug, g.op('MULTIPLY', ro, n2), .003, .1, pols=.15, brut=.8)
    rovell('zinc', '#7f8a8c', '#98a2a2', .5); rovell('vermell', '#8f4432', '#a5543f', .6); rovell('bido', '#3f5f68', '#527680', .55); m('ferro', '#3a3532', '#5a4436', .75, 6)
    m('biga', '#4a3a2b', '#6b553e', .9, 5, gasta='#8d7a62'); m('post', '#6f6353', '#8d806c', .92, 4, gasta='#a3967f'); m('post2', '#57493a', '#716251', .92, 4); m('teula', '#8d5238', '#b06a48', .9, 3); m('teula2', '#74432f', '#93573d', .92, 3)
    m('mur', '#b3a88f', '#cbbfa4', .95, 2); m('corda', '#8b7a55', '#a8956c', .95, 20)


def teulada():
    """Un pendent sencer, caigut de costat: les bigues a sota i les teules amb alguna de menys; en un cantell, un tros de mur."""
    on = P['teulada'] = []; rnd = random.Random(3); g = T(0, .72, .1) @ R(math.radians(3), 'z') @ R(math.radians(-52), 'x'); en(g)      # (local: x al llarg, z cap avall del pendent, y cap a fora)
    for k in range(9): caixa((-3.9 + k * .975, -.12, rnd.uniform(-.1, .1)), (.12, .16, 4.5 + rnd.uniform(-.3, .3)), 'biga', on, bis=.012)
    for z in (-2.1, -.7, .7, 2.1): caixa((0, -.02, z), (8.2, .05, .16), 'biga', on, bis=.008)
    caixa((0, .015, 0), (8.0, .025, 4.35), 'post2', on, bis=.004)
    for i in range(34):
        for j in range(11):
            x, z = -3.95 + i * .239, -2.05 + j * .405
            if (abs(x - 2.6) + abs(z + 1.5) * .8 < 1.0) or (abs(x + 3.3) + abs(z - 1.7) < .9) or rnd.random() < .025: continue
            tubx([(x + rnd.uniform(-.01, .01), .075, z - .24), (x + rnd.uniform(-.015, .015), .055 + rnd.uniform(0, .015), z + .24)], .105, 'teula' if rnd.random() < .68 else 'teula2', on, rodo=.001, n=8)
    caixa((0, .13, -2.2), (8.1, .16, .22), 'teula2', on, bis=.05); en(None)
    en(T(-3.5, .2, -.55) @ R(math.radians(-9), 'z')); caixa((0, .55, 0), (1.1, 2.0, .34), 'mur', on, bis=.05); caixa((.35, 1.65, 0), (.5, .5, .33), 'mur', on, bis=.06); en(None)


def diposit():
    """El dipòsit d'aigua, ajagut, amb les potes de ferro a l'aire a un costat i l'escaleta."""
    on = P['diposit'] = []; rnd = random.Random(5); r = 1.55; y = 1.0; en(T(0, y, 0) @ R(math.radians(2.5), 'z'))
    rev((-3.9, 0, 0), [(0, -.28), (.6, -.24), (1.1, -.13), (r - .06, 0), (r, .04), (r, 7.76), (r - .06, 7.8), (1.1, 7.93), (.6, 8.04), (0, 8.08)], 'zinc', on, 'x', 56)
    for x in (-3.8, -1.95, 0, 1.95, 3.7): anell((x, 0, 0), r - .01, r + .05, .09, 'ferro', on, 'x', 56)
    for x in (-2.9, -.95, .95, 2.9):
        for k in range(30): a = k * math.tau / 30; caixa((x, (r + .004) * math.sin(a), (r + .004) * math.cos(a)), (.035, .02, .035), 'ferro', on, R(-a + math.pi / 2, 'x'), bis=.005)
    rev((1.0, r - .05, .25), [(.36, 0), (.36, .16), (.42, .16), (.42, .2), (0, .24)], 'vermell', on, 'y', 28)
    for s in (-.2, .2): tubx([(-3.6, .9 + s * .4, r * .82 + .16 + s * -.5), (3.4, .9 + s * .4, r * .82 + .16 + s * -.5)], .026, 'vermell', on, rodo=.002, n=8)
    for k in range(17): tubx([(-3.5 + k * .42, .82, r * .82 + .26), (-3.5 + k * .42, .98, r * .82 + .06)], .016, 'vermell', on, rodo=.002, n=6)
    tubx([(-3.9, -.5, 0), (-4.35, -.5, 0), (-4.45, -.2, .1), (-4.45, .5, .15)], .09, 'ferro', on, rodo=.12, n=14); en(None)
    for x in (-2.7, 2.7):
        for s in (-1, 1): tubx([(x, .3, -1.1 + s * .2), (x + s * .5, 2.35 + rnd.uniform(-.2, .15), -1.75 - .3 * s)], .06, 'ferro', on, rodo=.003, n=8)
    tubx([(-3.2, 2.0, -1.5), (3.2, 2.15, -1.95)], .045, 'ferro', on, rodo=.003, n=8)


def moll():
    """Un tram de moll que s'ha posat dret de costat: les posts de cara, els bidons que el feien surar i dos pilons amb la corda."""
    on = P['moll'] = []; rnd = random.Random(9); en(T(0, 1.0, 0) @ R(math.radians(-2), 'z') @ R(math.radians(14), 'x'))      # (local: x al llarg, y amunt, z el gruix)
    for y in (-1.15, 0, 1.15): caixa((0, y, -.12), (8.3, .2, .16), 'biga', on, bis=.015)
    k = 0; x = -4.1
    while x < 4.1:
        w = rnd.uniform(.17, .23)
        if not (.9 < x < 1.3 or -2.75 < x < -2.55): caixa((x + w / 2, rnd.uniform(-.06, .06), rnd.uniform(-.008, .008)), (w - .02, 3.0 + rnd.uniform(-.25, .12), .055), 'post' if rnd.random() < .7 else 'post2', on, R(rnd.uniform(-.012, .012), 'z'), bis=.008)
        x += w
    for x in (-2.9, 0.1, 2.8):
        rev((x - .45, -.55, -.62), [(0, .02), (.27, .02), (.285, 0), (.3, .02), (.29, .05), (.29, .3), (.305, .32), (.29, .34), (.29, .58), (.305, .6), (.29, .62), (.29, .87), (.3, .9), (.285, .92), (.27, .9), (0, .9)], 'bido', on, 'x', 32)
        for s in (-.28, .28): anell((x + s, -.55, -.62), .3, .315, .05, 'ferro', on, 'x', 28)
    for x in (-3.7, 3.6): rev((x, -1.4, .2), [(0, 0), (.13, 0), (.13, 2.95), (.1, 3.02), (0, 3.04)], 'biga', on, 'y', 16)
    tubx([(-3.7, 1.2, .34), (-2.4, .35, .22), (-.8, -.1, .18), (1.2, .1, .2), (2.6, .6, .22), (3.6, 1.15, .34)], .035, 'corda', on, rodo=.5, n=8); en(None)


def main():
    mats(); teulada(); diposit(); moll(); llocs = aparta(P, 14.)
    if '--render' in Z.ARGS:
        print('LLOCS', llocs); return Z.imatges({n: ((x + 5, 3.4, 11), (x, .9, 0), 42) for n, x in (('teulada', 0), ('diposit', 14), ('moll', 28))})
    cou_oclusio('runa', {'runa': (Z.ajunta(P), 2048)}, llocs)


main()
