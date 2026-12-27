"""
El final de la segona sortida de Nimbus (src/gris/nimbus/), mirat de prop: la boca de la llançadora 6, amb l'embut d'una sola peça que baixa fins al forat, i el
bloc de gel que la Vet hi porta: un tros arrencat de la gelera, de cares trencades, amb esquerdes i bombolles a dins, gebre i uns quants cristalls als caps.

    blender -b -P models/boca.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/boca.py                                    public/boca
    node eines/comprimeix.mjs boca                                  (després)

Peces: 'boca' (+y amunt, l'origen al sostre de la 6), 'forat' (el fons, que el joc pinta negre), 'llum_boca' i 'bloc' (la x, al llarg; les cares de z,
netes de cristalls: la del darrere és on la Vet posa les mans).
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import nimbus as NB
from nimbus import tubx
from peces_cisterna import caixa, rev, disc, hexa, en, lletra, R, V, GB, ESPAI
from cuina import G, M, obj
from metall import cou_oclusio, T, aparta
from textos import text as txt

PI, TAU = math.pi, math.tau
P = {}; Q = {}


def mats():
    NB.mats()
    # l'embut: acer rascat pels blocs que hi han baixat, i cada cop més fosc cap al forat
    g = G('acer_e'); n = g.soroll(3, 7); r = g.soroll(9, 8, .75, estira=(3, 3, .5)); c = g.mes(g.rampa(n, .3, .7), '#5f666b', '#7d858a'); c = g.mes(g.op('MULTIPLY', g.rampa(r, .55, .68), .6), c, '#aab2b6'); c = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(5, 9, .7), .58, .7), .5), c, '#5b4030'); c = g.mes(g.rampa(g.xyz()[2], .62, .1), c, '#07090b')
    M['acer_e'] = g.fi(c, g.rampa(r, .3, .7, .6, .38), r, .003, .3, pols=0, brut=.4)
    # el gel del bloc: fons blau, núvols blancs, vels d'esquerda i bombolles
    g = G('gel_b'); def_ = lambda esc, forma='DISTANCE_TO_EDGE', al=1.: _voronoi(g, esc, forma, al)
    nuvol = g.rampa(g.soroll(1.9, 9, .62, dist=.6), .42, .68); c = g.mes(g.rampa(g.soroll(1.1, 6), .35, .65), '#2f7391', '#6db0c6'); c = g.mes(g.op('MULTIPLY', nuvol, .8), c, '#d9ecf1')
    esq = g.op('MULTIPLY', g.rampa(def_(2.3), .035, .0), g.rampa(g.soroll(2.6, 5), .42, .62)); fina = g.op('MULTIPLY', g.rampa(def_(6.5), .03, .0), g.rampa(g.soroll(3.3, 5), .5, .66)); bomb = g.op('MULTIPLY', g.rampa(def_(38, 'F1', .9), .2, .1), g.rampa(g.soroll(2.1, 6), .5, .64))
    for f, q in ((esq, .85), (fina, .6), (bomb, .8)): c = g.mes(g.op('MULTIPLY', f, q), c, '#f6fcfd')
    gebre = g.op('MULTIPLY', g.rampa(g.soroll(3.1, 10, .8), .54, .66), .85); v = g.vora(.03); gebre = g.op('MAXIMUM', gebre, g.op('MULTIPLY', v, g.rampa(g.soroll(9, 6), .35, .6))); c = g.mes(gebre, c, '#f2f8f9')
    M['gel_b'] = g.fi(c, g.op('ADD', .08, g.op('MULTIPLY', gebre, .6)), g.op('ADD', g.op('MULTIPLY', gebre, g.op('ADD', .4, g.op('MULTIPLY', g.soroll(30, 4, .5), .12))), g.op('ADD', g.op('MULTIPLY', g.soroll(4.5, 6), .8), g.op('MULTIPLY', esq, -.5))), .012, 0, pols=0, brut=0)


def _voronoi(g, esc, forma, al):
    x = g.n('ShaderNodeTexVoronoi', feature=forma); x.inputs['Scale'].default_value = esc; x.inputs['Randomness'].default_value = al
    d = g.n('ShaderNodeVectorMath', operation='ADD'); n = g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.; g.l(g.pos, n.inputs['Vector']); m = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(n.outputs[1], m.inputs[0]); m.inputs['Scale'].default_value = .35
    g.l(g.pos, d.inputs[0]); g.l(m.outputs[0], d.inputs[1]); g.l(d.outputs[0], x.inputs['Vector']); return x.outputs['Distance']


# (el forat, per sobre dels tubs del sostre de la 6, que si no hi treuen el cap)
# ─── La boca ─────────────────────────────────────────────────────────────────

BORA, COLL = 1.68, .88          # la mitja amplada del marc per dins i el radi del forat


def embut(on, n=96, m=14):
    """D'un quadrat, a dalt, a la rodona del forat, sense cap junta oberta."""
    bm = bmesh.new(); F = []
    for j in range(m + 1):
        t = j / m; y = .90 - .66 * t ** 1.25; A = []
        for k in range(n):
            a = TAU * (k + .5) / n; c, s = math.cos(a), math.sin(a); q = (BORA + .02) / max(abs(c), abs(s)); r = q + (COLL - q) * (t ** .8); A.append(bm.verts.new((r * c, y, r * s)))
        F.append(A)
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB @ ESPAI[0]); obj('embut', bm, 'acer_e', True, on)
    pt = lambda a, t: (lambda c, s: (lambda q: V((((q + (COLL - q) * t ** .8) * c), .90 - .66 * t ** 1.25, (q + (COLL - q) * t ** .8) * s)))((BORA + .02) / max(abs(c), abs(s))))(math.cos(a), math.sin(a))
    for k in range(4): a = PI / 4 + k * PI / 2; tubx([tuple(pt(a, t / 8)) for t in range(9)], .022, 'acer_e', on, rodo=.02, n=8)      # les soldadures dels cantells
    for k in range(4):
        for x in (-1.2, -.6, 0, .6, 1.2): p = pt(k * PI / 2 + math.atan2(x, BORA), .07); hexa(tuple(p), .035, .025, 'acer', on, 'y')


def boca():
    on = P['boca'] = []
    for s in (-1, 1): caixa((0, .42, s * 1.95), (4.5, .95, .55), 'llis', on, bis=.05); caixa((s * 1.95, .42, 0), (.55, .95, 3.4), 'llis', on, bis=.05); caixa((0, .905, s * 1.95), (4.3, .03, .4), 'groc', on, bis=.008); caixa((s * 1.95, .905, 0), (.4, .03, 3.5), 'groc', on, bis=.008)
    for k in range(9):
        for s in (-1, 1): en(T(-1.95 + k * .49, .924, s * 1.95) @ R(.7, 'y')); caixa((0, 0, 0), (.13, .006, .5), 'negre', on, bis=0); en(T(s * 1.95, .9245, -1.6 + k * .4) @ R(.7, 'y')); caixa((0, 0, 0), (.5, .006, .13), 'negre', on, bis=0); en(None)
    embut(on); rev((0, .2, 0), [(COLL - .04, 0), (COLL + .07, .0), (COLL + .07, .075), (COLL - .01, .085), (COLL - .04, .06)], 'ferro', on, 'y', 56, False, False)
    for s in (-1, 1):                                                   # les dues fulles, obertes
        en(T(0, .85, s * 2.25) @ R(s * .5, 'x')); caixa((0, 1.0, 0), (4.0, 2.0, .14), 'blau', on, bis=.03); [caixa((x, 1.0, -s * .1), (.12, 1.8, .1), 'llis', on, bis=.02) for x in (-1.5, 0, 1.5)]; tubx([(-1.9, 0, 0), (1.9, 0, 0)], .09, 'ferro', on, rodo=.001, n=12); caixa((0, 1.8, -s * .16), (.9, .07, .16), 'groc', on, bis=.02); en(None)
        for x in (-1.7, 1.7): tubx([(x, .8, s * 2.5), (x, 1.5, s * 2.85)], .06, 'acer', on, rodo=.001, n=10); tubx([(x, .5, s * 2.4), (x, 1.05, s * 2.62)], .09, 'ferro', on, rodo=.001, n=10)
    en(T(0, .5, 2.24)); lletra(txt('bocaCarrega'), (0, 0, .012), .2, 'blanc', on); en(None)
    tubx([(2.75, -.1, 0), (2.75, 2.1, 0)], .07, 'ferro', on, rodo=.001, n=10); rev((2.75, -.05, 0), [(.22, 0), (.22, .05), (.1, .1)], 'ferro', on, 'y', 14); rev((2.75, 2.1, 0), [(.16, 0), (.16, .06)], 'ferro', on, 'y', 16)
    P['forat'] = []; disc((0, .195, 0), COLL + .03, .01, 'negre', P['forat'], 'y', 48)
    P['llum_boca'] = []; rev((2.75, 2.16, 0), [(.13, 0), (.14, .18), (.1, .26), (0, .29)], 'blanc', P['llum_boca'], 'y', 18)


# ─── El bloc ─────────────────────────────────────────────────────────────────

def cristall(on, p, d, l, r, rnd):
    """Un prisma de sis cares, amb la punta de biaix, que surt de `p` cap a `d`."""
    q = Vector((0, 0, 1)).rotation_difference(V(d).normalized()).to_matrix().to_4x4(); bm = bmesh.new(); g = rnd.uniform(0, 1); F = []
    for z, k in ((-.25, .8), (0, .92), (.62, 1.), (.72, .97)): F.append([bm.verts.new((math.cos(TAU * i / 6 + g) * r * k * (1.15 if i % 3 else .8), math.sin(TAU * i / 6 + g) * r * k, z * l)) for i in range(6)])
    top = bm.verts.new((r * rnd.uniform(-.4, .4), r * rnd.uniform(-.4, .4), l))
    for A, B in zip(F, F[1:]): [bm.faces.new((A[i], A[(i + 1) % 6], B[(i + 1) % 6], B[i])) for i in range(6)]
    [bm.faces.new((F[-1][i], F[-1][(i + 1) % 6], top)) for i in range(6)]; bm.faces.new(F[0][::-1]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r * .07, segments=1, affect='EDGES'); bm.transform(GB @ T(*p) @ q); obj('cri', bm, 'gel_b', False, on)


def bloc():
    on = Q['bloc'] = []; rnd = random.Random(12); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * 1.62, v.co.y * .98, v.co.z * .86))
    def talla(p, n): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    # les cares trencades: cada cantonada i cada caire, amb un pla diferent
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): n = V((sx * rnd.uniform(.5, 1.1), sy * rnd.uniform(.5, 1.2), sz * rnd.uniform(.4, 1.))).normalized(); talla(V((sx * .81, sy * .49, sz * .43)) - n * rnd.uniform(.1, .27), n)
        n = V((sx, rnd.uniform(-.45, .45), rnd.uniform(-.35, .35))).normalized(); talla(V((sx * rnd.uniform(.70, .76), 0, 0)), n)
    for sy, sz in ((1, 1), (1, -1), (-1, 1), (-1, -1)): n = V((rnd.uniform(-.3, .3), sy, sz * rnd.uniform(.5, 1.1))).normalized(); talla(V((rnd.uniform(-.3, .3), sy * .49, sz * .43)) - n * rnd.uniform(.07, .16), n)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.016, segments=2, affect='EDGES'); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for volta in range(5):
        L = [e for e in bm.edges if e.calc_length() > .075]
        if not L: break
        bmesh.ops.subdivide_edges(bm, edges=L, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    # la fractura fa petxina: ones corbes que surten d'un punt; i algun mos
    bm.normal_update(); focus = [V((rnd.uniform(-1, 1), rnd.uniform(-.6, .6), rnd.uniform(-.6, .6))) for _ in range(5)]
    d = {}
    for v in bm.verts:
        p = v.co; f = min(focus, key=lambda q: (q - p).length); o = math.sin((f - p).length * 27 + noise.noise(p * 3) * 3) * .006; b = max(0, noise.noise(p * 2.7 + V((4, 1, 7))) - .22) * .16; d[v] = v.normal * (.022 * noise.noise(p * 2.1) + o + .006 * noise.noise(p * 14) - b)
    for v, q in d.items(): v.co += q
    bm.transform(GB); obj('bl', bm, 'gel_b', True, on)
    # els cristalls, als dos caps i a dalt; cap a les cares de z
    for c, d0, k, l in (((.6, .26, .05), (1, .6, .1), 9, .52), ((-.62, -.12, .02), (-1, -.2, .1), 7, .4), ((-.25, .43, .02), (-.35, 1, .05), 8, .3)):
        for i in range(k): h = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.5, .5))); cristall(on, V(c) + h * .13, V(d0).normalized() + h * .5, l * (1 if i == 0 else rnd.uniform(.4, .8)), l * (.24 if i == 0 else rnd.uniform(.11, .19)), rnd)
    for _ in range(26): a = V((rnd.uniform(-.7, .7), .4, rnd.uniform(-.25, .25))); cristall(on, a, V((rnd.uniform(-.6, .6), 1, rnd.uniform(-.6, .6))), rnd.uniform(.05, .1), rnd.uniform(.012, .025), rnd)


def main():
    mats(); boca(); bloc(); print({k: sum(len(o.data.polygons) for o in L) for k, L in {**P, **Q}.items()}, flush=True)
    if '--render' in Z.ARGS:
        for o in Q['bloc']: o.data.transform(GB @ T(8, 0, 0) @ GB.inverted())
        return Z.imatges({'boca': ((3.4, 4.1, 1.6), (0, .5, 0), 50), 'bloc': ((8.7, .7, 2.3), (8, 0, 0), 42), 'mans': ((7.2, .4, -2.2), (8, 0, 0), 42)})
    llocs = {**aparta(P, 8.), **aparta(Q, 8.)}; cou_oclusio('boca', {'boca': (Z.ajunta(P), 2048), 'bloc': (Z.ajunta(Q), 2048)}, llocs)


if __name__ == '__main__': main()
