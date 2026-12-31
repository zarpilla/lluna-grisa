"""
La caseta de dalt de la presa, per dins (1627): la taula de la guàrdia, la cadira, la ràdio amb el micròfon, la tassa i el full de guàrdia, i l'extractor de la paret. I la porta de fora
i el focus del terrat, que es veuen des de la vall (1629).

    blender -b -P models/caseta.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/caseta.py                                               public/caseta

`caseta`: les coordenades de src/gris/presa/sales.ts, amb l'origen a (-20, 23,2, 0). `focus` (negada.ts): el cap del focus, centrat a l'eix de la forquilla i mirant
cap a +z; `focusPeu`: el peu i la forquilla, amb l'origen al mateix eix. `porta` i `portaMarc` (lloc.ts): la fulla, amb l'origen a la frontissa, i el bastiment.
"""
import math, os, sys
import bmesh
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, lletra, R, V, GB, ESPAI
from cuina import G, M
from metall import planxa, fulla, contorn, cou_oclusio, aparta, T

C.LLEU = True
DINS, FORA = {}, {}
PEU = 1.05                                                              # de la forquilla al terrat (negada.ts, FOCUS)


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.25, brut=.7, gruix=.002):
        g = G(nom); n1, n2 = g.soroll(2.5, 6), g.soroll(10, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.015), .3)), .68, .77); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.75, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.2, brut=.6, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    for nom, est in (('fusta', (1.2, 14, 14)), ('fusta_v', (14, 14, 1.2))):       # la veta al llarg de x, o de dalt a baix
        g = G(nom); v = g.soroll(3, 8, .65, estira=est, dist=.4); n = g.soroll(1.5, 5); col = g.mes(g.rampa(v, .35, .65), '#5b3f28', '#86623f'); col = g.mes(g.op('MULTIPLY', g.rampa(n, .55, .75), .4), col, '#3f2b1c')
        M[nom] = g.fi(col, .55, v, .0012, 0, gasta='#a98a63', quantgasta=.7, pols=.3, brut=.7)
    pintat('tub', '#46524f', '#525f5b', '#5a3a26', '#9a9c98', q=.35)
    pintat('verd', '#49564a', '#546253', '#4f3222', '#a5a69e', q=.3, rug=.55)
    pintat('fosc', '#33383a', '#3f4547', '#5a3a26', '#8d9092', q=.4)
    pintat('porta', '#7c3d2d', '#8c4a37', '#3a2318', '#a08a78', q=.5, rug=.6)
    pintat('vermell', '#b03e28', '#c24d34', '#4a2a1c', '#8d8a84', q=.3, rug=.42)
    simple('acer', '#84888b', '#a2a5a8', .32, .35, esc=9)
    simple('negre', '#191919', '#262523', .55)
    simple('goma', '#161616', '#22211f', .75, esc=8)
    simple('esfera', '#cfc6a6', '#ddd5b8', .5, esc=4, brut=.4)
    simple('paper', '#ddd6c2', '#e8e2d1', .9, esc=5, pols=.05, brut=.3)
    simple('tinta', '#3a3f45', '#4a4f55', .9, pols=0, brut=0)
    simple('esmalt', '#e2ddd0', '#ece8dd', .25, esc=4, pols=.1, brut=.5)
    simple('blau', '#27455f', '#31536f', .3, pols=0)
    simple('cafe', '#22140c', '#2c1b10', .12, pols=0, brut=0)
    simple('cuir', '#4d3323', '#5e4130', .5, esc=11, gasta='#8d6a4c')
    simple('vidre', '#aeb6b4', '#c4cbc8', .08, .1, esc=2, pols=.1, brut=.2)
    simple('mirall', '#c9ced0', '#dadedf', .12, .4, esc=2, pols=0, brut=.1)


def taula():
    on = DINS['caseta'] = []; cx, cz, h = .2, .45, .775
    for k in range(4): caixa((cx, h - .018, cz - .2625 + k * .175), (1.5, .036, .173), 'fusta', on, bis=.004)          # el taulell, de quatre posts
    for z in (cz - .34, cz + .34): caixa((cx, h - .018, z), (1.51, .042, .014), 'acer', on, bis=.003)
    for x in (-.68, .68):
        tubx([(cx + x, .015, cz - .3), (cx + x, h - .06, cz - .27), (cx + x, h - .06, cz + .27), (cx + x, .015, cz + .3)], .02, 'tub', on, rodo=.05, n=12); tubx([(cx + x, .2, cz - .29), (cx + x, .2, cz + .29)], .013, 'tub', on, rodo=.001, n=10)
        for z in (-.3, .3): rev((cx + x, 0, cz + z), [(.026, 0), (.026, .03), (.02, .035)], 'goma', on, 'y', 14)
    tubx([(cx - .68, .2, cz - .1), (cx + .68, .2, cz - .1)], .013, 'tub', on, rodo=.001, n=10); caixa((cx, h - .075, cz - .28), (1.32, .07, .02), 'tub', on)
    # el calaix, a la dreta
    caixa((cx + .38, h - .105, cz + .02), (.46, .13, .56), 'verd', on, bis=.006); en(T(cx + .38, h - .105, cz + .3)); planxa(-.225, .225, -.06, .06, 'verd', on, 0, .012, .004); tubx([(-.05, .005, .012), (-.05, .005, .035), (.05, .005, .035), (.05, .005, .012)], .006, 'acer', on, rodo=.01, n=8); disc((.15, .02, .012), .012, .004, 'acer', on, n=14); en(None)

    # la ràdio: la capsa amb els cantells d'alumini, l'altaveu, el dial, quatre botons (el de sintonitzar, vermell) i les nanses
    x, y, z = -.15, h, .3; caixa((x, y + .145, z), (.5, .25, .28), 'verd', on, bis=.014)
    for a in (-1, 1): caixa((x + a * .2, y + .01, z), (.05, .02, .24), 'goma', on)
    en(T(x, y + .145, z + .14)); fulla(0, 0, .48, .23, .018, 0, .008, 'fosc', on, .003)
    disc((-.15, -.005, .008), .078, .003, 'negre', on, n=32); anell((-.15, -.005, .008), .076, .086, .007, 'acer', on, n=32)
    for k in range(7): w = 2 * math.sqrt(max(.0001, .076 ** 2 - ((k - 3) * .022) ** 2)); caixa((-.15, -.005 + (k - 3) * .022, .014), (w, .007, .004), 'fosc', on, bis=.001)
    fulla(.075, .055, .23, .075, .008, .008, .005, 'acer', on, .002); planxa(-.03, .18, .026, .084, 'esfera', on, .012, .002, .0005)
    for k in range(21): u = -.022 + k * .0097; l = .016 if k % 5 == 0 else .009; planxa(u - .0008, u + .0008, .07 - l, .07, 'tinta', on, .014, .0008, .0001)
    planxa(.0585, .0615, .03, .08, 'vermell', DINS.setdefault('agulla', []), .0145, .001, .0002);      # (1842) l'agulla i el botó de sintonitzar, a part: es mouen (presa/radio.ts)
    lletra('MHz', (.16, .036, .0145), .012, 'tinta', on)
    for u, r, m in ((-.02, .017, 'negre'), (.035, .017, 'negre'), (.17, .026, 'vermell')):
        on = DINS.setdefault('sintonia', []) if m == 'vermell' else DINS['caseta']
        rev((u, -.045, .008), [(r * 1.15, 0), (r * 1.15, .003), (r, .004), (r * .92, .024), (r * .8, .027), (0, .027)], m, on, 'z', 22); caixa((u, -.045 + r * .5, .035), (.003, r * .8, .002), 'esfera', on, bis=0)
    on = DINS['caseta']
    for u in (.085, .115): rev((u, -.045, .008), [(.008, 0), (.008, .004), (.003, .006), (.0045, .02), (0, .022)], 'acer', on, 'z', 12)
    for a in (-1, 1):
        for b in (-1, 1): hexa((a * .228, b * .103, .008), .005, .004, 'acer', on)
    en(None)
    tubx([(x - .13, y + .268, z), (x - .13, y + .305, z), (x + .13, y + .305, z), (x + .13, y + .268, z)], .009, 'cuir', on, rodo=.025, n=10)
    # l'antena de tres trams, amb la ròtula
    ax, az = .05, .2; rev((ax, y + .265, az), [(.018, 0), (.018, .012), (.011, .018), (.011, .03)], 'acer', on, 'y', 14)
    for y0, y1, r in ((.29, .5, .0055), (.5, .7, .004), (.7, .88, .0028)): tubx([(ax, y + y0, az), (ax, y + y1, az)], r, 'acer', on, rodo=.001, n=8)
    rev((ax, y + .88, az), [(.0055, 0), (.007, .004), (.0055, .012), (0, .014)], 'acer', on, 'y', 10)
    # el micròfon de mà amb el cable espiral
    mx, mz = .2, .58; en(T(mx, h, mz) @ R(.5, 'y')); caixa((0, .02, 0), (.065, .036, .1), 'negre', on, bis=.012); caixa((-.035, .02, .015), (.012, .02, .045), 'fosc', on, bis=.004)
    for k in range(5): caixa((0, .039, -.03 + k * .009), (.04, .002, .004), 'acer', on, bis=0)
    en(None); a, b_ = V((mx - .03, h + .018, mz + .045)), V((x - .1, h + .06, z + .15)); n = 120
    cam = lambda t: a * (1 - t) ** 2 + V((.0, h + .01, .72)) * 2 * t * (1 - t) + b_ * t * t
    tubx([cam(k / n) + V((.008 * math.cos(k * 1.05), .01 + .008 * math.sin(k * 1.05), 0)) for k in range(n + 1)], .0028, 'goma', on, rodo=.0005, n=5)

    # l'extractor d'humitat, a la paret de darrere, entre la ràdio i el full: la placa, el tub curt, la persiana de fora (la claror que hi passa és a presa/viu.ts),
    # el motor i la reixa; les aspes, a part, i el tub del cable, que puja cap al sostre. (Era un ventilador de sobretaula, 1830, però a la vall som a 9 °C)
    ex, ey, r = .65, 2.08, .2; en(T(ex, ey, 0)); W = .255
    bm = bmesh.new(); an = [k * math.tau / 48 for k in range(48)]; quadrat = [W / max(abs(math.cos(a)), abs(math.sin(a))) for a in an]      # la placa quadrada, amb el forat rodó
    F = [[bm.verts.new((q * math.cos(a), q * math.sin(a), z)) for a, q in zip(an, Q)] for Q, z in (([r] * 48, .016), ([q - .003 for q in quadrat], .016), (quadrat, .013), (quadrat, 0))]
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], B[k], B[(k + 1) % 48], A[(k + 1) % 48])) for k in range(48)]
    bm.normal_update(); bm.transform(GB @ ESPAI[0]); C.obj('p', bm, 'tub', on=on); [hexa((a * .23, b_ * .23, .016), .011, .008, 'acer', on) for a in (-1, 1) for b_ in (-1, 1)]
    anell((0, 0, .0), r - .006, r + .008, .1, 'tub', on, 'z', 48); anell((0, 0, .094), r - .008, r + .014, .01, 'tub', on, 'z', 48)
    for k in range(7): q = (k - 3) * .054; l = math.sqrt((r - .006) ** 2 - q * q); caixa((0, q, .016), (2 * l, .04, .003), 'fosc', on, R(-.55, 'x'), bis=.0005)
    rev((0, 0, .062), [(.05, 0), (.05, .03), (.042, .04), (0, .042)], 'verd', on, 'z', 28)
    for k in range(3): a = k * math.tau / 3 + math.pi / 2; tubx([(.045 * math.cos(a), .045 * math.sin(a), .085), ((r - .002) * math.cos(a), (r - .002) * math.sin(a), .085)], .006, 'acer', on, rodo=.001, n=8)
    for q in (.085, .125, .165): tubx([(q * math.cos(k * math.tau / 40), q * math.sin(k * math.tau / 40), .094) for k in range(41)], .0024, 'acer', on, rodo=.001, n=6)
    ap = DINS.setdefault('aspes', []); rev((0, 0, .03), [(.036, 0), (.036, .024), (0, .026)], 'fosc', ap, 'z', 24)
    for k in range(5): en(T(ex, ey, 0) @ R(k * math.tau / 5, 'z') @ T(0, .108, .042) @ R(.45, 'y')); fulla(0, 0, .068, .155, .022, 0, .0025, 'fosc', ap, .0005)
    en(None); caixa((ex + .17, ey + .285, .02), (.07, .06, .04), 'tub', on, bis=.004); tubx([(ex + .17, ey + .31, .02), (ex + .17, 2.99, .02)], .009, 'tub', on, rodo=.001, n=10)

    # la tassa d'esmalt, amb el cul de cafè i la nansa; una taca de la mateixa mida al costat
    tx, tz = .6, .55; rev((tx, h, tz), [(.036, 0), (.041, .006), (.044, .092), (.046, .096), (.043, .096), (.041, .09), (.038, .03), (0, .03)], 'esmalt', on, 'y', 28); anell((tx, h + .0925, tz), .042, .0468, .005, 'blau', on, 'y', 28); disc((tx, h + .03, tz), .037, .002, 'cafe', on, 'y', 24)
    tubx([(tx + .042, h + .078, tz), (tx + .072, h + .076, tz), (tx + .074, h + .04, tz), (tx + .043, h + .022, tz)], .0055, 'esmalt', on, rodo=.014, n=8); anell((.47, h + .0002, .62), .035, .038, .0004, 'cafe', on, 'y', 30)
    # un paper escrit, amb una cantonada sota la tassa
    en(T(tx, h, tz) @ R(-.22, 'y') @ R(-math.pi / 2, 'x')); planxa(-.12, .03, -.18, .03, 'paper', on, 0, .0012, .0002); planxa(-.106, -.042, .005, .0105, 'tinta', on, .0012, .0003, .0001)
    for k in range(11): planxa(-.106, .011 - (k * 47 % 5) * .0125, -.013 - k * .0133, -.0107 - k * .0133, 'tinta', on, .0012, .0003, .0001)
    en(None)
    # el full de guàrdia, a la carpeta amb la pinça, i el llapis
    en(T(.7, h, .32) @ R(-.12, 'y') @ R(-math.pi / 2, 'x')); fulla(0, 0, .25, .34, .01, 0, .004, 'fusta', on, .001); planxa(-.108, .108, -.155, .135, 'paper', on, .004, .0015, .0003)
    for k in range(9): planxa(-.09, .09 - (k * 37 % 5) * .012, .09 - k * .025, .0925 - k * .025, 'tinta', on, .0055, .0004, .0001)
    planxa(-.09, .02, .112, .118, 'tinta', on, .0055, .0004, .0001); fulla(0, .148, .1, .03, .006, .004, .009, 'acer', on, .002); tubx([(-.045, .16, .012), (.045, .16, .012)], .005, 'acer', on, rodo=.001, n=8); en(None)
    tubx([(.5, h + .005, .3), (.545, h + .005, .44)], .0042, 'vermell', on, rodo=.001, n=6); rev((.545, h + .005, .44), [(.0042, 0), (0, .016)], 'fusta', on, (.306, 0, .952), 6)

    # la cadira de tub, amb el seient i el respatller de fusta corbada
    cx, cz = .78, 1.2; s = .46
    for a in (-1, 1):
        q = cx + a * .19; tubx([(q, .015, cz - .19), (q, s - .02, cz - .17), (q, s - .02, cz + .17), (q * 1. + a * .01, .015, cz + .22)], .0125, 'tub', on, rodo=.05, n=10); tubx([(q, s - .02, cz + .1), (q, s - .01, cz + .185), (q, s + .3, cz + .225), (q - a * .03, s + .43, cz + .245)], .0125, 'tub', on, rodo=.05, n=10)
        for z in (cz - .19, cz + .22): rev((q + (a * .01 if z > cz else 0), 0, z), [(.017, 0), (.017, .025), (.0125, .03)], 'goma', on, 'y', 12)
    for z in (cz - .12, cz + .12): tubx([(cx - .19, s - .02, z), (cx + .19, s - .02, z)], .01, 'tub', on, rodo=.001, n=8)
    tubx([(cx - .19, .2, cz - .182), (cx + .19, .2, cz - .182)], .009, 'tub', on, rodo=.001, n=8)
    en(T(cx, s, cz) @ R(-math.pi / 2, 'x')); fulla(0, 0, .43, .42, .06, 0, .014, 'cuir', on, .005); fulla(0, 0, .39, .38, .05, .014, .016, 'cuir', on, .012); en(None)
    en(T(cx, s + .31, cz + .205) @ R(math.pi, 'y') @ R(-.1, 'x')); fulla(0, 0, .42, .2, .05, 0, .014, 'fusta', on, .005); [hexa((a * .17, b * .05, .014), .008, .004, 'acer', on) for a in (-1, 1) for b in (-1, 1)]; en(None)
    en(T(cx, s + .31, cz + .205) @ R(-.1, 'x') @ T(0, 0, 0)); fulla(0, 0, .42, .2, .05, 0, .006, 'fusta', on, .003); en(None)


def focus():
    """El focus del terrat: un projector de carbó, amb el tambor, les aletes de ventilació, el vidre amb la reixeta i les dues manetes; mira cap a +z."""
    on = FORA['focus'] = []
    rev((0, 0, -.42), [(0, 0), (.2, .02), (.32, .08), (.385, .18), (.4, .24), (.4, .72), (.43, .74), (.43, .8), (.4, .82), (.385, .82)], 'fosc', on, 'z', 48, False, False)
    rev((0, 0, .02), [(0, 0), (.16, .025), (.28, .1), (.37, .23), (.385, .36)], 'mirall', on, 'z', 40, False, False)
    rev((0, 0, .36), [(.392, 0), (.2, .018), (0, .024)], 'vidre', on, 'z', 48, base=False)
    for z in (-.12, .0, .12, .24): anell((0, 0, z), .398, .415, .018, 'fosc', on, 'z', 48)
    for k in range(12): a = k * math.tau / 12; hexa((.415 * math.cos(a), .415 * math.sin(a), .4), .014, .012, 'acer', on)
    for k in range(7):                                                  # la reixeta, davant del vidre
        q = (k - 3) * .105; l = math.sqrt(.395 ** 2 - q * q); caixa((q, 0, .405), (.008, 2 * l, .02), 'fosc', on, bis=.001)
    for q in (-.18, .18): l = math.sqrt(.395 ** 2 - q * q); caixa((0, q, .403), (2 * l, .008, .012), 'fosc', on, bis=.001)
    # la xemeneia del tambor, la tapa de darrere amb la maneta i el cable
    caixa((0, .43, -.02), (.26, .1, .36), 'fosc', on, bis=.012); caixa((0, .5, -.02), (.32, .02, .42), 'fosc', on, bis=.006)
    for k in range(5): caixa((0, .44, -.15 + k * .065), (.27, .05, .018), 'negre', on, bis=.002)
    rev((0, 0, -.44), [(.17, 0), (.17, .03)], 'tub', on, 'z', 28); tubx([(-.1, 0, -.44), (-.1, 0, -.5), (.1, 0, -.5), (.1, 0, -.44)], .013, 'acer', on, rodo=.03, n=10)
    for a in (-1, 1): rev((a * .4, 0, 0), [(.075, 0), (.075, .03), (.045, .035), (.045, .09)], 'acer', on, (a, 0, 0), 22)
    on = FORA['focusPeu'] = []; w = .53
    for a in (-1, 1):
        caixa((a * w, -.2, 0), (.035, .52, .13), 'tub', on, bis=.006); rev((a * (w + .017), 0, 0), [(.075, 0), (.075, .015), (.03, .02), (.03, .05)], 'acer', on, (a, 0, 0), 20)
        for k in range(6): b = k * math.tau / 6; tubx([(a * (w + .06), 0, 0), (a * (w + .06), .085 * math.sin(b), .085 * math.cos(b))], .008, 'vermell', on, rodo=.001, n=6)
        tubx([(a * (w + .06), .09 * math.sin(k * math.tau / 24), .09 * math.cos(k * math.tau / 24)) for k in range(25)], .011, 'vermell', on, rodo=.001, n=8)
    caixa((0, -.475, 0), (2 * w + .035, .05, .16), 'tub', on, bis=.008); y = -.5
    rev((0, y - .09, 0), [(.2, 0), (.2, .03), (.13, .035), (.13, .09)], 'fosc', on, 'y', 32)
    for k in range(8): b = k * math.tau / 8; hexa((.168 * math.cos(b), y - .06, .168 * math.sin(b)), .014, .012, 'acer', on, 'y')
    rev((0, -PEU, 0), [(.3, 0), (.3, .025), (.29, .03), (.12, .035), (.1, .08), (.1, PEU + y - .09)], 'tub', on, 'y', 32, False)
    for k in range(6): b = k * math.tau / 6; hexa((.25 * math.cos(b), -PEU + .028, .25 * math.sin(b)), .02, .02, 'acer', on, 'y'); caixa((.16 * math.cos(b + .5), -PEU + .13, .16 * math.sin(b + .5)), (.14, .2, .014), 'tub', on, R(-b - .5, 'y'), bis=.004)
    tubx([(0, -.05, -.44), (.1, -.35, -.5), (.12, -.62, -.24), (.13, -PEU + .1, -.08)], .016, 'goma', on, rodo=.1, n=8)


def porta(w=.96, h=2.1):
    """La porta de fora de la caseta: planxa vermella rovellada amb tres reforços, la maneta i les frontisses (com `portaCaseta`), i el bastiment de ferro."""
    on = FORA['porta'] = []; caixa((w / 2, h / 2, 0), (w, h, .04), 'porta', on, bis=.005)
    for m in (T(w / 2, h / 2, .02), T(w / 2, h / 2, -.02) @ R(math.pi, 'y')):
        en(m); W, H = w / 2, h / 2
        for y in (-H + .12, 0, H - .12): planxa(-W + .03, W - .03, y - .05, y + .05, 'porta', on, 0, .014, .005)
        for s in (-1, 1): planxa(*sorted((s * (W - .01), s * (W - .08))), -H + .02, H - .02, 'porta', on, 0, .014, .005)
        for y in (-H + .12, 0, H - .12):
            for k in range(6): hexa((-W + .1 + k * (w - .2) / 5, y, .014), .008, .005, 'acer', on)
        en(None)
    for s in (-1, 1): z = s * .034; fulla_x = w - .13; en(T(fulla_x, 1.02, 0) @ (Matrix() if s > 0 else R(math.pi, 'y'))); fulla(0, 0, .055, .2, .012, .034, .006, 'acer', on, .002); rev((0, .04, .04), [(.014, 0), (.014, .035)], 'acer', on, 'z', 14); tubx([(0, .04, .07), (-s * .12, .035, .07)], .009, 'acer', on, rodo=.001, n=10); disc((0, -.05, .04), .012, .003, 'negre', on, n=14); en(None)
    for y in (.25, 1.05, 1.85): tubx([(0, y - .06, .03), (0, y + .06, .03)], .014, 'fosc', on, rodo=.001, n=12)
    on = FORA['portaMarc'] = []
    for x in (-.035, w + .035): caixa((x, h / 2 + .02, 0), (.06, h + .04, .14), 'tub', on, bis=.006); [hexa((x, y, .07), .01, .007, 'acer', on) for y in (.2, .8, 1.4, 1.95)]
    caixa((w / 2, h + .045, 0), (w + .13, .06, .14), 'tub', on, bis=.006); caixa((w / 2, .01, 0), (w, .025, .16), 'acer', on, bis=.004)
    caixa((w / 2, h + .1, -.14), (w + .3, .02, .34), 'tub', on, R(-.15, 'x'), bis=.004)      # la visera, cap enfora (-z)
    for x in (.05, w - .05): caixa((x, h + .03, -.12), (.02, .13, .1), 'tub', on, R(.6, 'x'), bis=.003)


def main():
    mats(); taula(); focus(); porta(); llocs = aparta(FORA, 4.)
    if '--render' in Z.ARGS:
        v = {'extractor': (DINS, (1.25, 2.3, 1.15), (.65, 2.1, 0), 40), 'taula': (DINS, (1.5, 1.75, 2.1), (.1, .6, .5), 46), 'radio': (DINS, (.25, 1.25, 1.1), (0, .85, .35), 46), 'focus': (FORA, (1.6, .6, -1.9), (0, -.25, 0), 42), 'peu': (FORA, (5.4, .5, 1.6), (4, -.4, 0), 46), 'porta': (FORA, (9.4, 1.5, 2.6), (8.5, 1.05, 0), 56), 'marc': (FORA, (13.6, 1.5, 2.6), (12.5, 1.1, 0), 56)}
        for k, (g, *q) in v.items():
            if '--nomes' in Z.ARGS and k not in Z.ARGS[Z.ARGS.index('--nomes') + 1].split(','): continue
            for h in (DINS, FORA):
                for L in h.values():
                    for o in L: o.hide_render = h is not g
            a = list(Z.ARGS); Z.ARGS[:] = [x for x in a if x != '--nomes']; Z.imatges({k: tuple(q)}); Z.ARGS[:] = a
        return
    cou_oclusio('caseta', {'dins': (Z.ajunta(DINS), 2048), 'fora': (Z.ajunta(FORA), 2048)}, llocs)


main()
