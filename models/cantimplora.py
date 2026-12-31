"""
La Cantimplora per fora, a mida de cànon (40 m de llarg i 18 m d'alt): amarrada a Nimbus (part 2) i a l'epíleg.

    blender -b -P models/cantimplora.py                                  public/cantimplora: cantimplora.glb i les textures (--rapid, a un quart)
    blender -b -P models/cantimplora.py -- --render carpeta [--rapid] [--nomes proa,popa...] [--fi]      imatges de control
    blender -b -P models/cantimplora.py -- --compta                      només quantes cares té

Surten quatre peces: `cantimplora` (tot el que es cou), `canti_dins` (el pont, que es veu per les finestres), `canti_vidre` i `canti_llums` (els llums, amb
el color a la u de l'UV: LLUMS). La malla és la del joc, més lleugera; amb --fi, la bona per a imatges.

La silueta és la de Vesper (vesper/models/blender/cantimplora.py). El pont és el de dins: la planta i les nou finestres es llegeixen de proa.py, així que
per fora són on són per dins. El nom es queda al model: és el nom de la nau i no es tradueix.

Coordenades, en metres: x a estribord, y amunt, z cap a popa (la proa és a z = -18, el final de les toveres a z = 22). `a` és l'angle al voltant del
buc: 0 a dalt, positiu cap a estribord.
"""
import bisect, math, os, random, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import bpy, bmesh
from mathutils import Matrix, Vector as V, noise
from mathutils.bvhtree import BVHTree
import cuina as C, zona as Z, proa
from cuina import G, M, S, obj
from peces_cisterna import caixa, rev, en, ESPAI, GB
from metall import cou_oclusio, fulla

RND = random.Random(5); TAU = math.tau; ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAU, VIDRES, DINS = [], [], []
JOC = '--fi' not in ARG                                                   # la malla lleugera
LLUMS = ('llumc', 'llumb', 'llumv', 'llumg', 'llumcab', 'pantalla', 'ullbou')      # (src/gris/cantimplora.ts)
if JOC:                                                                   # menys costats com més petita és la peça, i sense bisells als ferros prims
    _rev, _caixa = rev, caixa
    def rev(c, perfil, mat, on, eix='z', n=32, tapa=True, base=True):
        gran = max(p[0] for p in perfil); n = min(n, 40 if n >= 60 and gran < 4 else 96 if n >= 60 else round(9 + 14 * gran)); o = _rev(c, perfil, mat, on, eix, n, tapa, base)
        if gran > 1.2 and not (tapa or base) and len(o.data.vertices) == n * len(perfil):      # els cèrcols grans, a trossos: sencers ocupen un quadrat buit de l'atles
            bm = bmesh.new(); bm.from_mesh(o.data); k = max(2, n // 12); bm.verts.index_update(); bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if (e.verts[0].index - e.verts[1].index) % n == 0 and e.verts[0].index % n % k == 0]); bm.to_mesh(o.data); bm.free()
        return o
    def caixa(c, mida, mat, on, rot=None, bis=.004): return _caixa(c, mida, mat, on, rot, bis if min(mida) > .25 else 0)
CY = .55                                                                  # a quina alçada de l'eix va el centre del pont
T = lambda x, y, z: Matrix.Translation((x, y, z))


# ─── Materials ─────────────────────────────────────────────────────────────────

def coords(g): x, y, z = g.xyz(); an = g.op('ARCTAN2', x, z); return x, z, g.op('MULTIPLY', y, -1.), an, g.op('ABSOLUTE', an)      # x, y, z de la nau, l'angle i l'angle sense costat
def comb(g, *v): c = g.n('ShaderNodeCombineXYZ'); [g.l(q, c.inputs[i]) for i, q in enumerate(v)]; return c.outputs[0]
def sorollv(g, v, esc=1., det=5, rug=.6): t = g.n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = esc; t.inputs['Detail'].default_value = det; t.inputs['Roughness'].default_value = rug; g.l(v, t.inputs['Vector']); return t.outputs[0]
def entre(g, x, a, b, v=.004): return g.op('MULTIPLY', g.rampa(x, a - v, a + v), g.rampa(x, b + v, b - v))


def casc(nom, llarg=1.85, files=28, franges=True, morro=False):
    """La pintura del buc: planxes de 1,6 × 1,85 m a trencajunt, amb reblons; cada planxa d'un to, desconxats, regalims de rovell i de calç, sutge a popa."""
    g = G(nom); x, y, z, an, aa = coords(g); mu, su, ad, mi, ma = (lambda o: lambda a, b: g.op(o, a, b))('MULTIPLY'), (lambda a, b: g.op('SUBTRACT', a, b)), (lambda a, b: g.op('ADD', a, b)), (lambda a, b: g.op('MINIMUM', a, b)), (lambda a, b: g.op('MAXIMUM', a, b))
    Z_, an0 = z, an
    if morro: z = mu(g.op('ARCTAN2', x, su(-11.2, z)), 4.6); an = mu(su(y, CY - .20), -TAU / files / .98)      # filades horitzontals que donen la volta al morro
    fz = g.op('DIVIDE', z, llarg); iz = g.op('FLOOR', fz); ua = ad(mu(an, files / TAU), mu(g.op('FLOORED_MODULO', iz, 2.), .5)); m = .98 if morro else 6.9 * TAU / files
    ez = mu(su(.5, g.op('ABSOLUTE', su(g.op('FRACT', fz), .5))), llarg); ea = mu(su(.5, g.op('ABSOLUTE', su(g.op('FRACT', ua), .5))), m); e = mi(ez, ea)
    w = g.n('ShaderNodeTexWhiteNoise'); g.l(comb(g, g.op('FLOOR', ua), iz, 3.), w.inputs[0]); pl = w.outputs['Value']; w2 = g.xyz(w.outputs['Color'])
    n1, n2, n3 = g.soroll(.22, 6), g.soroll(2.6, 8, .7), g.soroll(9, 8, .72)
    col = g.mes(g.rampa(n1, .32, .68), '#3c4a29', '#546338'); col = g.mes(mu(pl, .5), col, '#34461f'); col = g.mes(mu(g.rampa(w2[1], .55, 1.), .42), col, '#7a8458')
    col = g.mes(mu(g.rampa(y, 2., 7.4), .22), col, '#98a27c')                                                     # el sol se n'ha menjat el color de dalt
    col = g.mes(mu(g.rampa(w2[0], .962, .966), .9), col, '#77705f')                                               # alguna planxa nova, encara sense pintar
    if franges:
        f = g.op('MULTIPLY', ma(entre(g, aa, 1.80, 1.95, .0012), entre(g, aa, 1.383, 1.402, .001)), entre(g, z, -10.4, 15.3)); col = g.mes(f, col, g.mes(n2, '#a04a20', '#bf6a38'))
    junt = g.rampa(e, .020, .009); re = g.op('SQRT', ad(g.op('POWER', mu(su(g.op('FRACT', g.op('DIVIDE', g.op('ADD', mu(z, g.op('LESS_THAN', ea, ez)), mu(mu(an, m * files / TAU), g.op('GREATER_THAN', ea, ez))), .16)), .5), .16), 2.), g.op('POWER', su(e, .062), 2.))); reb = g.rampa(re, .017, .011)
    # els desconxats, sobretot a les vores de les planxes: primer la imprimació, després el metall
    q = ad(ad(mu(n2, .62), mu(n3, .38)), mu(g.rampa(e, .16, .0), .075)); imp = g.rampa(q, .615, .625); met = g.rampa(q, .652, .660); col = g.mes(imp, col, '#8b7a60'); col = g.mes(met, col, g.mes(n3, '#5d5b55', '#8d8c86'))
    # el que regala: estirat costat avall
    r1, r2, r3 = sorollv(g, comb(g, mu(z, 3.4), mu(an, 1.1), 0.), 1., 5, .62), sorollv(g, comb(g, mu(z, 2.1), mu(an, .8), 9.), 1., 6, .66), sorollv(g, comb(g, mu(z, 5.5), mu(an, 1.4), 21.), 1., 4, .6)
    col = g.mes(mu(g.rampa(r1, .50, .74), mu(g.rampa(aa, .3, 1.3), .72)), col, '#20231a')
    col = g.mes(mu(mu(g.rampa(r2, .585, .70), g.rampa(aa, 1.02, 1.14)), mu(g.rampa(aa, 2.5, 1.3), .72)), col, g.mes(n3, '#6b3a1d', '#91562c'))
    col = g.mes(mu(mu(g.rampa(r3, .57, .70), g.rampa(aa, .80, .98)), mu(g.rampa(aa, 1.75, 1.05), .55)), col, '#c4c4b2')     # calç, sota els dipòsits
    baix = g.rampa(ad(y, mu(su(n2, .5), 3.)), -3.2, -6.6); col = g.mes(mu(baix, .74), col, g.mes(n2, '#2f2b22', '#57503f'))
    su_ = g.rampa(ad(Z_, mu(su(n2, .5), 3.)), 15.6, 18.4); col = g.mes(mu(su_, .72), col, g.mes(n3, '#171613', '#35322b'))
    proa_ = mu(g.rampa(ad(Z_, mu(su(n2, .5), 5.)), -14.6, -18.), .22); col = g.mes(proa_, col, '#a09c86')
    col = g.mes(mu(junt, .8), col, '#14170f'); col = g.mes(mu(g.rampa(g.op('ABSOLUTE', su(re, .019)), .006, .0), .35), col, '#1b1f15')
    bony = g.soroll(.75, 2); alt = ad(ad(mu(bony, 3.2), mu(reb, .5)), su(mu(pl, .35), ad(mu(junt, 1.6), mu(imp, .16))))
    M[nom] = g.fi(col, ad(.50, su(mu(baix, .25), mu(met, .15))), alt, .035 if JOC else .016, .05, pols=.10, brut=.75)


def tanc(nom, a, b_, sota):
    """L'esmalt d'un dipòsit: galledes soldades, regalims de dalt i desconxats. Amb les coordenades del dipòsit (`loc`)."""
    g = G(nom); x, y, z = Z.loc(g); an = g.op('ARCTAN2', x, y); n2, n3 = g.soroll(1.7, 7, .68), g.soroll(8, 8, .72); mu = lambda p, q: g.op('MULTIPLY', p, q)
    col = g.mes(g.rampa(g.soroll(.5, 5), .3, .7), a, b_); rh = g.op('SQRT', g.op('ADD', mu(x, x), mu(y, y)))
    ga = mu(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', mu(an, 12 / TAU)), .5)), mu(rh, TAU / 12)); s = mu(g.rampa(ga, .022, .008), g.rampa(rh, .78, .80)); s = g.op('MAXIMUM', s, g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', rh, .8)), .02, .008))
    re = sorollv(g, comb(g, mu(an, 5.), mu(z, .55), 2.), 1.4, 6, .66); col = g.mes(mu(mu(g.rampa(re, .47, .70), .62), g.rampa(z, 2.25, .8)), col, g.mes(n2, '#7b6b4a', '#8f8468')); col = g.mes(mu(mu(g.rampa(re, .60, .72), g.rampa(z, .55, .0)), .6), col, '#7a4826')
    d = g.op('ADD', mu(n2, .6), mu(n3, .4)); im = g.rampa(d, .632, .642); col = g.mes(im, col, sota); col = g.mes(mu(s, .5), col, '#5f573f')
    M[nom] = g.fi(col, .42, g.op('SUBTRACT', mu(s, .8), mu(im, .3)), .010, .0, pols=.12, brut=.7)


def mats():
    casc('casc'); casc('casc_l', franges=False); casc('casc_m', llarg=2.3, franges=False, morro=True); tanc('tanc', '#c9bf9c', '#ddd5b8', '#7e6f56'); tanc('tanc_b', '#8a9a97', '#a3b0aa', '#5e5648')
    def pintat(nom, a, b_, gasta='#77736a', rug=.5, met=0., q=.63, esc=2.4, pols=.12):
        g = G(nom); n, n3 = g.soroll(esc, 7, .68), g.soroll(esc * 4, 8, .72); d = g.op('ADD', g.op('ADD', g.op('MULTIPLY', n, .55), g.op('MULTIPLY', n3, .45)), g.op('MULTIPLY', g.vora(.03), .10)); p = g.rampa(d, q, q + .012)
        col = g.mes(g.rampa(n, .3, .7), a, b_); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1.1, 6), .5, .75), .4), col, '#2b271e'); M[nom] = g.fi(g.mes(p, col, gasta), rug, g.op('MULTIPLY', p, -1.), .003, met, pols=pols, brut=.7)
    pintat('verd', '#3d4b2a', '#4f5f35'); pintat('verdf', '#2a341f', '#364328'); pintat('taronja', '#a34a20', '#c26630'); pintat('groc', '#c1922a', '#d8a93a'); pintat('ferro', '#2d2c2a', '#434039', '#6c5a47', .55, .35, .60); pintat('gris', '#6d706b', '#85877f', '#4c4336', .5, .2)
    pintat('crema', '#cbc3a6', '#ddd6bd', '#4a5a36', .6, q=.575); pintat('negre', '#171716', '#242321', '#5b5750', .65, .1); pintat('acer', '#8a8c8b', '#a9aba8', '#5e4a38', .34, .85, .64); pintat('coure', '#7d4a31', '#9f6545', '#4d6a5c', .4, .8, .60); pintat('manega', '#b98a25', '#d3a438', '#3d382c', .7)
    pintat('porta', '#5a5f55', '#6f746a', '#80522e', .5, .25, .60)
    g = G('avis'); x, y, z = g.xyz(); s = g.op('FRACT', g.op('MULTIPLY', g.op('ADD', g.op('ADD', x, y), z), 1.35)); n = g.soroll(7, 8, .72); col = g.mes(g.rampa(s, .49, .51), '#cf9f2c', '#1b1a18'); M['avis'] = g.fi(g.mes(g.rampa(n, .60, .62), col, '#6b6358'), .6, pols=.1, brut=.7)
    g = G('tovera'); x, y, z = g.xyz(); z = g.op('ADD', g.op('MULTIPLY', y, -1.), g.op('MULTIPLY', g.op('SUBTRACT', g.soroll(1.4, 5), .5), .9)); col = g.mes(g.rampa(z, 19.0, 19.9), '#4b4a48', '#7a5a3c'); col = g.mes(g.rampa(z, 19.9, 20.6), col, '#4a4a63'); col = g.mes(g.rampa(z, 20.7, 21.9), col, '#1d1b1a'); M['tovera'] = g.fi(col, .38, g.soroll(16, 4), .002, .8, pols=0., brut=.4)
    def llum(nom, c, f): m = bpy.data.materials.new(nom); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = C.lin(c); p.inputs['Emission Color'].default_value = C.lin(c); p.inputs['Emission Strength'].default_value = f; M[nom] = m
    llum('llumc', '#ffd9a0', 5.); llum('llumb', '#f4f6ff', 9.); llum('llumv', '#ff3020', 9.); llum('llumg', '#30ff70', 7.); llum('llumcab', '#fff0d2', 9.); llum('pantalla', '#62d0a8', 3.); llum('brasa', '#ff7a30', .0)
    # el vidre: deixa veure el pont i fa de mirall als costats
    m = bpy.data.materials.new('vidre'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o, mx, tr, gl, fr = (t.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeMixShader', 'ShaderNodeBsdfTransparent', 'ShaderNodeBsdfGlossy', 'ShaderNodeFresnel'))
    tr.inputs[0].default_value = (.62, .80, .74, 1); gl.inputs['Roughness'].default_value = .03; fr.inputs[0].default_value = 1.7; [t.links.new(a, b) for a, b in ((fr.outputs[0], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (gl.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0]))]; M['vidre'] = m


# ─── El buc: eines ─────────────────────────────────────────────────────────────

K = 36 / 462; MID = 203.; R0 = 92 * K; Z_ESP = -12.7                      # les proporcions d'Aigua Verne i de Vesper; l'espatlla, on surt el pont
def r(z):
    l = MID - z / K
    if l < 0: return R0 * .72 * math.sqrt(max(0., 1 - (l / 28) ** 2))
    q = R0 * (.72 + .28 * math.sin(min(1., l / 60) * math.pi / 2))
    if z < -4: q *= 1 - .40 * ((-4 - z) / 8.7) ** 1.7
    if z < Z_ESP + .55: q -= .55 - math.sqrt(max(0., .55 ** 2 - (Z_ESP + .55 - z) ** 2))
    return q
def h(z, a, fora=0.): q = r(z) + fora; return V((math.sin(a) * q, math.cos(a) * q, z))
def nor(z, a): d = (r(z + .02) - r(z - .02)) / .04; return V((math.sin(a), math.cos(a), -d)).normalized()
def lloc(z, a, fora=0.):
    """El marc enganxat al buc: +z cap enfora, y cap al llom i x cap a la dreta de qui ho mira."""
    n = nor(z, a); s = 1 if a > 0 else -1; up = V((-math.cos(a) * s, math.sin(a) * s, 0)) if abs(a) > 1e-6 else V((0, 0, -1)); x_ = up.cross(n).normalized(); y_ = n.cross(x_); return Matrix.Translation(h(z, a) + n * fora) @ Matrix((x_, y_, n)).transposed().to_4x4()


def cano(punts, gruix, mat, on=NAU, rodo=.12, n=10, tanca=False):
    """Un tub pels punts (dins de `en`), amb els colzes arrodonits. Més ràpid que tubx: no fa servir corbes."""
    Q = [ESPAI[0] @ V(p) for p in punts]; pts = [Q[0]]
    if JOC: n = min(n, 4 if gruix < .02 else 5 if gruix < .04 else 7 if gruix < .1 else 10)
    for A, B, D in zip(Q, Q[1:], Q[2:]):
        a, c = A - B, D - B
        if not rodo or a.angle(c, math.pi) > 2.85: pts.append(B); continue
        ra = min(rodo, a.length / 2, c.length / 2); p0, p1 = B + a.normalized() * ra, B + c.normalized() * ra; pts += [p0.lerp(B, t).lerp(B.lerp(p1, t), t) for t in ((0, .5, 1) if JOC and gruix < .1 else (0, .25, .5, .75, 1))]
    pts.append(Q[-1]); bm = bmesh.new(); u = None; F = []; N = len(pts)
    for i, p in enumerate(pts):
        d = ((pts[(i + 1) % N] - pts[i - 1]) if tanca else (pts[min(i + 1, N - 1)] - pts[max(i - 1, 0)])).normalized(); u = d.orthogonal() if u is None else u - d * u.dot(d); u.normalize(); v = d.cross(u); F.append([bm.verts.new(GB.to_3x3() @ (p + (u * math.cos(TAU * k / n) + v * math.sin(TAU * k / n)) * gruix)) for k in range(n)])
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    if tanca: A, B = F[-1], F[0]; j = min(range(n), key=lambda q: (A[0].co - B[q].co).length); [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1 + j) % n], B[(k + j) % n])) for k in range(n)]
    else: bm.faces.new(F[0][::-1]); bm.faces.new(F[-1])
    return obj('cano', bm, mat, True, on)


def perns(llocs, rad, alt, mat='acer', on=NAU, n=6):
    """Tots els perns d'un sol cop: llocs, matrius amb +z cap enfora."""
    if JOC: n = 5
    bm = bmesh.new()
    for m in llocs if not JOC or rad > .018 else ():
        F = [[bm.verts.new((GB @ m) @ V((math.cos(TAU * k / n) * q, math.sin(TAU * k / n) * q, z))) for k in range(n)] for q, z in (((rad, -.004), (rad * .85, alt)) if JOC else ((rad, -.004), (rad, alt * .8), (rad * .75, alt)))]
        for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
        bm.faces.new(F[-1])
    return obj('perns', bm, mat, on=on)


def tros(z0, z1, a0, a1, f0, f1, mat, on=NAU, pas=.5 if JOC else .3, f=h):
    """Un tros de closca que segueix el buc, de `f0` a `f1` metres enfora."""
    nz, na = max(1, math.ceil((z1 - z0) / pas)), max(1, math.ceil(abs(a1 - a0) * 7 / pas)); bm = bmesh.new(); L = [[[bm.verts.new(GB.to_3x3() @ f(z0 + (z1 - z0) * i / nz, a0 + (a1 - a0) * j / na, d)) for j in range(na + 1)] for i in range(nz + 1)] for d in (f0, f1)]
    for q in L: [bm.faces.new((q[i][j], q[i + 1][j], q[i + 1][j + 1], q[i][j + 1])) for i in range(nz) for j in range(na)]
    for i in range(nz): [bm.faces.new((L[0][i][j], L[0][i + 1][j], L[1][i + 1][j], L[1][i][j])) for j in (0, na)]
    for j in range(na): [bm.faces.new((L[0][i][j], L[0][i][j + 1], L[1][i][j + 1], L[1][i][j])) for i in (0, nz)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return obj('tros', bm, mat, True, on)


def talla(o, e):
    for q in e: q.modifiers.clear()
    Z.talla(o, e)


def anella(z0, z1, f0, f1, mat, pas=96):
    """Un cèrcol sencer al voltant del buc."""
    return rev((0, 0, 0), [(r(z0) + f0, z0), (r(z0) + f1, z0 + .02), (r(z1) + f1, z1 - .02), (r(z1) + f0, z1)], mat, NAU, 'z', pas, False, False)


def barana(P_, n, alt=1.05, mat='groc', cada=1.2):
    """Una barana de debò: passamà a 1,05 m, barra del mig i muntants."""
    P_ = [V(p) for p in P_]; n = V(n)
    for q in (alt, alt * .52): cano([p + n * q for p in P_], .024, mat, rodo=.1, n=8)
    for A, B in zip(P_, P_[1:]):
        k = max(1, round((B - A).length / cada))
        for i in range(k + 1): p = A.lerp(B, i / k); cano([p, p + n * alt], .022, mat, n=8)


def agafador(z0, a0, z1, a1, alt=.16, mat='groc', n=6):
    q = [h(z0 + (z1 - z0) * i / n, a0 + (a1 - a0) * i / n, alt) for i in range(n + 1)]; cano([h(z0, a0), *q, h(z1, a1)], .024, mat, rodo=.1, n=8)
    for p, (z, a) in list(zip(q, [(z0 + (z1 - z0) * i / n, a0 + (a1 - a0) * i / n) for i in range(n + 1)]))[2:-1:2]: cano([p, h(z, a)], .018, mat, n=6)


def escala(z, a0, a1, w=.46, mat='groc'):
    """Graons soldats al costat del buc."""
    k = round(abs(a1 - a0) * r(z) / .32)
    for s in (-1, 1): cano([h(z + s * w / 2, a0 + (a1 - a0) * i / 14, .15) for i in range(15)], .022, mat, rodo=0, n=8); [cano([h(z + s * w / 2, a0 + (a1 - a0) * i / 5, .15), h(z + s * w / 2, a0 + (a1 - a0) * i / 5, -.02)], .02, mat, n=6) for i in range(6)]
    for i in range(k + 1): a = a0 + (a1 - a0) * i / k; cano([h(z - w / 2, a, .15), h(z + w / 2, a, .15)], .017, mat, n=6)


def tapa(z, a, w, hh, mat='verd', gruix=.05, nansa=False):
    """Una tapa de registre cargolada, d'una mida que una persona pot aixecar."""
    m = lloc(z, a); en(m); fulla(0, 0, w, hh, min(w, hh) * .16, .0, gruix, mat, NAU, .012); en(None); p = []
    for i in range(max(2, round(w / .22))): x = -w / 2 + .05 + (w - .1) * i / (max(2, round(w / .22)) - 1); p += [m @ T(x, s * (hh / 2 - .05), gruix) for s in (-1, 1)]
    perns(p, .016, .014)
    if nansa: en(m); cano([(-.12, 0, gruix), (-.12, 0, gruix + .08), (.12, 0, gruix + .08), (.12, 0, gruix)], .014, 'groc', rodo=.03, n=6); en(None)


def reixa(z, a, w, hh, n=9, mat='ferro'):
    m = lloc(z, a); en(m); fulla(0, 0, w + .16, hh + .16, .06, 0, .05, 'verdf', NAU, .012); fulla(0, 0, w, hh, .03, .05, .004, 'negre', NAU, .001); [caixa((0, -hh / 2 + (i + .5) * hh / n, .075), (w, .012, hh / n * .8), mat, NAU, Matrix.Rotation(.75, 4, 'X'), 0) for i in range(n)]; en(None)


FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf') if os.path.exists(f)), None)
def lletres(t, z, a, mida, mat='crema', f=h, fora=.012, espai=1.12, plantilla=True):
    """Un nom pintat amb plantilla, que segueix la corba del buc (els ponts de la plantilla, un tall prim a cada lletra)."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = mida; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3 if JOC else 6; cu.space_character = espai
    if FONT: cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()); bpy.data.objects.remove(o)
    y0, y1 = min(v.co.y for v in bm.verts), max(v.co.y for v in bm.verts)
    talls = [y0 + (y1 - y0) * i / N for N in (5 if JOC else 10,) for i in range(1, N)] + ([y0 + (y1 - y0) * k for k in (.47, .53)] if plantilla else [])
    for y in talls: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0))
    if plantilla: bmesh.ops.delete(bm, geom=[q for q in bm.faces if .471 < (q.calc_center_median().y - y0) / (y1 - y0) < .529], context='FACES')
    s = 1 if a > 0 else -1
    for v in bm.verts: v.co = GB.to_3x3() @ f(z - s * v.co.x, a - s * v.co.y / r(z), fora)
    bm.normal_update()
    if sum(q.normal.x * q.calc_area() for q in bm.faces) * s < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return obj('lletres', bm, mat, on=NAU)


# ─── El pont (el de Lluna Grisa) ───────────────────────────────────────────────

GX = .34                                                          # el gruix de la paret del pont
nau_ = lambda p: V((-(p.z - proa.Z0), p.y - proa.YC + CY, -18 + GX + (p.x - proa.X0)))      # del joc (cisterna) a la nau
def ndir(d): return V((-d.z, d.y, d.x))


def oval(g_, zf, n=64 if JOC else 84, m=28 if JOC else 40, mat='casc_m', on=NAU):
    """La closca del pont, `g_` metres més grossa que la de dins, fins a z = zf."""
    A, C_, Y = proa.A_ + g_, proa.C_ + g_, proa.YB + g_; sg = proa._sg; bm = bmesh.new(); F = []; zc = -18 + GX + proa.UC
    fs = [(math.pi * k / n) for k in range(n + 1)]; cua = [zc + (zf - zc) * k / 5 for k in range(5, 0, -1)]
    pl = [(C_, z) for z in cua] + [(C_ * sg(math.cos(q), 2 / proa.EXP), zc - A * sg(math.sin(q), 2 / proa.EXP)) for q in fs] + [(-C_, z) for z in cua[::-1]]
    for j in range(m + 1):
        t = -math.pi / 2 + math.pi * j / m; k = max(1e-4, abs(math.cos(t)) ** (2 / 2.6)); y = CY + Y * sg(math.sin(t), 2 / 2.6); F.append([bm.verts.new(GB.to_3x3() @ V((x * k, y, zc + (z - zc) * k if z < zc else z))) for x, z in pl])
    for A_, B in zip(F, F[1:]): [bm.faces.new((A_[i], A_[i + 1], B[i + 1], B[i])) for i in range(len(pl) - 1)]
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=2e-3); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); f = max(bm.faces, key=lambda q: q.calc_center_median().y)      # (la més de proa: +Y a Blender)
    bm.normal_update()
    if (f.normal.y < 0) == (on is not DINS): bmesh.ops.reverse_faces(bm, faces=bm.faces[:])      # (la de dins, mirant cap a dins)
    return obj('oval', bm, mat, True, on)


def pont():
    fora = oval(GX, -11.6); dins = oval(-.0, -10.6, mat='dinsv', on=DINS); bv = BVHTree.FromObject(fora, bpy.context.evaluated_depsgraph_get()); e1, e2 = [], []; n = 36 if JOC else 56; marcs = []
    for p in proa.PANES:
        I, N_ = [], []
        for k in range(n): c = proa.vora(p, TAU * k / n, .0); I.append(nau_(proa.H(*c))); N_.append(-ndir(proa.Hn(*c)))
        q, nn = nau_(proa.H(p[0], p[1])), -ndir(proa.Hn(p[0], p[1])); O = []
        for a, d in zip(I, N_): t = bv.ray_cast(GB.to_3x3() @ (a - nn * .1), GB.to_3x3() @ nn); O.append(GB.to_3x3().inverted() @ t[0])
        for llista in (e1, e2):
            bm = bmesh.new(); X = [bm.verts.new(GB.to_3x3() @ (a - nn * .35)) for a in I]; Y = [bm.verts.new(GB.to_3x3() @ (a + nn * .45)) for a in O]; bm.faces.new(X); bm.faces.new(Y[::-1]); [bm.faces.new((X[k], Y[k], Y[(k + 1) % n], X[(k + 1) % n])) for k in range(n)]
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); llista.append(obj('e', bm, 'verdf', on=[]))
        # el gruix del forat, el marc, la goma, els perns i el vidre
        bm = bmesh.new(); X = [bm.verts.new(GB.to_3x3() @ (a - nn * .02)) for a in I]; Y = [bm.verts.new(GB.to_3x3() @ (a + nn * .01)) for a in O]; [bm.faces.new((X[k], X[(k + 1) % n], Y[(k + 1) % n], Y[k])) for k in range(n)]; obj('gruix', bm, 'verdf', True, NAU)
        c = sum(O, V((0, 0, 0))) / n; cano([a + (a - c).normalized() * .055 + nn * .012 for a in O], .062, 'gris', rodo=0, tanca=True, n=6 if JOC else 12); cano([a - (a - c).normalized() * .012 - nn * .03 for a in O], .032, 'negre', rodo=0, tanca=True, n=8)
        for k in range(0, n, 3 if JOC else 4): a = O[k]; u = (a - c).normalized(); marcs.append(Matrix.Translation(a + u * .055 + nn * .066) @ nn.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        bm = bmesh.new(); v = [bm.verts.new(GB.to_3x3() @ (a - nn * .07)) for a in O]; w = bm.verts.new(GB.to_3x3() @ (c - nn * .03)); [bm.faces.new((v[k], v[(k + 1) % n], w)) for k in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('vidre', bm, 'vidre', True, VIDRES)
        # la visera, contra el sol
        so = [O[k] + nn * .05 + V((0, .13, 0)) for k in range(n) if .5 < (TAU * k / n) < math.pi - .5]; bm = bmesh.new(); A = [bm.verts.new(GB.to_3x3() @ a) for a in so]; B = [bm.verts.new(GB.to_3x3() @ (a + nn * .20 + V((0, -.02, 0)))) for a in so]; [bm.faces.new((A[k], A[k + 1], B[k + 1], B[k])) for k in range(len(so) - 1)]; bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.022); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('visera', bm, 'verdf', True, NAU)
    perns(marcs, .02, .016); bd = BVHTree.FromObject(dins, bpy.context.evaluated_depsgraph_get())
    for o, e, b_ in ((fora, e1, bv), (dins, e2, bd)):                     # (la closca no té gruix: el tall hi deixa el motlle del forat, que tapava el pont)
        talla(o, e); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if b_.find_nearest(f.calc_center_median())[3] > .03], context='FACES'); bm.to_mesh(o.data); bm.free()
    # el que es veu per dins: el terra, la consola en ferradura, les dues butaques i els llums del sostre
    ya = CY - proa.YC; bm = bmesh.new(); f = [nau_(proa.H(s_ * proa.ST / 90, .3)) for s_ in range(91)]; bm.faces.new([bm.verts.new(GB.to_3x3() @ V((p.x, ya, p.z))) for p in f]); obj('terra', bm, 'negre', on=DINS)
    for i in range(48):
        s0 = proa.S0 + (proa.S1 - proa.S0) * i / 47; q0 = nau_(proa.Cc(s0, .45, .5)); d = ndir(proa.dreta(s0, 1.2)); g_ = math.atan2(-d.z, d.x); m = T(q0.x, ya, q0.z) @ Matrix.Rotation(g_, 4, 'Y'); en(m); caixa((0, .42, 0), (.36, .84, .9), 'gris', DINS); caixa((0, .87, .05), (.34, .03, .6), 'negre', DINS)
        for k in range(5): caixa((RND.uniform(-.14, .14), .892, RND.uniform(-.2, .3)), (.03, .02, .03), RND.choice(('llumv', 'llumg', 'llumc', 'pantalla')), DINS, bis=0)
        if i % 4 == 0: caixa((0, 1.0, -.2), (.3, .2, .03), 'pantalla', DINS)
        en(None)
    for x, z, gir in proa.BUTAQUES:
        q0 = nau_(V((x, 0, z))); en(T(q0.x, ya, q0.z)); caixa((0, .5, 0), (.56, .14, .56), 'taronja', DINS, bis=.05); caixa((0, .98, .28), (.54, .95, .13), 'taronja', DINS, bis=.05); caixa((0, .22, 0), (.12, .44, .12), 'ferro', DINS); en(None)
    # la paret del fons, amb la porta
    zf = -11.0; bm = bmesh.new(); bm.faces.new([bm.verts.new(GB.to_3x3() @ V((proa._sg(math.sin(q), 2 / 2.6) * (proa.C_ + .05), CY + proa._sg(math.cos(q), 2 / 2.6) * (proa.YB + .05), zf))) for q in [TAU * k / 48 for k in range(48)]]); bm.normal_update()
    if list(bm.faces)[0].normal.y < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    obj('fons', bm, 'dinsv', on=DINS); en(T(0, ya, zf) @ Matrix.Rotation(math.pi, 4, 'Y')); fulla(0, 1.12, 1.36, 2.24, .3, 0, .08, 'gris', DINS, .02); fulla(0, 1.10, 1.06, 2.0, .22, .08, .03, 'taronja', DINS, .01); [caixa((x, y, .10), (.7, .9, .2), 'gris', DINS) for x in (-1.9, 1.9) for y in (.5, 1.5)]; en(None)
    for s in (-1, 1): caixa((s * .8, CY + 1.62, -13.9), (.16, .04, 2.6), 'llumcab', DINS, bis=0)
    l = bpy.data.lights.new('cab', 'POINT'); l.energy = 1500; l.color = (1, .86, .66); l.shadow_soft_size = .5; q0 = bpy.data.objects.new('cab', l); q0.location = GB.to_3x3() @ V((0, CY + 1.1, -14.2)); S.collection.objects.link(q0)
    # les costures del morro, els agafadors, els fars i la barbeta amb el radar
    for x in (-1.9, 1.9):
        q, nn = V((x, CY - 1.75, -16.35)), V((x * .12, -.12, -1)).normalized(); m = Matrix.Translation(q) @ nn.to_track_quat('Z', 'Y').to_matrix().to_4x4(); en(m); rev((0, 0, -.5), [(.0, 0), (.30, 0), (.34, .1), (.34, .52), (.30, .56), (.28, .50), (0, .48)], 'ferro', NAU); rev((0, 0, -.01), [(0, 0), (.27, 0), (0, .05)], 'llumb', NAU); [cano([(-.3, y_, .06), (.3, y_, .06)], .012, 'acer', n=6) for y_ in (-.12, .0, .12)]; en(None)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=1); [setattr(v, 'co', GB.to_3x3() @ V((v.co.x * 1.15, CY - 2.05 + v.co.z * .85, -14.9 + v.co.y * 1.9))) for v in bm.verts]; obj('radar', bm, 'crema', True, NAU)
    # la teulada del pont: barana baixa, una escotilla, l'antena i els focus
    y1 = CY + 2.3
    for s in (-1, 1): barana([(s * 1.55, y1 - .12, -14.9), (s * 1.75, y1 - .12, -12.8)], (0, 1, 0), .5, cada=.8)
    rev((0, y1 - .1, -13.9), [(.52, 0), (.52, .2), (.46, .24), (.46, .28), (.0, .32)], 'verdf', NAU, 'y'); cano([(-.2, y1 + .2, -13.9), (-.2, y1 + .3, -13.9), (.2, y1 + .3, -13.9), (.2, y1 + .2, -13.9)], .016, 'groc', rodo=.05, n=6)
    for x in (-.55, -.18, .18, .55): en(T(x, y1 + .02, -15.35)); caixa((0, .1, 0), (.26, .2, .2), 'ferro', NAU, bis=.02); caixa((0, .1, -.105), (.2, .14, .01), 'llumb', NAU, bis=0); en(None)


def espatlla():
    """On el buc s'acaba i surt el pont: el cèrcol, els perns grossos i els propulsors d'actitud."""
    z = Z_ESP; q = r(z + .01); rev((0, 0, z), [(q - .5, -.10), (q - .05, -.10), (q + .02, -.03), (q + .02, .10), (q - .5, .10)], 'verdf', NAU, 'z', 96, False, False)
    d = Matrix.Rotation(math.pi, 4, 'Y'); perns([Matrix.Translation((math.sin(a) * (q - .16), math.cos(a) * (q - .16), z - .10)) @ d for a in [TAU * k / 48 for k in range(48)]], .055, .05)
    bm = bmesh.new(); sg = proa._sg; F = [[bm.verts.new(GB.to_3x3() @ V((x, y, z - .02))) for x, y in vora] for vora in ([(math.sin(TAU * k / 96) * (q - .3), math.cos(TAU * k / 96) * (q - .3)) for k in range(96)], [(sg(math.sin(TAU * k / 96), 2 / 2.6) * (proa.C_ + GX - .06), CY + sg(math.cos(TAU * k / 96), 2 / 2.6) * (proa.YB + GX - .06)) for k in range(96)])]      # el forat, com el pont: si no, el tallava per dins
    [bm.faces.new((F[0][k], F[0][(k + 1) % 96], F[1][(k + 1) % 96], F[1][k])) for k in range(96)]; bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    obj('mampara', bm, 'verdf', on=NAU)


def rcs(z, a):
    """Un grup de quatre propulsors petits."""
    m = lloc(z, a); en(m); fulla(0, 0, .95, .95, .2, 0, .10, 'gris', NAU, .03); rev((0, 0, .1), [(.30, 0), (.26, .28), (.18, .34), (0, .34)], 'ferro', NAU)
    for k in range(4): d = V((math.cos(k * TAU / 4), math.sin(k * TAU / 4), .30)); rev(V((0, 0, .24)) + d * .22, [(.05, 0), (.06, .07), (.13, .27), (.11, .27), (.04, .06), (0, .06)], 'tovera_p', NAU, tuple(d), 16)
    en(None); perns([m @ T(x, y, .10) for x in (-.38, 0, .38) for y in (-.38, .38)], .022, .018)


# ─── El buc: les peces ─────────────────────────────────────────────────────────

PORTA = (3.3, 7.7, -1.24, -2.02)                                             # la porta de la bodega, a babord
FILES = (8.4, 1.0, -6.4); RT = 2.25; AT = .70                                # els nou dipòsits


def buc():
    zs = [Z_ESP + .55 * (1 - math.cos(math.pi / 2 * k / 6)) for k in range(6)]; z = zs[-1] + .1
    while z < 15.8: zs.append(z); z += .7 if JOC else .36
    zs += [15.8 + 2.18 * math.sin(math.pi / 2 * k / 14) for k in range(15)]; n = 120 if JOC else 160; bm = bmesh.new(); F = []
    for z in zs: F.append([bm.verts.new(GB.to_3x3() @ (h(z, TAU * k / n) if r(z) > .02 else V((math.sin(TAU * k / n) * .02, math.cos(TAU * k / n) * .02, z)))) for k in range(n)])
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    bm.faces.new(F[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = obj('buc', bm, 'casc', True, NAU)
    z0, z1, a0, a1 = PORTA; talla(o, [tros(z0, z1, a0, a1, -.42, .4, 'porta', [])])
    for z in (11.1, -2.7, -9.9):
        anella(z - .16, z + .16, -.02, .07, 'verdf'); perns([lloc(z, TAU * (k + .5) / 90 - math.pi, .068) for k in range(90)], .035, .03)
    anella(15.5, 15.75, -.02, .09, 'ferro')
    for s in (-1, 1):                                                       # la defensa d'acer de sota la franja
        q = [(s, z / 10) for z in range(-98, 152, 5)]
        for u, v in ((-9.8, 15.0),): n_ = 50; cano([h(u + (v - u) * i / n_, s * 2.0, .16) for i in range(n_ + 1)], .085, 'gris', rodo=0, n=10); [caixa(tuple(h(z, s * 2.0, .06)), (.16, .16, .16), 'ferro', NAU) for z in [u + (v - u) * i / 16 for i in range(17)]]
        for k, a in enumerate((2.22, 2.245, 2.27)): cano([h(-9 + 23 * i / 40, s * (a + (.02 if 12 < i < 20 else 0)), .05) for i in range(41)], .028, ('ferro', 'coure', 'ferro')[k], rodo=0, n=6)
    # els ulls de bou, amb llum a dins
    for s in (-1, 1):
        for z in (-8.6, -6.6, -4.6, -.8, 1.2) + ((3.2, 5.2, 7.2) if s > 0 else ()) + (9.4,):
            en(lloc(z, s * 1.27)); rev((0, 0, 0), [(.40, 0), (.40, .06), (.36, .09), (.31, .09), (.29, .03), (.29, 0)], 'gris', NAU, tapa=False, base=False); rev((0, 0, .015), [(0, 0), (.30, 0), (0, .012)], 'ullbou', NAU); en(None); m = lloc(z, s * 1.27, .085); perns([m @ T(math.cos(q) * .355, math.sin(q) * .355, 0) for q in [TAU * k / 10 for k in range(10)]], .018, .014)
    for s in (-1, 1):
        lletres('CANTIMPLORA', -3.05 if s < 0 else 1.1, s * 1.57, 1.72); lletres('T2-0447', 13.0, s * 1.62, .85)
    lletres('AIGUA POTABLE', 9.8, 2.12, .26, plantilla=False)


def porta():
    z0, z1, a0, a1 = PORTA; w = .24; d = w / 7.17
    for q in ((z0 - w, z0, a0 + d, a1 - d), (z1, z1 + w, a0 + d, a1 - d), (z0, z1, a0, a0 + d), (z0, z1, a1 - d, a1)): tros(*q, -.02, .10, 'avis')
    for k in range(12):                                                    # la persiana de la porta
        z = z0 + (k + .5) * (z1 - z0) / 12; cano([h(z, a0 + (a1 - a0) * i / 14, -.36) for i in range(15)], .085, 'porta', rodo=0, n=8)
    for a in (a0 + .27 * (a1 - a0), a0 + .73 * (a1 - a0)): tros(z0, z1, a - .018, a + .018, -.36, -.22, 'ferro')
    # la boca rodona del túnel d'acoblament (el de Lluna Grisa): 1,22 m de radi
    m = lloc(5.5, -math.pi / 2); en(m); rev((0, 0, -.4), [(1.22, 0), (1.62, 0), (1.62, .42), (1.50, .56), (1.34, .56), (1.28, .48), (1.28, .10), (1.22, .10)], 'gris', NAU, tapa=False, base=False, n=64); rev((0, 0, -.32), [(0, 0), (1.27, 0), (1.27, .06), (1.05, .16), (0, .22)], 'taronja', NAU, n=48); rev((0, .0, -.12), [(0, 0), (.24, 0), (.24, .05), (.18, .06), (.17, .03), (0, .03)], 'gris', NAU); rev((0, 0, -.09), [(0, 0), (.17, 0), (0, .01)], 'ullbou', NAU)
    for k in range(8): q = TAU * k / 8; cano([(math.cos(q) * .30, math.sin(q) * .30, -.10), (math.cos(q) * 1.12, math.sin(q) * 1.12, -.15)], .035, 'taronja', n=8)
    n = 36; cano([(math.cos(TAU * k / n) * .52, math.sin(TAU * k / n) * .52, .02) for k in range(n)], .026, 'groc', rodo=0, tanca=True, n=8); [cano([(math.cos(q) * .52, math.sin(q) * .52, .02), (math.cos(q) * .3, math.sin(q) * .3, -.08)], .018, 'groc', n=6) for q in (.5, .5 + TAU / 3, .5 + 2 * TAU / 3)]
    en(None)
    for k in range(12): en(m @ Matrix.Rotation(TAU * k / 12, 4, 'Z')); caixa((1.56, 0, .06), (.24, .16, .22), 'ferro', NAU, bis=.02); en(None)
    perns([m @ T(math.cos(q) * 1.42, math.sin(q) * 1.42, .155) for q in [TAU * (k + .5) / 24 for k in range(24)]], .03, .025)
    for z in (z0 + .5, z1 - .5): en(lloc(z, a0 + .055, .1)); caixa((0, 0, .1), (.42, .16, .2), 'ferro', NAU, bis=.02); caixa((0, -.085, .1), (.34, .01, .13), 'llumc', NAU, bis=0); en(None)
    escala(8.75, -2.16, -1.02); escala(-10.6, 1.95, .50); escala(10.4, 2.05, .52)
    # la porta de la gent, a estribord
    m = lloc(8.75, 1.60); en(m); fulla(0, 0, 1.25, 2.25, .3, 0, .07, 'groc', NAU, .02); fulla(0, 0, 1.0, 2.0, .24, .07, .05, 'gris', NAU, .02); rev((0, .45, .12), [(.16, 0), (.16, .03), (.12, .04), (.11, .02), (0, .02)], 'ferro', NAU, tapa=False); rev((0, .45, .13), [(0, 0), (.11, 0), (0, .008)], 'ullbou', NAU); cano([(-.25, -.2, .12), (-.25, -.2, .2), (.25, -.2, .2), (.25, -.2, .12)], .018, 'taronja', rodo=.05, n=8); caixa((0, 1.28, .08), (.5, .10, .16), 'ferro', NAU); caixa((0, 1.225, .08), (.4, .01, .1), 'llumc', NAU, bis=0); en(None)
    m2 = m @ T(0, -1.28, 0); en(m2); caixa((0, 0, .38), (1.5, .05, .76), 'ferro', NAU); caixa((0, .03, .74), (1.5, .03, .04), 'avis', NAU); en(None)


def diposits():
    for i, z in enumerate(FILES):
        cs = []
        for s in (-1, 0, 1):
            a = s * AT; c = h(z, a, .55); cs.append(c); mat = 'tanc_b' if (i, s) == (1, 1) else 'tanc'; n = V((math.sin(a), math.cos(a), 0)); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=44 if JOC else 64, v_segments=26 if JOC else 40, radius=RT); o = obj('diposit', bm, mat, True, NAU); Z.recorda(o); o.data.transform(Matrix.Rotation(RND.uniform(0, 6), 4, 'Z')); o.data.transform(GB @ T(*c) @ GB.inverted())
            # el faldó, les cartel·les i els perns
            m = lloc(z, a if s else 0.); en(m); rev((0, 0, -.75), [(2.02, 0), (2.02, .86), (2.10, .88), (2.10, .98), (1.90, .98)], 'verdf', NAU, tapa=False, base=False, n=64); rev((0, 0, -.5), [(2.02, 0), (2.36, 0), (2.36, .56), (2.02, .56)], 'verdf', NAU, tapa=False, base=False, n=64); en(None)
            for k in range(16): en(m @ Matrix.Rotation(TAU * k / 16, 4, 'Z')); caixa((2.16, 0, .15), (.26, .04, .34), 'verdf', NAU, bis=.006); en(None)
            perns([m @ Matrix.Rotation(TAU * (k + .5) / 32, 4, 'Z') @ T(2.24, 0, .06) for k in range(32)], .035, .03)
            # la cinta taronja, les quatre corretges i la boca de dalt
            en(T(*c)); q = RT + .012; w = .17; pf = [(math.sqrt(q * q - y * y), y) for y in (-w, -w / 2, 0, w / 2, w)]; rev((0, .15, 0), [(math.sqrt(q * q - (y + .15) ** 2) + d, y) for d, y in ((0, -w), (.035, -w), (.035, 0), (.035, w), (0, w))], 'taronja', NAU, 'y', 64, False, False)
            for k in range(4): b_ = TAU * (k + .5) / 4; cano([(math.cos(b_) * (RT + .02) * math.cos(t), (RT + .02) * math.sin(t), math.sin(b_) * (RT + .02) * math.cos(t)) for t in [.13 + (1.18 - .13) * i / 12 for i in range(13)]], .03, 'acer', rodo=0, n=6); caixa((math.cos(b_) * (RT + .04), .15, math.sin(b_) * (RT + .04)), (.16, .26, .16), 'ferro', NAU, bis=.02)
            rev((0, RT - .12, 0), [(.80, 0), (.80, .12), (.72, .16), (.50, .18), (.50, .40), (.42, .44), (0, .46)], 'ferro', NAU, 'y', 36); en(None); perns([Matrix.Translation(c + V((math.cos(q) * .66, RT + .045, math.sin(q) * .66))) @ Matrix.Rotation(-math.pi / 2, 4, 'X') for q in [TAU * k / 14 for k in range(14)]], .03, .025)
            cano([c + V((.25, RT + .3, .1)), c + V((.25, RT + .52, .1)), c + V((.25, RT + .52, .34)), c + V((.25, RT + .38, .34))], .04, 'coure', rodo=.06, n=8); rev(tuple(c + V((-.2, RT + .3, -.1))), [(.05, 0), (.05, .16), (.11, .17), (.11, .20), (0, .21)], 'groc', NAU, 'y', 14)
            # la baixada cap a la canonada general, amb la clau de pas
            if s:
                b0 = V((s * math.sin(1.0) * (RT - .1), -math.cos(1.0) * (RT - .1), .55)) + c; b1 = h(z + .55, s * 1.13, .30); cano([b0, b0 + V((s * .28, -.12, 0)), b1 + V((0, .35, 0)) + n * .1, b1], .10, 'gris', rodo=.2, n=12); en(Matrix.Translation(b0 + V((s * .22, -.18, 0)))); cano([(math.cos(TAU * k / 20) * .20 + s * .28, .16, math.sin(TAU * k / 20) * .20) for k in range(20)], .018, 'vermellp', rodo=0, tanca=True, n=6); cano([(s * .28, -.05, 0), (s * .28, .16, 0)], .018, 'acer', n=6); [cano([(s * .28, .16, 0), (s * .28 + math.cos(q) * .2, .16, math.sin(q) * .2)], .012, 'vermellp', n=6) for q in (0, 2.1, 4.2)]; en(None)
        # l'igualador: un tub que va de boca a boca
        for A, B in zip(cs, cs[1:]): p, q = A + V((0, RT + .16, -.45)), B + V((0, RT + .16, -.45)); mg = (p + q) / 2 + V((0, .30, 0)); cano([p, p + V((0, .0, -.35)), mg + V((0, 0, -.35)), q + V((0, 0, -.35)), q], .07, 'gris', rodo=.3, n=10)
    for s in (-1, 1):                                                       # la canonada general, amb brides i suports
        z0, z1 = -8.6, 14.2; n = 60; f = lambda z: h(z, s * 1.13, .30); cano([f(z0 + (z1 - z0) * i / n) for i in range(n + 1)], .15, 'gris', rodo=0, n=14)
        for z in [z0 + .3 + k * 1.9 for k in range(12)]: rev(tuple(f(z)), [(.15, 0), (.23, 0), (.23, .05), (.15, .05)], 'ferro', NAU, 'z', 18, False, False); rev(tuple(f(z + .055)), [(.15, 0), (.23, 0), (.23, .05), (.15, .05)], 'ferro', NAU, 'z', 18, False, False); en(lloc(z + .8, s * 1.13)); caixa((0, 0, .1), (.10, .44, .22), 'ferro', NAU, bis=.015); en(None)
        cano([h(z1 + (16.3 - z1) * t ** .7, s * (1.13 + 1.62 * t ** 1.5), .30) for t in [i / 30 for i in range(31)]] + [V((s * 1.15, -5.6, 16.0))], .15, 'gris', rodo=0, n=14)
        for t in (.25, .45, .65, .85): en(lloc(z1 + (16.3 - z1) * t ** .7, s * (1.13 + 1.62 * t ** 1.5))); caixa((0, 0, .12), (.36, .10, .26), 'ferro', NAU, bis=.015); en(None)
    for z in (4.7, -2.7):                                                  # les passeres entre els dipòsits
        y = 7.42; caixa((0, y, z), (5.0, .05, 1.0), 'ferro', NAU); [caixa((-2.45 + k * .1, y + .035, z), (.02, .03, .96), 'gris', NAU, bis=0) for k in range(50)]; [caixa((x, y - .5, z), (.10, 1.0, .8), 'ferro', NAU) for x in (-2.2, -1.1, 0, 1.1, 2.2)]
        for d in (-.48, .48): barana([(-2.45, y, z + d), (2.45, y, z + d)], (0, 1, 0))
        for s in (-1, 1): escala(z, s * .36, s * 1.02, .5)
    y = 7.35; caixa((0, y - .05, 12.2), (3.0, .05, 1.6), 'ferro', NAU); [barana([(x, y, 11.5), (x, y, 12.95)], (0, 1, 0)) for x in (-1.45, 1.45)]; [caixa((x, y - .45, 12.2), (.1, .8, 1.4), 'ferro', NAU) for x in (-1.2, 1.2)]


def aletes():
    # la deriva, amb els radiadors
    bas, cim = [(11.9, 6.2), (17.7, 4.2)], [(15.0, 10.58), (18.6, 10.22)]; bm = bmesh.new(); L = []
    for s in (-1, 1): L.append([bm.verts.new(GB.to_3x3() @ V((s * g_, y, z))) for (z, y), g_ in ((bas[0], .10), ((13.4, 6.0), .30), (bas[1], .16), (cim[1], .08), ((16.2, 10.47), .14), (cim[0], .06))])
    for q in L: bm.faces.new(q)
    for k in range(6): bm.faces.new((L[0][k], L[0][(k + 1) % 6], L[1][(k + 1) % 6], L[1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.03, segments=2, affect='EDGES'); obj('deriva', bm, 'casc_l', on=NAU)
    for s in (-1, 1):
        for k in range(16): t = k / 15; z, y = 14.55 + t * 2.0, 7.15; caixa((s * .25, y + 1.0, z + .32), (.05, 2.0, .05), 'ferro', NAU, Matrix.Rotation(.30, 4, 'X'), .004)
        en(T(s * .235, 9.55, 16.75) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y')); fulla(0, 0, 1.9, .55, .08, 0, .012, 'taronja', NAU, .003); en(None)
    en(T(0, 10.60, 16.9)); caixa((0, 0, 0), (.14, .12, .5), 'ferro', NAU, bis=.02); rev((0, .05, 0), [(.09, 0), (.09, .10), (0, .16)], 'llumb', NAU, 'y', 14); en(None)
    # els estabilitzadors
    for s in (-1, 1):
        x0, x1 = 5.4, 9.6; bm = bmesh.new(); L = []
        for d in (-1, 1): L.append([bm.verts.new(GB.to_3x3() @ V((s * x, .35 + d * g_ + (x - x0) * .06, z))) for x, z, g_ in ((x0, 11.6, .10), (x0, 13.2, .30), (x0, 16.6, .14), (x1, 17.0, .06), (x1, 15.2, .13), (x1, 14.2, .05))])
        for q in L: bm.faces.new(q)
        for k in range(6): bm.faces.new((L[0][k], L[0][(k + 1) % 6], L[1][(k + 1) % 6], L[1][k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.03, segments=2, affect='EDGES'); obj('estab', bm, 'verd', on=NAU)
        caixa((s * 9.2, .60, 15.6), (.42, .30, 2.5), 'taronja', NAU, bis=.03); rev((s * 9.62, .62, 15.0), [(.10, 0), (.10, .12), (0, .20)], 'llumv' if s < 0 else 'llumg', NAU, (s, 0, 0), 14)
        for k in range(9): caixa((s * (6.9 + k * .2), .62 + k * .012, 14.9), (.05, .07, 2.2), 'ferro', NAU, bis=.004)


def popa():
    zf = 17.6
    for s in (-1, 1):
        x, y = s * 2.45, -.45; e = (x, y, zf - 1.0)
        rev(e, [(1.45, 0), (1.45, 1.05), (1.32, 1.2), (1.0, 1.26), (1.0, 1.0)], 'ferro', NAU, tapa=False, n=48); rev((x, y, zf), [(.98, 0), (.98, .5), (.80, .7), (.62, .95), (.55, 1.12)], 'gris', NAU, tapa=False, n=40); rev((x, y, zf + .55), [(.90, 0), (1.06, .03), (1.06, .25), (.84, .28)], 'taronja', NAU, tapa=False, base=False, n=40)
        pf = [(.56, 1.1), (.70, 1.35), (.95, 1.8), (1.25, 2.45), (1.52, 3.2), (1.70, 4.0), (1.74, 4.4)]; rev((x, y, zf), pf + [(1.66, 4.4), (1.62, 4.0), (1.44, 3.2), (1.17, 2.45), (.87, 1.8), (.62, 1.35), (.45, 1.1), (0, 1.0)], 'tovera', NAU, tapa=False, base=False, n=64)
        for k in range(44): a = TAU * k / 44; cano([(x + math.cos(a) * (q + .015), y + math.sin(a) * (q + .015), zf + z) for q, z in pf], .026, 'tovera', rodo=0, n=5)
        for z, q in ((1.8, .96), (2.9, 1.42), (4.32, 1.74)): rev((x, y, zf + z), [(q, 0), (q + .075, .02), (q + .075, .10), (q, .12)], 'ferro', NAU, tapa=False, base=False, n=48)
        for k in range(3): a = TAU * k / 3 + .5; p = V((x + math.cos(a) * 1.55, y + math.sin(a) * 1.55, zf + .1)); q = V((x + math.cos(a) * 1.22, y + math.sin(a) * 1.22, zf + 2.1)); cano([p, p.lerp(q, .55)], .085, 'ferro', n=10); cano([p.lerp(q, .5), q], .05, 'acer', n=10)
        cano([(x + s * .3, y + 1.3, zf - .2), (x + s * .2, y + 1.35, zf + .7), (x, y + 1.15, zf + 1.4), (x, y + .75, zf + 1.35)], .09, 'coure', rodo=.3, n=10); cano([(x - s * .6, y - 1.3, zf - .2), (x - s * .5, y - 1.3, zf + .8), (x - s * .3, y - .9, zf + 1.3)], .07, 'gris', rodo=.3, n=10)
    for y in (.55, -1.45): caixa((0, y, zf + .25), (2.4, .22, .3), 'ferro', NAU, bis=.03)
    for s in (-1, 1): cano([(s * .95, -1.35, zf + .3), (-s * .95, .5, zf + .3)], .07, 'ferro', n=8)
    # a dalt, una escotilla i el rètol d'avís; a baix, dos motors petits
    m = T(0, 2.75, 17.45); en(m); rev((0, 0, -.1), [(.75, 0), (.75, .2), (.66, .26), (0, .30)], 'gris', NAU, n=40); cano([(math.cos(TAU * k / 24) * .34, math.sin(TAU * k / 24) * .34, .34) for k in range(24)], .022, 'groc', rodo=0, tanca=True, n=8); [cano([(0, 0, .2), (math.cos(q) * .34, math.sin(q) * .34, .34)], .016, 'groc', n=6) for q in (0, 2.1, 4.2)]; en(None); perns([m @ T(math.cos(q) * .69, math.sin(q) * .69, .13) for q in [TAU * k / 18 for k in range(18)]], .028, .024)
    for s in (-1, 1): rev((s * .8, -3.0, 17.0), [(.42, 0), (.42, .4), (.26, .5), (.24, .6), (.40, 1.1), (.52, 1.5), (.48, 1.5), (.2, .62), (0, .6)], 'tovera_p', NAU, tapa=False, n=28); en(T(s * 3.6, 2.4, 16.75)); caixa((0, 0, 0), (.5, .3, .3), 'ferro', NAU, bis=.03); caixa((0, 0, .155), (.42, .22, .01), 'llumv', NAU, bis=0); en(None)
    # la mànega, enrotllada sota la popa
    c = V((0, -5.86, 15.3)); en(Matrix.Translation(c))
    for s in (-1, 1): rev((s * 1.0, 0, 0), [(0, 0), (1.12, 0), (1.12, .07), (.2, .10), (0, .10)], 'taronja', NAU, (s, 0, 0), 40); caixa((s * 1.22, .55, 0), (.12, 1.7, .7), 'ferro', NAU, bis=.03)
    for j in range(3): [rev((-.93 + k * .186 + (j % 2) * .09, 0, 0), [(.62 + j * .15 + .08 * math.cos(q), .08 * math.sin(q)) for q in [TAU * i / N for N in (5 if JOC else 8,) for i in range(N + 1)]], 'manega', NAU, 'x', 40, False, False) for k in range(10 - j % 2)]
    en(None); cano([c + V((.5, -.95, .3)), c + V((.5, -.95, 1.2)), c + V((.5, -.6, 1.7))], .08, 'manega', rodo=.3, n=10); rev(tuple(c + V((.5, -.66, 1.62))), [(.09, 0), (.16, .02), (.16, .3), (.20, .32), (.20, .42), (.12, .42)], 'acer', NAU, (0, .75, .65), 16)


def potes():
    for z, k in ((10.2, 1), (-1.0, 1), (-9.0, .8)):
        for s in (-1, 1):
            a = s * 2.52; tros(z - 2.0 * k, z + 1.5 * k, a - .115, a + .115, -.02, .10, 'verdf'); cano([h(z - 1.6 * k, a, .10), h(z + .6 * k, a, .16)], .13, 'acer', n=12); cano([h(z - .4 * k, a, .10), h(z + .8 * k, a, .15)], .19, 'ferro', n=12); en(lloc(z - 1.75 * k, a, .06)); rev((0, 0, 0), [(.52, 0), (.52, .07), (.40, .16), (.2, .2), (0, .2)], 'groc', NAU, n=28); en(None)


def detalls():
    """Tapes, reixes, agafadors, focus, antenes... on no destorben res."""
    for z in (-11.2, 13.6):
        for a in (.86, -.86, 2.35, -2.35): rcs(z, a)
    for s in (-1, 1): agafador(-9.2, s * 1.2, 2.6, s * 1.2, n=12); agafador(-12.0, s * 1.02, -12.0, s * .25, n=6); reixa(-10.2, s * 2.12 if s > 0 else s * 2.12, 1.1, .7); reixa(12.6, s * 2.12, 1.5, .8); reixa(1.8, s * 2.42, 1.6, .7)
    vist = [(3., 8.9, -2.2, -1.), (-9.2, 3, -1.72, -1.05), (-5.2, 9.4, 1.05, 1.72), (10., 16., 1.5, 1.75), (10., 16., -1.75, -1.5), (-11.9, -10., -1.75, -1.5), (-11.9, -10., 1.5, 1.75)]; n = 0
    while n < 46:
        z, a = RND.uniform(-11, 14.8), RND.choice((-1, 1)) * RND.choice((RND.uniform(1.42, 1.74), RND.uniform(2.05, 2.9)))
        if any(z0 - .6 < z < z1 + .6 and a0 - .06 < a < a1 + .06 for z0, z1, a0, a1 in vist): continue
        w, q = RND.uniform(.4, 1.1), RND.uniform(.35, .75); vist.append((z - w / 2, z + w / 2, a - q / 14, a + q / 14)); tapa(z, a, w, q, RND.choice(('verd', 'verd', 'verd', 'verdf', 'gris')), nansa=RND.random() < .3); n += 1
    # els pedaços soldats: planxes noves damunt de les velles
    for z, a, w, q, m in ((-5.6, 1.98, 1.5, 1.1, 'verd'), (11.9, -1.35, 1.2, 1.5, 'gris'), (-.2, -2.15, 1.9, .9, 'verdf'), (6.4, 2.18, 1.3, 1.4, 'verd'), (-7.9, -1.98, 1.0, 1.3, 'coure')): d = q / 14; tros(z - w / 2, z + w / 2, a - d, a + d, -.02, .035, m); perns([lloc(z + x * (w / 2 - .06), a + y * (d - .008), .034) for x in [-1 + 2 * i / 7 for i in range(8)] for y in (-1, 1)], .02, .016)
    # el pal amb el llum vermell, la parabòlica i els fuets
    y = r(-10.7); en(T(0, y - .1, -10.7)); rev((0, 0, 0), [(.30, 0), (.30, .12), (.12, .2), (.09, .3), (.07, 3.0), (0, 3.0)], 'ferro', NAU, 'y', 16); [cano([(-.6, q, 0), (.6, q, 0)], .02, 'acer', n=6) for q in (2.0, 2.4)]; [cano([(x, 2.0, 0), (x, 2.75, 0)], .012, 'acer', n=6) for x in (-.6, -.3, .3, .6)]; rev((0, 3.0, 0), [(.12, 0), (.12, .16), (0, .26)], 'llumv', NAU, 'y', 16); [cano([(0, 1.9, 0), (x, .1, z)], .010, 'acer', n=5) for x, z in ((1.3, .8), (-1.3, .8), (0, -1.2))]; en(None)
    en(T(1.6, r(-9.4) - .35, -9.4) @ Matrix.Rotation(-.5, 4, 'Z') @ Matrix.Rotation(-.35, 4, 'X')); rev((0, 0, 0), [(.22, 0), (.18, .5), (.10, .6), (.1, .9), (0, .9)], 'ferro', NAU, 'y', 16); rev((0, .95, 0), [(0, 0), (.3, .04), (.6, .16), (.85, .36), (.83, .38), (.58, .19), (.3, .08), (0, .04)], 'crema', NAU, 'y', 36, False, False); [cano([(math.cos(q) * .8, 1.3, math.sin(q) * .8), (0, 1.75, 0)], .012, 'acer', n=5) for q in (0, 2.1, 4.2)]; rev((0, 1.68, 0), [(.06, 0), (.06, .14), (0, .15)], 'ferro', NAU, 'y', 10); en(None)
    for x, z, L in ((-1.3, -9.0, 2.2), (-1.7, -8.8, 1.5), (3.2, 12.6, 1.9)): p = V((x, math.sqrt(r(z) ** 2 - x * x), z)); cano([p, p + V((x * .05, L, .15))], .014, 'acer', n=5); rev(tuple(p - V((0, .03, 0))), [(.07, 0), (.05, .18), (0, .2)], 'ferro', NAU, 'y', 10)
    for s in (-1, 1):                                                       # els focus que il·luminen el nom
        for z in ((-7, -3, 1) if s < 0 else (-3, 1, 5)): p = h(z, s * 1.33, .0); cano([p, h(z, s * 1.33, .55)], .022, 'ferro', n=6); en(lloc(z, s * 1.335, .55)); caixa((0, 0, 0), (.34, .12, .14), 'ferro', NAU, bis=.02); caixa((0, -.065, -.0), (.28, .01, .1), 'llumc', NAU, bis=0); en(None)


def extres():
    """Els materials que falten, de dins i petits."""
    def simple(nom, a, b_, rug, met=0.): g = G(nom); M[nom] = g.fi(g.mes(g.rampa(g.soroll(3, 6), .3, .7), a, b_), rug, None, 0, met, pols=.05, brut=.4)
    simple('dinsv', '#64735a', '#748467', .6); simple('vermellp', '#8f2a1c', '#b23a28', .5); simple('tovera_p', '#2f2d2b', '#4e4a45', .4, .75)
    m = M['llumc'].copy(); m.name = 'ullbou'; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = C.lin('#e8a048'); p.inputs['Emission Strength'].default_value = .55; p.inputs['Base Color'].default_value = (.03, .04, .04, 1); p.inputs['Roughness'].default_value = .06; M['ullbou'] = m


# ─── Les imatges ───────────────────────────────────────────────────────────────

SOLS = {'popa': (.75, .62, .45), 'toveres': (.8, .45, .6), 'sota': (-.8, .15, .5), 'espai': (-.55, .50, -.30)}
VISTES = {      # des d'on, cap on, angle vertical (o ('orto', amplada))
    'proa': ((-27, 8.5, -34), (-.3, .3, -1.2), 33), 'popa': ((25, 11, 37), (.6, .4, 3.4), 33), 'costat': ((-90, 1.8, 2), (0, 1.8, 2), ('orto', 44)), 'pont': ((-7.2, 4.6, -24.5), (-.2, .7, -14.6), 38),
    'llom': ((-10.5, 14.5, -9.5), (.2, 7.6, 2.4), 45), 'porta': ((-15.5, 2.2, .6), (-7, .4, 5.0), 40), 'toveres': ((9.5, 1.6, 28), (.8, -1.2, 18), 42), 'sota': ((-15, -17, 24), (0, -2, 4), 45), 'espai': ((-30, 3.5, -31), (3.5, 1.2, -1.5), 32)}


def espai(bg, l):
    """A l'espai, amb la Grisa a sota: tot negre, el sol fort i la llum que torna de la lluna."""
    t = bg.id_data; [t.links.remove(q) for q in list(bg.inputs[0].links)]; bg.inputs[0].default_value = (.004, .005, .007, 1); bg.inputs[1].default_value = 1.; l.energy = 5.5; S.render.film_transparent = False
    g = G('lluna'); n1, n2, n3 = g.soroll(.0045, 9, .62), g.soroll(.02, 9, .65), g.soroll(.0012, 4); vo = g.n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = .011; g.l(g.pos, vo.inputs['Vector']); cr = g.op('SUBTRACT', g.rampa(vo.outputs[0], .16, .24), g.rampa(vo.outputs[0], .24, .36, 0, .6))
    col = g.mes(g.rampa(n3, .4, .62), '#5c5a57', '#8b8880'); col = g.mes(g.rampa(n1, .35, .68), col, '#a29f96', 'MULTIPLY'); p = g.n('ShaderNodeBsdfPrincipled'); g.l(col, p.inputs['Base Color']); p.inputs['Roughness'].default_value = 1.; b = g.n('ShaderNodeBump'); b.inputs['Distance'].default_value = 14.; g.l(g.op('ADD', g.op('ADD', n1, g.op('MULTIPLY', n2, .3)), g.op('MULTIPLY', cr, .25)), b.inputs['Height']); g.l(b.outputs[0], p.inputs['Normal']); o = g.n('ShaderNodeOutputMaterial'); g.l(p.outputs[0], o.inputs[0]); M['lluna'] = g.m
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=256, v_segments=128, radius=900); bm.transform(Matrix.Translation(GB.to_3x3() @ V((560, -830, 760)))); obj('lluna', bm, 'lluna', True, [])
    k = bpy.data.lights.new('rebot', 'SUN'); k.energy = .5; k.angle = 1.2; k.color = (.80, .86, 1.); q = bpy.data.objects.new('rebot', k); S.collection.objects.link(q); q.rotation_euler = (GB.to_3x3() @ V((.3, -.9, .3))).to_track_quat('Z', 'Y').to_euler()


def render():
    out = ARG[ARG.index('--render') + 1]; out = os.path.join(AQUI, out); os.makedirs(out, exist_ok=True); rapid = '--rapid' in ARG; nomes = ARG[ARG.index('--nomes') + 1].split(',') if '--nomes' in ARG else VISTES
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc, sp, cr = (t.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB')); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; t.links.new(tc.outputs['Generated'], sp.inputs[0]); t.links.new(sp.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements; e[0].color = C.lin('#6d6a64'); e[0].position = .3; e[1].color = C.lin('#b9c6d2'); e[1].position = .75; bg.inputs[1].default_value = .75
    l = bpy.data.lights.new('sol', 'SUN'); l.energy = 4.2; l.angle = .012; l.color = (1, .94, .85); so = bpy.data.objects.new('sol', l); S.collection.objects.link(so); so.rotation_euler = (GB.to_3x3() @ V((-.62, .72, -.42))).to_track_quat('Z', 'Y').to_euler()
    C.cycles(24 if rapid else 80); S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .15; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = (960, 540) if rapid else (1920, 1080)
    c = bpy.data.cameras.new('c'); c.clip_end = 5000; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    for nom, (a, b_, f) in VISTES.items():
        if nom not in nomes: continue
        so.rotation_euler = (GB.to_3x3() @ V(SOLS.get(nom, (-.62, .72, -.42)))).to_track_quat('Z', 'Y').to_euler()
        if nom == 'espai': espai(bg, l)
        a, b_ = GB.to_3x3() @ V(a), GB.to_3x3() @ V(b_)
        if isinstance(f, tuple): c.type = 'ORTHO'; c.ortho_scale = f[1]
        else: c.type = 'PERSP'; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(f)
        o.location = a; o.rotation_euler = (b_ - a).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(out, nom + '.png'); bpy.ops.render.render(write_still=True); print('FET', nom, flush=True)


def amagat(o):
    """Treu les cares que no es veuran mai: el que és dins del buc (tret de la porta de la bodega) i la meitat de sota dels dipòsits, dins del faldó."""
    z0, z1, a0, a1 = PORTA; inv = GB.to_3x3().inverted(); bm = bmesh.new(); bm.from_mesh(o.data); W = o.matrix_world
    def dins(v):
        p = inv @ (W @ v.co); a = math.atan2(p.x, p.y); q = math.hypot(p.x, p.y)
        if not Z_ESP + .6 < p.z < 17.3 or (z0 - .3 < p.z < z1 + .3 and a1 - .06 < a < a0 + .06): return False
        if o.name.startswith('diposit'):
            i = min(FILES, key=lambda f: abs(f - p.z)); s = min((-1, 0, 1), key=lambda s: abs(s * AT - a)); n = nor(i, s * AT); return (p - h(i, s * AT)).dot(n) < .05
        return q < r(p.z) - .05
    D = {v for v in bm.verts if dins(v)}; bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in D for v in f.verts)], context='FACES'); bm.to_mesh(o.data); n = len(bm.faces); bm.free(); return n


def joc():
    """Les quatre peces de public/cantimplora."""
    tria = lambda L, f: [o for o in L if f(o.data.materials[0].name)]; llum = lambda n: n in LLUMS
    nau = [o for o in tria(NAU, lambda n: not llum(n)) if len(o.data.polygons) and amagat(o)]; dins = tria(DINS, lambda n: not llum(n)); llums = [o for o in tria(NAU + DINS, llum) if len(o.data.polygons)]
    dg = bpy.context.evaluated_depsgraph_get(); fetes = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg))) for o in nau + dins + llums + VIDRES if len(o.modifiers)]      # (tots els modificadors d'un cop: d'un en un, un minut)
    for o, me in fetes: o.modifiers.clear(); o.data = me
    for o in llums:                                                       # el color, a la u
        uv = o.data.uv_layers.new(name='bake'); u = (LLUMS.index(o.data.materials[0].name) + .5) / 8; uv.data.foreach_set('uv', [u, .5] * len(o.data.loops))
    for o in VIDRES: o.data.uv_layers.new(name='bake')
    sense = [C.uneix(llums, 'canti_llums'), C.uneix(VIDRES, 'canti_vidre')]
    for o in sense: o.hide_render = True
    a, b = Z.ajunta({'cantimplora': nau}), Z.ajunta({'canti_dins': dins}); print('TRIANGLES', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in (('nau', a), ('dins', b), ('llums', sense[0]), ('vidre', sense[1]))}, flush=True)
    C.ESCALA = lambda m: 1. if m.startswith('casc') or m == 'dinsv' else .8 if m.startswith('tanc') else .45      # el buc i els dipòsits són el que es veu de prop
    if '--compta' not in ARG: cou_oclusio('cantimplora', {'cantimplora': (a, 4096), 'dins': (b, 1024)}, sense=sense, prop=1.6)


def main():
    mats(); extres()
    for f in (buc, pont, espatlla, porta, diposits, aletes, popa, potes, detalls): en(None); f()
    bpy.context.view_layer.update(); q = [V(v.co) for o in NAU for v in o.data.vertices]; mn, mx = [min(v[i] for v in q) for i in range(3)], [max(v[i] for v in q) for i in range(3)]; print('MIDES llarg %.2f, alt %.2f, ample %.2f' % (mx[1] - mn[1], mx[2] - mn[2], mx[0] - mn[0]), flush=True)
    if '--render' in ARG: render()
    else: joc()


main()
