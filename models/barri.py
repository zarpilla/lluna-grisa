"""
El barri del personal de Cabal (src/gris/barri/, tasca 1691): barracons de planxa i de dogues de dipòsit vell, en mòduls de 3 m que el joc posa on toca
(src/gris/barri/acabat.ts). Cada peça té l'origen a terra (y = 0), mira cap a +z i té la paret a z = 0.

    blender -b -P models/barri.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/barri.py                                    public/barri

Parets de baix (3 m d'alt): b_*; de dalt (2,4 m; el joc les aixafa si cal): d_*. b_llisa és on ella deixa la mà de guix. Els vidres, a part: el joc els encén.
"""
import math, os, random, sys
import bpy, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import cabal as K
from peces_cisterna import caixa, rev, anell, disc, hexa, en, lletra, loft, tubx, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import cou_oclusio, T
from textos import text as txt

PI, TAU = math.pi, math.tau
ATLES = {'parets': {}, 'coses': {}}
MIDES = {'parets': 4096, 'coses': 2560}


def peca(a, n): ATLES[a][n] = []; en(None); return ATLES[a][n]


def mats():
    K.mats()
    fr = lambda g, w, p: g.op('MULTIPLY', g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', w, 100 * p), p)), .5))), p)
    def pla(nom, a, b_, sota, rov, junta=None, q=.6, rug=.7, gr=.008, veta=False):
        """Pintura vella sobre paret plana: regalims, desconxats, juntes (l'ample i l'alt de la planxa) i la pols de baix."""
        g = G(nom); x, y, z = Z.loc(g); n1, n2, n3 = g.soroll(.7, 7), g.soroll(3.2, 9, .7), g.soroll(15, 5, .7); alt = g.op('MULTIPLY', n2, .3)
        col = g.mes(g.rampa(n1, .3, .7), a, b_); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1.3, 7, .65, estira=(7, 7, .3)), .48, .74), .6), col, rov)
        if veta: v_ = g.soroll(2.2, 9, .7, estira=(12, 12, .5)); col = g.mes(g.op('MULTIPLY', g.rampa(v_, .4, .7), .55), col, sota); alt = g.op('ADD', alt, g.op('MULTIPLY', v_, .7))
        s = g.op('ADD', g.op('ADD', n2, g.op('MULTIPLY', g.vora(.03), .18)), g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), .4)); salta = g.rampa(s, .64 - q * .06, .67 - q * .06); col = g.mes(g.op('MULTIPLY', salta, .9), col, sota); alt = g.op('SUBTRACT', alt, g.op('MULTIPLY', salta, .35))
        if junta: ju = g.rampa(g.op('MINIMUM', fr(g, x, junta[0]), fr(g, z, junta[1])), .012, .004); col = g.mes(g.op('MULTIPLY', ju, .85), col, '#1f1b17'); alt = g.op('SUBTRACT', alt, ju)
        col = g.mes(g.op('MULTIPLY', g.rampa(n3, .56, .76), .25), col, '#2a241e'); col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', n2, 1.1)), 1.35, .35), .62), col, '#8c8576')
        M[nom] = g.fi(col, rug, alt, gr, 0., gasta='#a39c91', quantgasta=.4, pols=0, brut=.8)
    pla('b_gris', '#767d7c', '#8b918e', '#54473c', '#5a4030', (1.5, 1.5)); pla('b_blau', '#48626c', '#5d7881', '#8a8576', '#5a4030', None, q=.9); pla('b_os', '#a39a86', '#b8af9a', '#6d6152', '#6a4e38', None, q=.8); pla('b_rovell', '#7d4d36', '#96603f', '#4a3428', '#38261d', (1., 1.5), q=1.)
    pla('b_doga', '#7a5c3c', '#957450', '#4e3a27', '#3a2a1c', None, q=.5, rug=.85, gr=.012, veta=True); pla('b_porta', '#4c6a58', '#5f7f6b', '#8b8371', '#4a3728', None, q=1.); pla('b_ocre', '#a27b3e', '#b98f4d', '#6b5c48', '#5b412c', None, q=.9); pla('b_fosc', '#35322e', '#443f39', '#5a4233', '#2c211a', None, q=.6)


# ─── Parets ──────────────────────────────────────────────────────────────────
W, H, HD = 3., 3., 2.4
ONA = lambda on, x0, x1, y0, y1, mat, z=.0, pas=.15: [rev(((x0 + (k + .5) * (x1 - x0) / round((x1 - x0) / pas)), y0, z), [(pas * .36, 0), (pas * .36, y1 - y0)], mat, on, 'y', 8) for k in range(round((x1 - x0) / pas))]


def fons(on, h, mat='b_gris', socol=True):
    caixa((0, h / 2, -.1), (W, h, .2), mat, on, bis=.004)
    if socol: caixa((0, .13, .03), (W, .26, .12), 'formigo', on, bis=.02)


def finestra(on, vi, y, w, h, mat, cortina=True):
    """El marc, l'ampit i els porticons; el vidre, enfonsat, a la peça `vi`."""
    [caixa((0, y + s * (h / 2 + .035), .05), (w + .2, .07, .14), 'b_fosc', on, bis=.01) for s in (-1, 1)]; [caixa((s * (w / 2 + .035), y, .05), (.07, h, .14), 'b_fosc', on, bis=.01) for s in (-1, 1)]
    caixa((0, y - h / 2 - .09, .11), (w + .34, .05, .26), 'b_doga', on, bis=.012); caixa((0, y, .035), (.035, h, .04), 'b_fosc', on, bis=.005); caixa((0, y + h * .12, .035), (w, .035, .04), 'b_fosc', on, bis=.005); caixa((0, y, .012), (w, h, .012), 'plastic', vi, bis=.002)
    if cortina: [caixa((-w / 2 + .05 + k * .055, y - .02, .022 + .006 * (k % 2)), (.05, h - .05, .012), 'drap_b' if mat != 'b_blau' else 'drap_g', on, bis=.004) for k in range(max(3, int(w * 5)))]


def canto_vell(on, h, mat='b_fosc'): [caixa((s * (W / 2 - .045), h / 2, .02), (.09, h, .07), mat, on, bis=.01) for s in (-1, 1)]


def baixos():
    rnd = random.Random(12)
    on = peca('parets', 'b_llisa'); fons(on, H, 'b_os'); canto_vell(on, H); caixa((0, 2.86, .03), (W, .12, .08), 'b_fosc', on, bis=.012); [hexa((s * 1.36, y, .0), .022, .02, 'ferro', on) for s in (-1, 1) for y in (.6, 1.5, 2.4)]
    on = peca('parets', 'b_xapa'); fons(on, H, 'b_fosc'); ONA(on, -1.42, 1.42, .24, 2.86, 'b_blau'); canto_vell(on, H); caixa((0, 2.9, .04), (W, .12, .1), 'b_fosc', on, bis=.012); caixa((.55, 1.0, .07), (1.1, .8, .02), 'b_rovell', on, R(.05), bis=.004); [hexa((.55 + sx * .48, 1. + sy * .33, .08), .02, .02, 'acer', on) for sx in (-1, 1) for sy in (-1, 1)]; [hexa((-1.35 + k * .3, 2.72, .055), .016, .014, 'ferro', on) for k in range(10)]
    on = peca('parets', 'b_dogues'); fons(on, H, 'b_fosc')
    for k in range(12): caixa((-1.375 + k * .25, 1.55 + rnd.uniform(-.02, .02), .02 + rnd.uniform(0, .006)), (.238, 2.66, .07), 'b_doga', on, R(rnd.uniform(-.004, .004)), bis=.012)
    for y in (.62, 2.35): caixa((0, y, .07), (W, .11, .02), 'p_ferro', on, bis=.004); caixa((.7, y, .1), (.2, .17, .05), 'p_ferro', on, bis=.012); [hexa((.7 + s * .06, y, .125), .022, .03, 'acer', on) for s in (-1, 1)]; [hexa((-1.375 + k * .25, y, .078), .012, .012, 'ferro', on) for k in range(12)]
    on = peca('parets', 'b_planxa'); fons(on, H, 'b_rovell'); [caixa((x, y, .012), (1.44, 1.3, .03), 'b_rovell', on, bis=.008) for x in (-.75, .75) for y in (.95, 2.3)]
    for x in (-1.42, -.08, .08, 1.42): [hexa((x, .38 + k * .17, .026), .014, .014, 'ferro', on) for k in range(15)]
    disc((.75, 1.9, .025), .3, .03, 'p_ferro', on, n=26); anell((.75, 1.9, .05), .2, .3, .035, 'ferro', on, n=26); [hexa((.75 + math.cos(TAU * k / 8) * .25, 1.9 + math.sin(TAU * k / 8) * .25, .08), .022, .02, 'acer', on) for k in range(8)]; caixa((0, 2.94, .03), (W, .1, .08), 'b_fosc', on, bis=.01)
    on = peca('parets', 'b_finestra'); vi = peca('parets', 'v_finestra'); fons(on, H, 'b_os'); canto_vell(on, H); finestra(on, vi, 1.75, 1.0, .95, 'b_os'); caixa((0, 2.9, .04), (W, .12, .1), 'b_fosc', on, bis=.012)
    for s in (-1, 1): caixa((s * .78, 1.75, .06), (.42, 1.0, .05), 'b_porta', on, bis=.01); [caixa((s * .78, 1.42 + k * .165, .088), (.34, .1, .02), 'b_porta', on, R(.5, 'x'), bis=.004) for k in range(5)]
    caixa((0, 2.36, .2), (1.5, .03, .42), 'galva', on, R(.22, 'x'), bis=.005); [tubx([(s * .66, 2.12, .02), (s * .66, 2.3, .36)], .012, 'ferro', on, n=6) for s in (-1, 1)]
    on = peca('parets', 'b_porta'); fons(on, H, 'b_gris'); canto_vell(on, H); caixa((-.25, 1.16, .02), (1.12, 2.32, .12), 'b_fosc', on, bis=.015); caixa((-.25, 1.13, .07), (.94, 2.12, .06), 'b_porta', on, bis=.012); [caixa((-.25, y, .105), (.72, .74, .02), 'b_porta', on, bis=.02) for y in (.62, 1.6)]; rev((.12, 1.08, .1), [(.012, 0), (.012, .05), (.03, .055), (.032, .08), (0, .09)], 'llauto' if 'llauto' in M else 'acer', on, 'z', 14)
    caixa((-.25, .06, .28), (1.2, .12, .5), 'formigo', on, bis=.025); caixa((-.25, 2.5, .26), (1.5, .04, .56), 'galva', on, R(.16, 'x'), bis=.006); [tubx([(-.25 + s * .66, 2.2, .02), (-.25 + s * .66, 2.44, .46)], .014, 'ferro', on, n=6) for s in (-1, 1)]
    caixa((.72, 1.72, .02), (.42, .27, .02), 'crema', on, bis=.004); lletra(txt('dormitori'), (.72, 1.79, .032), .062, 'negre', on); lletra(txt('llits'), (.72, 1.69, .032), .075, 'negre', on); lletra(txt('silenci'), (.72, 1.62, .032), .034, 'negre', on)
    for q, s in enumerate((-1, 1)): en(T(.62 + s * .09, .0, .22) @ R(.2 * s + .15, 'y')); loft([(0, .34, -.02), (0, .2, -.02), (0, .1, -.01), (0, .05, .03)], [(.062, .062), (.055, .058), (.048, .058), (.048, .085)], 'cuiro', on, 14); loft([(0, .05, 0), (0, .045, .08), (0, .035, .16)], [(.046, .045), (.048, .04), (.03, .025)], 'cuiro', on, 12); caixa((0, .012, .04), (.1, .024, .25), 'negre', on, bis=.01); en(None)      # unes botes, a la porta
    on = peca('parets', 'b_tubs'); fons(on, H, 'b_gris'); canto_vell(on, H); caixa((0, 2.9, .04), (W, .12, .1), 'b_fosc', on, bis=.012)
    for k, (x, r_, m) in enumerate(((-.95, .055, 'coure'), (-.75, .04, 'p_ferro'), (-.6, .04, 'p_ferro'))): tubx([(x, .2, .11), (x, 2.0 + k * .16, .11), (1.5, 2.0 + k * .16, .11)], r_, m, on, rodo=.12, n=12); [anell((x, y, .11), r_, r_ + .022, .05, 'ferro', on, 'y', 14) for y in (.7, 1.6)]; [caixa((x_, 2. + k * .16, .06), (.05, .1, .1), 'ferro', on, bis=.008) for x_ in (-.2, .55, 1.25)]
    caixa((.35, 1.25, .09), (.62, .74, .18), 'b_fosc', on, bis=.02); disc((.35, 1.36, .18), .2, .02, 'crema', on, n=30); anell((.35, 1.36, .19), .19, .225, .03, 'acer', on, n=30); [caixa((.35 + math.sin(a) * .155, 1.36 + math.cos(a) * .155, .203), (.01, .035, .004), 'negre', on, R(-a), bis=.001) for a in [TAU * k / 12 for k in range(12)]]; caixa((.39, 1.4, .207), (.014, .15, .006), 'vermell', on, R(-.8), bis=.002)
    caixa((.35, 1.02, .185), (.46, .13, .012), 'crema', on, bis=.003); lletra(txt('aiguaPersonal'), (.35, 1.04, .193), .034, 'negre', on); lletra(txt('esCompta'), (.35, .99, .193), .04, 'negre', on); tubx([(.35, .9, .09), (.35, .2, .09)], .035, 'coure', on, n=10)
    [caixa((1.05, 1.0 + k * .14, .02), (.5, .08, .05), 'b_fosc', on, R(.5, 'x'), bis=.005) for k in range(5)]


def alts():
    rnd = random.Random(5)
    on = peca('parets', 'd_xapa'); fons(on, HD, 'b_fosc', False); ONA(on, -1.42, 1.42, .1, 2.3, 'b_ocre'); canto_vell(on, HD); caixa((0, .06, .05), (W, .12, .12), 'b_fosc', on, bis=.012)
    on = peca('parets', 'd_llistons'); fons(on, HD, 'b_fosc', False); [caixa((0, .13 + k * .2, .02 + .012 * (k % 2)), (W - .02, .185, .045), 'b_doga', on, R(rnd.uniform(-.004, .004)), bis=.01) for k in range(12)]; canto_vell(on, HD, 'b_doga')
    on = peca('parets', 'd_finestra'); vi = peca('parets', 'v_alta'); fons(on, HD, 'b_gris', False); canto_vell(on, HD); finestra(on, vi, 1.25, .8, .8, 'b_gris'); caixa((0, .06, .05), (W, .12, .12), 'b_fosc', on, bis=.012); tubx([(1.05, 0, .09), (1.05, 2.4, .09)], .045, 'p_ferro', on, n=10); [anell((1.05, y, .09), .045, .07, .05, 'ferro', on, 'y', 12) for y in (.5, 1.8)]
    caixa((-1.0, 1.2, .16), (.62, .46, .3), 'llis', on, bis=.025); anell((-1.0, 1.2, .31), .15, .18, .025, 'ferro', on, n=20); disc((-1., 1.2, .3), .155, .01, 'negre', on, n=20); [caixa((-1., 1.2, .322), (.31, .014, .01), 'ferro', on, R(PI * k / 3)) for k in range(3)]
    on = peca('parets', 'd_planxa'); fons(on, HD, 'b_rovell', False); [caixa((x, 1.22, .012), (.94, 2.2, .03), 'b_rovell' if k != 1 else 'b_gris', on, bis=.008) for k, x in enumerate((-1., 0, 1.))]; [hexa((x + s * .43, .25 + k * .24, .026), .014, .014, 'ferro', on) for x in (-1, 0, 1) for s in (-1, 1) for k in range(9)]; caixa((0, .06, .05), (W, .12, .12), 'b_fosc', on, bis=.012)
    on = peca('parets', 'cornisa'); caixa((0, .2, -.08), (W, .4, .24), 'b_fosc', on, bis=.01); caixa((0, .36, .1), (W, .05, .34), 'galva', on, R(.1, 'x'), bis=.008); tubx([(-1.5, .2, .16), (1.5, .2, .16)], .06, 'p_ferro', on, n=10); [caixa((x, .22, .1), (.04, .16, .2), 'ferro', on, bis=.005) for x in (-1.1, 0, 1.1)]
    on = peca('parets', 'canto'); caixa((0, .5, 0), (.24, 1., .24), 'b_fosc', on, bis=.015)
    on = peca('parets', 'sostre'); caixa((0, 0, 0), (1, .2, 1), 'b_fosc', on, bis=.004)
    on = peca('parets', 'cobert')                                    # el pas cobert: uns 3 m, amb bigues i uralita
    [caixa((s * 1.3, 2.8, 0), (.12, .16, 3.), 'b_doga', on, bis=.012) for s in (-1, 1)]; [caixa((0, 2.92, z), (3., .12, .12), 'b_doga', on, bis=.012) for z in (-1.2, 0, 1.2)]; [rev((-1.42 + k * .149, 3.03, -1.5), [(.06, 0), (.06, 3.)], 'galva' if k % 7 else 'b_rovell', on, 'z', 8) for k in range(20)]; caixa((0, 3.1, 0), (3., .03, 3.), 'b_fosc', on)
    tubx([(-1.1, 2.68, -1.5), (-1.1, 2.68, 1.5)], .05, 'coure', on, n=10); tubx([(-.95, 2.66, -1.5), (-.95, 2.62, 0), (-.95, 2.66, 1.5)], .018, 'negre', on, n=6)


# ─── Coses ───────────────────────────────────────────────────────────────────

def peces_roba(on, x, y, mena, col, rnd):
    """Una peça estesa: el drap penja de dues agulles, amb plecs."""
    w, h = {'camisa': (.62, .72), 'llencol': (1.15, 1.25), 'granota': (.56, 1.25), 'mitjons': (.1, .32), 'drap': (.42, .5)}[mena]; nx, ny = 14, 12; bm = bmesh.new(); f = []; ph = rnd.uniform(0, 6)
    for j in range(ny + 1):
        A = []
        for i in range(nx + 1):
            u, v = i / nx - .5, j / ny; e = 1.
            if mena == 'camisa': e = 1.25 if v < .3 else .8
            if mena == 'granota': e = 1.35 if v < .22 else .85 if v < .5 else .95
            q = u * w * e; A.append(bm.verts.new((x + q, y - v * h - .03 * math.cos(u * TAU) * (1 - v), math.sin(u * 17 + ph) * .022 * (.3 + v) + .03 * v * math.sin(ph))))
        f.append(A)
    for j, (A, B) in enumerate(zip(f, f[1:])):
        for i in range(nx):
            if mena == 'granota' and j > ny * .5 and abs(i - nx / 2 + .5) < 1: continue
            bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.006); bm.transform(GB @ ESPAI[0]); obj('roba', bm, col, True, on); [caixa((x + s * w * .36, y + .015, 0), (.014, .06, .02), 'fusta_v', on, bis=.003) for s in (-1, 1)]


def coses():
    rnd = random.Random(8)
    for n_, menes in (('roba1', (('llencol', 'lona', -.78), ('camisa', 'drap_b', .1), ('mitjons', 'drap_v', .55), ('mitjons', 'drap_v', .7), ('drap', 'drap_g', 1.08))), ('roba2', (('granota', 'manta', -.95), ('granota', 'capa', -.2), ('camisa', 'lona', .55), ('drap', 'drap_v', 1.12)))):
        on = peca('coses', n_); [peces_roba(on, x, 3.02 - .05 * (1 - (x / 1.5) ** 2), m, c, rnd) for m, c, x in menes]; tubx([(-1.5, 3.08, 0), (-.7, 3.03, 0), (0, 3.02, 0), (.7, 3.03, 0), (1.5, 3.08, 0)], .007, 'acer', on, rodo=.2, n=6)
    on = peca('coses', 'cables'); [tubx([(-1.5, 3.3 + a, z), (-.6, 3.3 + a - c, z), (.6, 3.3 + b_ - c, z), (1.5, 3.3 + b_, z)], .012, 'negre', on, rodo=.4, n=6) for a, b_, c, z in ((0, .05, .16, 0), (.06, 0, .22, .05), (.1, .1, .1, -.06))]
    on = peca('coses', 'fanal'); caixa((0, .06, -.14), (.12, .26, .03), 'b_fosc', on, bis=.008); tubx([(0, .12, -.13), (0, .22, -.02), (0, .17, .0)], .014, 'ferro', on, rodo=.05, n=8); rev((0, .05, 0), [(.05, .1), (.055, .06), (.15, .0), (.155, -.012), (.145, -.006), (.045, .05), (0, .055)], 'b_porta', on, 'y', 24, False, False); anell((0, -.0, 0), .1, .108, .012, 'ferro', on, 'y', 20); [tubx([(math.cos(a) * .1, 0, math.sin(a) * .1), (math.cos(a) * .085, -.1, math.sin(a) * .085), (0, -.14, 0)], .004, 'ferro', on, rodo=.03, n=5) for a in [TAU * k / 6 for k in range(6)]]
    on = peca('coses', 'bidons')
    for x, z, m, gi in ((-.62, .0, 'b_blau', .2), (.02, .04, 'b_rovell', 1.4), (.64, -.02, 'b_ocre', 2.2)):
        en(T(x, 0, z) @ R(gi, 'y')); rev((0, 0, 0), [(.29, 0), (.3, .02), (.29, .04), (.29, .3), (.3, .32), (.29, .34), (.29, .62), (.3, .64), (.29, .66), (.29, .88), (.305, .9), (.3, .92), (.27, .915), (.27, .9), (0, .9)], m, on, 'y', 30); rev((.13, .9, .05), [(.035, 0), (.035, .02), (.02, .025), (0, .025)], 'acer', on, 'y', 14); en(None)
    caixa((.0, .95, 0), (1.86, .06, .62), 'fusta_v', on, R(.012), bis=.012); caixa((-.55, 1.12, .02), (.62, .28, .42), 'fusta_v', on, R(.12, 'y'), bis=.012); caixa((.35, 1.11, 0), (.86, .26, .46), 'lona', on, R(-.06, 'y'), bis=.09); [tubx([(.35 + s * .22, .98, -.25), (.35 + s * .22, 1.255, 0), (.35 + s * .22, .98, .25)], .01, 'cuiro', on, rodo=.12, n=6) for s in (-1, 1)]
    on = peca('coses', 'caixes')
    for x, y, w, h, d, gi, m in ((-.45, .33, .92, .66, .72, .04, 'fusta_v'), (.5, .33, .9, .66, .7, -.03, 'b_doga'), (-.18, .96, .98, .58, .66, .07, 'b_doga'), (.62, .87, .5, .42, .5, -.15, 'fusta_v')):
        en(T(x, y, 0) @ R(gi, 'y')); caixa((0, 0, 0), (w - .04, h - .04, d - .04), 'b_fosc', on); [caixa((0, -h / 2 + (k + .5) * h / 3, s * d / 2), (w, h / 3 - .02, .022), m, on, bis=.006) for k in range(3) for s in (-1, 1)]; [caixa((s * w / 2, -h / 2 + (k + .5) * h / 3, 0), (.022, h / 3 - .02, d), m, on, bis=.006) for k in range(3) for s in (-1, 1)]; [caixa((sx * (w / 2 - .05), 0, sz * (d / 2 + .02)), (.09, h, .02), m, on, bis=.005) for sx in (-1, 1) for sz in (-1, 1)]; [caixa((0, h / 2, -d / 2 + (k + .5) * d / 4), (w, .022, d / 4 - .015), m, on, bis=.006) for k in range(4)]; lletra(txt('kessel'), (0, 0, d / 2 + .013), w * .13, 'negre', on); en(None)
    for n_, t in (('r_silenci', (txt('barriNo1'), txt('barriNo2'), txt('barriNo3'))), ('r_finestres', (txt('finestres1'), txt('finestres2'), txt('finestres3'))), ('r_llum', (txt('llums1'), txt('llums2'), txt('llums3')))):
        on = peca('coses', n_); caixa((0, 2.15, .03), (1.35, .62, .03), 'crema', on, R(.012), bis=.008); [lletra(q, (0, 2.32 - k * .165, .0465), .1, 'negre', on) for k, q in enumerate(t)]; [hexa((sx * .61, 2.15 + sy * .25, .045), .018, .015, 'ferro', on) for sx in (-1, 1) for sy in (-1, 1)]
    on = peca('coses', 'r_terra'); lletra(txt('terra2'), (-.45, 1.5, .0625), .42, 'crema', on)                  # pintat en algunes portes: són de dipòsits de Terra-2
    on = peca('coses', 'porta_gran'); caixa((0, 1.3, .0), (1.9, 2.6, .16), 'b_fosc', on, bis=.02); caixa((0, 1.2, .08), (1.5, 2.3, .06), 'b_porta', on, bis=.015); [caixa((0, y, .12), (1.5, .1, .03), 'ferro', on, bis=.006) for y in (.35, 1.2, 2.05)]; caixa((0, 1.2, .125), (.1, 2.2, .025), 'ferro', on, R(.55), bis=.006); rev((.55, 1.15, .13), [(.02, 0), (.02, .05), (.05, .055), (.05, .08), (0, .09)], 'taronja', on, 'z', 16); caixa((0, .04, .3), (1.8, .08, .5), 'formigo', on, bis=.02)
    on = peca('coses', 'got'); rev((0, 0, 0), [(.026, 0), (.03, .004), (.037, .11), (.034, .11), (.028, .012), (0, .012)], 'plastic', on, 'y', 22); disc((0, .07, 0), .0325, .004, 'vidre', on, 'y', 20)
    on = peca('coses', 'diposit')                                    # l'aigua de cada casa, a la teulada
    [tubx([(sx * .42, 0, sz * .42), (sx * .34, 1., sz * .34)], .035, 'p_ferro', on, n=8) for sx in (-1, 1) for sz in (-1, 1)]; [caixa((0, 1., 0), a, 'b_doga', on, bis=.01) for a in ((1.1, .06, .16), (.16, .061, 1.1))]; rev((0, 1.03, 0), [(.58, 0), (.6, .05), (.6, 1.1), (.62, 1.12), (.3, 1.32), (0, 1.35)], 'b_blau', on, 'y', 30); [anell((0, y, 0), .59, .63, .06, 'p_ferro', on, 'y', 30) for y in (1.25, 1.85)]; tubx([(.3, 1.05, 0), (.3, .4, 0), (.75, .3, 0), (.75, 0, 0)], .03, 'coure', on, n=8)
    on = peca('coses', 'xemeneia'); rev((0, 0, 0), [(.13, 0), (.13, 1.3), (.15, 1.32), (.15, 1.36), (.1, 1.36), (.1, 1.2)], 'p_ferro', on, 'y', 18); rev((0, 1.5, 0), [(.24, 0), (.02, .14), (0, .14)], 'galva', on, 'y', 18); [tubx([(math.cos(a) * .12, 1.3, math.sin(a) * .12), (math.cos(a) * .16, 1.52, math.sin(a) * .16)], .008, 'ferro', on, n=5) for a in (0, 2.1, 4.2)]; tubx([(-.4, 0, .1), (-.4, 1.9, .1)], .014, 'galva', on, n=6); [tubx([(-.75, 1.5 + k * .16, .1), (-.05, 1.5 + k * .16, .1)], .007, 'galva', on, n=5) for k in range(3)]
    on = peca('coses', 'planta'); rev((0, 0, 0), [(.09, 0), (.12, .18), (.125, .19), (.11, .185), (.08, .02), (0, .02)], 'galva', on, 'y', 20); disc((0, .15, 0), .108, .015, 'terra_', on, 'y', 18)      # al racó de sota una finestra: contraban
    for k in range(5):
        en(T(0, .16, 0) @ R(k * 1.26 + .3, 'y') @ R(-.75 + .1 * (k % 2), 'x')); bm = bmesh.new(); n = 8; f = [[bm.verts.new((s * .03 * math.sin(PI * min(1, .06 + j / n * .94)), .02 * math.sin(PI * j / n) + abs(s) * .008, j * .024)) for s in (-1, 0, 1)] for j in range(n + 1)]; [bm.faces.new((A[q], B[q], B[q + 1], A[q + 1])) for A, B in zip(f, f[1:]) for q in (0, 1)]; bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.002); bm.transform(GB @ ESPAI[0]); obj('f', bm, 'fulla_', True, on)
    en(None)
    on = peca('coses', 'pols'); bm = bmesh.new(); f = []                        # la pols arrambada al peu de les parets
    for i in range(25):
        x = -1.5 + 3 * i / 24; k = .35 + .5 * K.soroll(V((x * 1.1, 3, 1)), 1., 3); e = min(1, (1.5 - abs(x)) * 4); A = []
        for j in range(6): t = j / 5; A.append(bm.verts.new((x, max(0, .16 * k * e * (1 - t) ** 1.8) - .012 * t, .02 + (.22 + .3 * max(0, k)) * t)))
        f.append(A)
    for A, B in zip(f, f[1:]): [bm.faces.new((A[j], A[j + 1], B[j + 1], B[j])) for j in range(5)]
    bm.normal_update()
    if sum(q.normal.y for q in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB); obj('d', bm, 'fang', True, on)


def main():
    mats(); baixos(); alts(); coses()
    for a in ATLES.values():
        for L in a.values(): [Z.recorda(o) for o in L]
    print({a: sum(len(o.data.polygons) for L in d.values() for o in L) for a, d in ATLES.items()}, {k: sum(len(o.data.polygons) for o in L) for d in ATLES.values() for k, L in d.items()}, flush=True)
    if '--render' in Z.ARGS:
        def posa(k, m, copia=False):
            for o in next(d[k] for d in ATLES.values() if k in d):
                if copia: o = o.copy(); o.data = o.data.copy(); S.collection.objects.link(o)
                o.data.transform(GB @ m @ GB.inverted())
        lloc = lambda k, x, y=0, z=0, g=0: posa(k, T(x, y, z) @ R(g, 'y'))
        baix = ('b_llisa', 'b_xapa', 'b_dogues', 'b_finestra', 'b_porta', 'b_tubs', 'b_planxa'); [lloc(k, i * 3) for i, k in enumerate(baix)]; lloc('v_finestra', 9)
        [posa(k, T(x * 3, 3, 0), True) for x, k in enumerate(('d_xapa', 'd_llistons', 'd_finestra', 'd_planxa', 'd_xapa', 'd_llistons', 'd_finestra')) if x != 6 or True]; posa('v_alta', T(6, 3, 0), True); posa('v_alta', T(18, 3, 0)); [posa(k, T(0, -60, 0)) for k in ('d_xapa', 'd_llistons', 'd_finestra', 'd_planxa')]
        [posa('cornisa', T(x * 3, 5.4, 0), True) for x in range(7)]; posa('cornisa', T(0, -60, 0)); lloc('canto', 0, -60); lloc('sostre', 0, -62); [posa('pols', T(x * 3, 0, .06), True) for x in range(7)]; lloc('pols', 0, -60); lloc('cobert', 24, 0, 1.5)
        lloc('roba1', 6, 0, 1.2); lloc('roba2', 1, 0, 1.4); lloc('cables', 12, .3, 1.3); lloc('fanal', 4.5, 2.7, .15); lloc('bidons', 16.6, 0, .75); lloc('caixes', 19.3, 0, .75); lloc('r_silenci', 0); lloc('r_finestres', 3.2, .2, .06); lloc('r_llum', 18, .3, .1); lloc('porta_gran', 24, 0, 0); lloc('got', 8.8, 1.2, .16); lloc('planta', 9.6, 0, .3); lloc('diposit', 8, 5.8, -1); lloc('xemeneia', 4, 5.8, -1)
        Z.imatges({'tot': ((10, 3.2, 15), (10.5, 2.9, 0), 42), 'esq': ((3.4, 1.7, 5.2), (3.6, 1.9, 0), 62), 'mig': ((10.5, 1.7, 4.8), (10.6, 1.7, 0), 60), 'dreta': ((18.4, 1.7, 4.8), (18.2, 1.6, 0), 62)}); return
    llocs = {}
    for a, d in ATLES.items():
        x = 0.
        for k, L in d.items():
            xs = [((GB.inverted() @ v.co).x) for o in L for v in o.data.vertices]; x -= min(xs); llocs[k] = (x, 0, 0); m = GB @ T(x, 0, 0) @ GB.inverted(); x += max(xs) + 1.5
            for o in L: o.data.transform(m); o.data.update()
    cou_oclusio('barri', {a: (Z.ajunta(d), MIDES[a]) for a, d in ATLES.items()}, llocs)


if __name__ == '__main__': main()
