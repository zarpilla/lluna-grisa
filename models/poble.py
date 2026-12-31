"""
L'entrada del poble i els patis: l'arc amb el nom, les tàpies seques, el punt de recollida amb les maletes que ningú no va pujar, el carretó
carregat, el pati de l'escola, l'abeurador, l'hort, la llenya i la línia de pals.

    blender -b -P models/poble.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/poble.py                                                  public/poble: poble.glb i les textures

Coordenades: les de carrer.py (relatives a la casa de la bomba); el terra és a y = -0,1. `W` hi porta les del món (lloc.ts). La malla `xoc` són
caixes que no es veuen: el que fa nosa.
"""
import math, os, sys, random
import bpy, bmesh
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, P, S, b, torn, tub, tela, pla
from carrer import F, Y0, duna, cable, caixot, test, cercle
from textos import text

NOM = ''                                                             # el nom del poble, a l'arc: encara s'ha de triar
PROP, XOC, TAPA = [], [], []
rnd = random.Random(21); K.rnd = random.Random(21)
W = lambda x, z: (x - 20, z + 62)
GI = lambda x, z: math.atan2(20 - x, -40 - z)                      # cap a la plaça, com les cases


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.001, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    simple('pedraseca', '#756c5e', '#a39884', .95, 2.2, .012, pols=.5); simple('rovell', '#5d3826', '#8a5536', .85, 7, .003, pols=.35)
    simple('cuirm', '#5a3623', '#80502f', .5, 5, .002, gasta='#b08a60', quantgasta=.7); simple('lona', '#6f7a66', '#8c957d', .9, 9, .003, pols=.6); simple('matalas', '#bdb29b', '#d6ccb6', .95, 8, .004, pols=.4); simple('paller', '#a08a5c', '#bba673', .95, 20, .006, pols=.3)
    simple('goma', '#1d1c1a', '#302d2a', .85, pols=.5)


def x(u, v, w, d, h=1.2, gir=0., y=Y0): b(u, y - .2, v, w, h + .2, d, 'pedra', 0, gir=gir, on=XOC)


def tapia(p0, p1, h=.95, g=.42, trenca=()):
    """Paret de pedra seca: filades de pedres, i els trams caiguts. trenca: [(on, ample)] en metres des de p0."""
    L = math.hypot(p1[0] - p0[0], p1[1] - p0[1]); gir = -math.atan2(p1[1] - p0[1], p1[0] - p0[0]); f = F((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, gir, PROP); n = 6
    q = lambda s: min([1.] + [max(.0, abs(s - a) / w) for a, w in trenca])
    for k in range(n):
        s = rnd.uniform(0, .2)
        while s < L:
            w = rnd.uniform(.22, .52); c = s + w / 2; s += w
            if (k + .5) / n > q(c) + rnd.uniform(-.06, .06) or c > L: continue
            f.b(c - L / 2, Y0 + k * h / n - .01, rnd.uniform(-.02, .02), w - .012, h / n + rnd.uniform(-.005, .012), g - .07 * k / n * 2 + rnd.uniform(-.04, .04), 'pedraseca', .035, sacs=.05, tomba=rnd.gauss(0, .03))
    s = 0
    while s < L:                                                    # les de dalt, dretes
        w = rnd.uniform(.16, .28); c = s + w / 2; s += w
        if q(c) >= 1 and rnd.random() > .06: f.b(c - L / 2, Y0 + h - .01, 0, w - .015, rnd.uniform(.14, .22), g * .85, 'pedraseca', .03, sacs=.035)
    for a, w in trenca:
        for _ in range(16): r = rnd.uniform(.12, .32); f.b(a - L / 2 + rnd.gauss(0, w * .6), Y0 - .02, rnd.choice((-1, 1)) * abs(rnd.gauss(.35, .3)), r * 1.3, r * .7, r, 'pedraseca', .04, sacs=.04)
    for s_ in (0, 2): duna(f.costat(s_), -L / 2, L / 2, g / 2, .24, .8, PROP, sem=p0[0] + s_)
    t = 0.
    for a, w in sorted(trenca) + [(L + 1, 1)]:
        if a - w * .6 - t > .3: e = min(L, a - w * .6); c = (t + e) / 2 - L / 2; qx = f.p(c, 0, 0); x(qx[0], qx[2], e - t, g, h + .1, gir)
        t = a + w * .6


def maleta(u, y, v, gir, w=.62, h=.42, d=.19, mat='cuirm', plana=False):
    q = []; f = F(0, 0, 0, q); f.b(0, 0, 0, w, h, d, mat, .03); f.b(0, -.001, 0, w + .006, h + .002, .012, 'llauto', .004)
    for s in (-1, 1):
        f.b(s * w * .27, -.004, 0, .035, h + .008, d + .008, 'cuir2' if 'cuir2' in M else 'fusta_y', .004); f.b(s * w * .27, h * .55, d / 2 + .006, .05, .04, .01, 'llauto', .003)
        for z in (-1, 1): f.b(s * (w / 2 - .03), h - .05, z * (d / 2 - .02), .065, .055, .045, 'llauto', .008)
    tub([(-.08, h, 0), (-.07, h + .045, 0), (.07, h + .045, 0), (.08, h, 0)], .011, 'goma', q, .03, 8)
    Z.recta(q, (-math.pi / 2 if plana else 0, 0, 0)); Z.recta(q, (0, gir, 0), (u, y + (d / 2 if plana else 0), v)); PROP.extend(q)


def cadira(u, v, gir, tomba=0., y=Y0):
    n = len(C.FIX); C.cadira(0, 0, 0); q = C.FIX[n:]; del C.FIX[n:]; Z.recta(q, (tomba, 0, 0), (0, .20 if tomba else 0, 0)); Z.recta(q, (0, gir, 0), (u, y, v)); PROP.extend(q)


def roda(u, y, v, r, eix, on, n=12, mat='fusta_y'):
    """Roda de carro: llanta de ferro, corona i raigs. eix: (dx, dz) del pla de la roda."""
    tub(cercle((u, y, v), r, eix, 36), .022, 'rovell', on, .01, 8); tub(cercle((u, y, v), r - .035, eix, 36), .036, mat, on, .01, 8); e = (-eix[1], 0, eix[0])
    torn(u - e[0] * .11, y, v - e[2] * .11, [(.05, 0), (.085, .03), (.095, .11), (.085, .19), (.05, .22), (0, .22)], mat, 18, e, on)
    for k in range(n): a = 2 * math.pi * k / n; tub([(u + math.cos(a) * eix[0] * q, y + math.sin(a) * q, v + math.cos(a) * eix[1] * q) for q in (.07, r - .05)], .020, mat, on, n=6)


def entrada():
    cx, cz = W(10.2, 12)
    for s in (-1, 1):
        u = cx + s * 3.1; b(u, Y0 - .1, cz, .95, .35, .95, 'pedra', .03, on=PROP, sacs=.01); b(u, Y0 + .2, cz, .74, 2.55, .74, 'cal', .02, on=PROP, sacs=.008); b(u, 2.62, cz, .95, .12, .95, 'pedra', .02, on=PROP); b(u, 2.74, cz, .80, .10, .80, 'teula', .03, on=PROP); torn(u, 2.82, cz, [(.10, 0), (.20, .08), (.23, .20), (.18, .34), (0, .42)], 'pedra', 22, None, PROP); x(u, cz, .8, .8, 2.8)
        for k in range(4): duna(F(u, cz, k * math.pi / 2, PROP), -.5, .5, .42, .22, .6, PROP, sem=k + s)
        torn(u, 1.75, cz + .37, [(0, 0)] + [(.02, 0), (.02, .16)] + [(.10, .17), (.12, .28), (.10, .30), (0, .34)], 'ferro', 14, (0, .25, 1), PROP)
    arc = lambda y, n=24: [(cx - 2.75 + 5.5 * k / n, y + .85 * math.sin(math.pi * k / n), cz) for k in range(n + 1)]
    for y in (2.55, 3.05): tub(arc(y), .028, 'ferro', PROP, .02, 8)
    for k in range(1, 24):
        if k % 2: p, q = arc(2.55)[k], arc(3.05)[k]; tub([p, q], .010, 'ferro', PROP, n=6) if k in (1, 3, 21, 23) else None
    for s in (-1, 1): tub([(cx + s * 2.35 + .20 * t * math.cos(t * 7), 3.22 + .20 * t * math.sin(t * 7), cz) for t in [k / 20 for k in range(21)]], .010, 'ferro', PROP, .02, 6)
    for k, c in enumerate(NOM): t = .5 + (k - (len(NOM) - 1) / 2) / max(12, len(NOM) + 4); y = 2.80 + .85 * math.sin(math.pi * t); F(cx - 2.75 + 5.5 * t, cz + .02, 0, PROP).text(c, 0, y, 0, .40, 'ferro')
    if not NOM:                                                    # sense nom, l'arc només porta volutes
        for k in range(5, 20, 2): tub([arc(2.55)[k], arc(3.05)[k]], .010, 'ferro', PROP, n=6)
    tapia((cx - 3.6, cz), (cx - 17.5, cz + 2.2), trenca=((7.5, 1.6),)); tapia((cx + 3.6, cz), (cx + 16.5, cz + 1.2), trenca=((10.2, 1.1),))


def recollida():
    """On s'havia d'esperar el camió: el rètol, un banc i les maletes en fila. L'última és oberta."""
    u, v = W(3.4, 6.6); g = F(u, v, math.pi / 2, PROP)
    for s in (-1, 1): g.b(s * .95, Y0 - .2, 0, .09, 2.6, .09, 'fusta_y', .01)
    g.b(0, 1.35, .05, 2.1, .85, .04, 'cartell', .008); g.text(text('puntRecollida'), 0, 1.97, .073, .165, 'lletra'); g.b(0, 1.83, .072, 1.8, .012, .004, 'lletra', 0); g.text(text('maleta'), 0, 1.68, .073, .105, 'lletra'); g.text(text('kessel'), 0, 1.48, .073, .11, 'lletra'); q = g.p(0, 0, 0); x(q[0], q[2], 2.1, .2, 2.2, math.pi / 2)
    for s in (-1, 1): p = g.p(2.4 + s * .75, 0, .1); b(p[0], Y0, p[2], .34, .42, .10, 'pedra', .02, on=PROP, gir=0)
    p = g.p(2.4, 0, .1); b(p[0], .31, p[2], .38, .06, 1.9, 'fusta_v', .012, on=PROP, sacs=.004); x(p[0], p[2], .4, 1.9, .5)
    for k, (dz, dx, gir, w, h, m, pl) in enumerate(((.95, 3.1, 1.5, .66, .44, 'cuirm', 0), (1.0, 2.55, 1.62, .52, .36, 'p_blau', 0), (.92, 2.05, 1.45, .72, .48, 'cuirm', 0), (1.1, 1.35, 1.2, .58, .40, 'p_verd', 0), (.98, .75, 1.6, .64, .42, 'p_coral', 0), (1.15, .05, 1.9, .70, .46, 'cuirm', 1), (1.0, -.65, 1.55, .5, .36, 'p_crem', 0))): p = g.p(dx, 0, dz); maleta(p[0], Y0 + .005, p[2], gir + math.pi / 2, w, h, .20, m, bool(pl))
    p = g.p(.05, 0, 1.15); maleta(p[0] + .04, Y0 + .21, p[2], 2.3, .50, .34, .16, 'p_blau', True)
    # l'oberta, amb la roba a fora
    p = g.p(-1.7, 0, 1.2); b(p[0], Y0 + .005, p[2], .46, .10, .66, 'cuirm', .03, on=PROP, gir=.3); b(p[0], Y0 + .085, p[2], .40, .025, .60, 'matalas', 0, on=PROP, gir=.3); b(p[0] - .34, Y0 + .05, p[2] + .10, .10, .46, .66, 'cuirm', .03, on=PROP, gir=.3)
    tela(lambda s, t: (p[0] - .12 + .75 * s, Y0 + .13 - .10 * min(1, max(0, (s - .35) * 3)) + .035 * math.sin(s * 9 + t * 3) * (1 - s * .5), p[2] - .20 + .46 * t + .08 * math.sin(s * 5)), 26, 14, 'drapblau', .005, PROP); tela(lambda s, t: (p[0] + .5 + .5 * s, Y0 + .03 + .03 * abs(math.sin(s * 8 + t * 5)), p[2] + .35 + .4 * t + .1 * s), 18, 12, 'drap', .005, PROP)
    q = g.p(3.75, 0, .6); cadira(q[0], q[2], 1.2); r = g.p(3.75, 0, .6); torn(r[0], .34, r[2], [(.0, 0), (.09, .0), (.10, .02), (.10, .16), (.02, .24), (.02, .28), (0, .28)], 'llauto', 18, None, PROP)


def carreto():
    """Un carretó carregat de mobles, amb una roda menys."""
    u, v = W(19.2, 2.5); q = []
    for k in range(6): b(0, .62, -.50 + k * .2, 2.1, .04, .185, 'fusta_u', .008, on=q, sacs=.006)
    for s in (-1, 1): b(.35, .54, s * .42, 3.2, .09, .08, 'fusta_u', .012, on=q); b(0, .66, s * .60, 2.1, .26, .03, 'p_blau', .006, on=q); b(1.02, .62, s * .58, .06, .62, .06, 'fusta_y', .01, on=q); b(-1.02, .62, s * .58, .06, .62, .06, 'fusta_y', .01, on=q)
    b(-.15, .50, 0, .08, .08, 1.5, 'ferro', .01, on=q); roda(-.15, .54, -.74, .54, (1, 0), q)
    # el matalàs enrotllat, una calaixera, una cadira per amunt, una gàbia
    b(-.45, .66, .05, .92, .78, .50, 'ocre_u', .015, on=q)
    for k in range(3): b(-.45, .71 + k * .24, -.21, .84, .21, .03, 'ocre_u', .008, on=q); [torn(-.45 + s * .22, .81 + k * .24, -.225, [(.018, 0), (.02, .02), (0, .03)], 'llauto', 10, (0, 0, -1), q) for s in (-1, 1)]
    tela(lambda s, t: (.28 + (.10 + .20 * s) * math.cos(s * 15), .95 + (.10 + .20 * s) * math.sin(s * 15), -.5 + 1. * t), 70, 6, 'matalas', .05, q)
    tela(lambda s, t: (-1.0 + 1.5 * s, 1.48 - .9 * max(0, abs(t - .5) * 2 - .55) ** 1.2 + .03 * math.sin(s * 14) - .25 * max(0, s - .75), -.45 + .95 * t), 30, 22, 'lona', .008, q)
    for s in (-.6, .1): tub([(s, .70, -.62), (s, 1.50, -.30), (s, 1.53, .28), (s, .70, .62)], .011, 'fusta_y', q, .06, 6)
    n = len(C.FIX); C.cadira(0, 0, 0); ca = C.FIX[n:]; del C.FIX[n:]; Z.recta(ca, (math.pi, .4, 0), (.80, 1.25, .05)); q += ca
    Z.recta(q, (.16, 0, -.10)); Z.recta(q, (0, .7, 0), (u, -.16, v)); PROP.extend(q); x(u, v, 2.3, 1.4, 1.5, .7)
    n = len(PROP); roda(0, 0, 0, .54, (1, 0), PROP); Z.recta(PROP[n:], (-math.pi / 2 + .12, 0, 0)); Z.recta(PROP[n:], (0, .4, 0), (u + 1.3, Y0 + .10, v + 1.5))
    maleta(u - 1.6, Y0 + .01, v + .9, .4, .6, .42, .2, 'cuirm', True)


def escola():
    """El pati: gronxadors, una porteria amb la pilota, un banc petit i la tanca."""
    ex, ez = 47, -52; f = F(*W(ex, ez), GI(ex, ez), PROP); o = 4.
    f.b(0, 2.75, o + .05, 3.4, .55, .05, 'crema', .01); f.text(text('escola'), 0, 3.02, o + .085, .40, 'lletrafosca')
    # gronxadors: un de penjat d'un costat
    gx, gz = 3.6, o + 6.
    for s in (-1, 1):
        for z in (-1, 1): tub([f.p(gx + s * 1.7, Y0 - .1, gz + z * .85), f.p(gx + s * 1.55, 2.35, gz)], .035, 'p_blau', PROP, n=10)
    tub([f.p(gx - 1.75, 2.35, gz), f.p(gx + 1.75, 2.35, gz)], .040, 'p_blau', PROP, n=10)
    for k, (c, tr) in enumerate(((-.75, 0), (.75, 1))):
        for s in (-1, 1): a = f.p(gx + c + s * .22, 2.33, gz); e = f.p(gx + c + s * .22, .42, gz + .12) if not tr or s < 0 else f.p(gx + c + .22, 1.1, gz); tub([a, e], .010, 'rovell', PROP, n=6)
        if not tr: f.b(gx + c, .39, gz + .12, .52, .035, .20, 'fusta_u', .01)
        else: p = f.p(gx + c - .10, .06, gz + .02); b(*p, .035, .50, .20, 'fusta_y', .01, gir=f.g, on=PROP, tomba=.2)
    for s in (-1, 1): p = f.p(gx + s * 1.62, 0, gz); x(p[0], p[2], .25, 1.6, 2.3, f.g)
    # la porteria i la pilota, a la punta del pati i de cara al llarg (abans mirava la tanca, a 3 m). El poble.glb d'ara no s'ha tornat a coure: s'hi han mogut els vèrtexs
    px, pz = -6.4, o + 8.2; g = F(*_uv(f, px, pz), f.g + math.pi / 2, PROP)
    for s in (-1, 1): tub([g.p(s * 1.5, Y0 - .1, 0), g.p(s * 1.5, 1.8, 0)], .045, 'p_crem', PROP, n=12); p = g.p(s * 1.5, 0, 0); x(p[0], p[2], .12, .12, 1.8)
    tub([g.p(-1.54, 1.8, 0), g.p(1.54, 1.8, 0)], .045, 'p_crem', PROP, n=12)
    for k in range(13): a = -1.5 + k * .25; tub([g.p(a, 1.78, .0), g.p(a, 1.0 + .06 * math.sin(k * 2), -.45), g.p(a, Y0 + .02, -.7 + .06 * math.sin(k))], .005, 'matalas', PROP, .2, 4)
    for k in range(7): t = k / 6; tub([g.p(a, 1.7 - 1.75 * t, -.75 * t ** .7 - .04 * math.sin(a * 3)) for a in [-1.5 + .25 * j for j in range(13)]], .005, 'matalas', PROP, .05, 4)
    p = g.p(.7, Y0 + .11, 1.6); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=.125); [setattr(q, 'co', Vector((q.co.x, q.co.y, q.co.z * (.82 if q.co.z > 0 else 1)))) for q in bm.verts]; bm.transform(Matrix.Translation(P(*p))); C.obj('pilota', bm, 'cuirm', True, PROP)
    for k in (-1, 0, 1): f.b(k * .35 + .2, .28, o + .85, .33, .03, .05, 'fusta_u', 0) if False else None
    f.b(-.2, .26, o + .75, 1.9, .05, .30, 'p_coral', .012); [f.b(-.2 + s * .75, Y0, o + .75, .07, .37, .26, 'p_coral', .01) for s in (-1, 1)]; p = f.p(-.2, 0, o + .75); x(p[0], p[2], 1.9, .3, .4, f.g)
    for s in (-1, 1):                                              # la tanca baixa, de llistons, amb unes quantes caigudes
        for k in range(15):
            if rnd.random() < .12: continue
            p = f.p(s * (3.0 + k * .30), Y0 - .05, o + 11.5); b(*p, .085, .92 + .04 * rnd.random(), .022, 'p_crem', .006, gir=f.g, on=PROP, tomba=rnd.gauss(0, .04))
        for y in (.18, .58): f.b(s * 5.1, y, o + 11.47, 4.5, .06, .025, 'p_crem', .005)
        p = f.p(s * 5.1, 0, o + 11.5); x(p[0], p[2], 4.5, .12, 1., f.g)
        for e in (2.85, 7.35): f.b(s * e, Y0 - .2, o + 11.45, .10, 1.35, .10, 'fusta_y', .012)


def _uv(f, dx, dz): q = f.p(dx, 0, dz); return q[0], q[2]


def patis():
    # l'abeurador, entre la casa de dos pisos i la del costat
    f = F(*W(33.5, -17.5), -.5, PROP)
    for z in (-1, 1): f.b(0, Y0 - .05, z * .42, 2.8, .62, .16, 'pedra', .025, sacs=.008)
    for s in (-1, 1): f.b(s * 1.33, Y0 - .05, 0, .16, .62, .84, 'pedra', .025, sacs=.008)
    f.b(0, Y0, 0, 2.6, .12, .72, 'fang', 0); f.b(-1.75, Y0 - .05, 0, .5, 1.5, .5, 'pedra', .03, sacs=.008); f.b(-1.75, 1.40, 0, .62, .10, .62, 'pedra', .02); tub([f.p(-1.52, .92, 0), f.p(-1.30, .92, 0), f.p(-1.22, .84, 0)], .028, 'llauto', PROP, .06); p = f.p(0, 0, 0); x(p[0], p[2], 2.9, 1., .6, f.g); p = f.p(-1.75, 0, 0); x(p[0], p[2], .5, .5, 1.5, f.g)
    q = f.p(1.9, Y0, .3); torn(*q, [(.11, 0), (.12, .01), (.155, .27), (.16, .275), (.145, .265), (.11, .02), (0, .02)], 'zinc', 22, None, PROP)
    # la llenya i els bidons, darrere la botiga
    f = F(*W(1, -26), GI(1, -26), PROP)
    for k in range(9):
        for j in range(5 - (k % 3 == 2)): p = f.p(5.15 + j * .0 + .02 * rnd.random(), Y0 + .09 + j * .17, -2.1 + k * .185 + (j % 2) * .09); torn(*p, [(.085, 0), (.09, .02), (.085, .55), (0, .55)], 'escorca' if rnd.random() < .7 else 'fusta_u', 9, (math.cos(f.g), 0, -math.sin(f.g)), PROP)
    p = f.p(5.4, 0, -1.3); x(p[0], p[2], .7, 1.8, .9, f.g)
    for k, (a, c, m, t) in enumerate(((5.3, 1.1, 'rovell', 0), (5.5, 1.75, 'tub', 0))): p = f.p(a, Y0, c); torn(*p, [(.29, 0), (.29, .26), (.305, .27), (.305, .29), (.29, .30), (.29, .58), (.305, .59), (.305, .61), (.29, .62), (.29, .86), (.27, .87), (.27, .84), (0, .84)], m, 28, None, PROP); x(p[0], p[2], .5, .5, .9, f.g)
    # l'hort de la casa blava: bancals, canyes i una regadora
    f = F(*W(-22, -32), GI(-22, -32), PROP)
    for k in range(3):
        z = 5.6 + k * 1.75
        for s in (-1, 1): f.b(0, Y0 - .05, z + s * .48, 5.2, .30, .05, 'fusta_u', .01, sacs=.01); f.b(s * 2.6, Y0 - .05, z, .05, .30, .98, 'fusta_v', .01)
        tela(lambda s, t: f.p(-2.55 + 5.1 * s, Y0 + .16 + .045 * math.sin(t * 6.28 * 2) + .03 * noise.noise(Vector((s * 12, t * 4, k))), z - .45 + .9 * t), 50, 14, 'fang', .01, PROP); p = f.p(0, 0, z); x(p[0], p[2], 5.2, 1., .25, f.g)
        for j in range(8):
            a = -2.2 + j * .62
            if k == 1:
                for s in (-1, 1): tub([f.p(a, Y0, z + s * .32), f.p(a + rnd.gauss(0, .04), 1.55, z - s * .05)], .011, 'palla', PROP, n=5)
            for _ in range(3): d, e = rnd.gauss(0, .16), rnd.gauss(0, .16); h = rnd.uniform(.12, .40) * (2.4 if k == 1 else 1); tub([f.p(a, Y0 + .15, z), f.p(a + d * .4, Y0 + .18 + h * .7, z + e * .4), f.p(a + d, Y0 + .14 + h, z + e)], .005, 'fulla', PROP, .06, 4)
        if k == 1: tub([f.p(-2.4, 1.5, z), f.p(2.4, 1.5, z)], .010, 'palla', PROP, n=5)
    p = f.p(3.2, Y0, 6.2); torn(*p, [(.12, 0), (.125, .01), (.125, .26), (.09, .30), (0, .30)], 'zinc', 20, None, PROP); tub([(p[0] + .11, p[1] + .05, p[2]), (p[0] + .34, p[1] + .33, p[2])], .018, 'zinc', PROP, n=8); tub([(p[0] - .12, p[1] + .05, p[2]), (p[0] - .25, p[1] + .22, p[2]), (p[0] - .02, p[1] + .42, p[2]), (p[0] + .07, p[1] + .29, p[2])], .010, 'zinc', PROP, .08, 6)
    # el paller i la bóta, a la casa ocre del nord; testos a les portes
    f = F(*W(42, -26), GI(42, -26), PROP); p = f.p(-5.2, Y0, 1.2); torn(*p, [(.30, 0), (.34, .12), (.38, .42), (.34, .74), (.30, .86), (.28, .86), (.27, .80), (0, .80)], 'fusta_y', 26, None, PROP); [torn(p[0], p[1] + h, p[2], [(r, 0), (r + .008, .005), (r + .008, .05), (r, .055)], 'rovell', 26, None, PROP) for h, r in ((.10, .34), (.40, .382), (.68, .35))]; x(p[0], p[2], .65, .65, .9, f.g)
    for (a, c, gx, w, d) in ((1, -26, 0, 9, 7), (42, -26, 0, 8, 7), (24, -8, 0, 9, 7), (-22, -32, 0, 9, 7), (47, -52, 0, 14, 8)):
        g = F(*W(a, c), GI(a, c), PROP); q = g.p(-w * .22 + .95, 0, d / 2 + .35); test(q[0], q[2], PROP, .17); q = g.p(-w * .22 - .9, 0, d / 2 + .3); test(q[0], q[2], PROP, .13, rnd.random() < .6)
    f = F(*W(24, -8), GI(24, -8), PROP); p = f.p(5.6, 0, 1.2); caixot(p[0], Y0, p[2], 1., .8, .9, f.g + .2, PROP); x(p[0], p[2], 1., .9, .8, f.g + .2); p = f.p(5.5, 0, 2.4); caixot(p[0], Y0, p[2], .7, .6, .7, f.g - .4, PROP); x(p[0], p[2], .7, .7, .6, f.g - .4)


def pals():
    """La línia que arribava a la plaça (carrer.py hi deixa un cable penjat fins aquí) i se'n va vall enllà. L'últim pal, caigut."""
    L = [(W(-1, -16), 0.), (W(-5.5, 10), 0.)]; caps = []
    for (u, v), _ in L:
        torn(u, Y0 - .3, v, [(.12, 0), (.11, 3), (.085, 7.1), (0, 7.12)], 'escorca', 12, None, PROP); gi = 1.4; b(u, 6.2, v, 1.3, .09, .09, 'fusta_u', .01, gir=gi - math.pi / 2, on=PROP); x(u, v, .24, .24, 6)
        a = [(u + math.cos(gi - math.pi / 2) * s, 6.29, v - math.sin(gi - math.pi / 2) * s) for s in (-.55, 0, .55)]; caps.append(a); [torn(*q, [(.02, 0), (.04, .02), (.03, .05), (.04, .07), (0, .1)], 'esmalt', 12, None, PROP) for q in a]
        for k in range(4): duna(F(u, v, k * math.pi / 2, PROP), -.3, .3, .10, .16, .45, PROP, sem=u + k)
    for q0, q1 in zip(*caps): cable((q0[0], q0[1] + .09, q0[2]), (q1[0], q1[1] + .09, q1[2]), PROP, .9)
    u, v = L[1][0]
    for k, q in enumerate(caps[1]): tub([(q[0], q[1] + .09, q[2]), (q[0] - .25, 4.6, q[2] + .5 + .2 * k), (q[0] - .35 - .1 * k, 1.6, q[2] + .8 + .3 * k), (q[0] - .5, Y0 + .05, q[2] + 1.2 + .4 * k), (q[0] - .8 + .4 * k, Y0 + .03, q[2] + 2.6 + .3 * k)], .011, 'goma', PROP, .6, 5)


def main():
    mats(); entrada(); recollida(); carreto(); escola(); patis(); pals()
    pla((-300, Y0, -300), (300, Y0, -300), (300, Y0, 300), (-300, Y0, 300), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    for x_, z, w, h, d, m, p, q in K.ALTRES: K.casa(x_ - 20, z + 62, GI(x_, z), w, h, d, m, p, q, on=TAPA)       # les cases, només per a la llum
    for o in XOC: o.hide_render = True
    if '--render' in Z.ARGS:
        v = lambda x_, y, z: (W(x_, z)[0], y, W(x_, z)[1])
        Z.imatges({'arc': (v(9, 1.9, 22), v(10.5, 1.5, 0), 55), 'recollida': (v(8.6, 1.7, 4.2), v(3.4, .6, 5.2), 50), 'carreto': (v(15.2, 1.8, 6.5), v(19.4, .6, 2.6), 48), 'escola': (v(31, 2.6, -42), v(44, 1., -52), 55), 'hort': (v(-12, 2.6, -27), v(-19, .4, -33), 55), 'abeurador': (v(30.5, 1.9, -22), v(33.6, .4, -17.5), 50)}); return
    Z.cou('poble', {'poble': ([C.uneix(PROP, 'poble')], 4096, None)}, mats, [C.uneix(XOC, 'xoc')], marge=.0007)


main()
