"""
El semàfor de la Kessel, a la ruta revisada del congost (src/gris/congost.ts, tasca 1688): penja de l'arc i de la roca encallada, i mira cap a Cabal (-z).
L'origen és el del lloc (alLloc): el fons del riu; la caixa va de 23,2 a 30,8 m. Els vidres són peces a part, que el joc encén.
    blender -b -P models/semafor.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/semafor.py                                               public/semafor
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, tubx, hexa, lletra, en, R, V
from cuina import G, M
from metall import cou_oclusio, T
from textos import text as txt

C.LLEU = True
P = {}


def mats():
    def m(nom, a, b_, rug, esc=3, met=0., brut=.9, gasta=None, quant=.85):
        g = G(nom); n = g.soroll(esc, 8); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 6, 5), .003, met, pols=.25, brut=brut, gasta=gasta, quantgasta=quant)
    m('groc', '#a8842c', '#c49c38', .6, 1.2, .1, 1., '#5a4436'); m('negre', '#1a1b1c', '#262728', .7, 2); m('ferro', '#3a3532', '#5a4436', .75, 3, .2); m('crema', '#b5ad98', '#cbc3ad', .8, 1.5); m('fosc', '#1d1c1a', '#282623', .8, 4); m('cable', '#16171a', '#202124', .8, 5)


def semafor():
    on = P['semafor'] = []; rnd = random.Random(4); en(R(math.pi, 'y'))      # (fet de cara a z; girat, mira cap a Cabal)
    caixa((0, 27, 0), (3.5, 7.6, 1.5), 'groc', on, bis=.18); caixa((0, 27, .8), (3.0, 7.0, .16), 'negre', on, bis=.06)
    for y in (28.4, 25.2):                                          # els dos ulls: l'anella, i la visera, oberta per sota
        anell((0, y, .92), 1.12, 1.32, .3, 'ferro', on, 'z', 48)
        n = 26
        for k in range(n):
            a = math.radians(-28 + 236 * (k + .5) / n); caixa((math.cos(a) * 1.36, y + math.sin(a) * 1.36, 1.55), (.06, 1.36 * math.radians(236) / n + .03, 1.25 + .35 * math.sin(a)), 'negre', on, R(a), bis=.008)
        for k in range(8): a = math.tau * k / 8; hexa((math.cos(a) * 1.22, y + math.sin(a) * 1.22, 1.06), .055, .06, 'ferro', on, 'z')
    for s in (-1, 1):                                               # les nervadures dels costats i les orelles
        for k in range(5): caixa((s * 1.79, 24.2 + k * 1.4, 0), (.1, .16, 1.3), 'ferro', on, bis=.02)
        caixa((s * 1.2, 31.0, 0), (.5, .6, .9), 'ferro', on, bis=.05)
        # els tirants, fins a dins de la roca, i els de través
        tubx([(s * 1.2, 31, 0), (s * 2.6, 41, 0)], .13, 'ferro', on, n=10); tubx([(s * 1.2, 32.2, .0), (-s * 1.75, 35.6, 0)], .06, 'ferro', on, n=8)
        anell((s * 1.2, 31.25, 0), .13, .24, .3, 'ferro', on, 'y', 16)
    # el rètol de sota, i la caixa del darrere amb els cables
    caixa((0, 22.75, .1), (4.4, .95, .1), 'crema', on, bis=.03); lletra(txt('pasRevisat'), (0, 22.63, .17), .36, 'fosc', on)
    for s in (-1, 1): tubx([(s * 1.4, 23.3, .1), (s * 1.4, 23.0, .1)], .05, 'ferro', on, n=8)
    lletra(txt('kessel'), (0, 23.5, .885), .34, 'crema', on)
    caixa((0, 28.2, -.95), (1.7, 2.2, .5), 'ferro', on, bis=.06); caixa((.55, 28.2, -1.22), (.1, .5, .08), 'groc', on, bis=.02)
    for k, x in enumerate((-.5, -.1, .35)): tubx([(x, 29.2, -.95), (x + rnd.uniform(-.2, .2), 31.5, -1.1 - k * .15), (x * 2 + 1.4, 35, -.7), (x * 2 + 1.8, 41, -.3)], .07, 'cable', on, rodo=.9, n=8)
    for s in (-1, 1):                                               # la plaqueta dels cargols de la cara
        for y in (23.8, 30.2): hexa((s * 1.35, y, .9), .08, .08, 'ferro', on, 'z')
    for nom, y in (('vermell', 28.4), ('verd', 25.2)): L = P[nom] = []; rev((0, y, .86), [(1.14, 0), (1.1, .1), (.8, .24), (.4, .32), (0, .34)], 'crema', L, 'z', 40)
    en(None)


def main():
    mats(); semafor()
    if '--render' in Z.ARGS: [o.data.materials.__setitem__(0, M['negre']) for o in P['verd']]; return Z.imatges({'davant': ((-7, 22, -15), (0, 27.4, 0), 40), 'darrere': ((8, 30, 12), (0, 28, 0), 42)})
    cou_oclusio('semafor', {'semafor': (Z.ajunta(P), 1024)}, {})


main()
