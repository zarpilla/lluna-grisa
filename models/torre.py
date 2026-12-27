"""
El que es mira de prop al camp de Cabal i que a models/cabal.py era massa senzill: l'andana de la torre de pujada, d'on surten les llançadores
(src/gris/cabal/enlairament.ts), i la pila dels filtres, amb el que ha arribat de Lessa aquesta setmana.

    blender -b -P models/torre.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/torre.py                                    public/torre
    python3 models/repara_uv.py torre pila                           (després de coure: les pedretes, que no quedin negres)
    node eines/comprimeix.mjs torre                                  (al final: el .glb, de 14,7 MB a 4,6; si no, ho fa sol `npm run build`)

L'andana i la mànega tenen l'origen al peu de la torre (la de cabal.py, amb el braç cap a +x); la mànega penja del broc i es plega amb l'escala y. La pila,
al mig i a terra; el rastre de Lessa baixa cap a (-x, +z), i a baix hi ha tres llocs buits, on el joc posa la cullera, la sabata i la pissarra
(models/coses.py).
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import cabal as K
from cabal import monticle, tubx
from peces_cisterna import caixa, rev, anell, disc, hexa, en, lletra, loft, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import cou_oclusio, T
from textos import text as txt

PI, TAU = math.pi, math.tau
ATLES = {'torre': {}, 'pila': {}}; MIDES = {'torre': 2048, 'pila': 2560}
H, BROC, Y0 = 24., 24.9, 20.9          # la torre, el broc i el pis de l'andana


def peca(a, n): ATLES[a][n] = []; en(None); return ATLES[a][n]


def mats():
    K.mats()
    def terros(nom, a, b_, esc, rug=.95, gr=.02, c=None, estira=None): g = G(nom); n = g.soroll(esc, 9, .7, estira=estira) if estira else g.soroll(esc, 9, .7); col = g.mes(g.rampa(n, .32, .68), a, b_); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(esc * 5, 7, .7), .5, .7), .5), col, c or b_); M[nom] = g.fi(col, rug, g.op('ADD', n, g.op('MULTIPLY', g.soroll(esc * 9, 6), .3)), gr, 0, pols=0, brut=.5)
    terros('closca_r', '#a86f5c', '#cda08a', 7., .45, .004, '#e3cdb8'); terros('closca_n', '#1d2430', '#38465a', 8., .3, .004, '#7f8a94'); terros('alga_', '#33421f', '#5c6b2f', 5., .55, .006, '#8a8c48'); terros('alga_r', '#4a2320', '#6d3a2e', 5., .55, .006, '#8c6a4a')
    terros('fang_m', '#3a3026', '#54483a', 2.4, .38, .03, '#2a231b'); terros('test', '#8a4b30', '#a7633f', 6., .85, .003, '#6f5b4a'); terros('esmalt', '#d6d3c6', '#e6e3d8', 5., .3, .001, '#8a7a66'); terros('cremat', '#232220', '#34312d', 1.2, .8, .004, '#55504a')
    terros('fusta_p', '#4b6a63', '#64867c', 3., .75, .003, '#8b7a5e', (6, 6, .8)); terros('paper', '#c9bfa4', '#ded6bd', 9., .95, .002, '#8c7f66')


# ─── L'andana de la torre de pujada ──────────────────────────────────────────

def andana():
    on = peca('torre', 'andana'); x0, x1, w = 5.4, 13.8, 3.5; xm = (x0 + x1) / 2; pot = lambda t: 5.4 - 2.9 * t      # (la mitja amplada de la torre, a l'alçada t·H)
    # el pis: marc, bigues i reixa; al mig, la planxa gruixuda, cremada, que aguanta el vapor
    for s in (-1, 1): caixa((xm, Y0 - .2, s * w), (x1 - x0, .4, .16), 'p_ferro', on, bis=.02); caixa((xm, Y0 - .02, s * w), (x1 - x0 + .1, .05, .34), 'galva', on, bis=.01)
    for x in (x0, x0 + 2.8, x1 - 2.8, x1): caixa((x, Y0 - .22, 0), (.16, .36, w * 2), 'p_ferro', on, bis=.02)
    for k in range(56):
        z = -w + .13 + k * (2 * w - .26) / 55
        if abs(z) > 1.75: caixa((xm, Y0 - .035, z), (x1 - x0 - .1, .06, .022), 'galva', on, bis=0)
        else: [caixa((x, Y0 - .035, z), (1.35, .06, .022), 'galva', on, bis=0) for x in (x0 + .72, x1 - .72)]
    for k in range(22): caixa((x0 + .2 + k * (x1 - x0 - .4) / 21, Y0 - .06, 0), (.03, .04, 2 * w - .1), 'galva', on, bis=0)
    for i in range(4):
        for j in (-1, 1): caixa((x0 + 1.4 + .7 + i * 1.4, Y0 + .005, j * .88), (1.38, .05, 1.73), 'cremat', on, bis=.012); [hexa((x0 + 1.4 + .7 + i * 1.4 + a * .6, Y0 + .03, j * .88 + b * .78), .03, .02, 'ferro', on, 'y') for a in (-1, 1) for b in (-1, 1)]
    # la vora, de franges
    for s in (-1, 1): [caixa((x0 + .3 + k * .6, Y0 + .022, s * (w - .02)), (.3, .012, .3), 'groc' if k % 2 == 0 else 'negre', on, bis=0) for k in range(14)]
    for k in range(12): caixa((x1 - .02, Y0 + .022, -w + .3 + k * .582), (.3, .012, .3), 'groc' if k % 2 else 'negre', on, bis=0)
    # les baranes dels costats; la punta, oberta
    for s in (-1, 1):
        for x in [x0 + k * 1.68 for k in range(5)]: tubx([(x, Y0, s * (w + .06)), (x, Y0 + 1.05, s * (w + .06))], .03, 'groc', on, n=8)
        for y in (.55, 1.05): tubx([(x0, Y0 + y, s * (w + .06)), (x0 + 6.72, Y0 + y, s * (w + .06))], .028, 'groc', on, n=8)
        caixa((x0 + 3.36, Y0 + .1, s * (w + .06)), (6.72, .16, .02), 'galva', on, bis=0)
    # la passera fins a la torre
    a = pot(Y0 / H); caixa(((a + x0) / 2, Y0 - .1, 0), (x0 - a + .3, .16, 1.7), 'galva', on, bis=.01); [tubx([(a - .3, Y0 + y, s * .82), (x0, Y0 + y, s * .82)], .028, 'groc', on, n=8) for s in (-1, 1) for y in (.55, 1.05)]
    # els puntals: del cantell de l'andana a les potes de la torre
    for s in (-1, 1):
        t1, t2 = .54, .70; tubx([(x1 - .9, Y0 - .35, s * (w - .15)), (pot(t1), H * t1, s * pot(t1))], .15, 'p_ferro', on, n=10); tubx([(x0 + 3.2, Y0 - .35, s * (w - .15)), (pot(t2), H * t2, s * pot(t2))], .11, 'p_ferro', on, n=8)
        tubx([(x0 + .2, Y0 - .3, s * w), (a, Y0 - .3, s * a)], .12, 'p_ferro', on, n=8); m = V((x1 - .9, Y0 - .35, s * (w - .15))).lerp(V((pot(t1), H * t1, s * pot(t1))), .45); tubx([tuple(m), (x0 + 3.2, Y0 - .35, s * (w - .15))], .07, 'p_ferro', on, n=8)
    m = [V((x1 - .9, Y0 - .35, s * (w - .15))).lerp(V((pot(.54), H * .54, s * pot(.54))), .45) for s in (-1, 1)]; tubx([tuple(m[0]), tuple(m[1])], .07, 'p_ferro', on, n=8)
    # el rètol, a la banda del camp (-z) i a l'altra
    for s in (-1, 1):
        en(T(xm, Y0 - .95, s * (w + .1)) @ (R(PI, 'y') if s < 0 else Matrix())); caixa((0, 0, 0), (6.2, 1.15, .08), 'p_franja', on, bis=.02); caixa((0, .5, .03), (6.1, .04, .06), 'blanc', on, bis=0); caixa((0, -.5, .03), (6.1, .04, .06), 'blanc', on, bis=0); lletra(txt('aiguaNimbus'), (.35, 0, .05), .74, 'blanc', on)
        caixa((-2.72, -.08, .05), (.12, .5, .02), 'blanc', on, bis=0); [caixa((-2.72 + k * .13, .13, .05), (.12, .42, .02), 'blanc', on, R(k * .75), 0) for k in (-1, 1)]; en(None); [caixa((xm + q * 2.6, Y0 - .4, s * (w + .06)), (.08, .3, .06), 'p_ferro', on, bis=.01) for q in (-1, 1)]
    # la bomba, el quadre i les mànegues enrotllades, a tocar de la passera
    caixa((x0 + .5, Y0 + .62, -2.5), (.75, 1.2, 1.1), 'blau', on, bis=.03); [rev((x0 + .9, Y0 + .95, z), [(.11, 0), (.11, .03), (.09, .035), (0, .03)], 'blanc', on, 'x', 18) for z in (-2.75, -2.35)]; [anell((x0 + .89, Y0 + .95, z), .105, .13, .05, 'ferro', on, 'x', 18) for z in (-2.75, -2.35)]; [caixa((x0 + .5, Y0 + .3 + k * .07, -1.94), (.5, .025, .02), 'ferro', on, bis=0) for k in range(5)]
    tubx([(x0 + .3, Y0 + 1.2, -2.5), (x0 + .3, Y0 + 1.75, -2.5), (1.6, Y0 + 1.75, -1.1), (1., Y0 + 1.75, -.6)], .09, 'blau', on, rodo=.3, n=10)
    for k in range(4): anell((x0 + .55, Y0 + .06 + k * .1, 2.5), .32, .45, .095, 'goma', on, 'y', 26)
    rev((x0 + .55, Y0, 2.5), [(.06, 0), (.06, .75), (0, .78)], 'groc', on, 'y', 12)
    # l'escala, per dins de la torre
    [tubx([(1.75, .3, s * .24), (1.75, Y0 + .9, s * .24)], .026, 'groc', on, n=6) for s in (-1, 1)]; [tubx([(1.75, .5 + k * .32, -.24), (1.75, .5 + k * .32, .24)], .016, 'galva', on, n=6) for k in range(64)]; [tubx([(1.15, y, 0), (1.75, y, 0)], .03, 'p_ferro', on, n=6) for y in range(2, 21, 3)]
    # els sòcols dels llums, i els llums
    ll = peca('torre', 'llums_a')
    for x, z in [(x0 + .35, s * (w - .3)) for s in (-1, 1)] + [(x1 - .3, z) for z in (-w + .3, -1.15, 1.15, w - .3)] + [(xm, s * (w - .3)) for s in (-1, 1)]: rev((x, Y0 + .01, z), [(.14, 0), (.14, .04), (.1, .06), (0, .06)], 'ferro', on, 'y', 18); rev((x, Y0 + .06, z), [(.085, 0), (.085, .05), (.06, .09), (0, .1)], 'blanc', ll, 'y', 16)


def manega():
    """Del broc al sostre de la llançadora: la manxa i la boca, que s'hi clava."""
    on = peca('torre', 'manega_t'); p = []; n = 9
    for k in range(n): y = -.02 - k * .055; p += [(.27, y), (.34, y - .014), (.34, y - .03), (.27, y - .044)]
    en(T(9.6, 0, 0)); rev((0, 0, 0), [(r, y) for r, y in p][::-1], 'goma', on, 'y', 28); rev((0, -.5, 0), [(.3, -.05), (.42, -.05), (.42, .0), (.3, .02)], 'galva', on, 'y', 28); rev((0, -.5, 0), [(.24, -.22), (.36, -.2), (.36, -.05), (.24, -.05)], 'blau', on, 'y', 28)
    [caixa((.39 * math.cos(a), -.6, .39 * math.sin(a)), (.05, .2, .09), 'acer', on, R(-a, 'y'), .01) for a in (.4, .4 + TAU / 3, .4 + 2 * TAU / 3)]; en(None)


# ─── La pila dels filtres ────────────────────────────────────────────────────

def graella(f, nu, nv, mat, on, suau=True, gruix=0.):
    """Una pell f(u, v) -> punt, amb u i v de 0 a 1; de dues cares (o amb gruix)."""
    bm = bmesh.new(); P_ = [[bm.verts.new(f(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv): bm.faces.new((P_[i][j], P_[i + 1][j], P_[i + 1][j + 1], P_[i][j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=gruix or .004); bm.transform(GB @ ESPAI[0]); return obj('g', bm, mat, suau, on)


def ventall(r, mat, on):
    """Una petxina de pelegrí: les costelles surten de la frontissa."""
    def f(u, v): a = (u - .5) * 2.5; k = 1 - .1 * abs(math.sin(u * PI * 9)); q = r * v * k * (1 - .1 * (2 * u - 1) ** 2); return V((math.sin(a) * q, math.cos(a) * q - r * .5, r * (.42 * math.sin(v * 2.6) * (1 - .7 * (2 * u - 1) ** 2) + .03 * v * math.cos(u * PI * 18))))
    graella(f, 18, 3, mat, on); caixa((0, -r * .5, r * .05), (r * .5, r * .16, r * .08), mat, on, bis=r * .02)


def cargol(r, mat, on, voltes=3.2, alt=1.5):
    ps, rs = [], []
    for k in range(int(voltes * 16) + 1):
        a = k / 16 * TAU; q = 1 - k / (voltes * 16); g = r * (.06 + .94 * q ** 1.15); ps.append((math.cos(a) * g * .52, r * alt * (1 - q ** .8) , math.sin(a) * g * .52)); rs.append((g * .5, g * .46))
    loft(ps[::2], rs[::2], mat, on, 9)


def musclo(l, on):
    def f(u, v): a = u * TAU; w = l * .24 * math.sin(PI * min(1, v ** .72)); return V((math.cos(a) * w, (v - .5) * l, max(0, math.sin(a)) * w * .8 + .1 * l * (math.sin(a) > 0)))
    graella(f, 10, 5, 'closca_n', on)


def alga(l, w, mat, on, llavor):
    """Una cinta que s'estira pendent avall, amb la vora arrissada."""
    o = Vector((llavor * 3.1, 0, 0)); f = lambda u, v: V(((u - .5) * w * (1 - .75 * v ** 2) + .16 * l * noise.noise(o + Vector((0, v * 1.7, 0))), .1 - l * v, .035 + .05 * abs(2 * u - 1) * math.sin(v * 24 + llavor + u * 3) * w * 6 + .05 * noise.noise(o + Vector((5, v * 5, 0)))))
    graella(f, 2, 12, mat, on)


def pila():
    """El que els filtres no deixen passar: una capa de cada món i, a sobre, un rastre moll que baixa fins a terra, amb el que ha arribat de Lessa."""
    on = peca('pila', 'pila_f'); rnd = random.Random(21); H_, RP = 5.2, 7.; g0 = 3 * PI / 4; m0 = monticle(on, RP, H_, 'munt', 3, 128, 44)
    # sobre la superfície de debò: un raig cap avall, i la +z del que s'hi posa, cap enfora (+y, pendent amunt)
    bv = [BVHTree.FromObject(m0, bpy.context.evaluated_depsgraph_get())]; JG = GB.inverted()
    def a(y, g_, enf=.0, gir=0., dret=0.):
        q = RP * max(.02, 1 - y / H_) ** .87; h = next(h for h in (bv[0].ray_cast(GB @ V((math.cos(g_) * q * f, 9, math.sin(g_) * q * f)), (GB @ V((0, -1, 0))).normalized()) for f in (1, .97, .94, .9, .85, .8, .7)) if h[0]); p, n = JG @ h[0], (JG @ h[1]).normalized(); n = n if n.y > 0 else -n
        z = n.lerp(V((0, 1, 0)), dret).normalized(); x = V((0, 1, 0)).cross(z); x = x.normalized() if x.length > .05 else V((1, 0, 0)); y_ = z.cross(x); m = Matrix(((x.x, y_.x, z.x), (x.y, y_.y, z.y), (x.z, y_.z, z.z))).to_4x4(); return T(*(p + n * enf)) @ m @ R(gir, 'z')
    lluny = lambda g_, q=.34: abs((g_ - g0 + PI) % TAU - PI) > q      # fora del rastre
    ang = lambda q=.34: next(g_ for g_ in iter(lambda: g0 + rnd.gauss(0, .95) if rnd.random() < .6 else rnd.uniform(0, TAU), None) if lluny(g_, q))      # (el davant, on s'hi arriba, més ple)
    # Aqua: petxines, cargols, musclos i algues que pengen
    for k in range(230):
        en(a(rnd.uniform(.06, 1.45), ang(.27), .0, rnd.uniform(0, 6)) @ R(rnd.uniform(-.6, .6), 'x')); r = rnd.uniform(.06, .2); t = k % 5
        if t < 2: ventall(r, 'closca_r' if k % 3 else 'closca_', on)
        elif t == 2: cargol(r * .8, 'closca_', on, 3.2, rnd.uniform(1.2, 2.2))
        else: musclo(r * 1.5, on)
    for k in range(130): en(a(rnd.uniform(.45, 1.6), ang(.36), .02, rnd.uniform(-.9, .9))); alga(rnd.uniform(.35, 1.1), rnd.uniform(.05, .13), 'alga_r' if k % 4 == 0 else 'alga_', on, k)
    # Ferrum: ferralla
    for k in range(120):
        en(a(rnd.uniform(1.55, 2.8), ang(), .03, rnd.uniform(0, 6)) @ R(rnd.uniform(-.8, .8), 'x')); t = k % 5; m = rnd.choice(('p_ferro', 'ferro', 'p_ferrum', 'coure', 'p_ferrum'))
        if t == 0: tubx([(-rnd.uniform(.3, .8), 0, .05), (0, rnd.uniform(-.1, .1), .1), (rnd.uniform(.3, .9), 0, .12)], rnd.uniform(.025, .06), m, on, n=10)
        elif t == 1: r = rnd.uniform(.14, .3); anell((0, 0, 0), r * .78, r, .07, m, on, 'z', 24); anell((0, 0, 0), r * .14, r * .3, .09, m, on, 'z', 14); [caixa((math.cos(b) * r * .54, math.sin(b) * r * .54, .035), (r * .55, r * .12, .04), m, on, R(b), .004) for b in (0, TAU / 3, 2 * TAU / 3)]; [caixa((math.cos(TAU * j / 14) * r * 1.03, math.sin(TAU * j / 14) * r * 1.03, .035), (.05, .035, .06), m, on, R(TAU * j / 14), 0) for j in range(14)]
        elif t == 2: w = rnd.uniform(.3, .8); h = rnd.uniform(.25, .5); o = rnd.uniform(0, 9); graella(lambda u, v: V(((u - .5) * w, (v - .5) * h, .06 + .09 * noise.noise(Vector((u * 2 + o, v * 2, 0))))), 8, 6, m, on, False, .012); [hexa((s * w * .42, q * h * .38, .06), .02, .03, 'ferro', on) for s in (-1, 1) for q in (-1, 1)]
        elif t == 3: l = rnd.uniform(.5, 1.1); [caixa((0, s * .05, .08), (l, .018, .1 if s else .02), m, on, bis=.004) for s in (-1, 0, 1)]
        else: b = [(.12 * math.cos(q) * (1 + q * .02), .12 * math.sin(q) * (1 + q * .02), .02 + q * .012) for q in [j * .5 for j in range(44)]]; tubx(b, .012, 'coure', on, rodo=.01, n=6)
    # Terra-2: palla, a grapats, posts i un cistell
    for k in range(150):
        en(a(rnd.uniform(2.75, 4.15), ang(.3), .0, rnd.uniform(0, 6)) @ R(rnd.uniform(-.5, .5), 'x')); l = rnd.uniform(.3, .75)
        if k % 6: [tubx([(-l / 2 + rnd.uniform(-.1, .1), j * .022 - .08, .02), (rnd.uniform(-.05, .05), j * .026 - .09, .07 + .03 * (j % 3)), (l / 2 + rnd.uniform(-.1, .1), j * .03 - .1, .02 + rnd.uniform(0, .06))], .0065, 'palla', on, rodo=.001, n=4) for j in range(7)]
        else: caixa((0, 0, .06), (l * 1.6, .13, .035), 'fusta_v', on, bis=.006)
    for g_ in (.6, 4.6): en(a(3.3, g_, .1, .6, .3)); [anell((0, 0, k * .045), .19 + .008 * k, .215 + .008 * k, .04, 'palla', on, 'z', 22) for k in range(7)]; disc((0, 0, 0), .2, .02, 'palla', on, 'z', 22)
    # el rastre de Lessa: fang moll, del cim fins a terra
    def rast(u, v):
        y = 5.1 * (1 - v) ** 1.0 + .02; s_ = 2 * u - 1; g_ = g0 + s_ * (.17 + .12 * v + .07 * noise.noise(Vector((v * 6, 4 * (s_ > 0), 1))) + .05 * noise.noise(Vector((v * 19, 7 * (s_ > 0), 2)))) + .05 * math.sin(v * 7); q = RP * max(.0, 1 - y / H_) ** .87 + (.8 * max(0, v - .9) * 10 * (1 - (2 * u - 1) ** 2) * (1 + .3 * math.sin(u * 11))); x, z = math.cos(g_) * q, math.sin(g_) * q
        h = bv[0].ray_cast(GB @ V((x, 9, z)), (GB @ V((0, -1, 0))).normalized()); s = (JG @ h[0]).y if h[0] else 0.; b = (1 - (2 * u - 1) ** 4); return V((x, max(0., s) + b * (.1 + .07 * noise.noise(Vector((x * 1.9, z * 1.9, 3)))) - .05 * (1 - b), z))
    en(None); m1 = graella(rast, 30, 110, 'fang_m', on, True, .01); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); [bm.from_mesh(o.data) for o in (m0, m1)]; bv[0] = BVHTree.FromBMesh(bm); bm.free()
    # la runa: pedres, estelles i trossos de test, per tot arreu i sobretot al rastre
    def pedra(r, mat, fi=False):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3 if fi else 1, radius=r); o = Vector((rnd.uniform(0, 50), 0, 0))
        for v in bm.verts: v.co *= 1 + .5 * noise.noise(o + v.co / r); v.co.z *= .6
        bm.transform(GB @ ESPAI[0]); return obj('p', bm, mat, fi, on)
    for k in range(620):
        y = 5 * rnd.random() ** 1.7 + .03; dins = k % 3 == 0; en(a(y, g0 + rnd.uniform(-.27, .27) if dins else ang(.2), .0, rnd.uniform(0, 6))); m = rnd.choice(('formigo', 'fang_m', 'fang_m', 'roca_', 'terra_')) if dins or y < 1.4 else rnd.choice(('ferralla', 'p_ferrum', 'roca_')) if y < 2.8 else rnd.choice(('terra_', 'fusta_v')); pedra(rnd.uniform(.02, .085) * (1.3 if y < .5 else 1), m, dins and y < 1.1)
    for k in range(110): en(a(rnd.uniform(.1, 4.6), g0 + rnd.uniform(-.27, .27), .012, rnd.uniform(0, 6)) @ R(rnd.uniform(-.25, .25), 'x')); l = rnd.uniform(.1, .5); caixa((0, 0, .012), (l, rnd.uniform(.015, .07), rnd.uniform(.008, .025)), rnd.choice(('fusta_v', 'fusta_p', 'fusta_v')), on, bis=.002)
    for k in range(26):                                                  # roba i draps, mig colgats
        en(a(rnd.uniform(.3, 4.3), g0 + rnd.uniform(-.3, .3), .0, rnd.uniform(0, 6))); w, l, o = rnd.uniform(.12, .3), rnd.uniform(.18, .5), rnd.uniform(0, 90); graella(lambda u, v: V(((u - .5) * w * (1 + .3 * noise.noise(Vector((v * 3 + o, 1, 0)))), (v - .5) * l, .02 + .1 * noise.noise(Vector((u * 3.2 + o, v * 4, 0))))), 8, 11, rnd.choice(('drap_v', 'drap_g', 'drap_b', 'paper', 'capa')), on, True, .003)
    # les banderoles, com les del poble
    def banderola(y, g_, gir, n=6, l=.34):
        en(a(y, g_, .05, gir)); w = n * l; tubx([(-w / 2 - .2, 0, .02), (-w / 4, -.07, .06), (0, -.09, .05), (w / 4, -.06, .06), (w / 2 + .2, 0, .02)], .007, 'cuiro', on, rodo=.2, n=6)
        for j in range(n): x = -w / 2 + l * (j + .5); o = rnd.uniform(0, 9); graella(lambda u, v: V((x + (u - .5) * .25 * (1 - v * .95), -.07 - .3 * v, .05 + .05 * noise.noise(Vector((u * 2 + o, v * 3, 0))) + .02 * v)), 4, 8, ('drap_v', 'drap_g', 'drap_b')[(j + int(y * 3)) % 3], on, True, .003)
    for y, d, gir in ((4.75, .1, .5), (3.9, -.1, -.4), (2.9, .08, .7), (1.75, -.12, -.25), (4.4, 1.9, .2), (4.5, 3.6, -.3)): banderola(y, g0 + d, gir)
    # una cadira de criatura, de l'escola: tombada
    en(a(3.35, g0 + .14, .12, .7, .25) @ R(1.2, 'x')); [caixa((sx * .14, .15 if sz > 0 else .27, sz * .13), (.026, .3 if sz > 0 else .54, .026), 'fusta_p', on, bis=.004) for sx in (-1, 1) for sz in (-1, 1)]; caixa((0, .3, 0), (.32, .02, .3), 'fusta_p', on, bis=.005); [caixa((0, y, -.13), (.27, .06, .014), 'fusta_p', on, bis=.004) for y in (.41, .51)]; [caixa((sx * .14, .1, 0), (.014, .02, .24), 'fusta_p', on, bis=.002) for sx in (-1, 1)]
    # una porta amb el número, un marc de finestra, una olla, un test, un plat, llibres i una galleda
    en(a(4.15, g0 - .28, .1, .5)); caixa((0, 0, .03), (.72, 1.5, .045), 'fusta_p', on, bis=.006); [caixa((0, y, .06), (.52, .5, .015), 'fusta_p', on, bis=.006) for y in (-.36, .36)]; rev((.28, 0, .05), [(.025, 0), (.02, .03), (.03, .045), (.02, .065), (0, .068)], 'coure', on, 'z', 16); disc((0, .02, .055), .07, .008, 'esmalt', on, 'z', 22); lletra('12', (0, .02, .0665), .075, 'negre', on)
    en(a(2.35, g0 - .2, .08, -.5)); [caixa(c, m_, 'esmalt', on, bis=.005) for c, m_ in (((-.32, 0, .04), (.05, .8, .05)), ((.32, 0, .04), (.05, .8, .05)), ((0, .38, .04), (.65, .05, .05)), ((0, -.38, .04), (.65, .05, .05)), ((0, 0, .04), (.6, .03, .04)), ((0, 0, .04), (.03, .74, .04)))]
    en(a(2.05, g0 + .17, .06, .4, .4) @ R(.7, 'y')); rev((0, 0, 0), [(.0, .0), (.15, 0), (.17, .03), (.17, .2), (.185, .205), (.16, .2), (.155, .03), (0, .015)], 'esmalt', on, 'z', 30, False, False); [tubx([(s * .17, -.04, .16), (s * .225, -.035, .165), (s * .225, .035, .165), (s * .17, .04, .16)], .009, 'esmalt', on, rodo=.02, n=8) for s in (-1, 1)]; anell((0, 0, .2), .168, .188, .008, 'closca_n', on, 'z', 30)
    en(a(1.35, g0 - .2, .05, .9, .5) @ R(1.1, 'y')); rev((0, 0, 0), [(.0, .0), (.075, 0), (.11, .17), (.125, .17), (.125, .21), (.108, .21), (.07, .02), (0, .02)], 'test', on, 'z', 26, False, False); rev((0, 0, .02), [(.08, 0), (.1, .15), (0, .17)], 'terra_', on, 'z', 18)
    for y, d in ((1.2, .13), (1.5, .02)): en(a(y, g0 + d, .025, rnd.uniform(0, 6))); rev((0, 0, 0), [(.0, .0), (.06, 0), (.125, .022), (.123, .028), (.06, .008), (0, .008)], 'esmalt', on, 'z', 30, False, False); anell((0, 0, .02), .112, .118, .003, 'drap_b', on, 'z', 30)
    for y, d, m_ in ((1.05, -.14, 'drap_v'), (.98, -.17, 'drap_b'), (2.65, .02, 'drap_g')): en(a(y, g0 + d, .03, rnd.uniform(0, 3))); caixa((0, 0, .018), (.15, .21, .03), 'paper', on, bis=.002); [caixa((.003, 0, z), (.162, .22, .004), m_, on, bis=.001) for z in (0, .036)]; caixa((-.078, 0, .018), (.006, .22, .04), m_, on, bis=.002)
    en(a(.62, g0 + .24, .05, 1.2, .3) @ R(1.35, 'x')); rev((0, 0, 0), [(.0, .0), (.1, 0), (.135, .24), (.142, .245), (.13, .24), (.095, .01), (0, .01)], 'galva', on, 'z', 28, False, False); tubx([(-.135, 0, .23), (-.09, -.13, .26), (0, -.18, .27), (.09, -.13, .26), (.135, 0, .23)], .005, 'ferro', on, rodo=.05, n=6)
    en(None)
    global LLOCS_COSES; LLOCS_COSES = {}
    for n, d, y in (('cullera', -.075, .42), ('sabata', .0, .36), ('pissarra', .075, .42)): m = a(y, g0 + d, .0); LLOCS_COSES[n] = m
    q = lambda m: [round(x, 3) for x in (*m.to_translation(), *(m.to_3x3() @ V((0, 0, 1))))]; print('COSES (punt i normal):', {k: q(m) for k, m in LLOCS_COSES.items()}, flush=True)


def main():
    mats(); andana(); manega(); pila()
    for d in ATLES.values(): [Z.recorda(o) for L in d.values() for o in L]
    print({a: {k: sum(len(o.data.polygons) for o in L) for k, L in d.items()} for a, d in ATLES.items()}, flush=True)
    if '--render' in Z.ARGS:
        K.lluny(); t = K.ATLES['lluny']; [setattr(o, 'hide_render', True) for k in ('sostre_dip', 'portal') for o in t[k]]
        for L in ATLES['pila'].values():
            for o in L: o.data.transform(GB @ T(60, 0, 0) @ GB.inverted())
        c = (60 - 4.6, .5, 4.6); Z.imatges({'andana': ((22, 24, -14), (8.5, 20.8, 0), 45), 'sota': ((16, 1.7, -24), (7, 17, 0), 50), 'broc': ((14.5, 22.6, 4.6), (9, 22.6, 0), 45), 'pila': ((60 - 9.5, 2.4, 10.5), (60, 2.1, 0), 50), 'rastre': ((60 - 6.6, 1.75, 7.0), (60 - 4., .9, 4.0), 55), 'lloc': ((60 - 5.6, 1.35, 5.4), c, 45)}); return
    llocs = {}
    for a, d in ATLES.items():
        x = 0.
        for k, L in d.items():
            xs = [((GB.inverted() @ v.co).x) for o in L for v in o.data.vertices]; x -= min(xs); llocs[k] = (x, 0, 0); m = GB @ T(x, 0, 0) @ GB.inverted(); x += max(xs) + 3
            for o in L: o.data.transform(m); o.data.update()
    cou_oclusio('torre', {a: (Z.ajunta(d), MIDES[a]) for a, d in ATLES.items()}, llocs)


if __name__ == '__main__': main()
