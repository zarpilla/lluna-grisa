"""
La cabina de la Cantimplora (la proa de la nau), per a cisterna.py: la closca ovalada amb finestres tot al voltant, la consola en ferradura, la ràdio
i les dues butaques. La maqueta i les decisions (2026-12-30): _esbossos/lluna-grisa/cabina/.

- La closca i la consola van a l'atles `proa` de sales.glb; la ràdio, el marc de la pantalla de la ruta, les butaques i la tassa, a peces.glb.
- Els tres selectors del filtre i l'agulla del soroll són peces que es mouen (peces_cisterna.py, PECES), on diu src/gris/cisterna/proa.ts.
- Els botons i les pantalletes de la consola no es couen: el joc els encén i els apaga. On van surt a public/cisterna/llumets.json.
- La llum que fa la consola es cou a part, en color (proa_c.webp), perquè al pròleg, amb els llums del sostre apagats, només il·lumina ella.

`s`: metres de paret des de la porta, per la paret del fons cap a la proa i de tornada per la de la càmera; `y`, amunt. La mateixa planta, a proa.ts.
"""
import bisect, json, math, os, random
import bpy, bmesh
from mathutils import Vector as V, Matrix
import cuina as C
import peces_cisterna as MC
import sales as Sa
from cuina import G, M, S, P
from peces_cisterna import GB, R, caixa, rev, disc, anell, hexa, en, tubx, obj

RND = random.Random(11)
X0, LL, UC, A_, EXP, C_, Z0, YC, YB = -44., 11.85, 5.2, 5.2, 2.2, 3.08, 3.1, 1.2, 2.0      # (proa.ts)
PANES = [(6.9 + 1.4 * k, 1.93, .58, .56, 4.5) for k in range(9)]                                 # les finestres: s, y, mitja amplada, mitja alçada, exponent
FY0, FY1 = 1.24, 2.66                                                                             # la franja de les finestres
S0, S1 = 2.75, 16.9                                                                               # on comença i on acaba la consola
PERF = [(.0, 1.24), (.14, 1.24), (.40, .93), (.96, .80), (1.0, .75), (.93, .68), (.62, .64), (.56, .10), (.50, .10), (.50, .0)]      # el perfil: metres des de la paret, alçada
RADIO = (-37.0, 1.60, .47)                                                                        # el centre i la cara de l'aparell
FILTRES, FY = (-37.52, -37.2, -36.88), 1.55
AGULLA = (-36.5, 1.585)
RUTA = (-35.5, 1.74, .46)
BUTAQUES = [(-41.75, 2.2, -math.pi / 2 - .30), (-41.9, 4.05, -math.pi / 2 + .12)]                 # x, z, gir


# ─── La planta ───
def _sg(v, e): return math.copysign(abs(v) ** e, v)
PLANTA = [(LL - k * .05, 0., C_) for k in range(int(round((LL - UC) / .05)))] + [(UC, A_ * _sg(math.sin(f), 2 / EXP), C_ * _sg(math.cos(f), 2 / EXP)) for f in [math.pi * k / 600 for k in range(601)]] \
    + [(UC + k * .05, 0., -C_) for k in range(1, int(round((LL - UC) / .05)) + 1)]
ACUM = [0.]
for _a, _b in zip(PLANTA, PLANTA[1:]): ACUM.append(ACUM[-1] + math.hypot(_a[0] - _a[1] - _b[0] + _b[1], _a[2] - _b[2]))
ST = ACUM[-1]
def w(y): return max(0., 1 - abs((y - YC) / YB) ** 2.6) ** (1 / 2.6)
def H(s, y):
    """El punt (s, y) de la closca, en coordenades del joc."""
    s = min(max(s, 0), ST - 1e-6); i = min(bisect.bisect_right(ACUM, s) - 1, len(PLANTA) - 2); t = (s - ACUM[i]) / max(1e-9, ACUM[i + 1] - ACUM[i])
    u, du, dz = (p + (q - p) * t for p, q in zip(PLANTA[i], PLANTA[i + 1])); k = w(y); return V((X0 + u - du * k, y, Z0 - dz * k))
def dreta(s, y): return (H(s - .02, y) - H(s + .02, y)).normalized()
def Hn(s, y):
    """Cap a dins."""
    return dreta(s, y).cross(H(s, min(y + .02, YC + YB - .001)) - H(s, y - .02)).normalized()
def Cc(s, d, y):
    """El punt de la consola a `d` metres de la paret."""
    n = Hn(s, 1.2); n.y = 0; n.normalize(); q = H(s, .95) + n * d; q.y = y; return q
def eix(p, x, y=None, z=None):
    """Una matriu (coordenades del joc) amb l'origen a p, x a la dreta de qui mira, y amunt i z cap a qui mira."""
    x = x.normalized(); z = x.cross(y).normalized() if y is not None else z.normalized(); y = z.cross(x); return Matrix.Translation(p) @ Matrix((x, y, z)).transposed().to_4x4()
def T(x, y, z=0): return Matrix.Translation((x, y, z))
def cara(s, v, dalt=False):
    """Un punt de la consola: v 0..1 de baix a dalt del pla dels botons, o del de les pantalles (dalt)."""
    (d1, y1), (d0, y0) = (PERF[1], PERF[2]) if dalt else (PERF[2], PERF[3]); f = lambda a, b: Cc(a, d0 + (d1 - d0) * b, y0 + (y1 - y0) * b)
    return eix(f(s, v), f(s - .02, v) - f(s + .02, v), f(s, v + .05) - f(s, v - .05))


# ─── Els materials ───
def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.2, brut=.5, llindar=.70):
        g = G(nom); n1, n2 = g.soroll(2.2, 6), g.soroll(8, 9, .72); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .28)), llindar, llindar + .04); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .002, met, gasta=gasta, quantgasta=.8, pols=pols, brut=brut)
    def closca(nom, a, b_, sota):
        """La paret: dos tons de verd, el sòcol més fosc, les juntes de les planxes (a mig camí de cada costella) i la pintura saltada, poca."""
        g = G(nom); at = g.n('ShaderNodeAttribute', attribute_name='sy'); s, y, _ = g.xyz(at.outputs['Vector']); n1, n2 = g.soroll(.9, 6), g.soroll(5, 9, .72)
        col = g.mes(g.rampa(n1, .3, .7), a, b_); col = g.mes(g.rampa(y, 1.0, .995), col, sota)
        def junta(v, on, gr=.006): return g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', v, on)), gr, gr * .5)
        j = g.op('MAXIMUM', junta(g.op('FRACT', g.op('DIVIDE', g.op('SUBTRACT', s, 6.9), 2.8)), .5, .0022), g.op('MAXIMUM', junta(y, 1.0), junta(y, 2.9)))
        col = g.mes(g.op('MULTIPLY', j, .6), col, '#23271f'); ro = g.rampa(n2, .715, .735); col = g.mes(g.op('MULTIPLY', ro, .85), col, '#5a4632')
        M[nom] = g.fi(col, .52, g.op('SUBTRACT', g.op('MULTIPLY', n2, .2), j), .003, .1, pols=.08, brut=.5)
    closca('closca', '#64735a', '#748467', '#465240'); closca('closca_f', '#64735a', '#748467', '#465240'); closca('closca_s', '#8a9582', '#9aa491', '#8a9582')
    pintat('nervi', '#3b4632', '#46523b', '#5a4632', '#8a8c84', q=.4, met=.1)
    pintat('marc_f', '#7c807a', '#8e928c', '#5a4a3a', '#b4b6b2', q=.35, rug=.38, met=.5, pols=.1)
    pintat('consola', '#737a7e', '#828a8e', '#4e443a', '#a8abaa', q=.75, rug=.42, met=.2, pols=.12, brut=.55, llindar=.635)
    pintat('cos_v', '#48573a', '#526343', '#5a4632', '#85877e', q=.6, rug=.5, met=.1, brut=.6)
    pintat('placa_c', '#2c3135', '#363c40', '#4e443a', '#7d8386', q=.3, rug=.5, met=.2, pols=.15)
    pintat('pedac', '#6c7857', '#798563', '#5a4632', '#8a8c84', q=.7, rug=.55, met=.1, llindar=.67)
    pintat('ratlla', '#b9501e', '#cc6028', '#4a3a2e', '#7a736a', q=.8, rug=.6, pols=.2, llindar=.64)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.2, brut=.5, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    simple('cuir_m', '#4c2a1b', '#613824', .5, esc=7, pols=.1, brut=.5, gasta='#9a6a48'); simple('folre', '#232322', '#2e2e2c', .7, esc=9)
    # el terra: goma amb relleu rodó, gastada al pas
    g = G('goma_t'); x, y, z = g.xyz(); q = lambda c: g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', c, .1)), .5)
    r = g.op('SQRT', g.op('ADD', g.op('POWER', q(x), 2.), g.op('POWER', q(y), 2.))); bony = g.rampa(r, .31, .25); n1, n2 = g.soroll(.9, 6), g.soroll(6, 8, .7)
    col = g.mes(g.rampa(n1, .3, .7), '#33372f', '#3f443a'); col = g.mes(g.op('MULTIPLY', bony, .3), col, '#5a5e52'); col = g.mes(g.op('MULTIPLY', g.rampa(n2, .6, .72), .35), col, '#26251f')
    M['goma_t'] = g.fi(col, .6, bony, .002, 0, pols=.06, brut=.5)
    for nom, k in (('closca', .85), ('closca_f', .4), ('closca_s', .45), ('goma_t', .75), ('nervi', .6), ('consola', 1.7), ('placa_c', 1.7), ('pedac', 1.7), ('cos_v', .8), ('marc_f', .9), ('ratlla', .8)): Sa.PES[nom] = k


# ─── La closca ───
def _malla(punts, cares, mat, on, suau=True):
    """Una malla amb els punts del joc i, a `sy`, on són a la paret (s, y). punts: [(V, s, y)…] Les cares, mirant cap a la sala: del revés no
    agafen llum en coure i al joc no es veuen (als renders de Blender, no es nota)."""
    bm = bmesh.new(); vs = [bm.verts.new(GB.to_3x3() @ p) for p, _, _ in punts]
    for c in cares: bm.faces.new([vs[i] for i in c])
    o = obj('closca', bm, mat, False, on); o.data.attributes.new('sy', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [v for _, s, y in punts for v in (s, y, 0.)])
    if suau: o.data.shade_smooth()
    return o
def tros(s0, s1, ys, mat, on, pas=.1):
    n = max(1, math.ceil((s1 - s0) / pas)); ss = [s0 + (s1 - s0) * i / n for i in range(n + 1)]; m = len(ys)
    _malla([(H(s, y), s, y) for s in ss for y in ys], [((i + 1) * m + j, i * m + j, i * m + j + 1, (i + 1) * m + j + 1) for i in range(n) for j in range(m - 1)], mat, on)
def vora(p, k, g=0.):
    sp, yc, hs, hy, e = p; return sp + (hs + g) * _sg(math.cos(k), 2 / e), yc + (hy + g) * _sg(math.sin(k), 2 / e)
def finestra(p, on):
    """La paret al voltant d'una finestra (el tros de costella a costella), el gruix del forat, el marc, la goma i els perns."""
    sp, yc, hs, hy, e = p; n, N = 72, 4; s0, s1 = sp - .7, sp + .7; an = [math.tau * k / n + math.pi / 4 for k in range(n)]; punts = []
    for k in an:
        a = vora(p, k); d = (a[0] - sp, a[1] - yc)
        f = min(((s1 - sp) if d[0] > 0 else (s0 - sp)) / d[0] if abs(d[0]) > 1e-9 else 1e9, ((FY1 - yc) if d[1] > 0 else (FY0 - yc)) / d[1] if abs(d[1]) > 1e-9 else 1e9)
        for j in range(N + 1): t = 1 + (f - 1) * j / N; punts.append((sp + d[0] * t, yc + d[1] * t))
    # (els cantons: el raig més pròxim hi va)
    for cs, cy in ((s0, FY0), (s0, FY1), (s1, FY0), (s1, FY1)):
        i = min(range(n), key=lambda k: math.hypot(punts[k * (N + 1) + N][0] - cs, punts[k * (N + 1) + N][1] - cy)); punts[i * (N + 1) + N] = (cs, cy)
    m = N + 1; _malla([(H(s, y), s, y) for s, y in punts], [(((k + 1) % n) * m + j, k * m + j, k * m + j + 1, ((k + 1) % n) * m + j + 1)[::-1] for k in range(n) for j in range(N)], 'closca' if sp < 15.5 else 'closca_f', on)
    q = [vora(p, k) for k in an]; dins = [H(*c) for c in q]; fora = [H(*c) - Hn(*c) * .14 for c in q]
    _malla([(v, 0, 2) for v in dins + fora], [(n + k, n + (k + 1) % n, (k + 1) % n, k) for k in range(n)], 'nervi', on)
    def anell_(g_, dn, r, mat): c = [H(*vora(p, k, g_)) + Hn(*vora(p, k, g_)) * dn for k in an]; tubx(c + c[:1], r, mat, on, rodo=0, n=10)
    anell_(.022, .012, .042, 'marc_f'); anell_(0, -.09, .026, 'goma')
    for k in range(14): c = vora(p, math.tau * (k + .5) / 14, .028); en(eix(H(*c) + Hn(*c) * .05, dreta(*c), z=Hn(*c))); hexa((0, 0, 0), .014, .012, 'cromat', on); en(None)
def llisto(s0, s1, y0, y1, fora, mat, on, pas=.1):
    """Un llistó que segueix la paret, de `fora` metres de gruix."""
    ns, ny = max(1, math.ceil((s1 - s0) / pas)), max(1, math.ceil((y1 - y0) / pas)); punts, id_ = [], {}
    def v(i, j, d):
        if (i, j, d) not in id_: s, y = s0 + (s1 - s0) * i / ns, y0 + (y1 - y0) * j / ny; id_[i, j, d] = len(punts); punts.append((H(s, y) + Hn(s, y) * (fora if d else -.01), s, y))
        return id_[i, j, d]
    F = [(v(i + 1, j, 1), v(i, j, 1), v(i, j + 1, 1), v(i + 1, j + 1, 1)) for i in range(ns) for j in range(ny)]
    for i in range(ns): F += [(v(i, 0, 1), v(i + 1, 0, 1), v(i + 1, 0, 0), v(i, 0, 0)), (v(i + 1, ny, 1), v(i, ny, 1), v(i, ny, 0), v(i + 1, ny, 0))]
    for j in range(ny): F += [(v(0, j + 1, 1), v(0, j, 1), v(0, j, 0), v(0, j + 1, 0)), (v(ns, j, 1), v(ns, j + 1, 1), v(ns, j + 1, 0), v(ns, j, 0))]
    o = _malla(punts, F, mat, on, False); return o

def closca():
    on = Sa.ATLES['proa']; yb = [0, .2, .45, .75, 1.0, FY0]; yd = [FY1, 2.72, 2.8, 2.9]; yt = [2.9, 2.98, 3.05, 3.1, 3.14, 3.17, 3.19, 3.198, 3.2]; w0, w1 = PANES[0][0] - .7, PANES[-1][0] + .7
    mig = 15.5
    for a, b_, m in ((0, mig, 'closca'), (mig, ST, 'closca_f')): tros(a, b_, yb, m, on); tros(a, b_, yd, m, on)
    ym = [FY0 + (FY1 - FY0) * k / 6 for k in range(7)]; tros(0, w0, ym, 'closca', on); tros(w1, ST, ym, 'closca_f', on); tros(0, ST, yt, 'closca_s', on)
    for p in PANES: finestra(p, on)
    # les costelles, amb els reblons, i els dos cèrcols (sota el sostre i al capdamunt de la consola)
    for s in [.12, 2.35, 4.3] + [w0 + 1.4 * k for k in range(len(PANES) + 1)] + [w1 + 1.9, w1 + 3.8, w1 + 5.7]:
        if s > ST - .1: continue
        llisto(s - .07, s + .07, .0, 3.12, .085, 'nervi', on)
        for k in range(18):
            y = .12 + k * .165
            for d in (-.045, .045): n = Hn(s + d, y); en(eix(H(s + d, y) + n * .083, dreta(s, y), z=n)); rev((0, 0, 0), [(.013, 0), (.011, .006), (0, .009)], 'nervi', on, 'z', 8, base=False); en(None)
    llisto(0, ST, 2.65, 2.73, .055, 'nervi', on)
    # el terra, i la ratlla que resegueix la consola
    bm = bmesh.new(); vs = [bm.verts.new(GB.to_3x3() @ H(ST * k / 200, 0)) for k in range(201)]; f = bm.faces.new(vs); f.normal_update()
    if f.normal.z < 0: f.normal_flip()
    bmesh.ops.triangulate(bm, faces=[f]); obj('terra', bm, 'goma_t', on=on)
    n = 150; q = [Cc(S0 + (S1 - S0) * i / n, d, .003) for i in range(n + 1) for d in (1.24, 1.31)]; _malla([(p, 0, 0) for p in q], [(2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i) for i in range(n) if i % 6 < 5], 'ratlla', on, False)
    # els tubs de dalt: el gruixut, verd, i el taronja
    for y, r, m in ((2.84, .045, 'nervi'), (2.93, .026, 'ratlla')): tubx([H(k / 5, y) + Hn(k / 5, y) * .11 for k in range(1, int(ST * 5))], r, m, on, rodo=0, n=10)
    # la paret de la porta, per dins (el forat: z 2..4, 2,3 d'alt), i el marc
    x = X0 + LL + .005
    for z0, z1, y0, y1 in ((.0, 2.0, 0, 3.2), (4.0, 6.2, 0, 3.2), (2.0, 4.0, 2.3, 3.2)): caixa((x, (y0 + y1) / 2, (z0 + z1) / 2), (.02, y1 - y0, z1 - z0), 'closca_p', on, bis=0)
    for z in (1.96, 4.04): caixa((x - .04, 1.17, z), (.1, 2.38, .1), 'nervi', on, bis=.012)
    caixa((x - .04, 2.35, 3), (.1, .1, 2.18), 'nervi', on, bis=.012)

def llums():
    """L'anell de llum, sota el sostre: els tubs (difusors) i les àrees que el couen."""
    s = .7
    while s < ST - .9: llisto(s, s + 1.05, 3.0, 3.045, .06, 'llum', Sa.DIFUSORS); llisto(s - .04, s + 1.09, 2.985, 3.06, .045, 'nervi', Sa.ATLES['proa']); s += 1.3
    s = 1.2
    while s < ST - .5:
        p = H(s, 2.9) + Hn(s, 2.9) * .16; cap = H(s, 1.) + Hn(s, 1.) * 2.2; cap.y = .4
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 1.0, .10; l.energy = 17; l.color = (1, .84, .64); o = bpy.data.objects.new('l', l); S.collection.objects.link(o)
        o.location = P(*p); o.rotation_euler = (P(*cap) - P(*p)).to_track_quat('-Z', 'Y').to_euler(); s += 1.3
    for x in (-40, -35.5):                                                                         # (una mica de farciment, al mig: l'anell sol deixava el terra fosc)
        l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 3.5, 2.4; l.energy = 34; l.color = (1, .84, .64); o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = P(x, 3.1, 3.1)
    Sa.LLUMS.append((-38, 3.1, 3.1, 4, 1.6, 90))


# ─── La consola ───
LLUMETS, PANTALLES = [], []
COL = dict(v='#ff3b22', t='#ff8a1e', g='#ffd23d', r='#4dff7c', b='#3fa8ff', c='#fff0d2')
RITMES = ('fix', 'fix', 'apagat', 'apagat', 'apagat', 'apagat', 'apagat', 'lent', 'lent', 'rapid')
def _q(X): return [round(v, 4) for c in range(4) for v in X.col[c][:3]]      # x, y, z i l'origen
def boto(X, col, w_=.042, h_=None, rodo=False, ritme=None): LLUMETS.append(dict(m=_q(X), c=col, w=w_, h=h_ or round(w_ * .8, 4), rodo=rodo, r=ritme or RND.choice(RITMES), f=RND.randrange(12)))
def pantalla(X, w_, h_, img, on, gruix=.045):
    en(X); caixa((0, 0, gruix / 2 - .012), (w_ + .06, h_ + .06, gruix), 'negre', on, bis=.012); en(None)
    if img: PANTALLES.append(dict(m=_q(X @ T(0, 0, gruix - .0105)), w=w_, h=h_, img=img))
def dins(X, f, *a, **k): en(X); f(*a, **k); en(None)

def modul(t, k, s, on):
    pl = lambda w_, h_, v=.52, mat='placa_c': dins(cara(s, v), caixa, (0, 0, .004), (w_, h_, .012), mat, on, bis=.004)
    def graella(cols, files, palet, mida=.042, pas=.062, rodo=False):
        pl(cols * pas + .03, files * pas + .03)
        for i in range(cols):
            for j in range(files): boto(cara(s, .52) @ T((i - (cols - 1) / 2) * pas, (j - (files - 1) / 2) * pas, .01), palet[(i // 2 + j) % len(palet)] if RND.random() < .8 else RND.choice('vtgrbc'), mida, rodo=rodo)
    def esferes(n):
        for i in range(n):
            X = cara(s, .5, True) @ T((i - (n - 1) / 2) * .2, 0); en(X); rev((0, 0, 0), [(.072, 0), (.088, 0), (.088, .02), (.076, .026), (.071, .012), (.072, 0)], 'baquelita', on, 'z', 32, False, False); disc((0, 0, 0), .073, .012, 'escala', on, n=32)
            for j in range(11): a = math.radians(225 - j * 27); caixa((.058 * math.cos(a), .058 * math.sin(a), .0125), (.0035, .014 if j % 5 else .02, .001), 'vermell_b' if j > 8 else 'negre', on, R(a - math.pi / 2), bis=0)
            a = math.radians(RND.uniform(60, 200)); caixa((.022 * math.cos(a), .022 * math.sin(a), .0135), (.004, .052, .001), 'negre', on, R(a - math.pi / 2), bis=0); disc((0, 0, .013), .008, .004, 'negre', on, n=12); en(None)
    if t == 'x':                                                                                     # un tros sense botons: una planxa cargolada, o una reixeta
        ped = k % 2; pl(.52, .36, .5, 'pedac' if ped else 'consola'); en(cara(s, .5))
        for x in (-.23, .23):
            for y in (-.15, .15): rev((x, y, .009), [(0, 0), (.011, 0), (.009, .005), (0, .006)], 'cromat', on, 'z', 10)
        if ped: caixa((-.06, .05, .0105), (.2, .045, .002), 'cinta', on, R(.06), bis=0)
        else:
            for i in range(7): caixa((0, -.09 + i * .03, .0105), (.36, .012, .004), 'negre', on, bis=.001)
        en(None)
        if ped: pantalla(cara(s, .55, True), .46, .27, None, on); dins(cara(s, .55, True), caixa, (0, 0, .034), (.46, .27, .002), 'baquelita', on, bis=0)
        else: esferes(2)
    if t == 0: graella(6, 4, 'tgrc'); pantalla(cara(s, .55, True), .5, .28, 'ona', on)
    if t == 1:                                                                                       # sis lliscadors
        pl(.45, .36); esferes(3)
        for i in range(6):
            X = cara(s, .52) @ T((i - 2.5) * .07, 0, .01); y = RND.uniform(-.11, .11); en(X); caixa((0, 0, .001), (.01, .29, .003), 'negre', on, bis=0); caixa((0, y, .014), (.042, .028, .026), 'taronja' if i % 3 == 1 else 'escala', on, bis=.005); caixa((0, y, .0275), (.034, .004, .001), 'negre', on, bis=0); en(None)
    if t == 2:                                                                                       # el radar, i catorze llumets
        pantalla(cara(s, .5), .42, .42, 'radar', on, .03)
        for i in range(7):
            for j in range(2): boto(cara(s, .5, True) @ T((i - 3) * .06, (j - .5) * .085, .002), 'rt'[j], .036)
    if t == 3:                                                                                       # cinc palanquetes i sis tecles
        dins(cara(s, .3), caixa, (0, 0, .004), (.405, .2, .012), 'placa_c', on, bis=.004); pantalla(cara(s, .55, True), .5, .28, 'barres', on)
        for i in range(5):
            X = cara(s, .3) @ T((i - 2) * .075, -.03, .01); en(X); hexa((0, 0, 0), .015, .01, 'cromat', on); a = RND.choice((-.45, .45)); rev((0, 0, .008), [(.004, 0), (.006, .05), (.008, .056), (0, .062)], 'cromat', on, (0, math.sin(a), math.cos(a)), 10); en(None); boto(X @ T(0, .085), RND.choice('rtv'), .018, rodo=True)
        for i in range(6): boto(cara(s, .82) @ T((i - 2.5) * .085, 0, .002), 'vtgrbc'[i], .06, .044)
    if t == 4: graella(5, 3, 'crtc', .052, .074); esferes(3)
    if t == 5: graella(4, 2, 'vgt', .07, .1, True); pantalla(cara(s, .55, True), .5, .28, 'files', on)

def consola():
    on = Sa.ATLES['proa']; n = int((S1 - S0) / .1); m = len(PERF); ss = [S0 + (S1 - S0) * i / n for i in range(n + 1)]
    # cada cara del perfil, una malla: les arestes, vives
    for j in range(m - 1):
        q = [(Cc(s, *PERF[j + e]), s, PERF[j + e][1]) for s in ss for e in (0, 1)]
        _malla(q, [(2 * i + 1, 2 * i, 2 * i + 2, 2 * i + 3) for i in range(n)], 'consola' if j < 5 else 'cos_v' if j < 7 else 'goma', on)
    for s, rev_ in ((S0, False), (S1, True)):                                                      # els dos caps
        c = list(range(m)) + [m]; q = [(Cc(s, *p), s, p[1]) for p in PERF] + [(Cc(s, 0, 0), s, 0)]; _malla(q, [tuple(c[::-1] if rev_ else c)], 'cos_v', on, False)
    tubx([Cc(s, 1.0, .772) for s in ss], .022, 'taronja', on, rodo=0, n=12)
    for i in range(11): s = S0 + .06 + i * (S1 - S0 - .12) / 10; q = [Cc(s, .585, .1), Cc(s, .615, .64)]; tubx(q, .012, 'nervi', on, rodo=0, n=8)      # les juntes del moble
    k, s = 0, S0 + .42
    while s < S1 - .3: modul('x' if k % 4 == 2 else (k - (k + 1) // 4) % 6, k // 4, s, on); k += 1; s += .74

def aparell():
    """La ràdio, sobre la consola: els tres selectors del filtre i l'agulla del soroll (peces), l'altaveu; i el marc de la pantalla de la ruta."""
    on = MC.FIXES['radio']; x0, y0, z0 = RADIO
    caixa((x0, y0, z0 - .21), (1.52, .70, .42), 'cos_v', on, bis=.03); caixa((x0, y0, z0 + .003), (1.42, .60, .012), 'placa_c', on, bis=.004); F = z0 + .009
    for sx in (-1, 1):
        for sy in (-1, 1): rev((x0 + sx * .685, y0 + sy * .275, F), [(0, 0), (.012, 0), (.01, .005), (0, .006)], 'cromat', on, 'z', 12)
        tubx([(x0 + sx * .735, y0 - .18, z0 - .01), (x0 + sx * .735, y0 - .18, z0 + .05), (x0 + sx * .735, y0 + .18, z0 + .05), (x0 + sx * .735, y0 + .18, z0 - .01)], .011, 'cromat', on, rodo=.03, n=10)
        caixa((x0 + sx * .5, 1.235, z0 - .2), (.12, .06, .3), 'negre', on, bis=.006)               # els peus, damunt de la consola
    for i, x in enumerate(FILTRES):
        disc((x, FY, F), .118, .003, 'alumini', on, n=48); anell((x, FY, F), .116, .125, .0045, 'cromat', on, 'z', 48)
        for a in (0, math.tau / 3, 2 * math.tau / 3): d = (-math.sin(a), math.cos(a)); caixa((x + d[0] * .102, FY + d[1] * .102, F + .0035), (.008, .022, .001), 'negre', on, R(a), bis=0)
        L = MC.PECES['filtre' + str(i)]
        rev((x, FY, F + .003), [(0, 0), (.085, 0), (.085, .01), (.062, .016), (.056, .022), (.056, .05), (.046, .058), (0, .061)], 'baquelita', L, 'z', 48)
        for k in range(18): a = k * math.tau / 18; caixa((x + .057 * math.cos(a), FY + .057 * math.sin(a), F + .039), (.006, .006, .03), 'baquelita', L, R(a), bis=.002)
        caixa((x, FY + .064, F + .0165), (.032, .058, .009), 'taronja', L, bis=.002); caixa((x, FY + .025, F + .064), (.024, .062, .012), 'taronja', L, bis=.002)      # l'índex, que es vegi des de la càmera de la sala
        for k in range(7): a = math.pi * k / 6; boto(eix(V((x + .146 * math.cos(a), FY - .146 * math.sin(a), F)), V((1, 0, 0)), V((0, 1, 0))), 'r' if k > 3 else 't', .014, rodo=True, ritme='rapid' if k % 3 == 0 else 'fix')
    # el rellotge del soroll: l'escala, vermella a la dreta, on hi ha soroll; l'agulla és una peça
    ax, ay = AGULLA; caixa((ax, ay + .085, F + .004), (.34, .26, .008), 'baquelita', on, bis=.003); caixa((ax, ay + .085, F + .009), (.30, .22, .002), 'escala', on, bis=0)
    for k in range(23): a = math.radians(24 + k * 6); r0 = .135; caixa((ax + r0 * math.cos(a), ay + r0 * math.sin(a), F + .0105), (.003, .010 if k % 2 else .018, .001), 'vermell_b' if k < 7 else 'negre', on, R(a - math.pi / 2), bis=0)
    rev((ax, ay, F + .01), [(0, 0), (.018, 0), (.018, .006), (0, .008)], 'baquelita', on, 'z', 24)
    L = MC.PECES['agulla']; caixa((ax, ay + .07, F + .015), (.0035, .145, .0015), 'negre', L, bis=0); caixa((ax, ay - .018, F + .015), (.01, .022, .0015), 'negre', L, bis=0); disc((ax, ay, F + .016), .007, .004, 'cromat', L, n=16)
    caixa((ax, 1.42, F + .001), (.34, .15, .004), 'tela_alt', on, bis=0)                                # l'altaveu
    for k in range(6): caixa((ax, 1.365 + k * .022, F + .006), (.34, .008, .006), 'cromat', on, bis=.002)
    # la pantalla de la ruta: el marc, el peu i tres pilots
    rx, ry, rz = RUTA; X = Matrix.Translation(V(RUTA)) @ R(-.12, 'x'); en(X); caixa((0, 0, -.05), (1.44, .80, .095), 'negre', on, bis=.035)
    for s_ in (-1, 1): caixa((0, s_ * .355, .0), (1.38, .05, .012), 'baquelita', on, bis=.004); caixa((s_ * .675, 0, .0), (.05, .7, .012), 'baquelita', on, bis=.004)
    en(None); tubx([(rx, 1.2, .16), (rx, 1.5, .2), (rx, 1.7, rz - .1)], .035, 'cromat', on, rodo=.05, n=16); rev((rx, 1.238, .16), [(0, 0), (.08, 0), (.075, .02), (.03, .03), (0, .03)], 'placa_c', on, 'y', 28)
    for i in range(3): boto(X @ T(-.56 + i * .05, -.355, .007), 'rtv'[i], .018, rodo=True, ritme=('fix', 'lent', 'apagat')[i])
    # de la Vet: la tassa i un paper amb cinta
    p = Cc(4.62, .60, 0); y = .80 + (.96 - .60) / .56 * .13 - .004
    rev((p.x, y, p.z), [(0, 0), (.036, 0), (.041, .09), (.037, .09), (.032, .01), (0, .01)], 'esmalt', on, 'y', 28); tubx([(p.x + .04, y + .072, p.z), (p.x + .068, y + .066, p.z), (p.x + .068, y + .036, p.z), (p.x + .038, y + .03, p.z)], .006, 'esmalt', on, rodo=.02, n=8)
    en(cara(5.02, .16) @ R(.14)); caixa((0, .02, .002), (.148, .2, .001), 'paper', on, bis=0); [caixa((-.012, .08 - j * .022, .0028), (.10 - (j % 3) * .018, .003, .0004), 'negre', on, bis=0) for j in range(7)]; caixa((0, .118, .003), (.05, .022, .0006), 'cinta', on, bis=0); en(None)

def butaques():
    on = MC.FIXES['butaques']
    for x, z, gir in BUTAQUES:      # mira cap a -z, abans de girar
        B = Matrix.Translation(V((x, 0, z))) @ R(-gir, 'y'); en(B); q = lambda m_, mat, y, z_, a=0., b_=.05, x_=0.: caixa((x_, y, z_), m_, mat, on, R(a, 'x'), bis=b_)
        rev((0, 0, 0), [(0, 0), (.30, 0), (.29, .025), (.10, .05), (.05, .06), (.05, .42), (0, .42)], 'cromat', on, 'y', 40)
        for k in range(8): a = k * math.tau / 8; hexa((.25 * math.cos(a), .028, .25 * math.sin(a)), .014, .01, 'acer', on, 'y')
        q((.40, .06, .42), 'folre', .44, 0, b_=.02); q((.52, .13, .54), 'cuir_m', .52, 0, .06, .055); q((.50, .60, .12), 'cuir_m', .87, .30, .16, .055); q((.30, .17, .10), 'cuir_m', 1.27, .375, .16, .045); q((.52, .60, .05), 'folre', .86, .365, .16, .024)
        for j in range(3): q((.40, .012, .02), 'folre', .72 + j * .15, .232 + j * .024, .16, .004)
        for e in (-1, 1): q((.07, .05, .36), 'cuir_m', .73, .02, 0, .022, e * .31); q((.03, .2, .05), 'cromat', .61, .15, 0, .01, e * .31)
        en(None)


def cou_consola(o, d):
    """La llum que fa la consola (botons i pantalles), sola i en color: `proa_c.webp` (arrel, com les altres). Torna el guany."""
    import numpy as np
    vells = [l for l in S.objects if l.type == 'LIGHT' and not l.hide_render]; difs = list(Sa.DIFUSORS)
    for l in vells + difs: l.hide_render = True
    emi = {}
    def quad(m, w_, h_, col, e):
        if (col, e) not in emi:
            mt = bpy.data.materials.new('emi'); mt.use_nodes = True; t = mt.node_tree; t.nodes.clear(); em = t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*C.lin(col)[:3], 1); em.inputs[1].default_value = e
            u = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(em.outputs[0], u.inputs[0]); emi[col, e] = (mt, bmesh.new())
        bm = emi[col, e][1]; X, Y, Z, O_ = (V(m[i:i + 3]) for i in (0, 3, 6, 9)); O_ = O_ + Z * .03; bm.faces.new([bm.verts.new(GB.to_3x3() @ (O_ + X * a * w_ / 2 + Y * b_ * h_ / 2)) for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for b_ in LLUMETS:
        if b_['r'] != 'apagat': quad(b_['m'], b_['w'], b_['h'], COL[b_['c']], 9. if b_['r'] == 'fix' else 5.)
    for p in PANTALLES: quad(p['m'], p['w'], p['h'], dict(ona='#2f9a78', barres='#4a8fd0', radar='#d07a24', files='#4aa8c0')[p['img']], 1.5)
    rx = Matrix.Translation(V(RUTA)) @ R(-.12, 'x') @ T(0, 0, .01); quad([v for c in range(4) for v in rx.col[c][:3]], 1.28, .64, '#2f9a78', 1.6)
    nous = []
    for mt, bm in emi.values(): me = bpy.data.meshes.new('emi'); bm.to_mesh(me); bm.free(); me.materials.append(mt); q = bpy.data.objects.new('emi', me); S.collection.objects.link(q); nous.append(q)
    C.cycles(64 if C.RAPID else 384); a = C.pix(C.cuina_([o], 'proa_c', d // 4, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, flotant=True, marge=8))[..., :3]
    a = np.stack([Sa.suau(a[..., k], 1) for k in range(3)], 2); l = a.max(2); g_ = .92 / max(np.percentile(l[l > 0], 99), 1e-4); y = np.clip(a * g_, 0, 1) ** .5
    im = bpy.data.images.new('proa_c', d // 4, d // 4); im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(np.concatenate([y, np.ones_like(y[..., :1])], 2).astype(np.float32).ravel()); C.desa(im, 'proa_c.webp', 92)
    for q in nous: bpy.data.objects.remove(q)
    for l in vells + difs: l.hide_render = False
    print('consola', 'mitjana', float(l_m(a)), 'guany', g_, flush=True); return float(g_)
def l_m(a): m = a.max(2); return m[m > 0].mean()


def fes():
    M['closca_p'] = M['nau']; closca(); llums(); consola(); aparell(); butaques()
def desa_llumets():
    """Els botons i les pantalles que ha de moure el joc: els de la cabina i els del quadre de la bomba (buc.py)."""
    if '--retols' not in C.ARGS and '--render' not in C.ARGS:
        with open(os.path.join(Sa.OUT, 'llumets.json'), 'w') as f: f.write('{\n"botons": [\n' + ',\n'.join(json.dumps(b) for b in LLUMETS) + '\n],\n"pantalles": [\n' + ',\n'.join(json.dumps(p) for p in PANTALLES) + '\n]\n}\n')
    print('proa', len(LLUMETS), 'botons', len(PANTALLES), 'pantalles; closca', round(ST, 3), flush=True)
