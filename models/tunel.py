"""
El túnel d'acoblament, de la Cantimplora a Nimbus, per a cisterna.py: rodó, de lona plegada i cèrcols, amb quatre collarets rígids amb ulls de bou, la unió
a mig camí (la roda, l'anell que ajunta els dos trossos, la mànega que s'hi connecta i la porta) i la porta de Nimbus; i, a l'altra banda, la finestreta
on se signa. Decidit el 2026-12-30: _esbossos/lluna-grisa/guio-cisterna.md, acte 2.

- El que no es mou va a l'atles `manega` de sales.glb (el tub) i a peces.glb (MC.FIXES: la trapa per dins, l'interfon, el taulell).
- El que es mou, a peces.glb (MC.PECES), en repòs: la roda, l'anell tancat, la mànega connectada i les quatre fulles tancades. El mou src/gris/cisterna/tunel.ts.
- La meitat de la Cantimplora és verda i vella; la de Nimbus, grisa i neta.

`a`: l'angle al voltant del tub, des de la banda de la càmera (+z), cap amunt. Les mateixes mides, a tunel.ts.
"""
import math
import bmesh
from mathutils import Vector as V, Matrix
import cuina as C
import peces_cisterna as MC
import sales as Sa
from cuina import G, M
from peces_cisterna import GB, R, caixa, rev, disc, anell, hexa, en, tubx, obj, roda_maniobra

X0, X1, XU, Y, Z, RT = 40., 80., 60., 1.15, 3.1, 1.45          # d'on a on, la unió, i l'eix i el radi del tub
RP = 1.25                                                       # el radi del forat de les portes
COLLARETS = (44., 52., 68., 76.)                                # el mig dels quatre rígids, d'1 m, amb un ull de bou per banda
ULL_Y, ULL_R = 1.5, .29
PORTA2, PORTA3 = 60.62, 80.                                     # on són les portes de la unió i de Nimbus
MAN = (.42, 2.0, .105)                                          # la mànega: y, z i radi
RACORD = 59.0                                                   # d'on surt el tros que es connecta
RODA = (59.35, 1.25, Z + RT - .17)
A0, A1 = math.radians(-54), math.radians(234)                   # l'arc que es veu: la resta és sota el terra

for _k in ('trapaDins', 'interfonT', 'taulell'): MC.FIXES[_k] = []
for _k in ('rodaU', 'anellU', 'racord', 'porta2a', 'porta2b', 'porta3a', 'porta3b'): MC.PECES[_k] = []


def mats():
    def lona(nom, a, b_, fil, brut):
        """Lona encerada: el teixit, els plecs més bruts i, a baix, la humitat."""
        g = G(nom); x, y, z = g.xyz(); n1, n2 = g.soroll(.9, 6), g.soroll(9, 6, .7)
        tr = g.op('MULTIPLY', g.op('SINE', g.op('MULTIPLY', x, 300.)), g.op('SINE', g.op('MULTIPLY', g.op('ADD', y, z), 300.)))
        col = g.mes(g.rampa(n1, .3, .7), a, b_); col = g.mes(g.op('MULTIPLY', g.rampa(tr, .3, .9), .10), col, fil)
        mo = g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', g.soroll(1.4, 5), .4)), .6, .1), .55); col = g.mes(mo, col, fil)
        M[nom] = g.fi(col, g.rampa(mo, 0, 1, .8, .4), g.op('ADD', g.op('MULTIPLY', n2, .5), g.op('MULTIPLY', tr, .2)), .003, brut=brut, pols=.12)
    lona('lona_v', '#7e7a5c', '#918c6c', '#4a4636', .7); lona('lona_n', '#a3a8a8', '#b4b9b8', '#6a7072', .45)
    def pintat(nom, a, b_, rov, gasta, q, met, brut, llindar=.7):
        g = G(nom); n1, n2 = g.soroll(2, 6), g.soroll(8, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), llindar, llindar + .05); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, .45, g.op('MULTIPLY', ro, n2), .002, met, gasta=gasta, quantgasta=.8, pols=.12, brut=brut)
    pintat('cercol_v', '#56684f', '#64775c', '#5a4632', '#8a8c84', .6, .15, .6); pintat('cercol_n', '#8f9599', '#9da3a7', '#6a6e72', '#b8bbbd', .3, .3, .4)
    pintat('fulla', '#7d8488', '#8b9296', '#5a4a3a', '#b0b3b5', .4, .3, .5)
    # el que és a la banda de Nimbus però a peces.glb, que es veu amb la llum càlida: el color, passat a la freda de les seves parets
    def fred(h): q = lambda i, k: min(1., (int(h[i:i + 2], 16) / 255) ** 2.2 * k) ** (1 / 2.2); return '#%02x%02x%02x' % tuple(round(255 * q(i, k)) for i, k in ((1, .92), (3, 1.13), (5, 1.56)))
    pintat('fulla_f', fred('#868d92'), fred('#949b9f'), fred('#5a4a3a'), fred('#b0b3b5'), .3, .3, .4); pintat('taulell_f', fred('#b4b9bc'), fred('#c0c5c8'), fred('#7e8388'), fred('#d0d3d5'), .15, 0., .3)
    pintat('manxa', '#4b4f4e', '#5b605e', '#3a3b38', '#777c79', .35, 0., .5)
    # la passera: xapa amb relleu de gotes, gastada al mig
    g = G('passera'); x, y, z = g.xyz(); r1 = g.op('SINE', g.op('MULTIPLY', g.op('ADD', x, y), 80.)); r2 = g.op('SINE', g.op('MULTIPLY', g.op('SUBTRACT', x, y), 80.))
    bump = g.op('MULTIPLY', g.rampa(r1, .5, .9), g.rampa(r2, .5, .9)); n = g.soroll(5, 8, .7); col = g.mes(g.rampa(n, .3, .7), '#5a5f5e', '#6a6f6d')
    pas = g.rampa(g.op('ABSOLUTE', g.op('ADD', y, Z)), .55, .15); col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', bump, pas), .7), col, '#9a9d9a')
    M['passera'] = g.fi(col, .5, bump, .0015, .4, pols=.05, brut=.3)
    for nom, k in (('lona_v', .85), ('lona_n', .85), ('passera', .9), ('cercol_v', 1.), ('cercol_n', 1.), ('fulla', 1.), ('manxa', 1.4)): Sa.PES[nom] = k


# ─── El tub ───
def pt(x, a, r=RT): return V((x, Y + r * math.sin(a), Z + r * math.cos(a)))
NILLA = [0]
def malla(punts, cares, mat, on, cap=None, suau=True, uv=None):
    """Una malla en coordenades del joc; les cares miren cap a `cap(centre)` (si no es diu, cap a l'eix del tub).
    `uv`: el desplegat, en metres, un per punt de cada cara (sales.desplega); cada malla, lluny de les altres, que no s'ajuntin."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in punts]; NILLA[0] += 1; lay = bm.loops.layers.uv.new('parm') if uv else None
    for k, c in enumerate(cares):
        f = bm.faces.new([vs[i] for i in c])
        if uv:
            for l, q in zip(f.loops, uv[k]): l[lay].uv = (q[0] + 1 + NILLA[0] * 50, q[1] + 20)
        f.normal_update(); m = f.calc_center_median(); d = cap(m) if cap else V((0, Y - m.y, Z - m.z))
        if f.normal.dot(d) < 0: f.normal_flip()
    bm.transform(GB); o = obj('tunel', bm, mat, False, on)
    if suau: o.data.shade_smooth()
    return o
def tros(xs, rs, a0, a1, mat, on, n=56):
    """Un tros de tub: a cada x, el seu radi, entre dos angles."""
    L = [0.]
    for i in range(1, len(xs)): L.append(L[-1] + math.hypot(xs[i] - xs[i - 1], rs[i] - rs[i - 1]))      # (seguint els plecs)
    n = max(2, round(n * (a1 - a0) / (A1 - A0))); an = [a0 + (a1 - a0) * k / n for k in range(n + 1)]; m = n + 1
    cares = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(xs) - 1) for j in range(n)]
    malla([pt(x, a, r) for x, r in zip(xs, rs) for a in an], cares, mat, on, uv=[[(L[k // m], an[k % m] * RT) for k in c] for c in cares])
def cordo(c, N, r, mat, on, n=10):
    """Un tub que segueix una corba plana (de normal N), d'una sola peça i amb una sola illa al desplegat."""
    N = V(N).normalized(); P_, m, L = [], n + 1, [0.]
    for i, p in enumerate(c):
        a, b_ = (c[i - 1], c[(i + 1) % len(c)]) if 0 < i < len(c) - 1 else ((c[-2], c[1]) if (c[0] - c[-1]).length < 1e-6 else (c[max(0, i - 1)], c[min(len(c) - 1, i + 1)])); q = (b_ - a).normalized().cross(N)
        P_ += [p + N * r * math.cos(math.tau * k / n) + q * r * math.sin(math.tau * k / n) for k in range(m)]
        if i: L.append(L[-1] + (p - c[i - 1]).length)
    cares = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(c) - 1) for j in range(n)]; it = iter([(c[i] + c[i + 1]) / 2 for i in range(len(c) - 1) for j in range(n)])
    malla(P_, cares, mat, on, cap=lambda q: q - next(it), uv=[[(L[k // m], (k % m) * math.tau * r / n) for k in f] for f in cares])
def pern(p, r, h, mat, on, e):
    """Un pern hexagonal (de p cap a +e), amb una sola illa: la cara i els sis costats, oberts en ventall."""
    e = V(e).normalized(); u = e.orthogonal().normalized(); w = e.cross(u); d = [u * math.cos(math.tau * k / 6) + w * math.sin(math.tau * k / 6) for k in range(6)]; f2 = lambda q, l: (q.dot(u) * l + .5, q.dot(w) * l)
    P_ = [p + q * r for q in d] + [p + q * r * .8 + e * h for q in d]; cares = [(6, 7, 8, 9, 10, 11)] + [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)]; uv = [f2(q, r + h) for q in d] + [f2(q, r * .8) for q in d]
    malla(P_, cares, mat, on, cap=lambda q: q - p + e * .0001, suau=False, uv=[[uv[k] for k in c] for c in cares])
def cercol(x, r, g, mat, on, n=64): cordo([pt(x, A0 + (A1 - A0) * k / n, r) for k in range(n + 1)], (1, 0, 0), g, mat, on)

def lona(x0, x1, mat, metall, on):
    """La lona plegada entre dos rígids: s'infla entre cèrcol i cèrcol; quatre cintes al llarg."""
    n = max(1, round((x1 - x0) / .8)); p = (x1 - x0) / n; xs, rs = [], []
    for i in range(n * 6 + 1): t = i / 6; xs.append(x0 + t * p); rs.append(RT + .10 * abs(math.sin(math.pi * t)) ** .7)
    tros(xs, rs, A0, A1, mat, on)
    for i in range(1, n): cercol(x0 + i * p, RT - .008, .022, metall, on)
    for a in (.75, math.pi - .75): tubx([pt(x0, a, RT - .035), pt(x1, a, RT - .035)], .012, 'arnes', on, rodo=0, n=6)

def ull(x, dreta, mat, metall, on):
    """El tros de collaret amb l'ull de bou: el forat rodó, el gruix, el marc i els perns."""
    a0 = math.asin((ULL_Y - Y) / RT); r = RT - .03; s = lambda dx, ds: pt(x + dx, (a0 + ds / r) if dreta else (math.pi - a0 - ds / r), r)
    n, N = 48, 3; an = [math.tau * k / n + math.pi / 4 for k in range(n)]; P_ = []
    for k in an:
        c, q = math.cos(k), math.sin(k); f = .5 / max(abs(c), abs(q))
        for j in range(N + 1): t = ULL_R + (f - ULL_R) * j / N; P_.append(s(c * t, q * t))
    m = N + 1; malla(P_, [(k * m + j, ((k + 1) % n) * m + j, ((k + 1) % n) * m + j + 1, k * m + j + 1) for k in range(n) for j in range(N)], mat, on)
    dins = [s(ULL_R * math.cos(k), ULL_R * math.sin(k)) for k in an]; c0 = s(0, 0); fora = V((0, c0.y - Y, c0.z - Z)).normalized()
    malla(dins + [p + fora * .13 for p in dins], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], metall, on, cap=lambda q: c0 + fora * .065 - q)
    def anella(g_, d, gr, mt): c = [s((ULL_R + g_) * math.cos(k), (ULL_R + g_) * math.sin(k)) - fora * d for k in an]; cordo(c + c[:1], fora, gr, mt, on)
    anella(.02, .01, .036, 'cromat'); anella(0, -.09, .02, 'goma')
    for k in range(10): q = math.tau * (k + .5) / 10; p = s((ULL_R + .02) * math.cos(q), (ULL_R + .02) * math.sin(q)); pern(p - fora * .038, .012, .012, 'acer', on, -fora)

def collaret(x, mat, metall, on):
    """Un tros rígid d'1 m: la xapa, els dos ulls de bou, les dues brides i els perns."""
    r = RT - .03; a0 = math.asin((ULL_Y - Y) / RT); h = .5 / r
    for a, b_ in ((A0, a0 - h), (a0 + h, math.pi - a0 - h), (math.pi - a0 + h, A1)): tros([x - .5, x, x + .5], [r] * 3, a, b_, mat, on)
    for d in (True, False): ull(x, d, mat, metall, on)
    brides(x - .5, x + .5, mat, on)

def brides(x0, x1, mat, on):
    for x, s_ in ((x0, 1), (x1, -1)):
        anell((min(x, x + s_ * .07), Y, Z), RT - .075, RT + .02, .07, mat, on, 'x', 72)
        for k in range(16):
            a = math.tau * (k + .5) / 16
            if A0 < a < A1 or a > math.tau + A0: pern(pt(x + s_ * .07, a, RT - .052), .013, .014, 'acer', on, (s_, 0, 0))

def manxa(x0, x1, on, n=5):
    """La manxa de goma que tanca l'escletxa entre els dos trossos de la unió: n plecs rodons, i a l'extrem s'ajunta amb el tub gris. Queda per fora de l'anell, que hi corre per dins."""
    p = (x1 - x0) / n; xs, rs = [x0], [RT - .03]
    for i in range(n * 8 + 1): xs.append(x0 + p * i / 8); rs.append(RT + .02 + .075 * (.5 - .5 * math.cos(math.tau * i / 8)))
    tros(xs + [x1], rs + [RT - .03], A0, A1, 'manxa', on)

def placa_forat(x, gruix, mat, on, quadrat=None):
    """La planxa de la porta, amb el forat rodó: rodona o, a Nimbus, amb la vora quadrada (z0, z1, y0, y1)."""
    n = 72; an = [math.tau * k / n for k in range(n)]
    def fora(a):
        if not quadrat: return pt(0, a, RT + .02)
        z0, z1, y0, y1 = quadrat; c, s_ = math.cos(a), math.sin(a)
        f = min(((z1 - Z) if c > 0 else (z0 - Z)) / c if abs(c) > 1e-6 else 1e9, ((y1 - Y) if s_ > 0 else (y0 - Y)) / s_ if abs(s_) > 1e-6 else 1e9); return V((0, Y + f * s_, Z + f * c))
    vo = [fora(a) for a in an]
    if quadrat:
        for c in ((quadrat[2], quadrat[0]), (quadrat[2], quadrat[1]), (quadrat[3], quadrat[0]), (quadrat[3], quadrat[1])): q = V((0, *c)); i = min(range(n), key=lambda k: (vo[k] - q).length); vo[i] = q
    for x_, s_ in ((x, -1), (x + gruix, 1)):
        P_ = [pt(x_, a, RP) for a in an] + [V((x_, p.y, p.z)) for p in vo]; malla(P_, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], mat, on, cap=lambda q, s=s_: V((s, 0, 0)), suau=False)
    malla([pt(x_, a, RP) for x_ in (x, x + gruix) for a in an], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], mat, on)
    if quadrat: malla([V((x_, p.y, p.z)) for x_ in (x, x + gruix) for p in vo], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], mat, on, cap=lambda q: V((0, q.y - Y, q.z - Z)), suau=False)

def fulla(x, dreta, on):
    """Mitja porta rodona: corre cap a la banda. La junta de goma, dos reforços, una ratlla d'avís a la vora i una nansa."""
    s_ = 1 if dreta else -1; r = RP + .05; n = 30; cont = [(r * math.sin(-math.pi / 2 + math.pi * k / n), s_ * r * math.cos(-math.pi / 2 + math.pi * k / n)) for k in range(n + 1)]; m = len(cont)
    P_ = [V((x_, Y + y, Z + z)) for x_ in (x - .035, x + .035) for y, z in cont]; mig = V((x, Y, Z + s_ * r * .42))
    nimbus = x == PORTA3; malla(P_[m:], [tuple(range(m))], 'fulla_f' if nimbus else 'fulla', on, cap=lambda q: V((1, 0, 0)), suau=False)
    malla(P_, [tuple(range(m))] + [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)], 'fulla', on, cap=lambda q: q - mig, suau=False)
    for c in (-1, 1):
        mt = 'fulla_f' if nimbus and c > 0 else 'fulla'
        for y in (.55, -.45): l = math.sqrt(max(.01, (RP - .08) ** 2 - y * y)); caixa((x + c * .045, Y + y, Z + s_ * (l + .12) / 2), (.03, .09, l - .12), mt, on, bis=.01)
        caixa((x + c * .0365, Y + .05, Z + s_ * .075), (.004, 2 * RP - .5, .10), 'franja', on, bis=0)
        caixa((x + c * .05, Y + .05, Z + s_ * .22), (.03, .34, .03), 'acer', on, bis=.01)
        for y in (-.09, .19): caixa((x + c * .042, Y + y, Z + s_ * .22), (.03, .03, .03), 'acer', on, bis=.006)
    caixa((x, Y, Z + s_ * .004), (.072, 2 * RP, .008), 'goma', on, bis=0)

def tubx_rodo(xs, ys, z, r, mat, on, n=24):
    """La mànega: un tub llis al llarg de x, d'una sola peça."""
    m = n + 1; an = [math.tau * k / n + math.pi * .75 for k in range(m)]; cares = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(xs) - 1) for j in range(n)]
    y_ = sum(ys) / len(ys); malla([V((x, y + r * math.sin(a), z + r * math.cos(a))) for x, y in zip(xs, ys) for a in an], cares, mat, on, cap=lambda q: V((0, q.y - y_, q.z - z)), uv=[[(xs[k // m] - xs[0], (k % m) * math.tau * r / n) for k in c] for c in cares])

def manega(x0, x1, on):
    """La mànega de l'aigua, a la paret del fons: penja una mica entre abraçadora i abraçadora."""
    y, z, r = MAN; n = max(1, round((x1 - x0) / 2)); p = (x1 - x0) / n
    for i in range(n): tubx_rodo([x0 + p * (i + k / 6) for k in range(7)], [y - .035 * math.sin(math.pi * k / 6) for k in range(7)], z, r, 'goma', on)      # (a trams: una illa de 20 m no deixaria prou texels a la resta)
    for i in range(1, n): x = x0 + i * p; anell((x - .025, y, z), r - .002, r + .014, .05, 'acer', on, 'x', 24); caixa((x, y - .02, z - r - .05), (.05, .05, .14), 'acer', on, bis=.006)


def tub():
    on = Sa.ATLES['manega']; talls = [X0] + [c + d for c in COLLARETS[:2] for d in (-.5, .5)] + [XU - 1, XU + 1] + [c + d for c in COLLARETS[2:] for d in (-.5, .5)] + [78.6]
    for a, b_ in zip(talls[::2], talls[1::2]): lona(a, b_, *(('lona_v', 'cercol_v') if a < XU else ('lona_n', 'cercol_n')), on)
    for c in COLLARETS: collaret(c, 'cercol_v' if c < XU else 'cercol_n', 'cercol_v' if c < XU else 'cercol_n', on)
    r = RT - .03
    tros([XU - 1, 59.72], [r, r], A0, A1, 'cercol_v', on); manxa(59.72, 60.12, on); tros([60.12, 60.5], [r, r], A0, A1, 'cercol_n', on); tros([60.74, XU + 1], [r, r], A0, A1, 'cercol_n', on)      # la unió
    brides(XU - 1, 59.72, 'cercol_v', on); brides(60.74, XU + 1, 'cercol_n', on); tros([78.6, 79.84], [r, r], A0, A1, 'cercol_n', on); brides(78.6, 79.84, 'cercol_n', on)
    for x in (60.5, 60.68): placa_forat(x, .06, 'cercol_n', on)
    for x, mt, o_ in ((79.83, 'cercol_n', on), (80.07, 'nimbus', Sa.ATLES['nimbus'])): placa_forat(x, .10, mt, o_, (Z - 1.5, Z + 1.5, -.2, 2.66))
    caixa((60.62, .012, Z), (.34, .03, 1.24), 'acer', on, bis=.008); caixa((80.06, .012, Z), (.36, .03, 1.24), 'acer', on, bis=.008)      # els llindars: tapen on el forat es fica sota terra
    # el terra: planxes de 2 m amb la junta, dues baranes baixes i les ratlles de les portes
    x = X0
    while x < X1 - .01: caixa((x + 1, -.03, Z), (1.992, .06, 1.86), 'passera', on, bis=.003); [caixa((x + 1, .02, Z + s_ * .84), (1.996, .045, .03), 'cercol_n', on, bis=.004) for s_ in (-1, 1)]; x += 2
    for a, b_ in ((60.16, 60.46), (60.78, 61.08), (79.45, 79.8)): Sa.franja(a, b_, .004, Z - .8, Z + .8, 'manega')
    # la mànega: fins a la unió, i de la unió a Nimbus; i on s'endolla
    y, z, rm = MAN; manega(X0, RACORD, on); manega(60.76, 79.8, on)
    for x, s_ in ((60.5, -1), (60.74, 1), (79.83, -1)): rev((x, y, z), [(0, 0), (.16, 0), (.16, .03), (.135, .035), (.135, .07), (0, .07)], 'alumini', on, (s_, 0, 0), 32)
    # l'eix d'on penja la roda, i el tub fins a l'anell
    rx, ry, rz = RODA; rev((rx, ry, rz), [(0, 0), (.03, 0), (.03, .06), (.10, .07), (.10, .16), (0, .16)], 'cercol_v', on, (0, 0, 1), 24); tubx([(rx, ry, rz + .1), (59.7, ry, rz + .1)], .022, 'acer', on, rodo=.01, n=12)

def peces():
    """El que es mou, en repòs."""
    rx, ry, rz = RODA; en(Matrix.Translation(V(RODA)) @ R(math.pi, 'y')); roda_maniobra((0, 0, 0), .2, 'taronja', MC.PECES['rodaU'], 4); en(None)
    L = MC.PECES['anellU']; anell((59.80, Y, Z), RT - .11, RT + .01, .24, 'cercol_n', L, 'x', 72); anell((59.86, Y, Z), RT - .125, RT - .11, .05, 'taronja', L, 'x', 72)
    for k in range(12):
        a = math.tau * k / 12 + .13
        if A0 < a < A1 or a > math.tau + A0: en(Matrix.Translation(pt(59.79, a, RT - .13)) @ R(math.pi / 2 - a, 'x')); caixa((0, 0, 0), (.16, .045, .09), 'acer', L, bis=.01); en(None)      # les grapes
    y, z, r = MAN; L = MC.PECES['racord']; tubx_rodo([RACORD, 59.6, 60.2], [y] * 3, z, r, 'goma', L)
    rev((60.12, y, z), [(0, 0), (.125, 0), (.125, .20), (.145, .21), (.145, .30), (0, .30)], 'alumini', L, 'x', 32); anell((60.2, y, z), .12, .152, .06, 'taronja', L, 'x', 32)
    for s_ in (-1, 1): caixa((60.16, y + s_ * .165, z), (.22, .03, .045), 'taronja', L, bis=.01)
    for nom, x in (('porta2', PORTA2), ('porta3', PORTA3)): fulla(x, False, MC.PECES[nom + 'a']); fulla(x, True, MC.PECES[nom + 'b'])

def fixes():
    # la trapa de la Cantimplora, per dins del túnel: la mampara, la brazola, la porta i el volant
    on = MC.FIXES['trapaDins']; disc((X0 - .1, Y, Z), RT + .1, .1, 'cercol_v', on, 'x', 72); en(Matrix.Translation(V((X0, 0, Z))))
    for y, h in ((1.93, .14), (.1, .2)): caixa((.05, y, 0), (.16, h, 1.34), 'ferro', on, bis=.035)
    for z in (-.6, .6): caixa((.05, 1.0, z), (.16, 1.9, .14), 'ferro', on, bis=.035)
    caixa((.07, 1.02, 0), (.1, 1.68, 1.08), 'portaf', on, bis=.09)
    for y in (.5, 1.55): caixa((.135, y, 0), (.035, .07, .9), 'portaf', on, bis=.012)
    en(Matrix.Translation(V((X0 + .24, 1.02, Z))) @ R(math.pi / 2, 'y')); roda_maniobra((0, 0, 0), .2, 'acer', on); en(None)
    # l'interfon de la porta de Nimbus: la caixa, la reixeta, el botó i un full amb cinta
    on = MC.FIXES['interfonT']; a = math.pi - math.asin(.2 / RT); p = pt(79.15, a, RT - .05); en(Matrix.Translation(p) @ R(-math.asin(.2 / RT), 'x'))
    caixa((0, 0, 0), (.24, .36, .09), 'panell', on, bis=.012); caixa((0, .07, .046), (.17, .14, .004), 'negre', on, bis=0)
    for k in range(6): caixa((0, .015 + k * .022, .05), (.17, .008, .006), 'cromat', on, bis=.002)
    rev((0, -.09, .044), [(0, 0), (.034, 0), (.034, .012), (.026, .014), (.026, .026), (0, .028)], 'taronja', on, 'z', 24)
    for x in (-.1, .1):
        for y in (-.16, .16): hexa((x, y, .044), .007, .006, 'acer', on)
    en(None); tubx([(p.x, p.y + .17, p.z - .02), pt(p.x, a - .45, RT - .06), pt(p.x, a - .9, RT - .06), pt(79.7, a - .9, RT - .06)], .012, 'negre', on, rodo=.05, n=8)
    # la finestreta: el taulell, el full del retard i el bolígraf lligat
    on = MC.FIXES['taulell']; x, y = 81.45, .95; caixa((x, y - .02, .21), (1.3, .04, .4), 'taulell_f', on, bis=.012); caixa((x, y - .05, .40), (1.3, .05, .02), 'acer', on, bis=.006)
    for s_ in (-1, 1): caixa((x + s_ * .5, y - .17, .12), (.03, .26, .2), 'taulell_f', on, bis=.006)
    en(Matrix.Translation(V((x + .06, y + .001, .22))) @ R(-math.pi / 2 - .0, 'x') @ R(.06)); caixa((0, 0, .001), (.21, .29, .002), 'paper', on, bis=0)
    for j in range(8): caixa((-.02 + (j % 3) * .008, .11 - j * .024, .0025), (.14 - (j % 3) * .02, .004, .0005), 'negre', on, bis=0)
    caixa((.03, -.115, .0025), (.12, .0025, .0005), 'negre', on, bis=0); en(None)
    tubx([(x + .22, y + .008, .16), (x + .25, y + .008, .29)], .005, 'baquelita', on, rodo=0, n=8); tubx([(x + .22, y + .008, .16), (x + .27, y + .004, .12), (x + .34, y + .004, .17), (x + .42, y + .004, .1), (x + .45, y + .004, .04)], .0025, 'negre', on, rodo=.03, n=6)

def llums():
    for x in (42.2, 44, 48, 52, 56, 59.35, 61.6, 64.5, 68, 72, 75, 78.1): Sa.llum(x, 2.55, Z, .55, .13, 34, 'manega')


VISTES = {'tunel': ((40.6, 1.65, 3.1), (46, 1.05, 3.1), 70), 'unio': ((56.9, 1.65, 3.1), (61, .95, 3.1), 70), 'porta3': ((76, 1.65, 3.1), (81, 1., 3.1), 70), 'finestreta': ((84.2, 2.75, 5.65), (81.8, 1., 1.6), 64), 'trapaDins': ((45, 1.65, 3.1), (40, 1., 3.1), 70)}

def fes(): mats(); tub(); llums(); peces(); fixes(); print('túnel', flush=True)
