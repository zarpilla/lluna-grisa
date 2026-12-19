"""
Un tros de carrer de Cendrosa amb l'acabat definitiu: la casa de la bomba per fora, la veïna, la casa dels plats, la cisterna i el terra.

    blender -b -P models/carrer.py -- --render carpeta [--rapid]   imatges de control (Cycles) des de l'alçada dels ulls
    blender -b -P models/carrer.py                                 public/carrer: carrer.glb i les textures
                                                                   (`*_d`: els colors de la versió dibuixada, sobre la mateixa malla)

Coordenades: les de cuina.py (relatives al centre de la casa de la bomba: u a l'est, y amunt, v al sud); el terra del poble és a y = -0,1.

La llum, a diferència de la cuina, no depèn de la càmera (aquí és lliure): `llum` desa quanta claror de cel (vermell) i quants rebots
de sol (verd) arriben a cada punt, i el joc hi posa el color i la força segons l'aire que queda. El sol directe, en temps real.

Tres atles: `prop` (el que es toca), `terra` (40 × 36 m de plaça) i `fons` (les altres cases, amb menys detall).
"""
import math, os, sys, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuina as C
from cuina import G, M, P, S, b, torn, tub, tela, pla, obj, lin, hx

ARGS, RAPID = C.ARGS, C.RAPID
C.LLEU = True
OUT = C.OUT = os.path.join(C.AQUI, '..', 'public', 'carrer')
Y0 = -.1                                                            # el terra del poble
PROP, TERRA, FONS, TRAPA, DUNA, TAPA = [], [], [], [], [], []
PLA_T = (-20., 20., -6., 30.)                                       # el tros de terra: u0, u1, v0, v1
rnd = random.Random(11)


# ─── La versió dibuixada: els mateixos materials, amb les taques retallades i sense brutícia, pols ni gra ──────

DIBUIX = False


def dibuixa():
    """Torna a fer tots els materials, dibuixats. Es crida al final, amb la malla i les UV ja fetes."""
    global DIBUIX
    DIBUIX = True; abans = {m: k for k, m in M.items()}
    _rampa, _soroll = G.rampa, G.soroll
    def rampa(g, x, a, b_, y0=0., y1=1.):
        if (a, b_) == (.3, .7): return .5                           # els materials senzills, d'un sol to
        if (a, b_) == (.665, .70): a = b_ = .705                    # la pintura saltada de les fustes, només on n'hi ha molta
        m, d = (a + b_) / 2, (b_ - a) * .03; return _rampa(g, x, m - d, m + d, y0, y1)
    def soroll(g, esc, det=5, rug=.6, estira=None, dist=0.): return _soroll(g, esc * (.55 if esc > 5 else .8), min(det, 1.5), .45, estira, dist)
    def fi(g, col, *_, **__):
        p = g.n('ShaderNodeBsdfPrincipled', name='bsdf'); g.l(col, p.inputs['Base Color']); o = g.n('ShaderNodeOutputMaterial', name='surt'); g.l(p.outputs[0], o.inputs[0]); e = g.n('ShaderNodeEmission', name='color'); g.l(col, e.inputs[0]); return g.m
    def viu(h):
        import colorsys
        if not isinstance(h, str): return h
        H, s_, v = colorsys.rgb_to_hsv(*hx(h)); s_, v = (min(.78, s_ * 1.45 + .03), min(.96, v * 1.12 + .07)) if v > .33 else (s_, v); return '#%02x%02x%02x' % tuple(round(c * 255) for c in colorsys.hsv_to_rgb(H, s_, v))
    _mes = G.mes
    def mes(g, f, a, b_, mode='MIX'): return _mes(g, f, viu(a), viu(b_), mode)
    G.rampa, G.soroll, G.fi, G.mes = rampa, soroll, fi, mes; mats()
    for o in S.objects:
        for q in (o.material_slots if o.type == 'MESH' else ()): q.material = M[abans[q.material]]


# ─── Materials ─────────────────────────────────────────────────────────────────

def facana_d(nom, a, b_, socol, gast, hs):
    """La mateixa paret, dibuixada: un to, el sòcol amb escrostonats grans, uns quants regalims, esquerdes i la pedra on ha caigut l'arrebossat."""
    g = G(nom); z = g.xyz()[2]; n3 = g.soroll(1.1, 3); col = g.mes(g.rampa(g.soroll(.5, 2), .56, .58), b_, g.mes(.5, a, b_))
    if socol:
        so = g.op('SUBTRACT', 1., g.rampa(z, hs, hs + .004)); pe = g.rampa(g.soroll(2.2, 3), .60, .602); col = g.mes(g.op('MULTIPLY', so, g.op('SUBTRACT', 1., pe)), col, socol)
    col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', g.rampa(g.soroll(1., 2, estira=(6, 6, .3)), .655, .66), g.rampa(z, 1.6, 1.61)), .35), col, '#8d8270')
    t = .68 - .07 * gast; ca = g.op('ADD', n3, g.rampa(z, .9, -.1, 0, .03)); c1 = g.rampa(ca, t, t + .002); vo = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vc = g.n('ShaderNodeTexVoronoi'); v = g.vec((3., 3., 5.))
    for q in (vo, vc): g.l(v, q.inputs['Vector']); q.inputs['Scale'].default_value = 1
    col = g.mes(c1, col, g.mes(g.rampa(vo.outputs[0], .06, .065), '#6b5c48', g.mes(g.rampa(g.xyz(vc.outputs['Color'])[0], .5, .502), '#a08d72', '#b8a78a')))
    w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 3; g.l(g.pos, nn.inputs['Vector']); g.l(g.pos, w.inputs[0]); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = .3; g.l(sc.outputs[0], w.inputs[1])
    vq = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vq.inputs['Scale'].default_value = .7; g.l(w.outputs[0], vq.inputs['Vector']); M[nom] = g.fi(g.mes(g.op('MULTIPLY', g.rampa(vq.outputs[0], .011, .0105), g.rampa(g.soroll(.6, 2), .56, .562)), col, '#3d352c'))


def facana(nom, a, b_, socol=None, gast=.5, hs=.95):
    """Paret de fora: emblanquinat a capes, sòcol pintat, regalims, i on ha caigut l'arrebossat es veu el morter i la pedra."""
    if DIBUIX: return facana_d(nom, a, b_, socol, gast, hs)
    g = G(nom); z = g.xyz()[2]; n1, n2, n3 = g.soroll(.55, 6), g.soroll(7, 7, .65), g.soroll(1.5, 8, .68)
    col = g.mes(g.rampa(n1, .35, .65), a, b_); col = g.mes(g.rampa(n2, .50, .72, 0, .35), col, '#d9d3c4')
    if socol:
        so = g.op('SUBTRACT', 1., g.rampa(g.op('ADD', z, g.op('MULTIPLY', g.op('SUBTRACT', n2, .5), .02)), hs, hs + .008)); pe = g.rampa(g.op('ADD', g.soroll(3.4, 8, .72), g.rampa(z, .5, 0, 0, .08)), .55, .58)
        col = g.mes(g.op('MULTIPLY', so, g.op('SUBTRACT', 1., pe)), col, g.mes(n1, socol, g.mes(.3, socol, '#cfc6b4')))
    col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1., 5, .6, estira=(3.2, 3.2, .28)), .50, .74), g.rampa(z, .6, 3.2, .12, .62)), col, '#6f675a')   # regalims de dalt
    col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', z, g.op('MULTIPLY', n3, .7)), .85, .1), .62), col, '#857e72')                                      # esquitxos i pols de baix
    cau_ = g.op('ADD', n3, g.op('MULTIPLY', g.vora(.05), .05)); t = .74 - .13 * gast; cau_ = g.op('ADD', cau_, g.rampa(z, 1.0, -.1, 0, .07))
    c1, c2 = g.rampa(cau_, t, t + .006), g.rampa(cau_, t + .045, t + .055)
    col = g.mes(c1, col, g.mes(n2, '#8d7f69', '#a69679'))
    vo = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vc = g.n('ShaderNodeTexVoronoi'); v = g.vec((3.4, 3.4, 5.6))
    for q in (vo, vc): g.l(v, q.inputs['Vector']); q.inputs['Scale'].default_value = 1
    pe = g.rampa(vo.outputs[0], .03, .12); pedra = g.mes(pe, '#6b6152', g.mes(g.xyz(vc.outputs['Color'])[0], '#77706a', '#a3957f')); col = g.mes(c2, col, pedra)
    # esquerdes
    w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 3; g.l(g.pos, nn.inputs['Vector']); g.l(g.pos, w.inputs[0]); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = .35; g.l(sc.outputs[0], w.inputs[1])
    vq = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vq.inputs['Scale'].default_value = .7; g.l(w.outputs[0], vq.inputs['Vector']); esq = g.op('MULTIPLY', g.rampa(vq.outputs[0], .007, 0.), g.rampa(g.soroll(.6, 2), .54, .62)); col = g.mes(g.op('MULTIPLY', esq, .85), col, '#3d372f')
    alt = g.op('SUBTRACT', g.op('ADD', g.op('MULTIPLY', n2, .35), g.op('MULTIPLY', g.op('MULTIPLY', pe, c2), .8)), g.op('ADD', g.op('ADD', g.op('MULTIPLY', c1, .7), g.op('MULTIPLY', c2, .9)), esq))
    M[nom] = g.fi(col, .92, alt, .012, brut=.75, pols=.7)


def mats():
    M.update(C.mats())
    facana('cal', '#cfc7b6', '#e2dccd', '#9a5f47', .5); facana('ocrefac', '#b98f55', '#cfac74', '#8f8574', .55, .7); facana('blaufac', '#7d9a99', '#9db4ae', '#d5cebd', .6, .8)
    facana('corall', '#b0705c', '#c48a72', '#d0c7b5', .5); facana('gris1', '#b5ada0', '#cdc5b6', '#6f8a88', .6); facana('gris2', '#c4b79b', '#d6ccb4', None, .7)
    facana('tapia', '#a3957e', '#b8aa90', None, 1.35)
    g = G('terrapla'); x, y, _ = g.xyz(); v_ = g.op('MULTIPLY', y, -1.)
    n0, n1, n2 = g.soroll(.22, 6), g.soroll(1.1, 8, .65), g.soroll(9, 8, .7)
    if DIBUIX: n2 = .5
    pols = g.mes(.5, '#9b9080', '#a89c8a') if DIBUIX else g.mes(g.rampa(n0, .38, .62), '#6f695f', '#8a8377'); pols = g.mes(g.rampa(n0 if DIBUIX else n1, .40, .70, 0, .55), pols, '#b5a994' if DIBUIX else '#9b9487'); pols = g.mes(g.rampa(n2, .52, .75, 0, .5), pols, '#564f46')
    # lloses irregulars davant la casa, al voltant de la cisterna i pel camí del mig
    w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 2.; g.l(g.pos, nn.inputs['Vector']); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = .22; g.l(g.pos, w.inputs[0]); g.l(sc.outputs[0], w.inputs[1])
    vo = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vc = g.n('ShaderNodeTexVoronoi')
    for q in (vo, vc): g.l(w.outputs[0], q.inputs['Vector']); q.inputs['Scale'].default_value = 1.55; q.inputs['Randomness'].default_value = .85
    junt = g.rampa(vo.outputs[0], .055, .02); r, r2, _ = g.xyz(vc.outputs['Color'])
    llosa = g.mes(r, '#7b7469', '#a69d8c'); llosa = g.mes(g.op('MULTIPLY', r2, .4), llosa, '#8a7661'); llosa = g.mes(g.rampa(n2, .45, .75, 0, .4), llosa, '#5f584e')
    ab = lambda c: g.op('ABSOLUTE', c); mx = lambda p, q: g.op('MAXIMUM', p, q); mn = lambda p, q: g.op('MINIMUM', p, q)
    dq = g.op('SUBTRACT', mx(ab(x), ab(g.op('SUBTRACT', v_, 22.))), 4.1)                                        # distàncies (negatives a dins): cisterna, vorera, camí
    dv = mx(g.op('SUBTRACT', v_, 5.35), g.op('SUBTRACT', ab(g.op('SUBTRACT', x, 3.)), 15.)); dc = mx(g.op('SUBTRACT', ab(g.op('ADD', x, .2)), 1.7), g.op('SUBTRACT', ab(g.op('SUBTRACT', v_, 12.)), 8.))
    di = mn(mn(dq, dv), dc); hi = g.rampa(g.op('ADD', di, g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), 2.6)), .25, -.25)
    tapat = g.rampa(g.op('ADD', g.op('MULTIPLY', n1, .8), g.op('MULTIPLY', n2, .25)), .50, .64)                 # la pols que les tapa
    tapat = mx(tapat, g.op('MULTIPLY', g.op('MULTIPLY', junt, .75), 1.)); vis = g.op('MULTIPLY', hi, g.op('SUBTRACT', 1., tapat))
    col = g.mes(vis, pols, llosa); col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', hi, junt), .55), col, '#3f3931')
    # el rec de pedra que baixava de la cisterna
    rec = g.rampa(ab(g.op('SUBTRACT', v_, 5.75)), .17, .13); vr = g.rampa(g.op('SUBTRACT', .24, ab(g.op('SUBTRACT', ab(g.op('SUBTRACT', v_, 5.75)), .22))), .16, .20)
    tall = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', x, 1.1)), .5)), .49, .475); rc = g.mes(n1, '#8f887b', '#b0a796')
    vr = g.op('MULTIPLY', g.op('MULTIPLY', vr, tall), g.rampa(n1, .66, .56)); col = g.mes(vr, col, rc); col = g.mes(g.op('MULTIPLY', rec, .7), col, '#4a443c')
    # petjades i roderes velles, i pedretes
    pd = g.n('ShaderNodeTexVoronoi'); pd.inputs['Scale'].default_value = 11; g.l(g.pos, pd.inputs['Vector']); ped = g.op('MULTIPLY', g.rampa(pd.outputs['Distance'], .26, .18), g.rampa(g.xyz(pd.outputs['Color'])[0], .90, .93)); col = g.mes(g.op('MULTIPLY', ped, .6), col, g.mes(g.xyz(pd.outputs['Color'])[1], '#6a645b', '#b3aa9a'))
    alt = g.op('ADD', g.op('ADD', g.op('MULTIPLY', vis, .9), g.op('MULTIPLY', n2, .30)), g.op('ADD', g.op('MULTIPLY', ped, .5), g.op('SUBTRACT', g.op('MULTIPLY', vr, .9), g.op('MULTIPLY', rec, 1.6))))
    M['terrapla'] = g.fi(col, g.op('SUBTRACT', .95, g.op('MULTIPLY', vis, .25)), alt, .016, brut=.5, pols=0.)
    def simple(nom, a, b_, rug, metall=0., esc=6, gruix=.0006, **k):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, metall, **k)
    simple('polsm', '#7b756a', '#958e81', .97, esc=3, gruix=.008, pols=0, brut=.4); simple('pedra', '#8b8376', '#b3aa99', .8, esc=4, gruix=.006, gasta='#c4bcab', quantgasta=.5)
    simple('vidrebrut', '#20262a', '#39403f', .22, pols=.0, gruix=.0002); simple('interior', '#5d5347', '#776b5a', .95); simple('terrat', '#8f6049', '#a97a5e', .85, esc=2, gruix=.003, pols=1.)
    simple('zinc', '#7b8386', '#9aa0a0', .45, .6, gasta='#7a5238', quantgasta=.9); simple('fang', '#4a443b', '#6e665a', .7, esc=2, gruix=.01, pols=.4); simple('fulla', '#6a4d30', '#8d6e45', .9)
    simple('cartell', '#b65a49', '#c96a5c', .6, gasta='#4a3028', quantgasta=.8); simple('lletra', '#e8dfc9', '#f0e8d6', .7, pols=.1); simple('lletrafosca', '#33302c', '#454039', .7, pols=.1)
    g = G('escorca'); n = g.soroll(1., 7, .6, estira=(9, 9, 1.6)); M['escorca'] = g.fi(g.mes(g.rampa(n, .35, .65), '#5f564a', '#93887a'), .95, n, .02, pols=.3)
    for nom, c in (('blau', '#56768c'), ('coral', '#b4604c'), ('crem', '#cbbf9f')):
        g = G('p_' + nom); v2 = g.soroll(1., 3, .5, estira=(60, 60, 3)); pe = g.rampa(g.op('ADD', g.soroll(5, 8, .7), g.op('MULTIPLY', v2, .25)), .665, .70); M['p_' + nom] = g.fi(g.mes(pe, g.mes(g.soroll(2.5), c, g.mes(.3, c, '#d8d2c2')), g.mes(v2, '#5a4632', '#80694b')), .6, g.op('SUBTRACT', g.op('MULTIPLY', v2, .25), pe), .0016)
    M['p_verd'] = M['verda_y']


# ─── Peces ─────────────────────────────────────────────────────────────────────

class F:
    """Un marc posat al pla: origen i gir (com rotation.y de three). dx al llarg de la façana, dz cap enfora."""
    def __init__(s, u, v, gir, on): s.u, s.v, s.g, s.on = u, v, gir, on
    def p(s, dx, y, dz): return s.u + dx * math.cos(s.g) + dz * math.sin(s.g), y, s.v - dx * math.sin(s.g) + dz * math.cos(s.g)
    def b(s, dx, y, dz, w, h, d, mat, bis=.006, **k): return b(*s.p(dx, y, dz), w, h, d, mat, 0 if s.on is FONS else bis, gir=s.g, on=s.on, **k)
    def costat(s, k): return F(s.u, s.v, s.g + k * math.pi / 2, s.on)
    def quad(s, x0, x1, y0, y1, dz, mat):
        if x1 - x0 < .005 or y1 - y0 < .005: return
        o = pla(s.p(x0, y0, dz), s.p(x1, y0, dz), s.p(x1, y1, dz), s.p(x0, y1, dz), mat, s.on); n = Vector((math.sin(s.g), -math.cos(s.g), 0))
        if o.data.polygons[0].normal.dot(n) < 0: o.data.flip_normals()
    def text(s, t, dx, y, dz, mida, mat):
        cu = bpy.data.curves.new('text', 'FONT'); cu.body = t; cu.size = mida; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .002; cu.resolution_u = 3; cu.space_character = 1.08
        o = bpy.data.objects.new('text', cu); S.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
        bm.transform(Matrix.Translation(P(*s.p(dx, y, dz))) @ Matrix.Rotation(s.g, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')); return obj('text', bm, mat, on=s.on)


def mur(f, w, on, h, forats, mat, fons=.14):
    """Una cara de casa, de terra a dalt, amb els forats [(centre, ample, baix, dalt)] i els seus brancals."""
    x = -w / 2
    for m, a, y0, y1 in sorted(forats):
        f.quad(x, m - a / 2, Y0, h, on, mat); f.quad(m - a / 2, m + a / 2, Y0, y0, on, mat); f.quad(m - a / 2, m + a / 2, y1, h, on, mat); x = m + a / 2
        for s in (-1, 1): f.b(m + s * (a / 2 + .003), y0, on - fons / 2 - .001, .03, y1 - y0, fons, mat, 0)
        f.b(m, y1 - .012, on - fons / 2 - .001, a, .03, fons, mat, 0)
    f.quad(x, w / 2, Y0, h, on, mat)


def marc(f, m, a, y0, y1, dz, fusta, creu=True):
    """Bastiment de fusta amb creuera."""
    for s in (-1, 1): f.b(m + s * (a / 2 - .042), y0 + .01, dz, .06, y1 - y0 - .02, .05, fusta)
    for y in (y0 + .012, y1 - .075): f.b(m, y, dz, a - .14, .06, .05, fusta)
    if creu: f.b(m, y0 + .07, dz, .045, y1 - y0 - .14, .042, fusta); f.b(m, y0 + (y1 - y0) * .62, dz, a - .14, .032, .038, fusta)


def porticons(f, m, a, y0, y1, on, fusta, obert, caigut=False):
    """Dos porticons de llibret; oberts queden plans contra la paret."""
    w = a / 2 - .02; h = y1 - y0 - .02
    for s in (-1, 1):
        c = m + s * ((a / 2 + w / 2 + .05) if obert else (w / 2 + .008)); dz = on + (.035 if obert else -.03); g = F(*_uv(f, c, dz), f.g + (s * .10 if obert else 0), f.on)
        tb = {}
        if caigut and s > 0: g = F(*_uv(f, c - .05, dz + .04), f.g + .12, f.on); y0 -= .16
        for q in (-1, 1): g.b(q * (w / 2 - .03), y0 + .01, 0, .06, h, .035, fusta)
        for y in (y0 + .01, y0 + h * .5 - .03, y0 + h - .06): g.b(0, y, 0, w - .12, .07, .032, fusta)
        n = int(h / .062)
        for k in range(n):
            y = y0 + .09 + k * (h - .13) / n
            if abs(y - (y0 + h * .5)) > .06 and rnd.random() > .06: g.b(0, y, 0, w - .12, .05, .008, fusta, 0, tomba=.75)


def _uv(f, dx, dz): q = f.p(dx, 0, dz); return q[0], q[2]


def portafusta(f, m, a, y1, dz, fusta):
    n = 5; w = (a - .06) / n
    for k in range(n): f.b(m - a / 2 + .03 + w * (k + .5), Y0 + .012, dz, w - .006, y1 - Y0 - .03, .04, fusta, .006)
    for y in (.22, 1.55): f.b(m, y, dz + .03, a - .14, .12, .022, fusta, .005)
    torn(*f.p(m + a / 2 - .14, .95, dz + .02), [(.012, 0), (.014, .03), (.03, .04), (.032, .055), (.02, .07), (0, .072)], 'llauto', 12, (math.sin(f.g), 0, math.cos(f.g)), f.on)


def duna(f, x0, x1, on, alt, fons, ll, mat='polsm', sem=0, ona=1.):
    """Pols arrambada a una paret."""
    bm = bmesh.new(); m = max(4, int((x1 - x0) * 5)); V = []
    for j in range(13):
        t = j / 12
        fila = []
        for i in range(m + 1):
            s = i / m; x = x0 + (x1 - x0) * s; pu = min(1, min(s, 1 - s) * (x1 - x0) / .9); pu = pu * pu * (3 - 2 * pu); nn = .65 + ona * .6 * noise.noise(Vector((x * .9 + sem, sem * 3.1, 0))) + ona * .2 * noise.noise(Vector((x * 3., sem, t)))
            q = f.p(x, Y0 + .015 + alt * pu * nn * (1 - t) ** 1.8 + .012 * noise.noise(Vector((x * 5, t * 4, sem))) * (1 - t) * pu, on - .02 + fons * (.35 + .65 * pu) * t * (.8 + .4 * nn)); fila.append(bm.verts.new(P(*q)))
        V.append(fila)
    for j in range(12):
        for i in range(m): bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if sum(q.normal.z for q in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return obj('duna', bm, mat, True, ll)


def cornisa(f, w, d, y, mat='pedra'):
    for k, (a, o) in enumerate(((w, d / 2), (d, w / 2), (w, d / 2), (d, w / 2))):
        g = f.costat(k); g.b(0, y, o + .02, a + .24, .10, .16, mat, .02); g.b(0, y + .10, o - .04, a + .16, .13, .28, 'cal' if mat == 'pedra' else mat, .012)
        n = int((a + .2) / .42)
        for i in range(n): g.b(-(a + .2) / 2 + (i + .5) * (a + .2) / n, y + .228, o - .02, (a + .2) / n - .008, .035, .36, 'teula', .008, sacs=.004)


def casa(u, v, gir, w, h, d, mat, porta, fin='porticons', simple_=True, on=None, sostre=True):
    """Una casa tancada de les de lloc.ts: porta a un costat, finestra a l'altre. `h` des del terra."""
    f = F(u, v, gir, on); t = h + Y0; o = d / 2 + .012; pm, fm = -w * .22, w * .22; prof = 1.5 if fin == 'plats' else .14
    mur(f, w, o, t, [(pm, 1.1, Y0, 2.1 + Y0), (fm, 1.4, 1 + Y0, 2 + Y0)], mat)
    f.b(pm, Y0, o - .16, 1.1, 2.1, .02, 'interior', 0); portafusta(f, pm, 1.1, 2.1 + Y0, o - .10, porta); f.b(pm, Y0 - .02, o + .14, 1.4, .08, .36, 'pedra', .015)
    f.b(fm, 1 + Y0 - .07, o + .03, 1.62, .07, .24, 'pedra', .012); y0, y1 = 1 + Y0, 2 + Y0
    if fin == 'plats':                                            # la taula parada, darrere el vidre
        for s in (-1, 1): f.b(fm + s * 1.1, .2, o - .9, .04, 2., 1.6, 'interior', 0)
        f.b(fm, .2, o - 1.7, 2.2, 2., .04, 'interior', 0); f.b(fm, 2.1, o - .9, 2.2, .04, 1.6, 'interior', 0); f.b(fm, .16, o - .9, 2.2, .04, 1.6, 'interior', 0)
        f.b(fm, .86, o - .62, 1.7, .045, .8, 'fusta_u', .008); tela(lambda s, q: f.p(fm - .75 + 1.5 * s, .908 + .004 * math.sin(s * 9 + q * 5), o - .95 + .7 * q), 20, 10, 'hule', .003, f.on)
        for x, z in ((-.45, -.45), (.05, -.42), (.48, -.5), (-.2, -.78), (.3, -.8)):
            q = f.p(fm + x, .915, o + z); torn(*q, [(.05, 0), (.07, .006), (.115, .022), (.118, .025), (.07, .012), (0, .010)], 'esmalt', 24, None, f.on); C.tassa(*f.p(fm + x + .16, .915, o + z + .04), rnd.choice(['esmalt', 'ocrem', 'tub']), rnd.random() * 6, f.on)
        torn(*f.p(fm - .0, .915, o - .6), [(.06, 0), (.075, .05), (.07, .12), (.045, .16), (.05, .2), (0, .2)], 'tub', 20, None, f.on); marc(f, fm, 1.4, y0, y1, o - .10, porta)
    else:
        f.b(fm, y0, o - .13, 1.4, 1., .01, 'vidrebrut', 0); marc(f, fm, 1.4, y0, y1, o - .10, porta, True)
        if fin != 'vidre': porticons(f, fm, 1.4, y0, y1, o, porta, fin == 'obert', fin == 'caigut')
    if fin == 'plats': porticons(f, fm, 1.4, y0, y1, o, porta, True, True)
    for k, (a, q) in enumerate(((d, w / 2), (w, d / 2), (d, w / 2)), 1):
        g = f.costat(k); fo = [(a * .2, .9, 1.2, 2.)] if a > 6 and h < 5 else []; mur(g, a, q + .012, t, fo, mat)
        for m, a2, p, r in fo: g.b(m, p, q - .1, a2, r - p, .01, 'vidrebrut', 0); porticons(g, m, a2, p, r, q + .012, porta, False); g.b(m, p - .07, q + .04, a2 + .2, .07, .2, 'pedra', .012)
    if h > 5:                                                       # un pis: balcó i dues finestres
        for x in (-w * .22, w * .22): porticons(f, x, 1.1, 3.4, 5., o + .03, porta, False); f.b(x, 3.28, o + .25, 1.5, .09, .6, 'pedra', .012); [tub([f.p(x - .7 + i * .2, 3.37, o + .52), f.p(x - .7 + i * .2, 4.2, o + .52)], .009, 'ferro', f.on, n=6) for i in range(8)]; tub([f.p(x - .72, 4.2, o), f.p(x - .72, 4.2, o + .52), f.p(x + .72, 4.2, o + .52), f.p(x + .72, 4.2, o)], .014, 'ferro', f.on)
    cornisa(f, w, d, t); f.b(0, t + .05, 0, w - .1, .1, d - .1, 'terrat', 0)
    q = f.p(-w * .3, t + .1, -d * .2); b(*q, .6, 1.1, .6, mat, .02, gir=gir, on=on); b(q[0], q[1] + 1.1, q[2], .78, .08, .78, 'pedra', .015, gir=gir, on=on)
    tub([f.p(w / 2 - .18, t - .02, o + .06), f.p(w / 2 - .18, .1, o + .06), f.p(w / 2 - .18, .02, o + .16)], .04, 'zinc', on, .1)
    for k, (a, q) in enumerate(((w, d / 2), (d, w / 2), (w, d / 2), (d, w / 2))): duna(f.costat(k), -a / 2 + .2, a / 2 - .2, q + .012, .28, .95, on, sem=u + k * 7.3)
    return f


def caixot(u, y, v, w, h, d, gir=0., on=PROP):
    f = F(u, v, gir, on); n = max(3, round(h / .19)); f.b(0, y + .01, 0, w - .07, h - .02, d - .07, 'interior', 0)
    for k, (a, o) in enumerate(((w, d / 2), (d, w / 2), (w, d / 2), (d, w / 2))):
        g = f.costat(k)
        for i in range(n): g.b(0, y + i * h / n + .006, o - .025, a - .02, h / n - .014, .02, 'fusta_u' if k % 2 == 0 else 'fusta_v', .004, sacs=.003)
        for s in (-1, 1): g.b(s * (a / 2 - .06), y, o - .006, .09, h, .02, 'fusta_y', .004)
        g.b(0, y + h * .46, o - .004, a - .2, .08, .018, 'fusta_u' if k % 2 == 0 else 'fusta_v', .004)
    m = round(d / .2)
    for i in range(m): f.b(0, y + h - .02, -d / 2 + (i + .5) * d / m, w, .022, d / m - .012, 'fusta_u', .004, sacs=.003)


def arbre(u, v, on):
    r = random.Random(5)
    def branca(p, dir_, rad, ll, niv):
        n = 5; pts = [p]; R = [rad]
        for i in range(n):
            dir_ = (dir_ + Vector((r.gauss(0, .16), r.gauss(0, .16), r.gauss(.03, .10)))).normalized(); p = p + dir_ * ll / n; pts.append(p); R.append(rad * (1 - .42 * (i + 1) / n))
        bm = bmesh.new(); k = [11, 8, 6, 5, 4][min(niv, 4)]; files = []
        for i, q in enumerate(pts):
            t = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized(); a = t.orthogonal().normalized(); c = t.cross(a); e = 1.5 if niv == 0 and i == 0 else 1.
            files.append([bm.verts.new(q + (a * math.cos(2 * math.pi * j / k) + c * math.sin(2 * math.pi * j / k)) * R[i] * e * (1 + .12 * r.gauss(0, 1) * (niv == 0))) for j in range(k)])
        for A, B in zip(files, files[1:]):
            for j in range(k): bm.faces.new((A[j], A[(j + 1) % k], B[(j + 1) % k], B[j]))
        bm.faces.new(files[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('branca', bm, 'escorca', True, on)
        if niv >= 4: return
        for q in range([4, 3, 3, 2][niv]):
            i = n if q == 0 else r.choice([2, 3, 4, 5]); ang = r.uniform(.35, .8) * (.5 if q == 0 else 1); eix = dir_.orthogonal().normalized(); eix.rotate(Matrix.Rotation(r.uniform(0, 6.28), 3, dir_)); d2 = (dir_ * math.cos(ang) + eix * math.sin(ang)); d2.z = max(d2.z, -.05 if niv > 1 else .25)
            branca(pts[i], d2.normalized(), R[i] * (.78 if q == 0 else .58), ll * r.uniform(.62, .80), niv + 1)
    branca(P(u, Y0 - .1, v), Vector((.04, .03, 1)), .21, 2.5, 0)
    for k in range(14):
        a = k / 14 * 2 * math.pi; b(u + math.cos(a) * 1.0, Y0 - .05, v + math.sin(a) * 1.0, .34, .40 + .03 * r.random(), .425, 'pedra', .03, gir=-a, on=on, sacs=.02)
    torn(u, Y0, v, [(.95, .2), (.6, .26), (.25, .3), (0, .3)], 'polsm', 24, None, on)


def parra(f, x0, y, on_, n, on):
    """Una enfiladissa seca: tiges que busquen amunt, i quatre fulles."""
    r = random.Random(3)
    for k in range(n):
        x, h = x0 + r.gauss(0, .06), Y0; pts = [f.p(x, h, on_ + .02)]; dx = r.gauss(0, .6)
        for i in range(r.randint(7, 15)):
            dx = dx * .7 + r.gauss(0, .25) - (x - x0) * .35; x = min(x0 + .8, max(x0 - .42, x + dx * .20)); h += r.uniform(.12, .28); pts.append(f.p(x, h, on_ + .012 + .015 * r.random()))
            if h > y: break
            if r.random() < .5:
                c = Vector(P(*f.p(x + r.gauss(0, .04), h, on_ + .03))); a, e = Vector((r.gauss(0, 1), r.gauss(0, .3), r.gauss(-.4, .6))).normalized() * .05, Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized() * .035
                bm = bmesh.new(); bm.faces.new([bm.verts.new(c + q) for q in (-a, e, a, -e)]); obj('fulla', bm, 'fulla', False, on)
        tub(pts, r.uniform(.004, .011), 'escorca', on, .03, 5)


def cercle(c, r, eix, k=26): return [tuple(Vector(c) + Vector((math.cos(a) * eix[0] * r, math.sin(a) * r, math.cos(a) * eix[1] * r))) for a in [2 * math.pi * i / k for i in range(k + 1)]]


def bicicleta(u, v, on):
    e = (1, 0); y = Y0 + .33; D, E = (u - .52, y, v), (u + .52, y, v); cx = lambda a, h, z=0.: (u + a, Y0 + h, v - .10 * (h - .33) + z)
    for q in (D, E):
        tub(cercle(q, .31, e), .016, 'negre', on, .01, 8); tub(cercle(q, .285, e), .009, 'zinc', on, .01, 6)
        for k in range(10): a = k * math.pi / 10; tub([tuple(Vector(q) + Vector((math.cos(a) * .28 * s, math.sin(a) * .28 * s, 0))) for s in (-1, 1)], .0016, 'acer', on, n=4)
    for A, B in (((-.05, .30), (-.18, .80)), ((-.05, .30), (.36, .72)), ((-.16, .74), (.35, .80)), ((-.52, .33), (-.05, .30)), ((-.52, .33), (-.16, .74)), ((.52, .33), (.34, .86))): tub([cx(*A), cx(*B)], .015, 'p_blau', on, n=9)
    b(*cx(-.2, .81), .24, .05, .12, 'negre', .02, on=on); tub([cx(.34, .86), cx(.33, .95), cx(.30, .97, .24), cx(.18, .95, .26)], .011, 'acer', on, .04); tub([cx(.33, .95), cx(.30, .97, -.2), cx(.18, .95, -.22)], .011, 'acer', on, .04)


def test(u, v, on, r=.17, planta=True):
    torn(u, Y0, v, [(r * .7, 0), (r, .26), (r * 1.1, .27), (r * 1.1, .31), (r * .92, .31), (r * .88, .25), (0, .25)], 'teula', 22, None, on)
    if planta:
        for k in range(9): a = rnd.random() * 6.28; q = rnd.uniform(.1, .28); h = rnd.uniform(.12, .42); tub([(u, Y0 + .24, v), (u + math.cos(a) * q * .4, Y0 + .28 + h * .7, v + math.sin(a) * q * .4), (u + math.cos(a) * q, Y0 + .25 + h, v + math.sin(a) * q)], .004, 'fulla', on, .08, 5)


def cable(a, b_, on, cau=.5, r=.011): tub([(a[0] + (b_[0] - a[0]) * t, a[1] + (b_[1] - a[1]) * t - cau * 4 * t * (1 - t), a[2] + (b_[2] - a[2]) * t) for t in [k / 14 for k in range(15)]], r, 'negre', on, .3, 5)


# ─── El carrer ─────────────────────────────────────────────────────────────────

def bomba():
    """La casa de la bomba, per fora: una pell a 1 cm de les caixes, amb els mateixos forats que cuina.py."""
    f = F(0, 0, 0, PROP); e = .012
    mur(f, 10, 3.5 + e, 3., [(-2.7, 1.4, 1, 2), (-.2, 1.1, Y0, 2.1), (2.6, 1.2, 1, 2)], 'cal', .10); w = f.costat(3); mur(w, 7, 5 + e, 3., [(0, 1.4, 1, 2)], 'cal', .10)
    n = f.costat(2); mur(n, 10, 3.5 + e, 3., [(2.9, 1.4, 1.2, 2.2), (-2, 1.2, 1.4, 2.2)], 'cal', .10); mur(f.costat(1), 7, 5 + e, 3., [], 'cal')
    marc(f, -2.7, 1.4, 1, 2, 3.44, 'verda_y'); marc(w, 0, 1.4, 1, 2, 4.94, 'verda_y'); marc(n, 2.9, 1.4, 1.2, 2.2, 3.44, 'verda_y')
    for g, m, a, y, o in ((f, -2.7, 1.4, 1, 3.5), (f, 2.6, 1.2, 1, 3.5), (w, 0, 1.4, 1, 5.), (n, 2.9, 1.4, 1.2, 3.5), (n, -2, 1.2, 1.4, 3.5)): g.b(m, y - .07, o + .05, a + .22, .07, .24, 'pedra', .012)
    porticons(f, -2.7, 1.4, 1, 2, 3.5 + e, 'verda_y', True, True); porticons(w, 0, 1.4, 1, 2, 5 + e, 'verda_y', True)
    for g, m, a, y0, y1 in ((f, 2.6, 1.2, 1, 2), (n, -2, 1.2, 1.4, 2.2)): porticons(g, m, a, y0, y1, 3.5 + e, 'verda_y', False); g.b(m, y0, 3.43, a, y1 - y0, .02, 'interior', 0)
    # la porta: marc de pedra, graó, número i fanal
    for s in (-1, 1): f.b(-.2 + s * .64, 0, 3.53, .17, 2.12, .10, 'pedra', .012)
    f.b(-.2, 2.10, 3.53, 1.46, .20, .12, 'pedra', .014); f.b(-.2, Y0 - .02, 3.82, 1.7, .115, .66, 'pedra', .02, sacs=.006)
    f.b(.78, 1.75, 3.515, .18, .18, .02, 'esmalt', .004); f.text('7', .78, 1.84, 3.527, .15, 'lletrafosca')
    tub([(-.2, 2.62, 3.5), (-.2, 2.68, 3.8)], .012, 'ferro', PROP); torn(-.2, 2.50, 3.8, [(.15, 0), (.155, .005), (.09, .09), (.03, .13), (.02, .19), (0, .19)], 'tub', 24, None, PROP); torn(-.2, 2.47, 3.8, [(0, 0), (.03, .015), (.035, .05), (0, .07)], 'esmalt', 14, None, PROP)
    cornisa(f, 10, 7, 3.0)
    for u, v, a, d in ((-.85, 0, 8.2, 6.8), (4.12, -3.2, 1.7, .5), (4.12, 1.9, 1.7, 3.0)): b(u, 3.235, v, a, .03, d, 'terrat', 0, on=PROP)
    for q in ((4.05, 3.24, .47, 1.5, .08, .08), (4.05, 3.24, -2.97, 1.5, .08, .08), (3.33, 3.24, -1.25, .08, .08, 3.4), (4.77, 3.24, -1.25, .08, .08, 3.4)): b(*q, 'fusta_u', .008, on=PROP)
    g = F(4.05, -1.25, 0, TRAPA)
    for k in range(7): g.b(-.64 + k * .213, 3.30, 0, .205, .035, 3.46, 'verda_v', .005)
    for z in (-1.2, 0, 1.2): g.b(0, 3.335, z, 1.46, .03, .12, 'verda_v', .005)
    g.b(-.5, 3.365, 0, .16, .03, .03, 'ferro', .008)
    # el dipòsit del terrat i el tub blau que en baixa
    for x, z in ((-4.1, -2.5), (-2.9, -2.5), (-4.1, -1.3), (-2.9, -1.3)): b(x, 3.25, z, .08, .6, .08, 'ferro', .006, on=PROP)
    b(-3.5, 3.82, -1.9, 1.5, .06, 1.5, 'fusta_u', .008, on=PROP); torn(-3.5, 3.88, -1.9, [(.66, 0), (.67, .02), (.67, .35), (.685, .36), (.685, .40), (.67, .41), (.67, .85), (.69, .86), (.69, .91), (.66, .92), (.1, 1.02), (0, 1.03)], 'zinc', 36, None, PROP)
    tub([(-3.5, 4.0, -1.25), (-3.5, 4.0, -.9), (-3.5, 3.33, -.9), (-5.10, 3.33, -.9), (-5.10, .25, -.9), (-5.10, .25, -3.0)], .035, 'tub', PROP, .09)
    for y in (2.6, 1.4, .5): w.b(-.9, y, 5.04, .12, .05, .1, 'tub', .006)
    tub([(4.72, 3.0, 3.58), (4.72, .12, 3.58), (4.72, .03, 3.70)], .042, 'zinc', PROP, .1)
    # vida: un banc, la bicicleta, testos, una parra seca, un càntir
    for x in (-3.5, -1.95): b(x, Y0, 3.95, .07, .45, .34, 'fusta_y', .008, on=PROP)
    for k in range(3): b(-2.72, .35, 3.82 + k * .125, 1.9, .035, .115, 'fusta_u', .006, on=PROP, sacs=.004)
    torn(-3.3, .385, 3.95, [(.05, 0), (.10, .07), (.11, .14), (.06, .22), (.035, .25), (.045, .29), (.03, .29), (.02, .25), (0, .24)], 'teula', 22, None, PROP); bicicleta(2.75, 3.86, PROP)
    test(.98, 3.85, PROP); test(1.35, 3.75, PROP, .13); test(-1.38, 3.78, PROP, .15); test(-5.35, 3.2, PROP, .2); parra(f, -4.55, 2.95, 3.512, 11, PROP); parra(w, 3.1, 2.9, 5.012, 7, PROP)
    caixot(5.8, -.1, 1.2, 1.3, 1.1, 1.3, .02); caixot(5.7, -.1, -.4, 1.2, 1.1, 1.2, -.03); caixot(5.7, 1.0, -.4, 1.1, .9, 1.1, .05)
    for k, (a, b0, o, q) in enumerate(((-4.8, -1.2, 3.5, .30), (-3.2, 3.2, 5., .34), (-4.8, 4.8, 3.5, .5), (-3.2, 3.2, 5., .36))): duna(f.costat([0, 1, 2, 3][k]), a, b0, o + e, q, 1.1, PROP, sem=k * 3.7 + 1)
    duna(f, 1.6, 4.8, 3.5 + e, .22, .9, PROP, sem=9)
    # la pols que tapa la porta (s'aparta): el joc li posa el material
    duna(f, -2.0, 1.6, 3.46, 1.75, 2.1, DUNA, sem=21, ona=.22)


def placa():
    u, v = 0, 22; f = F(u, v, 0, PROP); R = 2.2
    for k in range(4):                                             # la cisterna, gairebé seca
        g = f.costat(k); g.b(0, Y0 - .1, R - .19, 4.4, .88, .38, 'pedra', .02); n = 5
        for i in range(n): g.b(-2.2 + (i + .5) * 4.5 / n - .05, .76, R - .19, 4.5 / n - .012, .11, .52, 'marbre', .022, sacs=.006)
        g.quad(-2.2, 2.2, Y0, .78, R + .004, 'tapia')
    b(u, Y0, v, 3.7, .12, 3.7, 'fang', 0, on=PROP); duna(F(u, v, math.pi, PROP), -1.8, 1.8, -1.82, .30, 1.6, PROP, sem=31)
    tub([(u + 1.5, .95, v - 1.7), (u + 1.5, 1.0, v - 1.45), (u + 1.5, .5, v - 1.4)], .03, 'tub', PROP, .08)
    # la font
    b(0, Y0 - .05, 24.5, .5, .25, .46, 'pedra', .02, on=PROP); b(0, .1, 24.5, .34, 1.18, .30, 'pedra', .03, on=PROP, sacs=.004); b(0, 1.28, 24.5, .46, .08, .42, 'marbre', .02, on=PROP); torn(0, 1.36, 24.5, [(.10, 0), (.13, .06), (.10, .15), (0, .2)], 'marbre', 20, None, PROP)
    tub([(0, 1.12, 24.6), (0, 1.12, 24.86), (0, 1.12, 24.97), (0, 1.06, 24.97)], .022, 'llauto', PROP, .05); b(0, 1.14, 24.82, .03, .07, .03, 'llauto', .006, on=PROP); b(0, 1.20, 24.82, .13, .018, .03, 'llauto', .006, on=PROP)
    for x, z, a, d in ((-.36, 24.97, .08, .66), (.36, 24.97, .08, .66), (0, 25.26, .64, .08), (0, 24.68, .64, .08)): b(x, Y0, z, a, .26, d, 'marbre', .014, on=PROP)
    b(0, Y0, 24.97, .66, .1, .6, 'fang', 0, on=PROP)
    # el tauler de la Kessel
    g = F(-6, 31, 0, PROP)
    for x in (-1, 1): g.b(x, Y0 - .2, 0, .11, 2.35, .11, 'fusta_y', .01)
    g.b(0, .78, .05, 2.24, 1.14, .05, 'cartell', .008); g.b(0, 1.93, .05, 2.4, .05, .14, 'ferro', .01); g.text('KESSEL S.A.', 0, 1.74, .078, .17, 'lletra'); g.b(0, 1.60, .077, 1.9, .012, .004, 'lletra', 0)
    g.text('TRASLLAT VOLUNTARI', 0, 1.42, .078, .155, 'lletra'); g.text('OBLIGATORI A PARTIR DE DIJOUS', 0, 1.22, .078, .095, 'lletra'); g.b(-.62, .86, .078, .36, .26, .003, 'paper', 0); g.b(-.15, .85, .078, .3, .27, .003, 'paper', 0); g.b(.6, .88, .078, .5, .2, .003, 'paper', 0)
    arbre(5.5, 15., PROP)
    # el pal i els cables
    pu, pv = -6.5, 8.; torn(pu, Y0 - .3, pv, [(.12, 0), (.11, 3), (.085, 7.1), (0, 7.12)], 'escorca', 12, None, PROP); b(pu, 6.3, pv, 1.3, .09, .09, 'fusta_u', .01, gir=.5, on=PROP)
    ai = [(pu + math.cos(.5) * s, 6.39, pv - math.sin(.5) * s) for s in (-.55, 0, .55)]
    for q in ai: torn(*q, [(.02, 0), (.04, .02), (.03, .05), (.04, .07), (0, .1)], 'esmalt', 12, None, PROP)
    tp = lambda q: (q[0], q[1] + .09, q[2]); cable(tp(ai[2]), (-3.2, 2.9, 3.6), PROP, .35); cable(tp(ai[0]), (-18.6, 3.1, 9.6), PROP, .6); cable(tp(ai[1]), (9.4, 3.4, 3.6), PROP, .9); cable(tp(ai[1]), (-21., 6.2, 46.), PROP, 1.6); cable((-.2, 2.7, 3.55), (-3.2, 2.9, 3.6), PROP, .06, .006)
    # la tàpia del pati i la roba oblidada
    for x0, x1 in ((-12.5, -8.1), (-6.9, -5.1)):
        g = F((x0 + x1) / 2, -3.3, 0, PROP); L = x1 - x0; mur(g, L, .16, 1.55, [], 'tapia'); mur(g.costat(2), L, .16, 1.55, [], 'tapia')
        for k in (1, 3): mur(g.costat(k), .32, L / 2, 1.55, [], 'tapia')
        n = int(L / .4); [g.b(-L / 2 + (i + .5) * L / n, 1.54, 0, L / n - .01, .05, .44, 'teula', .01, sacs=.008) for i in range(n)]; duna(g, -L / 2 + .1, L / 2 - .1, .16, .4, 1.2, PROP, sem=x0)
    torn(-10.5, Y0 - .1, 1.8, [(.05, 0), (.04, 2.3), (0, 2.31)], 'escorca', 10, None, PROP); L0, L1 = (-10.5, 2.1, 1.8), (-5.0, 2.25, 1.8); cable(L0, L1, PROP, .12, .006)
    for u0, a, mat, q in ((-9.2, 1.0, 'drapblau', .9), (-7.6, .62, 'drap', .7)): tela(lambda s, t: (u0 + a * s, 2.06 - .004 * 4 * s * (1 - s) - q * t, 1.8 + .05 * math.sin(s * 11 + t * 2) * t + .10 * t * t), 24, 14, mat, .004, PROP)


ALTRES = [(1, -26, 9, 3.4, 7, 'corall', 'p_crem', 'porticons'), (47, -52, 14, 4.2, 8, 'gris2', 'p_blau', 'vidre'), (42, -26, 8, 3, 7, 'gris1', 'p_coral', 'porticons'), (24, -8, 9, 5.8, 7, 'cal', 'p_blau', 'porticons'),
          (-24, -62, 7, 3, 7, 'gris2', 'p_verd', 'porticons'), (-22, -32, 9, 3.2, 7, 'blaufac', 'p_crem', 'porticons'), (44, -80, 8, 3.3, 7, 'ocrefac', 'p_blau', 'porticons'), (2, -86, 9, 3, 8, 'gris1', 'p_verd', 'porticons')]


def fes():
    mats(); bomba(); placa(); gir = lambda x, z: math.atan2(20 - x, -40 - z)
    casa(-2 - 20, -50 + 62, gir(-2, -50), 8, 3.1, 7, 'ocrefac', 'p_blau', 'plats', on=PROP)
    f = casa(13.3, -.2, 0, 8, 3.5, 7, 'blaufac', 'p_coral', 'caigut', on=PROP); f.b(.0, 2.42, 3.56, 2.3, .5, .05, 'p_crem', .01); f.text('FORN', 0, 2.67, 3.59, .42, 'lletrafosca')
    for x, z, w, h, d, m, p, q in ALTRES: casa(x - 20, z + 62, gir(x, z), w, h, d, m, p, q, on=FONS)
    u0, u1, v0, v1 = PLA_T; pla((u0, Y0 + .012, v0), (u1, Y0 + .012, v0), (u1, Y0 + .012, v1), (u0, Y0 + .012, v1), 'terrapla', TERRA)
    if TERRA[-1].data.polygons[0].normal.z < 0: TERRA[-1].data.flip_normals()
    # el que només hi és per a la llum: la vall i el volum de dins de les cases
    pla((-300, Y0 - .02, -300), (300, Y0 - .02, -300), (300, Y0 - .02, 300), (-300, Y0 - .02, 300), 'polsm', TAPA); b(0, Y0, 0, 9.4, 3.0, 6.4, 'interior', 0, on=TAPA)


def cel(forca):
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputWorld'); bg = t.nodes.new('ShaderNodeBackground'); t.links.new(bg.outputs[0], o.inputs[0]); bg.inputs[1].default_value = forca; bg.inputs[0].default_value = (1, 1, 1, 1); return bg


def detall():
    """Gra fi que es repeteix cada metre (soroll periòdic): pendent en x i y, i alçada. De prop, el que no arriben a fer els atles."""
    n = 512; r = np.random.default_rng(4); f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    esp = np.fft.fft2(r.standard_normal((n, n))) / k ** 1.05 * (k > 5) * np.exp(-(k / 190) ** 2); h = np.real(np.fft.ifft2(esp)); h /= h.std()
    gra = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * np.exp(-((k - 70) / 30) ** 2))); gra /= gra.std(); h = h + .55 * np.clip(gra - 1.2, 0, None) * 2
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)), (np.roll(h, -1, 0) - np.roll(h, 1, 0)); s = np.hypot(gx, gy).std() * 3.4; a = np.stack([gx / s, gy / s, h / 6], 2) * .5 + .5
    im = bpy.data.images.new('detall', n, n); im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((n, n, 1))], 2).astype(np.float32).ravel()); C.desa(im, 'detall.webp', 92)


def llum(objs, nom, mida, sol):
    k = dict(flotant=True, marge=10); C.cycles(24 if RAPID else 192)
    cel(1); sol.hide_render = True; a = C.pix(C.cuina_(objs, nom + '_cel', mida, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, **k))[..., :3].mean(2)
    cel(0); sol.hide_render = False; sol.data.energy = math.pi; sol.data.color = (1, 1, 1); e = C.pix(C.cuina_(objs, nom + '_sol', mida, 'DIFFUSE', pass_filter={'INDIRECT'}, **k))[..., :3].mean(2)
    print('llum', nom, 'cel', a[a > 0].mean(), 'rebots', e[e > 0].mean(), 'p99', np.percentile(e, 99), flush=True)
    y = np.stack([np.clip(a, 0, 1) ** .5, np.clip(e, 0, 1) ** .5, np.zeros_like(a), np.ones_like(a)], 2).astype(np.float32)
    im = bpy.data.images.new(nom, mida, mida); im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(y.ravel()); C.desa(im, nom + '.webp', 93)


def main():
    fes(); print('peces', len(PROP), len(FONS), flush=True)
    if '--render' in ARGS:
        C.mon(1); so = C.sol(); so.data.energy = 3.1; C.cycles(24 if RAPID else 96); S.view_settings.exposure = .1; S.world.node_tree.nodes['Background'].inputs[1].default_value = .8
        c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(60); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; S.render.resolution_x, S.render.resolution_y = 1280, 720
        for nom, a, q in (('placa', (-3.4, 1.9, 33.5), (-1.5, 1.8, 10)), ('faca', (-6, 1.6, 10.5), (.5, 1.3, 2)), ('plats', (-12.5, 1.6, 17.5), (-20, 1.3, 12.5)), ('carrero', (8.6, 1.6, 11), (6.5, 1.3, 0)), ('cist', (3.5, 2., 29.5), (-1, 1.1, 18))):
            if '--nomes' in ARGS and ARGS[ARGS.index('--nomes') + 1] != nom: continue
            o.location = P(*a); o.rotation_euler = (P(*q) - P(*a)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], nom + '.png'); bpy.ops.render.render(write_still=True)
        return
    os.makedirs(OUT, exist_ok=True)
    detall(); prop, trapa, fons, terra, dun = C.uneix(PROP, 'prop'), C.uneix(TRAPA, 'trapa'), C.uneix(FONS, 'fons'), C.uneix(TERRA, 'terra'), C.uneix(DUNA, 'duna'); C.uneix(TAPA, 'tapa'); dun.hide_render = True
    C.desplega([prop, trapa], .0009); C.desplega([fons], .0012)
    uv = terra.data.uv_layers.new(name='bake'); u0, u1, v0, v1 = PLA_T
    for l in terra.data.loops: q = terra.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((q.x - u0) / (u1 - u0), (q.y + v1) / (v1 - v0))
    terra.data.uv_layers.active = uv; D = 1024 if RAPID else 4096; C.cycles(16); so = C.sol(); so.hide_render = True
    for nom, o, d, ll in (('prop', [prop, trapa], D, D // 2), ('terra', [terra], D, D // 4), ('fons', [fons], D // 2, D // 4)):
        C.cycles(16); C.desa(C.cuina_(o, nom, d, 'EMIT', 'color'), nom + '.webp', 88)
        if nom != 'fons': C.desa(C.cuina_(o, nom + '_n', D // 2, 'NORMAL', colorspace='Non-Color', normal_space='TANGENT'), nom + '_n.webp', 88)
        if nom == 'prop': C.desa(C.cuina_(o, 'prop_r', D // 4, 'EMIT', 'rug', 'Non-Color'), 'prop_r.webp', 88)
        llum(o, nom + '_l', ll, so)
    dibuixa(); C.cycles(4)
    for nom, o, d in (('prop', [prop, trapa], D), ('terra', [terra], D), ('fons', [fons], D // 2)): C.desa(C.cuina_(o, nom + '_d', d, 'EMIT', 'color'), nom + '_d.webp', 90)
    nu = bpy.data.materials.new('nu'); tots = [prop, trapa, fons, terra, dun]; dun.hide_render = False
    for o in tots:
        o.data.materials.clear(); o.data.materials.append(nu)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in tots]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'carrer.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print('CARRER cares', {o.name: len(o.data.polygons) for o in tots})


if __name__ == '__main__': main()
