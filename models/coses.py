"""
Les tres coses de la pila dels filtres de Cabal que la Vet es pot endur (part 4, per fora) i que a l'epíleg són damunt de la taula de la ràdio de la
Cantimplora: la cullera de fusta, la sabata petita i el tros de pissarra. Eixugades, però encara amb fang.

    blender -b -P models/coses.py -- --render carpeta [--rapid]
    blender -b -P models/coses.py                                  public/coses

Al joc: src/gris/epileg/main.ts. Totes tres, ajagudes damunt de y = 0, de cara a +z. A la pila n'hi ha la versió senzilla (models/cabal.py, pila).
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
import zona as Z
import cuina as C
from mathutils import Matrix, Vector, noise
from peces_cisterna import caixa, rev, anell, tubx, en, lletra, loft, R, V, GB, ESPAI, obj
from cuina import G, M
from metall import cou_oclusio, aparta, T

C.LLEU = True
P = {}


def mats():
    def mat(nom, a, b_, fang, rug, esc, q=.5, gr=.0006, estira=None):
        g = G(nom); n = g.soroll(esc, 8, .65, estira=estira) if estira else g.soroll(esc, 8, .65); n2 = g.soroll(16, 8, .7); c = g.mes(g.rampa(n, .3, .7), a, b_); f = g.rampa(n2, .5, .68); c = g.mes(g.op('MULTIPLY', f, q), c, fang)
        M[nom] = g.fi(c, rug, g.op('ADD', n, g.op('MULTIPLY', f, .5)), gr, 0., pols=.1, brut=.7)
    mat('fusta', '#7d5a38', '#a9804f', '#6b5d4a', .75, 9, .45, estira=(9, 9, .8)); mat('cuiro', '#5a2f20', '#7c4630', '#7b6d58', .6, 22, .55); mat('sola', '#241f1b', '#38312a', '#6b5d4a', .85, 20, .6)
    mat('folre', '#a8977a', '#c2b194', '#7b6d58', .95, 40, .4); mat('cordo', '#8c7b5e', '#a8977a', '#6b5d4a', .95, 60, .4); mat('pedra', '#1f2527', '#30383a', '#6f6a5e', .55, 14, .4); mat('guix', '#d9d6cb', '#efece2', '#a7a294', .95, 50, .2); mat('llauto', '#8a6a30', '#b08a44', '#4a3f2c', .4, 14, .5)


def cullera():
    """Una cullera de cuina, d'olivera: el mànec una mica tort i la pala buidada, amb la vora gastada d'un costat."""
    on = P['cullera'] = []; bm = bmesh.new(); F = []; n, m = 46, 20
    for i in range(n + 1):
        u = i / n; x = -.15 + .3 * u; k = max(0, (u - .7) / .3)
        w = .0068 + .0016 * math.cos(u * 9) if u < .66 else .0068 + (.027 - .0068) * math.sin(min(1, (u - .66) / .2) * math.pi / 2) if u < .86 else .027 * math.sqrt(max(0, 1 - ((u - .86) / .142) ** 2))
        h = .0062 if u < .62 else .0062 + .0035 * math.sin((u - .62) / .38 * math.pi); z = .004 * math.sin(u * 3.2) - .002; f = []
        for j in range(m):
            a = j * math.tau / m; q = math.cos(a); s = math.sin(a); y = .0125 + .006 * math.sin(u * 3) + s * h
            if s > .2 and k > .04: y -= .0095 * min(1, k * 4) * min(1, (1 - k) * 5) * (1 - abs(q) ** 3)          # el buit de la pala
            f.append(bm.verts.new((x, y, z + q * w - (.0025 * max(0, q) if u > .9 else 0))))
        F.append(f)
    for A, B in zip(F, F[1:]): [bm.faces.new((A[j], A[(j + 1) % m], B[(j + 1) % m], B[j])) for j in range(m)]
    bm.faces.new(F[0]); bm.faces.new(F[-1][::-1]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0002); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('cullera', bm, 'fusta', True, on)
    en(T(-.1455, .0128, -.0005)); anell((0, 0, 0), .0072, .0084, .006, 'fusta', on, 'x', 18); tubx([(.006, .008, .004), (-.02, .004, .012), (-.045, -.0105, .03), (-.03, -.0112, .05), (.0, -.0112, .042), (.006, -.0, .008)], .0011, 'cordo', on, rodo=.012, n=6); en(None)


def sabata():
    """Una sabata de criatura (la dreta), de pell, amb la sivella i la tira deslligada. La sola, plana; l'altra no hi és."""
    on = P['sabata'] = []; L = .148
    def planta(u):      # (mig, mitja amplada) al llarg de la sola: taló, pont i punta
        w = .0225 * (1 - max(0, (.12 - u) / .12) ** 2) ** .5 if u < .12 else .0225 - .0035 * math.sin((u - .12) / .4 * math.pi) if u < .52 else .0225 + .0055 * math.sin((u - .52) / .32 * math.pi / 2) if u < .84 else .028 * (1 - ((u - .84) / .163) ** 2) ** .5
        return .005 * math.sin(max(0, u - .4) * 2.4), max(.0015, w)
    n, m = 36, 24
    def cos(nom, mat, y0, y1, gr):
        bm = bmesh.new(); F = []
        for i in range(n + 1):
            u = i / n; c, w = planta(u); f = [bm.verts.new((c + math.cos(a) * (w + gr), y1(u) if math.sin(a) > 0 else y0(u), -L / 2 + u * L + 0)) for a in (.35, math.pi - .35, math.pi + .35, -.35)]; F.append(f)
        for A, B in zip(F, F[1:]): [bm.faces.new((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j])) for j in range(4)]
        bm.faces.new(F[0]); bm.faces.new(F[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj(nom, bm, mat, False, on)
    puja = lambda u: .004 * max(0, (u - .75) / .25) ** 2; talo = lambda u: 0 if u < .3 else .005 + puja(u)
    cos('sola', 'sola', talo, lambda u: .0105 + puja(u), .0022)
    # l'empenya: la punta tancada i, enrere, oberta (la boca), amb gruix i el folre a dins
    alt = lambda u: .044 - .006 * math.sin(min(1, u / .5) * math.pi) if u < .5 else .044 - .021 * ((u - .5) / .5) ** 1.25
    def pell(gr, mat, nom, inv):
        bm = bmesh.new(); F = []
        for i in range(n + 1):
            u = i / n; c, w = planta(u); h = alt(u) if u < .985 else alt(u) * .7; tanca = min(1, max(0, (u - .56) / .07)); f = []
            for j in range(m + 1):
                t = j / m * 2 - 1; s = 1 if t > 0 else -1; a = abs(t); lim = .52 + .48 * tanca      # (fins on puja la pell per cada costat: a la punta es toquen)
                a = 1 - (1 - a); b_ = (1 - a) * math.pi / 2 * lim; x = s * math.cos(b_) ** .75 * (w + .001 - gr); y = .0095 + puja(u) + math.sin(b_) ** .85 * (h - gr) / (math.sin(math.pi / 2 * lim) ** .85) * (1 if tanca > 0 else 1)
                # (de la vora de la sola, amunt; t = ±1 són les vores de baix i t = 0, la boca o el mig de la punta)
                y += .0012 * noise.noise(Vector((x * 60, y * 60, u * 9))); f.append(bm.verts.new((c + x, y, -L / 2 + u * L)))
            F.append(f)
        for i, (A, B) in enumerate(zip(F, F[1:])):
            for j in range(m):
                if j in (m // 2 - 1, m // 2) and i / n < .56: continue
                bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
        # el taló, tancat
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0003); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); 
        if inv: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.transform(GB); obj(nom, bm, mat, True, on)
    pell(0, 'cuiro', 'pell', False); pell(.0016, 'folre', 'folre', True); caixa((0, .012, -.018), (.036, .002, .09), 'folre', on, bis=.001)
    vora = [(planta(i / 20)[0] + s * (math.cos(math.pi / 2 * .52) ** .75) * planta(i / 20)[1], .0098 + alt(i / 20), -L / 2 + i / 20 * L) for s, r in ((1, range(11, 0, -1)), (-1, range(1, 12))) for i in r]; tubx(vora, .0013, 'cuiro', on, rodo=.004, n=8)
    tubx([(.0235, .03, .004), (.018, .043, .006), (0, .0485, .008), (-.02, .043, .011), (-.04, .02, .02), (-.052, .0035, .028)], .0023, 'cuiro', on, rodo=.01, n=8)      # la tira, deslligada
    en(T(.0245, .031, .0045) @ R(1.15, 'z')); tubx([(-.007, 0, -.006), (.007, 0, -.006), (.007, 0, .006), (-.007, 0, .006), (-.007, 0, -.006)], .0011, 'llauto', on, rodo=.002, n=8); tubx([(-.007, .0005, 0), (.007, .0012, 0)], .0008, 'llauto', on, rodo=.001, n=6); en(None)


def pissarra():
    """Un tros de pissarra d'escola: dos cantons trencats, un tros del marc i, a mig esborrar, el que hi havia escrit."""
    on = P['pissarra'] = []; bm = bmesh.new(); vs = [(-.095, -.062), (.02, -.066), (.038, -.05), (.061, -.041), (.07, -.012), (.092, .008), (.088, .06), (-.095, .06)]; a = [bm.verts.new((x, .0, z)) for x, z in vs]; f = bm.faces.new(a)
    e_ = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e_['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, .0062, 0)); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.0009, segments=2, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ T(0, .004, 0)); obj('pedra', bm, 'pedra', False, on)
    caixa((-.004, .0075, -.066 + .13), (.186, .015, .015), 'fusta', on, bis=.0025); caixa((-.099, .0075, .001), (.015, .015, .126), 'fusta', on, bis=.0025); [rev((-.099, .0145, z), [(.0022, 0), (.0022, .0012), (0, .0016)], 'llauto', on, 'y', 12) for z in (.058, .068)]
    en(T(-.01, .0097, .012) @ R(-math.pi / 2, 'x')); lletra('a b c', (-.012, .022, 0), .042, 'guix', on); lletra('a b', (-.03, -.02, 0), .036, 'guix', on); en(None)


def main():
    mats(); cullera(); sabata(); pissarra(); llocs = aparta(P, 1.)
    if '--render' in Z.ARGS: return Z.imatges({k: ((x + dx, .2, .24), (x, .015, 0), 42) for (k, (x, _, _)), dx in zip(llocs.items(), (.06, .12, .04))})
    cou_oclusio('coses', {'coses': (Z.ajunta(P), 1024)}, llocs)


main()
