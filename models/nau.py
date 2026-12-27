"""
La Llavor, clavada a la falda: la nau de prop, amb la carlinga oberta, el solc que ha fet, la runa i el paracaigudes de frenada.

    blender -b -P models/nau.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/nau.py                                                 public/nau: nau.glb i les textures

Les mides són les de la Llavor de Vesper × 0,739 (la mateixa silueta i els mateixos colors). Coordenades de la nau, en metres: x a la dreta,
y amunt, z cap a popa. Es modela dreta i `POSE` la clava (la mateixa posició que a lloc.ts). Les del lloc: l'origen és a terra, sota la nau.

El terra (`solc`) i la runa es modelen plans: el joc hi suma l'alçada del terreny de cada punt (zones.ts).
"""
import math, os, sys, random
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import textos
import carrer as K
from cuina import G, M, P, S, b, torn, tub, tela, obj
from carrer import F
from textos import text

NAU, VIDRE, SOLC, RUNA, GRA, TAPA = [], [], [], [], [], []
C.LLEU = True
POSE = Matrix.Translation((0, .75, 0)) @ Euler((-.16, .35, .12), 'ZXY').to_matrix().to_4x4()      # com rotation 'YXZ' de three
A = .35                                                            # cap on apunta: el solc va enrere, (sin A, cos A)
LARG = (-7., 33., 6.5)                                             # el solc: de davant la proa fins a darrere, i mig ample
rnd = random.Random(8)


# ─── Materials ─────────────────────────────────────────────────────────────────

def pintura(nom, a, b_, sota='#6f7274', quant=.5, junts=True, sutge=0., rug=.42):
    """Pintura de nau: to, ratllades cap a popa, vores pelades, junts de planxa amb reblons, regalims, sutge i fang."""
    g = G(nom); x, y, z = Z.loc(g); w = g.xyz()[2]; at = g.n('ShaderNodeAttribute', attribute_name='loc').outputs['Vector']
    def sor(esc, det, estira=(1, 1, 1), rg=.6):
        v = g.n('ShaderNodeVectorMath', operation='MULTIPLY'); g.l(at, v.inputs[0]); v.inputs[1].default_value = estira; t = g.n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = esc; t.inputs['Detail'].default_value = det; t.inputs['Roughness'].default_value = rg; g.l(v.outputs[0], t.inputs['Vector']); return t.outputs[0]
    n1, n2, n3 = sor(1.3, 5), sor(9, 7, rg=.68), sor(3.1, 8, rg=.7); col = g.mes(g.rampa(n1, .35, .65), a, b_)
    pla_ = g.n('ShaderNodeTexWhiteNoise')                                                           # cada planxa, d'un to
    c = g.n('ShaderNodeCombineXYZ'); g.l(g.op('FLOOR', g.op('MULTIPLY', y, 1.35)), c.inputs[0]); g.l(g.op('FLOOR', g.op('MULTIPLY', z, 1.9)), c.inputs[1]); g.l(g.op('SIGN', x), c.inputs[2]); g.l(c.outputs[0], pla_.inputs[0])
    col = g.mes(g.op('MULTIPLY', pla_.outputs['Value'], .22), col, sota)
    rat = g.op('MULTIPLY', g.rampa(sor(1., 4, (22, .9, 22), .7), .60, .64), g.rampa(n3, .42, .60)); fre = g.op('MULTIPLY', rat, g.rampa(w, 1.5, .4, .25, 1.))
    pe = g.op('MAXIMUM', g.rampa(g.op('ADD', n3, g.op('MULTIPLY', g.vora(.03), .22)), .78 - .16 * quant, .80 - .16 * quant), g.op('MULTIPLY', fre, .85))
    vo2 = g.rampa(g.op('ADD', n3, g.op('MULTIPLY', g.vora(.03), .22)), .755 - .16 * quant, .77 - .16 * quant)
    col = g.mes(vo2, col, g.mes(.35, a, '#8f5a44')); col = g.mes(pe, col, g.mes(n2, sota, '#9aa0a3'))
    alt = g.op('SUBTRACT', g.op('MULTIPLY', n1, .3), g.op('MULTIPLY', pe, .35)); jt = 0.
    if junts:
        for q, p in ((y, 1.35), (z, 1.9)):
            d = g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', q, p)), .5)); e = g.op('SUBTRACT', .5, d); r = g.rampa(e, .010 * p, .004 * p); jt = g.op('MAXIMUM', jt, r) if hasattr(jt, 'node') else r
            al = g.op('FRACT', g.op('MULTIPLY', z if q is y else y, 13.)); pt = g.op('SQRT', g.op('ADD', g.op('POWER', g.op('MULTIPLY', g.op('SUBTRACT', al, .5), 1 / 13), 2.), g.op('POWER', g.op('SUBTRACT', g.op('DIVIDE', e, p), .030), 2.)))
            re = g.rampa(pt, .008, .005); alt = g.op('ADD', alt, g.op('MULTIPLY', re, .6)); col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', pt, .010)), .004, .0), .4), col, '#3a3733')
        col = g.mes(g.op('MULTIPLY', jt, .85), col, '#24262a'); alt = g.op('SUBTRACT', alt, g.op('MULTIPLY', jt, 1.4))
        reg = g.op('MULTIPLY', g.rampa(sor(1., 4, (7, 7, .6)), .55, .75), .35); col = g.mes(reg, col, '#6d6256')
    if sutge:
        s = g.rampa(g.op('ADD', y, g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), 1.2)), -.9, -2.3, 0, sutge); s = g.op('MULTIPLY', s, g.rampa(x, -.2, .9, .45, 1.)); col = g.mes(s, col, g.mes(n2, '#15130f', '#2d2720'))
    fa = g.rampa(g.op('ADD', w, g.op('MULTIPLY', g.op('SUBTRACT', n3, .5), 1.3)), .52, .18); esq = g.op('MULTIPLY', g.rampa(sor(26, 3), .64, .68), g.rampa(w, 1.6, .2)); fa = g.op('MAXIMUM', fa, esq)
    col = g.mes(g.op('MULTIPLY', fa, .92), col, g.mes(n2, '#564f45', '#7d7467')); alt = g.op('ADD', alt, g.op('MULTIPLY', fa, g.op('MULTIPLY', n2, 1.1)))
    M[nom] = g.fi(col, g.op('ADD', rug, g.op('MULTIPLY', g.op('MAXIMUM', fa, pe), .3)), alt, .006, pols=.55, brut=.7)


def mats():
    K.mats()
    pintura('casc', '#cfc8ba', '#e3ddcf', quant=.45, sutge=.55); pintura('mari', '#262a44', '#343a5b', '#7b7f85', .6, sutge=1.1, rug=.38); pintura('coralp', '#c25a3c', '#d8704e', '#8b8378', .5, False, rug=.45)
    pintura('fosc', '#2b2c30', '#3b3c40', '#85888a', .35, False, .5, rug=.5)
    def simple(nom, a, b_, rug, esc=6, gruix=.0006, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    simple('cabina', '#2e3032', '#414345', .7, gasta='#8a8d8f', quantgasta=.5, pols=.2); simple('cuir', '#5c3724', '#7d4f34', .55, 4, .004, gasta='#a88560', quantgasta=.7, pols=.25); simple('goma', '#1b1a19', '#2a2826', .85, pols=.5)
    simple('roca', '#45413b', '#6a6459', .92, 3, .008, pols=.22); simple('cremat', '#141210', '#37302a', .9, 9, .002, pols=.1); simple('corda', '#b9ab8d', '#d3c7aa', .9, 30, .002, pols=.3); simple('taronja', '#c8652f', '#db7c42', .6, gasta='#4a3a30', quantgasta=.6)
    # la telaallons crema i corall
    g = G('para'); x, y, z = Z.loc(g); an = g.n('ShaderNodeMath', operation='ARCTAN2'); g.l(x, an.inputs[0]); g.l(y, an.inputs[1]); s = g.op('FRACT', g.op('MULTIPLY', g.op('ADD', an.outputs[0], math.pi), 8 / (2 * math.pi)))
    col = g.mes(g.rampa(s, .49, .51), '#d9cfb8', '#c8654a'); cu = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', s, 2.)), .5)), .47, .49); col = g.mes(g.op('MULTIPLY', cu, .5), col, '#6c5f50'); col = g.mes(g.rampa(g.soroll(2.4, 7), .50, .72, 0, .65), col, '#8e8474')
    M['para'] = g.fi(col, .9, g.soroll(60, 3), .0012, pols=.45, brut=.5)
    # la terra remoguda: fosca i humida al mig, amb terrossos, i esquitxada cap enfora
    g = G('solcm'); x, y, _ = g.xyz(); n0, n1, n2 = g.soroll(.5, 6), g.soroll(2.4, 9, .68), g.soroll(11, 8, .7); ca, sa = math.cos(A), math.sin(A)
    lat = g.op('SUBTRACT', g.op('MULTIPLY', x, ca), g.op('MULTIPLY', g.op('MULTIPLY', y, -1.), sa)); llarg = g.op('ADD', g.op('MULTIPLY', x, sa), g.op('MULTIPLY', g.op('MULTIPLY', y, -1.), ca)); la = g.op('ABSOLUTE', lat)
    sec = g.mes(g.rampa(n1, .35, .68), '#6d6559', '#968c7d'); hum = g.mes(g.rampa(n1, .32, .66), '#2e2821', '#57493b'); dins = g.rampa(g.op('ADD', la, g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), 2.4)), 3.1, 1.5)
    col = g.mes(dins, sec, hum); est = g.rampa(g.soroll(1., 5, .6), .4, .6)
    v = g.n('ShaderNodeCombineXYZ'); g.l(g.op('MULTIPLY', lat, 7.), v.inputs[0]); g.l(g.op('MULTIPLY', llarg, .35), v.inputs[1]); t = g.n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 6; g.l(v.outputs[0], t.inputs['Vector'])
    ra = g.op('MULTIPLY', g.op('MULTIPLY', g.rampa(t.outputs[0], .46, .60), g.rampa(la, 1.7, 1.2)), g.rampa(llarg, -3., -1.)); col = g.mes(g.op('MULTIPLY', ra, .6), col, g.mes(n2, '#6b5c4b', '#87765f'))       # les rascades del ventre
    cr = g.op('MULTIPLY', g.rampa(g.op('ADD', la, g.op('MULTIPLY', n1, 1.5)), 2.4, 1.2), g.op('MULTIPLY', g.rampa(llarg, 9, 1), g.rampa(n0, .35, .6))); col = g.mes(g.op('MULTIPLY', cr, .7), col, '#171411')                   # i la terra cremada de darrere els motors
    vo = g.n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 5; g.l(g.pos, vo.inputs['Vector']); te = g.op('MULTIPLY', g.rampa(g.op('ADD', vo.outputs['Distance'], g.op('MULTIPLY', n2, .3)), .46, .22), g.rampa(g.xyz(vo.outputs['Color'])[0], .62, .9)); col = g.mes(g.op('MULTIPLY', te, .45), col, g.mes(n2, '#4a4034', '#8d806e'))
    M['solcm'] = g.fi(col, .95, g.op('ADD', g.op('ADD', g.op('MULTIPLY', n2, .8), g.op('MULTIPLY', te, .4)), g.op('MULTIPLY', t.outputs[0], g.op('MULTIPLY', ra, .8))), .035, brut=.5, pols=0.)


# ─── La nau ────────────────────────────────────────────────────────────────────

# seccions: z, mig ample, mig alt, centre (y), exponent (2, rodó; 4, gairebé quadrat)
SEC = [(-4.02, .02, .02, -.05, 2), (-3.98, .20, .18, -.05, 2), (-3.88, .42, .38, -.04, 2), (-3.60, .74, .66, -.02, 2), (-3.2, .89, .79, 0, 2.05), (-2.8, .96, .86, 0, 2.1), (-2.2, 1.0, .885, 0, 2.2), (-1.7, 1.01, .88, 0, 2.5),
       (-1.45, 1.04, .86, .01, 3.2), (-1.2, 1.07, .83, .03, 4.), (0., 1.075, .825, .04, 4.4), (1.2, 1.065, .82, .04, 4.4), (1.6, .99, .78, .02, 4.), (1.86, .90, .72, 0, 3.6), (1.92, .84, .66, 0, 3.4)]


def sec(z):
    for A_, B in zip(SEC, SEC[1:]):
        if A_[0] <= z <= B[0]: t = (z - A_[0]) / (B[0] - A_[0]); return [a + (b_ - a) * t for a, b_ in zip(A_[1:], B[1:])]
    return SEC[-1][1:]


def pell(z, ang, fora=0.):
    """Un punt del casc: z i l'angle (0 a dalt, cap a la dreta)."""
    a, c, y, n = sec(z); s, k = math.sin(ang), math.cos(ang); q = lambda v: math.copysign(abs(v) ** (2 / n), v); return (q(s) * (a + fora), y + q(k) * (c + fora), z)


def dalt(x, z): a, c, y, n = sec(z); return y + c * max(0, 1 - min(1, abs(x) / a) ** n) ** (1 / n)


def casc():
    zs = [];
    for A_, B in zip(SEC, SEC[1:]): m = max(1, math.ceil((B[0] - A_[0]) / .11)); zs += [A_[0] + (B[0] - A_[0]) * k / m for k in range(m)]
    zs.append(SEC[-1][0]); bm = bmesh.new(); N = 72; R = []
    for z in zs:
        fila = []
        for k in range(N):
            p = Vector(pell(z, 2 * math.pi * k / N)); q = p.copy()
            bony = max(0, min(1, (-2.5 - z) / 1.2)) * max(0, min(1, (.35 - p.y) / .7)); q += noise.noise_vector(p * 2.3) * .10 * bony; q.y += .05 * bony       # la proa, bonyeguda per sota
            q += noise.noise_vector(p * 1.7 + Vector((4, 0, 0))) * .008; fila.append(bm.verts.new(P(*q)))
        R.append(fila)
    for A_, B in zip(R, R[1:]):
        for k in range(N): bm.faces.new((A_[k], A_[(k + 1) % N], B[(k + 1) % N], B[k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = obj('casc', bm, 'casc', True, NAU)
    e = []
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    for v in bm.verts: v.co = P(v.co.x * .56, .45 + v.co.z * (.68 if v.co.z < 0 else .9), -2.96 + v.co.y * .90)
    e.append(obj('t', bm, 'cabina', True, []))
    e.append(b(-1.05, -.16, -.56, .44, .62, .78, 'cabina', .02, on=[]))                # el registre del costat, obert
    e.append(b(.40, -.20, 1.92, .46, .46, .28, 'fosc', .04, on=[]))                      # la boca del dipòsit, a popa
    for s in (-1, 1): e.append(b(s * .45, .70, .35, .34, .4, .7, 'fosc', .02, on=[]))    # les reixes del llom
    for q in e: q.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(q.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(q.data); bm.free()
    Z.talla(o, e); return o


def anell(z, mat, r=.012, fora=.0, a0=0., a1=2 * math.pi, n=64): tub([pell(z, a0 + (a1 - a0) * k / n, fora) for k in range(n + 1)], r, mat, NAU, .01, 8)


def cinta(z0, z1, mat, fora=.006, a0=0., a1=2 * math.pi, n=72):
    """Una banda pintada que abraça el casc."""
    bm = bmesh.new(); m = max(2, int((z1 - z0) / .1) + 1); V = [[bm.verts.new(P(*pell(z0 + (z1 - z0) * j / m, a0 + (a1 - a0) * k / n, fora))) for k in range(n + 1)] for j in range(m + 1)]
    for j in range(m):
        for k in range(n): bm.faces.new((V[j][k], V[j][k + 1], V[j + 1][k + 1], V[j + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    f = bm.faces[:][0]; c = f.calc_center_median(); bm.normal_update()
    if f.normal.dot(Vector((c.x, 0, c.z))) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return obj('cinta', bm, mat, True, NAU)


def carlinga():
    """La bombolla, oberta: el marc és de la nau i el vidre, una malla a part (el joc hi posa el reflex)."""
    cx = lambda a: (.575 * math.sin(a), -2.96 - .915 * math.cos(a)); vora = [(x, dalt(x, z) + .012, z) for x, z in [cx(2 * math.pi * k / 56) for k in range(57)]]; tub(vora, .032, 'fosc', NAU, .01, 10); tub([(x * .93, y - .03, -2.96 + (z + 2.96) * .95) for x, y, z in vora], .022, 'goma', NAU, .01, 8)
    e0 = len(NAU); TOP = 1.12
    def el(t, h): x, z = cx(t); c, q = math.cos(h), math.sin(h); y = dalt(x, z) + .05; return (x * 1.03 * c, y + (TOP - y) * q, -2.96 + (z + 2.96) * 1.02 * c)      # de la vora (h = 0) al punt més alt
    n, m = 64, 18; bm = bmesh.new(); V = [[bm.verts.new(P(*el(2 * math.pi * i / n, math.pi / 2 * j / m))) for i in range(n)] for j in range(m)]; top = bm.verts.new(P(*el(0, math.pi / 2)))
    for j in range(m - 1):
        for i in range(n): bm.faces.new((V[j][i], V[j][(i + 1) % n], V[j + 1][(i + 1) % n], V[j + 1][i]))
    for i in range(n): bm.faces.new((V[-1][i], V[-1][(i + 1) % n], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('vidre', bm, 'esmalt', True, VIDRE)
    tub([el(2 * math.pi * k / 56, 0) for k in range(57)], .030, 'casc', NAU, .01, 10)
    for t in (0., 1.15, -1.15): a = [el(0, math.pi / 22 * k) if k <= 11 else el(math.pi, math.pi / 22 * (22 - k)) for k in range(23)] if t == 0 else [el(t, math.pi / 28 * k) for k in range(15)]; tub(a, .018, 'casc', NAU, .01, 8)
    b(0, TOP - .005, -2.96, .10, .05, .16, 'casc', .012, on=NAU); Z.recta(NAU[e0:] + VIDRE, (.92, 0, 0), (0, .03, .02), (0, .86, -2.05))
    for s in (-1, 1): tub([(s * .42, .78, -2.35), (s * .42, 1.30, -2.02)], .016, 'acer', NAU); tub([(s * .42, .62, -2.45), (s * .42, 1.02, -2.2)], .024, 'fosc', NAU)
    torn(-.12, .84, -2.06, [(.03, 0), (.03, .24)], 'acer', 12, (1, 0, 0), NAU)
    # a dins: seient de cuir, quadre, palanca i pedals
    s0 = len(NAU)
    rot = lambda y, z, r, w: torn(-w / 2, y, z, [(0, 0), (r * .6, .008), (r * .92, .03), (r, .07), (r, w - .07), (r * .92, w - .03), (r * .6, w - .008), (0, w)], 'cuir', 18, (1, 0, 0), NAU)
    b(0, -.22, -2.75, .50, .09, .54, 'cabina', .02, on=NAU); b(0, -.12, -2.45, .46, .66, .04, 'cabina', .02, on=NAU, tomba=.22)
    for k in range(5): rot(-.10 + .006 * k * (4 - k), -2.97 + .105 * k, .062, .46)                     # coixins de rotlle, seient i respatller
    for k in range(6): rot(-.02 + .105 * k, -2.52 + .024 * k, .060, .44)
    rot(.63, -2.36, .075, .28)
    for s in (-1, 1): tela(lambda p, t, s=s: (s * (.10 + .02 * math.sin(t * 5)) + (p - .5) * .045, .56 - .60 * t, -2.47 - .10 * t - .035 - .02 * math.sin(t * 9)), 2, 16, 'taronja', .004, NAU)
    b(0, .06, -3.50, .86, .36, .26, 'cabina', .05, on=NAU, tomba=.25); b(0, .40, -3.46, .78, .05, .34, 'goma', .02, on=NAU)
    for x, y, r in ((-.28, .27, .055), (-.14, .28, .065), (.02, .28, .065), (.16, .27, .05), (.28, .25, .04), (-.22, .14, .035), (-.10, .13, .035), (.10, .13, .035)):
        torn(x, y, -3.385 + (.27 - y) * .25, [(r, 0), (r, .014), (r * .86, .016), (r * .84, .010), (0, .010)], 'acer', 20, (0, .25, 1), NAU); torn(x, y, -3.374 + (.27 - y) * .25, [(r * .83, 0), (0, .001)], 'esmalt' if r > .045 else 'taronja', 16, (0, .25, 1), NAU)
    tub([(0, -.30, -3.12), (0, -.05, -3.06), (0, .05, -3.0)], .016, 'acer', NAU); torn(0, .03, -3.0, [(.022, 0), (.027, .04), (.022, .10), (0, .12)], 'goma', 14, None, NAU)
    b(-.40, -.02, -2.95, .12, .10, .55, 'cabina', .02, on=NAU); tub([(-.40, .07, -3.02), (-.40, .18, -3.08)], .010, 'acer', NAU); torn(-.40, .17, -3.08, [(0, 0), (.024, .012), (.024, .035), (0, .046)], 'taronja', 12, None, NAU)
    for k in range(4): b(-.40, .075, -2.90 + .06 * k, .05, .02, .025, ['esmalt', 'taronja', 'esmalt', 'tub'][k], .004, on=NAU)


def motor(s):
    """Una gòndola: boca amb àleps, carcassa en trams, anell, radiador i tovera. La de la dreta és la cremada, amb una planxa arrencada."""
    X, Y = s * 2.03, .07; ez = (0, 0, 1); j = len(NAU)
    torn(X, Y, -.42, [(.40, .10), (.44, .03), (.49, 0), (.545, .03), (.575, .10), (.590, .22), (.590, .74)], 'mari', 48, ez, NAU, tapa=False); torn(X, Y, -.42, [(.40, .10), (.385, .30), (.385, .70), (0, .70)], 'fosc', 40, ez, NAU)
    torn(X, Y, -.30, [(0, 0), (.06, .05), (.11, .16), (.12, .5)], 'acer', 24, ez, NAU, tapa=False)
    for k in range(17):
        a = 2 * math.pi * k / 17; c, q = math.cos(a), math.sin(a); d = .09; tela(lambda r, t, c=c, q=q: (X + c * (.11 + .275 * r) - q * d * (t - .5), Y + q * (.11 + .275 * r) + c * d * (t - .5), -.06 + .07 * t + .03 * r), 5, 2, 'acer', .006, NAU)
    torn(X, Y, .34, [(.596, 0), (.612, .015), (.612, .165), (.596, .18)], 'coralp', 48, ez, NAU, tapa=False)
    torn(X, Y, .52, [(.590, 0), (.590, .02), (.580, .03), (.590, .04), (.592, .70), (.580, .71), (.592, .72), (.590, 1.05), (.560, 1.18), (.53, 1.24)], 'mari', 48, ez, NAU, tapa=False)
    torn(X, Y, 1.72, [(.50, 0), (.53, .03), (.485, .08), (.47, .16), (.51, .36), (.565, .62), (.585, .80), (.57, .805), (.545, .62), (.49, .36), (.42, .12), (0, .10)], 'cremat' if s > 0 else 'fosc', 48, ez, NAU)
    for k in range(20): a = 2 * math.pi * k / 20; tub([(X + math.cos(a) * r, Y + math.sin(a) * r, z) for r, z in ((.485, 1.86), (.52, 2.08), (.575, 2.34), (.592, 2.50))], .009, 'acer' if s < 0 else 'cremat', NAU, .02, 6)
    for z in (.49, 1.22): torn(X, Y, z, [(.592, 0), (.604, .006), (.604, .034), (.592, .04)], 'fosc', 48, ez, NAU, tapa=False)
    # el radiador de dalt i els tubs
    b(X, .60, 1.18, .05, .64, 1.18, 'fosc', .012, on=NAU)
    for k in range(13): b(X, .66, .66 + k * .088, .13, .50, .012, 'fosc', .003, on=NAU)
    b(X, 1.23, 1.18, .09, .04, 1.2, 'mari', .012, on=NAU)
    for k in (0, 1): tub([(s * 1.42, .22 + .09 * k, 1.0 + .16 * k), (s * 1.62, .40 + .10 * k, 1.0 + .16 * k), (s * 1.85, .64 + .05 * k, 1.0 + .16 * k), (X, .70 + .05 * k, 1.0 + .16 * k)], .020, ['coure', 'acer'][k], NAU, .07)
    # el braç
    b(s * 1.36, -.06, 1.18, .92, .30, .80, 'fosc', .07, on=NAU); b(s * 1.36, .23, 1.18, .66, .03, .52, 'acer', .008, on=NAU); b(s * 1.12, -.12, 1.18, .12, .42, .92, 'casc', .03, on=NAU)
    b(s * 2.64, .02, .45, .07, .12, .16, 'fosc', .012, on=NAU)                          # el suport del llum de posició
    if s > 0:                                                                                # la planxa arrencada: s'hi veuen els tubs
        for k in range(6): a = -.15 + .13 * k; tub([(X + math.cos(a) * .605, Y + math.sin(a) * .605, .78), (X + math.cos(a) * .62, Y + math.sin(a) * .62, .95), (X + math.cos(a + .06) * .62, Y + math.sin(a + .06) * .62, 1.15)], .016, ['coure', 'tub', 'acer', 'goma', 'coure', 'acer'][k], NAU, .05, 8)
        tela(lambda p, t: (X + math.cos(-.28 + .95 * t) * .598, Y + math.sin(-.28 + .95 * t) * .598, .74 + .46 * p), 4, 14, 'cremat', .006, NAU); tela(lambda p, t: (X + .62 + .24 * t ** 1.4 + .02 * p, Y - .24 - .20 * t + .08 * t * t * math.sin(p * 4), .74 + .46 * p), 8, 10, 'mari', .008, NAU)
        Z.recta(NAU[j:], (.05, -.07, .10), (0, -.05, 0), (1.2, .1, 1.2))


def nau():
    casc(); cinta(-1.27, -.97, 'coralp'); anell(-1.46, 'fosc', .010); anell(1.60, 'fosc', .012)
    for a in (-.42, .42): cinta(-.97, 1.58, 'coralp', .005, a - .035, a + .035, 3)
    carlinga(); motor(-1); motor(1)
    # el llom: reixes, caixes, agafadors, l'antena
    for s in (-1, 1):
        for k in range(8): b(s * .45, .79, .05 + k * .085, .33, .014, .055, 'fosc', .003, on=NAU, tomba=.5)
        tub([(s * .78, .80, -.75), (s * .80, .90, -.72), (s * .80, .90, -.42), (s * .78, .80, -.39)], .012, 'acer', NAU, .04)
    b(0, .84, -.55, .36, .07, .46, 'casc', .02, on=NAU); b(.05, .90, -.50, .12, .05, .16, 'fosc', .01, on=NAU); b(0, .83, 1.15, .52, .10, .34, 'fosc', .02, on=NAU)
    for k in range(3): torn(-.16 + .16 * k, .93, 1.15, [(.045, 0), (.045, .03), (.03, .045), (0, .05)], 'llauto', 16, None, NAU)
    torn(-.44, .80, 1.42, [(.045, 0), (.05, .04), (.02, .06), (.011, .10), (.007, .9), (0, .92)], 'acer', 12, (-.18, 1, .25), NAU); tub([(-.3, .86, 1.0), (-.44, .89, 1.2), (-.44, .84, 1.4)], .010, 'goma', NAU, .05)
    for s in (-1, 1):                                                                        # els motorets de control
        for z, y in ((-2.85, .22), (1.48, -.42)):
            b(s * (.91 if z < 0 else .99), y - .09, z, .16, .18, .22, 'fosc', .02, on=NAU)
            for k in (-1, 1): torn(s * (.98 if z < 0 else 1.06), y, z + k * .055, [(.018, 0), (.022, .02), (.038, .07), (.034, .07), (.015, .02), (0, .02)], 'acer', 14, (s, 0, 0), NAU)
    # el registre de l'esquerra (la vàlvula d'encebar): tapa abaixada, manòmetre i tubs
    X = -1.03
    for k, (z, m) in enumerate(((-.84, 'coure'), (-.72, 'tub'), (-.34, 'acer'))): tub([(X + .10, -.14, z), (X + .10, .14, z), (X + .10, .22, z + .10), (X + .02 + .04 * k, .42, z + .10)], .022, m, NAU, .06)
    tub([(X + .07, .02, -.90), (X + .07, .02, -.22)], .030, 'llauto', NAU); torn(X + .07, .02, -.56, [(.05, -.06), (.055, -.05), (.055, .05), (.03, .07), (.03, .13), (.05, .14), (.05, .17), (0, .175)], 'llauto', 20, None, NAU)
    torn(X + .06, .30, -.50, [(.085, 0), (.085, .05), (.074, .055), (.072, .045), (0, .045)], 'llauto', 28, (-1, 0, 0), NAU); torn(X + .014, .30, -.50, [(.071, 0), (0, .001)], 'esmalt', 24, (-1, 0, 0), NAU); tub([(X + .008, .30, -.50), (X + .008, .262, -.545)], .004, 'vermell', NAU, n=6)
    for y, h, z, d in ((-.19, .03, -.56, .86), (.46, .03, -.56, .86), (-.17, .64, -.97, .035), (-.17, .64, -.15, .035)): b(-1.085, y, z, .035, h, d, 'fosc', .008, on=NAU)
    b(-1.34, -.22, -.56, .50, .022, .76, 'casc', .008, on=NAU); b(-1.34, -.195, -.56, .40, .012, .62, 'fosc', .004, on=NAU); tub([(-1.08, .10, -.20), (-1.36, -.04, -.19), (-1.54, -.18, -.2)], .004, 'acer', NAU, .1, 5)
    # popa: la boca del dipòsit, una trapa i el ganxo del paracaigudes
    torn(.40, .03, 1.80, [(.15, 0), (.15, .10), (.12, .115), (.12, .16), (.10, .17), (0, .17)], 'tub', 32, (0, 0, 1), NAU); b(.40, .005, 1.965, .22, .05, .025, 'acer', .008, on=NAU)
    for k in range(6): a = k * math.pi / 3; torn(.40 + math.cos(a) * .19, .03 + math.sin(a) * .19, 1.79, [(.016, 0), (.016, .02), (0, .022)], 'acer', 6, (0, 0, 1), NAU)
    b(-.36, -.28, 1.915, .56, .60, .03, 'casc', .02, on=NAU); tub([(-.20, -.10, 1.94), (-.20, -.10, 1.98), (-.20, .14, 1.98), (-.20, .14, 1.94)], .012, 'acer', NAU, .02)
    for y in (-.2, .2): b(-.645, y, 1.93, .03, .10, .04, 'fosc', .006, on=NAU)
    torn(-.02, .42, 1.90, [(.06, 0), (.06, .05), (.03, .06), (.03, .10), (0, .11)], 'acer', 16, (0, 0, 1), NAU)
    for s in (-1, 1):                                                                        # el nom, enganxat a la corba del casc
        g = F(0, -2.03, s * math.pi / 2, NAU)
        for t, y, m in ((text('llavor'), .30, .21), (text('cantimplora'), .145, .062)):
            o = F(0, -2.03, s * math.pi / 2, NAU).text(t, 0, y, 0, m, 'lletrafosca')
            surt = lambda v, y_: (lambda a, c, cy, n: a * max(0, 1 - min(1, abs(y_ - cy) / c) ** n) ** (1 / n) + .004)(*sec(v))
            for q in o.data.vertices: a, c, cy, n = sec(-q.co.y); q.co.x = s * (a * max(0, 1 - min(1, abs(q.co.z - cy) / c) ** n) ** (1 / n) + .004 + abs(q.co.x) * .5)
            r = textos.RETOLS[o['retol']]; [setattr(e, 'vector', (e.vector[0], e.vector[1], s * q.co.x)) for e, q in zip(o.data.attributes['retol'].data, o.data.vertices)]      # (enganxat al casc: quant surt a cada lloc, per a la llengua que sigui)
            NX, NY, X1, Y1 = 41, 11, 5.5 * m, m * .5; r['relleu'] = dict(x=[-X1, X1], y=[-Y1, Y1], n=[NX, NY], h=[round(surt(-2.03 - s * (-X1 + 2 * X1 * i / (NX - 1)), y - Y1 + 2 * Y1 * k / (NY - 1)) + .001, 5) for k in range(NY) for i in range(NX)])
    # les potes de sota: una de doblegada, que surt per l'esquerra
    tub([(-.80, -.62, .95), (-1.15, -.72, 1.10), (-1.62, -.62, 1.36)], .045, 'acer', NAU, .08); tub([(-.78, -.55, 1.25), (-1.15, -.72, 1.12)], .025, 'coure', NAU); b(-1.70, -.72, 1.42, .34, .05, .22, 'fosc', .015, gir=.4, on=NAU, tomba=.35)


# ─── El lloc ───────────────────────────────────────────────────────────────────

def lloc(lat, ll):
    """De coordenades del solc (al costat, enrere) a les del lloc."""
    return lat * math.cos(A) + ll * math.sin(A), -lat * math.sin(A) + ll * math.cos(A)


S_ = lambda x, a, b_: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b_ - a))))


def alt(lat, ll):
    """El relleu de la terra remoguda: dos cavallons a banda i banda, i un munt davant la proa."""
    q = Vector((lat * .55, ll * .28, 0)); n = noise.noise(q); n2 = noise.noise(Vector((lat * 2.2, ll * 1.9, 3))); w = 1.75 + .35 * noise.noise(Vector((0, ll * .22, 7))) + .25 * S_(ll, 4, 30) * -1; la = abs(lat)
    cav = math.exp(-((la - w - .55) / .52) ** 2) * (.36 + .22 * n) * S_(ll, -1.5, 3.) * S_(ll, 32, 22) * (1 + .5 * noise.noise(Vector((math.copysign(9, lat), ll * .5, 1))))
    d = math.hypot(lat * .85, (ll + 4.1) * 1.); proa = .68 * math.exp(-((d - .75) / .85) ** 2) * S_(ll, -2.2, -3.6)
    sota = 1 - .95 * S_(la, 1.0, .62) * S_(ll, -4.0, -3.5) * S_(ll, 2.4, 1.4)
    h = (cav + proa) * sota * (1 + .35 * n2) + .03 + .025 * n2 * S_(la, 5.5, 3.5); return h * S_(la, 6.4, 4.2) * S_(ll, -6.9, -5.4) * S_(ll, 32.9, 30.) + .012


def solc():
    l0, l1, w = LARG; nx, nz = 52, 150; bm = bmesh.new(); V = []
    for j in range(nz + 1):
        ll = l0 + (l1 - l0) * j / nz; V.append([])
        for i in range(nx + 1): lat = -w + 2 * w * i / nx; u, v = lloc(lat, ll); V[-1].append(bm.verts.new(P(u, alt(lat, ll), v)))
    for j in range(nz):
        for i in range(nx): bm.faces.new((V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    obj('solc', bm, 'solcm', True, SOLC)


def terros(lat, ll, r, mat, on, aixafa=.7):
    u, v = lloc(lat, ll); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1 if r < .05 else 2 if r < .12 else 4, radius=1); s = rnd.random() * 99
    for q in bm.verts: q.co *= r * (1 + .5 * noise.noise(q.co * 1.4 + Vector((s, 0, 0))) + .12 * noise.noise(q.co * 2.6 + Vector((0, s, 0))) + .025 * noise.noise(q.co * 9)); q.co.z *= aixafa
    bm.transform(Matrix.Translation(P(u, alt(lat, ll) + r * .25, v)) @ Matrix.Rotation(rnd.random() * 6, 4, 'Z')); obj('terros', bm, mat, True, on)


def runa():
    for k in range(300):
        s = rnd.choice((-1, 1)); ll = rnd.uniform(-5.5, 30); terros(s * abs(rnd.gauss(2.3, .8)) if ll > -2 else rnd.gauss(0, 1.7), ll, min(.17, .035 + abs(rnd.gauss(0, .05))), rnd.choice(('solcm', 'solcm', 'roca', 'roca')), GRA)
    for lat, ll, r in ((-2.9, 5.5, .34), (3.1, 9.2, .42), (2.7, 14.5, .30), (-3.2, 18.5, .46), (-1.9, -5.0, .38), (1.6, -5.4, .30), (3.0, 24., .36)): terros(lat, ll, r, 'roca', RUNA, .62)
    def solt(lat, ll, peces, gir=(0, 0, 0), puja=0.):
        u, v = lloc(lat, ll); Z.recta(peces, gir, (u, alt(lat, ll) + puja, v)); RUNA.extend(peces)
    # la planxa que falta a la gòndola, una aleta del radiador, una ampolla d'aire, la caixa d'eines i el casc
    q = []; tela(lambda p, t: ((p - .5) * .62, .16 * math.sin(math.pi * t) + .05 * math.sin(p * 6) * t, (t - .5) * .75), 14, 14, 'mari', .010, q); solt(2.9, 6.4, q, (.25, .9, .18), .02)
    q = []; b(0, 0, 0, .05, .55, 1.0, 'fosc', .012, on=q); [b(0, .04, -.42 + k * .094, .12, .44, .012, 'fosc', .003, on=q) for k in range(10)]; solt(-2.5, 11.4, q, (0, .5, 1.25), .05)
    q = []; torn(0, 0, 0, [(.0, 0), (.09, .02), (.13, .07), (.13, .55), (.09, .62), (.03, .64), (.03, .69), (.045, .70), (.045, .74), (0, .745)], 'taronja', 26, (1, 0, 0), q); torn(.28, 0, 0, [(.133, 0), (.133, .06)], 'fosc', 26, (1, 0, 0), q); solt(-2.6, 4.2, q, (0, .7, .12), .12)
    q = []; b(0, 0, 0, .52, .20, .26, 'coralp', .02, on=q); b(0, .20, -.20, .52, .05, .26, 'coralp', .015, on=q, tomba=1.2); b(0, .185, 0, .47, .02, .21, 'cabina', 0, on=q); tub([(-.16, .10, .14), (-.16, .10, .17), (.16, .10, .17), (.16, .10, .14)], .010, 'acer', q, .02)
    for k, (x, g_) in enumerate(((-.15, .1), (-.05, -.2), (.08, .15), (.17, 0))): tub([(x, .215, -.09), (x + g_ * .5, .225, .09)], .012, ['acer', 'vermell', 'acer', 'ferro'][k], q)
    solt(-3.15, -1.5, q, (0, .5, .02), .0)
    q = []; tub([(0, .02, 0), (.10, .03, .06), (.22, .02, .03)], .013, 'acer', q); torn(.22, .0, .03, [(.03, 0), (.03, .03)], 'acer', 6, None, q); solt(-2.75, -1.2, q)
    paracaigudes()


def paracaigudes():
    """Estès a la falda, desinflat: plecs radials i vores que s'arrosseguen, i els cordons fins a popa."""
    n, m = 128, 22; c_lat, c_ll = .7, 25.5; R = 2.9; bm = bmesh.new(); V = []
    def punt(i, j):
        a = 2 * math.pi * i / n; t = j / m; r = R * t * (1 + .16 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 2.)))); x, z = math.cos(a) * r, math.sin(a) * r * 1.15 + .5 * t
        pl = abs(math.sin(a * 8 + 1.6 * noise.noise(Vector((x * .5, z * .5, 1.)))))
        h = .05 + .50 * math.exp(-((x + .5) ** 2 + (z - .6) ** 2) / 1.4) * (1 + .5 * noise.noise(Vector((x, z, 4)))) + .30 * math.exp(-((x - 1.2) ** 2 + (z + .9) ** 2) / .8) + (.20 * pl ** .6 * t ** .7 + .07 * noise.noise(Vector((x * 3, z * 3, 0)))) * (1 - .55 * t ** 4)
        return x, z, max(.035, h)
    def vert(i, j): x, z, h = punt(i, j); u, v = lloc(c_lat + x, c_ll + z); return bm.verts.new(P(u, alt(c_lat + x, c_ll + z) + h, v)), (x, z)
    L = []
    for j in range(1, m + 1):
        fila = []
        for i in range(n): v, q = vert(i, j); fila.append(v); L.append((math.cos(2 * math.pi * i / n) * j, math.sin(2 * math.pi * i / n) * j, 0))
        V.append(fila)
    c, _ = vert(0, 0); L.append((0, 0, 0))
    for i in range(n): bm.faces.new((c, V[0][i], V[0][(i + 1) % n]))
    for j in range(m - 1):
        for i in range(n): bm.faces.new((V[j][i], V[j + 1][i], V[j + 1][(i + 1) % n], V[j][(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.verts.index_update(); o = obj('para', bm, 'para', True, RUNA); o.data.attributes.new('loc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [k for q in L for k in q])
    nus = (.25, 17.2)
    for k in range(12):
        a = math.pi * (1.08 + .84 * k / 11); x, z = math.cos(a) * R * 1.02, math.sin(a) * R * 1.15 + .5; p0 = (c_lat + x, c_ll + z); pts = []
        for i in range(15): t = i / 14; la, ll = p0[0] + (nus[0] - p0[0]) * t + .25 * math.sin(t * 7 + k) * math.sin(math.pi * t), p0[1] + (nus[1] - p0[1]) * t; u, v = lloc(la, ll); pts.append((u, alt(la, ll) + .02 + .02 * (k % 3), v))
        tub(pts, .007, 'corda', RUNA, .1, 5)
    # la corda gran fa panxa cap a fora: no ha de passar per on es desperta l'Iri (de primera persona, sortia de sota la càmera)
    pop = POSE @ Vector((-.02, .42, 2.0)); pts = []
    for i in range(20): t = i / 19; la, ll = nus[0] * (1 - t) + .5 * math.sin(t * 9) * math.sin(math.pi * t) - 1.6 * math.sin(math.pi * t) ** .7, nus[1] + (3.4 - nus[1]) * t; u, v = lloc(la, ll); pts.append((u, alt(la, ll) + .03, v))
    tub(pts + [tuple(pop)], .016, 'corda', RUNA, .25, 8)


def main():
    mats(); nau(); Z.posa(NAU, POSE); Z.posa(VIDRE, POSE); solc(); runa()
    C.pla((-300, 0, -300), (300, 0, -300), (300, 0, 300), (-300, 0, 300), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    for o in RUNA + GRA + SOLC: Z.recorda(o)
    if '--render' in Z.ARGS:
        g = bpy.data.materials.new('v'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.55, .85, .8, 1); q.inputs['Transmission Weight'].default_value = 1; q.inputs['Roughness'].default_value = .03; q.inputs['IOR'].default_value = 1.05
        for o in VIDRE: o.data.materials[0] = g
        Z.imatges({'esq': ((-6.2, 2.1, -1.2), (-.4, .7, -.3), 50), 'proa': ((-4.2, 2.2, -7.0), (0, .7, -1.4), 48), 'popa': ((3.6, 2.2, 7.0), (.3, .6, 0), 50), 'cabina': ((-3.6, 2.5, -2.9), (-1., .7, -2.6), 45), 'solc': ((9.5, 5.5, 33), (4., 0, 12), 52), 'registre': ((-3.4, 1.7, -.6), (-.9, .75, -.2), 40)})
        return
    u = C.uneix; n, r, t, v, g = u(NAU, 'nau'), u(RUNA, 'runa'), u(SOLC, 'solc'), u(VIDRE, 'vidre'), u(GRA, 'gra')
    l0, l1, w = LARG
    def uv(q): x, z = q.x, -q.y; lat, ll = x * math.cos(A) - z * math.sin(A), x * math.sin(A) + z * math.cos(A); return (lat + w) / (2 * w), (ll - l0) / (l1 - l0)
    Z.cou('nau', {'nau': ([n], 4096, None), 'runa': ([r], 2048, None), 'gra': ([g], 1024, None), 'solc': ([t], 4096, uv)}, mats, [v])


main()
