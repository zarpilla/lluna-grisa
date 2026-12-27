"""
Els llocs que es recorden del congost, de Cabal a la presa (src/gris/congost.ts, tasca 1637): el pont vell, la canonada de la Confraria, l'arc de
roca, la roca encallada del pas estret i la boca de Cabal.

    blender -b -P models/congost.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/congost.py                                   public/congost

Cada peça, al seu lloc: x de banda a banda, y des del fons del riu i z cap a la presa. Les alçades i les amplades són les dels cossos de congost.ts.
L'arc i la roca són de la mateixa pedra que la vall: el joc els posa el material del terreny, i d'aquí només en surt la forma.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import nimbus as NB
from nimbus import tubx
from peces_cisterna import caixa, rev, anell, disc, hexa, en, lletra, R, V, GB
from cuina import G, M, S, obj
from metall import cou_oclusio, T
from textos import text as txt

PI, TAU = math.pi, math.tau
ATLES = {k: {} for k in ('pont', 'canonada', 'boca', 'roca')}
MIDES = {'pont': 3072, 'canonada': 2048, 'boca': 3072, 'roca': 256}


def peca(a, n): ATLES[a][n] = []; return ATLES[a][n]


def mats():
    NB.mats()
    def NB_simple(nom, a, b_, rug, esc): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .002, .1, pols=0, brut=.6, gasta='#7a6a5c', quantgasta=.8)
    def pedra(nom, a, b_, fila, ample, junta, gr, verd=.5):
        """Carreus en filades (x o z al llarg, y amunt), amb la junta menjada, regalims i verdet a baix."""
        g = G(nom); x, y, z = Z.loc(g); n1, n2, n3 = g.soroll(.35, 8), g.soroll(2.4, 9, .7), g.soroll(11, 7, .7)
        g_ = g.n('ShaderNodeNewGeometry'); s_ = g.n('ShaderNodeSeparateXYZ'); g.l(g_.outputs['Normal'], s_.inputs[0]); costat = g.op('GREATER_THAN', g.op('ABSOLUTE', s_.outputs[0]), .7)
        u = g.op('ADD', g.op('MULTIPLY', x, g.op('SUBTRACT', 1., costat)), g.op('MULTIPLY', y, costat)); u = g.op('ADD', u, g.op('MULTIPLY', g.op('SUBTRACT', n2, .5), .16)); w = g.op('ADD', z, g.op('MULTIPLY', g.op('SUBTRACT', n2, .5), .1))
        f = g.op('FLOOR', g.op('DIVIDE', g.op('ADD', w, 100.), fila)); u = g.op('ADD', g.op('ADD', u, 400.), g.op('MULTIPLY', g.op('FRACT', g.op('MULTIPLY', f, .618)), ample))
        fr = lambda q, p: g.op('MULTIPLY', g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', q, p)), .5))), p)
        j = g.op('MINIMUM', fr(g.op('ADD', w, 100.), fila), fr(u, ample)); ju = g.rampa(j, junta, junta * .25)
        id_ = g.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); c_ = g.n('ShaderNodeCombineXYZ'); g.l(f, c_.inputs[0]); g.l(g.op('FLOOR', g.op('DIVIDE', u, ample)), c_.inputs[1]); g.l(c_.outputs[0], id_.inputs[0])
        col = g.mes(g.rampa(n1, .3, .7), a, b_); col = g.mes(g.op('MULTIPLY', id_.outputs[0], .5), col, '#6d655b', 'MULTIPLY'); col = g.mes(g.op('MULTIPLY', g.rampa(n3, .45, .75), .35), col, '#a9a196')
        col = g.mes(g.op('MULTIPLY', ju, .8), col, '#2b2824'); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(.8, 7, .65, estira=(5, 5, .35)), .5, .72), .6), col, '#38342e')
        col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', g.rampa(n2, .42, .62), g.rampa(g.op('ADD', z, g.op('MULTIPLY', n1, 9.)), 19., 5.)), verd), col, '#4c5138')
        M[nom] = g.fi(col, .92, g.op('ADD', g.op('SUBTRACT', g.op('ADD', g.op('MULTIPLY', n3, .35), g.op('MULTIPLY', id_.outputs[0], .3)), ju), .4), gr, 0, pols=0, brut=.7)
    pedra('carreu', '#837a6e', '#968c7d', .62, 1.25, .05, .05); pedra('dovella', '#8d8375', '#a09586', 40., 80., .01, .03, .2); pedra('formigo', '#7b7a76', '#8d8b86', 3.1, 14., .02, .008, .8); NB_simple('rovell', '#4b3428', '#5e4030', .8, 7)


def pont():
    on = peca('pont', 'pont'); rnd = random.Random(5); DZ = 2.75; ARCS = [(0, 17.2, 11.5), (-28.2, 5.8, 23.), (28.2, 5.8, 23.)]; DALT = 31.6
    xs = sorted({*[-36 + 72 * k / 40 for k in range(41)], *[c + s * r * math.sin(PI / 2 * k / 22) for c, r, _ in ARCS for s in (-1, 1) for k in range(23)]})
    # el cos: les dues cares i la volta, tros a tros; el salt del pilar a l'arc, dret
    bm = bmesh.new(); q = lambda *p: bm.faces.new([bm.verts.new(a) for a in p])
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-5: continue
        m = (a + b) / 2; dins = any(abs(m - c) < r for c, r, _ in ARCS); ya = yb = -4
        if dins: ya, yb = [next(y + math.sqrt(max(0., r * r - (x - c) ** 2)) * (1. if r < 10 else .92) for c, r, y in ARCS if abs(m - c) < r) for x in (a, b)]
        for s in (-1, 1): p = [(a, ya, s * DZ), (b, yb, s * DZ), (b, DALT, s * DZ), (a, DALT, s * DZ)]; q(*(p if s > 0 else p[::-1]))
        q((a, ya, -DZ), (b, yb, -DZ), (b, yb, DZ), (a, ya, DZ))
    for c, r, y in ARCS:                                                # els brancals
        for s in (-1, 1): p = [(c + s * r, -4, -DZ), (c + s * r, -4, DZ), (c + s * r, y, DZ), (c + s * r, y, -DZ)]; q(*(p if s < 0 else p[::-1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bm.transform(GB); obj('cos', bm, 'carreu', False, on)
    # les dovelles, una per una, una mica sortides
    for c, r, y in ARCS:
        n = 31 if r > 10 else 13
        for k in range(n):
            a = PI * (k + .5) / n; e = 1. if r < 10 else .92; clau = k == n // 2
            for s in (-1, 1): caixa((c + math.cos(a) * (r + .52), y + math.sin(a) * (r + .52) * e, s * (DZ + rnd.uniform(.0, .05))), (1.1 + (.35 if clau else 0), PI * r / n - .05, .42), 'dovella', on, R(a), bis=.05)
        for s in (-1, 1): caixa((c + s * (r + .3), y - .3, 0), (1.5, .55, DZ * 2 + .5), 'dovella', on, bis=.06)
    # els pilars del mig: el tallamar i la sabata
    for s in (-1, 1):
        for zz in (-1, 1):
            bm = bmesh.new(); f = [[bm.verts.new(p) for p in ((s * 19.8 - 2.6 * e, h, zz * DZ), (s * 19.8 + 2.6 * e, h, zz * DZ), (s * 19.8, h, zz * (DZ + 2.7 * e)))] for h, e in ((-4, 1), (9, 1), (11.6, .02))]
            for A, B in zip(f, f[1:]): [bm.faces.new((A[i], A[(i + 1) % 3], B[(i + 1) % 3], B[i])) for i in range(3)]
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('t', bm, 'carreu', False, on)
        caixa((s * 19.8, -.6, 0), (6.4, 3.4, DZ * 2 + 6.6), 'dovella', on, bis=.15)
    # la cornisa, l'empedrat i l'ampit, amb el tros que falta
    for s in (-1, 1):
        for k in range(36): caixa((-35 + k * 2, DALT + .12, s * (DZ + .12)), (1.94, .42, .72), 'dovella', on, R(rnd.uniform(-.006, .006)), bis=.04)
        for k in range(48):
            x = -35.2 + k * 1.5; falta = s > 0 and 3.5 < x < 12.5
            if falta and rnd.random() < .82: continue
            h = rnd.uniform(.35, .6) if falta or (s > 0 and (2 < x < 14)) else 1.; caixa((x, DALT + .33 + h / 2, s * (DZ - .02) + rnd.uniform(-.02, .02)), (1.46, h, .46), 'dovella', on, R(rnd.uniform(-.01, .01), 'y'), bis=.05)
    caixa((0, DALT + .05, 0), (72, .3, DZ * 2), 'formigo', on, bis=.02)
    for s, h in ((3.6, .9), (6.4, 1.05), (9.4, 1.), (12.3, .9)): tubx([(s, DALT + .2, DZ - .1), (s + .03, DALT + .3 + h, DZ - .06)], .05, 'coure', on)       # el passamà de tub on falta l'ampit
    for h in (.55, .98): tubx([(3.2, DALT + .3 + h, DZ - .06), (6.4, DALT + .27 + h, DZ - .02), (9.4, DALT + .31 + h, DZ - .07), (12.8, DALT + .3 + h, DZ - .06)], .04, 'coure', on)
    # els fanals (l'un, tort) i les claus de ferro
    for x, t in ((-9.8, 0), (16, .22)):
        en(T(x, DALT + 1.3, -DZ) @ R(t)); rev((0, 0, 0), [(.16, 0), (.16, .1), (.06, .2), (.05, 2.8), (.07, 2.86), (.0, 2.9)], 'ferro', on, 'y', 10); tubx([(0, 2.7, 0), (0, 3.25, .1), (0, 3.4, .7), (0, 3.2, 1.05)], .035, 'ferro', on, rodo=.25); rev((0, 2.86, 1.05), [(.17, 0), (.2, .12), (.1, .3), (.03, .4)], 'ferro', on, 'y', 12); en(None)
    for x in (-23.5, -11.5, 11.5, 23.5):
        for s in (-1, 1):
            for a in (PI / 4, -PI / 4): caixa((x, 28.4, s * (DZ + .06)), (1.7, .16, .08), 'coure', on, R(a), bis=.02)
            hexa((x, 28.4, s * (DZ + .08)) if s > 0 else (x, 28.4, -DZ - .2), .14, .12, 'ferro', on)
    # els tubs que la Kessel hi va penjar, i el rètol
    for h, r, m in ((29.9, .26, 'blau'), (29.25, .17, 'crema')):
        tubx([(-36, h, -DZ - .55), (36, h, -DZ - .55)], r, m, on, n=12)
        for k in range(12): anell((-33 + k * 6, h, -DZ - .55), r, r + .06, .14, 'ferro', on, 'x', 14)
    for k in range(18): x = -34 + k * 4; tubx([(x, 30.5, -DZ), (x, 30.5, -DZ - .9), (x, 28.8, -DZ - .9), (x, 28.8, -DZ)], .04, 'ferro', on, rodo=.02)
    for zz, g_ in ((-DZ - 1., PI), (DZ + .1, 0)):                          # cap a Cabal, el de la Kessel; cap a la presa, el d'abans, picat a la pedra
        en(T(0, 30.35 if g_ else 30.2, zz) @ R(g_, 'y'))
        if g_: caixa((0, -.1, 0), (6.6, 1.5, .08), 'crema', on, bis=.02); lletra(txt('pasTancat'), (0, .12, .045), .62, 'fosc', on); lletra(txt('kesselGracies'), (0, -.5, .045), .34, 'fosc', on)
        else: caixa((0, -.05, .02), (7.6, 1.3, .16), 'dovella', on, bis=.04); lletra(txt('pontLessa'), (0, -.08, .105), .72, 'fosc', on)
        en(None)
    for k in range(9):                                                  # els broquets, i els blocs caiguts a la riba
        x = -32 + k * 8; caixa((x, 30.75, DZ + .5), (.3, .2, .9), 'dovella', on, bis=.03)
    for k in range(14): x, z = 7 + rnd.uniform(-7, 7), DZ + rnd.uniform(1, 9); caixa((x, .15 + rnd.uniform(-.2, .3), z), (1.4, .6, .5), 'dovella', on, R(rnd.uniform(0, 3), 'y') @ R(rnd.uniform(-.4, .4)), bis=.06)


def canonada():
    on = peca('canonada', 'canonada'); Y, r = 25., 1.15; rnd = random.Random(8)
    for k in range(8):                                                  # els trams, amb la brida i els cargols
        x = -32 + k * 8; m = 'crema' if k != 5 else 'blau'
        rev((x + .12, Y, 0), [(r, 0), (r, 7.76)], m, on, 'x', 28, False, False)
        for q in (x + .0, x + 7.88): anell((q, Y, 0), r - .05, r + .24, .12, 'coure', on, 'x', 28)
        for j in range(14): a = TAU * j / 14; hexa((x - .1, Y + math.cos(a) * (r + .13), math.sin(a) * (r + .13)), .055, .34, 'ferro', on, 'x')
        for q in (2.6, 5.3): anell((x + q, Y, 0), r, r + .035, .09, 'ferro', on, 'x', 28)
    for zz, g_ in ((r + .01, 0), (-r - .01, PI)): en(T(0, Y, zz) @ R(g_, 'y')); [lletra(t, (x, -.36, .0), 1.15, 'fosc', on) for t, x in ((txt('confraria1'), -5.2), (txt('confraria2'), 3.6))]; en(None)
    en(T(13.8, Y, 0)); caixa((0, 0, 0), (1.9, 2.75, 2.75), 'fosc', on, bis=.5); [caixa((s * .7, 0, 0), (.14, 2.95, 2.95), 'acer', on, bis=.5) for s in (-1, 1)]       # el pedaç de la Kessel, amb la clau de pas
    rev((0, 1.35, 0), [(.3, 0), (.3, .3), (.13, .42), (.09, 1.3)], 'ferro', on, 'y', 14); anell((0, 2.62, 0), .52, .62, .09, 'vermell', on, 'y', 26); [caixa((0, 2.66, 0), (1.1, .06, .07), 'vermell', on, R(PI * k / 3, 'y'), bis=.02) for k in range(3)]
    for s in (-1, 1): en(R(0 if s > 0 else PI, 'y')); lletra(txt('kessel'), (0, -.1, 1.385), .27, 'blanc', on); en(None); en(T(13.8, Y, 0))
    en(None)
    # la passera de sobre, amb la barana a trossos
    for k in range(60):
        x = -29.5 + k; 
        if k in (37, 38, 39): continue
        [caixa((x, Y + r + .16, -.42 + j * .12), (.96, .05, .03), 'galva', on, bis=.004) for j in range(8)]
    for s in (-.5, .5): tubx([(-30, Y + r + .12, s), (30, Y + r + .12, s)], .05, 'ferro', on)
    for k in range(21):
        x = -30 + k * 3
        if x in (6, 9): continue
        tubx([(x, Y + r + .1, .5), (x + (.5 if x == 3 else 0), Y + r + 1.2, .5 + (.3 if x == 3 else 0))], .03, 'groc', on)
    for h in (.65, 1.18): tubx([(-30, Y + r + h, .5), (0, Y + r + h, .5), (3.4, Y + r + h - .05, .75)], .028, 'groc', on); tubx([(12, Y + r + h, .5), (30, Y + r + h, .5)], .028, 'groc', on)
    # els cavallets
    for s in (-1, 1):
        for zz in (-1, 1):
            for dx in (-1, 1): tubx([(s * 17 + dx * 2.1, -5, zz * 2.3), (s * 17 + dx * .8, Y - r - .2, zz * .95)], .15, 'rovell', on, n=10)
            n = 6
            for k in range(n):
                f = lambda t, dx: (s * 17 + dx * (2.1 + (.8 - 2.1) * t), -5 + (Y - r + 4.8) * t, zz * (2.3 + (.95 - 2.3) * t)); a, b = k / n, (k + 1) / n
                tubx([f(a, -1), f(b, 1)], .055, 'rovell', on); tubx([f(a, 1), f(b, -1)], .055, 'rovell', on); tubx([f(b, -1), f(b, 1)], .07, 'rovell', on)
        for k in range(1, 7): t = k / 6; h = -5 + (Y - r + 4.8) * t; z = 2.3 + (.95 - 2.3) * t; [tubx([(s * 17 + dx * (2.1 - 1.3 * t), h, -z), (s * 17 + dx * (2.1 - 1.3 * t), h, z)], .07, 'rovell', on) for dx in (-1, 1)]
        caixa((s * 17, Y - r - .12, 0), (2.4, .3, 2.6), 'ferro', on, bis=.03); [rev((s * 17 + dx * 2.1, -5.4, zz * 2.3), [(.9, 0), (.9, .9), (.6, 1.3)], 'formigo', on, 'y', 14) for dx in (-1, 1) for zz in (-1, 1)]
    for k in range(9): x = rnd.uniform(-9, 9); tubx([(x, Y - r + .1, rnd.uniform(-.4, .4)), (x, Y - r - rnd.uniform(.4, 1.5), rnd.uniform(-.4, .4))], rnd.uniform(.02, .05), 'rovell', on, n=6)


def soroll(p, e, o=5): return noise.fractal(p * e, .9, 2.1, o)


def roca():
    """L'arc: un tub gros de pedra que surt d'una paret i entra a l'altra. I la roca que va caure i es va quedar encallada."""
    on = peca('roca', 'arc'); n, m = 110, 34; bm = bmesh.new(); f = []
    for i in range(n + 1):
        a = PI * (-.09 + 1.18 * i / n); c = V((math.cos(a) * 37, 6 + math.sin(a) * 35, 0)); u = V((math.cos(a), math.sin(a), 0)); peu = abs(math.cos(a)) ** 3; A = []
        for k in range(m):
            b = TAU * k / m; d = u * math.cos(b) * (6. + 3.5 * peu) + V((0, 0, 1)) * math.sin(b) * (6.6 + 4.5 * peu); p = c + d; q = p + V((31, 7, 2)); h = soroll(q, .09) * 3.2 + soroll(q, .4, 4) * .8
            h += .45 * (math.floor((p.y + soroll(q, .06) * 3) / 1.7) % 2); h = min(h, 1.7) if math.cos(b) < -.2 else h; A.append(bm.verts.new(p + d.normalized() * h))      # (cap a dins no pot baixar gaire: hi passa la guarda)
        f.append(A)
    for A, B in zip(f, f[1:]): [bm.faces.new((A[k], A[(k + 1) % m], B[(k + 1) % m], B[k])) for k in range(m)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('arc', bm, 'formigo', True, on)
    on = peca('roca', 'falca'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.)
    for v in bm.verts:
        d = v.co.normalized(); d = V((d.x, max(-.62, min(.7, d.y * 1.15)), max(-.75, min(.75, d.z)))); p = V((d.x * 17, d.y * 8.5, d.z * 9)); q = p + V((3, 90, 14)); v.co = p + p.normalized() * (soroll(q, .1) * 2.6 + soroll(q, .42, 4) * .6 + .4 * (math.floor((p.y + soroll(q, .06) * 3) / 1.6) % 2))
    bm.transform(GB); obj('falca', bm, 'formigo', True, on)


def boca():
    """La boca de Cabal, per on surten les guardes: el mur, la porta aixecada, i el túnel al darrere (cap a -z)."""
    on = peca('boca', 'boca'); W, H, ZF, ZD = 18.8, 27.6, -1., -7.
    for s in (-1, 1):
        caixa((s * (W + 25.5), 22, (ZF + ZD) / 2), (51, 60, ZF - ZD), 'formigo', on, bis=.12)
        for k in range(5): x = s * (W + 5 + k * 10.5); caixa((x, 18, ZF + .9), (2.2, 52, 2.2), 'formigo', on, bis=.15); caixa((x, 45.2, ZF + .7), (2.9, 1.2, 2.6), 'formigo', on, bis=.1)
        caixa((s * (W - .3), H / 2 - 2, ZF + .35), (1.7, H + 6, 1.5), 'fosc', on, bis=.05); [caixa((s * (W - .3), h, ZF + 1.12), (1.3, .5, .06), 'groc', on, R(.5 * s), bis=.01) for h in (1.2 + 1.3 * k for k in range(19))]
    caixa((0, 40, (ZF + ZD) / 2), (W * 2 + .2, 24.8, ZF - ZD), 'formigo', on, bis=.12); caixa((0, 52.6, -4), (106, 1.4, 8), 'formigo', on, bis=.12)
    caixa((0, H + 1.4, ZF + .9), (W * 2 + 3, 3.2, 2.6), 'fosc', on, bis=.08); [caixa((-W + 1.4 + k * 2.85, H + 1.4, ZF + 2.22), (2.6, 2.6, .08), 'llis', on, bis=.03) for k in range(14)]
    for k in range(5): caixa((0, H - .5 - k * .62, ZF - 1.2), (W * 2 - 1, .58, .3), 'planxes', on, bis=.04)                   # la porta, enrotllada a dalt
    # les lletres, i el rètol de sota
    en(T(0, 36.4, ZF)); [caixa((x, 2.6, .12), (.3, 7.6, .24), 'ferro', on, bis=.02) for x in (-13.6, -4.6, 4.6, 13.6)]; [caixa((0, h, .3), (29.5, .22, .22), 'ferro', on, bis=.02) for h in (.4, 4.9)]; lletra(txt('cabal'), (0, 0, .52), 8.2, 'crema', on); en(None)
    en(T(0, H + 5.3, ZF)); lletra(txt('sortidaGuardes'), (0, 0, .03), 1.25, 'blanc', on); en(None)
    # els focus, la passarel·la i l'escala
    for x in (-15.5, -5.2, 5.2, 15.5): en(T(x, H + 3.6, ZF + 2) @ R(.7, 'x')); caixa((0, 0, .3), (1.5, .9, .6), 'ferro', on, bis=.06); caixa((0, 0, .62), (1.3, .7, .05), 'blanc', on, bis=.02); en(None)
    for s in (-1, 1):
        x0, x1 = s * (W + 2), s * (W + 33); caixa(((x0 + x1) / 2, 30, ZF + 2.9), (31, .14, 1.7), 'galva', on, bis=.02); [tubx([(x0, 30 + h, ZF + 3.7), (x1, 30 + h, ZF + 3.7)], .045, 'groc', on) for h in (.6, 1.1)]
        [tubx([(x0 + s * k * 3.1, 30, ZF + 3.7), (x0 + s * k * 3.1, 31.1, ZF + 3.7)], .04, 'groc', on) for k in range(11)]; [tubx([(x0 + s * k * 6.2, 29.9, ZF + 3.6), (x0 + s * k * 6.2, 27.4, ZF)], .09, 'ferro', on) for k in range(6)]
        for h, r, m in ((24.5, .7, 'crema'), (22.6, .45, 'blau')):
            tubx([(s * 66, h, ZF + 1.2), (s * (W + 8.2 - (1.9 if r < .6 else 0)), h, ZF + 1.2), (s * (W + 8.2 - (1.9 if r < .6 else 0)), -4, ZF + 1.2)], r, m, on, rodo=1.6, n=12); [anell((s * (W + 13 + k * 6), h, ZF + 1.2), r, r + .14, .25, 'ferro', on, 'x', 16) for k in range(6)]
    for s in (-.3, .3): tubx([(-W - 16 + s, -3, ZF + .5), (-W - 16 + s, 30.3, ZF + .5)], .045, 'ferro', on)
    for k in range(80): tubx([(-W - 16.3, -2 + k * .4, ZF + .5), (-W - 15.7, -2 + k * .4, ZF + .5)], .022, 'ferro', on)
    # el túnel, amb els anells i el terra
    for s in (-1, 1): caixa((s * (W + .4), H / 2 - 2, ZD - 10), (.8, H + 8, 20), 'fosc', on, bis=.05)
    caixa((0, H + .4, ZD - 10), (W * 2 + 2, .8, 20), 'fosc', on, bis=.05); caixa((0, H / 2 - 2, ZD - 20.2), (W * 2 + 2, H + 8, .5), 'negre', on, bis=.05); caixa((0, .2, ZD - 8.), (W * 2, 1.2, 25), 'formigo', on, bis=.08)
    for k in range(5):
        z = ZD - 1 - k * 4.3; [caixa((s * (W - .3), H / 2, z), (.7, H, .7), 'ferro', on, bis=.05) for s in (-1, 1)]; caixa((0, H - .3, z), (W * 2, .7, .7), 'ferro', on, bis=.05)
    ll = peca('boca', 'llums_boca')
    for k in range(4):
        for s in (-1, 1): caixa((s * (W - .75), 15, ZD - 3.1 - k * 4.3), (.12, 6, .5), 'blanc', ll, bis=.03)
    for s in (-1, 1): caixa((s * (W - .3), H + 3.4, ZF + 2.4), (.7, .7, .3), 'blanc', ll, bis=.08)


def main():
    mats(); [f() for f in (pont, canonada, roca, boca)]
    for a in ATLES.values():
        for k, L in a.items(): [Z.recorda(o) for o in L]; print(k, len(L), sum(len(o.data.polygons) for o in L), flush=True)
    if '--render' in Z.ARGS:
        for (k, L), x in zip([q for d in ATLES.values() for q in d.items()], (0, 100, 200, 300, 420, 420)):
            for o in L: o.data.transform(GB @ T(x, 0, 0) @ GB.inverted())
        Z.imatges({'pont': ((-14, 14, 46), (0, 18, 0), 48), 'ampit': ((2, 37, 13), (7, 31.5, 0), 45), 'darrere': ((-9, 27, -17), (0, 29, 0), 45), 'canonada': ((88, 17, 32), (100, 17, 0), 48), 'clau': ((108, 28, 8), (112, 25, 0), 45), 'arc': ((190, 14, 62), (200, 22, 0), 48), 'falca': ((290, -8, 34), (300, 0, 0), 45), 'boca': ((402, 12, 64), (420, 22, 0), 50), 'porta': ((428, 7, 24), (416, 20, -4), 60)}); return
    llocs = {}
    for a, d in ATLES.items():
        x = 0.
        for k, L in d.items():
            am = max(v.co.length for o in L for v in o.data.vertices); llocs[k] = (x + am, 0, 0); m = GB @ T(x + am, 0, 0) @ GB.inverted(); x += 2 * am + 4
            for o in L: o.data.transform(m); o.data.update()
    cou_oclusio('congost', {a: (Z.ajunta(d), MIDES[a]) for a, d in ATLES.items()}, llocs)


if __name__ == '__main__': main()
