"""
La llançadora de la Kessel: les tres de Nimbus, la 6 al taller de Cabal i la de la Vet al pròleg de la part 3 (src/gris/llancadora.ts).

    blender -b -P models/llancadora.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/llancadora.py                                               public/llancadora

L'origen és a terra, al mig; el morro mira a -x. Fa uns 5,4 × 3,5 × 3,3 m, com la de three d'abans: les anelles de la grua (y 3,5, a x -0,6 i 1,6),
els costats plans a z ±1,55 (el número i el cartell són de three) i les toveres a y 1,6, z ±0,7. El parabrisa té tres vidres, com la cabina de la 6 per dins
(cabina6.py, que en fa servir les mides: si canvien COS o SUP, també s'ha de refer).
"""
import math, os, sys
import bmesh
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, lletra, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import planxa, rebló, fulla, contorn, cou_oclusio, icona_sortida, _rodo, T
from textos import text as txt

C.LLEU = True
ON = []


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.2, brut=.7, gruix=.0025, buc=False):
        g = G(nom); n1, n2 = g.soroll(1.3, 6), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); alt = None
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .68, .78)
        if buc:
            x, y, z = g.xyz()                                           # (Blender: x al llarg, y = -z del joc, z amunt)
            fr = lambda v, pas, d: g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', v, d), pas)), .5))      # 0,5 just a la junta
            jx, jz = g.op('MULTIPLY', g.op('SUBTRACT', .5, fr(x, .82, 5.02)), .82), g.op('MULTIPLY', g.op('SUBTRACT', .5, fr(z, .92, .18)), .92)      # la distància a la junta més pròxima
            j = g.op('MINIMUM', jx, jz); junta = g.rampa(j, .007, .002)
            # els reblons: una filera a cada banda de cada junta
            def punts(d, llarg):
                q = g.op('MULTIPLY', fr(llarg, .06, 0.), .06); return g.rampa(g.op('SQRT', g.op('ADD', g.op('POWER', g.op('SUBTRACT', d, .026), 2.), g.op('POWER', q, 2.))), .0075, .0045)
            reb = g.op('MAXIMUM', punts(jx, z), punts(jz, x)); reb = g.op('MULTIPLY', reb, g.op('SUBTRACT', 1., junta))
            franja = g.op('MULTIPLY', g.rampa(z, .985, .99), g.rampa(z, 1.205, 1.2)); fina = g.op('MULTIPLY', g.rampa(z, 1.235, 1.24), g.rampa(z, 1.265, 1.26)); f = g.op('MAXIMUM', franja, fina)
            f = g.op('MULTIPLY', f, g.rampa(g.soroll(11, 8, .75), .74, .66)); col = g.mes(f, col, g.mes(n1, '#5e221b', '#74302a'))
            rega = g.op('MULTIPLY', g.rampa(g.soroll(1, 6, .65, estira=(7, 7, .6)), .5, .72), .38); col = g.mes(rega, col, '#6d6354')
            col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', n2, .5)), 1.25, .75), .5), col, '#6a5f50')            # la brutícia de sota
            col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', x, g.op('MULTIPLY', n1, .9)), 1.9, 3.1), .55), col, '#4a443c')              # el fum de les toveres
            col = g.mes(g.op('MULTIPLY', junta, .75), col, '#2e2a25'); col = g.mes(g.op('MULTIPLY', reb, .3), col, '#8d877b')
            alt = g.op('SUBTRACT', g.op('ADD', .5, g.op('MULTIPLY', reb, .5)), g.op('MULTIPLY', junta, .5))
        col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, alt if buc else g.op('MULTIPLY', ro, n2), .004 if buc else gruix, met, gasta=gasta, quantgasta=.7, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.15, brut=.6, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('buc', '#b9b4a6', '#c8c3b6', '#6a4630', '#8d8a84', q=.3, rug=.52, pols=.12, brut=.6, buc=True)
    pintat('marc', '#7e7c74', '#8c8a82', '#5a3824', '#a5a39c', q=.25, rug=.45)
    pintat('porta', '#a9a498', '#b8b3a7', '#5a3824', '#8d8a84', q=.35, rug=.5)
    pintat('groc', '#b88f2e', '#c9a43a', '#5a3a26', '#8d8a84', q=.35, rug=.45)
    simple('ferro', '#3a3d40', '#4a4d50', .5, .2, gasta='#8a8c8d')
    simple('acer', '#7d8184', '#9a9da0', .35, .35, esc=9)
    simple('crom', '#a9adb0', '#c2c5c7', .18, .5, esc=5, pols=0, brut=.3)
    simple('goma', '#181818', '#242321', .7, esc=8)
    simple('negre', '#141414', '#201f1e', .6)
    simple('vidre', '#10191e', '#16232a', .06, .1, esc=2, pols=.06, brut=.2)
    simple('llum', '#d9d4c2', '#ece7d6', .15, esc=3, pols=0, brut=.3)
    simple('vermell', '#a02a20', '#b83a2c', .3, esc=5, pols=0)
    simple('blanc', '#ddd8ca', '#e9e4d7', .5); simple('verd', '#28603f', '#317250', .5)
    g = G('cremat'); n = g.soroll(3, 6); x = g.xyz()[0]; c = g.mes(g.rampa(n, .3, .7), '#4b4744', '#6b6660'); c = g.mes(g.rampa(g.op('ADD', x, g.op('MULTIPLY', n, .3)), 2.72, 2.95), c, '#3a3440'); c = g.mes(g.rampa(g.op('ADD', x, g.op('MULTIPLY', n, .2)), 2.98, 3.08), c, '#6a4a32')
    M['cremat'] = g.fi(c, .4, g.soroll(20, 4), .0006, .4, pols=0, brut=.6)


def _seccio(x, hw, y0, y1, r, n=6):
    c = (y0 + y1) / 2; return [(x, c + b_, a) for a, b_ in _rodo(2 * hw, y1 - y0, r, n)]


def loft(secs, mat, on, tapes=(True, True)):
    bm = bmesh.new(); f = [[bm.verts.new(p) for p in _seccio(*s)] for s in secs]; n = len(f[0])
    for A, B in zip(f, f[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if tapes[0]: bm.faces.new(f[0][::-1])
    if tapes[1]: bm.faces.new(f[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); return obj('l', bm, mat, True, on)


def quatre(p, z0, g, mat, on, bis=.004):
    """Una planxa amb quatre cantonades qualssevol (en ordre), que surt g cap a fora des de z0."""
    p = [V(q) for q in p]; nn = (p[1] - p[0]).cross(p[3] - p[0]).normalized(); c = sum(p, V((0, 0, 0))) / 4; bm = bmesh.new()
    f = [[bm.verts.new(q + nn * h + (c - q).normalized() * d) for q in p] for h, d in ((z0, 0), (z0 + g - bis, 0), (z0 + g, bis * 1.4))]
    for A, B in zip(f, f[1:]):
        for k in range(4): bm.faces.new((A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]))
    bm.faces.new(f[-1]); bm.transform(GB @ ESPAI[0]); return obj('q', bm, mat, on=on)


COS = [(-2.96, .72, 1.02, 1.32, .13), (-2.93, .88, .92, 1.44, .2), (-2.8, 1.06, .8, 1.6, .16), (-2.75, 1.1, .78, 1.66, .15), (-2.05, 1.42, .68, 2.73, .2), (-1.95, 1.46, .67, 2.78, .22), (-1.6, 1.545, .65, 2.83, .27), (-1.35, 1.55, .65, 2.84, .28),
       (2.2, 1.55, .65, 2.84, .28), (2.36, 1.51, .69, 2.8, .28), (2.44, 1.42, .78, 2.71, .26)]
SUP = lambda s, t, o=0.: (-2.75 + .7 * t, 1.66 + 1.07 * t, s * (.95 + .27 * t))                     # el pla del parabrisa: s de banda a banda, t de baix a dalt


def finestra_costat(x, y, w, h, on):
    fulla(x, y, w + .13, h + .13, .13, 0, .022, 'marc', on); contorn(x, y, w + .02, h + .02, .085, .024, .013, 'goma', on); fulla(x, y, w, h, .08, .016, .012, 'vidre', on, .003)
    for a, b_ in _rodo(w + .085, h + .085, .11, 3): hexa((x + a, y + b_, .02), .008, .006, 'acer', on)
    for t in (-.25, .25): hexa((x + t * w, y + h / 2 + .0425, .02), .008, .006, 'acer', on); hexa((x + t * w, y - h / 2 - .0425, .02), .008, .006, 'acer', on)


def buc():
    on = ON; loft(COS, 'buc', on)
    # la quilla i els panells de sota
    planx = lambda x0, x1, z0, z1, y0, y1, mat, b=.02: caixa(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat, on, bis=b)
    planx(-1.8, 2.1, -.9, .9, .58, .68, 'ferro')
    for x in (-1.2, .1, 1.4): planx(x - .45, x + .45, -.7, .7, .565, .6, 'marc', .01)
    # la carena dels motors: el buc de dalt, l'entrada d'aire amb lamel·les al davant, i les reixetes de ventilació als costats
    loft([(-1.02, .74, 2.8, 3.12, .1), (-.95, .82, 2.8, 3.24, .14), (-.75, .88, 2.8, 3.33, .18), (1.7, .88, 2.8, 3.33, .18), (2.15, .8, 2.8, 3.16, .14), (2.3, .7, 2.8, 2.96, .06)], 'buc', on)
    en(T(-1.0, 2.99, 0) @ R(-math.pi / 2, 'y')); fulla(0, 0, 1.36, .24, .05, .0, .03, 'marc', on); planxa(-.62, .62, -.085, .085, 'negre', on, .031, .002, .001)
    for k in range(6): caixa((0, -.07 + k * .028, .04), (1.24, .006, .035), 'ferro', on, R(.5, 'x'), bis=.001)
    en(None)
    for s in (-1, 1):
        en(T(0, 0, s * .88) @ (Matrix() if s > 0 else R(math.pi, 'y')))
        for u in (.35, 1.15):
            fulla(s * u, 3.06, .5, .2, .03, 0, .012, 'marc', on, .004)
            for k in range(5): caixa((s * u, 2.995 + k * .032, .014), (.42, .007, .025), 'negre', on, R(.6, 'x'), bis=.001)
        en(None)
    # les anelles de la grua, amb la placa cargolada
    for x in (-.6, 1.6):
        caixa((x, 3.34, 0), (.34, .04, .34), 'ferro', on, bis=.008)
        for a in (-1, 1):
            for b_ in (-1, 1): hexa((x + a * .125, 3.36, b_ * .125), .02, .018, 'acer', on, 'y')
        caixa((x, 3.39, 0), (.07, .09, .16), 'ferro', on, bis=.01); tubx([(x, 3.5 + .125 * math.sin(k * math.tau / 28), .125 * math.cos(k * math.tau / 28)) for k in range(29)], .032, 'groc', on, rodo=.001, n=12)
    # el far de dalt i les antenes
    rev((.5, 3.33, .45), [(.07, 0), (.07, .02), (.055, .03), (.055, .08), (.04, .11), (0, .12)], 'vermell', on, 'y', 18)
    rev((.05, 3.33, -.5), [(.03, 0), (.03, .03), (.008, .04), (.004, .62), (0, .62)], 'negre', on, 'y', 8); rev((-.35, 3.33, -.5), [(.09, 0), (.1, .02), (.09, .06), (.04, .09), (0, .095)], 'blanc', on, 'y', 20)


def morro():
    on = ON
    # el parabrisa de tres vidres: el bastidor, els muntants i els vidres amb la goma
    n = V(SUP(-1, 0)); tals = [(-1, -.5), (-.44, .44), (.5, 1)]
    P4 = lambda s0, s1, t0, t1: [SUP(s0, t0), SUP(s0, t1), SUP(s1, t1), SUP(s1, t0)][::-1]
    v = V(P4(-1, 1, 0, 1)[1]) - V(P4(-1, 1, 0, 1)[0]); w = V(P4(-1, 1, 0, 1)[3]) - V(P4(-1, 1, 0, 1)[0]); gira = v.cross(w).x > 0      # que miri cap a -x
    q = (lambda *a: P4(*a)[::-1]) if gira else P4
    quatre(q(-1.0, 1.0, .06, .97), 0, .014, 'marc', on)
    for s0, s1 in ((-.95, -.37), (-.31, .31), (.37, .95)):
        quatre(q(s0, s1, .13, .9), .012, .012, 'goma', on); quatre(q(s0 + .025, s1 - .025, .155, .875), .016, .012, 'vidre', on, .003)
    for s in (-1.0, -.34, .34, 1.0):                                                                    # els muntants
        quatre(q(s - .028, s + .028, .06, .97), .012, .028, 'marc', on)
        for k in range(8): p = V(SUP(s, .12 + k * .11)); hexa(p + V((-.837, .547, 0)) * .04, .008, .006, 'acer', on, (-.837, .547, 0))
    for t in (.09, .94): quatre(q(-1.0, 1.0, t - .028, t + .028), .012, .028, 'marc', on)
    # els dos eixugaparabrises
    for s, d in ((-.02, -.5), (.62, -.45)):
        a, b_ = V(SUP(s, .1)), V(SUP(s + d * .55, .62)); nn = V((-.837, .547, 0)); rev(a + nn * .03, [(.03, 0), (.03, .03), (0, .035)], 'negre', on, tuple(nn), 14)
        tubx([a + nn * .06, b_ + nn * .055], .007, 'negre', on, rodo=.001, n=6); u = (b_ - a).normalized(); tubx([a + (b_ - a) * .5 + nn * .035, b_ + u * .16 + nn * .035], .009, 'goma', on, rodo=.001, n=6)
    # les finestres dels costats
    for s in (-1, 1):
        en(T(0, 0, s * 1.548) @ (Matrix() if s > 0 else R(math.pi, 'y'))); finestra_costat(s * -1.22, 2.2, .6, .5, on); en(None)
    # el nas: el para-xocs, els dos focus d'aterratge i el sensor amb la lent
    en(T(-2.95, 1.17, 0) @ R(-math.pi / 2, 'y'))
    rev((0, 0, -.02), [(.21, 0), (.21, .05), (.17, .07), (.17, .17), (.185, .19), (.185, .25), (.15, .255), (.14, .2), (0, .19)], 'ferro', on, 'z', 32, False, False); rev((0, 0, .15), [(.145, 0), (.12, .03), (.07, .055), (0, .065)], 'vidre', on, 'z', 28, base=False)
    for k in range(8): a = k * math.tau / 8; hexa((.19 * math.cos(a), .19 * math.sin(a), .03), .011, .01, 'acer', on)
    for s in (-1, 1):
        rev((s * .48, .02, -.03), [(.12, 0), (.12, .09), (.13, .1), (.13, .12), (.105, .12), (.1, .09)], 'marc', on, 'z', 26, False, False); rev((s * .48, .02, .055), [(.105, 0), (.07, .02), (0, .028)], 'llum', on, 'z', 26, base=False)
        for k in range(3): caixa((s * .48, -.04 + k * .06, .093), (.2, .006, .008), 'ferro', on, bis=.001)
    en(None)
    tubx([(-2.72, .72, -.95), (-2.98, .84, -.85), (-3.0, .84, .85), (-2.72, .72, .95)], .035, 'ferro', on, rodo=.1, n=10)
    for s in (-1, 1): tubx([(-2.97, .84, s * .5), (-2.7, .9, s * .5)], .02, 'ferro', on, rodo=.01, n=8)


def porta():
    """L'escotilla (+z), l'estrep i les baranes; a l'altre costat, la tapa de càrrega i les boques d'omplir."""
    on = ON; en(T(.6, 1.45, 1.548))
    fulla(0, 0, 1.06, 1.56, .17, 0, .022, 'marc', on); contorn(0, 0, .95, 1.45, .12, .024, .014, 'goma', on); fulla(0, 0, .92, 1.42, .11, .012, .03, 'porta', on)
    for k in range(26):
        a = k * math.tau / 26; W, H_ = .5, .75; c, s = math.cos(a), math.sin(a); e = min(W / max(abs(c), 1e-6), H_ / max(abs(s), 1e-6)); x, y = c * e, s * e
        if abs(x) > W - .12 and abs(y) > H_ - .12: x, y = x * .95, y * .965
        hexa((x, y, .02), .01, .008, 'acer', on)
    anell((0, .38, .04), .13, .18, .022, 'acer', on, 'z', 32); disc((0, .38, .04), .135, .008, 'vidre', on, 'z', 32)
    for k in range(10): a = k * math.tau / 10; hexa((.155 * math.cos(a), .38 + .155 * math.sin(a), .061), .009, .006, 'ferro', on)
    for y in (-.42, .02): fulla(0, y - .1, .68, .3, .05, .04, .01, 'porta', on, .006)
    fulla(.3, .04, .2, .26, .03, .04, .012, 'ferro', on, .004); caixa((.3, .04, .1), (.045, .2, .03), 'groc', on, bis=.01); caixa((.3, .1, .07), (.04, .04, .06), 'ferro', on, bis=.005)      # la maneta: el que s'agafa, groc
    for y in (-.5, .5):
        caixa((-.47, y, .055), (.2, .075, .02), 'ferro', on, bis=.004); tubx([(-.535, y - .07, .055), (-.535, y + .07, .055)], .024, 'ferro', on, rodo=.001, n=12)
        for x in (-.44, -.39): hexa((x, y, .065), .011, .008, 'acer', on)
    icona_sortida(0, -.5, .0505, .3, on); en(None)
    # l'estrep, amb la planxa foradada, i les dues baranes
    for x in (.3, .9): tubx([(x, .66, 1.45), (x, .5, 1.66), (x, .42, 1.72)], .018, 'ferro', on, rodo=.04, n=8)
    caixa((.6, .42, 1.7), (.7, .03, .2), 'ferro', on, bis=.006)
    for k in range(9): caixa((.32 + k * .07, .44, 1.7), (.02, .012, .17), 'acer', on, bis=.002)
    for x in (.0, 1.2): tubx([(x, 1.1, 1.54), (x, 1.1, 1.62), (x, 1.8, 1.62), (x, 1.8, 1.54)], .017, 'groc', on, rodo=.04, n=10); [rev((x, y, 1.548), [(.035, 0), (.035, .01), (0, .012)], 'ferro', on, 'z', 14) for y in (1.1, 1.8)]
    # al costat de -z: la tapa de càrrega, dues boques i un registre
    en(T(0, 0, -1.548) @ R(math.pi, 'y'))
    fulla(-.75, 1.72, 1.3, .8, .08, 0, .02, 'marc', on); fulla(-.75, 1.72, 1.2, .7, .06, .018, .014, 'porta', on)
    for x in (-1.18, -.75, -.32): caixa((x, 1.4, .042), (.09, .06, .03), 'ferro', on, bis=.006)
    for x in (-1.15, -.35): tubx([(x - .08, 2.115, .035), (x + .08, 2.115, .035)], .02, 'ferro', on, rodo=.001, n=10)
    for x, m in ((-1.75, 'vermell'), (-2.0, 'acer')): anell((x, 1.62, 0), .075, .1, .03, 'ferro', on, 'z', 24); rev((x, 1.62, 0), [(.075, 0), (.075, .035), (.06, .045), (0, .045)], m, on, 'z', 24, base=False); caixa((x, 1.62, .05), (.1, .02, .02), 'ferro', on, bis=.004)
    fulla(-1.87, 2.2, .5, .34, .05, 0, .014, 'marc', on)
    for k in range(6): caixa((-1.87, 2.09 + k * .043, .016), (.4, .01, .03), 'negre', on, R(.6, 'x'), bis=.001)
    en(None)


def potes():
    on = ON
    for s in (-1, 1):
        z = s * 1.3; tubx([(-2.35, .3, z), (-2.2, .11, z), (-1.95, .075, z), (1.95, .075, z), (2.15, .1, z)], .07, 'acer', on, rodo=.12, n=14)
        for x0, x1 in ((-1.75, -1.05), (1.05, 1.75)): caixa(((x0 + x1) / 2, .02, z), (x1 - x0, .035, .2), 'goma', on, bis=.01)
        for x in (-1.4, 1.4):
            tubx([(x, .12, z), (x, .42, s * 1.24)], .036, 'crom', on, rodo=.001, n=14); tubx([(x, .36, s * 1.252), (x, .72, s * 1.18)], .062, 'ferro', on, rodo=.001, n=16)
            rev((x, .06, z), [(.1, 0), (.1, .08), (.07, .1)], 'ferro', on, 'y', 18, False)
            for d in (-1, 1): tubx([(x + d * .42, .68, s * 1.12), (x, .14, z)], .022, 'ferro', on, rodo=.001, n=10)
            caixa((x, .66, s * 1.17), (.3, .1, .24), 'ferro', on, bis=.02); tubx([(x + .05, .7, s * 1.1), (x + .1, .45, s * 1.16), (x + .05, .3, s * 1.24)], .01, 'goma', on, rodo=.04, n=6)


def darrere():
    on = ON; en(T(2.44, 0, 0) @ R(math.pi / 2, 'y'))                   # u = -z, +z = enrere
    fulla(0, 1.72, 2.6, 1.6, .2, -.01, .03, 'marc', on)
    for u in [-1.2 + .2 * k for k in range(13)]:
        for y in (.97, 2.47): hexa((u, y, .018), .011, .009, 'acer', on)
    for y in [1.17 + .2 * k for k in range(6)]:
        for u in (-1.25, 1.25): hexa((u, y, .018), .011, .009, 'acer', on)
    for s in (-1, 1):
        c = (s * .7, 1.6, 0)
        rev(c, [(.5, .015), (.5, .04), (.47, .06), (.4, .07), (.36, .1), (.35, .16), (.37, .2), (.42, .38), (.455, .58), (.462, .6), (.445, .6), (.41, .4), (.34, .22), (.25, .13), (0, .12)], 'cremat', on, 'z', 48, False, False)
        for d in (.24, .34, .44, .54): r = .37 + (d - .2) * .24; anell((c[0], c[1], d), r - .004, r + .014, .014, 'ferro', on, 'z', 48)
        for k in range(12): a = k * math.tau / 12; hexa((c[0] + .45 * math.cos(a), c[1] + .45 * math.sin(a), .058), .014, .012, 'acer', on)
        rev((c[0], c[1], .12), [(.15, 0), (.13, .06), (.06, .14), (0, .16)], 'cremat', on, 'z', 24, base=False)      # el con de dins i els àleps
        for k in range(8): a = k * math.pi / 4; caixa((c[0] + .23 * math.cos(a), c[1] + .23 * math.sin(a), .16), (.2, .012, .07), 'ferro', on, R(a), bis=.002)
        for k in range(3): a = math.pi / 2 + (k - 1) * .9; tubx([(c[0] + .5 * math.cos(a), c[1] + .5 * math.sin(a), .01), (c[0] + .5 * math.cos(a), c[1] + .5 * math.sin(a), .12), (c[0] + .37 * math.cos(a), c[1] + .37 * math.sin(a), .16)], .02, 'ferro', on, rodo=.05, n=8)
    fulla(0, 2.2, .7, .3, .04, .018, .014, 'porta', on); lletra(txt('kessel'), (0, 2.2, .034), .085, 'negre', on)
    for s in (-1, 1): rev((s * 1.1, 2.25, .015), [(.06, 0), (.06, .02), (.05, .03), (.03, .06), (0, .065)], 'vermell', on, 'z', 18)
    en(None)
    # els quatre coets petits de maniobra, a les cantonades
    for x, y in ((-1.85, 2.55), (1.95, 2.5)):
        for s in (-1, 1):
            zc = s * (1.47 if x < 0 else 1.52); caixa((x, y, zc), (.28, .16, .1), 'ferro', on, bis=.02)
            for d in (-1, 1): rev((x + d * .13, y, zc + s * .02), [(.03, 0), (.05, .07), (.042, .07), (.02, .01)], 'cremat', on, (d, 0, 0), 14, False, False)
            rev((x, y, zc + s * .04), [(.03, 0), (.05, .06), (.042, .06), (.02, .01)], 'cremat', on, (0, 0, s), 14, False, False)


def main():
    mats(); buc(); morro(); porta(); potes(); darrere(); print('peces', len(ON), flush=True)
    if '--render' in Z.ARGS: Z.imatges({'davant': ((-5.6, 2.3, 4.6), (-.4, 1.6, 0), 42), 'costat': ((1.2, 1.7, 5.2), (.1, 1.6, 0), 42), 'darrere': ((5.8, 2.6, -4.4), (.3, 1.7, 0), 42), 'morro': ((-5.2, 2.6, 1.2), (-2.3, 1.9, 0), 42)}); return
    cou_oclusio('llancadora', {'llancadora': (Z.ajunta({'llancadora': ON}), 3072)})


main()
