"""
La part 4, la terminal Cabal (src/gris/terminal/sales.ts), amb l'acabat definitiu: com models/cisterna.py (i sales.py), amb les caixes fixes de
terminal.json, materials de debò i la llum dels llums cuita.

    blender -b -P models/terminal.py [-- --rapid]                      public/terminal: sales.glb, les textures i llum.json
    blender -b -P models/terminal.py -- --render carpeta [--rapid]     imatges de control amb Cycles

Per refer terminal.json (si canvien les caixes de terminal/sales.ts): `npx tsx models/caixes-terminal.mts`, sense navegador.
Quatre atles: el taller, els serveis (passadís, lavabo i comptadors), el canal i l'hangar de les guardes. Cabal és de la Kessel com Nimbus,
però més vella i humida: els mateixos panells, amb taques d'humitat a baix i el terra més gastat.
"""
import math, os, sys, json
import bpy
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
Sa.MODEL = set()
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
    # l'hangar: les franges de perill a la vora dels molls i un tub al llarg de la paret del fons
    for x in (98, 110, 122, 134, 146): Sa.franja(x - 4.5, x + 4.5, .155, 12.5, 12.8, 'hangar')
    ps = [(92.4, 9, .4), (151.6, 9, .4)]; tub(ps, .25, 'ferro', on=ATLES['hangar']); Sa.brides(ps, .25, 'ferro', 'hangar', 4.0)


def main():
    mats(); Sa.caixes(); llums(); vesteix(); Sa.neteja()
    print('peces', {k: len(v) for k, v in ATLES.items()}, flush=True)
    if '--render' in C.ARGS: return imatges()
    Sa.cou()


def imatges():
    C.cycles(32 if C.RAPID else 128); S.view_settings.exposure = 0; w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    S.render.resolution_x, S.render.resolution_y = (640, 360) if C.RAPID else (1280, 720)
    VISTES = {'taller': ((14, 4.6, 8.6), (12, 1.3, 0), 64), 'passadis': ((33, 2.75, 5.85), (33, 1, 0), 64), 'comptadors': ((50, 3.1, 5.85), (50, 1, 0), 64),
              'canal': ((75, 2.5, 5.9), (74, .4, 2), 66), 'hangar': ((122, 3.4, 15.6), (122, 3.2, 7), 68)}
    for nom, (a, q, f) in VISTES.items():
        c.angle = math.radians(f); o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler()
        S.render.filepath = os.path.join(C.ARGS[C.ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)


main()
