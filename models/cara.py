"""
La cara de la Bruna, per als primers plans (la fa servir bruna.py).

La pell del cap és una funció de distància (SDF) feta de formes arrodonides i fosa amb unions suaus: el crani, la
cara, la mandíbula, les galtes, el nas, els llavis, i les parpelles que emboliquen el globus de l'ull. Una icosfera
densa s'hi ajusta vèrtex a vèrtex (un raig des del centre del cap, cap enfora, fins a la superfície més exterior), i
després se simplifica. Com que la pell és contínua, a les obertures dels ulls la superfície queda just darrere del
globus, que la tapa.

Coordenades de bruna.py: mira cap a -Y, l'esquerra és +X, Z amunt, en metres abans d'escalar.
"""
import math
import numpy as np
import bpy
from mathutils import Vector

R_ULL = .0148           # el globus de l'ull
LID = .0009             # gruix de la parpella
AMPLE = .0132           # mitja amplada de l'obertura de l'ull
CENTRE = np.array([0, .02, 1.585])


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c])


def nrm(v): return np.sqrt((v * v).sum(-1))


def elip(P, c, r):
    r = np.asarray(r, float); q = (P - c) / r
    k0 = nrm(q); k1 = nrm(q / r)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def esf(P, c, r): return nrm(P - np.asarray(c, float)) - r


def capsula(P, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); pa = P - a; ba = b - a
    h = np.clip((pa * ba).sum(-1) / (ba * ba).sum(), 0, 1)
    return nrm(pa - ba * h[:, None]) - (ra + (rb - ra) * h)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k): return -smin(-a, -b, k)


def obertura(t):
    """L'ull obert, en funció de t (-1 a la vora del nas, 1 a la de fora): (mitja alçada de dalt, de baix)."""
    return .0057 * (1 - t * t) ** .8 - .0003 * t, .0046 * (1 - t * t) ** .9 + .0002 * t


class Cara:
    def __init__(self, ulls):
        self.E = [np.array(e, float) for e in ulls]     # els centres dels ulls (dels ossos de l'esquelet)

    def parts(self, P):
        d = {}
        S = elip(P, (0, .03, 1.64), (.074, .094, .098))                         # crani
        S = smin(S, elip(P, (0, -.004, 1.591), (.058, .05, .055)), .025)         # cara
        S = smin(S, elip(P, (0, .009, 1.546), (.047, .047, .043)), .02)          # mandíbula
        S = smin(S, elip(P, (0, -.0335, 1.521), (.019, .016, .016)), .018)       # barbeta
        S = smin(S, elip(P, (0, -.044, 1.628), (.05, .011, .011)), .012)        # arc de les celles
        S = smin(S, elip(P, (0, -.026, 1.549), (.024, .017, .019)), .012)       # la zona de la boca (poc sortida)
        # el nas: llarg com el d'una persona (de l'entrecella fins a mig camí de la barbeta), recte, amb la punta petita
        S = smin(S, capsula(P, (0, -.0465, 1.616), (0, -.0645, 1.580), .0042, .0068), .008)
        S = smin(S, esf(P, (0, -.0655, 1.5755), .0072), .004)
        for s in (1, -1):
            S = smin(S, elip(P, (s * .0085, -.0582, 1.5715), (.0050, .0048, .0045)), .004)
        d['narius'] = np.minimum(*[elip(P, (s * .0048, -.0628, 1.5678), (.0023, .0028, .0014)) for s in (1, -1)])
        S = smax(S, -d['narius'], .0012)
        # els llavis i la línia de la boca
        d['llavis'] = np.minimum(elip(P, (0, -.0492, 1.5502), (.0150, .0040, .0032)), elip(P, (0, -.0482, 1.5418), (.0128, .0043, .0038)))
        S = smin(S, d['llavis'], .003)
        d['boca'] = elip(P, (0, -.0525, 1.5459), (.0145, .008, .0007))
        S = smax(S, -d['boca'], .0011)
        # els ulls: la pell embolica el globus (parpelles) i s'obre en ametlla fins just darrere del globus
        d['parpella'] = np.full(len(P), 1.)
        for e in self.E:
            s = 1 if e[0] > 0 else -1
            S = smax(S, -elip(P, e + np.array([0, -.0135, .0006]), (.0175, .0090, .0120)), .006)  # la conca
            S = smin(S, esf(P, e, R_ULL + LID), .0065)                                              # la parpella
            dx, dz = (P[:, 0] - e[0]) * s, P[:, 2] - e[2]
            t = np.clip(dx / AMPLE, -1, 1); up, lo = obertura(t)
            A = np.maximum(np.maximum(dz - up, -(dz + lo)), np.abs(dx) - AMPLE)
            # (només a tocar del globus: on la pell en queda lluny, als cantons, les parpelles es tanquen)
            C = np.maximum(np.maximum(np.maximum(A, (P[:, 1] - e[1]) - .004), -esf(P, e, R_ULL - .0008)), esf(P, e, R_ULL + LID + .0018))
            S = smax(S, -C, .0016)
            d['parpella'] = np.minimum(d['parpella'], np.where(dz > 0, esf(P, e, R_ULL + LID + .0045), 1))
        d['S'] = S
        return d

    def sdf(self, P): return self.parts(P)['S']

    def projecta(self, c, dirs, tmax=.17):
        """Per a cada raig (des de c), la superfície més exterior: s'hi acosta des de fora amb passos que depenen de la
        distància (mai més de 2 mm ni menys de 0,2 mm, perquè no se salti les vores primes de les parpelles)."""
        c = np.asarray(c, float); n = len(dirs)
        t = np.full(n, float(tmax)); pas = np.zeros(n); actiu = np.ones(n, bool)
        for _ in range(2000):
            if not actiu.any(): break
            i = np.nonzero(actiu)[0]
            d = self.sdf(c + dirs[i] * t[i, None])
            dins = (d < 0) | (t[i] <= 0)
            actiu[i[dins]] = False
            fora = i[~dins]; p = np.clip(d[~dins] * .5, .0002, .002)
            t[fora] -= p; pas[fora] = p
        lo, hi = np.maximum(t, 0), t + pas
        for _ in range(12):
            mig = (lo + hi) / 2; dins = self.sdf(c + dirs * mig[:, None]) < 0
            lo, hi = np.where(dins, mig, lo), np.where(dins, hi, mig)
        return c + dirs * lo[:, None]

    def davant(self, x, z, off=0.):
        """El punt de la pell a (x, z) vist de davant (raig cap a +Y), una mica enfora."""
        P = self.projecta(np.array([x, 0., z]), np.array([[0, -1., 0]]), tmax=.2)[0]   # des de dins, cap enfora
        return Vector((x, P[1] - off, z))


def malla(nom, V, F):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); me.update()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); return o


def icosfera(sub):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object; n = len(o.data.vertices)
    V = np.zeros(n * 3); o.data.vertices.foreach_get('co', V)
    return o, V.reshape(-1, 3)


def suau(o):
    for p in o.data.polygons: p.use_smooth = True


def pinta(o, colors):
    a = o.data.color_attributes.get('Color') or o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    rgba = np.ones((len(colors), 4)); rgba[:, :3] = colors
    a.data.foreach_set('color', rgba.ravel())
    o['vc'] = True


def fes(ulls, pell, cares=32000):
    """Torna (pell del cap, [ulls], [pestanyes], [celles]) com a objectes de Blender, sense material."""
    K = Cara(ulls)
    # la pell
    o, V = icosfera(8)          # (a Blender, el nivell 1 és l'icosaedre: el 8 són 327.680 cares)
    dirs = V / nrm(V)[:, None]
    P = K.projecta(CENTRE, dirs)
    o.data.vertices.foreach_set('co', P.ravel()); o.data.update(); o.name = 'cara'
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cares / len(o.data.polygons)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
    n = len(o.data.vertices); P = np.zeros(n * 3); o.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    d = K.parts(P)
    col = np.tile(lin(pell), (n, 1))
    g = lambda c, s: np.exp(-(nrm(P - np.asarray(c)) / s) ** 2)
    rubor = sum(g((s * .037, -.05, 1.574), .016) for s in (1, -1)) * .3 + g((0, -.072, 1.5765), .009) * .2 + g((0, -.03, 1.522), .012) * .1
    col = col * (1 - rubor[:, None]) + lin('#d07766') * rubor[:, None]
    ll = np.clip(1 - d['llavis'] / .0016, 0, 1)[:, None] ** 1.5
    col = col * (1 - ll) + lin('#b45f55') * ll
    for clau, c, w in (('boca', '#5b2a26', .0012), ('narius', '#5a3326', .0014)):
        k = np.clip(1 - d[clau] / w, 0, 1)[:, None]; col = col * (1 - k) + lin(c) * k
    k = np.clip(1 - d['parpella'] / .004, 0, 1)[:, None] * .15
    col = col * (1 - k) + lin('#b07a64') * k
    pinta(o, col)
    suau(o)
    # els globus dels ulls: blanc, l'iris amb degradat i anell fosc, i la nina
    ulls_o = []
    for e in K.E:
        s = 1 if e[0] > 0 else -1
        u, W = icosfera(5); u.name = f'ull{s}'
        W = W / nrm(W)[:, None]
        u.data.vertices.foreach_set('co', (e + W * R_ULL).ravel()); u.data.update()
        mira = np.array([-s * .02, -1, -.02]); mira /= nrm(mira)
        ang = np.arccos(np.clip(W @ mira, -1, 1))
        a_iris, a_nina = math.asin(.0061 / R_ULL), math.asin(.0024 / R_ULL)
        r = np.clip(ang / a_iris, 0, 1.2)[:, None]
        iris = lin('#93652f') * (1 - r) + lin('#4f2e16') * r
        iris = np.where(r > .86, lin('#2a180d'), iris)
        blanc = lin('#ece5da') * (1 - .12 * np.clip((ang - a_iris) / 1.2, 0, 1))[:, None]
        c = np.where(ang[:, None] < a_iris, iris, blanc)
        c = np.where(ang[:, None] < a_nina, lin('#070504'), c)
        pinta(u, c); suau(u); ulls_o.append(u)
    # les pestanyes: seguint la vora de la parpella de dalt (sense cua cap enfora: feia ull de gat)
    pest = []
    for e in K.E:
        s = 1 if e[0] > 0 else -1
        pts = []
        for t in np.linspace(-.92, 1, 14):
            dx = t * AMPLE; up, _ = obertura(t); rl = R_ULL + LID * .7
            y = e[1] - math.sqrt(max(rl * rl - dx * dx - up * up, 1e-8))
            pts.append(Vector((e[0] + s * dx, y - .0004, e[2] + up + .0002)))
        pest.append(pts)
    # les celles: fines i arquejades, sobre la pell
    celles = []
    for e in K.E:
        s = 1 if e[0] > 0 else -1; pts = []
        for u in np.linspace(0, 1, 10):
            x = s * (.010 + .036 * u); z = 1.6285 + .0045 * math.sin(math.pi * min(1, u / .6) * .5) - .004 * max(0, u - .6) / .4
            pts.append((K.davant(x, z, .0002), .0019 - .0008 * u))
        celles.append(pts)
    return o, ulls_o, pest, celles
