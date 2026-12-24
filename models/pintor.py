"""
El que pinta la closca de Nimbus (src/gris/nimbus/): l'única persona de la Kessel que es veu sencera, i de prop, quan la Vet el saluda. Porta el mateix vestit
que ella, amb les mateixes peces (models/nimbus.py, persona: el casc, el pitral, els punys, les genolleres, les botes i la motxilla), tacat de pintura i amb
el visor fosc. Peces: 'pintor' (l'origen, al pit), 'pintor_brac', l'esquerre, que és el que saluda (l'origen, a l'espatlla), i 'guant_e' i 'guant_d', els guants
amb dits, que també porta la Vet (la x, cap a la punta; +z, el palmell). El pintor de nimbus.py ja no es fa servir.

    blender -b -P models/pintor.py -- --render carpeta [--rapid]
    blender -b -P models/pintor.py                                   public/pintor
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import nimbus as NB
from nimbus import tubx
from peces_cisterna import caixa, rev, anell, disc, hexa, en, lletra, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import cou_oclusio, T, aparta

PI, TAU = math.pi, math.tau
P = {}


def mats():
    NB.mats()
    g = G('tela_p'); n = g.soroll(7, 7); n2 = g.soroll(2.2, 9, .75); n3 = g.soroll(9, 8, .75); c = g.mes(g.rampa(n, .3, .7), '#6f7473', '#828785'); c = g.mes(g.op('MULTIPLY', g.rampa(n2, .52, .7), .45), c, '#565a58'); c = g.mes(g.op('MULTIPLY', g.rampa(n3, .64, .67), .9), c, '#b4b9bc')      # (els esquitxos de pintura)
    M['tela_p'] = g.fi(c, .9, g.op('ADD', g.soroll(60, 5, .7), g.op('MULTIPLY', n, .5)), .002, 0, pols=0, brut=.8)
    NB_ = lambda nom, a, b_, rug, esc: M.__setitem__(nom, (lambda g: g.fi(g.mes(g.rampa(g.soroll(esc, 6), .3, .7), a, b_), rug, g.soroll(esc * 3, 5), .001, 0, pols=0, brut=.4))(G(nom)))
    NB_('tela_g', '#565c5e', '#6b7172', .85, 9); NB_('pintura', '#9da3a7', '#b2b7ba', .25, 5); NB_('visor_p', '#0a1013', '#141d22', .08, 2); NB_('corretja', '#7a5a2c', '#94713a', .85, 30)


def tub(ps, rs, mat, on, n=28, plecs=0., freq=20., llavor=0):
    """Una màniga: pels punts (suavitzats), amb arrugues de tela que volten el tub, més fondes on es doblega."""
    q, r = [], []
    for i in range(len(ps) - 1):                                         # Catmull-Rom
        p0, p1, p2, p3 = (V(ps[max(0, i - 1)]), V(ps[i]), V(ps[i + 1]), V(ps[min(len(ps) - 1, i + 2)])); m = max(3, int((p2 - p1).length / .012))
        for k in range(m): u = k / m; q.append(.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)); r.append((rs[i][0] + (rs[i + 1][0] - rs[i][0]) * u, rs[i][1] + (rs[i + 1][1] - rs[i][1]) * u))
    q.append(V(ps[-1])); r.append(rs[-1]); bm = bmesh.new(); F = []; d = 0; s = None
    for i, p in enumerate(q):
        t = (q[min(i + 2, len(q) - 1)] - q[max(i - 2, 0)]).normalized(); s0 = V((1, 0, 0)) if s is None else s; s = (s0 - t * s0.dot(t)).normalized(); u = t.cross(s); d += (p - q[i - 1]).length if i else 0
        dob = min(1, (q[min(i + 4, len(q) - 1)] - p).normalized().angle((p - q[max(i - 4, 0)]).normalized(), 0) * 3) if 4 < i < len(q) - 5 else 0; f = []
        for k in range(n):
            a = TAU * k / n; o = plecs * (.45 + dob) * (math.sin(d * freq * TAU + 1.6 * math.sin(a + llavor) + 2.4 * noise.noise(Vector((d * 9, math.cos(a), math.sin(a) + llavor)))) * .5 + noise.noise(Vector((d * 26, math.cos(a) * 1.6, math.sin(a) * 1.6 + llavor)))); f.append(bm.verts.new(p + s * math.cos(a) * (r[i][0] + o) + u * math.sin(a) * (r[i][1] + o)))
        F.append(f)
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k])) for k in range(n)]
    bm.faces.new(F[0][::-1]); bm.faces.new(F[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); return obj('t', bm, mat, True, on)


def posa_peca(nom, m, e=1., mat=None):
    """Una peça del vestit de la Vet, posada a `m`."""
    for o in NB.ATLES['persona'][nom]:
        q = o.copy(); q.data = o.data.copy(); S.collection.objects.link(q); q.data.transform(GB @ m @ Matrix.Scale(e, 4) @ GB.inverted())
        if mat: q.data.materials.clear(); q.data.materials.append(M[mat])
        P[ARA[0]].append(q)


ARA = ['pintor']


def al(p, d): return T(*p) @ V((1, 0, 0)).rotation_difference(V(d).normalized()).to_matrix().to_4x4()      # la x, al llarg de d


def guant(p, d, on, palma=(0, 0, 1), tanca=0., e=1):
    """Una mà amb guant gruixut: el puny rígid, el palmell i els cinc dits. `tanca`: 0, oberta; 1, agafant. `e`: 1, l'esquerra; −1, la dreta."""
    x = V(d).normalized(); z = V(palma); z = (z - x * z.dot(x)).normalized(); y = z.cross(x); m = T(*p) @ Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z))).to_4x4()
    en(m); tub([(0, 0, 0), (.045, 0, 0), (.09, 0, .004), (.105, 0, .004)], [(.036, .03), (.05, .03), (.05, .028), (.044, .022)], 'tela_g', on, 18, .002, 30)
    for k in range(4):
        y0 = e * (-.036 + k * .024); l = (.062, .074, .07, .056)[k]; a = tanca * 1.45; ps = [V((.095, y0, .004))]; g_ = .08 + a * .55
        for s in (.42, .32, .26): ps.append(ps[-1] + V((math.cos(g_) * l * s * 1.25, e * (k - 1.5) * .006 * (1 - tanca), math.sin(g_) * l * s * 1.25))); g_ += a * .75
        ps.append(ps[-1] + V((math.cos(g_) * .006, 0, math.sin(g_) * .006))); tub(ps, [(.0135, .0135), (.0145, .0145), (.0135, .0135), (.0115, .0115), (.005, .005)], 'tela_g', on, 10, .0006, 60, k)
    tub([(.03, e * .035, .008), (.055, e * .064, .02 + .02 * tanca), (.085, e * (.072 - .03 * tanca), .032 + .035 * tanca), (.1, e * (.066 - .04 * tanca), .036 + .04 * tanca), (.105, e * (.063 - .04 * tanca), .037 + .043 * tanca)], [(.018, .018), (.017, .017), (.015, .015), (.012, .012), (.005, .005)], 'tela_g', on, 10, .0006, 60, 9); [caixa((.03 + k * .024, 0, -.031), (.012, .07, .008), 'pany', on, bis=.003) for k in range(3)]; en(None)


def pintor():
    on = P['pintor'] = []; en(None); posa_peca('motxilla', Matrix()); en(T(0, -.02, -.384) @ R(PI, 'y')); lletra('23', (0, 0, 0), .19, 'blanc', on); en(None)
    # el tors, la cintura i l'arnès
    tub([(0, -.44, 0), (0, -.34, .005), (0, -.2, .01), (0, -.04, .012), (0, .1, .005), (0, .2, 0)], [(.15, .13), (.185, .155), (.185, .15), (.2, .16), (.205, .155), (.12, .11)], 'tela_p', on, 44, .008, 9)
    posa_peca('pit', T(0, .02, .012))
    rev((0, -.33, .005), [(.192, 0), (.2, .008), (.2, .042), (.192, .05)], 'corretja', on, 'y', 40, False, False); en(T(0, -.305, .16)); caixa((0, 0, .045), (.06, .055, .012), 'acer', on, bis=.004); en(None)
    for s in (-1, 1): tubx([(s * .1, .19, .1), (s * .13, .05, .172), (s * .12, -.15, .168), (s * .1, -.3, .16)], .013, 'corretja', on, rodo=.05, n=8); tubx([(s * .13, -.32, .1), (s * .2, -.45, .03), (s * .14, -.52, -.1)], .012, 'corretja', on, rodo=.06, n=8)
    # el casc, com el d'ella, amb el visor fosc
    c = T(0, .345, .012) @ R(.06, 'x'); posa_peca('casc', c); posa_peca('visor', c, .985, 'visor_p')
    # les cames: mig plegades, suspeses
    for s, z in ((-1, 0), (1, .05)):
        G_ = V((s * .135, -.72, .13 + z)); Pe = V((s * .14, -1.07, -.05 + z * .4)); tub([(s * .085, -.38, .0), (s * .115, -.52, .05 + z * .4), tuple(G_), (s * .14, -.9, .045 + z * .7), tuple(Pe)], [(.095, .11), (.098, .105), (.078, .085), (.08, .085), (.066, .07)], 'tela_p', on, 30, .007, 13, s)
        posa_peca('junta_cos', al(G_ + V((0, .005, .012)), (0, -1, -.35)), 1.02)
        d = (Pe - V((s * .14, -.9, .045 + z * .7))).normalized(); posa_peca('canya', al(Pe, -d), 1.06)
        posa_peca('bota', T(*(Pe + V((0, -.02, 0)))) @ R(.55, 'x'), 1.02)
    # el braç dret, que porta el corró
    ma = V((-.40, .06, .42)); tub([(-.17, .12, 0), (-.27, .05, .03), (-.4, -.1, .15), (-.41, -.02, .3), tuple(ma)], [(.1, .1), (.088, .088), (.076, .08), (.068, .068), (.055, .055)], 'tela_p', on, 28, .007, 13, 4); posa_peca('junta_cos', al((-.4, -.1, .155), (-.15, .0, 1)), .92)
    posa_peca('puny', al(tuple(ma), (.0, .3, .9))); guant(tuple(ma), (.05, .75, .66), on, (.9, .1, -.1), .95, -1)
    m = ma + V((.03, .085, .07)); e = V((.12, .97, .2)).normalized(); c = m + e * .5; tubx([tuple(m - e * .16), tuple(c)], .015, 'fusta', on, rodo=.001, n=10); rev(tuple(m - e * .16), [(.021, 0), (.021, .12), (.016, .13)], 'goma', on, tuple(e), 12); x = V((1, 0, 0)); tubx([tuple(c), tuple(c + e * .06), tuple(c + e * .07 - x * .15), tuple(c + e * .14 - x * .15), tuple(c + e * .14 + x * .1)], .007, 'acer', on, rodo=.02, n=8)
    r0 = c + e * .14 - x * .13; rev(tuple(r0), [(.0, 0), (.045, 0), (.05, .008), (.05, .252), (.045, .26), (0, .26)], 'pintura', on, 'x', 24); [disc(tuple(r0 + x * q), .03, .006, 'ferro', on, 'x', 16) for q in (-.004, .258)]
    # la galleda, penjada de la cintura
    g_ = V((.33, -.62, .1)); rev(tuple(g_), [(.095, 0), (.125, .215), (.132, .222), (.12, .222), (.092, .012), (0, .012)], 'galva', on, 'y', 32, False, False); rev(tuple(g_), [(.112, .15), (.114, .16), (0, .162)], 'pintura', on, 'y', 28, False, False); tubx([tuple(g_ + V((-.128, .2, 0))), tuple(g_ + V((-.1, .34, .0))), tuple(g_ + V((0, .39, 0))), tuple(g_ + V((.1, .34, 0))), tuple(g_ + V((.128, .2, 0)))], .006, 'acer', on, rodo=.06, n=8); tubx([tuple(g_ + V((0, .385, 0))), (.27, -.25, .07), (.19, -.31, .05)], .009, 'corretja', on, rodo=.03, n=8)
    for a, l in ((.7, .1), (2.3, .15), (3.6, .07), (5.2, .12)): tubx([tuple(g_ + V((math.cos(a) * .129, .218, math.sin(a) * .129))), tuple(g_ + V((math.cos(a) * (.13 - l * .13), .218 - l, math.sin(a) * (.13 - l * .13))))], .009, 'pintura', on, rodo=.001, n=8)
    # la corda de seguretat, d'una anella de l'esquena cap amunt, a la roda
    anell((0, .3, -.3), .028, .042, .014, 'acer', on, 'x', 18); tubx([(0, .33, -.3), (.1, .8, -.42), (-.05, 1.5, -.3), (.05, 2.05, -.12)], .011, 'corretja', on, rodo=.3, n=8)


def brac():
    on = P['pintor_brac'] = []; ARA[0] = 'pintor_brac'; en(None); ma = V((.07, -.52, .1))
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=.108); bm.transform(GB); obj('esp', bm, 'tela_p', True, on)
    tub([(.0, -.02, 0), (.05, -.12, .01), (.09, -.28, .02), (.085, -.4, .06), tuple(ma)], [(.085, .085), (.09, .09), (.077, .08), (.068, .068), (.055, .055)], 'tela_p', on, 28, .007, 13, 7)
    posa_peca('junta_cos', al((.088, -.28, .02), (-.02, -1, .2)), .92); posa_peca('puny', al(tuple(ma), (-.02, -1, .3))); guant(tuple(ma), (.0, -1, .2), on, (0, .2, 1), .0)


def guants():
    for k, s in (('guant_e', 1), ('guant_d', -1)): P[k] = []; guant((0, 0, 0), (1, 0, 0), P[k], (0, 0, 1), .28, s)


def main():
    mats(); NB.persona(); pintor(); brac(); guants()
    for L in NB.ATLES['persona'].values(): [bpy.data.objects.remove(o) for o in L]
    if '--render' in Z.ARGS:
        for o in P['guant_e']: o.data.transform(GB @ T(.9, .1, .3) @ GB.inverted())
        for o in P['guant_d']: o.data.transform(GB @ T(.9, -.15, .3) @ GB.inverted())
        for o in P['pintor_brac']: o.data.transform(GB @ T(.2, .12, 0) @ R(2.6) @ GB.inverted())
        return Z.imatges({'cara': ((1.0, .55, 2.3), (0, -.12, .1), 48), 'costat': ((-2.3, .3, 1.3), (0, -.2, .05), 48), 'detall': ((.35, .55, 1.15), (0, .22, .1), 45), 'guants': ((1.05, .1, 1.1), (.97, 0, .3), 38)})
    llocs = aparta(P, 5.); cou_oclusio('pintor', {'pintor': (Z.ajunta(P), 2048)}, llocs)


if __name__ == '__main__': main()
