"""
Les fites del camí del poble a la presa (1633): el molló de pedres i la reguera seca amb la comporta rovellada.

    blender -b -P models/fites.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/fites.py                                               public/fites

Al joc: src/gris/fites.ts. `mollo`: l'origen, a terra. `rec`: 16 m al llarg de z, plana (y 0 és el terreny): el joc hi suma l'alçada del terreny de cada punt.
`comporta`: l'origen és el fons del rec, al mig.
"""
import math, os, random, sys
import bmesh
from mathutils import Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, hexa, tubx, en, roda_maniobra, R, V, GB, ESPAI
from cuina import G, M, obj
from metall import planxa, cou_oclusio, aparta, T

C.LLEU = True
PEDRES, REC = {}, {}
rnd = random.Random(1633)


def mats():
    for nom, a, b_, fosc in (('pedra', '#6d665d', '#978b7b', '#4a453f'), ('pedra2', '#5f5a55', '#857c72', '#403c38'), ('pedra3', '#7d7059', '#a3947a', '#544a3c')):
        g = G(nom); n0, n1, n2 = g.soroll(1.6, 7, .65), g.soroll(8, 8, .7), g.soroll(30, 8, .75); col = g.mes(g.rampa(n0, .32, .68), a, b_); col = g.mes(g.rampa(n1, .5, .74, 0, .6), col, fosc)
        v = g.soroll(3, 6, .6, estira=(1, 1, 7)); col = g.mes(g.op('MULTIPLY', g.rampa(v, .56, .68), .35), col, fosc)                                # les capes de la llosa
        li = g.op('MULTIPLY', g.rampa(g.soroll(6, 6, .6), .6, .66), g.rampa(n2, .35, .55)); col = g.mes(g.op('MULTIPLY', li, .55), col, '#a9a58c')      # el liquen
        M[nom] = g.fi(col, .93, g.op('ADD', g.op('MULTIPLY', n1, .6), g.op('ADD', g.op('MULTIPLY', n2, .25), g.op('MULTIPLY', v, .3))), .02, gasta='#a89f90', quantgasta=.45, pols=.35, brut=.8)
    g = G('fang'); n1, n2 = g.soroll(2, 6), g.soroll(14, 8, .7); col = g.mes(g.rampa(n1, .3, .7), '#4d4336', '#6b5f4d'); M['fang'] = g.fi(g.mes(g.rampa(n2, .55, .75, 0, .5), col, '#7f7462'), .97, n2, .012, pols=.2, brut=.4)
    g = G('rovell'); n1, n2 = g.soroll(3, 7), g.soroll(16, 8, .72); col = g.mes(g.rampa(n1, .3, .7), '#3d2419', '#6b3d25'); col = g.mes(g.rampa(n2, .5, .72, 0, .75), col, '#8a4f2b'); pi = g.rampa(g.soroll(2.2, 6), .64, .7)
    M['rovell'] = g.fi(g.mes(g.op('MULTIPLY', pi, .75), col, '#4d5f58'), .85, g.op('ADD', n2, g.op('MULTIPLY', n1, .4)), .006, .15, pols=.2, brut=.7)
    g = G('acer'); n = g.soroll(9, 6); M['acer'] = g.fi(g.mes(g.rampa(n, .4, .65), '#6d6a66', '#5a3a28'), .6, n, .002, .3, pols=.2, brut=.6)


def pedra(c, mida, mat, on, gir=0., tomba=(0., 0.), irr=.16, tall=4, punxa=0.):
    """Una pedra: un cub subdividit, arrodonit i amb cops, que no surt de les mides (c: el centre)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=tall, use_grid_fill=True); o = V([rnd.uniform(-50, 50) for _ in range(3)]); m = min(mida)
    plans = [(V([rnd.gauss(0, 1), rnd.gauss(0, .5), rnd.gauss(0, 1)]).normalized(), rnd.uniform(.86, 1.12)) for _ in range(6)]                       # unes quantes cares trencades
    for v in bm.verts:
        p = v.co.copy(); q = p.normalized(); r = sum(abs(a) ** 5 for a in q) ** (-1 / 5); p = q * r
        for n, d in plans:
            e = p.dot(n) - d
            if e > 0: p -= n * e
        w = 1 - punxa * p.y * .5; p = V((p.x * w * mida[0] / 2, p.y * mida[1] / 2, p.z * w * mida[2] / 2))
        p += noise.noise_vector(p * 3.2 + o) * m * irr * .8 + noise.noise_vector(p * 11 + o) * m * irr * .28; v.co = p
    bm.transform(GB @ ESPAI[0] @ T(*c) @ R(gir, 'y') @ R(tomba[0], 'x') @ R(tomba[1], 'z')); return obj('pedra', bm, mat, True, on)


QUINA = lambda: rnd.choice(('pedra', 'pedra', 'pedra2', 'pedra3'))


def mollo():
    on = PEDRES['mollo'] = []; y = -.08; r = .58
    for k in range(9):                                                   # de baix a dalt: anelles de pedres encaixades al voltant d'una de central
        h = (.2, .19, .18, .17, .16, .15, .14, .13, .12)[k]; n = (6, 5, 5, 4, 4, 3, 3, 2, 2)[k]; a0 = rnd.uniform(0, 6); dx = .012 * k
        for i in range(n):
            a = a0 + i * math.tau / n + rnd.uniform(-.1, .1); amp = 2 * r * math.sin(math.pi / n) * (1.12 if n > 2 else .95); f = r * (.72 if n > 3 else .95); d = r - f / 2 + rnd.uniform(-.03, .02)
            pedra((dx + d * math.cos(a), y + h / 2 + rnd.uniform(-.01, .01), d * math.sin(a)), (f, h * rnd.uniform(1.0, 1.12), amp), QUINA(), on, -a, (rnd.uniform(-.06, .06), rnd.uniform(-.02, .1)))
        if n > 3: pedra((dx, y + h / 2, 0), (r, h, r), 'pedra2', on, a0)
        for i in range(n): a = a0 + (i + .5) * math.tau / n; pedra((dx + r * .82 * math.cos(a), y + h * .5, r * .82 * math.sin(a)), (.09, h * .6, .1), QUINA(), on, a, tall=2)      # les falques
        y += h * .97; r -= .043
    pedra((.12, y + .05, 0), (.46, .11, .36), 'pedra3', on, .4, (.05, -.06)); pedra((.13, y + .14, .01), (.27, .09, .22), 'pedra', on, 1.2, (0, .08)); pedra((.12, y + .24, 0), (.13, .16, .12), 'pedra2', on, .3, irr=.12, punxa=.5)
    pedra((.78, .06, .3), (.42, .16, .32), 'pedra', on, .9, (.35, .15)); pedra((.55, .03, -.5), (.24, .12, .2), 'pedra3', on, 2., (.1, .2)); pedra((-.7, .02, .32), (.2, .1, .17), 'pedra2', on, .3)


def reguera():
    on = REC['rec'] = []; L = 16.
    for s in (-1, 1):
        for fila, (y0, y1, l0, l1) in enumerate(((-.46, -.17, .32, .6), (-.19, .02, .26, .48), (0., .19, .42, .78))):
            z = -L / 2
            while z < L / 2 - .1:
                l = min(rnd.uniform(l0, l1), L / 2 - z); zm = z + l / 2; forat = s > 0 and 2.0 < zm < 4.0; z += l
                if fila == 2 and forat: continue
                if fila == 1 and s > 0 and 2.6 < zm < 3.4: continue
                w = (.24, .25, .31)[fila]; h = y1 - y0 + rnd.uniform(0, .025)
                pedra((s * (.43 + rnd.uniform(-.015, .02)), (y0 + y1) / 2 + rnd.uniform(-.012, .012), zm), (w, h, l * 1.03), QUINA(), on, rnd.uniform(-.05, .05), (rnd.uniform(-.03, .03), rnd.uniform(-.06, .06)), irr=.11, tall=3)
    for x, z, m, g in ((.82, 2.4, (.3, .17, .5), .5), (.95, 3.2, (.26, .16, .42), -.7), (.12, 3.0, (.24, .16, .34), .9), (.68, 3.7, (.2, .12, .24), 1.6)): pedra((x, .04 if x > .3 else -.12, z), m, QUINA(), on, g, (rnd.uniform(-.2, .2), .15))
    # el fons: el fang esquerdat, una mica còncau, amb pedretes
    bm = bmesh.new(); nx, nz = 6, 96; q = [[bm.verts.new((-.36 + .72 * i / nx, -.2 + .05 * (2 * i / nx - 1) ** 2 + .03 * noise.noise(V((i * .4, 0, k * .35))), -L / 2 + L * k / nz)) for i in range(nx + 1)] for k in range(nz + 1)]
    for a, b in zip(q, q[1:]):
        for i in range(nx): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
    if bm.faces[0].normal.y < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB); obj('fons', bm, 'fang', True, on)
    for _ in range(26): s = rnd.uniform(.05, .12); pedra((rnd.uniform(-.27, .27), -.17, rnd.uniform(-L / 2 + .2, L / 2 - .2)), (s, s * .6, s * .9), QUINA(), on, rnd.uniform(0, 3), tall=2)


def comporta():
    on = PEDRES['comporta'] = []
    for s in (-1, 1):                                                   # els muntants en U, amb la guia, clavats a la paret
        x = s * .345; caixa((x + s * .03, .45, 0), (.012, 1.14, .09), 'rovell', on, bis=.002)
        for z in (-.04, .04): caixa((x, .45, z), (.055, 1.14, .01), 'rovell', on, bis=.002)
        for y in (.06, .3): caixa((x + s * .08, y, -.05), (.12, .05, .01), 'rovell', on, bis=.002); hexa((x + s * .1, y, -.045), .013, .01, 'acer', on)
    caixa((0, 1.0, 0), (.8, .07, .1), 'rovell', on, bis=.004); caixa((0, 1.045, 0), (.2, .02, .13), 'rovell', on, bis=.004); caixa((0, .62, -.045), (.7, .04, .01), 'rovell', on, bis=.002)
    for x in (-.075, .075):
        for z in (-.045, .045): hexa((x, 1.055, z), .011, .01, 'acer', on, 'y')
    caixa((0, .12, 0), (.655, .46, .012), 'rovell', on, R(.02, 'z'), bis=.002)                     # la planxa, encallada una mica de tort
    en(R(.02, 'z'))
    for y in (-.04, .13, .3): caixa((0, y, .018), (.63, .035, .025), 'rovell', on, bis=.003)
    for x in (-.24, .24): caixa((x, .13, .018), (.03, .36, .022), 'rovell', on, bis=.003)
    for x in (-.29, -.1, .1, .29):
        for y in (-.04, .13, .3): rev((x, y, .03), [(.011, 0), (.008, .006), (0, .008)], 'acer', on, 'z', 8, base=False)
    caixa((0, .36, .01), (.09, .09, .045), 'rovell', on, bis=.004); en(None)
    tubx([(0, .36, .01), (0, 1.2, .01)], .015, 'acer', on, rodo=.001, n=10)                        # el cargol, amb la rosca
    for k in range(34): anell((0, .66 + k * .0155, .01), .014, .02, .007, 'rovell', on, 'y', 10)
    rev((0, 1.055, .01), [(.045, 0), (.04, .05), (.028, .06), (0, .06)], 'rovell', on, 'y', 16)
    en(T(0, 1.15, .01) @ R(-math.pi / 2 + .1, 'x')); roda_maniobra((0, 0, 0), .17, 'rovell', on, 4); en(None)
    for x, a in ((-.2, .3), (.13, -.2), (.25, .5)): pedra((x, -.02, .14), (.15, .1, .12), QUINA(), on, a, tall=2)      # les pedres que hi va deixar l'última aigua


def main():
    mats(); mollo(); comporta(); reguera(); llocs = aparta(PEDRES, 5.)
    if '--render' in Z.ARGS:
        v = {'mollo': (PEDRES, (1.7, 1.5, 2.4), (0, .75, 0), 46), 'comporta': (PEDRES, (6.1, 1.3, 1.5), (5, .45, 0), 46), 'rec': (REC, (1.9, 1.5, 6.4), (.1, -.1, 3.2), 50)}
        for k, (g, *q) in v.items():
            if '--nomes' in Z.ARGS and k not in Z.ARGS[Z.ARGS.index('--nomes') + 1].split(','): continue
            for h in (PEDRES, REC):
                for L in h.values():
                    for o in L: o.hide_render = h is not g
            a = list(Z.ARGS); Z.ARGS[:] = [x for x in a if x != '--nomes']; Z.imatges({k: tuple(q)}); Z.ARGS[:] = a
        return
    cou_oclusio('fites', {'pedres': (Z.ajunta(PEDRES), 2048), 'rec': (Z.ajunta(REC), 2048)}, llocs)


main()
