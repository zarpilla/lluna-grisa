"""
La vall negada (part 3): la xemeneia i la lluerna de la teulada de l'escola, i la porta de la muntanya d'on surt la guarda (1632).

    blender -b -P models/teulada.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/teulada.py                                              public/teulada

Al joc: src/gris/negada.ts. `xemeneia`: l'origen és XEMENEIA (la teulada, a y 0,13); és de dos fums perquè hi queda a dins la que ja té l'escola cuita (escola.py,
0,4 m cap a +x). `lluerna` i `lluernaVidre` (transparent): l'origen és CLARABOIA (la teulada, a y 0,05). `portal`: el terra al mig de la porta, i +z cap a la vall.
"""
import math, os, sys
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, R, V, GB, ESPAI
from cuina import G, M, obj
from metall import planxa, cou_oclusio, aparta, T

C.LLEU = True
DALT, MUNT = {}, {}


def mats():
    K.mats()                                                            # `gris2`, `pedra` i `teula`: els de l'escola
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.55, moll=.2, esc=1.):
        g = G(nom); n1, n2 = g.soroll(1.8 * esc, 6), g.soroll(7 * esc, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.03), .3)), .66, .76); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1, 5, .6, estira=(5, 5, .35)), .54, .72), moll), col, '#4d3a2a')
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .004, .1, gasta=gasta, quantgasta=.6, pols=.35, brut=.7)
    pintat('ferro', '#3d4245', '#4a5053', '#5e3a26', '#8d9092', q=.7, moll=.5)
    pintat('porta', '#465054', '#566064', '#6a4028', '#8d9092', q=.65, moll=.65, esc=.45)
    g = G('formigo'); x, y, z = g.xyz(); n1, n2 = g.soroll(.6, 8, .65), g.soroll(2.6, 8, .7); col = g.mes(g.rampa(n1, .3, .7), '#8f8b82', '#aaa59a'); col = g.mes(g.rampa(n2, .5, .75, 0, .5), col, '#6f6b62')
    j = 0.
    for q, p in ((x, 2.4), (y, 2.4), (z, 1.15)):
        d = g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', q, 60.1), p)), .5))); r = g.rampa(d, .035 / p, .012 / p); j = g.op('MAXIMUM', j, r) if hasattr(j, 'node') else r
    col = g.mes(g.op('MULTIPLY', j, .45), col, '#4e4a43'); st = g.soroll(1, 5, .6, estira=(1.6, 1.6, .09)); col = g.mes(g.op('MULTIPLY', g.rampa(st, .5, .68), .65), col, '#3f3c36'); col = g.mes(g.op('MULTIPLY', g.rampa(st, .38, .28), .4), col, '#c4bfb0')
    M['formigo'] = g.fi(col, .92, g.op('SUBTRACT', n2, j), .012, brut=.6, pols=.5)
    g = G('franges'); x, y, z = g.xyz(); f = g.op('FRACT', g.op('DIVIDE', g.op('ADD', g.op('ADD', x, z), 60.), .9)); n = g.soroll(4, 8, .7); col = g.mes(g.op('MULTIPLY', g.rampa(f, .49, .51), g.rampa(f, 1., .985)), '#2b2a29', '#c39a3a')
    M['franges'] = g.fi(g.mes(g.rampa(n, .52, .64), col, '#857d6e'), .75, n, .004, pols=.4, brut=.7)
    def simple(nom, a, b_, rug, met=0., esc=6): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, n, .0008, met, pols=.2, brut=.6)
    simple('acer', '#7d8184', '#9a9da0', .4, .35, 9); simple('sutge', '#12100f', '#1f1b18', .95); simple('goma', '#181818', '#262523', .75, esc=8); simple('vidre', '#8fa8a4', '#a9bfba', .08, esc=2); simple('ambre', '#b8641c', '#d07c28', .3, esc=3)


def xemeneia():
    on = DALT['xemeneia'] = []; cx = .2
    caixa((cx, .62, 0), (1.12, 1.16, .72), 'gris2', on, bis=.018); caixa((cx, .19, 0), (1.2, .14, .8), 'pedra', on, bis=.014)       # el cos arrebossat i el sòcol
    caixa((cx, 1.16, 0), (1.22, .08, .84), 'gris2', on, bis=.012); caixa((cx, 1.24, 0), (1.3, .09, .92), 'pedra', on, bis=.012)
    for i in range(4):                                                  # la coronació, de rajoles com les de l'ampit
        for s in (-1, 1): caixa((cx + (i - 1.5) * .335, 1.3, s * .235), (.327, .035, .47), 'teula', on, R(s * .06, 'x'), bis=.008)
    for dx in (-.32, .24):                                              # els dos fums, de ceràmica, amb el barret de tres potes
        x = cx + dx; rev((x, 1.3, 0), [(.17, 0), (.16, .05), (.13, .06), (.12, .32), (.145, .335), (.145, .37), (.11, .37), (.105, .1), (0, .1)], 'teula', on, 'y', 28); disc((x, 1.42, 0), .1, .01, 'sutge', on, 'y', 20)
        if dx > 0:
            for k in range(3): a = k * math.tau / 3; tubx([(x + .125 * math.cos(a), 1.64, .125 * math.sin(a)), (x + .15 * math.cos(a), 1.8, .15 * math.sin(a))], .007, 'ferro', on, rodo=.001, n=6)
            rev((x, 1.79, 0), [(.2, 0), (.2, .008), (.02, .075), (0, .075)], 'ferro', on, 'y', 24)
    # el cèrcol de ferro i l'anella on es lliga la corda (la corda en surt a y 1)
    for z, w in ((-.367, 1.14), (.367, 1.14)): caixa((cx, 1.0, z), (w, .06, .012), 'ferro', on, bis=.003)
    for x in (cx - .567, cx + .567): caixa((x, 1.0, 0), (.012, .06, .74), 'ferro', on, bis=.003)
    caixa((.05, 1.0, .38), (.1, .1, .014), 'ferro', on, bis=.004); tubx([(.05 + .05 * math.cos(a), .955 + .05 * math.sin(a), .4 + .012 * math.sin(a)) for a in [k * math.tau / 14 for k in range(15)]], .01, 'acer', on, rodo=.001, n=8)
    for a in (-1, 1): hexa((.05 + a * .035, 1.035, .386), .01, .008, 'acer', on)
    # la porteta de la neteja, a baix
    en(T(cx + .25, .46, .36)); planxa(-.12, .12, -.13, .13, 'ferro', on, 0, .015, .004); planxa(-.095, .095, -.105, .105, 'ferro', on, .015, .01, .003); hexa((.07, 0, .025), .012, .015, 'acer', on); en(None)


def lluerna():
    on = DALT['lluerna'] = []; W, D, h = 1.3, 1.1, .34; g = .12
    for x, z, w, d in ((0, -D / 2 + g / 2, W, g), (0, D / 2 - g / 2, W, g), (-W / 2 + g / 2, 0, g, D - 2 * g), (W / 2 - g / 2, 0, g, D - 2 * g)): caixa((x, .15, z), (w, .28, d), 'gris2', on, bis=.012)
    caixa((0, .065, -D / 2 - .02), (W + .1, .05, .06), 'pedra', on, bis=.012); caixa((0, .065, D / 2 + .02), (W + .1, .05, .06), 'pedra', on, bis=.012)
    for s in (-1, 1): caixa((s * (W / 2 + .02), .065, 0), (.06, .05, D), 'pedra', on, bis=.012)
    # el bastiment de ferro: el marc en L, els travessers en T (un, caigut) i el massilla dels vidres
    for z in (-1, 1): caixa((0, h - .035, z * (D / 2 - .07)), (W + .02, .035, .17), 'ferro', on, bis=.005); caixa((0, h - .008, z * (D / 2 - .1)), (W - .16, .025, .02), 'ferro', on, bis=.003)
    for x in (-1, 1): caixa((x * (W / 2 - .07), h - .035, 0), (.17, .035, D - .2), 'ferro', on, bis=.005); caixa((x * (W / 2 - .1), h - .008, 0), (.02, .025, D - .22), 'ferro', on, bis=.003)
    for x in (-.18, .18):
        if x < 0: caixa((x, h - .02, 0), (.035, .012, D - .22), 'ferro', on, bis=.002); caixa((x, h - .002, 0), (.01, .03, D - .22), 'ferro', on, bis=.002)
        else: m = R(.3, 'x') @ R(.12, 'y'); caixa((x + .03, h - .13, -.05), (.035, .012, D - .3), 'ferro', on, m, bis=.002); caixa((x + .03, h - .112, -.045), (.01, .03, D - .3), 'ferro', on, m, bis=.002)
    for x in (-.45, .45):
        for z in (-1, 1): hexa((x, h - .018, z * (D / 2 - .05)), .012, .009, 'acer', on, 'y')
    # els vidres trencats: unes puntes que surten del marc, amb gruix, i dos trossos caiguts a la teulada
    on = DALT['lluernaVidre'] = []; y = h - .014
    def tros(p, m=None, y=y):
        bm = bmesh.new(); a = [bm.verts.new((x, 0, z)) for x, z in p]; b = [bm.verts.new((x, .006, z)) for x, z in p]; bm.faces.new(a); bm.faces.new(b[::-1])
        for k in range(len(p)): bm.faces.new((a[k], b[k], b[(k + 1) % len(p)], a[(k + 1) % len(p)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ (m or T(0, y, 0))); obj('v', bm, 'vidre', on=on)
    X, Zz = .54, .44
    tros([(-X, -Zz), (-.19, -Zz), (-.2, -.1), (-.3, -.27), (-.38, -.05), (-.44, -.24), (-X, .02)]); tros([(-X, Zz), (-X, .2), (-.46, .3), (-.36, .13), (-.29, .33), (-.19, .22), (-.19, Zz)])
    tros([(-.17, -Zz), (.2, -Zz), (.11, -.31), (.02, -.36), (-.05, -.12), (-.17, -.02)]); tros([(-.17, Zz), (-.17, .3), (-.03, .37), (.08, .24), (.17, Zz)]); tros([(X, -Zz), (X, .12), (.47, -.05), (.4, -.26), (.33, -.3), (.26, -Zz)]); tros([(X, Zz), (.3, Zz), (.42, .32), (X, .24)])
    tros([(-.1, -.06), (.12, -.02), (.02, .11)], T(.92, .058, .3) @ R(.5, 'y')); tros([(-.05, -.05), (.06, -.02), (0, .07)], T(.82, .058, .52) @ R(1.9, 'y'))


def portal():
    """El portal de la muntanya: un marc de formigó que s'endinsa al vessant, dues ales que aguanten la terra, i les dues fulles d'acer amb els carrils."""
    on = MUNT['portal'] = []; W, H, F = 4.5, 9., 11.
    for s in (-1, 1):
        caixa((s * (W - .45), H / 2 - 1.5, .5 - F / 2), (.9, H + 3, F), 'formigo', on, bis=.06)                    # els brancals, que baixen sota terra i entren a la muntanya
        caixa((s * (W + .02), H / 2 - 1.5, .42), (1.3, H + 3, .7), 'formigo', on, bis=.07)                          # els pilars de davant
        en(T(s * (W + .55), 0, .3) @ R(s * .5, 'y')); bm = bmesh.new()                                              # les ales, inclinades
        p = [(0, -4), (0, 7.6), (.6, 7.6), (5.2, 2.4), (5.2, -4)]; a, b = [[bm.verts.new((s * u, y, z)) for u, y in p] for z in (-.6, 0.)]; bm.faces.new(a); bm.faces.new(b[::-1])
        for k in range(len(p)): bm.faces.new((a[k], b[k], b[(k + 1) % len(p)], a[(k + 1) % len(p)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05, segments=2, affect='EDGES'); bm.transform(GB @ ESPAI[0]); obj('ala', bm, 'formigo', on=on); en(None)
    caixa((0, H - .65, .5 - F / 2), (2 * W, 1.3, F), 'formigo', on, bis=.06); caixa((0, H - .55, .5), (2 * W + 1.4, 1.5, .9), 'formigo', on, bis=.08); caixa((0, H + .27, .42), (2 * W + 1.7, .22, 1.25), 'formigo', on, bis=.05)
    for x in (-3.4, -1.2, 1.2, 3.4): caixa((x, H + .1, .8), (.3, .5, .5), 'formigo', on, bis=.04)                   # les mènsules de la cornisa
    en(T(0, 0, .95)); planxa(-3.7, 3.7, 7.75, 8.25, 'franges', on, 0, .012, .003); en(None)
    # les fulles: el bastidor, les planxes amb nervis, els reblons, les frontisses i el calaix dels forrellats
    en(T(0, 0, -.05)); L = 3.55
    for s in (-1, 1):
        x0, x1 = sorted((s * .02, s * L)); planxa(x0, x1, -1.5, 7.62, 'porta', on, 0, .16, .02)
        for y0, y1 in ((-.1, .3), (2.35, 2.75), (4.8, 5.2), (7.2, 7.6)):
            planxa(x0, x1, y0, y1, 'porta', on, .16, .14, .02)
            for k in range(12): hexa((x0 + .15 + k * (L - .32) / 11, (y0 + y1) / 2 + .11 * (1 if k % 2 else -1), .3), .035, .025, 'acer', on)
        for u in (.12, 1.2, 2.32, 3.4): planxa(s * u - .11, s * u + .11, .3, 7.2, 'porta', on, .16, .1, .02)
        for y in (.9, 1.5, 3.4, 4.1, 5.85, 6.5): planxa(x0 + .2, x1 - .2, y - .04, y + .04, 'porta', on, .16, .06, .015)
        planxa(x0 + .02, x1 - .02, .33, .8, 'franges', on, .165, .01, .003)
        for y in (.1, 2.55, 5.0, 7.4): tubx([(s * (L + .06), y - .32, .22), (s * (L + .06), y + .32, .22)], .11, 'ferro', on, rodo=.001, n=16); caixa((s * (L - .25), y, .33), (.7, .22, .06), 'ferro', on, bis=.01)
    caixa((0, 3.8, .36), (.8, .5, .16), 'ferro', on, bis=.03); rev((0, 3.8, .44), [(.09, 0), (.09, .06), (.05, .08), (.05, .2), (0, .2)], 'acer', on, 'z', 20); anell((0, 3.8, .6), .27, .32, .05, 'ferro', on, 'z', 36)
    for k in range(3): caixa((0, 3.8, .62), (.6, .04, .03), 'ferro', on, R(k * math.pi / 3, 'z'), bis=.004)
    planxa(-.05, .05, -1., 7.6, 'goma', on, .16, .05, .02); en(None)
    # el fanal (el llum, de three, a (3,9; 7,8; 0,7) abans: ara dins de la gàbia), el tub i la caixa de comandament
    rev((4.15, 7.95, .95), [(.2, 0), (.2, .06), (.15, .08), (.15, .1)], 'ferro', on, 'z', 22); rev((4.15, 7.95, 1.04), [(.13, 0), (.13, .12), (.09, .19), (0, .21)], 'ambre', on, 'z', 22)
    for k in range(3): a = k * math.pi / 3; tubx([(4.15 + .17 * math.cos(a), 7.95 + .17 * math.sin(a), 1.02), (4.15 + .15 * math.cos(a), 7.95 + .15 * math.sin(a), 1.22), (4.15, 7.95, 1.29), (4.15 - .15 * math.cos(a), 7.95 - .15 * math.sin(a), 1.22), (4.15 - .17 * math.cos(a), 7.95 - .17 * math.sin(a), 1.02)], .012, 'ferro', on, rodo=.05, n=6)
    tubx([(4.7, 7.95, .82), (4.7, 1.9, .82)], .035, 'ferro', on, rodo=.001, n=10); tubx([(4.35, 7.95, 1.0), (4.7, 7.95, .82)], .03, 'ferro', on, rodo=.001, n=10); caixa((4.7, 1.6, .84), (.45, .65, .2), 'ferro', on, bis=.02)
    for z in (2.2, 4.4, 6.6): caixa((4.7, z, .79), (.14, .05, .08), 'acer', on, bis=.006)


def main():
    mats(); xemeneia(); lluerna(); portal(); llocs = aparta(DALT, 5.)
    if '--render' in Z.ARGS:
        v = {'xemeneia': (DALT, (1.9, 1.9, 2.4), (.2, .85, 0), 46), 'lluerna': (DALT, (6.2, 1.3, 1.6), (5, .1, 0), 46), 'portal': (MUNT, (10, 4, 19), (0, 4, 0), 42)}
        for k, (g, *q) in v.items():
            if '--nomes' in Z.ARGS and k not in Z.ARGS[Z.ARGS.index('--nomes') + 1].split(','): continue
            for h in (DALT, MUNT):
                for L in h.values():
                    for o in L: o.hide_render = h is not g
            a = list(Z.ARGS); Z.ARGS[:] = [x for x in a if x != '--nomes']; Z.imatges({k: tuple(q)}); Z.ARGS[:] = a
        return
    vidre = DALT.pop('lluernaVidre'); DALT['lluernaVidre'] = vidre
    cou_oclusio('teulada', {'dalt': (Z.ajunta(DALT), 2048), 'portal': (Z.ajunta(MUNT), 2048)}, llocs)


main()
