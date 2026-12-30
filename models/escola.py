"""
L'escola: l'edifici sencer, amb l'aula per dins (la que és plena d'aigua), el desguàs amb la pica i les dues comportes, i l'hort dels nens.

    blender -b -P models/escola.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/escola.py                                                 public/escola: escola.glb i les textures

Es modela en coordenades de l'escola (x al llarg de la façana, z cap a la plaça, y = 0 el terra de dins; el de fora és a Y0) i al final es porta al
seu lloc, amb POSE. Les peces que es mouen surten soltes; el joc (src/gris/escola.ts) sap al voltant de què giren. L'aigua la fa el joc.
"""
import math, os, sys, random
import bpy, bmesh
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, P, b, torn, tub, tela, pla
from carrer import F, Y0, duna, cable, marc
from textos import text

C.LLEU = True
GIR = math.atan2(20 - 47, -40 + 52); POSE = Matrix.Translation((47 - 20, 0, -52 + 62)) @ Matrix.Rotation(GIR, 4, 'Y')
FORA, AULA, HORT, XOC, TAPA = [], [], [], [], []
PECES = {k: [] for k in ('porta', 'goma', 'volant', 'comp_carrer', 'comp_horts', 'barca1', 'barca2', 'barca3')}
rnd = random.Random(8); K.rnd = random.Random(8)
L, D, H, NIVELL = 14., 8., 4.1, 1.55                                # llarg, fons, alçada i fins on arriba l'aigua
PORTA = (-3.08, 1.2, 2.15); FIN = [(-.2, 1.7, .95, 2.5), (2.6, 1.7, .95, 2.5), (5.3, 1.7, .95, 2.5)]; ALTES = [(m, 1.7, 2.65, 3.45) for m in (-4.5, 0, 4.5)]
PICA = (8.15, 1.4)


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.001, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    def ratlla(g, d=.03): return g.rampa(g.op('ADD', g.xyz()[2], g.op('MULTIPLY', g.op('SUBTRACT', g.soroll(3.5, 4), .5), d)), NIVELL + .006, NIVELL - .006)      # 1 a sota de l'aigua
    # les parets de l'aula: emblanquinades, i a sota de la ratlla, verdoses i amb els nivells que ha anat fent
    g = G('aula'); z = g.xyz()[2]; n = g.soroll(1.3, 6); n2 = g.soroll(8, 6, .65); sec = g.mes(g.rampa(n, .35, .65), '#d2c8b0', '#e4dcc8'); sec = g.mes(g.rampa(z, 1.95, 1.60, 0, .30), sec, '#8f8a6c')
    mull = g.mes(g.rampa(n, .3, .7), '#6f7a5c', '#93997a'); mull = g.mes(g.rampa(n2, .5, .75, 0, .6), mull, '#4c5840'); mull = g.mes(g.rampa(z, .7, 0, 0, .65), mull, '#4a4636')
    m = ratlla(g); col = g.mes(m, sec, mull)
    for y, f in ((NIVELL + .012, .75), (NIVELL - .10, .45), (NIVELL - .16, .35), (NIVELL - .31, .3)): col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('ADD', z, g.op('MULTIPLY', n, .02)), y + .01)), .016, .004), f), g.rampa(n2, .3, .6)), col, '#54492f')
    M['aula'] = g.fi(col, .9 if K.DIBUIX else g.op('SUBTRACT', .92, g.op('MULTIPLY', m, .3)), g.soroll(5, 8), .006, pols=.2)
    # el mosaic del terra, amb fang als racons
    g = G('mosaic'); x, y, _ = Z.loc(g); x, v = x, y; q = lambda a: g.op('FRACT', g.op('MULTIPLY', a, 5.)); fl = lambda a: g.op('FLOOR', g.op('MULTIPLY', a, 5.)); junta = lambda a: g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', q(a), .5)), .478, .492)
    par = g.op('ABSOLUTE', g.op('MODULO', g.op('ADD', fl(x), fl(v)), 2.)); c = g.mes(par, '#a29a80', '#6d7f78'); r = g.op('ADD', g.op('ABSOLUTE', g.op('SUBTRACT', q(x), .5)), g.op('ABSOLUTE', g.op('SUBTRACT', q(v), .5))); c = g.mes(g.rampa(r, .30, .29), c, '#8a5a46')
    ju = g.op('MAXIMUM', junta(x), junta(v)); c = g.mes(ju, c, '#4d483c'); c = g.mes(g.rampa(g.soroll(1.1, 6, .65), .48, .66, 0, .85), c, '#5a523f'); M['mosaic'] = g.fi(c, .55, g.op('SUBTRACT', .5, ju), .003, pols=0)
    # la pissarra: guix per sobre de la ratlla, i una pel·lícula verda per sota
    g = G('pissarra'); n = g.soroll(2.2, 6, .6, estira=(1, 1, .5)); c = g.mes(g.rampa(n, .35, .7), '#20302b', '#33443d'); c = g.mes(ratlla(g, .02), c, g.mes(n, '#3a4a35', '#5a6349')); M['pissarra'] = g.fi(c, .75, pols=.2)
    simple('guix', '#dcdccf', '#efefe6', .95, 40, pols=0, brut=0); simple('pintblau', '#2f5f86', '#3f7298', .8, 14, pols=0, brut=.2); simple('pintgroc', '#c79a35', '#d9b04c', .8, 14, pols=0, brut=.2); simple('pintverd', '#4e7a45', '#658f58', .8, 14, pols=0, brut=.2)
    simple('goma', '#191816', '#2a2825', .62, 9, .002, pols=.25); simple('ferral', '#3b3d3f', '#55575a', .6, gasta='#6a4030', quantgasta=.9, pols=.3); simple('terrahort', '#5a4c3b', '#7a6a53', .97, 5, .012, pols=.35, brut=.4); simple('llot', '#4a4636', '#5f5946', .6, 3, .006, pols=0)
    simple('verdviu', '#4f7a34', '#7ba24c', .55, 12, pols=0, brut=.35); simple('verdtija', '#6d8a46', '#86a35a', .6, 12, pols=0); simple('tomata', '#b8402c', '#d0603a', .35, 5, pols=0); simple('robadavantal', '#8fa3ad', '#a9b9bd', .95, 12, .003, pols=.4); simple('barcav', '#9c3f30', '#b5543f', .6, 8, gasta='#a58a63', quantgasta=.8, pols=0); simple('barcab', '#3d6a86', '#527f99', .6, 8, gasta='#a58a63', quantgasta=.8, pols=0)


def xoc(x, z, w, d, y0, y1): b(x, y0, z, w, y1 - y0, d, 'pedra', 0, on=XOC)


def cara(f, w, on, y0, y1, forats, mat):
    x = -w / 2
    for m, a, p, r in sorted(forats): f.quad(x, m - a / 2, y0, y1, on, mat); f.quad(m - a / 2, m + a / 2, y0, p, on, mat); f.quad(m - a / 2, m + a / 2, r, y1, on, mat); x = m + a / 2
    f.quad(x, w / 2, y0, y1, on, mat)


def edifici():
    f = F(0, 0, 0, FORA); e = .012; px, pw, ph = PORTA; pf = (px, pw, Y0, ph)
    K.mur(f, L + 2 * e, D / 2 + e, H, [pf] + FIN, 'gris2', .26); K.mur(f.costat(1), D + 2 * e, L / 2 + e, H, [], 'gris2'); K.mur(f.costat(2), L + 2 * e, D / 2 + e, H, ALTES, 'gris2', .26); K.mur(f.costat(3), D + 2 * e, L / 2 + e, H, [], 'gris2')
    for m, a, y0, y1 in FIN:
        marc(f, m, a, y0, y1, 3.86, 'p_blau'); f.b(m, y0 - .07, 4.05, a + .22, .07, .26, 'pedra', .012)
        for s in (-1, 1): f.b(m + s * (a / 2 - .006), y0, 3.905, .035, y1 - y0, .04, 'goma', .01)                # el tapajunts negre, també aquí
        for y in (y0, y1 - .035): f.b(m, y, 3.905, a, .035, .04, 'goma', .01)
    g = f.costat(2)
    for m, a, y0, y1 in ALTES: marc(g, m, a, y0, y1, 3.86, 'p_blau', False); g.b(m, y0 - .07, 4.05, a + .2, .07, .22, 'pedra', .012)
    for s in (-1, 1): f.b(px + s * (pw / 2 + .10), Y0, 4.03, .20, ph - Y0, .10, 'pedra', .012)
    f.b(px, ph, 4.03, pw + .42, .22, .12, 'pedra', .014); f.b(px, Y0 - .02, 4.22, 1.7, .10, .46, 'pedra', .02, sacs=.006); f.b(px, -.03, 3.89, pw, .032, .26, 'pedra', 0)
    K.cornisa(f, L, D, H); b(0, H + .05, 0, L - .1, .1, D - .1, 'terrat', 0, on=FORA); b(-4.2, H + .1, -1.6, .6, 1.1, .6, 'gris2', .02, on=FORA); b(-4.2, H + 1.2, -1.6, .78, .08, .78, 'pedra', .015, on=FORA)
    tub([(-6.82, H - .02, 4.07), (-6.82, .1, 4.07), (-6.82, .02, 4.17)], .04, 'zinc', FORA, .1)
    for k, (g, a, o, x0, x1) in enumerate(((f, L, D / 2, -6.8, -4.2), (f, L, D / 2, -1.9, 6.8), (f.costat(1), D, L / 2, 0., 3.8), (f.costat(2), L, D / 2, -6.8, 6.8), (f.costat(3), D, L / 2, -3.8, 3.8))): duna(g, x0, x1, o + e, .26, .95, FORA, sem=k * 7.3 + 2)
    # on regalima, hi creix alguna cosa
    for _ in range(46):
        x = rnd.choice((-3.7, -2.45, 3.2, 5.9)) + rnd.gauss(0, .16); z = 4.12 + abs(rnd.gauss(0, .12)); h = rnd.uniform(.06, .22); a = rnd.uniform(0, 6.28); tub([(x, Y0, z), (x + .02 * math.cos(a), Y0 + h * .7, z + .02 * math.sin(a)), (x + .07 * math.cos(a), Y0 + h, z + .07 * math.sin(a))], .0035, 'verdviu', FORA, .03, 4)
    # el que no s'ha de travessar
    for x0, x1 in ((-7, px - pw / 2), (px + pw / 2, 7)): xoc((x0 + x1) / 2, 3.88, x1 - x0, .26, Y0 - .1, H)
    xoc(px, 3.88, pw, .26, ph, H); xoc(0, -3.88, 14, .26, Y0 - .1, H); xoc(-6.88, 0, .26, 8, Y0 - .1, H); xoc(6.88, 0, .26, 8, Y0 - .1, H); xoc(0, 0, 14, 8, 3.75, 4.25); xoc(0, 0, 13.9, 7.9, Y0 - .2, 0)


def pupitre(x, z, gir=0., tomba=None):
    """De dos, amb el banc enganxat, de cara a la pissarra (+x)."""
    q = []; t = .68
    for s in (-1, 1):
        zz = s * .48; tub([(.16, 0, zz), (.16, t - .03, zz)], .018, 'ferral', q, n=8); tub([(-.16, 0, zz), (-.16, t - .07, zz)], .018, 'ferral', q, n=8); tub([(-.62, 0, zz), (-.62, .40, zz)], .018, 'ferral', q, n=8)
        tub([(.22, .03, zz), (-.68, .03, zz)], .018, 'ferral', q, n=8); tub([(-.16, .25, zz), (-.62, .25, zz)], .014, 'ferral', q, n=8)
    n = len(q); b(0, t - .02, 0, .46, .035, 1.14, 'fusta_v', .008, on=q); Z.recta(q[n:], (0, 0, .10), (0, 0, 0), (.2, t, 0)); b(.21, t - .01, 0, .09, .03, 1.14, 'fusta_v', .006, on=q)
    b(.01, t - .17, 0, .36, .02, 1.06, 'fusta_v', .004, on=q); b(.18, t - .17, 0, .02, .15, 1.06, 'fusta_v', .004, on=q)
    for s in (-1, 1): torn(.21, t + .015, s * .28, [(.022, 0), (.026, .004), (.018, .006), (0, .004)], 'esmalt', 12, None, q)
    for k in (-1, 1): b(-.62 + k * .075, .40, 0, .13, .025, 1.12, 'fusta_v', .006, on=q)
    if tomba: Z.recta(q, *tomba)
    Z.recta(q, (0, gir, 0), (x, 0, z)); AULA.extend(q); xoc(x - .2, z, .9, 1.0, 0, .8)      # (una mica més petit que el pupitre: que l'Iri hi passi entre mig, 1464)


def aula():
    f = F(0, 0, 0, AULA); px, pw, ph = PORTA; h = 3.75; i = 3.76; il = 6.76
    cara(F(0, 0, math.pi, AULA), 13.52, -i, 0, h, [(-m, a, p, r) for m, a, p, r in [(px, pw, 0, ph)] + FIN], 'aula'); cara(F(0, 0, 0, AULA), 13.52, -i, 0, h, [(-m, a, p, r) for m, a, p, r in ALTES], 'aula')
    cara(F(0, 0, math.pi / 2, AULA), 7.52, -il, 0, h, [], 'aula'); cara(F(0, 0, -math.pi / 2, AULA), 7.52, -il, 0, h, [], 'aula')
    for y, m, n in ((0, 'mosaic', 1), (h, 'aula', -1)):
        pla((-il, y, i), (il, y, i), (il, y, -i), (-il, y, -i), m, AULA)
        if AULA[-1].data.polygons[0].normal.z * n < 0: AULA[-1].data.flip_normals()
    for k in range(7): b(-5.7 + k * 1.9, h - .19, 0, .16, .19, 7.5, 'fusta_v', .01, on=AULA, sacs=.004)
    for x, z in ((-3.8, 0), (0, 0), (3.8, 0)): tub([(x, h - .19, z), (x, 2.85, z)], .006, 'negre', AULA, n=6); torn(x, 2.62, z, [(.21, 0), (.215, .006), (.13, .10), (.04, .15), (.03, .23), (0, .23)], 'esmalt', 26, None, AULA)
    for a, x0, x1, gi in ((i, -2.2, 6.7, math.pi), (i, -6.7, 6.7, 0), (il, -3.6, 3.6, math.pi / 2)): duna(F(0, 0, gi, AULA), x0, x1, -a, .10, .5, AULA, 'llot', sem=gi + 3)
    for o in AULA[-3:]: o.data.transform(Matrix.Translation((0, 0, -Y0)))
    # la pissarra, a la paret de la dreta: els deures són per sobre de l'aigua
    g = F(il, 0, -math.pi / 2, AULA); g.b(0, .98, .02, 4.2, 1.50, .035, 'pissarra', .004)
    for y in (.93, 2.48): g.b(0, y, .025, 4.36, .07, .05, 'fusta_v', .008)
    for s in (-1, 1): g.b(s * 2.14, .93, .025, .07, 1.62, .05, 'fusta_y', .008)
    g.b(0, .90, .06, 4.2, .025, .10, 'fusta_v', .006); g.text(text('perQuanTorneu'), -.98, 2.22, .041, .19, 'guix'); g.text(text('dibuixeu'), -.05, 1.86, .041, .33, 'guix')
    tub([g.p(-1.75 + 3.4 * t, 1.655 + .018 * math.sin(t * 21), .042) for t in [k / 40 for k in range(41)]], .004, 'guix', AULA, .01, 4)
    g.b(1.4, .28, .02, .46, .46, .03, 'ferral', .01); [g.b(1.4 + (k - 2.5) * .07, .32, .035, .018, .38, .02, 'ferral', .004) for k in range(6)]        # la reixa del desguàs
    # la taula del mestre, amb la bola del món
    for dx, dz in ((-.3, -.6), (.3, -.6), (-.3, .6), (.3, .6)): b(5.3 + dx, 0, -1.9 + dz, .07, .74, .07, 'fusta_y', .006, on=AULA)
    b(5.3, .74, -1.9, .78, .04, 1.45, 'fusta_v', .01, on=AULA); b(5.3, .60, -1.9, .66, .13, 1.3, 'fusta_v', .006, on=AULA); xoc(5.3, -1.9, .8, 1.45, 0, .8)
    torn(5.35, .78, -2.35, [(.10, 0), (.10, .015), (.025, .03), (.018, .12), (0, .12)], 'llauto', 20, None, AULA); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=.16); bm.transform(Matrix.Translation(P(5.35, 1.06, -2.35))); C.obj('bola', bm, 'pintblau', True, AULA)
    for k in range(9): a, e = rnd.uniform(0, 6.28), rnd.uniform(-.9, .9); q = Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); torn(5.35 + q.x * .156, 1.06 + q.y * .156, -2.35 + q.z * .156, [(0, 0), (rnd.uniform(.03, .065), .0), (.02, .009), (0, .010)], 'pintverd', 9, tuple(q), AULA)
    n = len(C.FIX); C.cadira(0, 0, 0); q = C.FIX[n:]; del C.FIX[n:]; Z.recta(q, (math.pi / 2, 0, 0), (0, .20, 0)); Z.recta(q, (0, 2.2, 0), (5.6, 0, -.55)); AULA.extend(q)
    for a, x in enumerate((3.1, 1.35, -.4)):
        for k, z in enumerate((-2.3, -.35, 1.6)): pupitre(x + rnd.gauss(0, .05), z + rnd.gauss(0, .06), rnd.gauss(0, .07)) if (a, k) != (2, 0) else pupitre(x - .2, z + .1, .5, ((0, 0, math.pi / 2 + .08), (.35, .52, 0)))
    # la ratlla blava i el que hi van escriure, a la paret del fons
    w = F(0, -i, 0, AULA); w.b(-1.0, NIVELL + .03, .003, 6.6, .014, .004, 'pintblau', 0); w.text(text('noComptada'), -1.0, NIVELL + .20, .004, .25, 'pintblau')
    # els dibuixos: tots són rius, i tots diferents
    def dibuix(g, x, y, k):
        a = rnd.gauss(0, .05); fp = F(*_uv(g, x, .006), g.g, AULA); fp.b(0, y, 0, .36, .26, .003, 'paper', 0); c = ('pintblau', 'pintblau', 'barcab')[k % 3]
        tub([fp.p(-.16 + .32 * t, y + .10 + .05 * math.sin(t * (4 + k % 4 * 2) + k) - .03 * t, .003) for t in [j / 14 for j in range(15)]], .008 + .004 * (k % 3), c, AULA, .01, 5)
        if k % 2: p = fp.p(.11, y + .205, .001); torn(*p, [(0, 0), (.025, 0), (.02, .003), (0, .004)], 'pintgroc', 12, (math.sin(g.g), 0, math.cos(g.g)), AULA)
        if k % 3 == 0: [tub([fp.p(-.12 + j * .05, y + .15, .003), fp.p(-.12 + j * .05, y + .20, .003)], .006, 'pintverd', AULA, n=5) for j in range(3)]
        if k % 4 == 1: fp.b(-.06, y + .15, .002, .07, .05, .002, 'barcav', 0)
    for k in range(6): dibuix(w, 3.15 + (k % 3) * .55 + rnd.gauss(0, .03), 1.78 + (k // 3) * .40 + rnd.gauss(0, .02), k)
    e = F(-il, 0, math.pi / 2, AULA)
    for k in range(5): dibuix(e, 1.0 + k * .5, 2.15 + rnd.gauss(0, .03), k + 7)
    # els penjadors, un davantal, i el prestatge dels llibres: els de baix, inflats
    e.b(1.9, 1.62, .02, 3.0, .10, .03, 'fusta_v', .006); [tub([e.p(.6 + k * .37, 1.67, .03), e.p(.6 + k * .37, 1.66, .09), e.p(.6 + k * .37, 1.70, .10)], .008, 'llauto', AULA, .02, 6) for k in range(8)]
    tela(lambda s, t: e.p(1.34 + (.10 + .30 * t) * (s - .5) * 2 * .55, 1.66 - .85 * t, .07 + .05 * math.sin(s * 14) * t + .03 * math.cos(s * 5)), 26, 18, 'robadavantal', .004, AULA)
    for y in (.02, .50, 1.0, 1.5, 1.98): e.b(-1.9, y, .16, 2.4, .03, .32, 'fusta_v', .006)
    for s in (-1, 0, 1): e.b(-1.9 + s * 1.2, 0, .16, .035, 2.01, .32, 'fusta_y', .006)
    xoc(-il + .17, 1.9, .34, 2.45, 0, 2.)
    for y, gr in ((.05, 1.5), (.53, 1.45), (1.03, 1.35), (1.53, 1.)):
        x = -3.05
        while x < -.85:
            g_ = rnd.uniform(.025, .05) * gr; hh = rnd.uniform(.20, .30); x += g_
            if abs(x + 1.9) < .04 or rnd.random() < .1: x += .07; continue
            e.b(x - g_ / 2, y, .15 + rnd.uniform(0, .02), g_ - .003, hh, .19, rnd.choice(('p_coral', 'p_verd', 'p_crem', 'p_blau', 'cuir' if 'cuir' in M else 'p_crem')), .004, tomba=rnd.gauss(0, .02))
    e.b(-1.2, 2.01, .16, .5, .20, .25, 'fusta_v', .006); tub(K.cercle((-il + .16, 2.16, 2.3), .14, (0, 1), 24), .010, 'llauto', AULA, .01, 6)


def _uv(f, dx, dz): q = f.p(dx, 0, dz); return q[0], q[2]


def mobils():
    px, pw, ph = PORTA; q = PECES['porta']; f = F(0, 0, 0, q); n = 6; w = (pw - .05) / n
    for k in range(n): f.b(px - pw / 2 + .025 + w * (k + .5), .012, 3.84, w - .006, ph - .03, .045, 'p_blau', .006)
    for z in (3.805, 3.875):
        for y in (.22, 1.0, 1.75): f.b(px, y, z, pw - .10, .13, .022, 'p_blau', .005)
    f.b(px + .44, .98, 3.89, .05, .18, .012, 'llauto', .004); tub([(px + .44, 1.08, 3.89), (px + .44, 1.08, 3.94), (px + .33, 1.08, 3.95)], .010, 'llauto', q, .02, 8)
    g = PECES['goma']; x0, x1 = px - pw / 2 + .055, px + pw / 2 - .055; o = 3.95
    tub([(x0, .04, o), (x0, ph - .05, o), (x1, ph - .05, o), (x1, .04, o), (x0 - .01, .04, o)], .056, 'goma', g, .08, 12)
    for p in ((x0, .7), (x0, 1.5), (x1, .5), (x1, 1.3)): b(p[0], p[1], o + .02, .13, .05, .08, 'ferral', .006, on=g)
    for x in (-3.4, -2.8): b(x, ph - .075, o + .02, .05, .13, .08, 'ferral', .006, on=g)
    # les barques: un buc de fusta, un pal i una vela
    for nom, c, l in (('barca1', 'barcav', .34), ('barca2', 'barcab', .28), ('barca3', 'barcav', .24)):
        q = PECES[nom]; bm = bmesh.new(); A = []
        for j, (w_, y) in enumerate(((.10, 0), (.20, .06), (.21, .075), (.17, .075), (.15, .05))):
            A.append([bm.verts.new(P(l * (s - .42), y + .03 * max(0, s - .5) * (j > 0), k * w_ * .5 * math.sqrt(max(0, 1 - max(0, (s - .35) / .65) ** 2)))) for k, s in [(1, t / 8) for t in range(9)] + [(-1, 1 - t / 8) for t in range(1, 9)]])
        for U, V in zip(A, A[1:]): [bm.faces.new((U[k], U[(k + 1) % 17], V[(k + 1) % 17], V[k])) for k in range(17)]
        bm.faces.new(A[0]); bm.faces.new(A[-1]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); C.obj('buc', bm, c, False, q)
        tub([(0, .04, 0), (0, l * 1.05, 0)], .006, 'fusta_y', q, n=6); tela(lambda s, t: (-.012 - l * .42 * s * (1 - t), .10 + l * .85 * t, .02 * math.sin(s * 3)), 8, 10, 'drap', .003, q)
    # la roda del desguàs i les dues comportes
    x, z = 7.42, PICA[1]; v = PECES['volant']; tub(K.cercle3((x, .98, z), .19), .021, 'vermell', v, .01, 10) if hasattr(K, 'cercle3') else tub([(x + math.cos(a) * .19, .98, z + math.sin(a) * .19) for a in [2 * math.pi * k / 28 for k in range(29)]], .021, 'vermell', v, .01, 10)
    for k in range(4): a = math.pi / 2 * k + .4; tub([(x, .96, z), (x + math.cos(a) * .19, .98, z + math.sin(a) * .19)], .012, 'vermell', v, n=8)
    torn(x, .93, z, [(.035, 0), (.035, .06), (.02, .08), (0, .08)], 'ferral', 12, None, v)
    for nom, f in (('comp_carrer', F(PICA[0], PICA[1] + .5, 0, PECES['comp_carrer'])), ('comp_horts', F(PICA[0] + .5, PICA[1], math.pi / 2, PECES['comp_horts']))):
        f.b(0, Y0 + .01, 0, .31, .42, .028, 'fusta_u', .005); f.b(0, .30, 0, .035, .22, .03, 'fusta_y', .005); tub([f.p(-.09, .53, 0), f.p(.09, .53, 0)], .016, 'fusta_u', f.on, n=8)


def desguas():
    h = HORT; x, z = 7.42, PICA[1]
    torn(7.0, .42, z, [(.17, 0), (.17, .03), (.10, .035), (.10, .25), (.15, .255), (.15, .29), (.10, .295)], 'ferral', 22, (1, 0, 0), h); tub([(7.2, .42, z), (7.80, .42, z), (7.86, .30, z)], .075, 'ferral', h, .08, 14)
    torn(x, .36, z, [(.12, 0), (.13, .14), (.07, .20), (.07, .30), (.10, .31), (.10, .34), (.02, .36), (.016, .58), (0, .58)], 'ferral', 18, None, h)
    for k in range(6): a = k * math.pi / 3; torn(7.03, .42 + math.sin(a) * .135, z + math.cos(a) * .135, [(.016, 0), (.016, .02), (0, .022)], 'ferral', 6, (1, 0, 0), h)
    # la pica, amb una sortida a cada banda
    cx, cz = PICA; g, t, R = .14, .42, .56
    for s in (-1, 1): b(cx + s * (R + .155) / 2, Y0 - .1, cz + R - g / 2 - .0, R - .155, t - Y0, g, 'pedra', .018, on=h, sacs=.006); b(cx + R - g / 2, Y0 - .1, cz + s * (R + .155) / 2, g, t - Y0, R - .155, 'pedra', .018, on=h, sacs=.006)
    b(cx, Y0 - .1, cz - R + g / 2, 2 * R, t - Y0, g, 'pedra', .018, on=h, sacs=.006); b(cx - R + g / 2, Y0 - .1, cz, g, t - Y0, 2 * R, 'pedra', .018, on=h, sacs=.006); b(cx, Y0 - .08, cz, 2 * R - .2, .09, 2 * R - .2, 'llot', 0, on=h)
    xoc(cx, cz, 1.15, 1.15, Y0, .55); xoc(7.35, cz, .6, .34, Y0, .95)
    # cap on va cada una, pintat per algú del poble, sense paraules (el joc es tradueix): una caseta i una planta
    for f, cap in ((F(cx, cz + .5, 0, h), 'carrer'), (F(cx + .5, cz, math.pi / 2, h), 'horts')):
        for s in (-1, 1): f.b(s * .185, Y0, 0, .06, .98, .09, 'fusta_y', .006)
        f.b(0, .86, 0, .62, .17, .05, 'p_blau' if cap == 'horts' else 'p_coral', .006); d, r = .028, .0075
        if cap == 'carrer': tub([f.p(x, y, d) for x, y in ((-.045, .885), (.045, .885), (.045, .945), (.062, .945), (0, 1.0), (-.062, .945), (-.045, .945), (-.045, .885))], r, 'lletra', h, .01, 6); tub([f.p(0, .885, d), f.p(0, .92, d)], r, 'lletra', h, .01, 6)
        else:
            tub([f.p(.004 * math.sin(t * 3), .88 + .11 * t, d) for t in (0, .25, .5, .75, 1)], r, 'lletra', h, .01, 6)
            for s, y in ((-1, .925), (1, .955)): tub([f.p(0, y, d), f.p(s * .03, y + .028, d), f.p(s * .058, y + .022, d), f.p(s * .035, y + .002, d), f.p(0, y, d)], r, 'lletra', h, .01, 6)


def rec(x0, z0, x1, z1, talls=()):
    """Un rec de pedres, amb el fons de llot. talls: [(de, a)] on s'obre, només a la banda dels horts."""
    ll = math.hypot(x1 - x0, z1 - z0); f = F((x0 + x1) / 2, (z0 + z1) / 2, -math.atan2(z1 - z0, x1 - x0), HORT); f.b(0, Y0 - .04, 0, ll, .055, .34, 'llot', 0)
    for s in (-1, 1):
        t = 0.
        while t < ll - .1:
            w = min(rnd.uniform(.32, .6), ll - t); c = t + w / 2; t += w
            if any(a < c < e for a, e in talls): continue
            f.b(c - ll / 2, Y0 - .05, s * .23, w - .015, .13 + rnd.uniform(0, .025), .13, 'pedraseca' if 'pedraseca' in M else 'pedra', .02, sacs=.02, gir_=0) if False else f.b(c - ll / 2, Y0 - .05, s * .23, w - .015, .13 + rnd.uniform(0, .025), .13, 'pedra', .02, sacs=.02)


BANCALS = [(11.4, 1), (14.4, 1), (17.4, 1), (11.4, -1), (14.4, -1), (17.4, -1)]; NOMS = ['NIL', 'BERTA', 'AINA', 'QUIM', 'PAU', 'LLÚCIA']


def hort():
    cz = PICA[1]; rec(PICA[0], cz + .56, PICA[0], cz + 4.4); rec(PICA[0] + .56, cz, 18.9, cz, [(x - .5 * 2.4 - 8.71 + .1 + k * .8, x - 1.2 - 8.71 + .7 + k * .8) for x, s in BANCALS[:3] for k in range(3)])
    for i, ((x, s), nom) in enumerate(zip(BANCALS, NOMS)):
        z0 = cz + s * .34; w = 2.4; l = 3.0
        def terra(a, t, x=x, z0=z0, s=s, i=i):
            v = .5 + .5 * math.cos(2 * math.pi * 3 * a); pu = min(1, min(t, 1 - t) * 9) if t > .5 else 1; va = min(1, min(a, 1 - a) * 14)
            return x - w / 2 + w * a, Y0 + .012 + (.17 * v * min(1, .25 + t * 8) * pu * va) + .02 * noise.noise(Vector((a * 14, t * 9, i * 3.))) * va, z0 + s * l * t
        tela(terra, 38, 20, 'terrahort', .01, HORT); xoc(x, z0 + s * (l / 2 + .2), w - .4, l - .5, Y0 - .1, Y0 + .10)
        # el nom de qui el cuidava
        zz = z0 + s * .30; f = F(x + w / 2 + .22, zz, 0 if s > 0 else 0, HORT); f.b(0, Y0 - .1, 0, .035, .62, .03, 'fusta_y', .004); f.b(0, .42, .02, .46, .19, .022, 'fusta_u', .006, tomba=.0); f.text(nom, 0, .515, .033, .115, ('pintblau', 'barcav', 'pintverd')[i % 3])
        for c in (0, 1 / 3, 2 / 3, 1):
            for k in range(7):
                if rnd.random() < .22 or i == 2: continue
                a = min(.96, max(.04, c)) + rnd.gauss(0, .012); p = terra(a, .12 + k * .125)
                for _ in range(2 if i != 4 else 3): d, e = rnd.gauss(0, .11), rnd.gauss(0, .11); hh = rnd.uniform(.10, .34) * (2.8 if i in (1, 5) else 1); tub([p, (p[0] + d * .4, p[1] + hh * .7, p[2] + e * .4), (p[0] + d, p[1] + hh * (.9 if i in (1, 5) else .8), p[2] + e)], .004, 'fulla', HORT, .06, 4)
        if i in (1, 5):                                              # les canyes de les mongetes
            for c in (1 / 3, 2 / 3):
                for k in range(5): p = terra(c, .12 + k * .19); [tub([(p[0] + q * .28, Y0, p[2]), (p[0] - q * .05, 1.62 + rnd.gauss(0, .04), p[2] + rnd.gauss(0, .03))], .010, 'palla', HORT, n=5) for q in (-1, 1)]
                a, e = terra(c, .08), terra(c, .92); tub([(a[0], 1.54, a[2]), (e[0], 1.54, e[2])], .010, 'palla', HORT, n=5)
    planta(17.4, cz + .34 + 2.1)
    # l'espantaocells, amb un davantal de l'escola
    x, z = 19.0, -1.2; b(x, Y0 - .2, z, .06, 2.0, .06, 'fusta_y', .008, on=HORT); b(x, 1.22, z, .05, .05, 1.35, 'fusta_v', .008, on=HORT); xoc(x, z, .2, .2, Y0, 1.7)
    tela(lambda s, t: (x + .17 * math.cos(s * 2 * math.pi) * (.7 + .7 * t), 1.36 - .95 * t, z + (.24 + .12 * t) * math.sin(s * 2 * math.pi) + .02 * math.sin(s * 30) * t), 40, 12, 'robadavantal', .005, HORT)
    for s in (-1, 1): tela(lambda q, t: (x + .07 * math.cos(q * 2 * math.pi), 1.26 + .08 * math.sin(q * 2 * math.pi) - .03 * t, z + s * (.16 + .42 * t)), 14, 6, 'robadavantal', .004, HORT)
    torn(x, 1.42, z, [(.04, 0), (.11, .04), (.145, .14), (.13, .25), (.06, .31), (0, .32)], 'matsac' if 'matsac' in M else 'drap', 22, None, HORT); torn(x, 1.66, z, [(.27, 0), (.275, .012), (.15, .03), (.14, .13), (.10, .17), (0, .17)], 'palla', 26, (.1, 1, .06), HORT)
    for s in (-1, 1): torn(x - .135, 1.585, z + s * .05, [(.016, 0), (.014, .008), (0, .01)], 'negre', 10, (-1, 0, 0), HORT)
    # la tanca: estaques i dos filferros, i la regadora
    def tanca(p, q):
        n = max(1, round(math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5)); e = [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n + 1)]
        for u, v in e: b(u, Y0 - .2, v, .07, 1.08 + rnd.uniform(-.05, .05), .07, 'fusta_y', .008, on=HORT, gir=rnd.random(), tomba=rnd.gauss(0, .03))
        for y in (.35, .72): [cable((a[0], y, a[1]), (c[0], y, c[1]), HORT, .03, .004) for a, c in zip(e, e[1:])]
        xoc((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, max(.1, abs(q[0] - p[0])), max(.1, abs(q[1] - p[1])), Y0, .9)
    tanca((11., 5.5), (19.8, 5.5)); tanca((19.8, 5.5), (19.8, -2.8)); tanca((19.8, -2.8), (9.6, -2.8)); tanca((9.6, -2.8), (7.2, -2.8))
    p = (9.5, Y0, .55); torn(*p, [(.12, 0), (.125, .01), (.125, .26), (.09, .30), (0, .30)], 'zinc', 20, None, HORT); tub([(p[0] + .11, p[1] + .05, p[2]), (p[0] + .34, p[1] + .33, p[2])], .018, 'zinc', HORT, n=8); tub([(p[0] - .12, p[1] + .05, p[2]), (p[0] - .25, p[1] + .22, p[2]), (p[0] - .02, p[1] + .42, p[2]), (p[0] + .07, p[1] + .29, p[2])], .010, 'zinc', HORT, .08, 6)


def planta(x, z):
    """L'única cosa verda: una tomaquera, lligada a una canya."""
    y = Y0 + .12; tub([(x + .05, Y0, z), (x + .04, 1.25, z)], .012, 'palla', HORT, n=6); tr = [(x, y, z), (x + .03, .30, z + .02), (x, .62, z - .02), (x + .04, .92, z + .01), (x + .02, 1.08, z)]; tub(tr, .012, 'verdtija', HORT, .08, 7)
    def foliol(c, d, l):
        d = Vector(d).normalized(); s = d.cross(Vector((0, 1, 0))).normalized(); bm = bmesh.new(); n = 6; V = []
        for k in range(n + 1): t = k / n; w = l * .30 * math.sin(math.pi * min(1, t * .95 + .04)) ** .8; m = Vector(c) + d * l * t + Vector((0, -.35 * l * t * t, 0)); V.append([bm.verts.new(P(*(m + s * w + Vector((0, .16 * w, 0))))), bm.verts.new(P(*m)), bm.verts.new(P(*(m - s * w + Vector((0, .16 * w, 0)))))])
        for A, B in zip(V, V[1:]): bm.faces.new((A[0], A[1], B[1], B[0])); bm.faces.new((A[1], A[2], B[2], B[1]))
        bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.0015); C.obj('fulla', bm, 'verdviu', True, HORT)
    for k in range(13):
        t = k / 12; a = k * 2.4; h = .22 + .86 * t; l = .34 * (1 - .55 * t); d = Vector((math.cos(a), .35, math.sin(a))); c = Vector((x + .02, h, z)); e = c + d * l; tub([tuple(c), tuple(c + d * l * .5), tuple(e)], .004, 'verdtija', HORT, .03, 5)
        s = d.cross(Vector((0, 1, 0))).normalized(); foliol(tuple(e), d, .15 * (1 - .3 * t))
        for q in (.45, .78):
            for r in (-1, 1): foliol(tuple(c + d * l * q), tuple(d * .5 + s * r), .12 * (1 - .3 * t))
    for a, h in ((.4, .48), (2.6, .66), (4.4, .40)): p = (x + math.cos(a) * .12, h, z + math.sin(a) * .12); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.038); bm.transform(Matrix.Translation(P(*p))); C.obj('tomata', bm, 'tomata', True, HORT); tub([(x + .02, h + .08, z), (p[0], p[1] + .035, p[2])], .003, 'verdtija', HORT, n=5)


def main():
    mats(); edifici(); aula(); desguas(); hort(); mobils()
    pla((-300, Y0, -300), (300, Y0, -300), (300, Y0, 300), (-300, Y0, 300), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    tots = FORA + AULA + HORT + XOC + sum(PECES.values(), []); Z.posa(tots, POSE)
    for x_, z, w, h, d, m, p, q in K.ALTRES:
        if (x_, z) != (47, -52): K.casa(x_ - 20, z + 62, math.atan2(20 - x_, -40 - z), w, h, d, m, p, q, on=TAPA)        # les cases, només per a la llum
    for o in XOC: o.hide_render = True
    if '--render' in Z.ARGS:
        q = lambda x, y, z: tuple(POSE @ Vector((x, y, z)))
        for k, (x, z, g) in enumerate(((1.6, 2.3, .4), (-1.6, -1., 2.), (4.2, .6, 4.))): Z.posa(PECES[f'barca{k + 1}'], POSE @ Matrix.Translation((x, NIVELL, z)) @ Matrix.Rotation(g, 4, 'Y') @ POSE.inverted())
        for o in PECES['porta'] + PECES['goma']: o.hide_render = 'dins' in Z.ARGS[-1]
        Z.imatges({'facana': (q(1, 1.8, 14), q(0, 1.7, 4), 60), 'finestra': (q(1.2, 1.7, 6.4), q(4.5, 1.3, 0), 60), 'desguas': (q(10.4, 1.7, 5.2), q(8, .5, 1.2), 55), 'hort': (q(9.2, 2.2, 7.4), q(15, .2, .5), 62), 'planta': (q(15.8, 1.2, 5.0), q(17.4, .5, 3.8), 50),
                   'dins': (q(-5.2, 1.7, 2.6), q(3, 1.2, -.6), 66), 'dins2': (q(3.4, 1.7, .8), q(-3, 1.4, -2.8), 66)}); return
    Z.cou('escola', {'fora': ([C.uneix(FORA, 'fora')], 2048, None), 'aula': ([C.uneix(AULA, 'aula')], 4096, None), 'hort': ([C.uneix(HORT, 'hort')], 2048, None), 'mob': ([Z.ajunta(PECES)], 1024, None)}, mats, [C.uneix(XOC, 'xoc')], marge=.0008, llums={'aula': (1536, 8.)})


main()
