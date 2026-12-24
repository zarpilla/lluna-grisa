"""
Les portes corredisses i la comporta gran de Nimbus i Cabal, el pal de nivell de la 6, i les comportes i rodes del canal (1626, 1631).

    blender -b -P models/portes.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/portes.py                                               public/portes

Al joc: src/gris/portes.ts. Cada peça té l'origen on el té l'objecte de three que substitueix:
- `porta` (2 × 2,4 m, al pla x = 0) i `portaC` (2,3 × 2,8, la del canal, que puja per dins de la paret), al centre del full; `marc` i `marcC`, fixos.
- `portaH`: la comporta de l'hangar de Nimbus, de cara a -x; l'origen, a terra, al mig. `nivell`: el pal, a terra.
- `peu` (a terra, a z = 0 la paret del canal), `fulla` (la comporta, al centre), `roda` i `rodaS` (l'eix a +z).
"""
import math, os, sys
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, roda_maniobra, R, V, ESPAI
from cuina import G, M
from metall import planxa, rebló, fulla, contorn, cou_oclusio, aparta, T

C.LLEU = True
PASSERA = 3.9
POR, HAN, CAN = ({} for _ in range(3))


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.2, brut=.7, gruix=.0025, moll=False):
        g = G(nom); n1, n2 = g.soroll(1.8, 6), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .66 if moll else .7, .76 if moll else .79); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1, 5, .6, estira=(8, 8, .7)), .56, .74), .35 if moll else .2), col, '#4d3d2e')
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.7, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.15, brut=.6, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('full', '#5c6d77', '#687a84', '#4f3222', '#a3a7a8', q=.35)
    pintat('marc', '#474d52', '#53595e', '#4f3222', '#94989a', q=.35)
    pintat('gran', '#8c9092', '#9a9ea0', '#5a3a26', '#b3b5b5', q=.35, rug=.55)
    pintat('canal', '#3f4a4a', '#4b5756', '#5c3420', '#8a8f8d', q=.75, moll=True, gruix=.004)
    pintat('vermell', '#b03e28', '#c24d34', '#4a2a1c', '#8d8a84', q=.35, rug=.42)
    pintat('groc', '#b88f2e', '#c9a43a', '#5a3a26', '#8d8a84', q=.35, rug=.42)
    simple('acer', '#7d8184', '#9a9da0', .35, .35, esc=9)
    simple('goma', '#181818', '#242321', .7, esc=8)
    simple('negre', '#1c1c1b', '#2a2927', .55)
    simple('vidre', '#141d21', '#1c282d', .08, .1, esc=2, pols=.06, brut=.2)
    simple('coure', '#8a5a3a', '#a3714c', .4, .35, esc=9)
    simple('blanc', '#d8d3c4', '#e6e1d4', .5)
    simple('ambre', '#b06a1c', '#c98026', .25, esc=4, pols=0, brut=.3)
    g = G('ratlles'); x, y, z = g.xyz(); f = g.op('FRACT', g.op('DIVIDE', g.op('ADD', g.op('ADD', y, z), 40.), .3)); r = g.op('MULTIPLY', g.rampa(f, .5, .51), g.rampa(f, 1., .99)); n = g.soroll(9, 8, .75)
    col = g.mes(r, '#1f1e1c', '#c49a32'); col = g.mes(g.op('MULTIPLY', g.rampa(n, .6, .7), .55), col, '#6a665e'); M['ratlles'] = g.fi(col, .5, n, .0008, 0, gasta='#8d8a84', pols=.2, brut=.6)


CARES = (R(math.pi / 2, 'y'), R(-math.pi / 2, 'y'))                    # les dues cares d'una porta al pla x = 0


def cargols(x0, x1, y0, y1, pas, z, on, r=.012, mat='acer'):
    """Una filera de cargols al voltant d'un rectangle."""
    nx, ny = max(1, round((x1 - x0) / pas)), max(1, round((y1 - y0) / pas))
    for k in range(nx + 1):
        for y in (y0, y1): hexa((x0 + k * (x1 - x0) / nx, y, z), r, r * .7, mat, on)
    for k in range(1, ny):
        for x in (x0, x1): hexa((x, y0 + k * (y1 - y0) / ny, z), r, r * .7, mat, on)


def full(on, w, h, ull=True):
    """Un full de porta corredissa vist per les dues cares: el bastidor, dos panells amb nervis, l'ull de bou, la maneta, el sòcol de ratlles i la goma."""
    w, h = w - .03, h - .02; caixa((0, 0, 0), (.09, h, w), 'full', on, bis=.006)
    for m in CARES:
        en(m); b = .11; W, H = w / 2, h / 2
        for y0, y1 in ((-H, -H + .28), (-.2, -.06), (H - b, H)): planxa(-W, W, y0, y1, 'full', on, .045, .02, .005)
        for x0, x1 in ((-W, -W + b), (W - b, W)):
            for y0, y1 in ((-H + .28, -.2), (-.06, H - b)): planxa(x0, x1, y0, y1, 'full', on, .045, .02, .005)
        planxa(-W + .015, W - .015, -H + .03, -H + .25, 'ratlles', on, .065, .004, .001)
        n = round((w - 2 * b) / .21)
        for k in range(1, n): u = -W + b + k * (w - 2 * b) / n; planxa(u - .018, u + .018, -H + .3, -.22, 'full', on, .045, .016, .006)
        cargols(-W + b / 2, W - b / 2, -.13, H - b / 2, .24, .065, on, .01); cargols(-W + b / 2, W - b / 2, -H + .29, -.13, .24, .065, on, .01)
        if ull:
            y = (H - b - .06) / 2; anell((0, y, .045), .17, .235, .03, 'acer', on, 'z', 36); disc((0, y, .045), .175, .01, 'vidre', on, 'z', 36); contorn(0, y, .35, .35, .174, .06, .009, 'goma', on)
            for k in range(12): a = k * math.tau / 12; hexa((.203 * math.cos(a), y + .203 * math.sin(a), .074), .011, .007, 'marc', on)
        s = 1 if m is CARES[0] else -1; u = s * (W - .28)
        fulla(u, .12, .15, .5, .03, .045, .014, 'marc', on); tubx([(u, -.06, .055), (u, -.06, .105), (u, .3, .105), (u, .3, .055)], .015, 'acer', on, rodo=.03, n=10)
        en(None)
    for z in (-w / 2, w / 2): caixa((0, 0, z), (.05, h - .05, .025), 'goma', on, bis=.008)


def marc(on, w, h, dalt=.22):
    """El marc fix: el revestiment del forat, els tapajunts de les dues bandes, el calaix de la guia amb les rodes i el llindar."""
    H = h / 2; W = w / 2; g = .175
    for s in (-1, 1): caixa((0, 0, s * (W - .012)), (2 * g, h, .024), 'marc', on, bis=.004)
    caixa((0, H - .012, 0), (2 * g, .024, w), 'marc', on, bis=.004); caixa((0, -H + .005, 0), (2 * g, .012, w), 'acer', on, bis=.003)
    for s in (-1, 1): caixa((s * .07, -H + .014, 0), (.018, .012, w), 'marc', on, bis=.002)
    for m in CARES:
        en(m @ T(0, 0, .15)); a = .13
        for s in (-1, 1):
            x0, x1 = sorted((s * (W - .005), s * (W + a))); planxa(x0, x1, -H, H + (a if not dalt else 0), 'marc', on, 0, .03, .006)
            for k in range(8): hexa((s * (W + a / 2), -H + .15 + k * (h - .3) / 7, .03), .013, .009, 'acer', on)
        if dalt:
            planxa(-W - a - .04, W + a + .04, H - .005, H + dalt, 'marc', on, 0, .075, .012); planxa(-W - .05, W + .05, H + .05, H + dalt - .045, 'full', on, .075, .008, .003); cargols(-W - a, W + a, H + .025, H + dalt - .025, .5, .075, on, .01)
            for s in (-1, 1): rev((s * (W - .1), H + dalt / 2, .083), [(.045, 0), (.045, .012), (.035, .02), (.03, .05), (0, .055)], 'ambre', on, 'z', 20)
        en(None)


def porta_gran():
    """La comporta de l'hangar de Nimbus: 8,5 × 4,8 m en quatre trams que es pleguen cap amunt, amb les guies, el motor i els llums. De cara a -x."""
    on = HAN['portaH'] = []; en(R(-math.pi / 2, 'y')); W, y0, y1 = 4.25, .02, 4.98; n = 4; h = (y1 - .3 - y0) / n      # u = z, z local = -x; el pla de davant era a x 159,7
    for k in range(n):
        a, b = y0 + k * h, y0 + (k + 1) * h - .02; planxa(-W + .2, W - .2, a, b, 'gran', on, -.1, .04, .006)
        for yy in (a, b - .1): planxa(-W + .2, W - .2, yy, yy + .1, 'gran', on, -.06, .05, .008)
        for j in range(9): u = -W + .28 + j * (2 * W - .56) / 8; planxa(u - .05, u + .05, a + .1, b - .1, 'gran', on, -.06, .045, .008)
        for j in range(8):                                             # els nervis dels panells
            for q in (1, 2, 3): u = -W + .28 + (j + q / 4) * (2 * W - .56) / 8; planxa(u - .022, u + .022, a + .16, b - .16, 'gran', on, -.06, .018, .008)
        for j in range(34):
            for yy in (a + .05, b - .05): hexa((-W + .3 + j * (2 * W - .6) / 33, yy, -.01), .012, .008, 'acer', on)
        caixa((0, b + .01, -.07), (2 * W - .4, .03, .05), 'goma', on, bis=.008)
    planxa(-W + .22, W - .22, y0 + .015, y0 + .095, 'ratlles', on, -.01, .006, .002); caixa((0, y0 - .005, -.04), (2 * W - .4, .03, .09), 'goma', on, bis=.01)
    # tres ulls de bou al segon tram
    for u in (-2.0, 0, 2.0):
        y = y0 + 1.5 * h; fulla(u, y, .84, .5, .1, -.06, .06, 'marc', on); fulla(u, y, .7, .36, .06, -.002, .008, 'vidre', on, .003); contorn(u, y, .71, .37, .06, .004, .011, 'goma', on); [hexa((u + a * .385, y + b * .215, 0), .012, .008, 'acer', on) for a in (-1, 1) for b in (-1, 0, 1)]
    # les guies, amb ratlles fins a l'alçada d'una persona, i el calaix de dalt amb el motor i l'eix
    for s in (-1, 1):
        x0, x1 = sorted((s * (W - .22), s * (W + .1))); planxa(x0, x1, 0, y1, 'marc', on, -.1, .16, .01); planxa(x0 + .05, x1 - .05, .05, 1.7, 'ratlles', on, .06, .004, .001)
        for k in range(14): hexa((s * (W - .19), .2 + k * .34, .06), .016, .011, 'acer', on); hexa((s * (W + .07), .2 + k * .34, .06), .016, .011, 'acer', on)
        rev((s * (W - .06), 2.2, .06), [(.07, 0), (.07, .02), (.055, .03), (.05, .09), (.03, .11), (0, .115)], 'ambre', on, 'z', 22)
    planxa(-W - .1, W + .1, y1 - .3, y1, 'marc', on, -.1, .2, .012); cargols(-W, W, y1 - .26, y1 - .04, .5, .1, on, .014)
    caixa((-1.2, y1 - .15, .2), (.62, .24, .22), 'gran', on, bis=.02); tubx([(-W + .2, y1 - .15, .16), (W - .2, y1 - .15, .16)], .03, 'acer', on, rodo=.01, n=14)
    for u in (-3.6, -2.2, .2, 1.8, 3.6): caixa((u, y1 - .15, .13), (.09, .16, .1), 'marc', on, bis=.01)
    for u in (-3.2, 3.2): anell((u, y1 - .15, .16), .031, .085, .1, 'acer', on, 'x', 26)
    tubx([(-1.2, y1 - .26, .22), (-1.2, y1 - .5, .22), (-1.2, y1 - .55, .08), (-1.2, 3.35, .06)], .014, 'goma', on, rodo=.05, n=8)
    en(None)


def nivell():
    """El pal de nivell de la 6: la peanya, el pal amb l'escala, les dues claus i la gàbia del tub (l'aigua i el vidre són de three)."""
    on = HAN['nivell'] = []; caixa((0, .015, -.05), (.34, .03, .3), 'marc', on, bis=.006); [hexa((a * .135, .03, -.05 + b * .115), .016, .012, 'acer', on) for a in (-1, 1) for b in (-1, 1)]
    caixa((0, 1.02, -.1), (.11, 2.0, .06), 'marc', on, bis=.008); en(T(0, 0, -.055)); planxa(-.1, .1, .1, 1.95, 'blanc', on, 0, .006, .002)
    for k in range(37):
        l = .05 if k % 6 == 0 else .025; planxa(-.095, -.095 + l, .14 + k * .048, .146 + k * .048, 'negre', on, .006, .001, .0002)
    en(None)
    for y in (.03, 1.94): rev((0, y, 0), [(.075, 0), (.085, .008), (.085, .06), (.075, .07)], 'coure', on, 'y', 24); caixa((0, y + .035, -.05), (.06, .05, .08), 'coure', on, bis=.006)
    for k in range(4): a = math.pi / 4 + k * math.pi / 2; tubx([(.072 * math.cos(a), .08, .072 * math.sin(a)), (.072 * math.cos(a), 1.96, .072 * math.sin(a))], .007, 'acer', on, rodo=.001, n=8)
    for y in (.5, 1.0, 1.5): anell((0, y, 0), .067, .083, .02, 'coure', on, 'y', 24)
    rev((0, .065, .08), [(.03, 0), (.03, .04), (.022, .042), (.022, .07), (0, .07)], 'coure', on, 'z', 6)
    caixa((.05, .11, .1), (.09, .018, .018), 'vermell', on, bis=.005)


def canal():
    """Una comporta del canal: el peu amb la caixa d'engranatges i l'eix, les guies, la fulla i les dues rodes."""
    on = CAN['peu'] = []; z = PASSERA + .03
    rev((0, 0, z), [(.13, 0), (.13, .022), (.125, .026), (.075, .03)], 'canal', on, 'y', 28, False, False)
    for k in range(6): a = k * math.tau / 6 + .3; hexa((.103 * math.cos(a), .024, z + .103 * math.sin(a)), .013, .014, 'acer', on, 'y')
    rev((0, .026, z), [(.082, 0), (.068, .06), (.058, .85), (.075, .9)], 'canal', on, 'y', 28, False, False)
    for k in range(4): a = k * math.pi / 2 + .5; caixa((.085 * math.cos(a), .075, z + .085 * math.sin(a)), (.05, .1, .012), 'canal', on, R(-a, 'y'), bis=.003)
    caixa((0, 1.05, z), (.2, .24, .16), 'canal', on, bis=.025); rev((0, 1.12, z + .06), [(.075, 0), (.075, .03), (.05, .035), (.032, .04), (.032, .05), (.017, .05), (.017, .075)], 'coure', on, 'z', 22, False, False)
    for a in (-1, 1):
        for b in (-1, 1): hexa((a * .075, 1.05 + b * .095, z + .078), .011, .009, 'acer', on)
    # l'eix que creua cap a la paret, i el cargol que fa pujar la fulla
    x = .17; tubx([(.09, 1.09, z), (x, 1.09, z)], .03, 'canal', on, rodo=.001, n=12); caixa((x, 1.09, z), (.11, .11, .11), 'canal', on, bis=.015); tubx([(x, 1.09, z), (x, 1.09, .16)], .018, 'acer', on, rodo=.001, n=12)
    for zz in (PASSERA - .3, 2.0): caixa((x, 1.09, zz), (.09, .09, .05), 'canal', on, bis=.01)
    caixa((x, 1.09, .15), (.14, .14, .16), 'canal', on, bis=.02); tubx([(x, .05, .12), (x, 1.62, .12)], .02, 'acer', on, rodo=.001, n=12)
    for k in range(36): anell((x, .1 + k * .026, .12), .019, .026, .01, 'acer', on, 'y', 12)
    # el suport del rètol (el text és de three), agafat a la barana
    caixa((0, 1.55, PASSERA - .134), (.86, .24, .02), 'canal', on, bis=.004)
    for dx in (-.3, .3): caixa((dx, 1.3, PASSERA - .15), (.04, .7, .015), 'canal', on, bis=.003)
    # les guies en U, a la paret i a la barana, amb els ancoratges
    for zz, s in ((.05, 1), (PASSERA - .24, -1)):
        alt = 1.62 if s > 0 else 1.02
        for dx in (-.115, .115): caixa((dx, alt / 2, zz + s * .02), (.035, alt, .12), 'canal', on, bis=.004)
        caixa((0, alt / 2, zz - s * .035), (.26, alt, .02), 'canal', on, bis=.003)
        for k in range(4):
            for dx in (-.16, .16): caixa((dx, .2 + k * (alt - .35) / 3, zz - s * .03), (.07, .08, .02), 'canal', on, bis=.003); hexa((dx * 1.06, .2 + k * (alt - .35) / 3, zz - s * .02), .013, .01, 'acer', on, (0, 0, s))
    # la fulla: planxa amb quatre nervis en C, costelles, la goma de sota i els corrons (el centre era a mig metre i 10 cm de terra)
    on = CAN['fulla'] = []; L = PASSERA - .42; caixa((0, -.09, 0), (.03, .94, L), 'canal', on, bis=.004)
    for m in CARES:
        en(m)
        for y in (-.53, -.22, .07, .34): planxa(-L / 2, L / 2, y - .035, y + .035, 'canal', on, .015, .045, .008)
        for k in range(8):
            u = -L / 2 + .03 + k * (L - .06) / 7; planxa(u - .022, u + .022, -.5, .31, 'canal', on, .015, .03, .005)
            for y in (-.53, -.22, .07, .34): hexa((u, y, .06), .011, .009, 'acer', on)
        en(None)
    caixa((0, -.58, 0), (.05, .06, L), 'goma', on, bis=.012)
    for s in (-1, 1):
        for y in (-.4, .2): rev((-.045, y, s * (L / 2 + .02)), [(.04, 0), (.045, .01), (.045, .08), (.04, .09)], 'acer', on, 'x', 18)
    caixa((.13, .3, -L / 2 + .06), (.2, .1, .12), 'canal', on, bis=.012)
    for nom, m in (('roda', 'vermell'), ('rodaS', 'groc')):
        on = CAN[nom] = []; roda_maniobra((0, 0, 0), .24, m, on, 5); rev((0, 0, .02), [(.05, 0), (.045, .02), (.02, .03), (.02, .04)], 'acer', on, 'z', 6)
        a = math.pi / 2 + math.tau / 10; rev((.24 * math.cos(a), .24 * math.sin(a), .01), [(.012, 0), (.012, .02), (.02, .03), (.022, .1), (.016, .115), (0, .12)], 'negre', on, 'z', 14)


def main():
    mats(); full(POR.setdefault('porta', []), 2., 2.4); marc(POR.setdefault('marc', []), 2., 2.4); porta_gran(); nivell(); canal(); full(CAN.setdefault('portaC', []), 2.3, 2.8); marc(CAN.setdefault('marcC', []), 2.3, 2.8, 0)
    llocs = {}
    for g in (POR, HAN, CAN): llocs.update(aparta(g, 7.))
    if '--render' in Z.ARGS:
        atles = {'porta': POR, 'hangar': HAN, 'canal': CAN}
        v = {'porta': (POR, (3.2, .6, 2.2), (0, 0, 0), 46), 'marc': (POR, (10, .5, 1.6), (7, .1, 0), 46), 'gran': (HAN, (-7, 2., 3.2), (0, 2.3, 0), 48), 'nivell': (HAN, (6.2, 1.5, 1.3), (7, 1., 0), 60), 'peu': (CAN, (1.6, 1.7, 5.4), (0, .7, 2.6), 46), 'fulla': (CAN, (9.6, 1.2, 1.4), (7, -.1, 0), 46)}
        for k, (g, *q) in v.items():
            if '--nomes' in Z.ARGS and k not in Z.ARGS[Z.ARGS.index('--nomes') + 1].split(','): continue
            for h in atles.values():
                for L in h.values():
                    for o in L: o.hide_render = h is not g
            a = list(Z.ARGS); Z.ARGS[:] = [x for x in a if x != '--nomes']; Z.imatges({k: tuple(q)}); Z.ARGS[:] = a
        return
    cou_oclusio('portes', {'porta': (Z.ajunta(POR), 2048), 'hangar': (Z.ajunta(HAN), 2048), 'canal': (Z.ajunta(CAN), 2048)}, llocs)


main()
