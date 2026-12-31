"""
Coses petites per trobar i tocar, que no calen per avançar (1694): la maleta deixada a l'herba, entre la nau i el poble, i el micròfon amagat a la
caseta de la pols de Cabal, sota el termos.

    blender -b -P models/troballes.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/troballes.py                                               public/troballes

Al joc: src/gris/maleta.ts i src/gris/cabal/main.ts. `maleta`: l'origen, a terra, al mig; la nansa, a +z. `tapa`: l'origen, a l'eix de les frontisses
(0, ALT, -FONS/2), tancada. `emissora`: l'origen, a terra; el davant mira a -z. `micro`: el de mà, penjat del ganxo de l'emissora (GANXO).
"""
import math, os, random, sys
import bmesh
from mathutils import noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from cuina import G, M, tela
from peces_cisterna import caixa, rev, anell, disc, tubx, en, R, V, GB, ESPAI, obj
from metall import cou_oclusio, aparta, T, _rodo

C.LLEU = True
MALETA, MICRO = {'maleta': [], 'tapa': []}, {'emissora': [], 'micro': []}
AMPLE, FONS, ALT, TAPA = .62, .42, .125, .05
GANXO = (.175, .19, -.06)                      # (també a cabal/main.ts)
rnd = random.Random(1694)


def mats():
    def mat(nom, a, b_, taca, rug, esc, q=.4, gr=.0006, estira=None, met=0., gasta=None, pols=.2):
        g = G(nom); n = g.soroll(esc, 8, .65, estira=estira); n2 = g.soroll(9, 8, .7); c = g.mes(g.rampa(n, .3, .7), a, b_); f = g.rampa(n2, .52, .7); c = g.mes(g.op('MULTIPLY', f, q), c, taca)
        M[nom] = g.fi(c, rug, g.op('ADD', n, g.op('MULTIPLY', f, .4)), gr, met, pols=pols, brut=.75, gasta=gasta, quantgasta=.7)
    mat('fibra', '#6b4a30', '#80593a', '#4a3a2a', .68, 60, .5, gasta='#a88a66'); mat('cuiro', '#3a2418', '#50331f', '#6b5d4a', .6, 30, .4, gasta='#8a6a4a'); mat('llauto', '#7d6636', '#a08448', '#4a3f2c', .42, 14, .5, met=.4)
    mat('folre', '#b9a986', '#c9bb9a', '#8c7b5e', .95, 90, .35); mat('ratlla', '#8d5a4a', '#a06a58', '#6b5d4a', .95, 90, .3)
    mat('tovallola', '#c9c4b4', '#dcd8ca', '#a39a86', .98, 120, .25, .002); mat('franja', '#3f6f7c', '#4d8290', '#8c8676', .98, 120, .2, .002); mat('banyador', '#a8412f', '#bd5240', '#7a4a3a', .85, 80, .15); mat('blanc', '#d4cfc0', '#e4e0d4', '#a39a86', .85, 80, .2)
    mat('goma', '#1d2224', '#2b3134', '#6b665c', .7, 30, .25); mat('vidre', '#5c8288', '#74989c', '#a8a698', .18, 8, .3)
    mat('ferro', '#4b5550', '#5a655f', '#5a3f2c', .6, 14, .5, gasta='#8d9490'); mat('galva', '#777d7f', '#8f9597', '#5f5a50', .5, 12, .4, met=.25); mat('negre', '#1a1b1c', '#282a2b', '#5a564e', .55, 24, .2); mat('escala', '#cfc8b2', '#ddd7c4', '#9a8f78', .6, 10, .3); mat('vermell', '#a03422', '#b8432d', '#5a2a1c', .5, 12, .2)


def cubeta(w, d, h, gr, y, mat, dins, on, r=.035, cap=1):
    """Una cubeta de cantells rodons, oberta cap amunt (cap = 1) o cap avall (-1), folrada per dins."""
    p, q = _rodo(w, d, r), _rodo(w - 2 * gr, d - 2 * gr, r - gr * .6); n = len(p); b = .008
    def cara(files, m, fons):
        bm = bmesh.new(); L = [[bm.verts.new((x * e + 0, y + cap * yy, z * f)) for x, z in pp] for pp, yy, e, f in files]
        for A, B in zip(L, L[1:]):
            for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
        bm.faces.new(L[fons]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        c = V((0, y + cap * h / 2, 0)); f0 = min(bm.faces, key=lambda f: abs(f.normal.y) - (len(f.verts) == 4)); f0.normal_update()
        fora = (f0.calc_center_median() - c).dot(f0.normal) > 0
        if fora != (m == mat): bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.transform(GB @ ESPAI[0]); obj('cubeta', bm, m, on=on)
    e, f = 1 - 2 * b / w, 1 - 2 * b / d
    cara([(p, 0, e, f), (p, b, 1, 1), (p, h, 1, 1), (q, h, 1, 1)], mat, 0); cara([(q, h, 1, 1), (q, gr, 1, 1)], dins, 1)


def cantoneres(w, d, h, y, cap, on):
    """Les cantoneres de cuiro: un tros de la mateixa cubeta, una mica més gran."""
    p = _rodo(w + .006, d + .006, .038); n = len(p) // 4
    for k in range(4):
        P = p[k * n:(k + 1) * n]; sx, sz = (1 if P[0][0] > 0 else -1), (1 if P[0][1] > 0 else -1); a, z = P[0], P[-1]
        P = [(a[0], a[1] - sz * .045) if abs(a[0]) > w / 2 else (a[0] - sx * .045, a[1]), *P, (z[0], z[1] - sz * .045) if abs(z[0]) > w / 2 else (z[0] - sx * .045, z[1])]
        bm = bmesh.new(); A = [bm.verts.new((x, y + cap * .004, zz)) for x, zz in P]; B = [bm.verts.new((x, y + cap * min(h, .06), zz)) for x, zz in P]; D = [bm.verts.new((x * .97, y - cap * .003, zz * .96)) for x, zz in P]
        for i in range(len(P) - 1): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i])); bm.faces.new((D[i], D[i + 1], A[i + 1], A[i]))
        bm.faces.new(D); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); f0 = bm.faces[0]; f0.normal_update()
        if f0.calc_center_median().x * f0.normal.x < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.transform(GB @ ESPAI[0]); obj('cantonera', bm, 'cuiro', on=on)


def drap(c, w, d, h, mat, on, gir=0., ona=.006, capes=1, franges=()):
    """Roba plegada: capes de tela amb el llom rodó a -x, una mica desiguals."""
    en(ESPAI[0] @ T(*c) @ R(gir, 'y'))
    for k in range(capes):
        gr = h / capes; y0 = k * gr; dx, dz = rnd.uniform(-.006, .006), rnd.uniform(-.006, .006); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = V((v.co.x * w + dx, y0 + (v.co.y + .5) * gr * .96, v.co.z * d + dz))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=gr * .4, segments=3, profile=.6, affect='EDGES'); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .05], cuts=9, use_grid_fill=True)
        for v in bm.verts: v.co.y += noise.noise(V((v.co.x * 7, k * 3.1, v.co.z * 7))) * ona * (.4 + (v.co.y - y0) / gr)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); fr = [f.index for f in bm.faces]
        bm.transform(GB @ ESPAI[0]); obj('drap', bm, mat, True, on)
        for x0, x1 in franges:       # la franja: una tira que segueix la mateixa onada
            tira(lambda s, t: (x0 + (x1 - x0) * s + dx, y0 + gr * .965 + noise.noise(V(((x0 + (x1 - x0) * s + dx) * 7, k * 3.1, ((t - .5) * d * .97 + dz) * 7))) * ona * 1.4 + .0012, (t - .5) * d * .97 + dz), 3, 30, 'franja', on)
    en(None)


def tira(f, nu, nv, mat, on, gruix=.0012):
    e = ESPAI[0].copy(); tela(lambda s, t: tuple((e @ V(f(s, t)))[i] for i in (0, 1, 2)), nu, nv, mat, gruix, on)


def maleta():
    on = MALETA['maleta']; W, D, H = AMPLE, FONS, ALT; cubeta(W, D, H, .007, 0, 'fibra', 'folre', on); cantoneres(W, D, H, 0, 1, on)
    # la vora de metall, els tancadors, les frontisses i la nansa
    p = _rodo(W + .002, D + .002, .036); tubx([(x, H - .002, z) for x, z in [*p, p[0]]], .004, 'llauto', on, rodo=.001, n=8)
    for s in (-1, 1):
        caixa((s * .2, H - .03, D / 2 + .003), (.044, .05, .008), 'llauto', on, bis=.002); rev((s * .2, H - .038, D / 2 + .006), [(.011, 0), (.01, .004), (0, .005)], 'llauto', on, 'z', 16, base=False)
        caixa((s * .19, H - .012, -D / 2 - .004), (.05, .024, .006), 'llauto', on, bis=.002)
        caixa((s * .075, H * .5, D / 2 + .004), (.026, .03, .008), 'llauto', on, bis=.002)
    tubx([(-.075, H * .5, D / 2 + .01), (-.072, H * .5 - .03, D / 2 + .024), (-.04, H * .5 - .045, D / 2 + .028), (.04, H * .5 - .045, D / 2 + .028), (.072, H * .5 - .03, D / 2 + .024), (.075, H * .5, D / 2 + .01)], .009, 'cuiro', on, rodo=.02, n=12)
    for s in (-1, 1): caixa((s * .13, H * .5, D / 2 + .0015), (.024, H * .9, .004), 'cuiro', on, bis=.001)
    # a dins: roba plegada a sota, la tovallola amb les franges (un cantó surt i no deixa tancar la tapa), el banyador i les ulleres de nedar
    drap((-.0, .008, -.01), .56, .36, .036, 'folre', on, 0, .004, 1); drap((-.12, .042, -.02), .29, .33, .066, 'tovallola', on, .03, .006, 3, ((-.115, -.09), (-.075, -.066)))
    f = lambda s, t: (-.2 + s * .1 + .012 * math.sin(t * 5), .1 + .036 * min(1, t * 3.4) * (1 if t < .55 else 1 - ((t - .55) / .45) ** 2 * 1.35) + .003 * math.sin(s * 9 + t * 4), .1 + t * .165)
    tira(f, 8, 26, 'tovallola', on, .006); tira(lambda s, t: (f(s, .82 + t * .1)[0], f(s, .82 + t * .1)[1] + .0045, f(s, .82 + t * .1)[2]), 8, 5, 'franja', on, .0015)
    banyador(on); ulleres(on)


def banyador(on):
    """Un banyador d'una peça, estirat: el cos, els tirants i un cinturó blanc."""
    en(T(.148, .052, .004) @ R(-.12, 'y')); h = lambda x, z: .012 + .006 * noise.noise(V((x * 14, 2.2, z * 14))) + .012 * math.exp(-((abs(x) - .045) ** 2 + (z + .075) ** 2) / .0011)
    mig = lambda t: .062 + .022 * math.cos(t * math.tau / .72) if t < .72 else .084 * (1 - ((t - .72) / .28) ** .8 * .72)
    cos = lambda s, t, d=0.: ((s * 2 - 1) * mig(t), h((s * 2 - 1) * mig(t), -.11 + t * .24) + d, -.11 + t * .24 + .022 * (1 - (2 * abs(s - .5)) ** 2) * (1 - t) ** 3)
    tira(cos, 22, 30, 'banyador', on, .004); tira(lambda s, t: cos(s, .44 + t * .075, .0032), 22, 3, 'blanc', on, .0015)
    for s in (-1, 1): tira(lambda a, t: (s * (.068 - .02 * math.sin(t * 3)) + (a - .5) * .013, .014 + .005 * math.sin(t * 6 + s), -.105 - t * .07), 3, 12, 'banyador', on, .003)
    en(None)


def ulleres(on):
    en(T(-.06, .143, -.05) @ R(.35, 'y') @ R(-1.2, 'x'))
    for s in (-1, 1):
        en(T(-.06, .143, -.05) @ R(.35, 'y') @ R(-1.25, 'x') @ T(s * .034, 0, 0)); rev((0, 0, 0), [(.029, -.008), (.032, 0), (.03, .014), (.025, .016), (.023, .011)], 'goma', on, 'z', 28, tapa=False, base=False); disc((0, 0, .009), .0245, .003, 'vidre', on, 'z', 28)
    en(T(-.06, .143, -.05) @ R(.35, 'y') @ R(-1.25, 'x')); tubx([(-.008, 0, .008), (0, .004, .01), (.008, 0, .008)], .004, 'goma', on, rodo=.002, n=8); en(None)
    tubx([(.0, .148, -.07), (.012, .135, -.09), (.004, .119, -.04), (-.05, .117, .0), (-.11, .117, .004), (-.135, .13, -.02), (-.118, .148, -.03)], .0035, 'goma', on, rodo=.04, n=8)


def tapa():
    """Tancada, amb l'eix a l'origen: s'estén cap a +z i les parets baixen fins a y = 0."""
    on = MALETA['tapa']; W, D, H = AMPLE, FONS, TAPA; en(T(0, 0, D / 2)); cubeta(W, D, H, .007, H, 'fibra', 'folre', on, cap=-1); cantoneres(W, D, H, H, -1, on)
    p = _rodo(W + .002, D + .002, .036); tubx([(x, .003, z) for x, z in [*p, p[0]]], .004, 'llauto', on, rodo=.001, n=8)
    for s in (-1, 1):
        caixa((s * .2, .012, D / 2 + .004), (.034, .034, .007), 'llauto', on, bis=.002); caixa((s * .19, .012, -D / 2 - .004), (.05, .02, .006), 'llauto', on, bis=.002); rev((s * .19 - .025, 0, -D / 2 - .006), [(0, 0), (.006, 0), (.006, .05), (0, .05)], 'llauto', on, 'x', 12)
        caixa((s * .13, H + .001, 0), (.024, .004, D - .01), 'cuiro', on, bis=.001); caixa((s * .13, H / 2, D / 2 + .0015), (.024, H, .004), 'cuiro', on, bis=.001)
    # per dins: la butxaca del folre, amb la goma arrugada, i les ratlles
    tira(lambda s, t: ((s - .5) * (W - .05), H - .012 - .004 * math.sin(t * 3) - .0025 * math.sin(s * 95) * t ** 2, -D / 2 + .22 + t * -.18), 76, 4, 'ratlla', on, .002)
    en(None)


def emissora():
    on = MICRO['emissora']; caixa((0, .095, 0), (.3, .17, .19), 'ferro', on, bis=.008); caixa((0, .095, -.098), (.284, .154, .01), 'galva', on, bis=.003); [caixa((x, .006, z), (.03, .012, .03), 'goma', on, bis=.003) for x in (-.12, .12) for z in (-.07, .07)]
    for x in (-.13, .13):
        for y in (.03, .16): rev((x, y, -.103), [(.005, 0), (.004, .003), (0, .004)], 'negre', on, (0, 0, -1), 10, base=False)
    caixa((-.045, .128, -.104), (.15, .036, .004), 'escala', on, bis=.001)                                     # el dial: ratlles i l'índex vermell
    for k in range(19): caixa((-.112 + k * .0074, .128 + (.004 if k % 3 else 0), -.1066), (.0016, .012 if k % 3 else .021, .001), 'negre', on, bis=0)
    caixa((-.079, .128, -.1074), (.0026, .032, .0012), 'vermell', on, bis=0)
    for x, r in ((-.095, .017), (-.04, .017), (.075, .024)): rev((x, .062 if r < .02 else .11, -.103), [(r * 1.15, 0), (r * 1.15, .004), (r, .006), (r * .92, .02), (0, .021)], 'negre', on, (0, 0, -1), 24, base=False); caixa((x, (.062 if r < .02 else .11) + r * .55, -.1243), (.0025, r * .7, .001), 'escala', on, bis=0)
    for k in range(5): caixa((.075, .04 + k * .009, -.1035), (.075, .0035, .002), 'negre', on, bis=0)              # la reixeta
    rev((.012, .062, -.103), [(.0085, 0), (.0085, .004), (.0065, .006), (.0055, .004)], 'galva', on, (0, 0, -1), 16, tapa=False, base=False)          # el cèrcol del pilot (la bombeta la posa el joc)
    caixa((0, .184, 0), (.12, .008, .02), 'cuiro', on, bis=.003); gx, gy, gz = GANXO; tubx([(.15, gy - .03, gz), (gx, gy - .03, gz), (gx, gy, gz)], .004, 'galva', on, rodo=.008, n=8)
    # l'antena: un fil que va per terra fins a la paret i s'enfila cap a la teulada
    tubx([(-.1, .13, .09), (-.12, .1, .16), (-.16, .008, .3), (-.3, .006, .7), (-.36, .008, 1.2), (-.37, .05, 1.258), (-.36, .8, 1.262), (-.38, 1.8, 1.262), (-.37, 2.9, 1.25)], .0035, 'negre', on, rodo=.05, n=7)
    for y in (.5, 1.2, 1.9, 2.6): caixa((-.367, y, 1.262), (.024, .008, .01), 'galva', on, bis=.001)


def micro():
    """L'origen, a l'ull de dalt, d'on penja."""
    on = MICRO['micro']; anell((0, -.006, 0), .006, .0095, .004, 'galva', on, 'z', 18)
    en(T(0, -.055, 0)); bm = bmesh.new(); f = _rodo(.05, .078, .02); n = len(f); L = [[bm.verts.new((x * e, y * e2, z)) for x, y in f] for z, e, e2 in ((.017, .84, .88), (.012, 1, 1), (-.008, 1, 1), (-.016, .84, .88))]
    for A, B in zip(L, L[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    bm.faces.new(L[0]); bm.faces.new(L[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('cos', bm, 'negre', on=on)
    disc((0, .01, -.0155), .017, .0015, 'galva', on, (0, 0, -1), 24); [caixa((0, .01 + k * .006, -.0175), (.028 - abs(k) * .005, .0022, .0014), 'negre', on, bis=0) for k in range(-2, 3)]; caixa((-.027, .008, -.001), (.007, .036, .013), 'vermell', on, bis=.002); en(None)
    # el cable de molla, fins al costat de l'emissora
    p, N = [], 84; a, b_, c = V((0, -.096, 0)), V((.045, -.21, -.03)), V((-.03, -.125, .06))
    for k in range(N + 1):
        t = k / N; q = a * (1 - t) ** 2 + b_ * 2 * t * (1 - t) + c * t * t; r = .0062 * min(1, t * 8, (1 - t) * 8); p.append((q.x + r * math.cos(k * 1.25), q.y + r * .5 * math.sin(k * 1.25), q.z + r * math.sin(k * 1.25)))
    tubx(p, .0019, 'negre', on, rodo=0, n=4)


def main():
    mats(); maleta(); tapa(); emissora(); micro(); tot = {**MALETA, **MICRO}; llocs = aparta(tot, 4.)
    if '--render' in Z.ARGS:
        import bpy
        gb = lambda m: GB @ m @ GB.inverted()
        for n, m in (('tapa', T(0, ALT, -FONS / 2) @ R(-1.85, 'x')), ('micro', T(*GANXO))):      # muntades, per a la imatge
            a = {'tapa': 'maleta', 'micro': 'emissora'}[n]
            for o in tot[n]: o.data.transform(gb(T(*llocs[a]) @ m @ T(*[-c for c in llocs[n]])))
        X = lambda n, p: (llocs[n][0] + p[0], p[1], p[2])
        return Z.imatges({k: (X(n, a), X(n, b), f) for k, n, a, b, f in (('maleta', 'maleta', (.35, .85, 1.0), (0, .12, -.05), 40), ('dins', 'maleta', (.05, .75, .3), (.02, .06, 0), 40), ('micro', 'emissora', (.3, .4, -.75), (.02, .1, 0), 30))})
    cou_oclusio('troballes', {'maleta': (Z.ajunta(MALETA), 1024), 'emissora': (Z.ajunta(MICRO), 1024)}, llocs)


main()
