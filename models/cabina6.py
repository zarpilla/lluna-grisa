"""
La cabina de la llançadora 6 per dins, per al final de la part 2 (1967): surt de les mides de la nau per fora (llancadora.py, COS i SUP), i per això el
parabrisa és el mateix, inclinat i de tres vidres, el morro s'estreny i les parets es corben cap al sostre. La consola segueix el morro, i és baixa: des del
seient es veu a fora per sobre.

    blender -b -P models/cabina6.py                                     public/cisterna: cabina6.glb, cabina6.webp i cabina6_l.webp (la llum, cuita)
    blender -b -P models/cabina6.py -- --render carpeta [--rapid]       imatges de control
    blender -b -P models/cabina6.py -- --llocs                          només src/gris/cisterna/cabina6.json

Coordenades d'aquí: u de banda a banda (l'esquerra, negativa), y des del terra i z cap enrere des del peu del parabrisa (la x de la nau, més 2,75).
Al joc, l'origen és a ORIGEN. El que el joc hi posa (les pantalles, els llumets, la Vet) és a cabina6.json, que també l'escriu aquest script.
"""
import json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuina as C
import sales as Sa
import peces_cisterna as MC
from peces_cisterna import caixa, rev, anell, disc, hexa, tubx, en, interruptor, rellotge, loft, R, V, GB, ESPAI
from metall import fulla, contorn, T, _rodo
from cuina import G, M, S, obj

ORIGEN = (202, .02, .6); B = T(*ORIGEN); ON = []
def loc(m=None): en(B @ (m or Matrix()))


# ─── La forma del buc, per dins ────────────────────────────────────────────────

ALT, RS = 1.98, .4                                                      # el sostre i el radi de la corba amb la paret
Y0, DY, DZ = .88, 1.07, .7                                              # el peu del parabrisa, i quant puja i quant tira enrere (SUP)
NF = V((0, DZ, -DY)).normalized()                                       # cap a fora del parabrisa
ZS = (-.3, 0, .35, .7, 1.0, 1.25, 1.5, 9); HS = (.82, 1.03, 1.2, 1.345, 1.43, 1.47, 1.48, 1.48)
def hw(z): return float(np.interp(z, ZS, HS))                           # la meitat de l'ample (COS, menys el gruix de la paret)
def front(y): return max(0., DZ * (y - Y0) / DY)
def parab(s, t, o=0.): p = V((s * (.95 + .27 * t), Y0 + DY * t, DZ * t)) + NF * o; return p
FIN = (1.23, 1.83, 1.17, 1.67)                                          # la finestra del costat: z i y
FONS = 3.6


def perfil():
    """Mitja volta, del mig del sostre al mig del terra: (f, d, y). u = f · (hw - r) al sostre i al terra; hw - d a la paret."""
    p = [('s', f, ALT) for f in (0, .3, .6, .85)]
    p += [('p', RS - RS * math.sin(a), ALT - RS + RS * math.cos(a)) for a in [math.radians(k * 10) for k in range(0, 8)]]
    p += [('p', max(0, RS - math.sqrt(max(0, RS ** 2 - max(0, y - ALT + RS) ** 2))), y) for y in (1.67, 1.5, 1.33, 1.17, 1.02, .88, .74, .6, .45, .3, .14)]
    r = .12; p += [('p', r - r * math.cos(a), r - r * math.sin(a)) for a in (.5, 1.0, math.pi / 2)]
    return p + [('t', f, 0.) for f in (.8, .4, 0)]


def volta():
    """La volta sencera (tancada), com a llista de (tipus, valor, y, costat)."""
    p = perfil(); return [(*q, 1) for q in p] + [(*q, -1) for q in p[-2:0:-1]]


def punt(q, z):
    k, v, y, s = q; h = hw(z); return V((s * (v * (h - RS) if k == 's' else v * (h - .12) if k == 't' else h - v), y, z))


def buc():
    vol = volta(); n = len(vol); files = []
    for t in (0, .17, .34, .5, .67, .84, 1): files.append([punt(q, front(q[2]) * (1 - t) + 1.0 * t) for q in vol])
    for z in (1.12, FIN[0], FIN[1], 2.3, FONS): files.append([punt(q, z) for q in vol])
    grups = {'folre6': [], 'baix6': [], 'terra6': []}
    for A, D in zip(files, files[1:]):
        for k in range(n):
            f = [A[k], A[(k + 1) % n], D[(k + 1) % n], D[k]]; y = sum(p.y for p in f) / 4; z0, z1 = min(p.z for p in f), max(p.z for p in f); a = [vol[k][2], vol[(k + 1) % n][2]]
            if vol[k][0] == vol[(k + 1) % n][0] == 'p' and abs(z0 - FIN[0]) < .001 and abs(z1 - FIN[1]) < .001 and min(a) > FIN[2] - .001 and max(a) < FIN[3] + .001: continue
            grups['terra6' if y < .05 else 'baix6' if y < .6 else 'folre6'].append(f)
    grups['baix6'] += [[files[-1][k], files[-1][(k + 1) % n], V((0, 1, FONS))] for k in range(n)]
    baix = [i for i in range(n) if vol[i][2] <= Y0 + .001]                # el davant, sota el parabrisa: gairebé tot queda darrere la consola
    grups['baix6'] += [[files[0][i], files[0][(i + 1) % n], V((0, .4, 0))] for i in baix if (i + 1) % n in baix]
    centre = V((0, 1., 1.6)); loc()
    for mat, cares in grups.items():
        bm = bmesh.new()
        for f in cares:
            c = sum(f, V((0, 0, 0))) / len(f); nn = (f[1] - f[0]).cross(f[-1] - f[0])
            if nn.dot(centre - c) < 0: f = f[::-1]
            bm.faces.new([bm.verts.new(p) for p in f])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bm.transform(GB @ ESPAI[0]); obj('b', bm, mat, True, ON)
    return vol, files


def arrodoneix(p, r, n=5):
    """Els cantells d'un polígon convex, arrodonits."""
    out = []
    for i, q in enumerate(p):
        a, b = (p[i - 1] - q).normalized(), (p[(i + 1) % len(p)] - q).normalized()
        for k in range(n): t = k / (n - 1); u, v = q + a * r, q + b * r; out.append((1 - t) ** 2 * u + 2 * t * (1 - t) * q + t * t * v)
    return out


def vidres():
    """Els tres vidres (s de banda a banda, t de baix a dalt), com a llancadora.py, amb els cantells rodons: punts del pla (u, t·llarg)."""
    L = math.hypot(DY, DZ); pl = lambda s, t: V((s * (.95 + .27 * t), t * L, 0)); r = []
    for s0, s1 in ((-.95, -.37), (-.31, .31), (.37, .95)): r.append(arrodoneix([pl(s0, .13), pl(s1, .13), pl(s1, .9), pl(s0, .9)], .07))
    return r, L


def creix(p, d):
    n = len(p); out = []
    for i in range(n): t = (p[(i + 1) % n] - p[i - 1]).normalized(); out.append(p[i] + V((t.y, -t.x, 0)) * d)
    return out


def davant(vol, files):
    """La cara del parabrisa, amb els tres forats, el marc, la goma i els cargols."""
    forats, L = vidres(); pla = B @ T(0, Y0, 0) @ Matrix(((1, 0, 0, 0), (0, DY / L, DZ / L, 0), (0, DZ / L, -DY / L, 0), (0, 0, 0, 1)))      # x de banda a banda, y amunt pel vidre, z cap a fora (mà esquerra: les cares es giren a mà)
    dalt = [(files[0][i].x, (files[0][i].y - Y0) / DY * L) for i in range(len(vol)) if vol[i][2] >= Y0 - .001]
    dalt.sort(key=lambda p: -math.atan2(p[1] + .001 - .4, p[0])); bm = bmesh.new()
    def llac(pts, z=0.): vs = [bm.verts.new((p[0], p[1], z)) for p in pts]; return vs, [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    ar = llac(dalt)[1]; [ar.extend(llac([(q.x, q.y) for q in creix(f, .0)])[1]) for f in forats]
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=ar)
    def acaba(bm, mat, dins, suau=False):
        bm.normal_update()
        bm.transform(pla); bm.normal_update()
        for f in bm.faces:
            if f.normal.dot(dins(f.calc_center_median())) < 0: f.normal_flip()
        bm.transform(GB); return obj('d', bm, mat, suau, ON)
    cap_dins = lambda c: -NF; acaba(bm, 'folre6', cap_dins)
    for f in forats:
        n = len(f); mig = sum(f, V((0, 0, 0))) / n; cm = pla @ mig
        bm = bmesh.new(); A = [bm.verts.new((p.x, p.y, 0)) for p in f]; D = [bm.verts.new((p.x, p.y, .09)) for p in creix(f, .012)]      # el gruix de la paret
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], D[(k + 1) % n], D[k]))
        acaba(bm, 'marc6', lambda c: cm - c, True)
        bm = bmesh.new(); an = [[bm.verts.new((p.x, p.y, h)) for p in creix(f, d)] for d, h in ((0, 0), (0, -.016), (.004, -.02), (.026, -.02), (.03, -.016), (.03, 0))]      # el marc, que surt cap a dins
        for X, Y in zip(an, an[1:]):
            for k in range(n): bm.faces.new((X[k], X[(k + 1) % n], Y[(k + 1) % n], Y[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(pla); bm.normal_update(); q = max(bm.faces, key=lambda f_: abs(f_.normal.dot(NF)) - 9 * (abs(f_.calc_center_median().dot(NF) - (cm - NF * .02).dot(NF)) > .003))
        if q.normal.dot(NF) > 0: [f_.normal_flip() for f_ in bm.faces]
        bm.transform(GB); obj('m', bm, 'marc6', True, ON)
        en(None); g = [tuple(pla @ V((p.x, p.y, .035))) for p in f]; tubx([*g, g[0]], .011, 'goma', ON, rodo=.001, n=8)
        c = creix(f, .015); lin = [0]
        for k in range(1, n): lin.append(lin[-1] + (c[k] - c[k - 1]).length)
        tot = lin[-1] + (c[0] - c[-1]).length; m_ = round(tot / .16)
        for j in range(m_):
            d = j * tot / m_; k = max(i for i in range(n) if lin[i] <= d); a_, b_ = c[k], c[(k + 1) % n]; p = a_ + (b_ - a_) * ((d - lin[k]) / max(1e-6, (b_ - a_).length)); hexa(tuple(pla @ V((p.x, p.y, -.02))), .007, .004, 'acer', ON, tuple(-NF))
    # els eixugaparabrises, per fora
    for s, d in ((-.02, -.5), (.62, -.45)):
        a, b_ = parab(s, .1, .1), parab(s + d * .55, .62, .1); u = (b_ - a).normalized(); loc(); tubx([a, b_], .007, 'negre', ON, rodo=.001, n=6); tubx([a + (b_ - a) * .5, b_ + u * .16], .009, 'goma', ON, rodo=.001, n=6)


def costelles(vol):
    """Les quadernes, que segueixen la volta, i el que hi corre: el tub dels cables i l'agafador."""
    for z in (1.07, 2.05, 3.05):
        ps = [q for q in vol if q[0] != 't' and q[2] > .1]; i0 = next(i for i in range(len(ps)) if ps[i][3] < 0); ps = ps[i0:] + ps[:i0]      # d'un peu a l'altre, passant pel sostre
        P_ = [punt(q, z) for q in ps]; dins = [(V((0, 1.0, z)) - p) for p in P_]; dins = [V((d.x, d.y if q[0] == 's' or q[2] > 1.5 else 0, 0)).normalized() for d, q in zip(dins, ps)]
        bm = bmesh.new(); an = [[bm.verts.new(p + d * h + V((0, 0, w))) for h, w in ((0, -.045), (.028, -.04), (.034, -.032), (.034, .032), (.028, .04), (0, .045))] for p, d in zip(P_, dins)]
        for A, D in zip(an, an[1:]):
            for k in range(5): bm.faces.new((A[k], A[k + 1], D[k + 1], D[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); q = min(bm.faces, key=lambda f: (f.calc_center_median() - V((0, ALT - .034, z))).length)
        if q.normal.y > 0: [f.normal_flip() for f in bm.faces]
        loc(); bm.transform(GB @ ESPAI[0]); obj('q', bm, 'marc6', True, ON)
        for p, d in list(zip(P_, dins))[1:-1:2]: hexa(tuple(p + d * .034), .008, .005, 'acer', ON, tuple(d))
    loc()
    for s in (-1, 1):
        for k, (u, y) in enumerate(((1.29, 1.835), (1.245, 1.87))):
            tubx([(s * (u - .1), y, 1.0), (s * u, y, 1.2), (s * u, y, FONS)], .016 if k else .02, 'goma' if k else 'tub_b', ON, rodo=.1, n=10)
        for z in (1.35, 1.7, 2.4, 2.75): caixa((s * 1.275, 1.86, z), (.12, .012, .025), 'acer', ON, R(-s * .67), bis=.002)
        # la finestra del costat: el marc de cantells rodons, la goma i els cargols
        z0, z1, y0, y1 = FIN; cz, cy, w, h = (z0 + z1) / 2, (y0 + y1) / 2, z1 - z0, y1 - y0; en(B @ T(s * 1.47, cy, cz) @ R(-s * math.pi / 2, 'y'))
        pe, pi = _rodo(w + .1, h + .1, .13), _rodo(w - .06, h - .06, .09); n = len(pe); bm = bmesh.new()
        an = [[bm.verts.new((a, b_, zz)) for a, b_ in p] for p, zz in ((pe, -.02), (pe, .016), ([(a * .985, b_ * .982) for a, b_ in pe], .022), ([(a * 1.015, b_ * 1.018) for a, b_ in pi], .022), (pi, .016), (pi, -.07))]
        for A, D in zip(an, an[1:]):
            for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], D[(k + 1) % n], D[k]))
        bm.transform(GB @ ESPAI[0]); obj('f', bm, 'marc6', True, ON); contorn(0, 0, w - .06, h - .06, .09, -.02, .01, 'goma', ON)
        for a, b_ in _rodo(w + .03, h + .03, .11, 3): hexa((a, b_, .022), .008, .005, 'acer', ON)
        loc(); tubx([(s * 1.44, 1.02, 1.3), (s * 1.38, 1.02, 1.3), (s * 1.38, 1.02, 1.76), (s * 1.44, 1.02, 1.76)], .014, 'groc6', ON, rodo=.04, n=10)      # l'agafador
        for z in (1.3, 1.76): rev((s * 1.48, 1.02, z), [(.03, 0), (.03, .012), (0, .014)], 'ferro', ON, (-s, 0, 0), 14)


# ─── La consola ────────────────────────────────────────────────────────────────

UX = 1.42                                                               # fins on arriba, a banda i banda (ja dins de la paret)
def zg(u): return .47 + .3 * abs(u) ** 2.2                              # la vora de la visera: segueix el morro i s'obre cap als costats
def nor(u): d = .66 * abs(u) ** 1.2 * (1 if u > 0 else -1); return V((-d, 0, 1)).normalized()
def pun(u, o, y): return V((u, y, zg(u))) + nor(u) * o
PA, PZ = (-.03, .872), (.13, .575)                                      # el tauler: de sota la visera a la vora de baix
def F(u, v=0.):
    """El lloc del tauler a u, i v amunt des del mig: x al llarg, y amunt pel tauler, z cap a qui pilota."""
    n = nor(u); x = V((n.z, 0, -n.x)); am = (n * (PA[0] - PZ[0]) + V((0, PA[1] - PZ[1], 0))).normalized(); z = x.cross(am); o = pun(u, (PA[0] + PZ[0]) / 2, (PA[1] + PZ[1]) / 2) + am * v
    return Matrix(((x.x, am.x, z.x, o.x), (x.y, am.y, z.y, o.y), (x.z, am.z, z.z, o.z), (0, 0, 0, 1)))


def escombra(perf, mat, nu=44):
    """Un perfil (separació de la vora, y) seguit de banda a banda."""
    bm = bmesh.new(); us = [-UX + 2 * UX * k / nu for k in range(nu + 1)]; an = [[bm.verts.new(pun(u, *p)) for p in perf] for u in us]
    for A, D in zip(an, an[1:]):
        for k in range(len(perf) - 1): bm.faces.new((A[k], A[k + 1], D[k + 1], D[k]))
    loc(); bm.transform(GB @ ESPAI[0]); return obj('e', bm, mat, True, ON)


PANTALLES = [(-.5, .012, .27, .17), (0, .012, .23, .17)]                # u, v, ample, alt
LLUMETS = [(.235 + (i % 4) * .042, .1 - (i // 4) * .042) for i in range(8)]


def consola():
    # la visera: del peu del vidre a la vora encoixinada
    bm = bmesh.new(); nu, nw = 44, 6; q = []
    for i in range(nu + 1):
        u = -UX + 2 * UX * i / nu; e = pun(u, 0, .905); fil = []
        for j in range(nw + 1): w = j / nw; z = -.02 + (e.z + .02) * w; k = w ** 3; fil.append(bm.verts.new((u * ((hw(z) + .04) / UX * (1 - k) + k) if j < nw else e.x, .886 + .019 * math.sin(w * math.pi / 2), z)))
        q.append(fil)
    for A, D in zip(q, q[1:]):
        for j in range(nw): bm.faces.new((A[j], A[j + 1], D[j + 1], D[j]))
    loc(); bm.transform(GB @ ESPAI[0]); obj('v', bm, 'visera6', True, ON)
    loc(); us = [-UX + 2 * UX * k / 44 for k in range(45)]; tubx([pun(u, .004, .887) for u in us], .019, 'cuir', ON, rodo=0, n=12)
    escombra([(.0, .87), PA], 'negre'); escombra([PA, PZ], 'panell6'); escombra([PZ, (.137, .56), (.13, .545), (.1, .535), (-.04, .53)], 'marc6'); escombra([(-.04, .53), (-.07, .06), (-.03, .05), (-.03, 0)], 'baix6')
    on = ON; pos = lambda u, v=0.: en(B @ F(u, v))
    # les juntes entre plafó i plafó, amb un cargol a cada cantonada
    tall = [-1.2, -.99, -.685, -.315, -.165, .165, .41, .72, 1.02, 1.2]
    for u in tall: pos(u); caixa((0, 0, .0005), (.004, .325, .002), 'visera6', on, bis=0)
    for a, z in zip(tall, tall[1:]):
        for u in (a + .018, z - .018):
            for v in (-.145, .145): pos(u, v); disc((0, 0, 0), .0055, .003, 'cromat', on, n=8)
    # les pantalles (el vidre que fa llum és de three)
    for u, v, w, h in PANTALLES:
        pos(u, v + .012); m = .024
        fulla(0, 0, w + .07, h + .07, .02, 0, .012, 'baquelita', on, .004)
        for a, b_, c, d in ((0, h / 2 + m / 2 + .002, w + .056, m), (0, -h / 2 - m / 2 - .002, w + .056, m), (-w / 2 - m / 2 - .002, 0, m, h + .004), (w / 2 + m / 2 + .002, 0, m, h + .004)): caixa((a, b_, .018), (c, d, .014), 'baquelita', on, bis=.004)
        for k in range(6): caixa((-w / 2 + (k + .5) * w / 6, -h / 2 - .056, .008), (w / 6 - .012, .018, .014), 'escala' if k == 1 else 'ferro', on, bis=.003)
    # els rellotges: els de qui pilota, a l'esquerra, i dos a l'altra banda
    for u, v, r in ((-.91, .072, .05), (-.77, .072, .05), (-.91, -.066, .05), (-.77, -.066, .05), (-.24, .078, .042), (-.24, -.04, .042), (.49, .06, .05), (.64, .06, .05)): pos(u, v); rellotge((0, 0, .001), r, None, on, 9 if r < .05 else 11, 240 if r < .05 else 270)
    # els llumets (els fa el joc): el bisell, i a sota els interruptors
    for u, v in LLUMETS: pos(u, v); anell((0, 0, 0), .012, .017, .008, 'cromat', on, 'z', 14)
    for k in range(4): pos(.23 + k * .055, -.045); interruptor((0, 0, 0), on, k != 2)
    for k in range(5): pos(.47 + k * .05, -.085); interruptor((0, 0, 0), on, k % 2 == 0)
    pos(-.24, -.125); [rev((x, 0, 0), [(.016, 0), (.016, .014), (.012, .018), (0, .018)], 'negre', on, 'z', 16) for x in (-.045, 0, .045)]
    # als costats, la ventilació i una butxaca amb els papers
    for u in (-1.1, 1.1):
        pos(u, .05); anell((0, 0, 0), .045, .06, .014, 'negre', on, 'z', 28); disc((0, 0, -.004), .046, .006, 'negre', on, n=24)
        for k in range(5): caixa((0, -.032 + k * .016, .006), (.08 - abs(k - 2) * .012, .003, .014), 'ferro', on, R(.5, 'x'), bis=0)
    for k in range(3): pos(-1.15 + k * .05, -.08); interruptor((0, 0, 0), on, k != 1)
    pos(.87, .0); fulla(0, -.04, .22, .16, .015, 0, .012, 'cuir', on, .003); caixa((-.01, .05, .006), (.17, .12, .006), 'paper', on, R(.05), bis=.001); caixa((.012, .06, .003), (.17, .12, .004), 'cartro', on, R(-.04), bis=.001)


def comandaments():
    """Els dos volants, els pedals i la consola del mig, amb el gas."""
    on = ON; loc()
    for x in (-SX, SX):
        b0 = F(x, -.1).translation; h = V((x, MA[1] - .055, MA[2] - .03)); n = (h - b0).normalized()
        rev(tuple(b0), [(.055, 0), (.06, .02), (.042, .035), (.052, .055), (.036, .075), (.044, .095), (.03, .115)], 'goma', on, tuple(n), 20, False)
        rev(tuple(b0), [(.02, 0), (.02, (h - b0).length)], 'acer', on, tuple(n), 18)
        caixa(tuple(h), (.12, .075, .045), 'negre', on, bis=.018)
        g = MA[0]; y = MA[1]; z = MA[2]; tubx([(x - g, y + .06, z), (x - g, y - .075, z), (x - g + .06, y - .085, z - .02), tuple(h + V((0, -.015, 0))), (x + g - .06, y - .085, z - .02), (x + g, y - .075, z), (x + g, y + .06, z)], .017, 'negre', on, rodo=.04, n=12)
        for s in (-1, 1): rev((x + s * g, y - .055, z), [(.022, 0), (.024, .015), (.0225, .03), (.024, .05), (.0225, .07), (.024, .1), (.02, .118), (0, .122)], 'goma', on, 'y', 16)
        caixa((x + g - .012, y + .055, z - .018), (.016, .016, .016), 'vermell_b', on, bis=.003)
        for s in (-1, 1):
            c = V((x + s * PE[0], PE[1], PE[2])); caixa(tuple(c), (.095, .2, .02), 'ferro', on, R(-.55, 'x'), bis=.006)
            for k in range(4): d = (k - 1.5) * .045; caixa(tuple(c + V((0, d * math.cos(.55), -d * math.sin(.55))) + V((0, math.sin(.55), math.cos(.55))) * .012), (.082, .01, .008), 'goma', on, R(-.55, 'x'), bis=.001)
            tubx([tuple(c), (c.x, .17, .42)], .012, 'acer', on, rodo=.01, n=8)
    # la consola del mig: un cos rodó que surt del tauler
    caixa((0, .255, .92), (.27, .51, .74), 'panell6', on, bis=.045); caixa((0, .512, .9), (.215, .012, .58), 'negre', on, bis=.004)
    for x, m in ((-.05, 'vermell_b'), (.03, 'negre')):
        caixa((x, .52, .86), (.022, .006, .26), 'baquelita', on, bis=.002); a = V((x, .515, .84)); d = V((0, .92, .3)).normalized(); rev(tuple(a), [(.008, 0), (.008, .13)], 'acer', on, tuple(d), 10); rev(tuple(a + d * .12), [(0, 0), (.024, .004), (.03, .022), (.025, .044), (0, .05)], m, on, tuple(d), 18)
    en(B @ T(0, .518, 1.09) @ R(-math.pi / 2, 'x')); [interruptor((-.075 + k * .05, 0, 0), on, k % 2 == 1) for k in range(4)]
    loc(); rev((.135, .33, 1.0), [(.02, 0), (.085, 0), (.085, .022), (0, .022)], 'negre', on, 'x', 32)
    for k in range(16): a = k * math.tau / 16; caixa((.147, .33 + .085 * math.sin(a), 1.0 + .085 * math.cos(a)), (.022, .01, .01), 'negre', on, bis=.002)


# ─── Els seients ───────────────────────────────────────────────────────────────

SX = .5                                                                 # els seients, a banda i banda
SEIENT = (.445, 1.40)                                                   # la pelvis de la Vet: y i z
MA = (.165, .74, 1.05)                                                 # els punys del volant: u (des del mig del seient), y, z
PE = (.105, .135, .69)                                                  # els pedals


def seients():
    on = ON; z0 = SEIENT[1] + .04
    for x, s in ((-SX, -1), (SX, 1)):
        loc()
        for sx in (-1, 1): caixa((x + sx * .16, .012, z0 + .03), (.04, .024, .62), 'acer', on, bis=.004)      # els carrils i el peu
        caixa((x, .12, z0 + .03), (.36, .2, .38), 'marc6', on, bis=.03); caixa((x, .235, z0), (.46, .03, .48), 'ferro', on, bis=.008)
        caixa((x, .325, z0 - .02), (.42, .13, .5), 'cuir', on, bis=.055)
        for sx in (-1, 1): caixa((x + sx * .215, .348, z0), (.085, .13, .5), 'cuir', on, bis=.04)
        en(B @ T(x, .7, z0 + .195) @ R(.13, 'x') @ R(math.pi, 'y'))              # el respatller, una mica ajagut; el coixí, cap al davant
        caixa((0, 0, .02), (.42, .72, .11), 'cuir', on, bis=.05)
        for sx in (-1, 1): caixa((sx * .22, -.06, .045), (.085, .56, .15), 'cuir', on, bis=.04)
        caixa((0, .0, -.05), (.5, .76, .035), 'marc6', on, bis=.016)
        for y in (-.22, .0, .22): caixa((0, y, -.071), (.4, .03, .012), 'marc6', on, bis=.004)
        for sx in (-1, 1): rev((sx * .07, .35, .04), [(.01, 0), (.01, .12), (0, .12)], 'cromat', on, 'y', 10)
        caixa((0, .505, .045), (.25, .15, .085), 'cuir', on, bis=.035)
        for k in range(4): caixa((0, -.25 + k * .15, .076), (.34, .005, .004), 'negre', on, bis=0)
        if s > 0:
            for sx in (-1, 1): loft([(sx * .12, .35, .05), (sx * .115, .1, .09), (sx * .09, -.2, .1), (sx * .05, -.36, .2)], [(.023, .004)] * 4, 'arnes', on, 6)
            caixa((0, -.35, .21), (.055, .05, .015), 'cromat', on, R(.2, 'x'), bis=.003)
        loc(); bx = x + s * .285; caixa((bx, .53, z0 + .08), (.06, .045, .36), 'cuir', on, bis=.018); caixa((bx, .38, z0 + .16), (.03, .28, .035), 'ferro', on, bis=.006)


def sostre():
    """El quadre del sostre, entre els dos seients, i el llum."""
    on = ON; en(B @ T(0, 1.955, 1.55) @ R(math.pi / 2 - .12, 'x'))
    caixa((0, 0, .0), (.46, .4, .07), 'panell6', on, bis=.02)
    for f in range(2):
        for k in range(6): interruptor((-.17 + k * .068, -.09 + f * .11, .034), on, (k + f) % 3 != 0)
    for x in (-.13, 0, .13): rev((x, .135, .034), [(.02, 0), (.02, .016), (.014, .022), (0, .022)], 'negre', on, 'z', 18); caixa((x, .143, .057), (.003, .012, .002), 'escala', on, bis=0)
    en(B @ T(0, ALT, LL[0]) @ R(math.pi / 2, 'x')); w, d = LL[1] + .05, LL[2] + .05
    for a, b_, c, e in ((0, d / 2, w, .02), (0, -d / 2, w, .02), (w / 2, 0, .02, d), (-w / 2, 0, .02, d)): caixa((a, b_, .02), (c, e, .05), 'marc6', on, bis=.005)
    loc()                                                                   # l'extintor, a la paret de la dreta
    rev((1.39, .22, 1.95), [(0, 0), (.055, 0), (.055, .32), (.042, .365), (.018, .385), (0, .385)], 'vermell', on, 'y', 22); rev((1.39, .6, 1.95), [(.012, 0), (.012, .05), (0, .05)], 'negre', on, 'y', 10); caixa((1.39, .655, 1.92), (.02, .02, .09), 'negre', on, bis=.004)
    for y in (.3, .5): caixa((1.45, y, 1.95), (.07, .022, .13), 'acer', on, bis=.004)


LL = (2.5, .62, .16)                                                    # el llum del sostre: z, ample, fons


def mats():
    Sa.mats(); MC.mats()
    def pintat(nom, a, b_, rov, gasta, q, rug, met=0., pols=.2, brut=.6, ratlla=False):
        g = G(nom); n1, n2 = g.soroll(2.0, 6), g.soroll(9, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        if ratlla: y = g.xyz()[2]; k = g.op('MULTIPLY', g.rampa(y, .945, .948), g.rampa(y, .993, .99)); col = g.mes(g.op('MULTIPLY', k, g.rampa(n2, .72, .6)), col, '#74302a')      # la ratlla vermella de fora, que aquí també passa
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.015), .3)), .71, .79); col = g.mes(g.op('MULTIPLY', ro, q), col, rov); M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), .001, met, gasta=gasta, quantgasta=.6, pols=pols, brut=brut)
    pintat('folre6', '#a9a698', '#b7b4a5', '#7d705c', None, .25, .55, brut=.5, ratlla=True)      # el crema de la nau, vell
    pintat('baix6', '#4d555a', '#586066', '#4a3a2c', '#80868a', .3, .55, brut=.7)
    pintat('marc6', '#6d7472', '#7a817e', '#4d3b2b', '#9a9d9c', .3, .42, .15)
    pintat('panell6', '#454e52', '#525b5f', '#40332a', '#80868a', .15, .5, .1, brut=.5)
    pintat('groc6', '#a87a22', '#ba8a30', '#5a3a22', '#8d8a84', .3, .45)
    g = G('visera6'); n = g.soroll(60, 3); M['visera6'] = g.fi(g.mes(g.rampa(n, .3, .7), '#23252a', '#2c2e31'), .9, n, .0006, pols=.08, brut=.3)
    g = G('terra6'); x, y, z = g.xyz(); r = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', x, .04)), .5)), .3, .36); M['terra6'] = g.fi(g.mes(r, '#2d2f30', '#3a3c3c'), .8, r, .002, pols=.45, brut=.6)


def area(pos, cap, w, h, pot, color):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w, h; l.energy = pot; l.color = color; o = bpy.data.objects.new('l', l); S.collection.objects.link(o)
    a = GB @ (B @ V(pos)); o.location = a; o.rotation_euler = ((GB @ (B @ V(cap))) - a).to_track_quat('-Z', 'Y').to_euler()


def llums():
    c = (.88, .95, 1); m = parab(0, .5, .16); area(m, m - NF, 2.5, 1.3, 46, c)                       # el dia, pel parabrisa i pels costats
    for s in (-1, 1): area((s * 1.75, 1.42, 1.53), (0, 1.2, 1.53), .7, .6, 9, c)
    area((0, ALT - .012, LL[0]), (0, 0, LL[0]), LL[1], LL[2], 9, (1, .93, .82))


def llocs():
    q = lambda m: [round(float(x), 5) for f in (B @ m).transposed() for x in f]; p = lambda v: [round(float(a + b), 4) for a, b in zip(v, ORIGEN)]
    # mans i peus: primer l'esquerre, que mirant cap al parabrisa (-z) és a -u
    d = {'pantalles': [{'m': q(F(u, v + .012) @ T(0, 0, .0135)), 'w': w + .006, 'h': h + .006} for u, v, w, h in PANTALLES], 'llumets': [q(F(u, v)) for u, v in LLUMETS], 'llum': [*p((0, ALT - .008, LL[0])), LL[1], LL[2]],
         'seient': p((-SX, SEIENT[0], SEIENT[1])), 'mans': [p((-SX + s * MA[0], MA[1] + .005, MA[2])) for s in (-1, 1)], 'peus': [p((-SX + s * PE[0], PE[1], PE[2] + .02)) for s in (-1, 1)]}
    json.dump(d, open(os.path.join(C.AQUI, '..', 'src', 'gris', 'cisterna', 'cabina6.json'), 'w')); print('LLOCS', flush=True)


def cou():
    C.OUT = out = os.path.join(C.AQUI, '..', 'public', 'cisterna'); o = C.uneix(ON, 'cabina6'); C.ESCALA = None; Sa.desplega(o, .0016); d = 768 if C.RAPID else 3072
    C.cycles(16); C.desa(C.cuina_([o], 'cabina6', d, 'EMIT', 'color'), 'cabina6.webp', 90); C.cycles(32 if C.RAPID else 256)
    a = Sa.suau(C.pix(C.cuina_([o], 'cabina6_l', d // 2, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, flotant=True, marge=8))[..., :3].mean(2), 1); g = float(.92 / max(np.percentile(a[a > 0], 99.5), 1e-4))
    y = np.clip(a * g, 0, 1) ** .5; im = bpy.data.images.new('l_', d // 2, d // 2); im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(np.stack([y, y, y, np.ones_like(y)], 2).astype(np.float32).ravel()); C.desa(im, 'cabina6_l.webp', 93)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); [o.data.uv_layers.remove(q) for q in [q for q in o.data.uv_layers if q.name != 'bake']]
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'cabina6.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_animations=False, export_normals=False)
    f = os.path.join(out, 'llum.json'); info = json.load(open(f)); info['guany']['cabina6'] = g; json.dump(info, open(f, 'w')); print('CABINA6', len(o.data.polygons), 'guany', g, flush=True)


def imatges():
    C.cycles(48 if C.RAPID else 128); c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.clip_start = .03; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o
    S.render.resolution_x, S.render.resolution_y = (800, 450) if C.RAPID else (1280, 720); S.view_settings.exposure = .6
    v = {'joc': ((-1.2, 1.45, 2.35), (.1, .98, .5), 56), 'ulls': ((-SX, 1.14, 1.32), (-.3, 1.0, 0), 75), 'enrere': ((0, 1.35, 3.3), (0, 1.0, .5), 60)}; nomes = C.ARGS[C.ARGS.index('--vistes') + 1].split(',') if '--vistes' in C.ARGS else v
    for n in nomes: a, q, f = v[n]; a, q = GB @ (B @ V(a)), GB @ (B @ V(q)); c.angle = math.radians(f); o.location = a; o.rotation_euler = (q - a).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(C.ARGS[C.ARGS.index('--render') + 1], n + '.png'); bpy.ops.render.render(write_still=True)


def main():
    llocs()
    if '--llocs' in C.ARGS: return
    mats(); vol, files = buc(); davant(vol, files); costelles(vol); consola(); comandaments(); seients(); sostre(); llums(); en(None); print('peces', len(ON), flush=True)
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    if '--render' in C.ARGS: w.node_tree.nodes['Background'].inputs[1].default_value = .0; imatges()
    else: cou()


main()
