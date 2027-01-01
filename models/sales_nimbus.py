"""
Les sales de Nimbus per dins (2132–2134), per a cisterna.py: el moll de l'entrada, amb tres portes rodones i només la nostra ocupada, i la corba i les costelles de
totes les sales menys l'hangar. Com a buc.py (la Cantimplora), cada sala és una secció estirada; aquí, amb la pintura clara de la Kessel i costelles primes.
Les parets rectes, el terra i les parets de través són les caixes de src/gris/cisterna/sales.ts; aquí hi ha el que les arrodoneix i el que s'hi posa. El que topa és
a sales.ts i fondaria.ts: si es mou una cosa, també allà. Va a l'atles `nimbus`.
"""
import math
from mathutils import Vector as V, Matrix
import sales as Sa
import cuina as C
import proa
import tunel
from cuina import G, M, b, tub
from peces_cisterna import R, caixa, rev, disc, anell, hexa, en, tubx, roda_maniobra

T = lambda x, y, z: Matrix.Translation(V((x, y, z)))
# El moll: x0, x1, z1 i alçada; el centre de les portes (la primera, la del túnel) i dels ulls de bou (src/gris/cisterna/moll.ts)
MX0, MX1, MZ, MH = 80.15, 89.85, 16., 4.6
PORTES, ULLS, ULL_Y, ULL_R = (3.1, 8., 12.9), (5.55, 10.45), 1.55, .36
# Les altres: x0, x1, la corba (z, y) de la paret del fons i la de la paret de la càmera, i les costelles
H = 3.2
GRAN, PETITA, AMPLA, BAIXA = (1.7, 1.08), (.62, .62), (1.3, .6), (.85, .3)
SALES = {
    'vestidors': ((90.15, 101.85), GRAN, PETITA, (90.3, 93.1, 96.0, 98.9, 101.7)),
    'passadis': ((102.15, 106.85), BAIXA, BAIXA, (104.78, 106.75), 1.35, 5.05, 2.75),      # (2133) estret i baix: les dues parets s'acosten
    'passadis2': ((107.15, 111.85), BAIXA, BAIXA, (107.25, 109.07), 1.35, 5.05, 2.75),
    'magatzem': ((112.15, 121.85), AMPLA, PETITA, (112.3, 114.65, 117.05, 119.45, 121.7)),
    'comptadors': ((122.15, 133.85), GRAN, PETITA, (122.3, 125.15, 128.05, 130.95, 133.7)),
}


def mats():
    def net(nom, a, b_, vell, rug=.45, met=.05, q=.1):
        g = G(nom); n1, n2 = g.soroll(1.4, 6), g.soroll(7, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.03), .3)), .68, .78)
        M[nom] = g.fi(g.mes(g.op('MULTIPLY', ro, q), col, vell), rug, g.op('MULTIPLY', n2, .15), .002, met, pols=.05, brut=.35)
    net('costella_n', '#868c91', '#90969b', '#5c5f60'); net('canonada', '#4e7180', '#5a7e8d', '#39464c', q=.35); net('canonada_b', '#b9bec1', '#c6cacd', '#7c8083', q=.25); net('mànega_r', '#a8926a', '#b59f76', '#6e5d40', rug=.85, met=0, q=.4)
    for k, v in (('costella_n', .9), ('canonada', 1.1), ('canonada_b', 1.), ('mànega_r', 1.1)): Sa.PES[k] = v


# ─── La corba ───
def arc(a0, h, rz, ry, s, n=10): return [(a0 + s * (rz - rz * math.cos(t)), h - ry + ry * math.sin(t)) for t in [math.pi / 2 * k / n for k in range(n + 1)]]
def corba(a0, a1, h, r0, r1): return arc(a0, h, *r0, 1) + arc(a1, h, *r1, -1)[::-1]

def estira(q, l0, l1, al_z, on, h, pas=.6):
    """La secció q [(a, y)…] estirada de l0 a l1: al llarg de x (a = z) o, al moll, de z (a = x). La corba, com la paret; el pla de dalt, com el sostre."""
    n = max(1, round((l1 - l0) / pas)); ls = [l0 + (l1 - l0) * k / n for k in range(n + 1)]; m = len(q); P_ = [(V((a, y, l)) if al_z else V((l, y, a)), 0, y) for l in ls for a, y in q]
    dalt = lambda j: min(q[j][1], q[j + 1][1]) > h - .002
    for mat, tria in (('nimbus', lambda j: not dalt(j)), ('nimbus_s', dalt)):
        cares = [((i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1, i * m + j) for i in range(n) for j in range(m - 1) if tria(j)]
        proa._malla(P_, [c[::-1] for c in cares] if al_z else cares, mat, on)

def costella(q, l, al_z, on, ample=.13, gruix=.05):
    """El llistó que resegueix la secció, de terra a terra."""
    q = [(q[0][0], 0.), *q, (q[-1][0], 0.)]; m = len(q); N = []
    for i in range(m): a, b_ = q[max(0, i - 1)], q[min(m - 1, i + 1)]; d = V((b_[0] - a[0], b_[1] - a[1])).normalized(); N.append((d.y, -d.x))
    p = []
    for dl, d in ((-ample / 2, -.01), (-ample / 2 + .012, gruix), (ample / 2 - .012, gruix), (ample / 2, -.01)):
        for (a, y), (na, ny) in zip(q, N): v = (a + na * d, max(0., y + ny * d)); p.append((V((v[0], v[1], l + dl)) if al_z else V((l + dl, v[1], v[0])), 0, 2))
    cares = [((k + 1) * m + j, (k + 1) * m + j + 1, k * m + j + 1, k * m + j) for k in range(3) for j in range(m - 1)]
    proa._malla(p, [c[::-1] for c in cares] if al_z else cares, 'costella_n', on, False)

def portal(x, z0, z1, h, on, r=.42, w=.13, g=.2):
    """El marc d'un pas, amb els cantons de dalt rodons: la porta d'un lloc que s'ha de poder tancar."""
    def vora(e, rr, n=8):
        a, c, t = z0 - e, z1 + e, h + e; return [(a, 0.)] + [(a + rr - rr * math.cos(k), t - rr + rr * math.sin(k)) for k in [math.pi / 2 * i / n for i in range(n + 1)]] + [(c - rr + rr * math.sin(k), t - rr + rr * math.cos(k)) for k in [math.pi / 2 * i / n for i in range(n + 1)]] + [(c, 0.)]
    I, O = vora(-.01, r), vora(w, .2); m = len(I); xs = (x - g, x + g); P_ = [(V((X, y, z)), 0, 2) for X in xs for L in (I, O) for z, y in L]; i = lambda X, l, j: X * 2 * m + l * m + j
    cares = []
    for j in range(m - 1): cares += [(i(0, 0, j), i(0, 0, j + 1), i(0, 1, j + 1), i(0, 1, j)), (i(1, 1, j), i(1, 1, j + 1), i(1, 0, j + 1), i(1, 0, j)), (i(0, 0, j), i(1, 0, j), i(1, 0, j + 1), i(0, 0, j + 1)), (i(0, 1, j), i(0, 1, j + 1), i(1, 1, j + 1), i(1, 1, j))]
    proa._malla(P_, cares, 'costella_n', on, False)
    caixa((x, .006, (z0 + z1) / 2), (2 * g, .012, z1 - z0), 'acer', on, bis=.003)


# ─── Les canonades ───
def brida(p, r, eix, on, mat='canonada_b', g=.05):
    """Dues plaques rodones amb perns, a p."""
    e = 'xyz'.index(eix); q = list(p); q[e] -= g; rev(q, [(0, 0), (r + .05, 0), (r + .05, g * .9), (r + .012, g * .9), (r + .012, g * 1.1), (r + .05, g * 1.1), (r + .05, 2 * g), (0, 2 * g)], mat, on, eix, 28)
    for k in range(8):
        a = math.tau * (k + .5) / 8; c, s = (r + .031) * math.cos(a), (r + .031) * math.sin(a); v = [c, s]; o = [0., 0., 0.]; i = 0
        for j in range(3): o[j] = p[j] + (v[i] if j != e else g); i += j != e
        rev(o, [(.011, 0), (.011, .012), (0, .012)], 'acer', on, eix, 6)

def canonada(punts, r, on, mat='canonada', brides=(), rodo=None): tubx(punts, r, mat, on, rodo=rodo or r * 1.9, n=20); [brida(p, r, e, on) for p, e in brides]


# ─── El moll ───
def porta_buida(z, on):
    """Una porta com la nostra, tancada: la planxa amb el forat, les dues fulles, el pilot apagat i el racord amb la tapa posada."""
    vell = tunel.Z; tunel.Z = z
    tunel.placa_forat(80.07, .10, 'nimbus', on, (z - 1.5, z + 1.5, -.2, 2.66)); tunel.fulla(tunel.PORTA3, False, on); tunel.fulla(tunel.PORTA3, True, on); tunel.Z = vell
    rev((80.17, 2.5, z), [(.05, 0), (.05, .012), (.036, .02), (.036, .035), (.02, .055), (0, .06)], 'negre', on, 'x', 20)
    racord(z, on); rev((80.3, .42, z - 1.1), [(0, 0), (.15, 0), (.15, .05), (.06, .06), (.06, .09), (0, .09)], 'canonada_b', on, 'x', 28)

def racord(z, on): rev((80.15, .42, z - 1.1), [(0, 0), (.19, 0), (.19, .03), (.135, .035), (.135, .15), (0, .15)], 'alumini', on, 'x', 32)

def ull_de_bou(z, on):
    """El forat a la paret, el tub i el marc amb els perns."""
    vell = tunel.Y, tunel.Z, tunel.RP; tunel.Y, tunel.Z, tunel.RP = ULL_Y, z, ULL_R
    tunel.placa_forat(80.1, .06, 'nimbus', on, (z - .45, z + .45, ULL_Y - .45, ULL_Y + .45)); n = 40; an = [math.tau * k / n for k in range(n)]
    tunel.malla([tunel.pt(x, a, ULL_R) for x in (79.84, 80.12) for a in an], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], 'costella_n', on, cap=lambda q: V((0, ULL_Y - q.y, z - q.z)))
    tunel.Y, tunel.Z, tunel.RP = vell
    anell((80.16, ULL_Y, z), ULL_R - .005, ULL_R + .09, .05, 'costella_n', on, 'x', 48); anell((80.15, ULL_Y, z), ULL_R - .03, ULL_R, .03, 'goma', on, 'x', 48)
    for k in range(12): a = math.tau * (k + .5) / 12; hexa((80.185, ULL_Y + (ULL_R + .045) * math.sin(a), z + (ULL_R + .045) * math.cos(a)), .016, .014, 'acer', on, 'x')

def rotlle(on):
    """El carret de la mànega de recanvi: el tambor ple, el peu, les quatre rodes, la maneta i la punta amb el racord. Al mig del moll, girat."""
    en(T(86.9, 0, 9.5) @ R(.42, 'y')); L, r0 = .42, .2
    for s in (-1, 1):
        anell((s * L, .74, 0), .05, .58, .03, 'grua', on, 'x', 40)
        for k in range(6): a = math.tau * k / 6; tubx([(s * L, .74, 0), (s * (L + .02), .74 + .55 * math.sin(a), .55 * math.cos(a))], .016, 'grua', on, rodo=0, n=8)
        for z in (-.42, .42): tubx([(s * (L + .1), .74, 0), (s * (L + .1), .16, z)], .026, 'ferro', on, rodo=0, n=10)
        tubx([(s * (L + .1), .16, -.6), (s * (L + .1), .16, .6)], .028, 'ferro', on, rodo=0, n=10)
        for z in (-.52, .52): rev((s * (L + .1) - .025, .085, z), [(0, 0), (.085, 0), (.085, .05), (0, .05)], 'goma', on, 'x', 24)
    for z in (-.52, .52): tubx([(-L - .1, .16, z), (L + .1, .16, z)], .022, 'ferro', on, rodo=0, n=10)
    rev((-L - .16, .74, 0), [(0, 0), (.04, 0), (.04, 2 * L + .32), (0, 2 * L + .32)], 'acer', on, 'x', 18)
    for capa, n_ in ((0, 8), (1, 7), (2, 8)):
        for k in range(n_): x = (k - (n_ - 1) / 2) * .102; anell((x, .74, 0), r0 + capa * .088, r0 + capa * .088 + .1, .098, 'mànega_r', on, 'x', 32)
    tubx([(.1, .36, .36), (.14, .12, .62), (.3, .055, .95), (.62, .055, 1.1)], .05, 'mànega_r', on, rodo=.12, n=14); rev((.6, .055, 1.095), [(0, 0), (.07, 0), (.07, .14), (.085, .15), (.085, .2), (0, .2)], 'alumini', on, 'x', 24)
    tubx([(-L - .1, .16, -.55), (-L - .1, .72, -.98), (L + .1, .72, -.98), (L + .1, .16, -.55)], .018, 'grua', on, rodo=.1, n=10); en(None)

def penjada(z, on):
    """Una mànega plegada, penjada d'un suport de la paret dels vestidors."""
    x = 89.72; caixa((89.8, 1.72, z), (.1, .1, .5), 'costella_n', on, bis=.015)
    for s in (-.16, .16): tubx([(89.8, 1.72, z + s), (89.5, 1.72, z + s), (89.5, 1.82, z + s)], .018, 'ferro', on, rodo=.04, n=10)
    for k in range(4):
        r, d = .42 + .012 * (k % 2), .065 * k; c = [(x - d, 1.34 + (r * 1.12 if math.sin(a) < 0 else r) * math.sin(a), z + r * .8 * math.cos(a)) for a in [math.tau * i / 28 for i in range(29)]]; tubx(c, .042, 'mànega_r', on, rodo=0, n=12)
    tubx([(x - .1, .95, z + .25), (x - .13, .62, z + .31)], .042, 'mànega_r', on, rodo=0, n=12); rev((x - .13, .46, z + .315), [(0, 0), (.06, 0), (.06, .12), (.05, .17), (0, .17)], 'alumini', on, 'y', 20)

def moll(on):
    q = corba(MX0, MX1, MH, (2.6, 1.7), (2.6, 1.7)); estira(q, 0, MZ, True, on, MH)
    for z in (.1, 4.72, 6.38, 9.62, 11.28, 14.52, 15.9): costella(q, z, True, on)
    for z in PORTES[1:]: porta_buida(z, on)
    for z in ULLS: ull_de_bou(z, on)
    # la nostra mànega travessa la paret, passa per sota la finestreta i s'endolla a la canonada que passa per sota els comptadors
    racord(PORTES[0], on); tubx([(80.28, .42, 2.), (80.62, .42, 2.), (80.62, .25, 1.5), (80.62, .25, .26), (82.55, .25, .26)], .105, 'goma', on, rodo=.3, n=20); rev((82.4, .25, .26), [(0, 0), (.125, 0), (.125, .2), (.15, .21), (.15, .3), (0, .3)], 'alumini', on, 'x', 28)
    canonada([(82.7, .25, .26), (89.4, .25, .26), (89.4, .25, -.1)], .11, on, brides=(((82.8, .25, .26), 'x'), ((86.2, .25, .26), 'x'), ((89.1, .25, .26), 'x')))
    for i in range(6): x = 83.45 + i * 1.1; canonada([(x, .3, .26), (x, .62, .26), (x, .78, .12), (x, .95, .12)], .035, on, 'canonada_b', rodo=.06); rev((x, .33, .26), [(.06, 0), (.06, .03), (.035, .05), (.035, .06)], 'canonada_b', on, 'y', 20)
    # el col·lector, arran de la corba, amb un baixant per a cada porta
    canonada([(80.62, 3.42, .0), (80.62, 3.42, MZ)], .13, on, brides=[((80.62, 3.42, z), 'z') for z in (1.2, 5.55, 10.45, 15.2)])
    for z in PORTES: w = z - 1.58; canonada([(80.62, 3.36, w), (80.62, 3.1, w), (80.3, 2.8, w), (80.3, .42, w), (80.3, .42, z - 1.2)], .05, on, 'canonada_b', rodo=.1); rev((80.3, 1.12, w), [(.05, 0), (.085, 0), (.085, .16), (.05, .16)], 'canonada', on, 'y', 20)
    for z in (2.6, 7.2, 12.1): tubx([(80.62, 3.55, z), (80.62, 3.95, z)], .014, 'ferro', on, rodo=0, n=8); anell((80.62, 3.42, z), .13, .15, .05, 'ferro', on, 'z', 24)
    # el terra: la ratlla d'avís davant de cada porta i el carril, que porta als vestidors
    for z in PORTES: Sa.franja(80.25, 80.6, .003, z - 1.25, z + 1.25, 'nimbus')
    for z in range(6): b(83.1, .001, 4.6 + z * 1.85, .1, .004, 1.1, 'grua', bisell=0, on=on)
    for x in range(3): b(84.2 + x * 1.9, .001, 3.2, 1.1, .004, .1, 'grua', bisell=0, on=on)
    rotlle(on); penjada(7.3, on); penjada(8.75, on)
    b(85, 0, .03, 9.6, .1, .03, 'ferro', bisell=.003, on=on); b(85, 0, MZ - .03, 9.6, .1, .03, 'ferro', bisell=.003, on=on); b(MX1 - .015, 0, (4.4 + MZ) / 2, .03, .1, MZ - 4.5, 'ferro', bisell=.003, on=on)
    # un banc contra la paret del final, per esperar
    for s in (-1, 1): caixa((86.6 + s * .8, .21, 15.6), (.06, .42, .36), 'costella_n', on, bis=.01)
    caixa((86.6, .44, 15.6), (2.1, .05, .42), 'canonada_b', on, bis=.02)


# ─── Els comptadors ───
def comptadors(on):
    """(2134) L'aigua que es compta: les canonades baixen del sostre, passen per la purga i pel comptador gran i se'n van per terra."""
    X0, X1 = 122.15, 133.85; canonada([(X0, 2.66, .66), (X1, 2.66, .66)], .15, on, brides=[((x, 2.66, .66), 'x') for x in (123.6, 127.0, 131.0)]); canonada([(X0, 2.38, .34), (132., 2.38, .34), (132., 2.1, .2)], .085, on, 'canonada_b', rodo=.15, brides=[((x, 2.38, .34), 'x') for x in (126.6, 130.9)])
    for x in (128.35, 129.65): canonada([(x, 2.6, .6), (x, 2.42, .2), (x, 2.15, .17)], .07, on, rodo=.12); canonada([(x, .56, .17), (x, -.05, .17)], .07, on, brides=[((x, .12, .17), 'y')])
    canonada([(132., 1.25, .12), (132., .3, .16), (132., .3, .6), (132., -.1, .6)], .085, on, 'canonada_b', rodo=.16, brides=[((132., .8, .14), 'y')])
    for x in (122.9, 126.1, 132.9): anell((x, 2.66, .66), .15, .175, .06, 'ferro', on, 'x', 28); tubx([(x, 2.8, .66), (x, 3.18, .66)], .016, 'ferro', on, rodo=0, n=8)
    # al mig: dues canonades que surten de terra, passen per un comptador cadascuna i hi tornen
    for z, mat in ((4.3, 'canonada'), (4.78, 'canonada_b')):
        x0, x1 = (126.3, 129.5) if z < 4.5 else (126.75, 129.05); canonada([(x0, -.1, z), (x0, .46, z), (x1, .46, z), (x1, -.1, z)], .12, on, mat, brides=(((x0 + .45, .46, z), 'x'), ((x1 - .45, .46, z), 'x')), rodo=.2)
        for x in (x0, x1): rev((x, 0, z), [(.2, 0), (.2, .02), (.14, .03), (.12, .05)], 'costella_n', on, 'y', 28)
        xm = 127.9 - .25 * (z > 4.5); rev((xm - .2, .46, z), [(.12, 0), (.19, .03), (.19, .37), (.12, .4)], 'alumini', on, 'x', 32); en(T(xm, .66, z) @ R(-math.pi / 2 + .0, 'x')); rev((0, 0, -.04), [(0, 0), (.1, 0), (.1, .1), (.085, .11), (.085, .1), (0, .1)], 'alumini', on, 'z', 28); disc((0, 0, .062), .084, .004, 'paper', on, n=28)
        for k in range(9): a = math.radians(220 - k * 32); caixa((.066 * math.cos(a), .066 * math.sin(a), .065), (.004, .016, .002), 'negre', on, R(a - math.pi / 2), bis=0)
        a = math.radians(120 if z < 4.5 else 60); caixa((.025 * math.cos(a), .025 * math.sin(a), .067), (.006, .07, .002), 'negre', on, R(a - math.pi / 2), bis=0); en(None)
    for x in (127.1, 128.75): caixa((x, .17, 4.54), (.07, .34, .84), 'costella_n', on, bis=.012)
    en(T(128.72, .63, 4.3) @ R(-math.pi / 2, 'x')); roda_maniobra((0, 0, 0), .13, 'acer', on, 4); en(None)
    # arran de la paret de la càmera, les dues grosses
    for y, z, r, mat in ((.3, 5.88, .19, 'canonada'), (.72, 5.98, .13, 'canonada_b')): canonada([(X0, y, z), (X1, y, z)], r, on, mat, brides=[((x, y, z), 'x') for x in (124.0, 128.05, 132.1)])
    # la reixa de terra, al peu de la paret
    b(127.6, .001, 1.05, 9.2, .006, .34, 'ferro', bisell=0, on=on)
    for k in range(76): b(123.06 + k * .12, .004, 1.05, .05, .006, .3, 'negre', bisell=0, on=on)


def llums():
    # el moll: més alt, i més llum on hi ha la nostra porta i la finestreta; les portes buides, a mitja llum
    for z, p in ((2.4, 190), (6.6, 130), (10.8, 105), (14.6, 80)): Sa.llum(85, MH, z, 2.4, .25, p, 'nimbus')


def fes():
    on = Sa.ATLES['nimbus']; mats(); moll(on)
    for (x0, x1), r0, r1, cs, *resta in SALES.values():
        z0, z1, h = resta or (0., 6.2, H); q = corba(z0, z1, h, r0, r1); estira(q, x0, x1, False, on, h)
        for x in cs: costella(q, x, False, on)
    for x in (102, 112, 122, 134): portal(x, 2.2, 4.2, 2.4, on)
    # els dos tubs de la Kessel, sota la corba del fons (a comptadors hi ha les canonades)
    for x0, x1, y, z in ((90.15, 101.85, 2.74, .5), (112.15, 121.85, 2.96, .5)):
        tubx([(x0, y, z), (x1, y, z)], .06, 'canonada_b', on, rodo=0, n=14); tubx([(x0, y + .1, z + .17), (x1, y + .1, z + .17)], .035, 'canonada', on, rodo=0, n=12)
    comptadors(on); llums(); print('nimbus', flush=True)


VISTES = {'moll': ((88.9, 2.3, 14.6), (80.6, 1.3, 4.2), 66), 'moll2': ((81.2, 1.9, 1.3), (88.5, 1.5, 12.5), 70), 'moll3': ((86.6, 1.9, 6.4), (80.6, 1.2, 1.2), 62), 'rodona': ((97.5, 2.75, 5.85), (97, .6, 1.9), 64), 'passadisn': ((101.4, 2.1, 3.2), (106, 1., 3.2), 66), 'magatzemn': ((117.5, 2.75, 5.85), (117, .6, 1.9), 64),
          'comptadors': ((127.5, 2.75, 5.85), (127, .6, 1.9), 64), 'comptadors2': ((122.7, 1.75, 4.9), (130, 1.15, 2.3), 62)}
