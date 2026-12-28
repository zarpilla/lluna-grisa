"""
La part 2, la cisterna (src/gris/cisterna/sales.ts), amb l'acabat definitiu: les mateixes caixes fixes que el joc (cisterna.json), amb materials
de debò, els llums de cada sala i la llum d'aquests llums cuita. Fa servir tot el que fa sales.py (la presa): aquí només hi ha els materials, els
llums i el que vesteix les sales de la cisterna.

    blender -b -P models/cisterna.py [-- --rapid]                      public/cisterna: sales.glb, les textures i llum.json
    blender -b -P models/cisterna.py -- --render carpeta [--rapid]     imatges de control amb Cycles

Per refer cisterna.json (si canvien les caixes de cisterna/sales.ts): `npx tsx models/caixes-cisterna.mts`, sense navegador.
Quatre atles: la Cantimplora (verds i fusta, de la Confraria), la mànega (lona i costelles), Nimbus (grisos nets i blanc, de la Kessel) i el seu hangar.
"""
import math, os, sys, json
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sales as Sa
import peces_cisterna as MC
import cuina as C
from cuina import G, M, P, S, b, tub

AQUI = os.path.dirname(os.path.abspath(__file__))
Sa.OUT = os.path.join(AQUI, '..', 'public', 'cisterna')
Sa.CAIXES = json.load(open(os.path.join(AQUI, 'cisterna.json')))
# (1595) la taula i l'aparell de la ràdio, el rellotge del soroll, la caixa i la consola de la cabina, el manòmetre de les màquines i el banc de
# l'adaptador: ara són models (peces_cisterna.py), no caixes
FETES = [(-41.2, 0, .625), (-41.2, .85, .2), (-43.55, 0, 1.8), (-39.9, 1.08, .345), (-35.5, 0, .6), (-2, 1.4, .06), (120.5, 0, .7), (166.5, 0, .185)]
Sa.CAIXES = [c for c in Sa.CAIXES if not any(abs(c[0] - x) < .01 and abs(c[1] - y) < .01 and abs(c[2] - z) < .01 for x, y, z in FETES)]
Sa.ATLES = ATLES = {'cantimplora': [], 'manega': [], 'nimbus': [], 'hangar': []}
Sa.MIDES = {'cantimplora': 4096, 'manega': 2048, 'nimbus': 4096, 'hangar': 4096}
Sa.MODEL = set()
Sa.graó = lambda *a: False
Sa.atles_de = lambda x, y, z, grup: 'cantimplora' if x < 5 else 'manega' if x < 76 else 'hangar' if 133.9 < x < 172 else 'nimbus'
Sa.TONS = {
    # la Cantimplora
    '#7d8a78': 'nau', '#5f6a5c': 'xapa_v', '#8f9a88': 'nau_s', '#9a8463': 'fusta', '#5b626a': 'ferro', '#7a8590': 'contenidor', '#86929c': 'contenidor2',
    '#23211e': 'negre', '#e6dfcd': 'paper',
    # la mànega
    '#6e6a5e': 'lona', '#5e5a50': 'lona', '#8d8673': 'costella',
    # Nimbus
    '#a4a8ac': 'nimbus', '#7c8085': 'nimbus_t', '#c9ccce': 'nimbus_s', '#8d9297': 'tela', '#9aa0a5': 'tela2', '#6c7278': 'ferro', '#6d6a62': 'ferro',
    '#5e6368': 'armari', '#3a3c3f': 'negre', '#2a2c2e': 'negre', '#b9bdc0': 'casc', '#a9adb0': 'casc', '#8f9396': 'casc2', '#9c9a92': 'casc3', '#8e8c85': 'casc3',
    '#55585b': 'ferro', '#3e4042': 'xapa',
}

# l'hangar (src/gris/cisterna/sales.ts: HANGAR_X, HANGAR_ALT, HANGAR i NAUS): on acaba, el sostre, el fons i les tres naus (x, z, gir)
HX, HA, HZ = 171, 9, 18
NAUS = [(144.5, 5.5, math.pi - .7), (155, 5.5, math.pi - .7), (165.5, 3.4, 0)]


def mats():
    Sa.mats()
    def pintat(nom, a, b_, rov, gasta='#6f4a32', q=.6, rug=.55, met=0., pols=.6, brut=.55, panells=None):
        """Xapa pintada; amb `panells` (ample, alt), les juntes dels panells (sense reblons: pintats, de prop sortien borrosos, 1703)."""
        g = G(nom); x, y, z = g.xyz(); n1, n2 = g.soroll(1.2, 6), g.soroll(6, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        alt = g.op('MULTIPLY', n2, .3)
        if panells:
            pw, ph = panells
            jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', x, y), pw)), .5)), .494, .499)
            jz = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', z, ph)), .5)), .49, .497)
            j = g.op('MAXIMUM', jx, jz); col = g.mes(g.op('MULTIPLY', j, .55), col, '#2c2f2c')
            alt = g.op('SUBTRACT', alt, j)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.03), .35)), .7, .78); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('ADD', alt, g.op('MULTIPLY', ro, n2)), .004, met, gasta=gasta, quantgasta=.7, pols=pols, brut=brut)
    # la Cantimplora: un vaixell vell de la Confraria, verd de vaixell, pelat i repintat
    pintat('nau', '#5e6e5d', '#6d7e6a', '#6a4128', q=.5, panells=(1.25, 1.07))
    pintat('nau_s', '#8f9a88', '#a3ad9b', '#7a6a4c', q=.2, gasta=None, panells=(1.25, 9.))
    pintat('contenidor', '#5b6a78', '#68788a', '#6a4128', q=.55, panells=(.3, 9.)); pintat('contenidor2', '#6e7f8c', '#7d8e9a', '#6a4128', q=.55, panells=(.3, 9.))
    # el terra de la Cantimplora: xapa estriada pintada de verd fosc, gastada al pas (sense les taques grosses de la xapa de la presa)
    g = G('xapa_v'); x, y, z = g.xyz(); r1 = g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 95.)); r2 = g.op('SINE', g.op('MULTIPLY', g.op('SUBTRACT', x, y), 95.))
    bump = g.op('MULTIPLY', g.rampa(r1, .55, .9), g.rampa(r2, .55, .9)); n = g.soroll(6, 8, .7); col = g.mes(g.rampa(n, .3, .7), '#48514b', '#4d5750')
    gast = g.rampa(g.op('ADD', g.op('MULTIPLY', bump, .35), g.soroll(9, 9, .75)), .62, .8); col = g.mes(g.op('MULTIPLY', gast, .4), col, '#74766e')      # (1707) gastat a les puntes de l'estriat, i no a taques: semblava roba de camuflatge
    col = g.mes(g.op('MULTIPLY', bump, .3), col, '#7d8079'); M['xapa_v'] = g.fi(col, .55, bump, .0015, .3, pols=.05, brut=.15)
    # la mànega: lona encerada sobre costelles, molla a baix
    g = G('lona'); x, y, z = g.xyz(); n1, n2 = g.soroll(.8, 6), g.soroll(9, 6, .7)
    tr = g.op('MULTIPLY', g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 260.)), g.op('SINE', g.op('MULTIPLY', z, 260.)))
    col = g.mes(g.rampa(n1, .3, .7), '#4f4b41', '#625d50'); col = g.mes(g.op('MULTIPLY', g.rampa(tr, .4, .9), .12), col, '#3a372f')
    mo = g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', g.soroll(1.4, 5), .5)), .75, .1), .8); col = g.mes(mo, col, '#2b2a24')
    M['lona'] = g.fi(col, g.rampa(mo, 0, 1, .75, .25), g.op('ADD', g.op('MULTIPLY', n2, .4), g.op('MULTIPLY', tr, .2)), .002, brut=.7, pols=.15)
    pintat('costella', '#8a6a3c', '#9a7a48', '#4a3020', q=.6, rug=.5, met=.2)
    # Nimbus: la Kessel, panells nets, grisos freds i blanc, sense pols
    pintat('nimbus', '#a2a7ab', '#acb1b5', '#7e8388', gasta=None, q=.08, rug=.4, pols=0, brut=.35, panells=(1.5, 2.4))
    pintat('nimbus_s', '#c3c7ca', '#ccd0d2', '#9a9ea2', gasta=None, q=.05, rug=.5, pols=0, brut=.25, panells=(.6, .6))
    g = G('nimbus_t'); x, y, z = g.xyz(); n1 = g.soroll(1.1, 6); col = g.mes(g.rampa(n1, .3, .7), '#6e7378', '#7a7f84')
    jx = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', x, 1.2)), .5)), .493, .499); jy = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', y, 1.2)), .5)), .493, .499)
    j = g.op('MAXIMUM', jx, jy); col = g.mes(j, col, '#4a4e52'); M['nimbus_t'] = g.fi(col, .35, g.op('SUBTRACT', 0., j), .001, pols=0, brut=.3)
    pintat('tela', '#7b8389', '#8a9298', '#5a6066', gasta=None, q=.1, rug=.9, pols=0); pintat('tela2', '#8e969c', '#9aa2a8', '#5a6066', gasta=None, q=.1, rug=.9, pols=0)
    pintat('casc', '#b2b6b9', '#c2c6c8', '#6a5a4a', gasta='#8a9096', q=.25, rug=.45, met=.1, pols=.1, panells=(1.4, .9))
    pintat('casc2', '#868a8e', '#94989c', '#6a5a4a', q=.25, rug=.45, met=.1, pols=.1)
    pintat('casc3', '#94928a', '#a29f96', '#6a4128', q=.6, rug=.55, met=.1, pols=.3, panells=(1.4, .9))      # la 6: vella
    pintat('grua', '#b07f22', '#c69234', '#5a3a22', q=.5, rug=.5, met=.1, pols=.3); pintat('biga_h', '#5a6066', '#666c72', '#4a3a2e', gasta=None, q=.2, rug=.55, pols=.2)


L = Sa.llum


def llums():
    # la Cantimplora (sostre a 3,2; el passadís, a 2,4)
    for x in (-41.5, -35.5): L(x, 3.2, 2.4, 1.0, .22, 85, 'cantimplora')
    L(-29, 2.4, 3, .6, .2, 35, 'cantimplora')
    for x in (-25.1, -20.6, -16.1, -11.6): L(x, 3.2, 4.6, 1.2, .22, 80, 'cantimplora')      # (1692) sobre el pas: a 3,1 quedaven darrere les portes dels contenidors, que eren negres
    for x in (-7, -2.5): L(x, 3.2, 3, 1.2, .22, 95, 'cantimplora')
    # la mànega: un llum petit, i esmorteït, a cada cambra
    for i in range(10): L(10 + 3 + i * 6, 2.05, 3.5, .5, .14, 34, 'manega')
    # Nimbus: molta llum i igual a tot arreu, la de la Kessel
    for x in (83, 87.5, 93, 96.5, 100, 105, 109.5, 115, 119.5, 125, 129, 132.5): L(x, 3.2, 3.1, 1.4, .25, 75, 'nimbus')
    # l'hangar, al contrari: quatre llums al fons de tot, que no arriben, i un focus a sobre de cada cosa que importa
    for x in (140, 149.5, 159, 168.5): L(x, HA - .45, 13.5, 2.2, .3, 230, 'hangar')
    for x, z, _ in NAUS: focus(x, z, 4600)
    focus(137, 3.4, 1700); focus(166.5, 1.2, 1100); focus(167.5, 11.5, 3400)
    L(202, 2.4, 1.5, .8, .2, 22, 'nimbus')
    # la cabina de la 6: la claror de la finestra (a fora, el dia gris), que el joc fa amb un llum de three (cisterna/peces.ts, `fora`)
    l = bpy.data.lights.new('fin6', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 3.3, 1.6; l.energy = 70; l.color = (.85, .9, .96)
    o = bpy.data.objects.new('fin6', l); S.collection.objects.link(o); o.location = P(202, 1.4, .02); o.rotation_euler = (-math.pi / 2, 0, 0)


def focus(x, z, pot, y=8.1):
    """Un focus de campana penjat del sostre de l'hangar, amb el feix cap avall."""
    on = ATLES['hangar']; tub([(x, y + .3, z), (x, HA, z)], .025, 'ferro', on=on); b(x, y + .1, z, .34, .26, .34, 'biga_h', bisell=.03, on=on); b(x, y, z, .62, .12, .62, 'biga_h', bisell=.04, on=on)
    b(x, y - .02, z, .5, .03, .5, 'llum', bisell=.004, on=Sa.DIFUSORS)
    l = bpy.data.lights.new('focus', 'SPOT'); l.energy = pot; l.color = (1, .84, .64); l.spot_size = math.radians(74); l.spot_blend = .7; l.shadow_soft_size = .3
    o = bpy.data.objects.new('focus', l); S.collection.objects.link(o); o.location = P(x, y - .06, z)


def armari_manegues():
    """(1720) L'armari baix de sota la finestra del control: quatre portes amb reixeta i, al mig, la mànega de fer aigua, enrotllada al seu forat."""
    on = ATLES['hangar']; X0, X1, Z1, H = 164.5, 168.5, .35, .9; q = lambda *a, m='armari', bis=.006, **k: b(*a, m, bisell=bis, on=on, **k)
    q(166.5, 0, .19, 3.94, .08, .27, m='negre'); q(166.5, .86, .2, 4.04, .04, .36, m='ferro', bis=.012)                                     # el peu i el taulell
    for a, z in ((X0, X0 + 1.52), (X1 - 1.52, X1)):
        q((a + z) / 2, .08, .175, z - a, .78, .31)
        for k in (0, 1):
            x = a + .39 + k * .74; q(x, .115, .336, .7, .71, .02, bis=.007)                                                                 # la porta, i a dins la planxa enfonsada
            for yy, h in ((.14, .045), (.755, .045)): q(x, yy, .349, .62, h, .012, bis=.004)
            for s in (-1, 1): q(x + s * .29, .185, .349, .04, .57, .012, bis=.004)
            for j in range(5): q(x, .61 + j * .026, .349, .34, .011, .012, m='negre', bis=.002)                                              # la reixeta
            m_ = x + (.24 if k == 0 else -.24); tub([(m_, .4, .345), (m_, .4, .385), (m_, .53, .385), (m_, .53, .345)], .008, 'nimbus_s', on=on, rodo=.02)
            f_ = x - (.352 if k == 0 else -.352)
            for yy in (.2, .68): tub([(f_, yy, .35), (f_, yy + .07, .35)], .01, 'ferro', on=on)                                             # les frontisses
    cx_ = 166.5; q(cx_, .08, .045, .96, .78, .05, m='negre')                                                                              # el forat de la mànega
    for yy, h in ((.08, .03), (.83, .03)): q(cx_, yy, .19, .96, h, .32, m='ferro')
    esp = [(cx_ + math.cos(t) * (.09 + .0098 * t), .47 + math.sin(t) * (.09 + .0098 * t), .2 + .02 * math.sin(t * .5)) for t in [k * math.pi / 9 for k in range(9 * 2 * 4 + 1)]]
    tub(esp, .026, 'grua', on=on, rodo=.02); tub([esp[-1], (cx_ + .36, .3, .25), (cx_ + .37, .16, .29)], .026, 'grua', on=on)
    tub([(cx_ + .37, .19, .285), (cx_ + .372, .125, .298)], .036, 'nimbus_s', on=on); tub([(cx_, .47, .07), (cx_, .47, .27)], .07, 'ferro', on=on, n=20); tub([(cx_, .47, .255), (cx_, .47, .275)], .1, 'ferro', on=on, n=20)
    for k in range(4):
        a = k * math.pi / 2 + .4; tub([(cx_, .47, .262), (cx_ + math.cos(a) * .34, .47 + math.sin(a) * .34, .262)], .011, 'ferro', on=on)


def hangar():
    """El que omple l'hangar: l'estructura, la grua de pont amb el ganxo, la passarel·la de la paret de l'entrada, els números i les ratlles del terra."""
    on = ATLES['hangar']; X0 = 134.15; bg = lambda *a, m='biga_h', bis=.012, **k: b(*a, m, bisell=bis, on=on, **k)
    # les encavallades del sostre: dues ales i l'ànima, i les columnes de la paret del fons
    xs = [X0 + .25 + k * (HX - .4 - X0 - .25) / 7 for k in range(8)]
    for x in xs:
        bg(x, HA - .62, HZ / 2, .3, .07, HZ - .1); bg(x, HA - .1, HZ / 2, .3, .07, HZ - .1); bg(x, HA - .56, HZ / 2, .07, .47, HZ - .1, bis=.004)
        for k in range(12): bg(x, HA - .56, 1. + k * 1.45, .26, .46, .03, bis=.003)
    for x in xs[1:-2]:                                                                          # (l'última, no: taparia la finestra del control)
        bg(x, 0, .13, .34, HA - .6, .05); bg(x, 0, .28, .07, HA - .6, .26, bis=.004); bg(x, 0, .42, .34, HA - .6, .05); bg(x, 0, .3, .6, .05, .6)
        bg(x, 7.0, .62, .26, .2, .7)                                                            # la mènsula del carril de la grua
    # la grua de pont: els dos carrils, el pont, el carretó i el ganxo
    for z in (.8, HZ - .5): bg((X0 + HX) / 2, 7.2, z, HX - X0 - .1, .26, .16, m='ferro'); bg((X0 + HX) / 2, 7.46, z, HX - X0 - .1, .06, .07, m='ferro', bis=.004)
    gx, gz = 149.9, 10.2
    for s in (-.55, .55): bg(gx + s, 7.52, HZ / 2 + .15, .22, .55, HZ - 1.1, m='grua', bis=.02)
    for z in (.85, HZ - .55): bg(gx, 7.5, z, 2.1, .34, .34, m='grua', bis=.03); [tub([(gx + s, 7.56, z - .06), (gx + s, 7.56, z + .06)], .13, 'ferro', on=on) for s in (-.8, .8)]
    for z in (3, 7, 12.5, 16): bg(gx, 7.7, z, .9, .12, .16, m='grua')
    bg(gx, 8.07, gz, 1.5, .16, 1.0, m='ferro', bis=.02); bg(gx - .25, 8.2, gz, .55, .26, .8, bis=.03); tub([(gx + .3, 8.32, gz - .4), (gx + .3, 8.32, gz + .4)], .15, 'biga_h', on=on)
    for s in (-.09, .09): tub([(gx + s, 8.1, gz), (gx + s, 5.0, gz)], .014, 'ferro', on=on)
    bg(gx, 4.66, gz, .34, .4, .2, m='grua', bis=.04); tub([(gx, 4.7, gz), (gx, 4.5, gz)], .035, 'ferro', on=on)
    tub([(gx, 4.52, gz), (gx + .01, 4.42, gz), (gx + .15, 4.34, gz), (gx + .17, 4.18, gz), (gx, 4.08, gz), (gx - .17, 4.18, gz), (gx - .17, 4.3, gz)], .036, 'ferro', on=on, rodo=.08)
    tub([(gx + .55, 7.55, gz + 1.2), (gx + .55, 1.35, gz + 1.2)], .012, 'goma', on=on); bg(gx + .55, 1.0, gz + 1.2, .1, .36, .08, m='grua', bis=.02)      # el comandament, penjat del cable
    # la passarel·la de la paret de l'entrada, amb la barana i l'escala de gat
    z0, z1, y = 5.4, HZ - .1, 4.1; bg(X0 + .6, y, (z0 + z1) / 2, 1.2, .08, z1 - z0, m='ferro'); bg(X0 + 1.2, y - .06, (z0 + z1) / 2, .07, .2, z1 - z0, m='grua', bis=.006)
    for h in (.55, 1.05): tub([(X0 + 1.18, y + h, z0 + .02), (X0 + 1.18, y + h, z1)], .022, 'grua', on=on)
    for h in (.55, 1.05): tub([(X0 + .7, y + h, z0 + .02), (X0 + 1.18, y + h, z0 + .02)], .022, 'grua', on=on)
    n = 9
    for k in range(n + 1):
        z = z0 + .02 + k * (z1 - z0 - .08) / n; tub([(X0 + 1.18, y + .05, z), (X0 + 1.18, y + 1.05, z)], .022, 'grua', on=on)
        bg(X0 + .55, y - .14, z, 1.1, .12, .08); tub([(X0 + .03, y - 1.0, z), (X0 + 1.05, y - .1, z)], .03, 'biga_h', on=on)
    for s in (-.2, .2): tub([(X0 + .35 + s, 0, z0 - .12), (X0 + .35 + s, y + 1.05, z0 - .12)], .02, 'grua', on=on)
    for k in range(13): tub([(X0 + .15, .3 + k * .31, z0 - .12), (X0 + .55, .3 + k * .31, z0 - .12)], .013, 'ferro', on=on)
    # la paret del fons: el sòcol fosc, dos conductes grossos i els números, d'una alçada que es veu de tot arreu
    bg((X0 + HX) / 2, 0, .02, HX - X0 - .4, 1.15, .04, m='nimbus_t', bis=.004)
    for yy, r in ((6.55, .2), (6.05, .11)): tub([(X0, yy, .7), (HX - .2, yy, .7)], r, 'nimbus_s' if r > .15 else 'ferro', on=on, n=18)
    for x, t in ((142.2, '1'), (152.5, '2')): Sa.retol(t, x, 3.6, .03, 2.4, 'z', 'hangar')
    armari_manegues()
    # el terra: el carril cap a la porta i el lloc de cada nau
    for z in (9.2, 16.6): bg(152.5, .001, z, 35, .004, .12, m='grua', bis=0)
    for x in range(138, 168, 4): bg(x, .001, 12.9, 1.8, .004, .12, m='grua', bis=0)
    for x, z, g in NAUS:
        for s in (-1, 1):
            for w, d, u, v in ((6.6, .1, 0, s * 2.2), (.1, 4.4, s * 3.3, 0)): bg(x + u * math.cos(g) + v * math.sin(g), .002, z - u * math.sin(g) + v * math.cos(g), w, .004, d, m='grua', bis=0, gir=g)


def naus():
    """Les naus són del joc, no cuites: aquí només fan ombra a terra."""
    for x, z, g in NAUS: b(x, .55, z, 5.2, 2.7, 3.1, 'nimbus', bisell=.1, gir=g, on=[])


def vesteix():
    at = 'cantimplora'
    # la Cantimplora: un tub i una safata de cables al llarg del sostre, i un sòcol de ferro
    for x0, x1 in ((-44, -32), (-26, -10), (-10, 0)):
        Sa.tubs(x0, x1, 3.2, .35, at)
        b((x0 + x1) / 2, 0, .04, x1 - x0, .12, .04, 'ferro', bisell=.004, on=ATLES[at])
    for x in range(-24, -9, 3): b(x, 0, 5.9, .08, 3.2, .1, 'ferro', bisell=.004, on=ATLES[at])          # les quadernes de la bodega, a la paret de la càmera
    # la mànega: dues cordes de llum i un tub per terra
    at = 'manega'
    tub([(10.2, .12, 2.35), (69.8, .12, 2.35)], .05, 'goma', on=ATLES[at])
    for k, dz in enumerate((0, .05)): tub([(10.2, 1.95, 2.3 + dz), (69.8, 1.95, 2.3 + dz)], .014, 'negre', on=ATLES[at])
    # Nimbus: el sòcol, un tub blanc al sostre i el canal de l'aigua, arran de terra
    at = 'nimbus'
    for x0, x1, alt in ((80, 134, 3.2),):
        b((x0 + x1) / 2, 0, .03, x1 - x0, .1, .03, 'ferro', bisell=.003, on=ATLES[at])
        Sa.tubs(x0, x1, alt, .3, at)
    hangar(); Sa.franja(HX - 1.4, HX - .5, .002, 5.6, 17.4, 'hangar')                                                            # davant de la porta de l'hangar


def main():
    mats(); Sa.caixes(); llums(); vesteix(); Sa.neteja(); naus(); MC.fes()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in C.ARGS: return imatges()
    # --nomes cantimplora,…: només aquests atles es tornen a coure (els altres no canvien: mateixa geometria, mateixos UV); les peces, sempre
    if '--nomes' in C.ARGS: Sa.NOMES = C.ARGS[C.ARGS.index('--nomes') + 1].split(',')
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    g = MC.cou(Sa.OUT, Sa.desplega, Sa.suau, C.RAPID)
    if '--peces' not in C.ARGS: Sa.cou()      # --peces: només l'atles de les peces
    f = os.path.join(Sa.OUT, 'llum.json'); info = json.load(open(f)); info['guany']['peces'] = g; json.dump(info, open(f, 'w'))


def imatges():
    C.cycles(32 if C.RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    S.render.resolution_x, S.render.resolution_y = (640, 360) if C.RAPID else (1280, 720)
    VISTES = {'maquines': ((-5.2, 1.75, 3.9), (-5.2, .7, .8), 50), 'radio': ((-41.4, 1.55, 2.9), (-41.4, 1.2, .3), 55),
              'trapa': ((-2.6, 1.5, 4.6), (-.2, 1., 3.2), 55), 'valvula': ((35.1, 1.3, 3.6), (35.1, 1.0, 2.2), 55), 'boca': ((83.2, 1.6, 5.6), (80.6, .8, 3.1), 55),
              'vestidors': ((95.5, 1.7, 5.4), (95.5, 1.0, .6), 60), 'magatzem': ((117, 1.6, 4.2), (117, 1.2, 0), 60), 'purga': ((129, 1.6, 3.2), (129, 1.3, 0), 55),
              'carro': ((151.5, 1.5, 9.5), (151, .5, 6.3), 50), 'llitera': ((-41.3, 1.7, 5.6), (-43.4, .5, 3.4), 55), 'manometre': ((-2.6, 1.6, 2.6), (-2, 1.3, 0), 50), 'banc': ((120.5, 1.7, 3.6), (120.5, .7, .7), 55), 'cabina': ((-38, 1.8, 5.8), (-38, 1.3, 0), 60), 'bodega': ((-22, 1.8, 5.6), (-17, 1.2, 2.6), 66), 'manega': ((40, 1.2, 3.6), (30, 1, 3), 60),
              'nimbus': ((96, 1.8, 5.8), (96, 1.3, 0), 60), 'hangar': ((150, 4.7, 17), (152, 2.6, 5), 66), 'hangar2': ((136.5, 1.8, 15.5), (160, 3, 6), 66), 'armari': ((167.3, 1.5, 1.75), (166.4, .42, .2), 88), 'hangar3': ((160, 4.7, 17), (163, 2.4, 6), 66),
              'cabina6': ((200.42, 1.68, 2.8), (202.3, 1.15, .2), 55), 'cabina6b': ((202, 1.35, 2.6), (202, 1.0, 0), 55),
              'granotes': ((91.5, 1.5, 2.4), (91.6, 1.25, .35), 52), 'adaptador': ((120.0, 1.75, 2.2), (120.65, .98, 1.0), 48)}
    nomes = C.ARGS[C.ARGS.index('--vistes') + 1].split(',') if '--vistes' in C.ARGS else list(VISTES)
    for nom, (a, q, f) in VISTES.items():
        if nom not in nomes: continue
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(C.ARGS[C.ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main()
