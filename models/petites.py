"""
Les peces petites que quedaven a la presa i a Nimbus (1634): les pinces de la taula de llum, el tirador de la gàbia, els coberts del menjador i la
vàlvula vella del magatzem.

    blender -b -P models/petites.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/petites.py                                               public/petites

Al joc: src/gris/presa/sales.ts i cisterna/sales.ts (`vesteix`). `pinca`: al centre de `nanses`, +z cap a qui s'hi acosta. `tirador`: al centre de `cadena`; penja de la
biga de la gàbia (0,8 m amunt, 0,1 cap a -z). `coberts`: damunt de la taula. `vella`: en els eixos de `vella`, que al joc està girada 90° en z.
"""
import math, os, sys
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, lletra, R, V
from cuina import G, M
from metall import planxa, fulla, cou_oclusio, aparta, T
from textos import text as txt

C.LLEU = True
P = {}


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.45):
        g = G(nom); n1, n2 = g.soroll(6, 6), g.soroll(28, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.004), .3)), .66, .76); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .0006, 0., gasta=gasta, quantgasta=.85, pols=.15, brut=.75)
    def simple(nom, a, b_, rug, met=0., esc=20, brut=.6, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0003, met, pols=.12, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('vermell', '#a83a26', '#c24d34', '#4a2a1c', '#8d8a84'); simple('acer', '#84888b', '#a6a9ab', .32, .35); simple('fosc', '#33373a', '#42474a', .5, .2); simple('goma', '#181818', '#242322', .75)
    simple('llauto', '#8a6a30', '#b08a44', .38, .3, 14, .85, '#d0ad66'); simple('bronze', '#5f4a28', '#7d6236', .5, .25, 14, .8, '#b08a44'); simple('drap', '#b9ad95', '#cfc4ae', .95, esc=40, brut=.3)
    simple('sopa', '#8a4a1c', '#b8692c', .3, esc=34, brut=.3); simple('blanc', '#d8d3c4', '#e6e1d4', .5); simple('baquelita', '#2b1a12', '#3a241a', .3); simple('pa', '#8a5a2e', '#b98246', .85, esc=26)


def pinca():
    """La pinça que aguanta el vidre: la base cargolada al marc, la mandíbula amb la goma i l'agafador vermell sobre dos peus."""
    on = P['pinca'] = []; en(T(0, -.03, -.041))      # (la vora de la taula, a z -0,06 i y -0,05; el vidre, a y -0,02)
    caixa((0, -.005, -.012), (.27, .05, .014), 'acer', on, bis=.003); caixa((0, .024, -.03), (.27, .01, .05), 'acer', on, bis=.003); caixa((0, .017, -.045), (.25, .008, .022), 'goma', on, bis=.002)
    for s in (-1, 1):
        hexa((s * .118, -.008, -.005), .0085, .006, 'fosc', on); rev((s * .08, -.006, -.005), [(.014, 0), (.012, .006), (.0085, .01), (.0085, .034)], 'acer', on, 'z', 16)
        tubx([(s * .03, .031, -.03), (s * .03, .036, -.012), (s * .03, .02, .002), (s * .03, 0, .003)], .0025, 'acer', on, rodo=.008, n=6)                  # la molla
    tubx([(-.1, -.006, .03), (.1, -.006, .03)], .0075, 'acer', on, rodo=.001, n=12)
    rev((-.066, -.006, .03), [(0, 0), (.012, 0), (.0155, .006), (.0165, .03), (.0165, .102), (.0155, .126), (.012, .132), (0, .132)], 'vermell', on, 'x', 22)
    for k in range(5): anell((-.03 + k * .014, -.006, .03), .0162, .0176, .005, 'vermell', on, 'x', 22)
    for s in (-1, 1): rev((s * .1, -.006, .03), [(0, 0), (.0115, 0), (.0115, .007), (0, .009)], 'fosc', on, (s, 0, 0), 12)
    en(None)


def tirador():
    on = P['tirador'] = []; caixa((0, .775, -.1), (.1, .012, .09), 'fosc', on, bis=.003); caixa((0, .748, -.055), (.05, .05, .012), 'fosc', on, bis=.004); caixa((0, .76, -.03), (.035, .012, .07), 'fosc', on, bis=.003)
    for s in (-1, 1): hexa((s * .036, .768, -.1), .009, -.007, 'acer', on, 'y')
    anell((0, .73, -.005), .014, .02, .007, 'acer', on, 'x', 20)
    n = 27; h = .0425; y = .712                                          # la cadena, de baules girades una sí i una no
    for k in range(n):
        yy = y - k * h; m = T(0, yy, 0) @ R((k % 2) * math.pi / 2 + .06 * math.sin(k), 'y'); a, b = .009, .017; pts = []
        for j in range(9): t = j * math.tau / 8 + .39; pts.append((a * math.cos(t), (b if math.sin(t) > 0 else -b) * min(1, abs(math.sin(t)) * 1.0) + math.sin(t) * .008, 0))
        en(m); tubx(pts, .0034, 'acer', on, rodo=.001, n=6); en(None)
    y0 = y - n * h; anell((-.003, y0 + .008, 0), .012, .018, .006, 'acer', on, 'x', 20)        # l'agafador: una nansa triangular amb el puny vermell
    for s in (-1, 1): tubx([(0, y0 - .01, 0), (s * .02, y0 - .02, 0), (s * .062, y0 - .1, 0)], .005, 'acer', on, rodo=.012, n=8)
    rev((-.072, y0 - .105, 0), [(0, 0), (.013, 0), (.017, .005), (.0155, .03), (.018, .072), (.0155, .114), (.017, .139), (.013, .144), (0, .144)], 'vermell', on, 'x', 22)


def cobert(x, z, gir, forca):
    """Una cullera o una forquilla ajaguda, al llarg de z: una tira amb l'amplada i l'alçada de cada tros."""
    import bmesh
    from peces_cisterna import GB, obj
    F = [(-.1, .0095, .002), (-.095, .011, .002), (-.05, .007, .004), (0, .0042, .008), (.035, .004, .011)]
    F += [(.05, .011, .008), (.062, .0135, .005), (.068, .0135, .0035)] if forca else [(.05, .0095, .008), (.06, .0165, .004), (.075, .0205, .0015), (.09, .018, .002), (.099, .01, .004), (.102, .004, .005)]
    bm = bmesh.new(); files = []
    for v, w, y in F:
        c = 0 if forca or v < .048 else .0035 * w / .02
        files.append([bm.verts.new(p) for p in ((-w, y + c, v), (-w * .4, y - c, v), (w * .4, y - c, v), (w, y + c, v), (w, y + c + .0014, v), (w * .4, y - c + .0016, v), (-w * .4, y - c + .0016, v), (-w, y + c + .0014, v))])
    for A, B in zip(files, files[1:]):
        for k in range(8): bm.faces.new((A[k], A[(k + 1) % 8], B[(k + 1) % 8], B[k]))
    for f in (files[0], files[-1]): bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m = T(x, .006, z) @ R(gir, 'y'); bm.transform(GB @ m); obj('cobert', bm, 'acer', True, P['coberts'])
    if forca:
        for k in range(4): u = (-.0112 + k * .00747); en(m); tubx([(u, .0042, .066), (u, .003, .085), (u, .0055, .108)], .0016, 'acer', P['coberts'], rodo=.006, n=6); en(None)


def coberts():
    on = P['coberts'] = []; caixa((0, .003, 0), (.13, .005, .2), 'drap', on, R(.06, 'y'), bis=.002); caixa((-.012, .0055, .003), (.1, .0025, .19), 'drap', on, R(.03, 'y'), bis=.001)
    cobert(-.02, .005, math.pi + .05, False); cobert(.03, .0, math.pi - .07, True)
    rev((.02, 0, .165), [(.03, 0), (.041, .004), (.046, .013), (.0445, .023), (.038, .032), (.028, .039), (.015, .0435), (0, .045)], 'pa', on, 'y', 40)      # un panet


def plat():
    """Un plat fondo de la cantina: l'ala ampla amb el cantell rodó i un filet, el fons amb la sopa a mitges i la marca de fins on arribava. Abans eren dos cilindres (1670)."""
    on = P['plat'] = []
    rev((0, 0, 0), [(0, .004), (.058, .004), (.06, 0), (.067, 0), (.07, .005), (.092, .014), (.104, .03), (.112, .036), (.148, .043), (.1515, .0455), (.15, .048), (.146, .0475), (.112, .0405), (.101, .034), (.088, .0185), (.07, .0115), (0, .0105)], 'blanc', on, 'y', 56)
    anell((0, .0447, 0), .1375, .1405, .0012, 'vermell', on, 'y', 56)                                            # el filet de l'ala
    rev((0, .0105, 0), [(.0965, .0155), (.094, .0148), (.05, .0144), (0, .0146)], 'sopa', on, 'y', 48)
    rnd = __import__('random').Random(7)
    for k in range(9): a, r = k * 2.4, .018 + .062 * rnd.random(); caixa((r * math.cos(a), .0245, r * math.sin(a)), (.011 + .007 * rnd.random(), .006, .01), 'pa' if k % 3 else 'drap', on, R(a * 1.7, 'y'), bis=.002)


def vella():
    """Una electrovàlvula antiga: el cos de llautó amb els dos cantons roscats, la bobina amb les tres potes de l'adaptador i la rodeta d'obrir-la a mà."""
    on = P['vella'] = []; g = R(-math.pi / 2, 'z'); y = .058; en(g)      # (es fa dreta, amb el prestatge a y -0,01)
    rev((-.075, y, 0), [(0, 0), (.036, 0), (.046, .02), (.05, .075), (.046, .13), (.036, .15), (0, .15)], 'llauto', on, 'x', 28)
    for s in (-1, 1):
        rev((s * .07, y, 0), [(0, 0), (.046, 0), (.048, .004), (.048, .03), (.044, .034), (0, .034)], 'llauto', on, (s, 0, 0), 6)
        rev((s * .1, y, 0), [(.034, 0), (.034, .048), (.03, .052), (.024, .052), (.022, .01), (0, .01)], 'bronze', on, (s, 0, 0), 26)
        for k in range(6): anell((s * (.108 + k * .0072), y, 0), .033, .0365, .0035 * s, 'bronze', on, 'x', 26)
    rev((0, y + .03, 0), [(.036, 0), (.036, .03), (.044, .033), (.044, .042), (.02, .044)], 'llauto', on, 'y', 28)
    for k in range(4): a = k * math.pi / 2 + .78; hexa((.034 * math.cos(a), y + .072, .034 * math.sin(a)), .0065, .006, 'acer', on, 'y')
    rev((0, y + .074, 0), [(.03, 0), (.037, .003), (.037, .062), (.03, .066), (0, .066)], 'baquelita', on, 'y', 28)
    for k in range(3): anell((0, y + .086 + k * .017, 0), .0365, .0385, .004, 'baquelita', on, 'y', 28)
    # les tres potes: massa, senyal i encebar, en una regleta de cara a qui mira
    caixa((0, y + .105, .043), (.07, .03, .018), 'baquelita', on, bis=.003)
    for k in range(3): x = (k - 1) * .021; tubx([(x, y + .105, .05), (x, y + .105, .074)], .0034, 'llauto', on, rodo=.001, n=10); anell((x, y + .105, .052), .0034, .0068, .005, 'acer', on, 'z', 6); caixa((x, y + .127, .044), (.012, .009, .002), 'blanc', on, bis=.0005)
    rev((0, y + .14, 0), [(.011, 0), (.009, .004), (.009, .026)], 'acer', on, 'y', 14)            # la rodeta
    tubx([(.047 * math.cos(k * math.tau / 28), y + .163, .047 * math.sin(k * math.tau / 28)) for k in range(29)], .0062, 'vermell', on, rodo=.001, n=10); hexa((0, y + .166, 0), .009, .007, 'acer', on, 'y')
    for k in range(4): a = k * math.pi / 2 + .3; tubx([(.006 * math.cos(a), y + .163, .006 * math.sin(a)), (.045 * math.cos(a), y + .163, .045 * math.sin(a))], .0042, 'vermell', on, rodo=.001, n=8)
    caixa((0, y - .004, .0495), (.05, .024, .003), 'blanc', on, bis=.001); lletra(txt('nimbus4'), (0, y - .0075, .0515), .0085, 'fosc', on)
    # el peu, perquè s'aguanti dreta: un suport de planxa amb dues potes
    for s in (-1, 1): caixa((s * .045, 0, 0), (.016, .02, .09), 'fosc', on, bis=.003)
    caixa((0, -.007, 0), (.12, .006, .1), 'fosc', on, bis=.002); en(None)


def main():
    mats(); pinca(); tirador(); coberts(); plat(); vella(); llocs = aparta(P, 3.)
    if '--render' in Z.ARGS:
        return Z.imatges({'pinca': ((.2, .2, .32), (0, 0, 0), 46), 'tirador': ((3.2, -.25, .55), (3, -.4, 0), 40), 'coberts': ((6.18, .26, .32), (6, 0, .03), 46), 'plat': ((9.3, .34, .42), (9, 0, 0), 38), 'vella': ((12.45, .2, .45), (12.1, 0, 0), 38)})
    cou_oclusio('petites', {'petites': (Z.ajunta(P), 1024)}, llocs)


main()
