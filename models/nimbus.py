"""
Nimbus per fora (src/gris/nimbus/): tot el que es veu volant amb el vestit. La roda fa cent metres i no cap en una textura: es fa amb peces que es
repeteixen (el joc les posa on toca, src/gris/nimbus/acabat.ts), i cada peça de tub és un quart de volta.

    blender -b -P models/nimbus.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/nimbus.py                                   public/nimbus

Els tubs van al llarg de +x, i el quart va de +y (a = 0) a +z (a = 90°). Per sobre de la pintura grisa de la Kessel, gastada, hi surt la d'abans, crema i blava:
la de l'estació meteorològica. La Cantimplora i la Draga són les de Vesper (vesper/models/*.glb), amb els materials i el detall d'aquí.
Atles: diposit (el dipòsit), roda (la resta de l'estructura), fora (les peces que es toquen o es miren de prop), cantimplora, gel, persona (el vestit
de la Vet i el que pinta) i draga.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, lletra, loft, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import planxa, rebló, fulla, contorn, cou_oclusio, reixa, _rodo, T

C.LLEU = True
PI, TAU = math.pi, math.tau
VESPER = os.path.join(C.AQUI, '..', '..', 'vesper', 'models')
ATLES = {k: {} for k in ('diposit', 'roda', 'fora', 'cantimplora', 'gel', 'persona', 'draga')}
MIDES = {'diposit': 3072, 'roda': 3072, 'fora': 3072, 'cantimplora': 3072, 'gel': 1024, 'persona': 1536, 'draga': 1024}


def tubx(punts, r, mat, on, rodo=.06, n=14):
    """Com el de peces_cisterna, amb els costats que calen i prou: aquí n'hi ha milers."""
    P_ = [ESPAI[0] @ V(p) for p in punts]; pts = [P_[0]]; k_ = 3 if rodo > .025 else 1
    for A, B, D in zip(P_, P_[1:], P_[2:]):
        a, c = A - B, D - B; ra = min(rodo, a.length / 2, c.length / 2); p0, p1 = B + a.normalized() * ra, B + c.normalized() * ra
        pts += [p0.lerp(B, t).lerp(B.lerp(p1, t), t) for t in [k / k_ for k in range(k_ + 1)]] if k_ > 1 else [B]
    pts.append(P_[-1]); n = 6 if r < .03 else 8 if r < .07 else min(n, 12); bm = bmesh.new(); f = []; u = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = (u - t * u.dot(t)).normalized() if u and (u - t * u.dot(t)).length > 1e-3 else t.orthogonal().normalized(); w = t.cross(u)
        f.append([bm.verts.new(p + (u * math.cos(TAU * k / n) + w * math.sin(TAU * k / n)) * r) for k in range(n)])
    for A, B in zip(f, f[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(f[0][::-1]); bm.faces.new(f[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); return obj('tub', bm, mat, True, on)


def peca(atles, nom): ATLES[atles][nom] = []; return ATLES[atles][nom]


# ─── Materials ───────────────────────────────────────────────────────────────

def mats():
    def pintat(nom, a, b_, sota, rov, gasta, q=.5, rug=.55, junta=None, pas=(2.9, .884), brut=.6, reblo=.09, gr=.004, met=0.):
        """La pintura, la d'abans (`sota`) i el rovell. junta: 'tub' (planxes al voltant de l'eix x), 'pla' (en x i y) o res."""
        g = G(nom); n1, n2, n3 = g.soroll(.55, 7), g.soroll(3.2, 9, .7), g.soroll(14, 5, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        x, y, z = Z.loc(g); alt = g.op('MULTIPLY', n2, .25)                               # (Blender: x al llarg, y = -z del joc, z amunt)
        regal = g.op('MULTIPLY', g.rampa(g.soroll(1.1, 6, .65, estira=(6, 6, .5)), .52, .74), .35); col = g.mes(regal, col, '#5a564e')
        v = g.vora(.03)
        salta = g.rampa(g.op('ADD', g.op('ADD', n2, g.op('MULTIPLY', v, .16)), g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), .3)), .61, .63)
        col = g.mes(g.op('MULTIPLY', salta, .92), col, sota)
        fons = g.rampa(g.op('ADD', g.op('ADD', n2, g.op('MULTIPLY', v, .15)), g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), .3)), .675, .70); col = g.mes(g.op('MULTIPLY', fons, q * 1.6), col, rov)
        alt = g.op('SUBTRACT', alt, g.op('MULTIPLY', salta, .22))
        if junta:
            fr = lambda w, p, d=0.: g.op('MULTIPLY', g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', w, 100 * p + d), p)), .5))), p)
            if junta == 'nau': x, w = y, g.op('MULTIPLY', g.op('ARCTAN2', x, z), 6.6)      # (el buc de Vesper va al llarg de z)
            elif junta == 'tub': w = g.op('MULTIPLY', g.op('ARCTAN2', g.op('MULTIPLY', y, -1.), z), 4.5)
            else: w = z
            jx, jw = fr(x, pas[0]), fr(w, pas[1]); j = g.op('MINIMUM', jx, jw); ju = g.rampa(j, .012, .004)
            def punts(d, llarg):
                e = fr(llarg, reblo, reblo / 2); return g.rampa(g.op('SQRT', g.op('ADD', g.op('POWER', g.op('SUBTRACT', d, .045), 2.), g.op('POWER', e, 2.))), .014, .008)
            re = g.op('MULTIPLY', g.op('MAXIMUM', punts(jx, w), punts(jw, x)), g.op('SUBTRACT', 1., ju))
            # cada planxa, d'un to una mica diferent, i brutícia que surt de les juntes
            id_ = g.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); cx = g.n('ShaderNodeCombineXYZ'); g.l(g.op('FLOOR', g.op('DIVIDE', g.op('ADD', x, 100 * pas[0]), pas[0])), cx.inputs[0]); g.l(g.op('FLOOR', g.op('DIVIDE', g.op('ADD', w, 100 * pas[1]), pas[1])), cx.inputs[1]); g.l(cx.outputs[0], id_.inputs[0])
            col = g.mes(g.op('MULTIPLY', id_.outputs[0], .22), col, '#5f6468', 'MULTIPLY')
            col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', j, g.op('MULTIPLY', n3, .16)), .19, .05), .5), col, '#4b463e')
            col = g.mes(g.op('MULTIPLY', ju, .85), col, '#1f1d1a'); col = g.mes(g.op('MULTIPLY', re, .25), col, '#a7a298')
            alt = g.op('ADD', g.op('MULTIPLY', alt, .3), g.op('SUBTRACT', g.op('ADD', .5, g.op('MULTIPLY', re, .5)), ju)); gr = .009
        M[nom] = g.fi(col, rug, alt, gr, met, gasta=gasta, quantgasta=.6, pols=0, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, brut=.6, gasta=None, gr=.0008): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gr, met, pols=0, brut=brut, gasta=gasta, quantgasta=.8)
    K = dict(sota='#c9bb98', rov='#6b4028', gasta='#a9a9a4')
    pintat('buc', '#868c90', '#979c9e', junta='tub', **K); pintat('planxes', '#8b9194', '#9ca0a1', junta='pla', pas=(1.93, 1.5), **K); pintat('llis', '#80868a', '#92979a', **K)
    pintat('fosc', '#565c61', '#676c70', sota='#8f8a7c', rov='#5a3524', gasta='#94948f'); pintat('blau', '#6f8794', '#7f97a2', sota='#c9bb98', rov='#6b4028', gasta='#a9a9a4', q=.7)
    pintat('groc', '#b8862a', '#c99a3a', sota='#8d8a80', rov='#5a3524', gasta='#a2a29c', q=.5, rug=.5); pintat('taronja', '#c2571f', '#d1672c', sota='#8d8a80', rov='#5a3524', gasta='#b0aea6', q=.4, rug=.45)
    pintat('oliva', '#47592f', '#55683a', sota='#8b9068', rov='#6b4028', gasta='#9a9a8a', junta='nau', pas=(2.4, 1.73), q=.6); pintat('oliva2', '#39482a', '#445433', sota='#8b9068', rov='#6b4028', gasta='#9a9a8a')
    pintat('crema', '#cbbf9f', '#d8cdb0', sota='#8f8d86', rov='#7a4a2c', gasta='#a9a9a4', q=.6); pintat('taronja_nau', '#bb5a22', '#c96a30', sota='#8f8d86', rov='#5a3524', gasta='#a9a9a4', q=.5)
    pintat('grana', '#4a1518', '#5c1d1e', sota='#2c2022', rov='#2c1712', gasta='#7a6a66', junta='pla', pas=(14, 9), reblo=2)
    simple('ferro', '#3a3d40', '#4a4d50', .5, .2, gasta='#8a8c8d'); simple('acer', '#7d8184', '#9a9da0', .35, .35, esc=9); simple('coure', '#8a5a36', '#a06c42', .4, .4, esc=7, gasta='#c08a5c')
    simple('manxa', '#4e5152', '#626564', .85, esc=5, gr=.004); simple('goma', '#181818', '#242321', .7, esc=8); simple('negre', '#101112', '#1a1a1a', .75); simple('vidre', '#10191e', '#16232a', .06, .1, esc=2, brut=.2); simple('blanc', '#d8d3c5', '#e6e1d4', .5)
    simple('pou', '#0c0d0e', '#141516', .85); simple('galva', '#74787b', '#8b8f92', .45, .25, esc=9, gasta='#b0b2b2'); simple('fusta', '#7b5532', '#94683f', .65, esc=5, gr=.002); simple('vermell', '#9a2a20', '#b0382a', .35, esc=5); simple('soldat', '#6a6258', '#8a8074', .45, .3, esc=30, gr=.004)
    g = G('lona'); n = g.soroll(2, 6); w = g.op('MULTIPLY', g.op('SINE', g.op('MULTIPLY', Z.loc(g)[0], 420.)), .5); c = g.mes(g.rampa(n, .3, .7), '#a18a62', '#b79f74'); c = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(.9, 7, .7), .55, .72), .6), c, '#6e5d42')
    M['lona'] = g.fi(c, .92, g.op('ADD', g.soroll(60, 5, .7), g.op('MULTIPLY', w, .15)), .003, 0, pols=0, brut=.8)
    g = G('manta'); x, y, z = Z.loc(g); q1 = g.op('ABSOLUTE', g.op('SINE', g.op('MULTIPLY', x, 7.))); q2 = g.op('ABSOLUTE', g.op('SINE', g.op('MULTIPLY', g.op('ARCTAN2', g.op('MULTIPLY', y, -1.), z), 31.5))); q = g.op('POWER', g.op('MULTIPLY', q1, q2), .35)
    c = g.mes(g.rampa(g.soroll(1.5, 7), .3, .7), '#a39f93', '#b9b4a6'); c = g.mes(g.op('MULTIPLY', g.rampa(q, .5, .15), .55), c, '#5b564c'); M['manta'] = g.fi(c, .8, g.op('ADD', q, g.op('MULTIPLY', g.soroll(12, 6), .3)), .03, 0, pols=0, brut=.6)
    g = G('gel'); n = g.soroll(1.4, 8, .65); c = g.mes(g.rampa(n, .32, .68), '#a9cfdc', '#e4f2f5'); c = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(5, 9, .75), .55, .7), .5), c, '#f4fafb'); M['gel'] = g.fi(c, g.rampa(n, .3, .7, .12, .5), g.op('ADD', g.soroll(3.5, 8, .6), g.op('MULTIPLY', g.soroll(22, 5), .15)), .02, 0, pols=0, brut=0)
    # el vestit: la tela grisa, la closca i els cantells
    simple('tela', '#6f7473', '#828785', .9, esc=7, gr=.002); pintat('closca', '#a3a59f', '#b4b5ae', sota='#6f7270', rov='#5a4a3c', gasta='#8a8c8a', q=.3, rug=.5, gr=.0015); simple('pany', '#4c5150', '#5e6362', .85, esc=9, gr=.002)


# ─── Ajudants ────────────────────────────────────────────────────────────────

def sector(perfil, mat, on, a0=0., a1=PI / 2, n=16, suau=True):
    """Un tros de volta al voltant de l'eix x: perfil [(x, radi)…]; a = 0 és +y i a = 90°, +z."""
    bm = bmesh.new(); f = [[bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in [a0 + (a1 - a0) * k / n for k in range(n + 1)]] for x, r in perfil]
    for A, B in zip(f, f[1:]):
        for k in range(n): bm.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
    bm.normal_update(); q = sum((fa.normal.dot(V((0, 1, 1))) for fa in bm.faces))
    if q < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB @ ESPAI[0]); return obj('s', bm, mat, suau, on)


def sobre(x, graus, r): return R(math.radians(graus) - PI / 2, 'x') @ T(x, 0, r)          # el pla tangent al tub: +z cap enfora


def cercol(x, r, w, h, on, mat='llis', claus=9):
    """Un cèrcol en T amb els cargols."""
    sector([(x - w / 2, r - .02), (x - w / 2, r + .035), (x - .04, r + .035), (x - .04, r + h), (x + .04, r + h), (x + .04, r + .035), (x + w / 2, r + .035), (x + w / 2, r - .02)], mat, on, suau=False)
    for k in range(claus):
        a = (k + .5) * 90 / claus
        for s in (-1, 1): en(sobre(x + s * w * .33, a, r + .03)); hexa((0, 0, 0), .035, .03, 'acer', on)
    en(None)


def barana(x0, x1, graus, r, on, alt=.2, passos=None):
    """La barra groga per agafar-s'hi, amb els peus soldats."""
    n = passos or max(2, round((x1 - x0) / 1.6)); en(sobre(0, graus, r)); tubx([(x0, 0, -.05), (x0, 0, alt), (x1, 0, alt), (x1, 0, -.05)], .032, 'groc', on, rodo=.09, n=8)
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        if 0 < k < n: tubx([(x, 0, -.05), (x, 0, alt)], .022, 'groc', on, rodo=.001, n=6)
        rev((x, 0, -.02), [(.075, 0), (.075, .035), (.04, .05)], 'soldat', on, 'z', 10)
    en(None)


def canonada(x0, x1, graus, r, rr, mat, on, abr=1.9):
    en(sobre(0, graus, r + rr + .07)); tubx([(x0, 0, -rr - .1), (x0, 0, 0), (x1, 0, 0), (x1, 0, -rr - .1)], rr, mat, on, rodo=rr * 2.2, n=12)
    x = x0 + .7
    while x < x1 - .4: anell((x - .04, 0, 0), rr - .004, rr + .022, .08, 'ferro', on, 'x', 14); caixa((x, 0, -rr - .03), (.08, rr * 2.6, .1), 'ferro', on, bis=.008); x += abr
    en(None)


def escotilla(x, graus, r, d, on, mat='blau'):
    en(sobre(x, graus, r)); rev((0, 0, -.12), [(d + .1, 0), (d + .1, .16), (d + .02, .2), (d + .02, .24)], 'fosc', on, 'z', 28); rev((0, 0, .08), [(d, 0), (d, .06), (d * .92, .1), (d * .5, .15), (0, .165)], mat, on, 'z', 28)
    for k in range(12): a = k * TAU / 12; hexa((math.cos(a) * (d + .055), math.sin(a) * (d + .055), .06), .028, .035, 'acer', on)
    anell((0, 0, .3), d * .42, d * .42 + .04, .04, 'groc', on, 'z', 24); rev((0, 0, .1), [(.05, 0), (.05, .22), (.07, .23), (0, .25)], 'acer', on, 'z', 10)
    for k in range(3): a = k * TAU / 3; tubx([(0, 0, .31), (math.cos(a) * d * .44, math.sin(a) * d * .44, .32)], .016, 'groc', on, rodo=.001, n=6)
    caixa((d + .1, 0, .1), (.2, .24, .12), 'fosc', on, bis=.02); en(None)


def pedac(x, graus, r, w, h, on, mat='llis', gir=0.):
    en(sobre(x, graus, r) @ R(gir)); planxa(-w / 2, w / 2, -h / 2, h / 2, mat, on, -.01, .045, .006)
    for k in range(6):
        for s in (-1, 1): rebló((k + .5) / 6 * w - w / 2, s * (h / 2 - .05), .033, on, 'acer', .018)
    en(None)


# ─── L'estructura ────────────────────────────────────────────────────────────

def diposit():
    on = peca('diposit', 'diposit'); r = 4.5
    p = [(-11.6, 3.05), (-11.45, 3.2), (-11.3, 3.6), (-10.95, 4.12), (-10.5, 4.4), (-10., 4.5)]
    sector([*p, *[(x, r) for x in (-6, -2, 2, 6)], *[(-x, y) for x, y in p[::-1]]], 'buc', on, n=20)
    for x in (-9.75, -4.9, 0, 4.9, 9.75): cercol(x, r, .42, .2, on)
    for g in (21, 69):                                                  # els llargueros, de cèrcol a cèrcol
        for x0, x1 in ((-9.5, -5.15), (-4.65, -.25), (.25, 4.65), (5.15, 9.5)): en(sobre(0, g, r)); caixa(((x0 + x1) / 2, 0, .045), (x1 - x0, .16, .12), 'llis', on, bis=.015); en(None)
    barana(-9.2, 9.2, 45, r, on, .26)
    canonada(-10.2, 10.2, 81, r, .1, 'coure', on); canonada(-10.2, 3.2, 86.5, r, .065, 'ferro', on)
    en(sobre(3.6, 85, r)); caixa((0, 0, .2), (.9, .55, .45), 'blau', on, bis=.03); fulla(0, 0, .74, .42, .05, .425, .02, 'fosc', on); tubx([(.5, .05, .2), (.9, .05, .2), (.9, .05, -.1)], .04, 'ferro', on, rodo=.08, n=8); en(None)
    escotilla(-7.3, 26, r, .5, on)
    # una zona amb la manta tèrmica, lligada amb cintes
    sector([(5.3, r + .01), (5.32, r + .07), (9.3, r + .07), (9.32, r + .01)], 'manta', on, math.radians(3), math.radians(38), 10)
    for x in (6.2, 7.3, 8.4): sector([(x - .04, r + .068), (x - .035, r + .085), (x + .035, r + .085), (x + .04, r + .068)], 'pany', on, math.radians(2), math.radians(39), 10, False)
    pedac(-2.4, 58, r, 1.3, .8, on, 'blau', .05); pedac(2.2, 12, r, .9, 1.1, on); pedac(-6.4, 72, r, .8, .55, on, 'fosc', -.08)
    en(sobre(1.6, 33, r)); rev((0, 0, -.05), [(.16, 0), (.16, .1), (.1, .13), (.1, .32), (.15, .34), (.15, .4), (0, .42)], 'ferro', on, 'z', 14); caixa((.28, 0, .06), (.2, .1, .12), 'ferro', on, bis=.01); en(None)      # un respirador


def roda():
    # la unió entre dos dipòsits: la manxa, les brides i els cables de reforç
    on = peca('roda', 'unio'); p = []
    for k in range(9): x = -1.75 + k * .4375; p += [(x - .1, 2.98), (x + .02, 3.13), (x + .12, 3.13)]
    sector([(-2.6, 3.1), (-1.95, 3.1), *p, (1.95, 3.1), (2.6, 3.1)], 'manxa', on, n=14)
    for x in (-2.2, 2.2): cercol(x, 3.12, .4, .22, on, 'fosc', 7)
    for g in (15, 45, 75):
        en(sobre(0, g, 3.35)); tubx([(-2.2, 0, 0), (2.2, 0, 0)], .05, 'acer', on, rodo=.001, n=8)
        for s in (-1, 1): caixa((s * 2.2, 0, -.04), (.26, .2, .2), 'ferro', on, bis=.03); hexa((s * 1.95, 0, 0), .09, .1, 'acer', on, 'x')
        en(None)
    en(sobre(0, 60, 3.1)); tubx([(-2.5, 0, .12), (-1.3, .12, .3), (0, .0, .22), (1.3, -.14, .34), (2.5, 0, .12)], .055, 'goma', on, rodo=.5, n=8); en(None)
    # un tros de braç
    on = peca('roda', 'brac'); sector([(0, 2.4), (3.25, 2.4), (6.5, 2.4)], 'buc', on, n=12); cercol(.22, 2.4, .4, .16, on, 'llis', 6); cercol(6.28, 2.4, .4, .16, on, 'llis', 6); cercol(3.25, 2.4, .3, .1, on, 'llis', 5)
    barana(.6, 5.9, 45, 2.4, on, .24); canonada(.5, 6., 74, 2.4, .08, 'ferro', on)
    en(sobre(0, 14, 2.4)); caixa((3.25, 0, .04), (5.6, .14, .1), 'llis', on, bis=.015); en(None); pedac(4.7, 28, 2.4, .8, .5, on, 'blau')
    # el quart de l'eix (l'eix, amunt: +x)
    on = peca('roda', 'eix'); sector([(-10, 4.4), (-9.8, 5), (-8.2, 5), (-8, 5.2), (-8, 7.4), (-7.6, 8), (6.3, 8), (6.9, 7.5), (7, 7), (7.05, 4), (7.15, 1.6), (7.15, .2)], 'buc', on, n=22)
    for x in (-6.9, -3.6, 3.6, 5.6): cercol(x, 8, .4, .18, on, 'llis', 14)
    en(sobre(0, 45, 7.7)); rev((0, 0, 0), [(3.1, 0), (3.1, .62), (2.75, .66), (2.75, .9), (2.45, .92)], 'fosc', on, 'z', 40, False, False)
    for k in range(20): a = k * TAU / 20; hexa((2.92 * math.cos(a), 2.92 * math.sin(a), .64), .05, .05, 'acer', on)
    en(None)
    for g in (6, 84):                                                   # els radiadors, amb les aletes
        en(sobre(0, g, 8)); planxa(-2.9, 2.9, -.55, .55, 'fosc', on, .06, .05, .01)
        for k in range(24): caixa((-2.7 + k * .235, 0, .2), (.03, 1.0, .22), 'llis', on, bis=0)
        en(None)
    barana(-6.4, 5.2, 20, 8, on, .26); barana(-6.4, 5.2, 70, 8, on, .26)
    for a in (22, 67): b_ = math.radians(a); tubx([(7.12, 2 * math.cos(b_), 2 * math.sin(b_)), (7.12, 6.6 * math.cos(b_), 6.6 * math.sin(b_))], .1, 'llis', on, rodo=.001, n=8)
    for a, rr in ((45, 4.4), (12, 5.4)): b_ = math.radians(a); c = (7.06, rr * math.cos(b_), rr * math.sin(b_)); rev(c, [(.75, 0), (.75, .5), (.6, .7), (0, .75)], 'blau', on, 'x', 24); anell((7.1, c[1], c[2]), .76, .95, .06, 'fosc', on, 'x', 24)
    # el pal, de gelosia, i el penell soldat
    on = peca('roda', 'pal'); q = [(.42 * math.cos(a), .42 * math.sin(a)) for a in (PI / 2, PI / 2 + TAU / 3, PI / 2 + 2 * TAU / 3)]
    for x, z in q: tubx([(x, 0, z), (x, 4.5, z)], .045, 'llis', on, rodo=.001, n=8)
    for i in range(3):
        (x0, z0), (x1, z1) = q[i], q[(i + 1) % 3]
        for k in range(5): y0, y1 = k * .9, (k + 1) * .9; a, b_ = ((x0, y0, z0), (x1, y1, z1)) if k % 2 else ((x1, y0, z1), (x0, y1, z0)); tubx([a, b_], .022, 'llis', on, rodo=.001, n=6); tubx([(x0, y0, z0), (x1, y0, z1)], .022, 'llis', on, rodo=.001, n=6)
    tubx([(0, 0, .1), (0, 4.5, .1)], .02, 'goma', on, rodo=.001, n=6)
    on = peca('roda', 'penell'); rev((0, -.2, 0), [(.55, 0), (.55, .1), (.2, .16), (.12, .5), (.08, 3.4), (0, 3.45)], 'llis', on, 'y', 16)
    for i, (n, d) in enumerate((('N', (0, -1)), ('E', (1, 0)), ('S', (0, 1)), ('O', (-1, 0)))):
        tubx([(0, 1.1, 0), (d[0] * 1.1, 1.1, d[1] * 1.1)], .035, 'coure', on, rodo=.001, n=8)
        for gir in (0, PI): en(T(d[0] * 1.35, 1.1, d[1] * 1.35) @ R(gir, 'y')); lletra(n, (0, 0, .012), .55, 'coure', on); en(None)
    # la fletxa i, a la cua, un núvol de tres gotes; tot soldat perquè no giri
    tubx([(-2.4, 2.2, 0), (2.3, 2.2, 0)], .05, 'coure', on, rodo=.001, n=10); bm = bmesh.new()
    def placa(pts, g_=.05):
        bm = bmesh.new(); A, B = [[bm.verts.new((x, y, s * g_ / 2)) for x, y in pts] for s in (-1, 1)]; bm.faces.new(A[::-1]); bm.faces.new(B)
        for k in range(len(pts)): bm.faces.new((A[k], A[(k + 1) % len(pts)], B[(k + 1) % len(pts)], B[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('pl', bm, 'coure', on=on)
    placa([(2.2, 1.85), (3.1, 2.2), (2.2, 2.55), (2.35, 2.2)])
    nuv = []
    for cx, cy, rr, a0, a1 in ((-2.75, 2.2, .34, 270, 110), (-2.45, 2.55, .42, 170, 50), (-1.9, 2.5, .36, 120, 20), (-1.55, 2.2, .32, 60, -90)): nuv += [(cx + rr * math.cos(math.radians(a0 + (a1 - a0) * k / 8)), cy + rr * math.sin(math.radians(a0 + (a1 - a0) * k / 8))) for k in range(9)]
    placa(nuv)
    for x in (-2.6, -2.15, -1.7): placa([(x, 1.75), (x + .09, 1.5), (x + .06, 1.38), (x, 1.34), (x - .06, 1.38), (x - .09, 1.5)])
    for a in range(5): b_ = a * TAU / 5; rev((.09 * math.cos(b_), 2.13, .09 * math.sin(b_)), [(.05, 0), (.075, .06), (.04, .13)], 'soldat', on, 'y', 7)
    for a in (.4, .4 + TAU / 3, .4 + 2 * TAU / 3): tubx([(0, 3.05, 0), (.62 * math.cos(a), 3.05, .62 * math.sin(a))], .022, 'acer', on, rodo=.001, n=6); rev((.62 * math.cos(a) + .1 * math.sin(a), 3.05, .62 * math.sin(a) - .1 * math.cos(a)), [(0, 0), (.1, .04), (.15, .14), (.14, .14), (.09, .05), (0, .015)], 'acer', on, (-math.sin(a), 0, math.cos(a)), 14, False, False)


def sales():
    """Els trams de sales: la secció és un quadrat de 9 m; una cara de 5,8 m d'ample, en dues variants, que es gira quatre cops."""
    for nom, b_ in (('cara', False), ('cara_b', True)):
        on = peca('roda', nom); en(T(0, 0, 4.42)); planxa(-2.9, 2.9, -4.05, 4.05, 'planxes', on, 0, .08, .002); en(None)
        # el cantell arrodonit (mig aquí, mig a la cara del costat, que és la mateixa girada)
        bm = bmesh.new(); n = 8; f = [[bm.verts.new((x, 4.05 + .45 * math.sin(a), 4.05 + .45 * math.cos(a))) for a in [k / n * PI / 2 for k in range(n + 1)]] for x in (-2.9, 2.9)]
        for k in range(n): bm.faces.new((f[0][k], f[1][k], f[1][k + 1], f[0][k + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
        bm.faces.ensure_lookup_table()
        if bm.faces[0].normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.transform(GB); obj('k', bm, 'llis', True, on)
        en(T(0, 0, 4.5))
        for x in (-2.78, 2.78): planxa(x - .12, x + .12, -4.05, 4.05, 'llis', on, 0, .11, .02); [hexa((x, -3.8 + k * .63, .11), .035, .03, 'acer', on) for k in range(13)]
        for y in (-1.5, 1.5, 4.0, -4.0): planxa(-2.66, 2.66, y - .07, y + .07, 'llis', on, 0, .07, .015)
        if not b_:
            fulla(-1.3, 2.75, 2.1, 1.8, .2, 0, .06, 'blau', on, .02); [hexa((-1.3 + x, 2.75 + y, .05), .03, .03, 'acer', on) for x, y in _rodo(1.9, 1.6, .15, 3)]
            for k in range(3): caixa((1.3, -3.4 + k * .75, .11), (1.7, .5, .2), 'fosc', on, bis=.04)
        else:
            en(T(0, 0, 4.61)); reixa(-2.0, -.2, 2.0, 3.5, .1, on, 9, False); en(T(0, 0, 4.5)); fulla(1.35, -2.75, 1.5, 1.9, .16, 0, .09, 'fosc', on, .02)
            for y in (-3.3, -2.2): caixa((.65, y, .1), (.12, .3, .1), 'ferro', on, bis=.02)
            caixa((1.35, -2.75, .13), (.5, .08, .06), 'groc', on, bis=.02)
        tubx([(-2.9, -.95, .16), (2.9, -.95, .16)], .075, 'coure', on, rodo=.001, n=10); tubx([(-2.9, -1.2, .13), (2.9, -1.2, .13)], .045, 'ferro', on, rodo=.001, n=8)
        for x in (-1.9, 0, 1.9): caixa((x, -1.07, .1), (.08, .5, .2), 'ferro', on, bis=.015)
        tubx([(-2.5, 1.05, -.02), (-2.5, 1.05, .26), (2.5, 1.05, .26), (2.5, 1.05, -.02)], .032, 'groc', on, rodo=.09, n=8)
        for x in (-2.5, -.83, .83, 2.5): rev((x, 1.05, .0), [(.075, 0), (.075, .03), (.03, .05)], 'soldat', on, 'z', 10); tubx([(x, 1.05, 0), (x, 1.05, .26)], .022, 'groc', on, rodo=.001, n=6)
        en(None)
    # la tapa de l'extrem (cap a +x): un quart, amb el forat de la unió
    on = peca('roda', 'tapa'); bm = bmesh.new(); n = 14; I, O = [], []
    for k in range(n + 1):
        a = k / n * PI / 2; c, s = math.cos(a), math.sin(a); e = 4.48 / max(c, s); I.append(bm.verts.new((0, 3.05 * c, 3.05 * s)));
        y, z = e * c, e * s
        if y > 4.05 and z > 4.05: d = V((y - 4.05, z - 4.05)).normalized() * .45; y, z = 4.05 + d.x, 4.05 + d.y
        O.append(bm.verts.new((0, y, z)))
    for k in range(n): bm.faces.new((I[k], O[k], O[k + 1], I[k + 1]))
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.x < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB); obj('tp', bm, 'llis', on=on); sector([(-.02, 3.6), (.16, 3.6), (.2, 3.5), (.2, 3.05)], 'fosc', on, n=14)
    for k in range(8): a = (k + .5) / 8 * PI / 2; hexa((.18, 3.32 * math.cos(a), 3.32 * math.sin(a)), .05, .05, 'acer', on, 'x')


# ─── Les peces que es toquen o es miren de prop ──────────────────────────────

def fora():
    # la porta de fora (+z enfora; l'origen, al mig, a la cara de la paret)
    on = peca('fora', 'porta_fora'); fulla(0, 0, 3.5, 3.9, .5, -.7, .9, 'llis', on, .06); fulla(0, 0, 2.6, 3.1, .4, .19, .14, 'fosc', on, .04); contorn(0, 0, 2.26, 2.76, .3, .34, .05, 'goma', on); fulla(0, 0, 2.2, 2.7, .28, .3, .12, 'blau', on, .03)
    for a, b_ in _rodo(2.43, 2.93, .35, 4): hexa((a, b_, .33), .04, .035, 'acer', on)
    for y in (-.75, .75): caixa((-1.05, y, .42), (.55, .22, .1), 'ferro', on, bis=.02); tubx([(-1.25, y - .2, .42), (-1.25, y + .2, .42)], .07, 'ferro', on, rodo=.001, n=12); planxa(-.75, .85, y - .06, y + .06, 'llis', on, .41, .05, .012)
    anell((0, .85, .42), .28, .4, .06, 'acer', on, 'z', 32); disc((0, .85, .4), .3, .03, 'vidre', on, 'z', 32)      # l'ull de bou
    rev((.35, -.1, .4), [(.12, 0), (.12, .1), (.05, .12), (.05, .26), (0, .27)], 'ferro', on, 'z', 16); anell((.35, -.1, .6), .3, .345, .045, 'taronja', on, 'z', 28); [tubx([(.35, -.1, .62), (.35 + .32 * math.cos(a), -.1 + .32 * math.sin(a), .62)], .018, 'taronja', on, rodo=.001, n=6) for a in (PI / 2, PI / 2 + TAU / 3, PI / 2 + 2 * TAU / 3)]
    for s in (-1, 1): tubx([(s * 1.5, -1.3, .15), (s * 1.5, -1.3, .48), (s * 1.5, 1.3, .48), (s * 1.5, 1.3, .15)], .038, 'groc', on, rodo=.1, n=10); [rev((s * 1.5, y, .19), [(.09, 0), (.09, .03), (.04, .05)], 'soldat', on, 'z', 12) for y in (-1.3, 1.3)]
    caixa((0, -1.72, .45), (1.7, .05, .55), 'ferro', on, bis=.01); [caixa((-.75 + k * .1, -1.69, .45), (.03, .03, .5), 'acer', on, bis=0) for k in range(16)]
    caixa((0, 1.72, .32), (1.5, .3, .34), 'fosc', on, bis=.05); planxa(-1.0, 1.0, -1.42, -1.24, 'groc', on, .41, .008, .002)
    lletra('A FORA NO HI HA PERSONAL.', (0, -.52, .4225), .115, 'blanc', on); lletra('SI ÉS PERSONAL, ENTRI.', (0, -.68, .4225), .115, 'blanc', on)
    on = peca('fora', 'llum_porta'); en(T(0, 1.72, .49)); fulla(0, 0, 1.2, .16, .07, 0, .05, 'blanc', on, .02); en(None)
    # la finestra i el vidre (que fa llum)
    on = peca('fora', 'finestra'); fulla(0, 0, 2.3, 1.6, .38, 0, .13, 'llis', on, .03); contorn(0, 0, 1.86, 1.16, .26, .14, .045, 'goma', on); [hexa((a, b_, .12), .032, .03, 'acer', on) for a, b_ in _rodo(2.12, 1.42, .32, 4)]; caixa((0, .86, .16), (2.1, .06, .34), 'fosc', on, bis=.015)
    on = peca('fora', 'vidre'); fulla(0, 0, 1.84, 1.14, .25, .125, .02, 'blanc', on, .004)
    # la boca de la 6, al sostre (+y amunt)
    on = peca('fora', 'boca')
    for s in (-1, 1): caixa((0, .42, s * 1.95), (4.5, .95, .55), 'llis', on, bis=.05); caixa((s * 1.95, .42, 0), (.55, .95, 3.4), 'llis', on, bis=.05); caixa((0, .905, s * 1.95), (4.3, .03, .4), 'groc', on, bis=.008); caixa((s * 1.95, .905, 0), (.4, .03, 3.5), 'groc', on, bis=.008)
    for k in range(9):
        for s in (-1, 1): en(T(-1.95 + k * .49, .924, s * 1.95) @ R(.7, 'y')); caixa((0, 0, 0), (.13, .006, .5), 'negre', on, bis=0); en(T(s * 1.95, .9245, -1.6 + k * .4) @ R(.7, 'y')); caixa((0, 0, 0), (.5, .006, .13), 'negre', on, bis=0); en(None)
    caixa((0, .02, 0), (3.5, .04, 3.5), 'negre', on, bis=0)
    for a in range(4):                                                  # l'embut de dins
        en(R(a * PI / 2, 'y') @ T(0, .4, 1.25) @ R(-.75, 'x')); planxa(-1.65, 1.65, -.5, .55, 'acer', on, 0, .03); en(None)
    rev((0, .05, 0), [(.95, 0), (.95, .14), (.8, .16), (.8, .02), (0, .02)], 'ferro', on, 'y', 28)
    for s in (-1, 1):                                                   # les dues fulles, obertes
        en(T(0, .85, s * 2.25) @ R(s * .5, 'x')); caixa((0, 1.0, 0), (4.0, 2.0, .14), 'blau', on, bis=.03); [caixa((x, 1.0, -s * .1), (.12, 1.8, .1), 'llis', on, bis=.02) for x in (-1.5, 0, 1.5)]; tubx([(-1.9, 0, 0), (1.9, 0, 0)], .09, 'ferro', on, rodo=.001, n=12); caixa((0, 1.8, -s * .16), (.9, .07, .16), 'groc', on, bis=.02); en(None)
        for x in (-1.7, 1.7): tubx([(x, .8, s * 2.5), (x, 1.5, s * 2.85)], .06, 'acer', on, rodo=.001, n=10); tubx([(x, .5, s * 2.4), (x, 1.05, s * 2.62)], .09, 'ferro', on, rodo=.001, n=10)
    en(T(0, .5, 2.24)); lletra('LLANÇADORA 6 · CÀRREGA', (0, 0, .012), .2, 'blanc', on); en(None)
    tubx([(2.75, -.1, 0), (2.75, 2.1, 0)], .07, 'ferro', on, rodo=.001, n=10); rev((2.75, -.05, 0), [(.22, 0), (.22, .05), (.1, .1)], 'ferro', on, 'y', 14); rev((2.75, 2.1, 0), [(.16, 0), (.16, .06)], 'ferro', on, 'y', 16)
    on = peca('fora', 'llum_boca'); rev((2.75, 2.16, 0), [(.13, 0), (.14, .18), (.1, .26), (0, .29)], 'blanc', on, 'y', 18)
    # el clima del terrat
    on = peca('fora', 'clima'); caixa((0, .75, 0), (5.2, 1.3, 2.6), 'planxes', on, bis=.08); caixa((0, .08, 0), (5.5, .16, 2.9), 'fosc', on, bis=.03)
    for x in (-1.4, 1.4):
        rev((x, 1.38, 0), [(1.0, 0), (1.0, .28), (.92, .3), (.92, .06), (0, .06)], 'llis', on, 'y', 32); rev((x, 1.45, 0), [(.2, 0), (.2, .12), (0, .16)], 'ferro', on, 'y', 16)
        for k in range(6): a = k * TAU / 6; en(T(x, 1.52, 0) @ R(a, 'y') @ T(.52, 0, 0) @ R(.5, 'x')); caixa((0, 0, 0), (.7, .02, .26), 'fosc', on, bis=.004); en(None)
        for k in range(4): anell((x, 1.66, 0), .22 + k * .2, .235 + k * .2, .015, 'acer', on, 'y', 28)
        tubx([(x - .95, 1.67, 0), (x + .95, 1.67, 0)], .015, 'acer', on, rodo=.001, n=6); tubx([(x, 1.67, -.95), (x, 1.67, .95)], .015, 'acer', on, rodo=.001, n=6)
    for s in (-1, 1):
        for k in range(12): caixa((-2.2 + k * .2, .75, s * 1.32), (.06, .8, .05), 'fosc', on, bis=0)
    tubx([(2.6, .6, .4), (3.5, .6, .4), (3.5, -.1, .4)], .22, 'manta', on, rodo=.4, n=14); tubx([(2.6, .6, -.5), (3.8, .6, -.5), (3.8, -.1, -.5)], .12, 'coure', on, rodo=.3, n=12)
    # l'antena
    on = peca('fora', 'antena'); rev((0, 0, 0), [(.5, 0), (.5, .12), (.18, .2), (.14, 1.8), (.2, 1.85), (.2, 2.05), (0, 2.1)], 'llis', on, 'y', 18); en(T(0, 2.1, 0) @ R(-.7, 'x'))
    rev((0, 0, .15), [(0, 0), (.5, .06), (1.0, .24), (1.4, .5), (1.43, .5), (1.02, .2), (.5, .02), (0, -.04)], 'crema', on, 'z', 36, False, False); [tubx([(1.2 * math.cos(a), 1.2 * math.sin(a), .55), (0, 0, 1.35)], .02, 'ferro', on, rodo=.001, n=6) for a in (PI / 2, PI / 2 + TAU / 3, PI / 2 + 2 * TAU / 3)]; rev((0, 0, 1.25), [(.12, 0), (.14, .2), (0, .24)], 'ferro', on, 'z', 14); en(None)
    # cinc metres de mànega: la lona inflada entre costelles, la corda i un pedaç
    on = peca('fora', 'manega'); bm = bmesh.new(); nx, na = 30, 40; f = []
    for i in range(nx + 1):
        x = i / nx * 5; k = abs(math.sin(PI * x / 1.25)); f.append([bm.verts.new((x, (r_ := 1.6 + .1 * k ** .6 + .025 * k * noise.noise(V((x * 2, 3 * math.cos(a), 3 * math.sin(a))))) * math.cos(a), r_ * math.sin(a))) for a in [TAU * j / na for j in range(na)]])
    for A, B in zip(f, f[1:]):
        for k in range(na): bm.faces.new((A[k], A[(k + 1) % na], B[(k + 1) % na], B[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('mg', bm, 'lona', True, on)
    for k in range(4): anell((k * 1.25 - .035, 0, 0), 1.58, 1.665, .07, 'fosc', on, 'x', 40)
    anell((-.16, 0, 0), 1.58, 1.86, .32, 'llis', on, 'x', 40); [hexa((s * .16, 1.76 * math.cos(a), 1.76 * math.sin(a)), .04, .04, 'acer', on, (s, 0, 0)) for s in (-1, 1) for a in [k * TAU / 16 for k in range(16)]]
    tubx([(5 * k / 60, 1.725 * math.cos(TAU * k / 30), 1.725 * math.sin(TAU * k / 30)) for k in range(61)], .025, 'crema', on, rodo=.02, n=6)
    for g in (40, 220): barana(.3, 4.7, g, 1.7, on, .2, 3)
    pedac(3.1, 110, 1.69, .7, .5, on, 'oliva2', .1); pedac(1.9, 300, 1.69, .5, .6, on, 'crema', -.15)
    # el mirador (+z enfora; l'origen, a terra, al mig) i la cadira soldada
    on = peca('fora', 'mirador'); caixa((0, -.06, 0), (4.0, .08, .1), 'ferro', on, bis=.01)
    for x in (-1.95, 1.95): caixa((x, -.05, 0), (.1, .16, 3.0), 'llis', on, bis=.015)
    for z in (-1.45, 1.45): caixa((0, -.05, z), (4.0, .16, .1), 'llis', on, bis=.015)
    for k in range(30): caixa((-1.85 + k * .1275, 0, 0), (.02, .05, 2.8), 'acer', on, bis=0)
    for k in range(7): caixa((0, .01, -1.2 + k * .4), (3.8, .025, .02), 'acer', on, bis=0)
    for x in (-1.9, 1.9): tubx([(x, 0, -1.4), (x, 1.0, -1.4), (x, 1.0, .9), (x, 0, 1.4)], .035, 'groc', on, rodo=.12, n=8); tubx([(x, .5, -1.4), (x, .5, 1.15)], .024, 'groc', on, rodo=.001, n=6)
    en(T(.15, .02, .15) @ R(.12, 'y'))
    for x in (-.21, .21): tubx([(x, 0, .2), (x * .92, .46, .19)], .02, 'fusta', on, rodo=.001, n=8); tubx([(x * 1.05, 0, -.24), (x * .92, .46, -.2), (x * .95, 1.0, -.29)], .02, 'fusta', on, rodo=.1, n=8); [rev((x * (1 if z > 0 else 1.05), -.01, z), [(.06, 0), (.045, .03), (.025, .05)], 'soldat', on, 'y', 8) for z in (.2, -.24)]
    caixa((0, .47, 0), (.46, .035, .45), 'fusta', on, bis=.012); fulla_y = [caixa((0, y, -.265 - (y - .7) * .1), (.38, .075, .022), 'fusta', on, bis=.008) for y in (.68, .82, .95)]
    rev((0, .485, 0), [(.19, 0), (.21, .025), (.17, .055), (0, .05)], 'blau', on, 'y', 20); [tubx([(-.19, y, .19), (.19, y, .19)], .012, 'fusta', on, rodo=.001, n=6) for y in (.16, .28)]; en(None)
    rev((.75, .03, .25), [(.045, 0), (.05, .1), (.046, .1), (.042, .01), (0, .01)], 'blanc', on, 'y', 16); tubx([(.75, .1, .2), (.72, .3, .05), (.45, .5, -.05)], .004, 'crema', on, rodo=.1, n=5)      # una tassa lligada amb un cordill
    # els seients de la 4, darrere de l'escotilla (el forat és a z = 0, d'1,06 × 1,56), i la porta oberta
    on = peca('fora', 'interior4'); w, h, d = 2.3, 2.0, 2.6
    for c, m, mt in (((0, 0, -d), (w, h, .04), 'crema'), ((-w / 2, 0, -d / 2), (.04, h, d), 'crema'), ((w / 2, 0, -d / 2), (.04, h, d), 'crema'), ((0, h / 2, -d / 2), (w, .04, d), 'fosc'), ((0, -h / 2, -d / 2), (w, .04, d), 'ferro')): caixa(c, m, mt, on, bis=0)
    for s in (-1, 1):
        for a0, a1, b0, b1 in ((-w / 2, -.53, -h / 2, h / 2), (.53, w / 2, -h / 2, h / 2)) if s < 0 else ((-.53, .53, .78, h / 2), (-.53, .53, -h / 2, -.78)): caixa(((a0 + a1) / 2, (b0 + b1) / 2, -.04), (a1 - a0, b1 - b0, .05), 'fosc', on, bis=0)
    for i, (z, y) in enumerate(((-.75, .43), (-1.35, .43), (-1.95, .3), (-2.35, .22))):
        for s in (-1, 1): caixa((s * .72, -1 + y, z), (.74, .035, .3), 'fusta', on, bis=.01); caixa((s * .72, -1 + y + .28, z - .17), (.74, .3, .025), 'fusta', on, bis=.01); [caixa((s * .72 + x, -1 + y / 2, z), (.04, y, .22), 'fusta', on, bis=.006) for x in (-.3, .3)]; planxa(s * .72 - .3, s * .72 + .3, -1 + y + .02, -1 + y + .05, 'pany', on, z + .15, .01, .002)
    caixa((0, .55, -d + .1), (1.0, .55, .14), 'ferro', on, bis=.02)
    on = peca('fora', 'pantalla4'); en(T(0, .55, -d + .172)); fulla(0, 0, .86, .42, .04, 0, .006, 'blanc', on, .002); en(None)
    on = peca('fora', 'porta4'); fulla(.46, 0, .92, 1.42, .11, 0, .05, 'crema', on, .012); contorn(.46, 0, .84, 1.34, .1, -.005, .014, 'goma', on); anell((.46, .38, .05), .13, .18, .02, 'acer', on, 'z', 28); disc((.46, .38, .045), .135, .01, 'vidre', on, 'z', 28); caixa((.78, 0, .1), (.05, .22, .04), 'taronja', on, bis=.012); [tubx([(0, y - .07, .025), (0, y + .07, .025)], .024, 'ferro', on, rodo=.001, n=12) for y in (-.5, .5)]
    on = peca('fora', 'valvula4')                                       # la que es ve a buscar: taronja
    rev((0, -.16, 0), [(.075, 0), (.075, .03), (.045, .04), (.045, .1), (.07, .12), (.075, .2), (.045, .23), (.045, .29), (.075, .3), (.075, .33), (0, .33)], 'acer', on, 'y', 22); rev((0, .0, .05), [(.035, 0), (.035, .06), (.02, .07), (.02, .12)], 'acer', on, 'z', 14); anell((0, 0, .15), .075, .1, .025, 'taronja', on, 'z', 24); [caixa((0, 0, .162), (.17, .018, .014), 'taronja', on, R(a), bis=.003) for a in (0, PI / 2)]
    # la llumeta de les retirades, i el cable (un metre, amb els fils)
    on = peca('fora', 'peu_llum'); rev((0, 0, 0), [(.2, 0), (.2, .05), (.12, .08), (.12, .2)], 'ferro', on, 'y', 18); [tubx([(.17 * math.cos(a), .06, .17 * math.sin(a)), (.17 * math.cos(a), .42, .17 * math.sin(a)), (0, .52, 0)], .012, 'ferro', on, rodo=.08, n=6) for a in (0, PI / 2, PI, 3 * PI / 2)]
    on = peca('fora', 'llum_vermell'); rev((0, .2, 0), [(.11, 0), (.12, .14), (.08, .22), (0, .25)], 'vermell', on, 'y', 18)
    on = peca('fora', 'cable'); [tubx([(k / 10, .05 * math.cos(a + k * .7), .05 * math.sin(a + k * .7)) for k in range(11)], .045, 'ferro', on, rodo=.02, n=6) for a in (0, TAU / 3, 2 * TAU / 3)]


# ─── El gel ──────────────────────────────────────────────────────────────────

def columna(on, a, b_, r0, r1, llavor, n=9, m=16):
    """Una columna que ha crescut a glopades: facetes, bonys i la punta que s'aprima."""
    a, b_ = V(a), V(b_); d = (b_ - a).normalized(); s = d.cross(V((0, .3, 1))).normalized(); u = d.cross(s); bm = bmesh.new(); f = []; L = (b_ - a).length
    for i in range(m + 1):
        t = i / m; c = a.lerp(b_, t) + (s * noise.noise(V((t * 3, llavor, 0))) + u * noise.noise(V((t * 3, llavor, 9)))) * L * .05; r = (r0 + (r1 - r0) * t) * (1 + .28 * noise.noise(V((t * 9, llavor, 4)))) * (1 if i < m else .12)
        f.append([bm.verts.new(c + (s * math.cos(q) + u * math.sin(q)) * r * (1 + .3 * noise.noise(V((math.cos(q) * 1.6, math.sin(q) * 1.6, t * 4 + llavor))))) for q in [TAU * k / n + .5 * noise.noise(V((t * 2, llavor, 2))) for k in range(n)]])
    for A, B in zip(f, f[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(f[0][::-1]); bm.faces.new(f[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); return obj('g', bm, 'gel', True, on)


def full(on, c, dir_, ample, llarg, llavor):
    """Un full de gel: prim, corbat, de cantell esquinçat."""
    d = V(dir_).normalized(); s = d.cross(V((.2, 1, .1))).normalized(); u = s.cross(d); bm = bmesh.new(); nu, nv = 9, 12; g = []
    for j in range(nv + 1):
        t = j / nv; w = ample * math.sin(PI * min(1, t * .8 + .12)) ** .7 * (1 + .35 * noise.noise(V((t * 5, llavor, 1)))); g.append([bm.verts.new(V(c) + d * (t * llarg) + s * ((i / nu - .5) * w) + u * (.3 * math.sin(t * 2.2) * ample * .5 + .12 * noise.noise(V((i * .5, t * 4, llavor))))) for i in range(nu + 1)])
    for A, B in zip(g, g[1:]):
        for i in range(nu): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.07); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); return obj('f', bm, 'gel', True, on)


def gel():
    """Quatre mates de gel que creixen cap a +y des de la closca (el joc les gira i les escala), i el bloc."""
    rnd = random.Random(41)
    for i in range(4):
        on = peca('gel', f'mata{i}'); L = (12, 9, 14, 7)[i]; w = lambda k: (rnd.random() - .5) * k
        cap = (w(3), L, w(3)); columna(on, (0, -.6, 0), cap, .75, .2, i * 7.1)
        for k in range(5):
            t = .2 + .13 * k; q = V((0, 0, 0)).lerp(V(cap), t); a = k * 2.4 + i; l = L * (.45 - .05 * k); e = q + V((math.cos(a) * l * .75, l * .6, math.sin(a) * l * .75)); columna(on, q, e, .42 - .04 * k, .07, i * 7.1 + k, 8, 12)
            if k % 2 == i % 2: full(on, q.lerp(e, .6), e - q + V((w(1), 0, w(1))), 1.7, 2.8, i + k * 3)
            for j in range(3): p = q.lerp(e, .3 + .2 * j); columna(on, p, p + V((w(2.2), .7 + rnd.random(), w(2.2))), .13, .02, k + j * 5 + i, 6, 6)
        for k in range(9): a = k * TAU / 9 + w(.5); r = .9 + rnd.random() * 1.3; columna(on, (math.cos(a) * r, -.5, math.sin(a) * r), (math.cos(a) * r * 1.35, .3 + rnd.random() * 1.6, math.sin(a) * r * 1.35), .5, .1, k + 20 + i, 8, 7)
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)      # la crosta de sota
        for v in bm.verts: k_ = 1 + .3 * noise.noise(v.co * 2 + V((i * 5, 0, 0))) + .12 * noise.noise(v.co * 6); v.co = V((v.co.x * 2.6 * k_, v.co.y * .55 * k_ - .25, v.co.z * 2.6 * k_))
        bm.transform(GB); obj('cr', bm, 'gel', True, on)
    on = peca('gel', 'bloc'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * 1.7, v.co.y * .9, v.co.z * .85))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.12, segments=1, affect='EDGES'); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
    for v in bm.verts: v.co += v.co.normalized() * (.16 * noise.noise(v.co * 1.9) + .05 * noise.noise(v.co * 6))
    bm.transform(GB); obj('bl', bm, 'gel', True, on); columna(on, (.6, .2, .1), (1.15, .5, .25), .2, .05, 3, 7, 6); columna(on, (-.5, .3, -.1), (-.8, .75, -.2), .16, .04, 8, 7, 6)


# ─── El vestit i el que pinta ────────────────────────────────────────────────

def motxilla(on):
    """+y amunt, +z endavant (l'esquena és a z = -.14); el 41 el posa el joc."""
    en(T(0, 0, -.27) @ R(PI, 'y')); fulla(0, .0, .44, .6, .09, -.11, .2, 'closca', on, .03); fulla(0, -.02, .32, .3, .05, .085, .025, 'pany', on, .008); fulla(0, .235, .3, .07, .03, .085, .03, 'taronja', on, .008)
    for s in (-1, 1):
        rev((s * .27, -.27, 0), [(0, 0), (.05, .01), (.075, .05), (.075, .46), (.05, .5), (.025, .52), (.025, .55), (0, .55)], 'blau' if s > 0 else 'closca', on, 'y', 18); [anell((s * .27, y, 0), .073, .082, .025, 'ferro', on, 'y', 18) for y in (-.18, .1)]
        tubx([(s * .27, .28, 0), (s * .27, .33, .02), (s * .12, .34, .04), (s * .1, .28, .06)], .012, 'goma', on, rodo=.04, n=8)
        for y in (-.24, .24): caixa((s * .35, y, .0), (.09, .07, .09), 'ferro', on, bis=.012); rev((s * .36, y, .04), [(.02, 0), (.026, .02), (.045, .08), (.04, .08), (.02, .02), (0, .02)], 'acer', on, (s * .35, 0, .94), 14, False, False); rev((s * .39, y, 0), [(.02, 0), (.035, .05), (.03, .05), (0, .01)], 'acer', on, (s, 0, 0), 12, False, False)
    for k in range(5): caixa((0, -.25 + .012 * k, .095), (.2, .004, .02), 'ferro', on, bis=0)
    en(None)


def persona():
    motxilla(peca('persona', 'motxilla'))
    # el casc: l'anella del coll, la closca del clatell i el visor (a part, que és de vidre)
    on = peca('persona', 'casc'); anell((0, -.13, 0), .135, .185, .035, 'closca', on, 'y', 36); anell((0, -.095, 0), .15, .2, .03, 'ferro', on, 'y', 36); [caixa((.2 * math.cos(a), -.085, .2 * math.sin(a)), (.05, .045, .05), 'taronja' if k == 0 else 'ferro', on, R(-a, 'y'), .008) for k, a in enumerate((PI / 2, PI, 0))]
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    for v in bm.verts: v.co = V((v.co.x * .222, v.co.z * .235 + .09, v.co.y * .23 + .01))
    b2 = bm.copy()
    dins = lambda p: (p.z > .02 and abs(p.x) < .19 and -.02 < p.y < .235)      # el visor
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if dins(f.calc_center_median()) or f.calc_center_median().y < -.09], context='FACES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
    if sum(f.normal.dot(f.calc_center_median() - V((0, .09, .01))) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.012); bm.transform(GB); obj('cs', bm, 'closca', True, on)
    en(T(0, .11, .0)); [tubx([(s * .205, -.1, .1), (s * .21, .06, .1), (s * .16, .15, .1), (0, .178, .1)], .011, 'ferro', on, rodo=.05, n=8) for s in (-1, 1)]; en(None)
    rev((.17, .28, .06), [(.035, -.02), (.038, .04), (.03, .05), (0, .045)], 'ferro', on, 'z', 14); rev((-.232, .1, 0), [(.05, 0), (.05, .02), (.03, .03), (0, .03)], 'closca', on, (-1, 0, 0), 18); rev((.232, .1, 0), [(.05, 0), (.05, .02), (.03, .03), (0, .03)], 'closca', on, (1, 0, 0), 18)
    on = peca('persona', 'visor'); bmesh.ops.delete(b2, geom=[f for f in b2.faces if not dins(f.calc_center_median())], context='FACES'); bmesh.ops.recalc_face_normals(b2, faces=b2.faces[:]); b2.normal_update()
    if sum(f.normal.dot(f.calc_center_median() - V((0, .09, .01))) for f in b2.faces) < 0: bmesh.ops.reverse_faces(b2, faces=b2.faces[:])
    b2.transform(GB); obj('vs', b2, 'vidre', True, on)
    # el pitral, amb el quadre dels comptadors i les corretges
    on = peca('persona', 'pit'); loft([(0, -.2, .0), (0, -.1, .005), (0, .02, .01), (0, .13, .0), (0, .2, -.01)], [(.165, .125), (.19, .145), (.2, .155), (.185, .14), (.13, .11)], 'closca', on, 22, False)
    en(T(0, -.02, .16)); fulla(0, 0, .2, .13, .02, 0, .045, 'pany', on, .008); [rev((x, .025, .045), [(.022, 0), (.022, .01), (0, .012)], 'blanc', on, 'z', 14) for x in (-.055, .0)]; caixa((.06, .025, .05), (.035, .03, .014), 'taronja', on, bis=.004); [caixa((-.05 + k * .05, -.03, .048), (.03, .012, .012), 'acer', on, bis=.002) for k in range(3)]; tubx([(-.1, -.02, .02), (-.16, -.08, .0), (-.19, -.1, -.1)], .013, 'goma', on, rodo=.05, n=8); en(None)
    # els punys dels guants, els colzes, els genolls i les botes: closques curtes, al llarg de +x (de l'articulació cap a la punta)
    on = peca('persona', 'puny'); rev((-.1, 0, 0), [(.052, 0), (.06, .02), (.058, .09), (.05, .11)], 'closca', on, 'x', 20, False, False); anell((-.02, 0, 0), .045, .064, .018, 'ferro', on, 'x', 20)
    on = peca('persona', 'guant'); loft([(0, 0, 0), (.04, 0, 0), (.085, 0, 0), (.12, 0, 0)], [(.036, .032), (.05, .034), (.052, .032), (.03, .024)], 'tela', on, 14)
    on = peca('persona', 'junta_cos'); rev((-.07, 0, 0), [(.07, 0), (.084, .02), (.09, .07), (.084, .12), (.07, .14)], 'closca', on, 'x', 22, False, False); [anell((x, 0, 0), .07, .086, .012, 'pany', on, 'x', 22) for x in (-.085, .075)]
    on = peca('persona', 'bota'); loft([(0, .055, -.012), (0, .035, -.01), (0, .0, .0), (0, -.03, .02)], [(.04, .045), (.06, .066), (.064, .08), (.058, .1)], 'closca', on, 18); loft([(0, -.02, -.07), (0, -.015, .02), (0, -.02, .1), (0, -.035, .17)], [(.05, .05), (.062, .06), (.062, .05), (.045, .03)], 'closca', on, 16); caixa((0, -.07, .05), (.13, .035, .29), 'goma', on, bis=.014)
    on = peca('persona', 'canya'); rev((0, 0, 0), [(.058, -.015), (.071, .0), (.073, .05), (.08, .14), (.086, .24), (.084, .262), (.066, .264)], 'closca', on, 'x', 22, False, False); anell((.236, 0, 0), .078, .093, .026, 'taronja', on, 'x', 22); [anell((x, 0, 0), .066, r, .012, 'pany', on, 'x', 22) for x, r in ((.012, .079), (.12, .085))]
    # el que pinta: un vestit sencer, inflat, amb el visor fosc, penjat d'una corretja; el braç, a part (l'origen, a l'espatlla)
    on = peca('persona', 'pintor'); motxilla(on); loft([(0, -.42, 0), (0, -.3, .0), (0, -.1, .01), (0, .1, .0), (0, .22, 0)], [(.17, .15), (.2, .165), (.21, .17), (.21, .16), (.12, .11)], 'tela', on, 20)
    rev((0, .22, 0), [(.15, 0), (.17, .03), (.13, .05)], 'ferro', on, 'y', 24); en(T(0, .42, .01)); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=.2); bm.transform(GB @ ESPAI[0]); obj('cp', bm, 'closca', True, on); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1)
    for v in bm.verts: v.co = V((v.co.x * .165, v.co.z * .13 + .0, v.co.y * .17 + .05))
    bm.transform(GB @ ESPAI[0]); obj('vf', bm, 'vidre', True, on); en(None)
    for s in (-1, 1): loft([(s * .1, -.38, 0), (s * .13, -.6, .06), (s * .14, -.8, .04), (s * .14, -1.05, -.06), (s * .14, -1.15, -.07)], [(.1, .11), (.1, .105), (.09, .095), (.08, .085), (.07, .08)], 'tela', on, 16); loft([(s * .14, -1.12, -.07), (s * .14, -1.2, -.05), (s * .15, -1.25, .05), (s * .15, -1.26, .12)], [(.075, .085), (.07, .09), (.06, .06), (.04, .03)], 'closca', on, 14)
    loft([(-.2, .12, 0), (-.34, .0, .06), (-.42, -.1, .16), (-.4, .1, .32), (-.38, .18, .38)], [(.09, .09), (.085, .085), (.075, .08), (.065, .065), (.05, .05)], 'tela', on, 14); loft([(-.38, .17, .37), (-.37, .22, .43), (-.36, .27, .46)], [(.045, .05), (.05, .05), (.03, .03)], 'closca', on, 12)
    tubx([(-.37, .22, .43), (-.33, .62, .5)], .014, 'fusta', on, rodo=.001, n=8); rev((-.33, .62, .5), [(.05, 0), (.055, .08), (.05, .16)], 'llis', on, (1, .1, .1), 16)      # el corró
    rev((.34, -.5, .12), [(.1, 0), (.12, .2), (.125, .21), (.11, .2), (.095, .02), (0, .02)], 'ferro', on, 'y', 20, False, False); rev((.34, -.36, .12), [(.108, 0), (0, .002)], 'llis', on, 'y', 20); tubx([(.23, -.3, .12), (.26, -.05, .05), (.34, .0, .1), (.45, -.3, .12)], .006, 'acer', on, rodo=.08, n=6)
    bola = lambda c, r_, L: rev((c[0], c[1] - r_, c[2]), [(r_ * math.sin(PI * k / 10), r_ - r_ * math.cos(PI * k / 10)) for k in range(11)], 'tela', L, 'y', 18)
    for c, r_ in (((-.2, .1, 0), .115), ((.2, .1, 0), .1), ((-.42, -.1, .16), .082), ((-.1, -.4, 0), .115), ((.1, -.4, 0), .115)): bola(c, r_, on)
    on = peca('persona', 'pintor_brac'); bola((0, 0, 0), .112, on); bola((.08, -.3, .03), .082, on); loft([(0, 0, 0), (.06, -.16, .02), (.08, -.3, .03), (.07, -.46, .07), (.07, -.54, .09)], [(.09, .09), (.085, .085), (.075, .08), (.065, .065), (.055, .055)], 'tela', on, 14); loft([(.07, -.52, .09), (.07, -.6, .1), (.07, -.7, .11)], [(.05, .05), (.06, .045), (.03, .025)], 'closca', on, 12)


# ─── Les naus de Vesper ──────────────────────────────────────────────────────

def importa(nom, mapa, treu, on, detall=None):
    """Un model de Vesper, amb els materials d'aquí: mapa {el seu: el nostre}; treu: els prefixos que no calen."""
    abans = set(S.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(VESPER, nom + '.glb')); nous = [o for o in S.objects if o not in abans]
    for o in nous:
        if o.type != 'MESH': continue
        q = [s.material.name.split('.')[0] for s in o.material_slots]
        if o.name.startswith(treu) or not all(x in mapa for x in q): bpy.data.objects.remove(o); continue
        o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.materials.clear(); [o.data.materials.append(M[mapa[x]]) for x in q]; on.append(o)
    for o in [o for o in S.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)


def naus():
    on = peca('cantimplora', 'cantimplora'); mapa = {'oliva': 'oliva', 'oliva_fosc': 'oliva2', 'taronja': 'taronja_nau', 'crema_tanc': 'crema', 'ferro': 'ferro', 'avis': 'groc', 'ratlles': 'groc', 'negre_popa': 'negre', 'rovell': 'coure', 'fosc': 'negre', 'llum_babord': 'vermell', 'llum_estribord': 'blau'}
    importa('cantimplora', mapa, ('finestra', 'flama', 'llum_popa', 'rovell', 'junta'), on)
    for o in on:                                                        # el buc és x-z al revés: les planxes hi van al llarg de z del joc
        for p in o.data.polygons: p.use_smooth = True
        o.modifiers.new('n', 'EDGE_SPLIT').split_angle = math.radians(34)
    from mathutils.bvhtree import BVHTree
    bucs = [o for o in on if o.name.startswith('buc')]; bv = BVHTree.FromObject(bucs[0], bpy.context.evaluated_depsgraph_get()); JG = GB.inverted()
    def pell(x, y, z, x0=0., y0=0.):
        """El punt del buc que es troba anant de l'eix cap a (x, y), a la z que es digui, i cap on mira."""
        o = GB @ V((x0, y0, z)); d = (GB @ V((x, y, z)) - o).normalized(); h = bv.ray_cast(o, d); return JG @ h[0], (JG @ h[1]).normalized() * (1 if h[1].dot(d) > 0 else -1)
    for z in (-14.6, -11.9, -8.6, -3, 2.6, 8.4, 13.5):                  # les costures, reblonades de debò
        p = [(lambda q: q[0] + q[1] * .01)(pell(math.sin(a), math.cos(a), z)) for a in [TAU * k / 64 for k in range(65)]]; tubx(p, .05, 'oliva2', on, rodo=.02, n=6)
    # la cabina: el marc de cada finestra (els vidres els fa el joc)
    vd = peca('cantimplora', 'vidres_cabina')
    def finestra(x, y, z, w, h):
        q, n = pell(x, y, z); m = n.to_track_quat('Z', 'Y').to_matrix().to_4x4(); en(T(*q) @ m); fulla(0, 0, w + .34, h + .34, .28, -.3, .4, 'oliva2', on, .04); contorn(0, 0, w + .03, h + .03, .17, .11, .045, 'goma', on); fulla(0, 0, w, h, .16, .1, .02, 'blanc', vd, .004)
        [hexa((a, b_, .09), .03, .03, 'acer', on) for a, b_ in _rodo(w + .2, h + .2, .22, 3)]; en(None)
    for s in (-1, 1):
        for z, a in ((-10.4, 52), (-11.9, 53), (-13.3, 54), (-14.6, 55)): finestra(s * math.sin(math.radians(a)), math.cos(math.radians(a)), z, 1.0, .72)
    for a in (-24, 0, 24): finestra(math.sin(math.radians(a)), math.cos(math.radians(a)), -15.6, .95, .8)
    def barra(ps, alt=.24):
        P_ = [pell(math.sin(math.radians(a)), math.cos(math.radians(a)), z) for a, z in ps]; q = [p + n * alt for p, n in P_]; tubx([P_[0][0], *q, P_[-1][0]], .04, 'groc', on, rodo=.12, n=8)
        for (p, n), t in zip(P_, q): tubx([p, t], .026, 'groc', on, rodo=.001, n=6); rev(p - n * .02, [(.08, 0), (.08, .04), (.04, .06)], 'soldat', on, tuple(n), 10)
    for s in (-1, 1): barra([(s * 66, z) for z in (-9, -7, -5, -3.4)]); barra([(s * 36, z) for z in (-15, -13.6, -12.2, -10.8, -9.4)])
    dr = peca('draga', 'draga'); importa('draga', {'draga': 'grana', 'draga2': 'grana', 'acer': 'ferro', 'faixa_draga': 'negre', 'fosc': 'negre', 'hangar_draga': 'negre', 'crema': 'crema', 'aire_robat': 'blanc', 'vermell': 'vermell', 'avis_draga': 'groc'}, ('col_', 'colesf', 'h_', 'pad', 'fin', 'flama', 'llum', 'mestra', 'valvula', 'tub_valv', 'ull', 'mano', 'dent', 'kessel'), dr)
    m = Matrix.Scale(.1, 4)                                             # (a escala 1:10, que als materials els costa menys; el joc la torna a la mida)
    for o in dr: o.data.transform(m)


def main():
    mats(); nomes = ARG('--peces'); fets = {'diposit': diposit, 'roda': lambda: (roda(), sales()), 'fora': fora, 'gel': gel, 'persona': persona, 'cantimplora': naus}
    for k, f in fets.items():
        if not nomes or k in nomes.split(','): f()
    for a in ATLES.values():
        for k, L in a.items(): [Z.recorda(o) for o in L]; print(k, len(L), sum(len(o.data.polygons) for o in L), flush=True)
    if '--render' in Z.ARGS: control(); return
    llocs = {}
    for a, d in ATLES.items():                                          # cada peça, lluny de les altres
        x = 0.
        for k, L in d.items():
            am = max(v.co.length for o in L for v in o.data.vertices); llocs[k] = (x + am, 0, 0); m = GB @ T(x + am, 0, 0) @ GB.inverted(); x += 2 * am + 2
            for o in L: o.data.transform(m); o.data.update()
    cou_oclusio('nimbus', {a: (Z.ajunta(d), MIDES[a]) for a, d in ATLES.items()}, llocs)


def ARG(n): return Z.ARGS[Z.ARGS.index(n) + 1] if n in Z.ARGS else None


def quarts(nom, d, m=Matrix(), qs=4):
    """Per a les imatges de control: la peça girada quatre cops i posada a `m`."""
    for k in range(qs):
        for o in d[nom]: q = o.copy(); S.collection.objects.link(q); q.matrix_world = GB @ m @ R(k * PI / 2, 'x') @ GB.inverted()


def control():
    """Una escena petita amb un tros de cada cosa."""
    A = {k: v for d in ATLES.values() for k, v in d.items()}; vist = {}
    for L in A.values(): [setattr(o, 'hide_render', True) for o in L]
    def posa(nom, m=Matrix()):
        for o in A.get(nom, []): q = o.copy(); q.hide_render = False; S.collection.objects.link(q); q.matrix_world = GB @ m @ GB.inverted()
    def gira(nom, m=Matrix(), qs=4): [posa(nom, m @ R(k * PI / 2, 'x')) for k in range(qs)]
    gira('diposit'); gira('unio', T(13.4, 0, 0)); [gira('cara' if k % 2 else 'cara_b', T(18.1 + k * 5.8, 0, 0)) for k in range(4)]; gira('tapa', T(15.2, 0, 0) @ R(PI, 'y')); posa('porta_fora', T(24, 0, 4.7)); posa('llum_porta', T(24, 0, 4.7)); posa('finestra', T(29.7, .1, 4.55)); posa('vidre', T(29.7, .1, 4.55)); posa('boca', T(32, 4.5, 0)); posa('clima', T(22, 4.5, 0)); posa('antena', T(26.5, 4.5, -2)); posa('mirador', T(-4, -11, 3)); [posa('manega', T(-34 + 5 * k, 0, 0)) for k in range(3)]
    gira('eix', T(0, 60, 0) @ R(PI / 2)); posa('pal', T(0, 67, 0)); posa('penell', T(0, 71.5, 0)); gira('brac', T(9, 60, 0)); [posa(f'mata{i}', T(-60 + i * 11, 0, 0)) for i in range(4)]; posa('bloc', T(-60, 0, 9))
    for i, k in enumerate(('motxilla', 'casc', 'pit', 'puny', 'guant', 'junta_cos', 'bota', 'canya', 'valvula4', 'peu_llum', 'llum_vermell')): posa(k, T(60 + (0 if k in ('casc',) else i * .7), .45 if k == 'casc' else 0, 0))
    posa('visor', T(60, .45, 0)); posa('pintor', T(68.5, 0, 0)); posa('pintor_brac', T(68.72, .12, 0) @ R(2.4)); posa('interior4', T(75, 0, 0)); posa('porta4', T(74.5, 0, .1) @ R(-2, 'y')); posa('cantimplora', T(120, 0, 0)); posa('vidres_cabina', T(120, 0, 0)); posa('draga', T(200, 0, 0))
    Z.imatges({'diposit': ((-9, 5, 15), (1, 0, 0), 42), 'sales': ((20, 7, 17), (27, 1.2, 0), 45), 'boca': ((37, 9.5, 7), (31, 5, 0), 45), 'eix': ((9, 72, 17), (1, 61, 0), 45), 'penell': ((2.5, 74, 7), (0, 73, 0), 42), 'mirador': ((-1.5, -9, 8), (-4, -10.6, 3), 42), 'manega': ((-31, 1.5, 7), (-27, 0, 0), 45), 'gel': ((-44, 9, 26), (-44, 5, 0), 45), 'persona': ((61.6, .5, 3.2), (62.4, .1, 0), 42), 'esquena': ((61, .5, -2.6), (60.3, .15, 0), 38), 'pintor': ((69.6, .5, 3), (68.5, -.2, 0), 42), 'interior': ((75.2, .3, 2.6), (75, 0, -1), 45), 'cantimplora': ((98, 8, -30), (119, 0, -3), 38), 'cabina': ((128, 6, -22), (121, 2.6, -13), 42), 'draga': ((160, 25, -60), (200, 0, 0), 42)})


if __name__ == '__main__': main()
