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
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sales as Sa
import cisterna as Ci
import cuina as C
from cuina import G, M, P, S, b, tub

AQUI = os.path.dirname(os.path.abspath(__file__))
Sa.OUT = os.path.join(AQUI, '..', 'public', 'terminal')
Sa.CAIXES = json.load(open(os.path.join(AQUI, 'terminal.json')))
Sa.ATLES = ATLES = {'taller': [], 'serveis': [], 'canal': [], 'hangar': []}
Sa.MIDES = {'taller': 4096, 'serveis': 4096, 'canal': 2048, 'hangar': 4096}
Sa.MODEL = {'#5c6167', '#9a8465'}      # les passarel·les dels molls (PASSARELLA a sales.ts) i el banc del taller (BANC): no són caixes, les fan passarella() i banc()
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
    for x in (5, 12, 19): L(x, 6, 4.5, 2.2, .3, 220, 'taller')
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
    Sa.retol('CABAL · TALLER 2', 14.9, 3.5, Z, .75, True, at)
    for x in (.3, 7.4, 11.4, 18.4, 23.7): b(x, 0, .283, .34, 1.0, .006, 'franja', bisell=0, on=ATLES[at])
    # la paret de l'esquerra (x = 0): un pilar més i un armari de mànega contra incendis, prim
    b(.04, 1.3, 7.2, .08, .9, .7, 'vermell', bisell=.01, on=ATLES[at]); Sa.cil(.08, 1.75, 7.2, .25, .05, 'x', 'ferro', at, 24)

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
        Sa.retol(str(i + 1), x, 8.25, .09, 4.2, True, at)                                                         # el número del moll, pintat gros
        ps = [(x + 3.3, 3.3, .45), (x + 3.3, 1.9, .45), (x + 3.3, 1.75, .7)]; tub(ps, .1, 'bomba', on=ATLES[at], rodo=.2)    # el baixant del dipòsit
        b(x + 3.3, 1.2, .5, .55, .55, .3, 'armari', bisell=.01, on=ATLES[at]); Sa.anell(x + 3.3, 1.48, .66, .13, 'z', 'vermell', at)   # la clau de pas
        caixa_elec(x - 3.4, 1.9, .2, .6, .8, at); tub([(x - 3.4, 2.7, .3), (x - 3.4, 2.85, .09), (x - 3.4, 10.9, .09)], .03, 'ferro', on=ATLES[at])
        for dx in (-1.6, 1.6): b(x + dx, 10.9, .06, 1.6, .7, .1, 'ferro', bisell=.006, on=ATLES[at])               # els finestrons de ventilació
    for x in (98, 110, 122, 134, 146):
        for dx in (-1.6, 1.6):
            for k in range(5): b(x + dx, 10.96 + k * .12, .12, 1.5, .03, .08, 'xapa', bisell=.002, tomba=.5, on=ATLES[at])
    Sa.retol('KESSEL S.A. · CABAL', 122, .8, .2, 1.0, True, at)


def main():
    mats(); Sa.caixes(); llums(); vesteix(); parets(); banc(); roda_groga(); Sa.neteja()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in C.ARGS: return imatges()
    if '--nomes' in C.ARGS: Sa.NOMES = C.ARGS[C.ARGS.index('--nomes') + 1].split(',')      # només aquests atles es couen (com cisterna.py)
    Sa.cou()


def imatges():
    C.cycles(32 if C.RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    S.render.resolution_x, S.render.resolution_y = (640, 360) if C.RAPID else (1280, 720)
    VISTES = {'taller': ((14, 4.6, 8.6), (12, 1.3, 0), 64), 'banc': ((17.3, 2.7, 5.6), (17.3, 1.1, .6), 62), 'passadis': ((33, 2.75, 5.85), (33, 1, 0), 64), 'comptadors': ((50, 3.1, 5.85), (50, 1, 0), 64),
              'canal': ((75, 2.5, 5.9), (74, .4, 2), 66), 'hangar': ((122, 3.4, 15.6), (122, 3.2, 7), 68), 'moll3': ((127.5, 2.4, 15.2), (122.5, 1.6, 10.2), 58)}
    for nom, (a, q, f) in VISTES.items():
        if '--nomes' in C.ARGS and nom not in C.ARGS[C.ARGS.index('--nomes') + 1].split(','): continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(C.ARGS[C.ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


main()
