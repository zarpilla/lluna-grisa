"""
La cambra de bombes de la Guarda 3, per dins (part 3, negada.ts, i part 5, hangar/main.ts): el mateix joc de peces (parets de planxa amb
quadernes i reblons, la bomba, la roda de purga, la reixa i l'escotilla) muntat a la mida de cada sala.

    blender -b -P models/cambra.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/cambra.py                                               public/cambra: cambra.glb i les textures

Tots dos llocs són foscos i s'il·luminen amb llums de debò (el casc, el llum d'emergència): no hi ha llum cuita, només l'oclusió (`_o`).
Coordenades: `negada`, l'origen de SALA (el centre del terra, x ±1,6, z ±1,25); `hangar`, la cantonada C0 (x 0..4, z 0..3,2). Les rodes
(`roda3`, `roda5`) són a part, centrades a l'origen i amb l'eix cap a +z.
"""
import math, os, sys
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import peces_cisterna as P
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, roda_maniobra, R, V, GB, ESPAI
from cuina import G, M, S
from metall import planxa, rebló, quaderna, reixa, fulla, contorn, cou_oclusio, T
from textos import text as txt

C.LLEU = True
H = 2.3
NEG, HAN = [], []


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.2, brut=.7, gruix=.0025, marca=False):
        g = G(nom); n1, n2 = g.soroll(1.8, 6), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .66, .76); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        if marca:                                                       # fins on ha arribat l'aigua, i els regalims
            z = g.xyz()[2]; alt = g.op('ADD', z, g.op('MULTIPLY', g.op('SUBTRACT', g.soroll(3, 5), .5), .16))
            col = g.mes(g.op('MULTIPLY', g.rampa(alt, .62, .42), .5), col, '#4b4433'); col = g.mes(g.op('MULTIPLY', g.op('SUBTRACT', g.rampa(alt, .66, .58), g.rampa(alt, .58, .5)), .55), col, '#8f8a74')
            col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1, 5, .6, estira=(9, 9, .7)), .58, .74), .4), col, '#5b3a26')
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.7, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.15, brut=.6, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('paret', '#7d847c', '#8b928a', '#5a3824', '#a3a59f', rug=.55, marca=True)
    pintat('quaderna', '#666e6a', '#737b76', '#543422', '#9a9c98', rug=.5, marca=True)
    pintat('sostre_', '#8b8e88', '#979a93', '#5a3824', '#a3a59f', q=.3, rug=.6)
    pintat('verd', '#3f6152', '#4b6f5e', '#4a2c1c', '#8f918c', rug=.42)
    pintat('porta', '#545c60', '#60686c', '#4f3222', '#9a9c98', rug=.45, marca=True)
    pintat('groc', '#b88f2e', '#c9a43a', '#5a3a26', '#8d8a84', q=.3, rug=.45)
    pintat('vermell', '#a83a26', '#bb4a33', '#4a2a1c', '#8d8a84', q=.3, rug=.45)
    simple('galva', '#7f8487', '#9a9fa2', .45, .35, esc=12, gasta='#5a4a3a')
    simple('acer', '#8b8e90', '#b5b7b8', .3, .4, esc=8)
    simple('negre', '#1d1c1b', '#2c2a28', .6)
    simple('goma', '#181818', '#262523', .7, esc=8)
    simple('coure', '#8a5a3a', '#a3714c', .4, .35, esc=9)
    simple('blanc', '#d8d3c4', '#e6e1d4', .5, esc=4)
    simple('pou', '#24231f', '#36332b', .7, esc=3, pols=0)
    g = G('xapa'); x, y, z = g.xyz(); r1 = g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 95.)); r2 = g.op('SINE', g.op('MULTIPLY', g.op('SUBTRACT', x, y), 95.))
    bump = g.op('MAXIMUM', g.rampa(g.op('MULTIPLY', r1, g.op('ABSOLUTE', r2)), .45, .8), 0.)
    col = g.mes(g.rampa(g.soroll(2.5, 6), .3, .7), '#474b4d', '#565a5b'); col = g.mes(g.op('MULTIPLY', bump, .35), col, '#83878a'); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1.7, 7), .52, .7), .6), col, '#5a3b27')
    M['xapa'] = g.fi(col, .5, bump, .002, .25, pols=.2, brut=.7)


# ─── Peces d'una paret: dins de `en(T)`, u al llarg, y amunt, +z cap a dins de la sala ───────────────────────────────────

def paret(m, u0, u1, h, ribs, on, mat='paret', junta=.95, forat=None):
    en(m); us = [u0, *sorted(ribs), u1]
    for a, b_ in zip(us, us[1:]):
        dins = forat and forat[0] > a - 1e-6 and forat[1] < b_ + 1e-6; xs = [a, forat[0], forat[1], b_] if dins else [a, b_]; ys = sorted({0, junta, h} | ({forat[2], forat[3]} if dins else set()))
        for x0, x1 in zip(xs, xs[1:]):
            for q0, q1 in zip(ys, ys[1:]):
                if x1 - x0 < .004 or q1 - q0 < .004 or (dins and abs(x0 - forat[0]) < 1e-6 and q0 >= forat[2] - 1e-6 and q1 <= forat[3] + 1e-6): continue
                planxa(x0, x1, q0, q1, mat, on, -.012)
    for u in ribs: quaderna(u, 0, h, on)
    en(None)


def solera(m, u0, u1, v0, v1, us, vs, mat, on, forat=None):
    """El terra o el sostre: planxes en quadrícula, amb un forat (que ha de coincidir amb les línies)."""
    en(m); us, vs = sorted({u0, u1, *us}), sorted({v0, v1, *vs})
    for a, b_ in zip(us, us[1:]):
        for c, d in zip(vs, vs[1:]):
            if forat and a >= forat[0] - 1e-6 and b_ <= forat[1] + 1e-6 and c >= forat[2] - 1e-6 and d <= forat[3] + 1e-6: continue
            planxa(a, b_, c, d, mat, on, -.012, .012, .002)
            if mat == 'xapa':
                for x in (a + .05, b_ - .05):
                    for y in (c + .05, d - .05): hexa((x, y, -.002), .009, .004, 'galva', on)
    en(None)


def escotilla(u, y, w, h, on):
    """La porta estanca vista per dins: el marc, la junta, la fulla amb nervis, l'ull de bou, les sis grapes, les frontisses i el volant."""
    fulla(u, y, w + .14, h + .14, .17, 0, .02, 'quaderna', on); contorn(u, y, w + .03, h + .03, .12, .022, .012, 'goma', on); fulla(u, y, w, h, .11, .012, .032, 'porta', on)
    for k in range(22):                                                 # els cargols del marc
        a = k * math.tau / 22; c, s_ = math.cos(a), math.sin(a); W, H_ = w / 2 + .048, h / 2 + .048; e = min(W / max(abs(c), 1e-6), H_ / max(abs(s_), 1e-6)); x, q = c * e, s_ * e
        if abs(x) > W - .1 and abs(q) > H_ - .1: x, q = x * .955, q * .965
        hexa((u + x, y + q, .02), .011, .009, 'acer', on)
    for q in (-.36, .36): planxa(u - w / 2 + .1, u + w / 2 - .1, y + q * h - .02, y + q * h + .02, 'porta', on, .044, .02)
    # l'ull de bou
    oy = y + .24 * h; anell((u, oy, .044), .085, .125, .022, 'acer', on, 'z', 28); disc((u, oy, .044), .087, .008, 'negre', on, 'z', 28)
    for k in range(8): a = k * math.tau / 8 + .2; hexa((u + .106 * math.cos(a), oy + .106 * math.sin(a), .066), .008, .006, 'galva', on)
    # les grapes i les frontisses
    for q in (-.3, 0, .3):
        yy = y + q * h; rev((u + w / 2 + .03, yy, .02), [(.026, 0), (.026, .035), (.02, .042), (0, .042)], 'galva', on, 'z', 14)
        caixa((u + w / 2 - .025, yy, .058), (.13, .032, .016), 'acer', on, bis=.004); caixa((u + w / 2 - .075, yy, .05), (.03, .05, .02), 'galva', on)
    for q in (-.32, .32):
        yy = y + q * h; caixa((u - w / 2 + .02, yy, .05), (.18, .06, .014), 'galva', on, bis=.003); tubx([(u - w / 2 - .045, yy - .055, .05), (u - w / 2 - .045, yy + .055, .05)], .02, 'galva', on, rodo=.001, n=12)
        for x in (.02, .07): hexa((u - w / 2 + x, yy, .057), .01, .007, 'acer', on)
    # el volant del mig, d'acer: no es toca (obre per fora)
    oy = y - .1 * h; rev((u, oy, .044), [(.06, 0), (.06, .012), (.03, .018), (.022, .07)], 'galva', on, 'z', 18, False)
    en(ESPAI[0] @ T(u, oy, .115)); roda_maniobra((0, 0, 0), .15, 'galva', on, 4); en(None)


def bomba(on, alt):
    """La bomba de pou: la bancada, la voluta amb la boca, el cos de tres trams amb brides, el motor, el manòmetre i el tub fins al sostre."""
    r = .4
    rev((0, 0, 0), [(.47, 0), (.47, .035), (.45, .045), (.4, .05)], 'galva', on, 'y', 40, False, False)
    for k in range(8): a = k * math.tau / 8 + .2; hexa((.435 * math.cos(a), .045, .435 * math.sin(a)), .016, .018, 'acer', on, 'y')
    rev((0, .05, 0), [(.36, 0), (.36, .03), (.41, .07), (.435, .14), (.435, .2), (.41, .27), (.36, .31), (.36, .34)], 'verd', on, 'y', 48, False, False)
    def brida(y, rr, n=12):
        for d in (0, .03): rev((0, y + d, 0), [(rr - .09, 0), (rr - .003, 0), (rr, .003), (rr, .023), (rr - .003, .026), (rr - .09, .026)], 'verd', on, 'y', 44, False, False)
        for k in range(n):
            a = k * math.tau / n; x, z = (rr - .032) * math.cos(a), (rr - .032) * math.sin(a); hexa((x, y + .054, z), .014, .013, 'acer', on, 'y'); hexa((x, y + .002, z), .014, .013, 'acer', on, '-y' if '-y' in P.EIX else (0, -1, 0))
    brida(.39, .45); rev((0, .44, 0), [(.345, 0), (.345, .3)], 'verd', on, 'y', 44, False, False)
    for k in range(10): a = k * math.tau / 10; caixa((.355 * math.cos(a), .59, .355 * math.sin(a)), (.05, .3, .012), 'verd', on, R(-a, 'y'), bis=.003)
    brida(.74, .43); rev((0, .79, 0), [(.33, 0), (.33, .16), (.31, .2), (.24, .25), (.2, .27)], 'verd', on, 'y', 44, False, False)
    # la tapa del motor, amb aletes de refredar, i la coberta amb els borns
    rev((0, 1.05, 0), [(.23, 0), (.23, .2), (.21, .235), (.14, .25)], 'negre', on, 'y', 32, False, False)
    for k in range(6): rev((0, 1.07 + k * .03, 0), [(.22, 0), (.262, 0), (.262, .01), (.22, .01)], 'negre', on, 'y', 32, False, False)
    # el tub cap al dipòsit
    rev((0, 1.28, 0), [(.12, 0), (.175, 0), (.18, .005), (.18, .03), (.175, .035), (.115, .035)], 'galva', on, 'y', 28, False, False)
    for k in range(8): a = k * math.tau / 8; hexa((.15 * math.cos(a), 1.315, .15 * math.sin(a)), .012, .012, 'acer', on, 'y')
    rev((0, 1.31, 0), [(.115, 0), (.115, alt - 1.31)], 'galva', on, 'y', 28, False, False)
    for y in (alt - .5, alt - .04): rev((0, y, 0), [(.11, 0), (.165, 0), (.17, .005), (.17, .03), (.165, .035), (.11, .035)], 'galva', on, 'y', 28, False, False)
    # la caixa de borns, el cable i el manòmetre, de cara a la sala (+z)
    caixa((.1, 1.14, .27), (.15, .16, .07), 'negre', on, bis=.006)
    for sx in (-1, 1):
        for sy in (-1, 1): hexa((.1 + sx * .058, 1.14 + sy * .062, .304), .006, .004, 'acer', on)
    tubx([(-.12, .93, .3), (-.12, .98, .37), (-.12, 1.03, .37)], .012, 'coure', on, rodo=.03, n=8)
    en(T(-.12, 1.09, .37)); rev((0, 0, -.025), [(.07, 0), (.07, .04), (.063, .045), (.06, .035)], 'acer', on, 'z', 28, False); disc((0, 0, .008), .061, .002, 'blanc', on, 'z', 28)
    for k in range(9): a = math.radians(225 - k * 33.75); caixa((.048 * math.cos(a), .048 * math.sin(a), .011), (.014, .003, .001), 'negre', on, R(a), bis=0)
    caixa((-.014, -.018, .012), (.05, .004, .002), 'vermell', on, R(math.radians(52)), bis=0); en(None)
    # la placa del fabricant
    en(T(0, .6, .352)); planxa(-.09, .09, -.05, .05, 'acer', on, 0, .004, .001); P.lletra(txt('kesselCurt'), (0, .015, .005), .036, 'negre', on); P.lletra('G-3 · 40 kPa', (0, -.022, .005), .018, 'negre', on); en(None)


def valvula(m, r, on):
    """El que hi ha darrere de la roda de purga (que és a part): el tub de baix, el cos, el premsaestopes i la tija. Dins, z = 0 és la paret i la roda és a z = .1."""
    en(m)
    rev((0, 0, -.004), [(.085, 0), (.085, .014), (.08, .018), (.05, .018)], 'galva', on, 'z', 24, False, False)
    for k in range(6): a = k * math.tau / 6; hexa((.068 * math.cos(a), .068 * math.sin(a), .013), .008, .008, 'acer', on)
    rev((0, 0, .012), [(.048, 0), (.055, .012), (.055, .03), (.036, .042), (.036, .052), (.016, .056), (.012, .085)], 'coure', on, 'z', 22, False, False)
    tubx([(0, -.04, .036), (0, -1.12, .036), (0, -1.16, -.01)], .026, 'galva', on, rodo=.03, n=12)
    for y in (-.3, -.8): caixa((0, y, .034), (.09, .03, .062), 'galva', on, bis=.004); [hexa((s * .036, y, .064), .007, .006, 'acer', on) for s in (-1, 1)]
    rev((0, -.12, .036), [(.036, 0), (.036, .04)], 'coure', on, 'y', 6)
    en(None)


def marc_placa(u, y, w, h, on):
    """Un marc de llautó al voltant d'una placa (el text és de three, a 2-3 cm de la paret)."""
    f = .022
    planxa(u - w / 2 - f, u + w / 2 + f, y - h / 2 - f, y + h / 2 + f, 'acer', on, 0, .016)
    for sx in (-1, 1):
        for sy in (-1, 1): hexa((u + sx * (w / 2 + f / 2), y + sy * (h / 2 + f / 2), .016), .006, .005, 'galva', on)


def conducte(punts, on, r=.016, mat='galva'):
    tubx(punts, r, mat, on, rodo=.05, n=10)


def fanal(x, y, z, on):
    """El llum d'emergència, a la cantonada del sostre: la base i la gàbia (la bombeta vermella és de three)."""
    rev((x, y, z), [(.075, 0), (.075, .02), (.06, .03)], 'negre', on, (0, -1, 0), 20)
    for k in range(4):
        a = k * math.pi / 4; tubx([(x + .06 * math.cos(a + t) * 1, y - .03, z + .06 * math.sin(a + t)) if i in (0, 3) else (x + .06 * math.cos(a + t), y - .13, z + .06 * math.sin(a + t)) for i, t in enumerate((0, 0, math.pi, math.pi))], .004, 'galva', on, rodo=.03, n=6)
    tubx([(x + .062 * math.cos(k * math.tau / 20), y - .08, z + .062 * math.sin(k * math.tau / 20)) for k in range(21)], .004, 'galva', on, rodo=.001, n=6)


SOSTRE = lambda z0=0., x=0.: T(x, H, z0) @ R(math.pi / 2, 'x')          # u = x, v = z, cap avall
TERRA = lambda z0=0., x=0.: T(x, 0, z0) @ R(-math.pi / 2, 'x')         # u = x, v = -z, cap amunt


def negada():
    on = NEG; X, Zz = 1.6, 1.25
    paret(T(0, 0, -Zz), -X, X, H, [-.42, .84], on)                                                    # el fons (la placa)
    paret(T(0, 0, Zz) @ R(math.pi, 'y'), -X, X, H, [.35], on)
    paret(T(-X, 0, 0) @ R(math.pi / 2, 'y'), -Zz, Zz, H, [-.75, 0], on)                               # u = -z
    paret(T(X, 0, 0) @ R(-math.pi / 2, 'y'), -Zz, Zz, H, [-.85, -.13], on)                            # u = z: la purga a -.5, l'escotilla a .55
    F = (-.2, 1., -.55, .35); solera(TERRA(), -X, X, -Zz, Zz, [-.2, 1.], [-.55, .35], 'xapa', on, F)  # la reixa del terra, a (.4, .1)
    en(TERRA()); reixa(F[0], F[1], F[2], F[3], .3, on, 22); en(None)
    solera(SOSTRE(), -X, X, -Zz, Zz, [-.55, .5], [0], 'sostre_', on)
    en(SOSTRE())                                                                                       # les bigues del sostre, de paret a paret
    for x in (-.55, .5): quaderna(x, -Zz, Zz, on)
    en(None); en(T(-1.0, 0, -.6) @ R(.5, 'y')); base = ESPAI[0]; bomba_a(base, on)
    valvula(T(X, 1.2, -.5) @ R(-math.pi / 2, 'y'), .16, on)
    en(T(X, 0, 0) @ R(-math.pi / 2, 'y')); escotilla(.55, .85, .86, 1.36, on); en(None)
    en(T(0, 0, -Zz)); marc_placa(.2, 1.5, .9, .6, on); en(None)
    fanal(-X + .12, H, Zz - .12, on)
    conducte([(-X + .12, H - .03, Zz - .16), (-X + .03, H - .03, Zz - .4), (-X + .03, H - .03, -Zz + .03), (-.75, H - .03, -Zz + .03), (-.75, 1.14, -Zz + .03)], on, .012)
    conducte([(-X, 2.02, -Zz + .09), (X, 2.02, -Zz + .09)], on, .03); conducte([(-X, 1.93, -Zz + .085), (X, 1.93, -Zz + .085)], on, .018, 'coure')
    for x in (-.42, .84): caixa((x, 1.98, -Zz + .075), (.03, .2, .03), 'galva', on)


def bomba_a(m, on):
    """La bomba, moguda: `bomba` fa servir `en` per dins, i per això es fa a l'origen i es posa al seu lloc."""
    en(None); L = []; bomba(L, H); q = GB @ m @ GB.inverted()
    for o in L: o.data.transform(q); o.data.update()
    on += L


def hangar():
    on = HAN; X, Zz = 4., 3.2
    paret(T(0, 0, 0), 0, X, H, [.45, 1.2, 2.8], on)                                                   # la bomba (x 1,3..2,7)
    paret(T(0, 0, Zz) @ R(math.pi, 'y'), -X, 0, H, [-3.4, -2.1, -1.3, -.5], on)                       # u = -x: l'escotilla a x 2,75
    paret(T(0, 0, 0) @ R(math.pi / 2, 'y'), -Zz, 0, H, [-2.7, -1.5, -.6], on)                         # u = -z: la purga a z 2,1
    F = (1.2, 2., .12, .62); paret(T(X, 0, 0) @ R(-math.pi / 2, 'y'), 0, Zz, H, [1.08, 2.12, 2.75], on, forat=F)
    en(T(X, 0, 0) @ R(-math.pi / 2, 'y')); reixa(*F, .35, on, 14); en(None)
    solera(TERRA(), 0, X, -Zz, 0, [1., 2., 3.], [-1.6], 'xapa', on); solera(SOSTRE(), 0, X, 0, Zz, [1., 2., 3.], [1.6], 'sostre_', on)
    en(SOSTRE())
    for x in (1., 3.): quaderna(x, 0, Zz, on)
    en(None); bomba_a(T(2., 0, .48), on)
    # a banda i banda de la bomba, dins de la mateixa caixa: l'acumulador i la vàlvula de pas, amb els tubs a la voluta
    rev((1.42, 0, .3), [(.1, 0), (.1, .06), (.13, .08), (.13, .72), (.1, .82), (.03, .87), (.03, .93)], 'galva', on, 'y', 28); tubx([(1.42, .16, .3), (1.7, .16, .4)], .035, 'galva', on, rodo=.01, n=12)
    for y in (.25, .6): anell((1.42, y, .3), .128, .137, .025, 'acer', on, 'y', 28)
    tubx([(2.3, .2, .4), (2.6, .2, .3), (2.6, .75, .3), (2.6, .95, .12), (2.6, .95, 0)], .045, 'galva', on, rodo=.08, n=14)
    for y in (.42, .56): rev((2.6, y, .3), [(.04, 0), (.085, 0), (.085, .022), (.04, .022)], 'galva', on, 'y', 20, False, False)
    rev((2.6, .44, .3), [(.055, 0), (.065, .06), (.055, .12)], 'verd', on, 'y', 20, False, False)
    valvula(T(0, 1.25, 2.1) @ R(math.pi / 2, 'y'), .2, on)
    en(T(0, 0, Zz) @ R(math.pi, 'y')); escotilla(-2.75, .95, .86, 1.36, on); en(None)
    en(T(0, 0, 0) @ R(math.pi / 2, 'y')); marc_placa(-2.1, 1.62, .5, .14, on); en(None)
    conducte([(0, 2.02, .09), (1.02, 2.02, .09), (1.02, H, .09)], on, .03); conducte([(0, 1.93, .085), (1.1, 1.93, .085), (1.1, H, .085)], on, .018, 'coure')      # (més enllà, a tocar de la càmera)
    conducte([(.09, 2.02, 0), (.09, 2.02, Zz)], on, .03)
    for x in (.45, .9): caixa((x, 1.98, .075), (.03, .2, .03), 'galva', on)
    conducte([(2.1, 1.22, .75), (2.1, 1.4, .77), (2.45, H - .03, .5), (2.45, H - .03, -.01)], on, .01, 'goma')


def fes():
    mats(); negada(); hangar(); surt = {'negada': {'negada': NEG}, 'hangar': {'hangar': HAN}}
    for nom, on, r, m in (('roda3', 'negada', .16, 'groc'), ('roda5', 'hangar', .2, 'vermell')):
        L = []; roda_maniobra((0, 0, 0), r, m, L, 4); surt[on][nom] = L
    return surt


def main():
    parts = fes()
    if '--render' in Z.ARGS:
        import bpy
        for on, nom, m in ((NEG, 'roda3', T(1.5, 1.2, -.5) @ R(-math.pi / 2, 'y')), (HAN, 'roda5', T(.1, 1.25, 2.1) @ R(math.pi / 2, 'y'))):
            for o in parts['negada' if nom == 'roda3' else 'hangar'][nom]: o.data.transform(GB @ m @ GB.inverted())
        ds = {'negada': NEG + parts['negada']['roda3'], 'hangar': HAN + parts['hangar']['roda5']}
        vistes = {'n1': ('negada', (1.35, 2.05, 1.05), (-.5, .6, -.4), 74), 'n2': ('negada', (-1.4, 1.6, 1.), (1.4, .9, -.1), 70), 'h1': ('hangar', (3.75, 2.15, .2), (1.3, .6, 2.), 74), 'h2': ('hangar', (.4, 1.7, 2.9), (3.2, .6, .6), 74)}
        C.cycles(24 if Z.RAPID else 64); S.view_settings.exposure = .3
        c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .02; cam = bpy.data.objects.new('c', c); S.collection.objects.link(cam); S.camera = cam; S.render.resolution_x, S.render.resolution_y = 960, 540
        l = bpy.data.lights.new('l', 'POINT'); l.energy = 45; l.shadow_soft_size = .15; ll = bpy.data.objects.new('l', l); S.collection.objects.link(ll)
        for nom, (sala, a, q, f) in vistes.items():
            if '--nomes' in Z.ARGS and nom not in Z.ARGS[Z.ARGS.index('--nomes') + 1].split(','): continue
            for k, L in ds.items():
                for o in L: o.hide_render = k != sala
            c.angle = math.radians(f); cam.location = C.P(*a); cam.rotation_euler = (C.P(*q) - C.P(*a)).to_track_quat('-Z', 'Y').to_euler(); ll.location = C.P(*[(x * .75 + y * .25) for x, y in zip(a, q)]); ll.location.z = 1.9
            S.render.filepath = os.path.join(Z.ARGS[Z.ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)
        return
    cou_oclusio('cambra', {k: (Z.ajunta(v), 2048) for k, v in parts.items()})


main()
