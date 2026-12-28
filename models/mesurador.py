"""
El mesurador de cabal de la Kessel, a la riba del riu de darrere la presa (1770): un dau de formigó, el peu, la caixa amb l'esfera i el braç que
aguanta el molinet a dins de l'aigua.

    blender -b -P models/mesurador.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/mesurador.py                                               public/mesurador

Al joc: src/gris/mesurador.ts. `peu`: l'origen, a terra; l'esfera mira a +z i el riu és a -z. `agulla`: l'eix, al centre de l'esfera (apunta amunt).
`molinet`: l'eix vertical, a l'alçada de les cassoletes.
"""
import math, os, sys
import bmesh
from mathutils import noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from cuina import G, M
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, R, V, GB, obj
from metall import planxa, cou_oclusio, aparta, T

C.LLEU = True
P = {'peu': [], 'agulla': [], 'molinet': []}
ESFERA, MOLINET, ZERO = (0, 1.36, .105), (0, -.08, -1.85), 2.1             # (també a mesurador.ts)


def mats():
    def pintat(nom, a, b_, rov, gasta, q=.6, rug=.5):
        g = G(nom); n1, n2 = g.soroll(6, 6), g.soroll(24, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.006), .35)), .64, .75); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .001, 0., gasta=gasta, quantgasta=.85, pols=.3, brut=.85)
    def simple(nom, a, b_, rug, met=0., esc=20, brut=.7, gasta=None, pols=.2):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0004, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    pintat('gris', '#6b7476', '#7c8587', '#6a4028', '#a5a8a8'); pintat('vermell', '#94331f', '#ab4029', '#4a2a1c', '#8d8a84', .4)
    simple('galva', '#767c7e', '#8f9597', .5, .3, 9, .9, '#b5b8b8'); simple('acer', '#7f8386', '#a0a4a6', .36, .4); simple('fosc', '#1c1e20', '#2a2d2f', .55); simple('esfera', '#d2ccba', '#ddd8c8', .6, esc=5, brut=.5, pols=.1)
    g = G('formigo'); n, m_ = g.soroll(1.6, 7), g.soroll(26, 7, .7); col = g.mes(g.rampa(n, .3, .7), '#77726a', '#969086'); col = g.mes(g.op('MULTIPLY', g.rampa(m_, .58, .7), .5), col, '#55514a'); M['formigo'] = g.fi(col, .93, m_, .0025, pols=.4, brut=.9)


def peu():
    on = P['peu']; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)                                    # el dau, amb les arestes menjades
    for v in bm.verts: v.co = V((v.co.x * .52, v.co.y * .7 - .23, v.co.z * .52))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.02, segments=2, affect='EDGES'); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)
    for v in bm.verts: v.co += noise.noise_vector(v.co * 9) * .012
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('dau', bm, 'formigo', True, on)
    y0 = .12; caixa((0, y0 + .006, 0), (.24, .012, .24), 'galva', on, bis=.003)
    for x in (-.09, .09):
        for z in (-.09, .09): hexa((x, y0 + .012, z), .016, .014, 'acer', on, 'y'); rev((x, y0 + .012, z), [(.006, 0), (.006, .03), (0, .032)], 'acer', on, 'y', 10)
    rev((0, y0 + .012, 0), [(.062, 0), (.062, .012), (.05, .02), (.044, .024), (.044, .93), (.05, .935), (.05, .965), (0, .965)], 'galva', on, 'y', 28)
    for k in range(4): a = k * math.pi / 2 + math.pi / 4; caixa((.07 * math.cos(a), y0 + .055, .07 * math.sin(a)), (.06, .09, .008), 'galva', on, R(-a, 'y'), .002)
    # la caixa, amb la tapa, les frontisses i la teuladeta
    caixa((0, 1.3, 0), (.32, .46, .15), 'gris', on, bis=.012); caixa((0, 1.3, .08), (.3, .44, .014), 'gris', on, bis=.005)
    for y in (1.17, 1.43): rev((-.157, y - .025, .078), [(0, 0), (.009, 0), (.009, .05), (0, .05)], 'acer', on, 'y', 12)
    caixa((.158, 1.3, .075), (.018, .05, .03), 'acer', on, bis=.004); caixa((0, 1.547, .02), (.38, .012, .25), 'gris', on, R(-.1, 'x'), .003); [caixa((x, 1.537, 0), (.02, .03, .12), 'gris', on, bis=.003) for x in (-.12, .12)]
    for x in (-.12, .12):
        for y in (1.115, 1.485): rev((x, y, .087), [(.009, 0), (.008, .004), (0, .006)], 'acer', on, 'z', 12, base=False)
    # l'esfera: el cèrcol, el fons clar, les ratlles (la del zero, vermella) i un arc prim
    ex, ey, ez = ESFERA; rev((ex, ey, .086), [(.125, 0), (.125, .026), (.119, .032), (.111, .032), (.108, .024), (.108, .006)], 'acer', on, 'z', 48, tapa=False, base=False); disc((ex, ey, .087), .109, .004, 'esfera', on, 'z', 48)
    for k in range(21):
        a = math.pi / 2 + ZERO - k / 20 * 2 * ZERO; gran = k % 5 == 0; l = .026 if gran else .014; r = .098 - l / 2
        caixa((ex + r * math.cos(a), ey + r * math.sin(a), .0915), (l, .0055 if gran else .0028, .0016), 'vermell' if k == 0 else 'fosc', on, R(a, 'z'), 0)
    tubx([(ex + .099 * math.cos(a), ey + .099 * math.sin(a), .0912) for a in [math.pi / 2 + ZERO - k / 40 * 2 * ZERO for k in range(41)]], .0011, 'fosc', on, rodo=.001, n=5)
    rev((ex, ey, .091), [(.012, 0), (.012, .005), (0, .005)], 'fosc', on, 'z', 20); caixa((0, 1.155, .0895), (.255, .083, .006), 'galva', on, bis=.002)
    # el braç cap al riu, el tornapunta i el tub que baixa a l'aigua
    mx, my, mz = MOLINET; tubx([(0, .86, -.03), (0, .86, mz)], .026, 'galva', on, rodo=.001, n=18); tubx([(0, .34, -.03), (0, .84, -.95)], .015, 'galva', on, rodo=.001, n=12)
    for y in (.86, .35): rev((0, y - .03, 0), [(.046, 0), (.056, .002), (.056, .058), (.046, .06)], 'acer', on, 'y', 28, tapa=False, base=False)
    rev((0, .82, mz), [(0, 0), (.04, 0), (.04, .08), (0, .08)], 'gris', on, 'y', 20); rev((0, my + .1, mz), [(0, 0), (.016, 0), (.016, .74 - my), (0, .74 - my)], 'acer', on, 'y', 14)
    tubx([(.02, .9, mz + .02), (.03, .92, mz + .3), (.028, .885, -1.0), (.03, .9, -.4), (.03, 1.0, -.12), (.03, 1.14, -.074)], .006, 'fosc', on, rodo=.05, n=8)      # el cable
    for z in (-1.5, -1.0, -.5): rev((0, .86, z), [(.027, 0), (.033, 0), (.033, .012), (.027, .012)], 'fosc', on, 'z', 18, tapa=False, base=False)


def agulla():
    on = P['agulla']; bm = bmesh.new(); f = [(-.0045, -.026), (.0045, -.026), (.0035, .06), (0, .086), (-.0035, .06)]
    a = [bm.verts.new((x, y, -.0012)) for x, y in f]; b = [bm.verts.new((x, y, .0012)) for x, y in f]; bm.faces.new(a[::-1]); bm.faces.new(b)
    for k in range(5): q = (k + 1) % 5; bm.faces.new((a[k], a[q], b[q], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('agulla', bm, 'vermell', on=on); rev((0, 0, 0), [(.009, 0), (.008, .005), (0, .006)], 'fosc', on, 'z', 18, base=False)


def molinet():
    on = P['molinet']; rev((0, -.05, 0), [(0, 0), (.022, .006), (.022, .1), (.016, .115), (0, .115)], 'acer', on, 'y', 18)
    for k in range(4):
        a = k * math.pi / 2; c, s = math.cos(a), math.sin(a); tubx([(.018 * c, 0, .018 * s), (.17 * c, 0, .17 * s)], .006, 'acer', on, rodo=.001, n=8)
        rev((.2 * c, 0, .2 * s), [(.05, -.002), (.046, .018), (.034, .036), (.018, .046), (0, .05), (0, .046), (.016, .042), (.031, .032), (.042, .016), (.046, -.002), (.05, -.002)], 'vermell' if k == 0 else 'galva', on, (-s, 0, c), 20, tapa=False, base=False)


def main():
    mats(); peu(); agulla(); molinet(); llocs = aparta(P, 4.)
    if '--render' in Z.ARGS:
        X = lambda n, p: (llocs[n][0] + p[0], p[1], p[2])
        return Z.imatges({n: (X(q, a), X(q, b), f) for n, q, a, b, f in (('tot', 'peu', (1.9, 1.5, 1.6), (0, .7, -.7), 52), ('esfera', 'peu', (.25, 1.45, .75), (0, 1.32, 0), 40), ('molinet', 'molinet', (.4, .35, .5), (0, 0, 0), 45))})
    cou_oclusio('mesurador', {'mesurador': (Z.ajunta({k: v for k, v in P.items()}), 1024)}, llocs)


main()
