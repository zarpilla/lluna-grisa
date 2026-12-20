"""
El taller, al costat de la cuina de la bomba, amb el mateix acabat i les mateixes eines (cuina.py: materials, formes i bake).

    blender -b -P models/taller.py -- --render carpeta [--rapid] [--sec] [--obert]   una imatge de control des de la càmera del joc
    blender -b -P models/taller.py                                                   public/taller: taller.glb i les textures
    blender -b -P models/taller.py -- --dibuix                                       els colors de la versió dibuixada

Coordenades i llum: com a cuina.py. La claror baixa pel forat de l'escala: es cou amb la trapa oberta, que és com s'hi entra.
"""
import math, os, sys, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuina as C
from cuina import G, M, P, FIX, MOB, TAPA, b, torn, tub, tela, pla, obj, hx, paret, finestra, tassa

C.OUT = os.path.join(C.AQUI, '..', 'public', 'taller'); C.NOM = 'taller'; C.AMAGA = ['armari']      # es cou amb l'armari obert: tancat, de dins no se'n veu res
C.CAM, C.MIRA, C.FOV = (2.0, 2.66, 2.92), (2.62, .95, -1.0), 57       # com a lloc.ts (CAMERES.taller)
C.PAPER = (2.70, 1.36, .59, .425)
C.GUARDA = lambda p: p.center.x > 3.36 and p.center.z > 2 and p.normal.z > .7 or p.center.z > 2.99      # els graons de dalt i la vora del forat es veuen des del terrat
U0, U1, V0, V1, H = .895, 4.685, -3.185, 3.185, 2.985
PE, DALT = 3.39, 3.262                                             # el costat de l'escala i el terrat
rnd = random.Random(5)


def planol():
    """El plànol de la canonada, clavat a la paret: de la bomba, arran de terra, fins a la clau de sota l'escala."""
    w, h = 1000, 720; y, x = np.mgrid[0:h, 0:w]; a = np.tile(hx('#2f5a78'), (h, w, 1)); bl = hx('#d9e2e0')
    a[(x % 40 < 2) | (y % 40 < 2)] = hx('#3b6885')
    def r(x0, y0, x1, y1, g=5, c=bl): x0, x1, y0, y1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1); a[y0 - g:y1 + g, x0 - g:x1 + g] = c
    def cx(x0, y0, x1, y1, g=5): r(x0, y0, x1, y0, g); r(x0, y1, x1, y1, g); r(x0, y0, x0, y1, g); r(x1, y0, x1, y1, g)
    cx(90, 110, 910, 600, 7); r(540, 110, 540, 400); r(540, 500, 540, 600)                                     # la casa, en planta
    cx(770, 130, 890, 400, 3)
    for k in range(9): r(770, 160 + k * 27, 890, 160 + k * 27, 2)                                                # l'escala
    cx(330, 130, 400, 180, 4); a[np.hypot(x - 365, y - 155) < 15] = bl; cx(150, 130, 270, 180, 3)               # la bomba i la pica
    g = hx('#e3b64c'); r(400, 150, 740, 150, 5, g); r(740, 150, 740, 250, 5, g); r(740, 250, 800, 250, 5, g)      # el tub
    d = np.hypot(x - 820, y - 250); a[(d < 34) & (d > 25)] = g; a[(d < 30) & ((abs(x - 820 - (y - 250)) < 5) | (abs(x - 820 + (y - 250)) < 5))] = g
    for k in range(5): r(120, 640 + k * 14, 120 + (300, 260, 310, 180, 90)[k], 640 + k * 14, 1)
    cx(640, 630, 910, 700, 2); r(660, 655, 850, 655, 2); r(660, 678, 800, 678, 1)
    return C.imatge('planol', a)


def mats():
    m = C.mats(); M.update(m); s = None
    def simple(nom, a, b_, rug, metall=0., esc=6, gruix=.0006, **k):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, metall, **k)
    # el terra: ciment allisat, amb juntes, olis i el camí gastat de l'escala al banc
    g = G('ciment'); x, y, _ = g.xyz(); n = g.soroll(1.3, 7, .62); col = g.mes(g.rampa(n, .3, .7), '#6f6a61', '#979186'); col = g.mes(g.rampa(g.soroll(7, 6), .5, .75, 0, .5), col, '#5a554d')
    oli = g.rampa(g.op('ADD', g.op('SQRT', g.op('ADD', g.op('POWER', g.op('SUBTRACT', x, 2.05), 2.), g.op('POWER', g.op('SUBTRACT', y, .9), 2.))), g.op('MULTIPLY', g.soroll(3.5, 5), .7)), .80, .62); col = g.mes(g.op('MULTIPLY', oli, .75), col, '#2b2722')
    fx = lambda c, t, o=0.: g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', g.op('ADD', c, o), 1 / t)), .5)); junt = g.rampa(g.op('MAXIMUM', fx(x, 1.27, .33), fx(y, 1.6, .2)), .4935, .497)
    vo = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = .8; w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 4; g.l(g.pos, nn.inputs['Vector']); g.l(g.pos, w.inputs[0]); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = .25; g.l(sc.outputs[0], w.inputs[1]); g.l(w.outputs[0], vo.inputs['Vector'])
    esq = g.op('MULTIPLY', g.rampa(vo.outputs[0], .005, 0.), g.rampa(g.soroll(.7, 2), .5, .56)); ratlla = g.op('MAXIMUM', junt, esq); col = g.mes(g.op('MULTIPLY', ratlla, .85), col, '#332e28')
    M['ciment'] = g.fi(col, g.op('SUBTRACT', g.rampa(g.soroll(1.9, 5), .35, .65, .45, .72), g.op('MULTIPLY', oli, .10)), g.op('SUBTRACT', g.op('MULTIPLY', g.soroll(18, 5), .3), ratlla), .003, pols=.6, brut=.9)
    # les contrapetges: la rajola de la cuina, dreta
    g = G('petja'); T = .2575; te = g.n('ShaderNodeTexImage', image=C.rajola()); x, y, z = g.xyz(); c = g.n('ShaderNodeCombineXYZ'); g.l(g.op('MULTIPLY', g.op('SUBTRACT', x, 3.39), 1 / T), c.inputs[0]); g.l(g.op('MULTIPLY', g.op('SUBTRACT', z, .005), 1 / .295), c.inputs[1]); g.l(c.outputs[0], te.inputs[0])
    col = g.mes(g.rampa(g.soroll(2.6, 7, .65), .44, .68, 0, .6), te.outputs[0], '#9c9689'); j = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', g.op('SUBTRACT', x, 3.39), 1 / T)), .5)), .488, .495); M['petja'] = g.fi(g.mes(j, col, '#4e483f'), .42, g.op('SUBTRACT', g.op('MULTIPLY', g.soroll(20), .2), j), .002, brut=.9)
    simple('roda', '#96392b', '#b84b39', .42, gasta='#3a302a', quantgasta=.9); simple('goma', '#5b2f25', '#74402f', .7, pols=.5); simple('bido', '#39707a', '#4b8790', .45, gasta='#7a4630', quantgasta=1., gruix=.001); simple('mono', '#3d5468', '#546e82', .95, esc=14, gruix=.0016, pols=.35)
    simple('suro', '#8a6a45', '#a5845a', .9, esc=40, gruix=.001); simple('encenall', '#c09a63', '#dcbd88', .85, esc=30, pols=.1); simple('verdet', '#5f7a5e', '#9a8446', .6, .3, esc=18, pols=.5)
    g = G('calendari'); te = g.n('ShaderNodeTexImage', image=planol(), extension='EXTEND'); uv = g.n('ShaderNodeUVMap', uv_map='dibuix'); g.l(uv.outputs[0], te.inputs[0]); M['calendari'] = g.fi(g.mes(g.rampa(g.soroll(5, 5), .5, .75, 0, .35), te.outputs[0], '#a9b3ae'), .9, pols=.15, brut=.3)
    return M


# ─── Formes ────────────────────────────────────────────────────────────────────

def gira(o, n):
    if o.data.polygons[0].normal.dot(P(*n)) < 0: o.data.flip_normals()
    return o


def anella(u, y, v, R, r, mat, eix=(0, 1, 0), n=36, m=10, on=None, f=lambda a: 0.):
    bm = bmesh.new(); V = [[bm.verts.new(((R + r * math.cos(q)) * math.cos(a), (R + r * math.cos(q)) * math.sin(a), r * math.sin(q) + f(a))) for q in [2 * math.pi * j / m for j in range(m)]] for a in [2 * math.pi * i / n for i in range(n)]]
    for i in range(n):
        for j in range(m): bm.faces.new((V[i][j], V[(i + 1) % n][j], V[(i + 1) % n][(j + 1) % m], V[i][(j + 1) % m]))
    Q = Vector((0, 0, 1)).rotation_difference(Vector((eix[0], -eix[2], eix[1]))).to_matrix().to_4x4(); bm.transform(Matrix.Translation(P(u, y, v)) @ Q); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return obj('anella', bm, mat, True, FIX if on is None else on)


def placa(punts, gruix, mat, f, on=None, bisell=.0012):
    """Una silueta gruixuda: punts (s, t) i f(s, t, g) → (u, y, v)."""
    bm = bmesh.new(); A = [bm.verts.new((s, t, 0)) for s, t in punts]; bm.faces.new(A); r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); [setattr(x.co, 'z', gruix) for x in r['geom'] if isinstance(x, bmesh.types.BMVert)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bisell: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisell, segments=1, affect='EDGES')
    for x in bm.verts: x.co = P(*f(*x.co))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); print('placa girada')
    return obj('placa', bm, mat, on=FIX if on is None else on)


def clau_fixa(l, f, mat='acer', k=1.):
    """Una clau fixa de dues boques, de llargada l, dreta al pla (s, t) de f."""
    w = .016 * k
    R = .024 * k; placa([(-w / 2, -l / 2), (w / 2, -l / 2), (w / 2, l / 2), (-w / 2, l / 2)], .006, mat, f)
    for s in (1, -1):
        c = l / 2 * s; E = [(R * math.cos(q), c + s * R * math.sin(q)) for q in np.linspace(math.radians(62), math.radians(-242), 16)]; placa(E + [(-R * .45, c + s * R * .15), (R * .45, c + s * R * .15)], .009, mat, f)


gra_ = lambda u, v: .55 * noise.noise(Vector((u * 5, v * 5, 1))) + .35 * noise.noise(Vector((u * 13, v * 13, 2))) + .2 * noise.noise(Vector((u * 31, v * 31, 3)))


def amunt(bm):
    bm.normal_update(); bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.normal.z < 0]); bm.normal_update()


def duna(u, v, ru, rv, h, n=64):
    bm = bmesh.new(); W = [[None] * (n + 1) for _ in range(n + 1)]
    for j in range(n + 1):
        for i in range(n + 1):
            x, z = i / n * 2 - 1, j / n * 2 - 1; d = min(1, math.hypot(x, z)); uu, vv = min(U1 - .003, max(U0 + .003, u + x * ru)), min(V1 - .003, max(V0 + .003, v + z * rv))
            W[j][i] = bm.verts.new(P(uu, -.008 + h * max(0, (math.cos(d * math.pi) + 1) / 2 + .42 * gra_(uu, vv) * (1 - d ** 3) - .06) * (.8 + .4 * noise.noise(Vector((uu * 3, vv * 3, 0)))), vv))
    for j in range(n):
        for i in range(n): bm.faces.new((W[j][i], W[j + 1][i], W[j + 1][i + 1], W[j][i + 1]))
    amunt(bm); return obj('duna', bm, 'sorra', True)


def pot(u, y, v, r, h, m, t=None):
    torn(u, y, v, [(r * .9, 0), (r, .01), (r, h * .78), (r * .75, h * .88), (r * .75, h), (0, h + .001)], m, 22)
    if t: torn(u, y + h * .93, v, [(r * .82, 0), (r * .82, .03), (0, .032)], t, 22)


def llauna(u, y, v, r, h, m, banda=None):
    torn(u, y, v, [(r, 0), (r + .003, .004), (r, .008), (r, h - .008), (r + .003, h - .004), (r, h), (r - .006, h), (r - .006, h - .006), (0, h - .006)], m, 26)
    if banda: torn(u, y + h * .25, v, [(r + .0015, 0), (r + .0015, h * .45)], banda, 26, tapa=False)


# ─── L'habitació ───────────────────────────────────────────────────────────────

def fes():
    mats()
    gira(pla((U0, .002, V0), (U1, .002, V0), (U1, .002, V1), (U0, .002, V1), 'ciment'), (0, 1, 0))
    paret('u', V0, U0, U1, [(2, 1.2, 1.4, 2.2)], 1); paret('u', V1, U0, U1, [(2.6, 1.2, 1, 2)], -1); paret('v', U0, V0, V1, [(.9, 1.2, 0, 2.2)], 1); paret('v', U1, V0, V1, [], -1)
    for u0, u1, v0, v1 in ((U0, PE, V0, V1), (PE, U1, .4, V1), (PE, U1, V0, -2.9)): gira(pla((u0, H, v0), (u1, H, v0), (u1, H, v1), (u0, H, v1), 'sostre'), (0, -1, 0))
    for a, z, n in (((PE, .388), (U1, .388), (0, 0, -1)), ((PE, -2.888), (U1, -2.888), (0, 0, 1)), ((PE, -2.9), (PE, .4), (1, 0, 0)), ((U1, -2.9), (U1, .4), (-1, 0, 0))): gira(pla((a[0], H, a[1]), (z[0], H, z[1]), (z[0], DALT, z[1]), (a[0], DALT, a[1]), 'sostre'), n)
    for u in (1.35, 2.25, 3.12): b(u, H - .15, 0, .13, .155, V1 - V0, 'biga_v', .01, sacs=.006)
    b(4.05, H - .15, .47, 1.27, .155, .12, 'biga_u', .01, sacs=.004); b(4.05, H - .15, 1.9, .13, .155, 2.6, 'biga_v', .01, sacs=.006); b(3.325, H - .15, -1.35, .11, .155, 3.6, 'biga_v', .01, sacs=.004)
    finestra('u', V0, 2, 1.2, 1.4, 2.2, -1); finestra('u', V1, 2.6, 1.2, 1, 2, 1)
    for a, z in ((V0, .24), (1.56, V1)): b(U0 + .01, 0, (a + z) / 2, .02, .09, z - a, 'biga_v', .004)
    b((U0 + PE) / 2, 0, V0 + .01, PE - U0, .09, .02, 'biga_u', .004); b(U1 - .01, 0, (.1 + V1) / 2, .02, .09, V1 - .1, 'biga_v', .004)
    for v in (.255, 1.545): b(.905, 0, v, .035, 2.25, .09, 'verda_y')                                           # el marc de la porta de la cuina
    b(.795, -.02, .9, .225, .027, 1.215, 'fusta_v', .004)                                                      # el llindar
    b(.905, 2.2, .9, .037, .09, 1.40, 'verda_v')

    # ── L'escala: un massís arrebossat, contrapetges de rajola i graons de fusta, i l'armari de la clau a sota
    A0, A1, B0, B1 = -2.25, -1.25, .25, 1.35                         # el forat de l'armari
    g = [(-3.185, -2.9, 2.955)] + [(-2.9 + i * .3, -2.6 + i * .3, 3.25 - .295 * (i + 1)) for i in range(10)]
    def costat(v0, v1, y0, y1):
        if v1 - v0 > .002 and y1 - y0 > .002: gira(pla((PE, y0, v0), (PE, y0, v1), (PE, y1, v1), (PE, y1, v0), 'paret'), (-1, 0, 0))
    for v0, v1, h in g:
        for a, z in ((v0, min(v1, A0)), (max(v0, A0), min(v1, A1)), (max(v0, A1), v1)):
            if z - a < .002: continue
            if a >= A0 - .001 and z <= A1 + .001: costat(a, z, 0, B0); costat(a, z, B1, h - .04)
            else: costat(a, z, 0, h - .04)
    for i, (v0, v1, h) in enumerate(g):
        b(4.037, h - .04, (v0 + v1) / 2 + .012, 1.325, .04, v1 - v0 + .024, 'fusta_u', .008)
        y0 = g[i + 1][2] if i < 10 else 0; gira(pla((PE, y0, v1), (U1, y0, v1), (U1, h - .04, v1), (PE, h - .04, v1), 'petja'), (0, 0, 1))
    gira(pla((PE, 2.955, -2.9), (U1, 2.955, -2.9), (U1, H + .02, -2.9), (PE, H + .02, -2.9), 'petja'), (0, 0, 1))
    b(3.375, 0, -.30, .016, .09, .62, 'biga_v', .003); b(3.375, 0, -1.95, .016, .09, 2.4, 'biga_v', .003)
    tub([(4.60, .95, .02), (4.60, 1.12, -.03), (4.60, 3.10, -2.053), (4.70, 3.10, -2.053)], .018, 'ferro', rodo=.1)   # s'acaba a la paret, sota el sostre: mes amunt travessaria la trapa
    for k in range(4): v = -.2 - k * .78; y = 1.12 + (-.03 - v) * (3.88 - 1.12) / 2.82; tub([(4.68, y - .09, v), (4.60, y - .09, v), (4.60, y - .01, v)], .008, 'ferro', rodo=.03) if y < 3.1 else None
    # l'armari: el bastiment, i a dins la clau de pas
    for q, n in ((((3.9, B0, A0), (3.9, B0, A1), (3.9, B1, A1), (3.9, B1, A0)), (-1, 0, 0)), (((PE, B0, A0), (3.9, B0, A0), (3.9, B1, A0), (PE, B1, A0)), (0, 0, 1)), (((PE, B0, A1), (3.9, B0, A1), (3.9, B1, A1), (PE, B1, A1)), (0, 0, -1)), (((PE, B0, A0), (3.9, B0, A0), (3.9, B0, A1), (PE, B0, A1)), (0, 1, 0)), (((PE, B1, A0), (3.9, B1, A0), (3.9, B1, A1), (PE, B1, A1)), (0, -1, 0))): gira(pla(*q, 'obra'), n)
    for v in (A0 - .025, A1 + .025): b(3.383, B0 - .05, v, .04, B1 - B0 + .10, .05, 'verda_y', .005)
    for y in (B0 - .05, B1): b(3.383, y, (A0 + A1) / 2, .04, .05, A1 - A0, 'verda_v', .005)
    # el tub blau: ve de la cuina arran de terra, tomba pel costat de l'escala i entra a l'armari
    tub([(.80, .22, -3.12), (3.30, .22, -3.12), (3.30, .22, -2.50), (3.42, .22, -2.50)], .032, 'tub', rodo=.07); torn(3.365, .22, -2.50, [(.062, 0), (.062, .012), (.04, .022)], 'tub', 24, (1, 0, 0))
    for u in (1.5, 2.45): torn(u, .22, -3.12, [(.054, 0), (.054, .03), (.03, .031)], 'tub', 8, (1, 0, 0))
    for u in (1.15, 1.95, 2.75): b(u, .17, -3.155, .028, .10, .06, 'ferro', .004)
    tub([(3.68, .25, -1.75), (3.68, 1.12, -1.75), (3.68, 1.12, -2.25)], .034, 'tub', rodo=.08)
    torn(3.68, .70, -1.75, [(.056, 0), (.056, .035), (.044, .045), (.062, .08), (.072, .13), (.072, .19), (.062, .24), (.044, .275), (.056, .285), (.056, .32), (.03, .321)], 'bomba', 26)
    torn(3.63, .86, -1.75, [(.048, 0), (.044, .02), (.030, .03), (.026, .075), (.032, .08), (.032, .10), (0, .101)], 'bomba', 20, (-1, 0, 0)); torn(3.55, .86, -1.75, [(.011, 0), (.011, .075), (0, .076)], 'acer', 12, (-1, 0, 0))
    b(3.885, .72, -1.46, .012, .16, .22, 'esmalt', .003); b(3.876, .80, -1.46, .006, .018, .14, 'negre', 0); b(3.876, .76, -1.48, .006, .010, .10, 'vermell', 0)

    torn(3.58, B0, -2.02, [(.085, 0), (.09, .008), (.118, .22), (.122, .222), (.112, .215), (.084, .015), (0, .012)], 'acer', 28); torn(3.585, B0 + .03, -2.02, [(.085, 0), (.09, .008), (.118, .22), (.122, .222), (.112, .215), (.084, .015), (0, .012)], 'bido', 28)      # dues galledes, l'una dins l'altra, i un drap
    tub([(3.585 + .118 * math.cos(a), B0 + .25 + .04 * math.sin(a), -2.02 + .118 * math.sin(a) * .6 + .06) for a in [math.pi * k / 12 for k in range(13)]], .003, 'ferro', rodo=.01)
    tela(lambda s, t: (3.50 + .20 * t + .01 * math.sin(s * 9), B0 + .012 + .030 * abs(math.sin(s * 6 + t * 5)) * math.sin(math.pi * s) , -1.56 + .24 * s + .02 * math.sin(t * 8)), 22, 18, 'drapblau', .004)

    # ── El banc: un taulell gruixut, calaixos, prestatge a sota i el cargol de banc
    for k in range(3): b(1.055 + .1165 + k * .2335, .78, -1.6, .230, .07, 2.2, 'fusta_v', .008, sacs=.0025)
    for u in (1.12, 1.68):
        for v in (-2.62, -.58): b(u, 0, v, .09, .78, .09, 'fusta_y', .008)
    b(1.70, .60, -1.0, .03, .18, .75, 'fusta_v', .005)
    for v in (-2.22, -1.70): b(1.71, .61, v, .03, .16, .50, 'verda_v', .006); tub([(1.725, .70, v - .06), (1.755, .70, v - .06), (1.755, .70, v + .06), (1.725, .70, v + .06)], .006, 'ferro', rodo=.02)
    b(1.40, .16, -1.6, .60, .03, 2.05, 'fusta_v', .005)
    for v, w, h, m in ((-2.35, .42, .24, 'fusta_v'), (-1.15, .50, .20, 'fusta_v')):                                # caixes a sota, amb trossos de tub
        for s in (-1, 1): b(1.42 + s * .20, .19, v, .02, h, w, m, .004); b(1.42, .19, v + s * (w / 2 - .01), .38, h, .02, 'fusta_u', .004)
        for k in range(7): tub([(1.28 + .045 * k, .22, v + .04 * math.sin(k * 5)), (1.27 + .045 * k, .19 + h + .05 + .10 * rnd.random(), v + .10 * math.sin(k * 3))], .012 + .010 * rnd.random(), ('tub', 'coure', 'ferro', 'acer')[k % 4])
    llauna(1.45, .19, -1.72, .09, .2, 'ocrem', 'crema'); torn(1.5, .19, -.75, [(.10, 0), (.12, .01), (.14, .22), (.145, .222), (.135, .215), (.11, .02), (0, .015)], 'acer')
    # el cargol de banc
    u, v = 1.66, -.74; b(u - .06, .85, v, .20, .03, .16, 'ferro', .006); b(u - .06, .88, v, .12, .06, .10, 'bomba', .012); b(u - .075, .93, v, .10, .075, .16, 'bomba', .010); b(u + .065, .93, v, .05, .075, .16, 'bomba', .010)
    for x in (-.022, .038): b(u + x, .975, v, .008, .035, .165, 'acer', .002)
    torn(u + .02, .915, v, [(.016, 0), (.016, .17), (.024, .172), (.024, .20), (0, .202)], 'acer', 18, (1, 0, 0)); tub([(u + .205, .80, v + .03), (u + .205, 1.03, v - .03)], .006, 'acer'); [torn(u + .205, y, v + s, [(0, -.011), (.011, -.004), (.011, .004), (0, .011)], 'acer', 12) for y, s in ((.80, .03), (1.03, -.03))]
    b(u + .008, .93, v, .03, .13, .05, 'coure', .004)                                                       # una peça a mig llimar
    # eines al taulell
    T = .852; pl = lambda u0, v0, a, y=T: (lambda s, t, g: (u0 + s * math.cos(a) + t * math.sin(a), y + g, v0 - s * math.sin(a) + t * math.cos(a)))
    clau_fixa(.22, pl(1.52, -1.45, .5)); clau_fixa(.16, pl(1.60, -1.62, .25), k=.8)
    tub([(1.22, T + .016, -1.18), (1.46, T + .016, -1.02)], .015, 'fusta_u'); b(1.475, T, -1.01, .035, .034, .11, 'ferro', .005, gir=-.6)           # el martell
    for k, m in enumerate(('vermell', 'ocrem')): q = pl(1.55, -1.95 + k * .06, -1.2 + .15 * k); tub([q(0, 0, .012), q(0, .10, .012)], .012, m); tub([q(0, .10, .012), q(0, .22, .010)], .0035, 'acer')
    torn(1.24, T, -1.42, [(.045, 0), (.047, .01), (.047, .08), (.012, .13), (.008, .135), (.005, .22), (0, .221)], 'roda', 22); tub([(1.285, T + .02, -1.42), (1.32, T + .05, -1.42), (1.30, T + .09, -1.42), (1.27, T + .09, -1.42)], .005, 'roda', rodo=.02)          # la setrillera
    llauna(1.17, T, -1.72, .042, .11, 'acer'); [tub([(1.17, T + .02, -1.72), (1.17 + .05 * math.cos(a), T + .20 + .03 * (k % 3), -1.72 + .05 * math.sin(a))], .005, ('fusta_y', 'vermell', 'ocrem', 'fusta_y', 'negre')[k]) for k, a in enumerate((.3, 1.6, 2.9, 4.1, 5.3))]
    tela(lambda s, t: (1.42 + .26 * s + .012 * math.sin(t * 9), T + .006 + .016 * abs(math.sin(s * 7 + t * 4)) * (1 - abs(2 * s - 1) ** 4) - (.22 * (s - .85) / .15 if s > .85 else 0) * (1 if s > .85 else 0), -2.52 + .22 * t + .010 * math.sin(s * 11)), 26, 20, 'drapblau', .004)
    for k, (du, dv, a) in enumerate(((0, 0, .1), (.02, .03, -.12))): b(1.20 + du, T + k * .0012, -2.48 + dv, .21, .001, .29, 'paper', 0, gir=a)
    for k in range(5): torn(1.50 + .05 * math.cos(k * 2.4), T, -1.27 + .05 * math.sin(k * 2.2), [(.011, 0), (.011, .008), (.006, .0085)], 'llauto' if k % 2 else 'acer', 6)
    tassa(1.14, T, -2.14, 'esmalt', 1.9)
    for k in range(60):                                                # els encenalls de sota el cargol
        r = .34 * math.sqrt(rnd.random()); a = rnd.random() * 6.28; uu, vv = 1.95 + r * math.cos(a), -.72 + r * math.sin(a); s = .004 + .008 * rnd.random() ** 2; q = rnd.random() * 6
        tela(lambda x, t, uu=uu, vv=vv, s=s, q=q: (uu + s * math.cos(q + 4.5 * x) * (1 - .3 * x), .004 + s * (1 + math.sin(4.5 * x)) * .6, vv + s * 1.4 * (t - .5) + s * .8 * x), 9, 1, 'encenall', .0008)
    # el plafó de les eines: cada una al seu lloc, i una que no hi és
    b(.905, .98, -1.86, .022, .44, 1.28, 'suro', .004); X = .918; mur_ = lambda v0, y0, a=0.: (lambda s, t, g: (X + g, y0 + t * math.cos(a) - s * math.sin(a), v0 + s * math.cos(a) + t * math.sin(a)))
    for k in range(5): clau_fixa(.25 - k * .032, mur_(-2.38 + k * .075, 1.22 + k * .012), k=1.05 - k * .09)
    S_ = [(-.03, .13), (.03, .13), (.045, .06), (.02, -.02), (.012, -.2), (-.012, -.2), (-.02, -.02), (-.045, .06)]; placa(S_, .001, 'paper', mur_(-1.93, 1.22), bisell=0)                                                      # la silueta de la que falta
    f = mur_(-1.70, 1.20); placa([(-.085, .19), (.015, .19), (.06, -.17), (.045, -.18)], .003, 'acer', f, bisell=.0006); placa([(-.10, .18), (.03, .18), (.035, .23), (.0, .25), (-.02, .225), (-.06, .225), (-.07, .25), (-.10, .23)], .018, 'fusta_v', f, bisell=.004)         # el xerrac
    for k, s in enumerate((-1, 1)): placa([(0, .02), (s * .02, .05), (s * .012, .085), (0, .09)] if s > 0 else [(0, .02), (0, .09), (-.012, .085), (-.02, .05)], .008, 'ferro', mur_(-1.52, 1.22)); tub([mur_(-1.52, 1.22)(s * .006, .03, .006), mur_(-1.52, 1.22)(s * .03, -.03, .006), mur_(-1.52, 1.22)(s * .026, -.12, .006)], .007, 'vermell')   # alicates
    for y in (1.0, 1.36):
        for v in (-2.45, -1.27): torn(.915, y + .02, v, [(.006, 0), (.006, .004), (0, .005)], 'ferro', 10, (1, 0, 0))
    b(.925, 1.22, -1.10, .02, .24, .10, 'fusta_y', .004)                                                    # el penjador de la vàlvula seca
    tub([(.93, 1.425, -1.10), (1.02, 1.425, -1.10), (1.025, 1.46, -1.10)], .005, 'ferro', rodo=.02)
    # el prestatge de sobre, amb pots
    b(1.02, 1.50, -1.6, .25, .03, 1.86, 'fusta_v', .006)
    for v in (-2.38, -.82): placa([(0, 0), (.20, 0), (0, -.15)], .02, 'ferro', lambda s, t, g, v=v: (.897 + s, 1.50 + t, v + g))
    Y = 1.53
    for v, r, h, m, t in ((-2.42, .055, .15, 'vidre', 'llauto'), (-2.28, .05, .13, 'vidre', 'acer'), (-1.66, .05, .16, 'vidre', 'ocrem'), (-1.53, .045, .12, 'vidre', 'acer')): pot(1.02, Y, v, r, h, m, t)
    llauna(1.03, Y, -2.08, .07, .16, 'bido', 'crema'); llauna(1.01, Y, -1.90, .06, .12, 'ocrem', 'teula'); llauna(1.02, Y + .12, -1.90, .05, .09, 'roda')
    b(1.02, Y, -1.28, .19, .12, .28, 'fusta_v', .006); b(1.02, Y + .12, -1.28, .20, .015, .29, 'fusta_v', .004); torn(1.02, Y, -.95, [(.07, 0), (.08, .01), (.085, .10), (.07, .12), (.05, .20), (.055, .21), (0, .211)], 'teula')

    # ── La paret del nord: el plànol, la mànega, el bidó, el tamboret i els tubs de recanvi
    o = pla((2.70, 1.36, V0 + .006), (3.29, 1.36, V0 + .006), (3.29, 1.785, V0 + .006), (2.70, 1.785, V0 + .006), 'calendari'); gira(o, (0, 0, 1)); uv = o.data.uv_layers.new(name='dibuix')
    for l in o.data.loops: q = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((q.x - 2.70) / .59, (q.z - 1.36) / .425)
    for u, y in ((2.72, 1.765), (3.27, 1.765), (2.72, 1.38)): torn(u, y, V0 + .006, [(.006, 0), (.005, .006), (0, .007)], 'roda', 10, (0, 0, 1))
    bd = (2.86, -2.74); torn(bd[0], 0, bd[1], [(.255, 0), (.262, .008), (.255, .016), (.255, .25), (.265, .262), (.255, .274), (.255, .51), (.265, .522), (.255, .534), (.255, .765), (.264, .775), (.262, .785), (.248, .785), (.246, .770), (0, .772)], 'bido', 48)
    torn(bd[0] + .13, .770, bd[1] + .08, [(.032, 0), (.032, .012), (.02, .014), (0, .014)], 'ferro', 18); torn(bd[0] - .08, .772, bd[1] - .02, [(.10, 0), (.105, .01), (.155, .13), (.16, .132), (.15, .125), (.098, .015), (0, .012)], 'acer', 30)
    tb = (2.16, -2.62); torn(tb[0], .47, tb[1], [(.15, 0), (.165, .008), (.168, .03), (.155, .038), (0, .034)], 'fusta_u', 30)
    for k in range(3): a = .5 + k * 2.094; tub([(tb[0] + .08 * math.cos(a), .475, tb[1] + .08 * math.sin(a)), (tb[0] + .18 * math.cos(a), 0, tb[1] + .18 * math.sin(a))], .015, 'fusta_y')
    anella(tb[0], .20, tb[1], .135, .008, 'ferro')
    for k, (u, r, h, m) in enumerate(((.96, .030, 2.35, 'tub'), (1.06, .024, 2.15, 'ferro'), (1.14, .018, 2.45, 'coure'), (1.21, .026, 1.95, 'tub'))): tub([(u + .06, 0, -2.86 + .03 * k), (u, h, V0 + r + .01)], r, m)
    for k in range(5): anella(3.355 - .004 * k, 2.02 + .006 * math.sin(k * 2), -2.62, .165 - .012 * (k % 2) + .004 * k, .014, 'goma', (1, .02 * math.sin(k * 3), .05 * math.sin(k * 2)), f=lambda a, k=k: .010 * math.sin(a * 2 + k) - .020 * k)     # la mànega, penjada al costat de l'escala
    tub([(3.38, 2.17, -2.62), (3.24, 2.17, -2.62), (3.235, 2.21, -2.62)], .010, 'ferro', rodo=.02)
    # ── A l'est, al peu de l'escala: una granota i una gorra penjades, i llaunes de pintura
    b(4.67, 1.80, .98, .02, .08, .72, 'fusta_v')
    for v in (.74, .98, 1.22): tub([(4.665, 1.845, v), (4.60, 1.835, v), (4.585, 1.875, v)], .006, 'llauto', rodo=.02)
    tela(lambda s, t: (4.60 - .035 * math.sin(math.pi * s) * (.5 + .5 * t) + .022 * math.sin(s * 19 + t * 2) * t, 1.84 - 1.22 * t - .06 * (2 * s - 1) ** 2, .74 + (s - .5) * (.12 + .42 * min(1, t * 3) - .06 * t) + .02 * math.sin(t * 4)), 36, 40, 'mono', .008)
    for s in (-1, 1): tela(lambda a, t, s=s: (4.63 - .03 * math.sin(a * 3.1), 1.66 - .55 * t, .74 + s * (.20 + .05 * t) + (a - .5) * .12), 8, 16, 'mono', .01)
    torn(4.60, 1.76, 1.22, [(.085, 0), (.09, .02), (.07, .07), (.03, .09), (0, .092)], 'mono', 24, (-.35, .9, 0)); b(4.50, 1.765, 1.22, .10, .010, .13, 'mono', .004)
    for u, v, y, r, h, m, t in ((4.50, .72, 0, .10, .22, 'acer', 'bido'), (4.52, .97, 0, .10, .22, 'acer', 'ocrem'), (4.51, .84, .22, .085, .18, 'acer', 'roda'), (4.50, 1.22, 0, .12, .28, 'bido', None)): llauna(u, y, v, r, h, m, t)
    # entre la porta de la cuina i la finestra: dues caixes i una estora
    def caixa(u, y, v, w, h, d, gir):
        q = lambda x, z: (u + x * math.cos(gir) + z * math.sin(gir), v - x * math.sin(gir) + z * math.cos(gir))
        b(u, y, v, w - .03, h - .02, d - .03, 'fusta_y', .003, gir=gir)
        for k in range(3):
            yy = y + .01 + k * (h - .01) / 3
            for s in (-1, 1): x, z = q(0, s * (d / 2 - .008)); b(x, yy, z, w, (h - .05) / 3, .016, 'fusta_u', .003, gir=gir); x, z = q(s * (w / 2 - .008), 0); b(x, yy, z, .016, (h - .05) / 3, d - .03, 'fusta_v', .003, gir=gir)
        for k in range(4): x, z = q(0, (k - 1.5) * d / 4); b(x, y + h - .012, z, w, .014, d / 4 - .012, 'fusta_u', .003, gir=gir)
    caixa(1.18, 0, 2.02, .52, .40, .62, .06); caixa(1.15, .402, 2.06, .40, .28, .44, -.14); anella(1.14, .70, 2.06, .12, .011, 'goma'); anella(1.15, .722, 2.065, .115, .011, 'goma')
    tela(lambda s, t: (.98 + .52 * s + .006 * math.sin(t * 31), .006 + .006 * math.sin(s * 8 + t * 3) ** 2, .46 + .88 * t + .006 * math.sin(s * 25)), 24, 40, 'mono', .008)
    # l'escombra, contra el banc
    tub([(1.52, .16, -.36), (1.34, 1.42, -.47)], .012, 'fusta_y'); tela(lambda s, t: (1.535 - .02 * t * 0 + .012 * math.sin(s * 40) * t + (s - .5) * .03, .20 - .195 * t, -.36 + (s - .5) * (.10 + .20 * t)), 40, 6, 'palla', .035)
    # la taula de davant (gairebé no es veu) i el llum
    b(2.9, .96, 2.7, 1.6, .04, .7, 'fusta_u', .006); [b(2.9 + s * .72, 0, 2.7 + t * .28, .07, .96, .07, 'fusta_y') for s in (-1, 1) for t in (-1, 1)]; b(3.2, 1.0, 2.75, .4, .22, .3, 'fusta_u', .006); llauna(2.5, 1.0, 2.8, .08, .18, 'bido', 'crema')
    tub([(1.55, H - .15, -1.35), (1.55, 2.30, -1.35)], .006, 'negre'); torn(1.55, 2.12, -1.35, [(.185, 0), (.19, .005), (.16, .05), (.07, .12), (.035, .14), (.035, .19), (0, .195)], 'bomba', 36); torn(1.55, 2.10, -1.35, [(0, 0), (.03, .02), (.032, .05), (.018, .08), (0, .081)], 'vidre', 16)
    # pols: la que ha baixat per l'escala i la dels racons
    duna(3.95, .32, .95, .62, .075); duna(4.7, 3.2, .7, .6, .06); duna(.88, -.25, .30, .45, .05); duna(3.36, -.6, .22, 1.0, .06)
    for i in range(10): v0, v1, h = g[i + 1]; duna_g(4.69, h, v0, v1, .035 + .02 * rnd.random())

    # ── El que es mou, al lloc de la caixa de lloc.ts a qui substitueix
    def mob(nom): MOB[nom] = []; return MOB[nom]
    L = mob('armari'); m = (A0 + A1) / 2
    for k in range(5): b(3.358, .258, A0 + .1 + k * .2, .022, 1.084, .196, 'ocre_y', .004, on=L)
    for y in (.36, 1.14): b(3.338, y, m, .022, .10, .94, 'ocre_v', .005, on=L)
    placa([(A0 + .06, .46), (A0 + .16, .46), (A1 - .06, 1.14), (A1 - .16, 1.14)], .020, 'ocre_v', lambda s, t, q: (3.329 + q, t, s), on=L)
    for y in (.395, 1.175): b(3.324, y, A0 + .15, .008, .03, .30, 'ferro', .002, on=L)
    torn(3.345, .80, A1 - .07, [(.010, 0), (.012, .02), (.020, .035), (.018, .048), (0, .052)], 'llauto', 16, (-1, 0, 0), on=L)
    L = mob('clau'); anella(3.475, .86, -1.75, .135, .013, 'roda', (1, 0, 0), on=L); torn(3.50, .86, -1.75, [(.030, 0), (.030, .035), (.018, .042), (0, .043)], 'roda', 18, (-1, 0, 0), on=L); torn(3.46, .86, -1.75, [(.014, 0), (.014, .012), (0, .013)], 'acer', 6, (-1, 0, 0), on=L)
    for k in range(5): a = k * 2 * math.pi / 5 + .3; tub([(3.480, .86 + .02 * math.cos(a), -1.75 + .02 * math.sin(a)), (3.475, .86 + .13 * math.cos(a), -1.75 + .13 * math.sin(a))], .009, 'roda', on=L)
    L = mob('capsa'); u, v = 1.4, -2.1
    b(u, T, v, .34, .012, .30, 'fusta_u', .002, on=L)
    for s in (-1, 1): b(u + s * .163, T, v, .014, .13, .30, 'ocre_v', .004, on=L); b(u, T, v + s * .143, .312, .13, .014, 'ocre_u', .004, on=L)
    # a dins, una vàlvula nova, gruixuda, embolicada encara amb el paper
    tela(lambda s, t: (u + (s - .5) * .40 * (1 - .35 * t * (1 - t)), T + .016 + .115 * abs(2 * s - 1) ** 3 + .10 * abs(2 * t - 1) ** 4 + .010 * math.sin(s * 23 + t * 9) * math.sin(t * 17), v + (t - .5) * .30), 30, 24, 'paper', .0015, on=L)
    torn(u - .10, T + .085, v + .01, [(.040, 0), (.040, .035), (.060, .045), (.072, .08), (.072, .13), (.060, .165), (.040, .175), (.040, .21), (.030, .211), (.030, .15), (0, .15)], 'llauto', 30, (1, .12, -.1), on=L)
    for q in (.006, .178): torn(u - .10 + q, T + .085 + q * .12, v + .01 - q * .1, [(.054, 0), (.054, .026), (.04, .027)], 'llauto', 6, (1, .12, -.1), on=L)
    tela(lambda s, t: (u - .035 + .05 * (s - .5) + .06 * t, T + .085 + (.076 + .004 * math.sin(s * 30)) * math.sin(math.pi * (t * 1.1 - .05)), v + .01 + (.078 + .004 * math.sin(s * 21)) * math.cos(math.pi * (t * 1.1 - .05))), 14, 22, 'paper', .0012, on=L)
    L = mob('ganxo'); u, y, v = 1.02, 1.21, -1.10                    # una vàlvula com la bona, però seca i plena de verdet
    torn(u, y, v, [(.033, 0), (.033, .03), (.056, .04), (.068, .07), (.068, .12), (.056, .15), (.033, .16), (.033, .19), (0, .191)], 'verdet', 26, on=L)
    for q in (.008, .165): torn(u, y + q, v, [(.047, 0), (.047, .022), (.028, .023)], 'verdet', 6, on=L)
    anella(u, y + .215, v, .026, .0025, 'ferro', (0, 0, 1), 20, 6, L); b(u + .071, y + .06, v, .004, .045, .012, 'negre', .001, on=L)

    # ── El que només tapa la llum: les altres parets, la cuina, el terrat i la trapa oberta
    K = TAPA; o_ = 'obra'
    def mur(eix, a, z, on_, gr, fo):
        x = a; f = lambda s0, s1, y0, y1: (b((s0 + s1) / 2, y0, on_, s1 - s0, y1 - y0, gr, o_, 0, on=K) if eix == 'u' else b(on_, y0, (s0 + s1) / 2, gr, y1 - y0, s1 - s0, o_, 0, on=K)) if s1 > s0 and y1 > y0 else None
        for c, w, y0, y1 in fo: f(x, c - w / 2, 0, 3); f(c - w / 2, c + w / 2, 0, y0); f(c - w / 2, c + w / 2, y1, 3); x = c + w / 2
        f(x, z, 0, 3)
    mur('u', -5, 5, 3.36, .28, [(-2.7, 1.4, 1, 2), (2.6, 1.2, 1, 2)]); mur('u', -5, 5, -3.36, .28, [(-2.9, 1.4, 1.2, 2.2), (2, 1.2, 1.4, 2.2)]); mur('v', -3.2, 3.2, -4.86, .28, [(0, 1.4, 1, 2)]); mur('v', -3.2, 3.2, 4.86, .28, [])
    mur('v', -3.2, 3.2, .79, .14, [(.9, 1.2, 0, 2.2)]); b(0, -.25, 0, 10, .2, 7, o_, 0, on=K)
    b(-.83, 3.01, 0, 8.4, .23, 7, o_, 0, on=K); b(4.2, 3.01, -3.22, 1.6, .23, .6, o_, 0, on=K); b(4.2, 3.01, 1.97, 1.6, .23, 3.1, o_, 0, on=K); b(4.87, 3.01, -1.25, .3, .23, 3.3, o_, 0, on=K); b(4.96, 3.26, -1.25, .06, 1.45, 3.5, 'fusta_v', 0, on=K)
    for k in range(17):
        if k not in (4, 11): b(.79, .04, .34 + k * .070, .003, 2.14, .058, ('drap', 'tub', 'teula', 'crema', 'verda_y')[k * 3 % 5], 0, on=K)


def duna_g(u, y, v0, v1, h, n=30):
    """La pols arraconada a cada graó, contra la paret de l'est."""
    bm = bmesh.new(); W = [[bm.verts.new(P(U1 - .002 - .62 * i / n, y - .004 + h * max(0, 1 - 1.25 * i / n + .55 * gra_(U1 - .62 * i / n, v0 + .3 * j / n)) ** 2 * (1 - .7 * (j / n) ** 4), v0 + .002 + (v1 - v0 - .002) * j / n)) for i in range(n + 1)] for j in range(n + 1)]
    for j in range(n):
        for i in range(n): bm.faces.new((W[j][i], W[j][i + 1], W[j + 1][i + 1], W[j + 1][i]))
    amunt(bm)
    return obj('duna', bm, 'sorra', True)


C.FES = fes
if '--obert' in C.ARGS:                                            # control: l'armari obert
    def fes_o():
        fes(); R = Matrix.Translation(P(3.36, 0, -2.25)) @ Matrix.Rotation(-1.7, 4, 'Z') @ Matrix.Translation(-P(3.36, 0, -2.25))
        for o in MOB['armari']: o.data.transform(R)
    C.FES = fes_o
if __name__ == '__main__': C.main()
