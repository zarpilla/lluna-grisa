"""
El buc de la Cantimplora més enllà de la cabina (proa.py), per a cisterna.py: el passadís, la bodega i la sala de la bomba, amb les costelles, la ratlla i el tub
taronja de la cabina. Cada sala és una secció (z, y) estirada al llarg de x: al passadís i a la bodega, amb els cantons del sostre arrodonits; a la de la bomba,
la paret es corba del tot cap al sostre, i el fons és rodó, com la tapa d'un dipòsit, amb la trapa del túnel al mig.

El que topa són les caixes de sempre (src/gris/cisterna/sales.ts): aquí només hi ha el que es veu. Va a l'atles `cantimplora`; els botons, a llumets.json (proa.py).
"""
import math
from mathutils import Vector as V, Matrix
import sales as Sa
import cuina as C
import peces_cisterna as MC
import proa
from peces_cisterna import R, caixa, rev, disc, anell, hexa, en, tubx
from proa import eix, T

# x0, x1, z0, z1, alçada, (radi z, radi y) dels cantons de dalt, de quin a quin fa la costella, i les costelles
SALES = {
    'passadis': dict(x=(-32, -26), z=(2., 4.), h=2.4, r=(.42, .5), nervis=(-31.55, -29.8, -28.2, -26.45)),
    'bodega': dict(x=(-26, -10), z=(0., 6.2), h=3.2, r=(.62, .62), nervis=[-25.55 + 1.864 * k for k in range(9)]),
    'bomba': dict(x=(-10, -.9), z=(0., 6.2), h=3.2, r=(1.7, 1.08), nervis=(-9.62, -7.35, -5.2, -3.05, -.95)),
}
TRAPA = (3.2, 1.08)      # el centre del fons rodó (z, y)
FONS_X, FONS_R = -.15, 1.22


def seccio(s, n=12):
    """La secció, de la paret del fons (z petita) a la de la càmera, per dalt: [(z, y)…]"""
    (z0, z1), h, (rz, ry) = s['z'], s['h'], s['r']; y0 = h - ry
    baix = [y0 * k / 5 for k in range(5)]; q = [(z0, y) for y in baix]
    q += [(z0 + rz - rz * math.cos(a), y0 + ry * math.sin(a)) for a in [math.pi / 2 * k / n for k in range(n + 1)]]
    m = (z0 + z1) / 2; return q + [(m, h)] + [(2 * m - z, y) for z, y in q[::-1]]
def normal(q, i):
    """Cap endins."""
    a, b_ = q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]; d = V((b_[0] - a[0], b_[1] - a[1])).normalized(); return d.y, -d.x


def closca(s, on):
    q = seccio(s); x0, x1 = s['x']; n = max(1, round((x1 - x0) / .5)); xs = [x0 + (x1 - x0) * k / n for k in range(n + 1)]; m = len(q)
    p0 = s['nervis'][0]; pas = s['nervis'][1] - p0; S_ = lambda x: 6.9 + (x - p0) * 1.4 / pas
    dalt = lambda j: min(q[j][1], q[j + 1][1]) > s['h'] - .02
    for mat, tria in (('closca', lambda j: not dalt(j)), ('closca_s', dalt)):
        proa._malla([(V((x, y, z)), S_(x), y) for x in xs for z, y in q], [((i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1, i * m + j) for i in range(n) for j in range(m - 1) if tria(j)], mat, on)

def nervi(s, x, on, ample=.14, gruix=.085):
    """Una costella: el llistó que resegueix la secció, amb els reblons."""
    q = seccio(s); m = len(q); N = [normal(q, i) for i in range(m)]; p = []
    for dx, d in ((-ample / 2, -.01), (-ample / 2, gruix), (ample / 2, gruix), (ample / 2, -.01)): p += [(V((x + dx, max(0., y + ny * d), z + nz * d)), 0, 2) for (z, y), (nz, ny) in zip(q, N)]
    proa._malla(p, [((k + 1) * m + j, (k + 1) * m + j + 1, k * m + j + 1, k * m + j) for k in range(3) for j in range(m - 1)], 'nervi', on, False)
    l, seg = 0., .16
    for i in range(1, m):
        a, b_ = V(q[i - 1]), V(q[i]); L = (b_ - a).length
        while seg < l + L:
            t = (seg - l) / L; z, y = a.lerp(b_, t); nz, ny = N[i - 1][0] * (1 - t) + N[i][0] * t, N[i - 1][1] * (1 - t) + N[i][1] * t
            for dx in (-.045, .045): en(eix(V((x + dx, y + ny * (gruix - .002), z + nz * (gruix - .002))), V((1, 0, 0)), z=V((0, ny, nz)))); rev((0, 0, 0), [(.013, 0), (.011, .006), (0, .009)], 'nervi', on, 'z', 8, base=False); en(None)
            seg += .19
        l += L

def tubs(s, on, x0, x1, a=.62):
    """Els dos tubs de la cabina, sota la corba del sostre, a la paret del fons: el gruixut, verd, i el taronja."""
    (z0, _), h, (rz, ry) = s['z'], s['h'], s['r']
    def p(a_, d): c, s_ = math.cos(a_), math.sin(a_); n = V((c / rz, -s_ / ry)).normalized(); return (z0 + rz - rz * c + n.x * d, h - ry + ry * s_ + n.y * d)
    for a_, r, mat in ((a, .045, 'nervi'), (a + (.13 if rz > 1 else .24), .026, 'ratlla')): z, y = p(a_, .125); tubx([(x0, y, z), (x1, y, z)], r, mat, on, n=10)


def fons(on):
    """El fons de la sala de la bomba: de la secció al cercle de la trapa, corbat, amb el cèrcol i les costelles que en surten."""
    s = SALES['bomba']; q = seccio(s); m = len(q); n = 9; xs = s['x'][1]; cz, cy = TRAPA
    ang = [math.atan2(y - cy, z - cz) for z, y in q]; c = [(cz + FONS_R * math.cos(a), max(0., cy + FONS_R * math.sin(a))) for a in ang]
    c[0], c[-1] = [(cz + g * math.sqrt(FONS_R ** 2 - cy ** 2), 0.) for g in (-1, 1)]
    def P_(k, j): t = math.pi / 2 * k / n; f = 1 - math.cos(t); return V((xs + (FONS_X - xs) * math.sin(t), q[j][1] + (c[j][1] - q[j][1]) * f, q[j][0] + (c[j][0] - q[j][0]) * f))
    proa._malla([(P_(k, j), 6.9 + .7 * j / 6, P_(k, j).y) for k in range(n + 1) for j in range(m)], [((k + 1) * m + j, (k + 1) * m + j + 1, k * m + j + 1, k * m + j) for k in range(n) for j in range(m - 1)], 'closca', on)
    proa._malla([(V((FONS_X, y, z)), 9, y) for z, y in c], [tuple(range(m))[::-1]], 'closca', on, False)
    # el cèrcol, i les costelles: de la secció al cèrcol, seguint la corba
    a0 = math.asin(-cy / (FONS_R + .03)); tubx([(FONS_X - .02, cy + (FONS_R + .02) * math.sin(a), cz + (FONS_R + .02) * math.cos(a)) for a in [a0 + (math.pi - 2 * a0) * k / 60 for k in range(61)]], .05, 'nervi', on, rodo=0)
    for j in (6, 11, m // 2, m - 12, m - 7):
        ps = [P_(k, j) for k in range(n + 1)]
        tubx([tuple(p + V((-.02, 0, 0))) for p in ps], .045, 'nervi', on, rodo=0)

def ratlla(punts, on, tros=.62, buit=.12, w=.07):
    """La ratlla taronja de terra, a trossos, per aquests punts (x, z)."""
    P_ = [V(p) for p in punts]; Ls = [(b_ - a).length for a, b_ in zip(P_, P_[1:])]; tot = sum(Ls)
    def at(d):
        for a, b_, L in zip(P_, P_[1:], Ls):
            if d <= L: return a.lerp(b_, d / L), (b_ - a).normalized()
            d -= L
        return P_[-1], (P_[-1] - P_[-2]).normalized()
    d = 0.
    while d < tot - .1:
        f = min(tot, d + tros); k = max(1, round((f - d) / .1)); p = []
        for i in range(k + 1): c, t = at(d + (f - d) * i / k); n = V((-t.y, t.x)) * w / 2; p += [(V((c.x + n.x, .003, c.y + n.y)), 0, 0), (V((c.x - n.x, .003, c.y - n.y)), 0, 0)]
        proa._malla(p, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::-1] for i in range(k)], 'ratlla', on, False); d = f + buit

def quadre(x, y, on):
    """El quadre de la bomba, a la paret: una pantalla, dues agulles, i botons de la mateixa mena que els de la cabina."""
    X = T(x, y, .0); en(X); caixa((0, 0, .06), (1.24, .66, .12), 'cos_v', on, bis=.02); caixa((0, 0, .124), (1.16, .58, .01), 'placa_c', on, bis=.004)
    for sx in (-1, 1):
        for sy in (-1, 1): rev((sx * .55, sy * .26, .129), [(0, 0), (.012, 0), (.01, .005), (0, .006)], 'cromat', on, 'z', 12)
    for i in range(2):
        cx = .16 + i * .26; rev((cx, .12, .129), [(.082, 0), (.1, 0), (.1, .02), (.088, .026), (.082, .012), (.082, 0)], 'baquelita', on, 'z', 32, False, False); disc((cx, .12, .129), .084, .01, 'escala', on, n=32)
        for j in range(11): a = math.radians(225 - j * 27); caixa((cx + .066 * math.cos(a), .12 + .066 * math.sin(a), .1395), (.004, .016 if j % 5 else .024, .001), 'vermell_b' if j > 8 else 'negre', on, R(a - math.pi / 2), bis=0)
        a = math.radians((150, 75)[i]); caixa((cx + .025 * math.cos(a), .12 + .025 * math.sin(a), .1405), (.005, .06, .001), 'negre', on, R(a - math.pi / 2), bis=0)
    en(None); proa.pantalla(X @ T(-.29, .07, .127), .44, .26, 'ona', on, .035)
    for i in range(9): proa.boto(X @ T(-.48 + i * .07, -.19, .129), 'rrtgrtvrb'[i], .044)
    for i in range(3): proa.boto(X @ T(.24 + i * .1, -.14, .129), 'vtr'[i], .05, rodo=True, ritme=('fix', 'lent', 'apagat')[i])
    en(None); tubx([(x - .4, y - .32, .06), (x - .4, .3, .06), (x - .4, .1, .3)], .018, 'negre', on, rodo=.1)


def fes():
    on = Sa.ATLES['cantimplora']
    for s in SALES.values():
        closca(s, on)
        for x in s['nervis']: nervi(s, x, on)
    tubs(SALES['passadis'], on, -32, -26, .8); tubs(SALES['bodega'], on, -26, -10, .75); tubs(SALES['bomba'], on, -10, -.75)
    fons(on)
    ratlla([(-31.9, 2.22), (-26., 2.22)], on); ratlla([(-31.9, 3.78), (-26., 3.78)], on)
    ratlla([(-25.9, 3.78), (-10., 3.78)], on); ratlla([(-9.9, 1.95), (-1.9, 1.95)] + [(-1.9 + .7 * math.sin(a), 2.65 - .7 * math.cos(a)) for a in [math.pi / 2 * k / 8 for k in range(1, 9)]] + [(-1.2, 3.75)] + [(-1.9 + .7 * math.cos(a), 3.75 + .7 * math.sin(a)) for a in [math.pi / 2 * k / 8 for k in range(1, 9)]] + [(-9.9, 4.45)], on)
    # els marcs de les portes de pas, com el de la cabina
    for x, z0, z1, h in ((-32, 2, 4, 2.3), (-26, 2, 4, 2.3), (-10, 2.4, 4.6, 2.4)):
        for sx in (-1, 1):
            X = x + sx * .17
            if x == -32 and sx < 0: continue
            for z in (z0 - .02, z1 + .02): caixa((X, h / 2, z), (.07, h, .1), 'nervi', on, bis=.012)
            caixa((X, h + .02, (z0 + z1) / 2), (.07, .1, z1 - z0 + .14), 'nervi', on, bis=.012)
    quadre(-4.13, 1.72, on)
