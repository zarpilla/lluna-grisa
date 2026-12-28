"""
La part 4, la terminal Cabal (src/gris/terminal/sales.ts), amb l'acabat definitiu: com models/cisterna.py (i sales.py), amb les caixes fixes de
terminal.json, materials de debò i la llum dels llums cuita.

    blender -b -P models/terminal.py [-- --rapid]                      public/terminal: sales.glb, les textures i llum.json
    blender -b -P models/terminal.py -- --render carpeta [--rapid] [--nomes moll3,hangar]     imatges de control amb Cycles

Per refer terminal.json (si canvien les caixes de terminal/sales.ts): `npx tsx models/caixes-terminal.mts`, sense navegador.
Quatre atles: el taller, els serveis (passadís, lavabo i comptadors), el canal i l'hangar de les guardes. Cabal és de la Kessel com Nimbus,
però més vella i humida: els mateixos panells, amb taques d'humitat a baix i el terra més gastat.
"""
import math, os, sys, json
import bpy, bmesh
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sales as Sa
import cisterna as Ci
import cuina as C
from cuina import G, M, P, S, b, tub
from textos import text as txt

AQUI = os.path.dirname(os.path.abspath(__file__))
Sa.OUT = os.path.join(AQUI, '..', 'public', 'terminal')
Sa.CAIXES = json.load(open(os.path.join(AQUI, 'terminal.json')))
Sa.ATLES = ATLES = {'taller': [], 'serveis': [], 'canal': [], 'hangar': []}
Sa.MIDES = {'taller': 4096, 'serveis': 4096, 'canal': 2048, 'hangar': 4096}
Sa.MODEL = {'#5c6167', '#9a8465', '#9a8463', '#c9ccce'}      # les passarel·les dels molls (PASSARELLA a sales.ts), el banc del taller (BANC), les taules (FUSTA) i les piques: no són caixes, les fan passarella(), banc(), taula() i piques()
Sa.graó = lambda *a: False
Sa.atles_de = lambda x, y, z, grup: 'taller' if x < 24 else 'serveis' if x < 60 else 'canal' if x < 91.5 else 'hangar'
Sa.TONS = {'#9a9e9c': 'cabal', '#717672': 'cabal_t', '#b5b9b7': 'nimbus_s', '#5b626a': 'ferro', '#9a8463': 'fusta', '#e6dfcd': 'paper',
           '#3a3c3f': 'negre', '#c9ccce': 'esmalt', '#b9bdc0': 'mirall', '#4b4f54': 'casc2', '#61666a': 'cabal_t'}


def mats():
    Ci.mats()
    # la paret de Cabal: els panells de Nimbus, una mica més foscos, amb la humitat que puja del terra i regalims
    g = G('cabal'); x, y, z = g.xyz(); n1, n2 = g.soroll(1.2, 6), g.soroll(6, 8, .7); col = g.mes(g.rampa(n1, .3, .7), '#8f9493', '#9ba09e')
    jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', x, y), 1.5)), .5)), .494, .499)
    jz = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', z, 2.4)), .5)), .49, .497); j = g.op('MAXIMUM', jx, jz)
    col = g.mes(g.op('MULTIPLY', j, .5), col, '#4a4e4d')
    hum = g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', g.soroll(1.3, 6), .8)), 1.4, .2), .7); col = g.mes(hum, col, '#5d6157', 'MULTIPLY')
    reg = g.op('MULTIPLY', g.rampa(g.soroll(1., 5, .6, estira=(7, 7, .25)), .6, .75), .45); col = g.mes(reg, col, '#6a6650')
    M['cabal'] = g.fi(col, .55, g.op('SUBTRACT', g.op('MULTIPLY', n2, .3), j), .003, pols=0, brut=.6)
    g = G('cabal_t'); x, y, z = g.xyz(); n1 = g.soroll(1.1, 6); col = g.mes(g.rampa(n1, .3, .7), '#5f6460', '#6c716c')
    jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', x, 1.2)), .5)), .493, .499); jy = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', y, 1.2)), .5)), .493, .499)
    j = g.op('MAXIMUM', jx, jy); col = g.mes(j, col, '#3e423f')
    bassal = g.rampa(g.soroll(.5, 4), .62, .66); col = g.mes(g.op('MULTIPLY', bassal, .5), col, '#3b403d')
    M['cabal_t'] = g.fi(col, g.rampa(bassal, 0, 1, .5, .08), g.op('SUBTRACT', 0., j), .001, pols=0, brut=.5)
    # el sòcol pintat: el verd gris de la Kessel, rascat i amb òxid a baix (taller i hangar)
    g = G('socol'); x, y, z = g.xyz(); n1, n2 = g.soroll(1.4, 6), g.soroll(9, 8, .7); col = g.mes(g.rampa(n1, .3, .7), '#4d5a52', '#58655c')
    ras = g.rampa(g.soroll(3, 6, .6, estira=(9, 9, .3)), .66, .72); col = g.mes(g.op('MULTIPLY', ras, .8), col, '#8c8c84')
    ox = g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', g.soroll(2, 6), .5)), .5, .05), .8); col = g.mes(ox, col, '#5e4330')
    M['socol'] = g.fi(col, .6, g.op('MULTIPLY', n2, .3), .002, pols=.3, brut=.5)
    g = G('mirall'); M['mirall'] = g.fi(g.mes(.0, '#cfd6da', '#cfd6da'), .05, None, .001, .9, pols=0, brut=0)


L = Sa.llum


def llums():
    for x in (5, 12, 19): L(x, 6, 3.4, 2.2, .3, 190, 'taller'); L(x, 6, 7.0, 2.2, .3, 170, 'taller')      # una filera a cada banda de la biga de la grua: amb una de sola, la biga deixava a les fosques la meitat del sud (1692)
    L(26, 3.2, 1.8, .7, .2, 30, 'serveis')
    for x in (31.5, 36.5): L(x, 3.2, 3.1, 1.2, .22, 65, 'serveis')
    for x in (44, 50, 56): L(x, 3.6, 3.1, 1.4, .25, 85, 'serveis')
    for x in range(64, 90, 6): L(x, 2.8, 5.0, .7, .16, 48, 'canal')
    for x in (98, 110, 122, 134, 146): L(x, 12, 5, 2.4, .35, 650, 'hangar'); L(x, 12, 12, 2.4, .35, 650, 'hangar')


def vesteix():
    Sa.tubs(0, 24, 6, .4, 'taller'); Sa.tubs(28, 40, 3.2, .3, 'serveis'); Sa.tubs(40, 60, 3.6, .3, 'serveis')
    # el canal: un tub gros al llarg de la paret del fons, amb brides, i el sòcol de la passera
    ps = [(60.3, 1.9, .35), (89.7, 1.9, .35)]; tub(ps, .18, 'ferro', on=ATLES['canal']); Sa.brides(ps, .18, 'ferro', 'canal', 3.0)
    b(75, 0, 6.17, 30, .1, .03, 'ferro', bisell=.003, on=ATLES['canal'])
    # l'hangar: les franges de perill a la vora dels molls i el tub del dipòsit, baix, al llarg de la paret del fons
    for x in (98, 110, 122, 134, 146): Sa.franja(x - 4.5, x + 4.5, .155, 12.5, 12.8, 'hangar')
    ps = [(92.4, 3.3, .4), (151.6, 3.3, .4)]; tub(ps, .25, 'ferro', on=ATLES['hangar']); Sa.brides(ps, .25, 'ferro', 'hangar', 4.0)
    for x in (98, 110, 122, 146): passarella(x)


# la passarel·la de cada moll (terminal/sales.ts: PIS, PAS0, PAS1, ESC0, GRAONS, PETJA), davant l'escotilla de la guarda
PIS, PAS0, PAS1, ESC0, GRAONS, PETJA = 1.8, 9.6, 11.0, 9.95, 7, .32


def passarella(x):
    H = ATLES['hangar']; x0, x1 = x - 1.4, x + 1.5; zm = (PAS0 + PAS1) / 2
    # el pis: xapa estriada damunt d'un bastidor de perfils, i quatre peus de tub quadrat amb la placa a terra
    b((x0 + x1) / 2, PIS - .035, zm, x1 - x0, .035, PAS1 - PAS0, 'xapa', bisell=.003, on=H)
    for zz in (PAS0 + .04, PAS1 - .04): b((x0 + x1) / 2, PIS - .16, zz, x1 - x0, .125, .08, 'ferro', bisell=.004, on=H)
    for xx in (x0 + .04, x1 - .04, (x0 + x1) / 2): b(xx, PIS - .16, zm, .08, .125, PAS1 - PAS0, 'ferro', bisell=.004, on=H)
    for px, pz in ((x0 + .06, PAS1 - .06), (x1 - .06, PAS1 - .06), (x0 + .06, PAS0 + .06), (x1 - .06, PAS0 + .06)):
        b(px, .15, pz, .09, PIS - .2, .09, 'ferro', bisell=.006, on=H); b(px, .15, pz, .22, .015, .22, 'ferro', bisell=.003, on=H)
    # les baranes: muntants, el passamà groc i el travesser del mig; el sòcol de planxa a baix
    def barana(a, c, n):
        A, C_ = Vector(a), Vector(c)
        for k in range(n + 1): p = A.lerp(C_, k / n); tub([(p.x, p.y, p.z), (p.x, p.y + 1.0, p.z)], .022, 'ferro', on=H)
        tub([(A.x, A.y + 1.0, A.z), (C_.x, C_.y + 1.0, C_.z)], .028, 'groc', on=H); tub([(A.x, A.y + .5, A.z), (C_.x, C_.y + .5, C_.z)], .018, 'ferro', on=H)
    barana((x0 + .03, PIS, PAS1 - .03), (x1 - .03, PIS, PAS1 - .03), 3); barana((x0 + .03, PIS, PAS0 + .1), (x0 + .03, PIS, PAS1 - .03), 1)
    b((x0 + x1) / 2, PIS, PAS1 - .03, x1 - x0, .1, .01, 'ferro', bisell=.002, on=H)
    # l'escala, cap a +x, i el passamà que baixa
    alt = (PIS - .15) / (GRAONS + 1); Sa.escala((x1 + GRAONS * PETJA, .15, 0), GRAONS, alt, PETJA, ESC0, PAS1, 'hangar')
    barana((x1 + .02, PIS, PAS1 - .03), (x1 + GRAONS * PETJA - .1, .15 + alt, PAS1 - .03), 3)


def perfil(x, y0, y1, z, at, a=.3, f=.28, mat='ferro'):
    """Un pilar en I contra la paret del fons (z): l'ànima i les dues ales, i la placa de peu amb quatre cargols."""
    h = y1 - y0; b(x, y0, z + f / 2, .06, h, f, mat, bisell=.004, on=ATLES[at])
    for s_ in (-1, 1): b(x, y0, z + f - .015 + s_ * (f / 2 - .015) - (f / 2 - .015), a, h, .03, mat, bisell=.004, on=ATLES[at])
    b(x, y0, z + f / 2, a + .16, .03, f + .12, mat, bisell=.004, on=ATLES[at])
    for dx in (-1, 1):
        for dz in (0, 1): Sa.cil(x + dx * (a / 2 + .04), y0 + .03, z + .04 + dz * (f + .02), .018, .03, 'y', 'ferro', at, 8)


def caixa_elec(x, y, z, w, h, at, d=.14):
    """Una caixa de registre amb la tapa i dos cargols; d = fondària des de la paret (z)."""
    b(x, y, z + d / 2, w, h, d, 'armari', bisell=.01, on=ATLES[at]); b(x, y + .03, z + d + .006, w - .06, h - .06, .012, 'armari', bisell=.004, on=ATLES[at])
    for dx in (-1, 1): Sa.cil(x + dx * (w / 2 - .06), y + h - .07, z + d + .012, .012, .012, 'z', 'ferro', at, 8)


def banc(at='taller'):
    """(1596) El banc del taller (BANC a sales.ts, 13..17 × 0.2..1.1): no una caixa de fusta, sinó un banc de mecànic: el taulell gruixut,
    la bancada de ferro amb el prestatge de baix, una calaixera de tres calaixos, el cargol de banc a la punta i quatre coses a sobre."""
    A = ATLES[at]; x0, x1, z0, z1, h = 13.05, 16.95, .25, 1.05, .9; zm = (z0 + z1) / 2
    b((x0 + x1) / 2, h - .07, zm, x1 - x0, .07, z1 - z0, 'fusta', bisell=.008, on=A)                                    # el taulell
    for x in (x0 + .06, x1 - .06):
        for z in (z0 + .06, z1 - .06): b(x, 0, z, .06, h - .07, .06, 'ferro', bisell=.004, on=A)                 # les potes, de tub quadrat
        b(x, .14, zm, .05, .05, z1 - z0 - .1, 'ferro', bisell=.004, on=A)
    for z in (z0 + .06, z1 - .06): b((x0 + x1) / 2, .14, z, x1 - x0 - .1, .05, .05, 'ferro', bisell=.004, on=A); b((x0 + x1) / 2, h - .13, z, x1 - x0 - .1, .06, .04, 'ferro', bisell=.004, on=A)
    b((x0 + x1) / 2, .19, zm, x1 - x0 - .14, .025, z1 - z0 - .1, 'tauler', bisell=.003, on=A)                         # el prestatge de baix
    # la calaixera, sota la punta dreta
    cx0, cx1 = x1 - .75, x1 - .1; b((cx0 + cx1) / 2, .22, zm, cx1 - cx0, h - .3, z1 - z0 - .1, 'ferro', bisell=.006, on=A)
    for k in range(3):
        y = .26 + k * .2; b((cx0 + cx1) / 2, y, z1 - .04, cx1 - cx0 - .06, .17, .015, 'ferro', bisell=.004, on=A)
        b((cx0 + cx1) / 2, y + .11, z1 - .025, .18, .025, .02, 'acer', bisell=.004, on=A)
    # el cargol de banc, a la punta esquerra
    vx = x0 + .25; b(vx, h, z1 - .12, .22, .1, .16, 'groc', bisell=.01, on=A); b(vx, h + .1, z1 - .14, .2, .07, .05, 'ferro', bisell=.006, on=A); b(vx, h + .1, z1 - .02, .2, .07, .05, 'ferro', bisell=.006, on=A)
    C.torn(vx, h + .06, z1 - .03, [(0, 0), (.013, 0), (.013, .22), (0, .22)], 'acer', 10, (0, 0, 1), A); C.torn(vx - .11, h + .06, z1 + .17, [(0, 0), (.009, 0), (.009, .22), (0, .22)], 'acer', 8, (1, 0, 0), A)
    # a sobre: una caixa d'eines, una clau grossa, un rotlle de cable i uns guants
    b(14.6, h, .55, .5, .2, .24, 'vermell', bisell=.012, on=A); b(14.6, h + .2, .55, .52, .025, .26, 'vermell', bisell=.008, on=A); b(14.6, h + .25, .55, .2, .03, .03, 'negre', bisell=.006, on=A)
    b(15.5, h, .85, .45, .02, .05, 'acer', bisell=.004, gir=.4, on=A); C.torn(15.32, h, .78, [(0, 0), (.04, 0), (.04, .025), (0, .025)], 'acer', 12, None, A)
    for k in range(4): C.torn(13.9, h + k * .025, .5, [(.06, 0), (.11, 0), (.11, .022), (.06, .022)], 'negre', 20, None, A)
    b(16.2, h, .45, .18, .02, .12, 'tela', bisell=.01, gir=-.3, on=A)
    # al tauler del fons (13..17, 0.9..2.4): una tira de claus penjades, un serjant i un llum de braç
    for k in range(7): b(13.4 + k * .11, 1.95 - k * .025, .22, .035, .3 + k * .03, .015, 'acer', bisell=.003, on=A)
    b(14.7, 1.4, .23, .05, .5, .03, 'ferro', bisell=.004, on=A); b(14.7, 1.85, .26, .2, .04, .05, 'ferro', bisell=.004, on=A); b(14.7, 1.4, .26, .2, .04, .05, 'ferro', bisell=.004, on=A)
    tub([(16.5, 2.2, .25), (16.5, 2.3, .5), (16.3, 2.0, .7)], .012, 'negre', on=A, rodo=.05); C.torn(16.3, 1.94, .7, [(0, 0), (.08, 0), (.03, .1), (0, .1)], 'groc', 16, None, A)


def taula(x0, x1, z0, z1, d, mestra, at='serveis'):
    """(1630) Una taula d'oficina de la Kessel, de xapa, amb el taulell de fusta: dues calaixeres, el faldó del mig i les potes. `d`: cap on obren els
    calaixos (+1 o -1 en z). `mestra`: la de manteniment (la placa és de three, a 1 cm del faldó)."""
    A = ATLES[at]; h = .8; zm = (z0 + z1) / 2; xm = (x0 + x1) / 2; zf = (z1 if d > 0 else z0) - d * .012; pr = z1 - z0 - .1
    b(xm, h - .035, zm, x1 - x0, .035, z1 - z0, 'fusta', bisell=.008, on=A); b(xm, h - .05, zm, x1 - x0 - .03, .016, z1 - z0 - .03, 'ferro', bisell=.003, on=A)
    amp = .5; mig = zf - d * pr / 2
    for s_ in (-1, 1):
        cx_ = xm + s_ * ((x1 - x0) / 2 - .05 - amp / 2); b(cx_, .1, mig, amp, h - .15, pr, 'armari', bisell=.008, on=A)
        for dx in (-1, 1):
            for z in (mig - pr / 2 + .05, mig + pr / 2 - .05): b(cx_ + dx * (amp / 2 - .04), 0, z, .04, .1, .04, 'ferro', bisell=.003, on=A); b(cx_ + dx * (amp / 2 - .04), 0, z, .06, .012, .06, 'negre', bisell=.003, on=A)
        ys = [(.12, .3), (.43, .145), (.585, .145)] if s_ > 0 else [(.12, .145), (.275, .145), (.43, .145), (.585, .145)]
        for k, (y, hc) in enumerate(ys):                              # els calaixos: el front, el tirador i el portaetiquetes; un, mal tancat
            ob = .05 if (s_ < 0 and k == 2) else 0.; b(cx_, y, zf + d * (.004 + ob / 2), amp - .04, hc, .018 + ob, 'armari', bisell=.004, on=A)
            b(cx_, y + hc * .5, zf + d * (.024 + ob), .13, .014, .022, 'acer', bisell=.004, on=A); b(cx_, y + hc * .5 + .03, zf + d * (.015 + ob), .07, .026, .004, 'paper', bisell=.001, on=A)
        Sa.cil(cx_ + amp / 2 - .06, .7, zf + d * .014, .011, .008, 'z', 'acer', at, 10)                     # el pany
    if mestra: b(xm, .47, zf - d * .008, x1 - x0 - 2 * amp - .1, .28, .02, 'armari', bisell=.004, on=A)      # el faldó, on hi ha la placa
    else: b(xm, .25, zf - d * (pr - .03), x1 - x0 - 2 * amp - .1, .5, .02, 'armari', bisell=.004, on=A); b(xm, .62, zf - d * .01, x1 - x0 - 2 * amp - .1, .13, .02, 'armari', bisell=.004, on=A); b(xm, .68, zf + d * .008, .16, .014, .022, 'acer', bisell=.004, on=A)
    # a sobre: carpetes, un pot amb llapis i una tassa; i a la de manteniment, també una caixa de fusibles
    e = x0 + .32; b(e, h, zm - .08, .24, .03, .32, 'armari', bisell=.003, gir=.15, on=A); b(e + .01, h + .03, zm - .07, .22, .02, .3, 'paper', bisell=.002, gir=.05, on=A); b(e, h + .05, zm - .08, .24, .025, .32, 'vermell', bisell=.003, gir=.22, on=A)
    p = x1 - .3; C.torn(p, h, zm - .18, [(0, 0), (.04, 0), (.04, .1), (.035, .1), (.035, .02), (0, .02)], 'acer', 18, None, A)
    for k in range(4): tub([(p + .01 * math.cos(k * 1.7), h + .02, zm - .18 + .01 * math.sin(k * 1.7)), (p + .035 * math.cos(k * 1.7), h + .17 + .01 * k, zm - .18 + .035 * math.sin(k * 1.7))], .004, ('groc', 'negre', 'vermell', 'fusta')[k], on=A, rodo=.001, n=6)
    C.torn(p - .16, h, zm + .1, [(0, 0), (.034, 0), (.038, .085), (.034, .085), (.03, .012), (0, .012)], 'esmalt', 20, None, A)
    if mestra: b(p - .5, h, zm - .22, .3, .13, .2, 'ferro', bisell=.008, on=A); b(p - .5, h + .13, zm - .22, .31, .02, .21, 'armari', bisell=.005, on=A); b(p - .5, h + .06, zm - .115, .05, .05, .012, 'acer', bisell=.003, on=A)


def piques(at='serveis'):
    """(1630) Les dues piques del lavabo: la peça d'esmalt amb la cubeta enfonsada, els peus de tub, el sifó, i l'aixeta de coll amb dues claus."""
    A = ATLES[at]; W, D, zc, y1, y0 = 1.16, .58, .4, .85, .66; N = 48
    for x in (25, 27):
        bm = bmesh.new()
        def anella(f, y): return [bm.verts.new(P(x + u, y, zc + v)) for u, v in (f(math.tau * k / N) for k in range(N))]
        def rect(e):
            def f(a):
                c, q, n = math.cos(a), math.sin(a), 9.                                # un rectangle de cantells rodons (superel·lipse)
                r = (abs(c) ** n + abs(q) ** n) ** (-1 / n); return (W / 2 - e) * c * r, (D / 2 - e) * q * r
            return f
        oval = lambda e: lambda a: (e * .36 * math.cos(a), .03 + e * .19 * math.sin(a))
        fs = [anella(rect(.03), y0), anella(rect(0), y0 + .04), anella(rect(0), y1 - .012), anella(rect(.004), y1 - .003), anella(rect(.014), y1), anella(rect(.03), y1 - .004), anella(oval(1.06), y1 - .006), anella(oval(1.), y1 - .012), anella(oval(.95), y1 - .04), anella(oval(.86), y1 - .1), anella(oval(.66), y1 - .14), anella(oval(.3), y1 - .152), anella(lambda a: (.03 * math.cos(a), .03 + .03 * math.sin(a)), y1 - .155)]
        for p, q in zip(fs, fs[1:]):
            for k in range(N): bm.faces.new((p[k], p[(k + 1) % N], q[(k + 1) % N], q[k]))
        bm.faces.new(fs[-1]); bm.faces.new(fs[0][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        for f in bm.faces: f.smooth = True
        S_ = C.obj('pica', bm, 'esmalt', on=A)
        zd = zc + .03; C.torn(x, y1 - .156, zd, [(.03, 0), (.03, .004), (.02, .005), (.018, .002), (0, .002)], 'acer', 20, None, A); C.torn(x, y1 - .154, zd, [(0, 0), (.017, 0), (.017, .001), (0, .001)], 'negre', 16, None, A)
        # l'aixeta: la base, el coll de cigne i les dues claus en creu
        C.torn(x, y1 - .004, .185, [(0, 0), (.034, 0), (.034, .012), (.02, .02), (.018, .05), (0, .05)], 'acer', 20, None, A)
        tub([(x, y1 + .03, .185), (x, y1 + .24, .185), (x, y1 + .24, .36), (x, y1 + .17, .36)], .012, 'acer', on=A, rodo=.07); C.torn(x, y1 + .155, .36, [(0, 0), (.015, 0), (.015, .025), (0, .025)], 'acer', 16, None, A)
        for s_, m in ((-1, 'vermell'), (1, 'bomba')):
            u = x + s_ * .12; C.torn(u, y1 - .004, .185, [(0, 0), (.026, 0), (.026, .01), (.013, .018), (.013, .05), (0, .05)], 'acer', 18, None, A)
            for g in (.4, .4 + math.pi / 2): b(u, y1 + .046, .185, .075, .013, .013, 'acer', bisell=.004, gir=g, on=A)
            C.torn(u, y1 + .058, .185, [(0, 0), (.011, 0), (.009, .004), (0, .004)], m, 12, None, A)
        # els peus, la barra de la tovallola, el sifó i les dues claus de pas a la paret
        for s_ in (-1, 1):
            for z in (.15, .63): tub([(x + s_ * .5, 0, z), (x + s_ * .5, y0 + .02, z)], .018, 'ferro', on=A, rodo=.001); C.torn(x + s_ * .5, 0, z, [(0, 0), (.034, 0), (.034, .008), (0, .012)], 'ferro', 14, None, A)
            tub([(x + s_ * .5, .22, .15), (x + s_ * .5, .22, .63)], .012, 'ferro', on=A, rodo=.001)
            tub([(x + s_ * .12, y0 + .01, .2), (x + s_ * .12, .45, .2), (x + s_ * .12, .42, .06)], .008, 'acer', on=A, rodo=.04, n=10); C.torn(x + s_ * .12, .42, .06, [(0, 0), (.022, 0), (.022, .02), (.012, .024), (0, .05)], 'acer', 12, (0, 0, 1), A)
        tub([(x - .5, .22, .15), (x + .5, .22, .15)], .012, 'ferro', on=A, rodo=.001); tub([(x - .5, .56, .63), (x + .5, .56, .63)], .011, 'acer', on=A, rodo=.001)
        tub([(x, y0 + .01, zd), (x, .44, zd), (x, .44, zd - .12), (x, .54, zd - .12), (x, .54, .06)], .02, 'acer', on=A, rodo=.05); C.torn(x, .54, .06, [(0, 0), (.04, 0), (.04, .006), (.022, .012), (0, .012)], 'acer', 18, (0, 0, 1), A)
    b(26.72, .29, .652, .3, .28, .018, 'tela', bisell=.006, on=A, sacs=.004); b(26.72, .4, .608, .3, .17, .016, 'tela', bisell=.006, on=A, sacs=.004)      # la tovallola
    b(25.4, .846, .27, .09, .025, .055, 'paper', bisell=.01, gir=.3, on=A)                                          # la pastilla de sabó


def roda_groga(at='taller'):
    """(1596) La roda groga de la vàlvula del dipòsit (terminal/sales.ts, 20.5, 1.75, 1.0; les dues potes i la base ja són caixes): la llanta, vuit
    radis, la boixa amb l'eix, la travessa entre les potes amb el coixinet, i els agafadors."""
    A = ATLES[at]; cx_, cy, cz, r = 20.5, 1.75, 1.0, 1.36
    tub([(cx_ + math.cos(k * math.tau / 56) * r, cy + math.sin(k * math.tau / 56) * r, cz) for k in range(57)], .1, 'groc', on=A, rodo=.001, n=12)
    for k in range(8): a = k * math.tau / 8; tub([(cx_ + math.cos(a) * .16, cy + math.sin(a) * .16, cz), (cx_ + math.cos(a) * (r - .06), cy + math.sin(a) * (r - .06), cz)], .045, 'groc', on=A, rodo=.001, n=10)
    C.torn(cx_, cy, cz - .14, [(0, 0), (.2, 0), (.22, .04), (.22, .24), (.2, .28), (0, .28)], 'groc', 24, (0, 0, 1), A)
    C.torn(cx_, cy, cz - .1, [(0, 0), (.07, 0), (.07, .36), (0, .36)], 'acer', 16, (0, 0, 1), A)
    for k in range(6): a = k * math.tau / 6; C.torn(cx_ + math.cos(a) * .15, cy + math.sin(a) * .15, cz + .14, [(0, 0), (.022, 0), (.022, .03), (0, .03)], 'acer', 6, (0, 0, 1), A)
    b(cx_, cy - .1, cz - .32, 2.4, .2, .14, 'ferro', bisell=.01, on=A)                                                 # la travessa de pota a pota, darrere la roda
    for x in (19.25, 21.75): b(x, cy - .16, cz - .32, .2, .32, .2, 'ferro', bisell=.01, on=A)
    C.torn(cx_, cy, cz - .42, [(0, 0), (.16, 0), (.16, .12), (.1, .16), (0, .16)], 'ferro', 20, (0, 0, 1), A)          # el coixinet, i l'eix fins a la boixa
    for k in range(3): a = .3 + k * .5; C.torn(cx_ + math.cos(a) * r, cy + math.sin(a) * r, cz + .08, [(0, 0), (.03, 0), (.035, .16), (.025, .2), (0, .2)], 'negre', 10, (0, 0, 1), A)   # els agafadors


PILARS_SUD, PORTAL, ARMARIS = (.3, 12.4, 18.4, 23.7), (2.4, 10.4), (13.6, 17.2)      # com a terminal/sales.ts, que hi posa el que topa


def taller_sud(at='taller'):
    """(1692) La paret del sud del taller (z = 9), que la càmera fixa no ensenyava: el portal per on entren les llançadores, amb la persiana de lames, els seus
    muntants i el tambor; els pilars, el sòcol, la junta i la biga com a l'altra banda; una filera d'armaris i les caixes de registre."""
    A, F = ATLES[at], 9.; p0, p1 = PORTAL; pm, pw = (p0 + p1) / 2, p1 - p0
    for x in PILARS_SUD:
        b(x, 0, F - .14, .06, 6, .28, 'ferro', bisell=.004, on=A)
        for z in (F - .015, F - .265): b(x, 0, z, .3, 6, .03, 'ferro', bisell=.004, on=A)
        b(x, 0, F - .14, .46, .03, .4, 'ferro', bisell=.004, on=A); b(x, 0, F - .283, .34, 1.0, .006, 'franja', bisell=0, on=A)
    b(12, 5.2, F - .14, 24, .32, .28, 'ferro', bisell=.006, on=A)
    for x0, x1 in ((.5, p0 - .3), (p1 + .3, ARMARIS[0] - .05), (ARMARIS[1] + .05, 23.5)):
        b((x0 + x1) / 2, 0, F - .012, x1 - x0, 1.15, .024, 'socol', bisell=.002, on=A); b((x0 + x1) / 2, 1.15, F - .03, x1 - x0, .05, .06, 'ferro', bisell=.004, on=A)
    b((p1 + .3 + 23.7) / 2, 2.95, F - .02, 23.4 - p1, .08, .04, 'ferro', bisell=.003, on=A)
    # el portal: lames, la planxa de baix amb la goma, els muntants amb la franja i el tambor
    n = 15; h = 4.2 / n
    for k in range(n): b(pm, .3 + k * h, F - .05, pw, h - .012, .06, 'xapa', bisell=.014, on=A)
    b(pm, .04, F - .06, pw, .26, .1, 'ferro', bisell=.008, on=A); b(pm, 0, F - .06, pw, .05, .08, 'goma', bisell=.008, on=A)
    for x in (pm - 1.2, pm + 1.2): tub([(x - .14, .2, F - .11), (x - .14, .2, F - .17), (x + .14, .2, F - .17), (x + .14, .2, F - .11)], .014, 'acer', on=A, rodo=.03)
    for x in (p0 - .12, p1 + .12):
        b(x, 0, F - .11, .24, 4.6, .22, 'ferro', bisell=.008, on=A); b(x, .02, F - .223, .2, 1.6, .006, 'franja', bisell=0, on=A)
    b(pm, 4.5, F - .19, pw + .5, .56, .38, 'ferro', bisell=.02, on=A); b(pm, 4.56, F - .385, pw + .3, .4, .012, 'cabal', bisell=.004, on=A)
    Sa.franja(p0, p1, .002, F - .95, F - .5, at)
    # el quadre del portal, amb els dos polsadors, i el tub fins al tambor
    caixa = lambda x, y, w, hh: (b(x, y, F - .07, w, hh, .14, 'armari', bisell=.01, on=A), b(x, y + .03, F - .146, w - .06, hh - .06, .012, 'armari', bisell=.004, on=A))
    caixa(11.3, 1.3, .32, .44); Sa.cil(11.3, 1.6, F - .165, .035, .03, 'z', 'groc', at, 18); Sa.cil(11.3, 1.46, F - .165, .035, .03, 'z', 'vermell', at, 18)
    tub([(11.3, 1.74, F - .07), (11.3, 4.75, F - .07), (p1 + .25, 4.75, F - .07)], .022, 'ferro', on=A, rodo=.06)
    # els armaris de la roba: quatre, amb la reixeta, el tirador i l'etiqueta
    w = (ARMARIS[1] - ARMARIS[0]) / 4
    b((ARMARIS[0] + ARMARIS[1]) / 2, 0, F - .24, ARMARIS[1] - ARMARIS[0], .1, .4, 'negre', bisell=.004, on=A)
    for k in range(4):
        x = ARMARIS[0] + (k + .5) * w; b(x, .1, F - .25, w - .006, 1.85, .5, 'armari', bisell=.008, on=A); b(x, .14, F - .507, w - .05, 1.77, .016, 'armari', bisell=.005, on=A)
        for j in range(4): b(x, 1.62 + j * .05, F - .518, w * .45, .014, .008, 'negre', bisell=.002, on=A)
        b(x + w * .36, .95, F - .53, .02, .16, .03, 'acer', bisell=.005, on=A); b(x, 1.45, F - .517, .16, .07, .005, 'paper', bisell=0, on=A)
    # dues caixes de registre i una canonada d'aire amb les seves brides, cap a la porta dels serveis
    for x, hh in ((19.9, .5), (22.2, .6)): caixa(x, 1.5, .45, hh); tub([(x, 1.5 + hh, F - .07), (x, 3.62, F - .07)], .022, 'ferro', on=A)
    ps = [(p1 + .6, 3.7, F - .18), (23.6, 3.7, F - .18)]; tub([(p1 + .6, 3.7, F + .02), *ps], .07, 'bomba', on=A, rodo=.1); Sa.brides([(p1 + .9, 3.7, F - .18), ps[1]], .07, 'ferro', at, 3.0)


def parets():
    # ---- el taller (0..24 × 6 m): pilars en I, la biga de coronació, un sòcol pintat amb el seu passamà, una safata de cables,
    #      caixes de registre amb els tubs de baixada, un tauler d'eines i les lletres de plantilla ----
    at = 'taller'; Z = 0.
    for x in (.3, 7.4, 11.4, 18.4, 23.7): perfil(x, 0, 6, Z, at)
    b(12, 5.2, .14, 24, .32, .28, 'ferro', bisell=.006, on=ATLES[at])                                             # la biga de coronació
    for x0, x1 in ((.5, 13), (17, 19.0), (22, 23.5)):                                                            # el sòcol, on no hi ha el banc ni la roda
        b((x0 + x1) / 2, 0, .012, x1 - x0, 1.15, .024, 'socol', bisell=.002, on=ATLES[at]); b((x0 + x1) / 2, 1.15, .03, x1 - x0, .05, .06, 'ferro', bisell=.004, on=ATLES[at])
    b(12, 2.95, .02, 23.4, .08, .04, 'ferro', bisell=.003, on=ATLES[at])                                         # la junta de xapa a mitja alçada
    b(12, 4.55, .16, 23.4, .02, .3, 'ferro', bisell=.004, on=ATLES[at]); b(12, 4.55, .3, 23.4, .08, .015, 'ferro', bisell=.003, on=ATLES[at])  # la safata
    for k, dz in enumerate((.08, .14, .2)): tub([(.5, 4.59 + .006 * k, dz), (23.5, 4.59 + .006 * k, dz)], .02, 'negre', on=ATLES[at])
    for x in range(1, 24, 2): b(x, 4.45, .16, .03, .55, .03, 'ferro', bisell=.003, on=ATLES[at])
    for x, y, w, h in ((9.4, 1.4, .5, .6), (12.9, 1.6, .3, .35), (17.8, 1.5, .4, .5), (22.6, 1.4, .45, .55)):    # caixes de registre i el seu tub fins a la safata
        caixa_elec(x, y, Z, w, h, at); tub([(x, y + h, .07), (x, 4.5, .07), (x, 4.55, .12)], .022, 'ferro', on=ATLES[at], rodo=.05)
    b(9.4, 2.4, .02, 2.6, 1.3, .03, 'fusta', bisell=.004, on=ATLES[at])                                          # el tauler d'eines: claus, un arc i una maça
    for k, (dx, h) in enumerate(((-1.0, .32), (-.8, .36), (-.6, .4), (-.4, .44), (-.2, .48))): b(9.4 + dx, 2.4 + 1.0 - h, .05, .04, h, .02, 'ferro', bisell=.003, on=ATLES[at])
    b(9.75, 2.75, .05, .5, .04, .02, 'ferro', bisell=.002, on=ATLES[at]); b(9.75, 2.79, .05, .04, .5, .02, 'ferro', bisell=.002, on=ATLES[at])
    b(10.3, 2.6, .06, .07, .7, .04, 'fusta', bisell=.004, on=ATLES[at]); b(10.3, 3.2, .06, .26, .14, .12, 'ferro', bisell=.01, on=ATLES[at])
    Sa.retol(txt('cabalTaller'), 14.9, 3.5, Z, .75, True, at)
    for x in (.3, 7.4, 11.4, 18.4, 23.7): b(x, 0, .283, .34, 1.0, .006, 'franja', bisell=0, on=ATLES[at])
    # la paret de l'esquerra (x = 0): un pilar més i un armari de mànega contra incendis, prim
    b(.04, 1.3, 7.2, .08, .9, .7, 'vermell', bisell=.01, on=ATLES[at]); Sa.cil(.08, 1.75, 7.2, .25, .05, 'x', 'ferro', at, 24)

    taller_sud()

    # ---- l'hangar (92..152 × 12 m): sòcol de formigó, pilars grossos entre els molls amb mènsules i la biga del pont grua,
    #      xapa grecada amb correges, el número de cada moll pintat gros, els baixants del dipòsit i finestrons de ventilació ----
    at = 'hangar'
    b(122, 0, .1, 60, 1.6, .2, 'mur', bisell=.01, on=ATLES[at]); b(122, 1.6, .2, 60, .06, .06, 'ferro', bisell=.003, on=ATLES[at])
    for k in range(int((151.6 - 92.4) / .6)):                                                                    # la grecada: una costella cada 60 cm
        x = 92.6 + k * .6; b(x, 1.66, .03, .14, 9.9, .06, 'cabal', bisell=.02, on=ATLES[at])
    for y in (4.2, 7.4): b(122, y, .1, 59.2, .16, .08, 'ferro', bisell=.004, on=ATLES[at])                         # correges
    for x in (92.6, 104, 116, 128, 140, 151.4):
        perfil(x, 0, 12, 0, at, a=.5, f=.45)
        b(x, 9.4, .55, .44, .5, .3, 'ferro', bisell=.006, on=ATLES[at])                                          # la mènsula
        b(x, 0, .453, .5, 1.2, .006, 'franja', bisell=0, on=ATLES[at])                                             # la franja de perill al peu
    b(122, 9.9, .55, 59, .55, .3, 'ferro', bisell=.008, on=ATLES[at]); b(122, 10.45, .55, 59, .04, .1, 'ferro', bisell=.003, on=ATLES[at])  # la biga del pont grua i el carril
    for i, x in enumerate((98, 110, 122, 134, 146)):
        Sa.retol(str(i + 2), x, 8.25, .09, 4.2, True, at)                                                         # el número del moll, pintat gros: del 2 al 6 (1783)
        ps = [(x + 3.3, 3.3, .45), (x + 3.3, 1.9, .45), (x + 3.3, 1.75, .7)]; tub(ps, .1, 'bomba', on=ATLES[at], rodo=.2)    # el baixant del dipòsit
        b(x + 3.3, 1.2, .5, .55, .55, .3, 'armari', bisell=.01, on=ATLES[at]); Sa.anell(x + 3.3, 1.48, .66, .13, 'z', 'vermell', at)   # la clau de pas
        caixa_elec(x - 3.4, 1.9, .2, .6, .8, at); tub([(x - 3.4, 2.7, .3), (x - 3.4, 2.85, .09), (x - 3.4, 10.9, .09)], .03, 'ferro', on=ATLES[at])
        for dx in (-1.6, 1.6): b(x + dx, 10.9, .06, 1.6, .7, .1, 'ferro', bisell=.006, on=ATLES[at])               # els finestrons de ventilació
    for x in (98, 110, 122, 134, 146):
        for dx in (-1.6, 1.6):
            for k in range(5): b(x + dx, 10.96 + k * .12, .12, 1.5, .03, .08, 'xapa', bisell=.002, tomba=.5, on=ATLES[at])
    Sa.retol(txt('kesselCabal'), 122, .8, .2, 1.0, True, at)


def main():
    mats(); Sa.caixes(); llums(); vesteix(); parets(); banc(); taula(49.6, 52, .3, 1.2, 1, True); taula(43, 45.4, 4.6, 5.6, -1, False); piques(); roda_groga(); Sa.neteja()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in C.ARGS: return imatges()
    if '--nomes' in C.ARGS: Sa.NOMES = C.ARGS[C.ARGS.index('--nomes') + 1].split(',')      # només aquests atles es couen (com cisterna.py)
    Sa.cou()


def imatges():
    C.cycles(32 if C.RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    S.render.resolution_x, S.render.resolution_y = (640, 360) if C.RAPID else (1280, 720)
    VISTES = {'taller': ((14, 4.6, 8.6), (12, 1.3, 0), 64), 'tallersud': ((13, 2.2, 1.6), (11, 1.9, 9), 70), 'banc': ((17.3, 2.7, 5.6), (17.3, 1.1, .6), 62), 'passadis': ((33, 2.75, 5.85), (33, 1, 0), 64), 'comptadors': ((50, 3.1, 5.85), (50, 1, 0), 64),
              'taula': ((52.2, 1.7, 3.3), (50.6, .5, .7), 44), 'taula2': ((46.1, 1.6, 2.7), (44.1, .5, 5), 44), 'pica': ((25.8, 1.55, 1.9), (25.1, .65, .35), 46),
              'canal': ((75, 2.5, 5.9), (74, .4, 2), 66), 'hangar': ((122, 3.4, 15.6), (122, 3.2, 7), 68), 'moll3': ((127.5, 2.4, 15.2), (122.5, 1.6, 10.2), 58)}
    for nom, (a, q, f) in VISTES.items():
        if '--nomes' in C.ARGS and nom not in C.ARGS[C.ARGS.index('--nomes') + 1].split(','): continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(C.ARGS[C.ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main()
