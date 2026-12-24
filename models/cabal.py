"""
Cabal per fora, el camp de dipòsits (src/gris/cabal/). Com Nimbus, amb peces que es repeteixen: el joc les posa on toca (src/gris/cabal/acabat.ts).

    blender -b -P models/cabal.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/cabal.py                                    public/cabal

Cada peça té l'origen a terra (y = 0) i mira cap a +z. Dels dipòsits se'n fa un vuitè, amb l'eix a l'origen: els d'Aqua, esmaltats; els de Ferrum, de
planxa reblonada; els de Terra-2, de dogues, com una bota; els de Lessa, nous. El taronja és el que es toca. Les dunes no porten textura: el joc els
posa la de la pols.
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Matrix, Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import nimbus as NB
from nimbus import tubx
from peces_cisterna import caixa, rev, anell, disc, hexa, en, lletra, loft, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import cou_oclusio, T

PI, TAU = math.pi, math.tau
ATLES = {k: {} for k in ('vells', 'nous', 'edificis', 'camp', 'petit', 'lluny', 'penya')}
MIDES = {'vells': 2560, 'nous': 2560, 'edificis': 3072, 'camp': 3072, 'petit': 2048, 'lluny': 1536, 'penya': 1536}
RD, HD = 11., 9.


def peca(a, n): ATLES[a][n] = []; en(None); return ATLES[a][n]


# ─── Materials ───────────────────────────────────────────────────────────────

def mats():
    NB.mats()
    fr = lambda g, w, p, d=0.: g.op('MULTIPLY', g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', g.op('ADD', w, 100 * p + d), p)), .5))), p)
    def pell(nom, a, b_, sota, rov, junta, q=.5, rug=.55, met=0., gr=.008, regalims=.5):
        """La pell d'un dipòsit: junta (l'ample i l'alt de cada planxa, m; None, llisa), la pintura, el que hi ha a sota i el rovell que regala."""
        g = G(nom); x, y, z = Z.loc(g); w = g.op('MULTIPLY', g.op('ARCTAN2', x, g.op('MULTIPLY', y, -1.)), RD); n1, n2, n3 = g.soroll(.5, 7), g.soroll(2.6, 9, .7), g.soroll(13, 5, .7)
        col = g.mes(g.rampa(n1, .3, .7), a, b_); alt = g.op('MULTIPLY', n2, .25); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1., 7, .65, estira=(6, 6, .35)), .5, .74), regalims), col, rov)
        v = g.vora(.03); s = g.op('ADD', g.op('ADD', n2, g.op('MULTIPLY', v, .16)), g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), .35)); salta = g.rampa(s, .62 - q * .06, .64 - q * .06); col = g.mes(g.op('MULTIPLY', salta, .92), col, sota); col = g.mes(g.op('MULTIPLY', g.rampa(s, .69 - q * .06, .72 - q * .06), .9), col, rov); alt = g.op('SUBTRACT', alt, g.op('MULTIPLY', salta, .2))
        if junta:
            jw, jz = fr(g, w, junta[0]), fr(g, z, junta[1]); j = g.op('MINIMUM', jw, jz); ju = g.rampa(j, .014, .005)
            id_ = g.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D'); c_ = g.n('ShaderNodeCombineXYZ'); g.l(g.op('FLOOR', g.op('DIVIDE', g.op('ADD', w, 100 * junta[0]), junta[0])), c_.inputs[0]); g.l(g.op('FLOOR', g.op('DIVIDE', g.op('ADD', z, 100 * junta[1]), junta[1])), c_.inputs[1]); g.l(c_.outputs[0], id_.inputs[0])
            col = g.mes(g.op('MULTIPLY', id_.outputs[0], .4), col, '#7b746a', 'MULTIPLY'); col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', j, g.op('MULTIPLY', n3, .16)), .19, .04), .45), col, '#40392f'); col = g.mes(g.op('MULTIPLY', ju, .85), col, '#1f1b17'); alt = g.op('SUBTRACT', alt, ju)
            if junta[0] < 1: alt = g.op('ADD', alt, g.op('MULTIPLY', g.soroll(3, 6, .6, estira=(9, 9, .5)), .5))
            else:
                re = lambda d, ll: g.rampa(g.op('SQRT', g.op('ADD', g.op('POWER', g.op('SUBTRACT', d, .06), 2.), g.op('POWER', fr(g, ll, .13, .065), 2.))), .02, .011); r_ = g.op('MAXIMUM', re(jw, z), re(jz, w)); alt = g.op('ADD', alt, g.op('MULTIPLY', r_, .5))
        baix = g.rampa(g.op('ADD', z, g.op('MULTIPLY', n2, 1.6)), 2.2, .5); col = g.mes(g.op('MULTIPLY', baix, .6), col, '#8c8576')      # la pols, a baix
        M[nom] = g.fi(col, rug, alt, gr, met, gasta='#a9a39a', quantgasta=.5, pols=0, brut=.7)
    pell('p_aqua', '#5f9096', '#79a7aa', '#c9c6b6', '#6a4a34', None, q=.7, rug=.35); pell('p_ferrum', '#8a4a34', '#9c5b40', '#5b3a2e', '#3f2820', (2.16, 1.5), q=.9, rug=.75, gr=.012); pell('p_terra2', '#a57a44', '#ba9156', '#7d5b34', '#4a3420', (.36, 40.), q=.5, rug=.8, gr=.014); pell('p_lessa', '#c3c8c6', '#d3d6d1', '#9aa3a6', '#77624c', (2.88, 2.25), q=-.6, rug=.45, regalims=.2)
    pell('p_ferro', '#4b4642', '#5a534c', '#6c4a36', '#4b3022', None, q=1., rug=.7); pell('p_franja', '#33617c', '#3f7190', '#c3c8c6', '#77624c', None, q=-.2)
    def terros(nom, a, b_, esc, rug=.95, gr=.02, c=None): g = G(nom); n = g.soroll(esc, 9, .7); col = g.mes(g.rampa(n, .32, .68), a, b_); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(esc * 5, 7, .7), .5, .7), .5), col, c or b_); M[nom] = g.fi(col, rug, g.op('ADD', n, g.op('MULTIPLY', g.soroll(esc * 9, 6), .3)), gr, 0, pols=0, brut=.5)
    terros('formigo', '#77766f', '#8b8981', .9, .92, .006, '#9b988d'); terros('algues', '#3d4a35', '#5c6448', 2.2, .8, .05, '#7f8468'); terros('ferralla', '#4a3429', '#6b4a35', 3., .8, .05, '#4d4a48'); terros('palla', '#9a8048', '#b99c5c', 4., .95, .05, '#6f5b35'); terros('fang', '#4b4338', '#625746', 1.6, .6, .04, '#7a6e5b'); terros('terra_', '#3c3026', '#4d3e31', 9., .95, .01)
    terros('closca_', '#b7a99a', '#d3c8b8', 9., .5, .004, '#8f7f77'); terros('drap_v', '#8f3b2e', '#a54a38', 5., .9, .003); terros('drap_g', '#b99445', '#c9a758', 5., .9, .003); terros('drap_b', '#4d7184', '#5d8397', 5., .9, .003); terros('capa', '#33342f', '#44443d', 3., .95, .006, '#5d594d'); terros('fulla_', '#4d7a35', '#6a9a45', 20., .6, .001); terros('pissarra', '#23282a', '#2f3537', 12., .6, .001); terros('cuiro', '#5a3520', '#74482d', 14., .6, .002); terros('guix_', '#dcd9cf', '#efece3', 30., .95, .002)
    g = G('munt'); z = g.op('ADD', Z.loc(g)[2], g.op('MULTIPLY', g.op('SUBTRACT', g.soroll(.9, 8, .7), .5), 1.9)); n = g.soroll(3., 10, .75); n2 = g.soroll(14, 7, .7); c = g.mes(g.rampa(n, .3, .7), '#383f30', '#5a5d47')
    for y_, a_, b2 in ((1.45, '#43332a', '#6a5040'), (2.85, '#80704a', '#a8935f'), (4., '#453d33', '#655a48')): c = g.mes(g.rampa(z, y_ - .22, y_ + .22), c, g.mes(g.rampa(n, .3, .7), a_, b2))
    c = g.mes(g.op('MULTIPLY', g.rampa(n2, .5, .72), .55), c, '#9b9079'); c = g.mes(g.op('MULTIPLY', g.rampa(n2, .5, .3), .5), c, '#26221c'); M['munt'] = g.fi(c, .92, g.op('ADD', n, g.op('MULTIPLY', n2, .6)), .09, 0, pols=0, brut=.8)
    g = G('fusta_v'); n = g.soroll(1.2, 9, .7, estira=(9, 9, .7)); n3 = g.soroll(.5, 5); c = g.mes(g.rampa(n, .3, .7), '#5d4f40', '#8a7862'); c = g.mes(g.op('MULTIPLY', g.rampa(n3, .4, .7), .45), c, '#8d867a'); M['fusta_v'] = g.fi(c, .85, n, .006, 0, pols=0, brut=.8)
    g = G('plastic'); M['plastic'] = g.fi(g.mes(g.rampa(g.soroll(14, 5), .35, .65), '#9fb0b3', '#c9d4d5'), .15, g.soroll(22, 6, .7), .012, 0, pols=0, brut=0)
    g = G('roca_'); x, y, z = Z.loc(g); n = g.soroll(.02, 10, .65); e_ = g.op('SINE', g.op('ADD', g.op('MULTIPLY', z, .42), g.op('MULTIPLY', n, 9.))); c = g.mes(g.rampa(n, .3, .7), '#57514a', '#7d756a'); c = g.mes(g.op('MULTIPLY', g.rampa(e_, .1, .9), .45), c, '#8f8678'); M['roca_'] = g.fi(c, .95, g.op('ADD', g.op('MULTIPLY', e_, .3), g.soroll(.12, 10, .7)), 1.2, 0, pols=0, brut=0)


# ─── Dipòsits ────────────────────────────────────────────────────────────────

def volta(perfil, mat, on, a=PI / 8, n=9, suau=False):
    """Un tros de volta dret, centrat a +z: perfil [(radi, alçada)…]."""
    bm = bmesh.new(); f = [[bm.verts.new((r * math.sin(b), y, r * math.cos(b))) for b in [-a + 2 * a * k / n for k in range(n + 1)]] for r, y in perfil]
    for A, B in zip(f, f[1:]): [bm.faces.new((A[k], A[k + 1], B[k + 1], B[k])) for k in range(n)]
    bm.transform(GB @ ESPAI[0]); return obj('v', bm, mat, suau, on)


def alcercol(y, h, g, mat, on, n=9): en(None); volta([(RD - .02, y), (RD + g, y + .02), (RD + g, y + h - .02), (RD - .02, y + h)], mat, on, n=n)
def a_pell(gr, y=0., r=RD): return R(math.radians(gr), 'y') @ T(0, y, r)


def diposits():
    L = PI / 8 * RD
    on = peca('vells', 'aqua'); volta([(RD + .06, 0), (RD, .5)] + [(RD + .10 * abs(math.sin(PI * k / 8)) ** .7, .5 + k * .2125) for k in range(1, 40)] + [(RD, HD)], 'p_aqua', on, n=14, suau=True)
    for y in (.32, 3.05, 5.9, 8.72): alcercol(y, .16, .17, 'p_ferro', on)
    for y in (3.13, 5.98):
        for s in (-1, 1): en(a_pell(18 * s, y)); caixa((0, 0, .2), (.34, .3, .12), 'p_ferro', on, bis=.02); [hexa((k, 0, .25), .05, .06, 'ferro', on) for k in (-.09, .09)]
    en(a_pell(0, 4.5)); anell((0, 0, .02), .42, .62, .16, 'p_ferro', on, n=26); disc((0, 0, .02), .44, .07, 'negre', on, n=26); [hexa((math.cos(TAU * k / 10) * .52, math.sin(TAU * k / 10) * .52, .18), .035, .04, 'ferro', on) for k in range(10)]
    on = peca('vells', 'ferrum'); en(None); volta([(RD, 0), (RD, HD)], 'p_ferrum', on, n=10, suau=True)
    for k in range(3):                                                   # contraforts amb cartel·les
        en(a_pell(-15 + 15 * k)); caixa((0, HD / 2, .14), (.09, HD, .3), 'p_ferro', on, bis=.012); caixa((0, HD / 2, .29), (.34, HD, .04), 'p_ferro', on, bis=.012); [caixa((0, y, .12), (.5, .05, .24), 'p_ferro', on, bis=.01) for y in (.7, 2.2, 3.7, 5.2, 6.7, 8.2)]
    for y in (0, 8.76): alcercol(y, .24, .2, 'p_ferro', on)
    en(a_pell(-7.5, 3.)); caixa((0, 0, .03), (1.3, 1., .05), 'p_ferro', on, R(.05), bis=.01); [hexa((a, b_, .055), .035, .03, 'ferro', on) for a in (-.55, 0, .55) for b_ in (-.4, .4)]
    on = peca('nous', 'terra2'); n = 24
    for k in range(n):                                                   # les dogues, una per una
        a = -PI / 8 + PI / 4 * (k + .5) / n; e = random.Random(k).uniform(-.012, .012); en(R(a, 'y') @ T(0, 0, RD + e - .06)); caixa((0, HD / 2 + e * 3, 0), (2 * L / n - .012, HD, .14), 'p_terra2', on, bis=.012)
    for y in (.5, 2.1, 4.4, 6.7, 8.3): alcercol(y, .2, .13, 'p_ferro', on); en(a_pell(9 if y in (2.1, 6.7) else -12, y + .1)); caixa((0, 0, .16), (.42, .3, .1), 'ferro', on, bis=.02); tubx([(-.35, 0, .2), (.35, 0, .2)], .035, 'acer', on); en(None)
    on = peca('nous', 'lessa'); volta([(RD, 0), (RD, HD)], 'p_lessa', on, n=10, suau=True); volta([(RD + .006, 6.75), (RD + .006, 7.65)], 'p_franja', on, n=10, suau=True)
    for y in (0, 8.8): alcercol(y, .2, .12, 'p_ferro', on)
    for s in (-1, 1): en(a_pell(19 * s)); tubx([(0, .1, .16), (0, HD, .16)], .07, 'galva', on, n=8); [caixa((0, y, .09), (.3, .1, .16), 'galva', on, bis=.01) for y in (1, 3.3, 5.6, 8)]


def diposits_extres():
    # l'escala amb gàbia, el nivell, la sortida i els noms
    on = peca('petit', 'escala')
    for s in (-.24, .24): caixa((s, 5.4, .22), (.05, 8.4, .05), 'galva', on, bis=.006)
    [tubx([(-.24, 1.4 + k * .3, .22), (.24, 1.4 + k * .3, .22)], .016, 'galva', on, n=6) for k in range(28)]; [caixa((s, y, .1), (.04, .05, .24), 'galva', on, bis=.004) for s in (-.24, .24) for y in (1.6, 4, 6.4, 8.8)]
    for y in [3.2 + k * .92 for k in range(7)]: tubx([(-.26, y, .22)] + [(-math.cos(a) * .37, y, .32 + math.sin(a) * .5) for a in [PI * k / 10 for k in range(11)]] + [(.26, y, .22)], .018, 'groc', on, rodo=.01, n=6)
    for a in (.35, 1.05, PI / 2, PI - 1.05, PI - .35): tubx([(-math.cos(a) * .37, 3.2, .32 + math.sin(a) * .5), (-math.cos(a) * .37, 8.75, .32 + math.sin(a) * .5)], .014, 'groc', on, n=6)
    on = peca('petit', 'nivell'); caixa((0, 4.4, .06), (.34, 7.6, .06), 'blanc', on, bis=.01); tubx([(0, .7, .0), (0, .7, .16), (0, 8.1, .16), (0, 8.1, 0)], .035, 'vidre', on, n=8); [caixa((.1, .9 + k * .24, .095), (.1 if k % 5 else .16, .025, .012), 'negre', on, bis=.002) for k in range(30)]; [anell((0, y, .16), .035, .07, .1, 'ferro', on, 'y', 10) for y in (.75, 4.3, 7.95)]
    on = peca('petit', 'sortida'); rev((0, 1.1, -.1), [(.42, 0), (.42, .5)], 'p_ferro', on, 'z', 20); anell((0, 1.1, .36), .3, .62, .1, 'ferro', on, 'z', 24); anell((0, 1.1, .5), .3, .62, .1, 'ferro', on, 'z', 24); disc((0, 1.1, .6), .5, .05, 'p_ferro', on, 'z', 24); [hexa((math.cos(TAU * k / 12) * .54, 1.1 + math.sin(TAU * k / 12) * .54, .6), .045, .06, 'acer', on) for k in range(12)]
    rev((0, 1.7, .2), [(.12, 0), (.12, .2), (.05, .25), (.05, .5)], 'ferro', on, 'y', 12); anell((0, 2.12, .2), .22, .27, .045, 'ferro', on, 'y', 20); [caixa((0, 2.14, .2), (.48, .03, .04), 'ferro', on, R(k * PI / 3, 'y')) for k in range(3)]; caixa((0, .3, .15), (.7, .6, .5), 'formigo', on, bis=.04)
    for n_, t, m in (('n_aqua', 'AQUA', 'p_aqua'), ('n_ferrum', 'FERRUM', 'p_ferrum'), ('n_terra2', 'TERRA-2', 'p_terra2'), ('n_lessa', 'LESSA', 'p_lessa')):
        on = peca('petit', n_); caixa((0, 0, .15), (3.5, 1.1, .05), 'blanc' if n_ != 'n_lessa' else 'llis', on, bis=.012); [caixa((s * 1.3, 0, .04), (.1, 1.2, .2), 'ferro', on, bis=.01) for s in (-1, 1)]; lletra(t, (0, .03, .178), .8, 'negre' if n_ != 'n_lessa' else 'blanc', on); [hexa((sx * 1.66, sy * .46, .17), .025, .02, 'ferro', on) for sx in (-1, 1) for sy in (-1, 1)]
    on = peca('petit', 'guix'); rnd = random.Random(4); y = .55                       # les ratlles de guix: nivells i dates, petites
    for k, d in enumerate(('3-IX', '20-IX', '8-X', '27-X', '14-XI', '2-XII', '12-XII', 'AVUI')):
        en(T(0, y, .012) @ R(rnd.uniform(-.03, .03))); caixa((0, 0, 0), (.34 + rnd.uniform(-.05, .05), .012, .003), 'guix_', on, bis=.001)
        if d != 'AVUI': lletra(d, (.32, .0, .0), .07, 'guix_', on)
        else: caixa((.02, .035, 0), (.3, .01, .003), 'guix_', on, bis=.001); lletra('24-XII', (.34, .01, 0), .085, 'guix_', on)
        en(None); y += .13 + .012 * k


# ─── Edificis ────────────────────────────────────────────────────────────────

def edificis():
    W, H = 3.6, 4.2
    def base(on, h=H, w=W):
        caixa((0, h / 2, -.1), (w, h, .2), 'planxes', on, bis=.004); caixa((0, .22, .05), (w, .44, .14), 'formigo', on, bis=.02)
        for s in (-1, 1): caixa((s * (w / 2 - .06), h / 2, .05), (.12, h, .1), 'fosc', on, bis=.008)
    def ondes(on, x0, x1, y0, y1, pas=.2):
        n = round((x1 - x0) / pas); [caixa((x0 + (k + .5) * (x1 - x0) / n, (y0 + y1) / 2, .02), ((x1 - x0) / n * .5, y1 - y0, .05), 'llis', on, bis=.012) for k in range(n)]
    on = peca('edificis', 'mur'); base(on); ondes(on, -1.66, 1.66, .5, 3.7); caixa((0, 3.95, .06), (W, .3, .14), 'fosc', on, bis=.02); caixa((-.7, 1.7, .06), (.9, .7, .03), 'llis', on, R(.04), bis=.006)
    on = peca('edificis', 'mur_finestra'); base(on); ondes(on, -1.66, 1.66, .5, 1.5); ondes(on, -1.66, 1.66, 2.7, 3.7); caixa((0, 3.95, .06), (W, .3, .14), 'fosc', on, bis=.02)
    [caixa((0, y, .08), (2.5, .09, .16), 'fosc', on, bis=.012) for y in (1.58, 2.62)]; [caixa((s * 1.2, 2.1, .08), (.09, 1.04, .16), 'fosc', on, bis=.012) for s in (-1, 1)]; [caixa((x, 2.1, .06), (.04, 1., .05), 'ferro', on, bis=.006) for x in (-.4, .4)]; caixa((0, 2.73, .2), (2.7, .04, .36), 'fosc', on, R(.2, 'x'), bis=.008)
    vi = peca('edificis', 'vidre'); caixa((0, 2.1, .02), (2.34, .98, .02), 'vidre', vi, bis=.002)
    on = peca('edificis', 'mur_clima'); base(on); ondes(on, -1.66, 1.66, .5, 3.7); caixa((0, 3.95, .06), (W, .3, .14), 'fosc', on, bis=.02); caixa((.35, 2.45, .35), (1.5, 1.05, .6), 'planxes', on, bis=.03)
    anell((.1, 2.45, .65), .36, .43, .05, 'ferro', on, n=28); disc((.1, 2.45, .62), .37, .02, 'negre', on, n=28); [anell((.1, 2.45, .67), r, r + .012, .012, 'ferro', on, n=22) for r in (.1, .19, .28)]; [caixa((.1, 2.45, .66), (.72, .035, .02), 'ferro', on, R(PI * k / 4)) for k in range(4)]; [caixa((.88, 2.1 + k * .12, .655), (.3, .04, .02), 'negre', on) for k in range(7)]
    [caixa((x, 1.86, .3), (.06, .06, .6), 'ferro', on, bis=.005) for x in (-.25, .95)]; tubx([(-.45, 2.2, .3), (-.85, 2.2, .3), (-.85, 2.2, .12), (-.85, 4.1, .12)], .05, 'coure', on, rodo=.08)
    on = peca('edificis', 'fris'); caixa((0, 1.25, -.1), (W, 2.5, .2), 'planxes', on, bis=.004); [caixa((s * (W / 2 - .06), 1.25, .05), (.12, 2.5, .1), 'fosc', on, bis=.008) for s in (-1, 1)]; [caixa((0, .45 + k * .3, .06), (2.6, .2, .04), 'fosc', on, R(.6, 'x'), bis=.006) for k in range(5)]; [caixa((s * 1.36, 1.05, .06), (.1, 1.7, .12), 'fosc', on, bis=.01) for s in (-1, 1)]; caixa((0, 2.35, .08), (W, .3, .2), 'fosc', on, bis=.02)
    on = peca('edificis', 'canto'); caixa((0, .5, 0), (.36, 1., .36), 'fosc', on, bis=.02)                   # (un metre, el joc l'estira)
    on = peca('edificis', 'porta'); caixa((0, 1.45, .1), (2.3, 2.9, .3), 'fosc', on, bis=.03); caixa((0, 1.27, .27), (1.6, 2.34, .06), 'blau', on, bis=.02); [caixa((0, y, .31), (1.36, .86, .03), 'blau', on, bis=.03) for y in (.68, 1.85)]; caixa((.62, 1.2, .36), (.05, .34, .06), 'acer', on, bis=.015)
    [caixa((s * .98, 1.3, .27), (.12, 2.4, .04), 'groc', on, bis=.006) for s in (-1, 1)]; caixa((0, .05, .55), (2., .1, .8), 'galva', on, bis=.01); caixa((0, 2.95, .55), (2.5, .06, 1.), 'fosc', on, R(.12, 'x'), bis=.01); [tubx([(s * 1.1, 2.4, .2), (s * 1.1, 2.88, .9)], .03, 'ferro', on) for s in (-1, 1)]
    ll = peca('edificis', 'llum_porta'); caixa((0, 2.62, .3), (.7, .12, .08), 'blanc', ll, bis=.02)
    # l'hangar: 11 m d'alt
    on = peca('edificis', 'mur_h'); w, h = 6.2, 11.
    caixa((0, h / 2, -.15), (w, h, .3), 'planxes', on, bis=.004); caixa((0, .45, .1), (w, .9, .24), 'formigo', on, bis=.03); [caixa((s * (w / 2 - .14), h / 2, .12), (.28, h, .26), 'fosc', on, bis=.015) for s in (-1, 1)]; [caixa((0, y, .06), (w, .22, .14), 'fosc', on, bis=.015) for y in (3.7, 7.2, 10.8)]; ondes(on, -2.75, 2.75, .95, 3.55, .34); ondes(on, -2.75, 2.75, 7.35, 10.65, .34); [caixa((x, 5.45, .05), (1.5, 2.9, .06), 'llis', on, bis=.02) for x in (-1.85, 0, 1.85)]
    on = peca('edificis', 'moll'); w = 12.4
    caixa((0, 9.7, -.15), (w, 2.6, .3), 'planxes', on, bis=.004); [caixa((s * 5.6, 4.2, -.15), (1.2, 8.4, .3), 'planxes', on, bis=.004) for s in (-1, 1)]; [caixa((s * 4.95, 4.2, .15), (.4, 8.4, .5), 'fosc', on, bis=.03) for s in (-1, 1)]; caixa((0, 8.55, .15), (10.3, .5, .5), 'fosc', on, bis=.03); [caixa((0, .28 + k * .47, -.1), (9.6, .44, .1), 'galva', on, bis=.045) for k in range(18)]
    [caixa((s * 4.95, .6 + k * .5, .41), (.36, .18, .02), 'groc', on, R(.5 * s), bis=.004) for s in (-1, 1) for k in range(6)]; caixa((0, 10.85, .1), (w, .3, .3), 'fosc', on, bis=.02); [caixa((s * 6.06, 5.5, .12), (.28, 11, .26), 'fosc', on, bis=.015) for s in (-1, 1)]; [rev((s * 5.6, 0, .75), [(.16, 0), (.16, .95), (.1, 1.05), (0, 1.07)], 'groc', on, 'y', 14) for s in (-1, 1)]
    for k in range(5): on = peca('edificis', f'num{k + 1}'); lletra(str(k + 1), (0, 0, 0), 1.9, 'crema', on)
    on = peca('edificis', 'sostre'); caixa((0, 0, 0), (1, .3, 1), 'fosc', on, bis=.01)
    on = peca('edificis', 'sirena'); caixa((0, .5, -.2), (.5, 1., .5), 'fosc', on, bis=.04); rev((0, 1.25, -.5), [(.14, 0), (.18, .3), (.24, .6), (.4, .9), (.62, 1.05), (.6, 1.02), (.36, .85), (.1, .5), (0, .45)], 'vermell', on, 'z', 26); caixa((0, 1.25, -.62), (.46, .46, .35), 'ferro', on, bis=.05)


# ─── El camp ─────────────────────────────────────────────────────────────────

def camp():
    on = peca('camp', 'mur_canal'); caixa((0, .45, 0), (4, .9, .34), 'formigo', on, bis=.02); caixa((0, .95, 0), (4, .12, .46), 'formigo', on, bis=.025); [caixa((s * 1.98, .45, .19), (.03, .9, .03), 'negre', on) for s in (-1, 1)]; [caixa((-1.2, y, .19), (.5, .02, .02), 'ferro', on) for y in (.3, .5)]; rev((.9, .28, .1), [(.08, 0), (.08, .14), (.05, .14), (.05, .02)], 'p_ferro', on, 'z', 12)
    on = peca('camp', 'pont'); D = 3.5
    for s in (-1, 1): caixa((0, .94, s * 1.6), (7., .22, .1), 'p_ferro', on, bis=.01); caixa((0, 1.05, s * 1.6), (7., .03, .22), 'p_ferro', on, bis=.006)
    [caixa((-3.42 + k * .19, 1.12, 0), (.14, .05, 3.2), 'galva', on, bis=.006) for k in range(37)]; [caixa((x, .98, 0), (.08, .14, 3.1), 'p_ferro', on, bis=.006) for x in (-2.6, -1.3, 0, 1.3, 2.6)]
    for s in (-1, 1):
        en(T(s * (D + 1.5), .53, 0) @ R(-s * math.atan2(1.15, 3))); caixa((0, 0, 0), (3.25, .08, 3.3), 'llis', on, bis=.01); [caixa((-1.4 + k * .28, .05, 0), (.05, .03, 3.1), 'galva', on, bis=.006) for k in range(11)]; [caixa((0, .02, q * 1.62), (3.25, .14, .07), 'groc', on, bis=.008) for q in (-1, 1)]; en(None); caixa((s * (D + .9), .38, 0), (.12, .75, 3.), 'p_ferro', on, bis=.01)
        for h in (1.7, 2.2): tubx([(-3.4, h - .02, s * 1.62), (3.4, h - .02, s * 1.62)], .035, 'groc', on, n=8)
        [tubx([(x, 1.1, s * 1.62), (x, 2.2, s * 1.62)], .032, 'groc', on, n=8) for x in (-3.4, -1.7, 0, 1.7, 3.4)]
    on = peca('camp', 'tanca_pont'); [caixa((s * 1.45, .55, 0), (.09, 1.1, .09), 'ferro', on, bis=.008) for s in (-1, 1)]; [caixa((0, y, .02), (3.1, .26, .05), 'blanc', on, bis=.01) for y in (.42, .92)]; [caixa((-1.3 + k * .52, y, .05), (.2, .25, .012), 'vermell', on, R(-.5)) for k in range(6) for y in (.42, .92)]; [caixa((s * 1.45, .03, 0), (.12, .06, .8), 'ferro', on, bis=.01) for s in (-1, 1)]; caixa((0, 1.3, .03), (1.7, .4, .03), 'crema', on, bis=.01); lletra('PONT TANCAT', (0, 1.3, .05), .23, 'negre', on)
    on = peca('camp', 'barana'); tubx([(-2.05, 0, 0), (-2.05, 1.06, 0), (2.05, 1.06, 0), (2.05, 0, 0)], .038, 'groc', on, rodo=.14, n=10); tubx([(-2.05, .55, 0), (2.05, .55, 0)], .028, 'groc', on, n=8); tubx([(0, 0, 0), (0, 1.06, 0)], .032, 'groc', on, n=8); [disc((x, 0, 0), .11, .025, 'ferro', on, 'y', 12) for x in (-2.05, 0, 2.05)]
    tubx([(-2.05, .82, .02)] + [(-2.05 + 4.1 * k / 12, .82 - .07 * math.sin(PI * (k % 6) / 6), .03) for k in range(1, 12)] + [(2.05, .82, .02)], .014, 'taronja_nau', on, rodo=.05, n=6)      # la corda, per anar-hi a cegues
    on = peca('camp', 'cano'); rev((-2, 1.1, 0), [(.5, 0), (.5, 4)], 'llis', on, 'x', 26, False, False); [anell((x, 1.1, 0), .48, .64, .08, 'ferro', on, 'x', 26) for x in (-2, 1.92)]; [hexa((-1.93, 1.1 + math.cos(a) * .57, math.sin(a) * .57), .035, .06, 'acer', on, 'x') for a in [TAU * k / 12 for k in range(12)]]
    caixa((0, .3, 0), (.5, .6, .95), 'formigo', on, bis=.03); anell((-.12, 1.1, 0), .49, .53, .24, 'ferro', on, 'x', 26); [caixa((0, 1.02, s * .56), (.24, .06, .14), 'ferro', on, bis=.008) for s in (-1, 1)]; rev((1.05, 1.1, 0), [(.505, 0), (.505, .3)], 'blau', on, 'x', 26, False, False)
    on = peca('camp', 'colze'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=.62); bm.transform(GB @ T(0, 1.1, 0)); obj('c', bm, 'p_ferro', True, on); caixa((0, .3, 0), (.8, .6, .8), 'formigo', on, bis=.04)
    on = peca('camp', 'toc'); anell((-.2, 1.1, 0), .5, .56, .4, 'taronja', on, 'x', 28); caixa((0, 1.1, .57), (.3, .3, .05), 'taronja', on, bis=.03); disc((0, 1.1, .59), .07, .03, 'acer', on, n=14)      # on es pica
    on = peca('camp', 'tanca'); [caixa((x, .75, 0), (.1, 1.5, .1), 'p_ferro', on, bis=.01) for x in (-3, 0)]; [tubx([(-3, y, 0), (-1.5, y - .03, .01), (0, y, 0), (1.5, y - .05, -.01), (3, y, 0)], .012, 'acer', on, n=6) for y in (.45, .9, 1.35)]; caixa((-1.5, 1.05, .03), (.7, .35, .02), 'groc', on, R(.03), bis=.01); lletra('KESSEL S.A.', (-1.5, 1.05, .045), .11, 'negre', on)
    on = peca('camp', 'reixa'); [caixa((x, 1.4, 0), (.1, 2.8, .1), 'ferro', on, bis=.01) for x in (-1.95, 0, 1.95)]; [caixa((0, y, 0), (4, .07, .07), 'ferro', on, bis=.01) for y in (.12, 2.72)]; [tubx([(-1.9 + k * .19, .1, 0), (-1.9 + k * .19, 2.75, 0)], .014, 'galva', on, n=6) for k in range(21)]
    # el pal dels tres llums, amb l'altaveu
    on = peca('petit', 'pal'); rev((0, 0, 0), [(.2, 0), (.2, .12), (.07, .2), (.06, 4.6), (0, 4.62)], 'ferro', on, 'y', 14); caixa((0, 3.7, .12), (.36, 1.15, .2), 'fosc', on, bis=.03); [rev((0, y, .2), [(.13, 0), (.15, .12), (.14, .12), (.12, .02)], 'fosc', on, 'z', 18) for y in (3.35, 3.7, 4.05)]
    en(T(0, 4.75, 0)); caixa((0, 0, 0), (.16, .2, .16), 'ferro', on, bis=.02); [rev((s * .08, 0, 0), [(.05, 0), (.08, .14), (.2, .34), (.26, .4), (.24, .38), (.05, .1)], 'galva', on, (s, -.15, .25), 20) for s in (-1, 1)]; en(None)
    ll = peca('petit', 'bombeta'); rev((0, 0, 0), [(.115, 0), (.1, .05), (.06, .08), (0, .09)], 'blanc', ll, 'z', 16)
    # la reixa dels ganxos: les mascaretes, cadascuna amb el seu número
    def masc(on, m='goma'): loft([(0, -.075, .03), (0, -.04, .055), (0, .0, .062), (0, .045, .05), (0, .075, .034)], [(.045, .03), (.062, .045), (.064, .05), (.045, .038), (.02, .018)], m, on, 18); [rev((s * .045, -.03, .075), [(.036, 0), (.042, .01), (.042, .045), (.036, .055), (0, .056)], 'closca', on, (s * .8, -.25, .55), 18) for s in (-1, 1)]; rev((0, -.028, .09), [(.022, 0), (.024, .018), (.018, .028), (0, .03)], 'ferro', on, 'z', 14)
    on = peca('petit', 'mascareta'); masc(on); [tubx([(s * .058, y, .035), (s * .088, y + .012, -.03), (s * .082, y + .025, -.09)], .007, 'goma', on, n=6) for s in (-1, 1) for y in (-.03, .02)]
    on = peca('petit', 'penjador'); caixa((0, 1.5, .03), (1.9, 1.1, .05), 'fosc', on, bis=.015); caixa((0, 1.94, .065), (1.7, .16, .012), 'crema', on, bis=.004); lletra('MASCARETES · UNA PER NÚMERO', (0, 1.94, .073), .085, 'negre', on)
    for k in range(10):
        x, y = -.72 + (k % 5) * .36, 1.62 - (k // 5) * .42
        if k == 9: continue
        tubx([(x, y + .13, .05), (x, y + .13, .11), (x, y + .16, .12)], .008, 'acer', on, n=6); caixa((x, y + .185, .06), (.12, .05, .01), 'blanc', on); lletra(str((36, 37, 38, 39, 40, 42, 43, 44, 45)[k]), (x, y + .185, .067), .045, 'negre', on)
        if k not in (2, 6): en(T(x, y, .06)); masc(on); en(None)
    en(T(.72, 1.2, .06)); caixa((0, .17, 0), (.2, .05, .01), 'taronja', on); lletra('VISITES', (0, .17, .007), .04, 'negre', on); en(None)
    on = peca('petit', 'visites'); masc(on, 'closca'); caixa((0, 0, .07), (.23, .27, .13), 'plastic', on, bis=.045)
    # el quadre de les sirenes, la comporta i els rètols
    on = peca('petit', 'quadre'); caixa((0, 1.45, .1), (1.1, .9, .2), 'fosc', on, bis=.03); caixa((0, 1.72, .205), (.95, .2, .012), 'crema', on, bis=.004); lletra('SIRENES DE MOLL', (0, 1.72, .213), .085, 'negre', on); tubx([(.3, 1.05, .1), (.3, .0, .1)], .035, 'ferro', on)
    for k in range(5): x = -.36 + k * .18; disc((x, 1.5, .2), .04, .02, 'groc', on, n=16); lletra(str(k + 1), (x, 1.59, .207), .06, 'blanc', on); caixa((x, 1.27, .205), (.07, .2, .012), 'negre', on, bis=.003); caixa((x, 1.3, .25), (.028, .1, .1), 'taronja', on, R(-.5, 'x'), bis=.008)
    on = peca('petit', 'comporta'); caixa((0, .5, 0), (.5, 1., .4), 'p_ferro', on, bis=.03); caixa((0, 1.15, .02), (.36, .4, .34), 'ferro', on, bis=.04); rev((0, 1.15, .18), [(.05, 0), (.05, .2)], 'acer', on, 'z', 14); anell((0, 1.15, .33), .33, .385, .05, 'taronja', on, 'z', 32); [caixa((0, 1.15, .355), (.68, .045, .03), 'taronja', on, R(PI * k / 3), bis=.008) for k in range(3)]; rev((0, 1.35, 0), [(.05, 0), (.05, 1.2), (0, 1.22)], 'acer', on, 'y', 12); caixa((0, .7, .21), (.36, .16, .012), 'crema', on); lletra('COMPORTA', (0, .7, .218), .065, 'negre', on)
    for n_, t, pal in (('r_fora', ('A FORA, EL PERSONAL', 'DIU ON VA.'), 0), ('r_pols', ('LA POLS ÉS DE KESSEL S.A.', "NO SE L'ENDUGUI", 'A LES BOTES.'), 0), ('r_guarda', ('AQUÍ NO HI HA', 'CAP GUARDA.'), 1)):
        on = peca('petit', n_); w = 1.35 if len(t) == 3 else 1.15; h = .19 * len(t) + .14; y = 1.6 if not pal else 1.35; caixa((0, y, .03), (w, h, .03), 'crema', on, bis=.012); [lletra(q, (0, y + (len(t) - 1) * .095 - k * .19, .049), .092, 'negre', on) for k, q in enumerate(t)]; [hexa((sx * (w / 2 - .05), y + sy * (h / 2 - .05), .043), .014, .012, 'ferro', on) for sx in (-1, 1) for sy in (-1, 1)]
        if pal: [caixa((s * .42, .75, -.01), (.07, 1.5, .05), 'fusta_v', on, bis=.008) for s in (-1, 1)]
    # trastos contra les parets: bidons, i caixes amb una lona
    on = peca('camp', 'bidons'); rnd = random.Random(9)
    for x, z, m, d in ((-.45, -.2, 'blau', 0), (.25, -.3, 'p_ferro', 0), (-.05, .38, 'groc', 0), (.95, .1, 'p_ferrum', 1)):
        en(T(x, .3 if d else 0, z) @ (R(PI / 2, 'x') @ R(.4, 'z') @ T(0, -.45, 0) if d else Matrix())); rev((0, 0, 0), [(.29, 0), (.3, .02), (.3, .28), (.315, .3), (.3, .32), (.3, .58), (.315, .6), (.3, .62), (.3, .88), (.29, .9), (.27, .88), (0, .88)], m, on, 'y', 24); disc((.14, .88, 0), .04, .02, 'ferro', on, 'y', 10)
    on = peca('camp', 'caixes')
    for x, y, z, w, h, d, g_ in ((-.5, 0, 0, 1., .75, .8, .05), (.55, 0, .05, .85, .6, .75, -.12), (-.35, .75, -.02, .8, .5, .6, .2)):
        en(T(x, y, z) @ R(g_, 'y')); caixa((0, h / 2, 0), (w - .04, h - .04, d - .04), 'fusta_v', on, bis=.004); [caixa((0, (k + .5) * h / 4, s * d / 2), (w, h / 4 - .015, .02), 'fusta_v', on, bis=.004) for k in range(4) for s in (-1, 1)]; [caixa((sx * (w / 2 - .04), h / 2, sz * (d / 2 + .015)), (.08, h, .02), 'fusta_v', on, bis=.004) for sx in (-1, 1) for sz in (-1, 1)]; [caixa((sx * w / 2, h / 2, 0), (.02, h, d), 'fusta_v', on, bis=.004) for sx in (-1, 1)]
    en(None)


def monticle(on, r, h, mat, llavor, n=44, m=16, y0=-.1, forma=1.15):
    bm = bmesh.new(); f = []
    for i in range(m + 1):
        t = i / m; A = []
        for k in range(n):
            a = TAU * k / n; q = r * (1 - t) ** (1 / forma); p = V((math.cos(a) * q, y0 + (h - y0) * (1 - (1 - t) ** forma) if t else y0, math.sin(a) * q)); d = noise.fractal(p * .5 + V((llavor, 0, 0)), .9, 2.1, 5) * .5 * (1 - t * .5); A.append(bm.verts.new((p.x * (1 + d * .18), p.y + d * .35 * (t > 0), p.z * (1 + d * .18))))
        f.append(A)
    for A, B in zip(f, f[1:]): [bm.faces.new((A[(k + 1) % n], A[k], B[k], B[(k + 1) % n])) for k in range(n)]
    bm.faces.new(f[-1][::-1]); bm.transform(GB @ ESPAI[0]); o = obj('m', bm, mat, True, on)
    return o


def pila():
    """El que els filtres no deixen passar: una capa de cada món i, a sobre, el que ha arribat aquesta setmana."""
    on = peca('camp', 'pila'); rnd = random.Random(21); H, RP = 5.2, 7.; monticle(on, RP, H, 'munt', 3, 72, 26)
    def a(y, g_, enf=.0): q = RP * (1 - y / H) ** .756 + enf; return T(math.cos(g_) * q, y, math.sin(g_) * q) @ R(-g_ + PI / 2, 'y') @ R(-.75, 'x')      # sobre el pendent, amb la +z cap enfora
    for k in range(150):                                                  # Aqua: closques i algues
        en(a(rnd.uniform(.1, 1.4), rnd.uniform(0, TAU)) @ R(rnd.uniform(0, 6), 'z') @ R(rnd.uniform(-.6, .6), 'x')); r = rnd.uniform(.05, .19)
        if k % 3: rev((0, 0, 0), [(r, 0), (r * .85, r * .3), (r * .45, r * .55), (0, r * .62)], 'closca_', on, 'z', 14)
        else: tubx([(0, 0, 0)] + [(rnd.uniform(-.1, .1) * j, .28 * j, rnd.uniform(.0, .1)) for j in range(1, 5)], .03, 'algues', on, rodo=.1, n=6)
    for k in range(170):                                                  # Ferrum: ferralla
        en(a(rnd.uniform(1.5, 2.8), rnd.uniform(0, TAU)) @ R(rnd.uniform(0, 6), 'z') @ R(rnd.uniform(-.9, .9), 'x')); t = k % 4; m = rnd.choice(('p_ferro', 'ferro', 'p_ferrum', 'coure'))
        if t == 0: tubx([(-rnd.uniform(.3, .8), 0, .05), (rnd.uniform(.3, .9), 0, .12)], rnd.uniform(.03, .07), m, on, n=8)
        elif t == 1: r = rnd.uniform(.14, .28); anell((0, 0, 0), r * .55, r, .07, m, on, 'z', 18); [caixa((math.cos(TAU * j / 10) * r, math.sin(TAU * j / 10) * r, .035), (.07, .05, .06), m, on, R(TAU * j / 10)) for j in range(10)]
        elif t == 2: caixa((0, 0, .05), (rnd.uniform(.3, .8), rnd.uniform(.2, .5), .03), m, on, bis=.006)
        else: caixa((0, 0, .08), (rnd.uniform(.5, 1.1), .1, .1), m, on, bis=.01)
    for k in range(240):                                                 # Terra-2: palla i fusta
        en(a(rnd.uniform(2.8, 4.1), rnd.uniform(0, TAU)) @ R(rnd.uniform(0, 6), 'z') @ R(rnd.uniform(-.7, .7), 'x')); l = rnd.uniform(.3, .8)
        if k % 6: [tubx([(-l / 2, j * .04, .02 * j), (0, j * .05, .08), (l / 2, j * .03 + .05, .03)], .01, 'palla', on, n=6) for j in range(3)]
        else: caixa((0, 0, .06), (l * 1.6, .13, .035), 'fusta_v', on, bis=.006)
    # Lessa, encara moll: banderoles, un marc, una cadira petita; i, a l'alçada de la mà, les tres coses que es poden agafar
    for k in range(9):
        en(a(rnd.uniform(3.9, 4.9), rnd.uniform(0, TAU), .05) @ R(rnd.uniform(0, 6), 'z')); tubx([(-.8, 0, .06), (0, -.1, .1), (.8, 0, .06)], .01, 'cuiro', on, n=6)
        for j in range(5): x = -.64 + j * .32; bm = bmesh.new(); q = [bm.verts.new(p) for p in ((x - .12, -.03, .1), (x + .12, -.03, .1), (x + .02, -.33, .09 + rnd.uniform(0, .06)))]; bm.faces.new(q[::-1]); bm.faces.new([bm.verts.new(v.co + V((0, 0, -.004))) for v in q]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('b', bm, ('drap_v', 'drap_g', 'drap_b')[(j + k) % 3], False, on)
    for g_ in (1.2, 3.6, 5.2): en(a(4.3, g_) @ R(.5)); [caixa(c, m_, 'fusta_v', on, bis=.006) for c, m_ in (((-.3, 0, .1), (.05, .8, .05)), ((.3, 0, .1), (.05, .8, .05)), ((0, .38, .1), (.65, .05, .05)), ((0, -.38, .1), (.65, .05, .05)), ((0, 0, .1), (.6, .04, .04)))]
    g0 = 3 * PI / 4                                                      # (pilaToc és cap a (-x, +z))
    en(a(1.12, g0 - .11, .1) @ R(.5) @ Matrix.Scale(1.35, 4)); rev((-.3, 0, .06), [(.012, 0), (.014, .2), (.011, .36)], 'fusta_v', on, 'x', 10); loft([(.06, 0, .06), (.1, 0, .06), (.15, 0, .055), (.2, 0, .06)], [(.012, .01), (.035, .02), (.04, .022), (.015, .012)], 'fusta_v', on, 14)
    en(a(1.12, g0, .1) @ Matrix.Scale(1.3, 4)); loft([(0, -.09, .06), (0, -.03, .065), (0, .04, .06), (0, .09, .055)], [(.03, .025), (.04, .04), (.036, .035), (.022, .02)], 'cuiro', on, 16); caixa((0, 0, .03), (.075, .2, .02), 'negre', on, bis=.008); anell((0, -.05, .09), .02, .032, .03, 'cuiro', on, 'z', 14)
    en(a(1.12, g0 + .11, .1) @ R(-.3) @ Matrix.Scale(1.3, 4)); caixa((0, 0, .06), (.3, .22, .014), 'pissarra', on, bis=.003); caixa((0, .115, .06), (.33, .025, .025), 'fusta_v', on, bis=.004); lletra('a b c', (-.02, .02, .068), .09, 'guix_', on); en(None)


def caseta():
    on = peca('camp', 'caseta'); W, D, H = 7., 6.4, 3.; rnd = random.Random(2)
    def llistons(c, w, eix):
        n = round(w / .3)
        for k in range(n):
            q = -w / 2 + (k + .5) * w / n; h = H + rnd.uniform(-.04, .04); p = (c[0] + q, h / 2, c[1]) if eix == 'x' else (c[0], h / 2, c[1] + q); caixa(p, (w / n - .012, h, .05) if eix == 'x' else (.05, h, w / n - .012), 'fusta_v', on, R(rnd.uniform(-.006, .006), 'z' if eix == 'x' else 'x'), bis=.005)
    llistons((0, D / 2), W, 'x'); [llistons((s * W / 2, 0), D, 'z') for s in (-1, 1)]; [llistons((s * (W / 4 + .45), -D / 2), W / 2 - .9, 'x') for s in (-1, 1)]
    for h in (.4, 2.7): caixa((0, h, D / 2 - .08), (W, .1, .1), 'fusta_v', on, bis=.008); [caixa((s * (W / 2 - .08), h, 0), (.1, .1, D), 'fusta_v', on, bis=.008) for s in (-1, 1)]
    for sx in (-1, 1): [caixa((sx * (W / 2), H / 2, sz * D / 2), (.16, H + .1, .16), 'fusta_v', on, bis=.012) for sz in (-1, 1)]; caixa((sx * .95, H / 2, -D / 2), (.13, H, .13), 'fusta_v', on, bis=.01)
    for k in range(20): x = -W / 2 - .3 + (k + .5) * (W + .6) / 20; caixa((x, H + .12 + .04 * (k % 2), 0), (.37, .025, D + .9), 'p_ferro' if k % 7 == 3 else 'galva', on, R(-.03, 'x'), bis=.006)      # la teulada d'uralita
    [caixa((x, H + .04, 0), (.09, .12, D + .5), 'fusta_v', on, bis=.01) for x in (-3, -1, 1, 3)]; [caixa((x, H + .2, z), (.45, .16, .3), 'formigo', on, R(rnd.uniform(0, 3), 'y'), bis=.04) for x, z in ((-2.6, 2), (.4, -1.8), (2.7, 1.2))]
    caixa((0, 2.72, -D / 2 - .06), (1.75, .3, .03), 'crema', on, bis=.01); lletra_enrere('PER ESPERAR', (0, 2.72, -D / 2 - .08), .17, on)
    # a dins: el banc, la cadira (1,7, 1), el termos, el got, una manta i la galleda amb la planta
    caixa((-2.2, .45, 1.8), (2.2, .06, .5), 'fusta_v', on, bis=.01); [caixa((x, .22, 1.8), (.07, .44, .42), 'fusta_v', on, bis=.008) for x in (-3.1, -1.3)]; caixa((-2.6, .51, 1.8), (.8, .07, .46), 'drap_b', on, bis=.03)
    rev((-1.6, .48, 1.8), [(.05, 0), (.052, .02), (.052, .2), (.04, .23), (.04, .29), (0, .3)], 'drap_v', on, 'y', 18)
    for sx in (-1, 1): [caixa((1.7 + sx * .24, .3 if sz < 0 else .55, 1.6 + sz * .2), (.05, .6 if sz < 0 else 1.1, .05), 'fusta_v', on, bis=.006) for sz in (-1, 1)]
    caixa((1.7, .61, 1.6), (.56, .035, .5), 'fusta_v', on, bis=.01); [caixa((1.7, y, 1.8), (.5, .09, .025), 'fusta_v', on, bis=.006) for y in (.85, 1.03)]
    rev((2.35, 0, .55), [(.03, 0), (.036, .1), (.033, .1), (.028, .01), (0, .01)], 'plastic', on, 'y', 16)
    rev((1.7, 0, 1.), [(.13, 0), (.17, .3), (.185, .305), (.165, .3), (.13, .03), (0, .03)], 'galva', on, 'y', 24); disc((1.7, .24, 1.), .155, .02, 'terra_', on, 'y', 22); tubx([(1.53, .29, 1.), (1.56, .44, 1.02), (1.7, .5, 1.03), (1.84, .44, 1.02), (1.87, .29, 1.)], .006, 'ferro', on, rodo=.05, n=6)
    tubx([(1.7, .25, 1.), (1.705, .4, 1.005), (1.7, .52, 1.)], .006, 'fulla_', on, n=6)
    for k in range(3):
        en(T(1.7, .4 + .05 * k, 1.) @ R(k * 2.1, 'y') @ R(-.5, 'x')); bm = bmesh.new(); n = 8; f = [[bm.verts.new((s * .045 * math.sin(PI * min(1, .08 + j / n * .92)), .03 * math.sin(PI * j / n) + abs(s) * .012, .02 + j * .022)) for s in (-1, 0, 1)] for j in range(n + 1)]; [bm.faces.new((A[q], B[q], B[q + 1], A[q + 1])) for A, B in zip(f, f[1:]) for q in (0, 1)]; bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.003); bm.transform(GB @ ESPAI[0]); obj('fulla', bm, 'fulla_', True, on)
    en(None)


def lletra_enrere(t, c, mida, on): en(T(*c) @ R(PI, 'y')); lletra(t, (0, 0, 0), mida, 'negre', on); en(None)


def ronda():
    """Una ombra: la capa fins als turmells, la caputxa, la mascareta de dos filtres i el llum a la mà. Les botes, a part, que caminin."""
    on = peca('petit', 'ombra'); loft([(0, .2, 0), (0, .45, 0), (0, .85, .0), (0, 1.15, -.01), (0, 1.36, -.01), (0, 1.46, 0), (0, 1.52, .01)], [(.33, .27), (.31, .25), (.26, .2), (.25, .18), (.23, .15), (.14, .11), (.09, .09)], 'capa', on, 28)
    for k in range(11): a = TAU * k / 11; tubx([(math.sin(a) * .325, .2, math.cos(a) * .265), (math.sin(a) * .285, .6, math.cos(a) * .225), (math.sin(a) * .24, 1.05, math.cos(a) * .175)], .022, 'capa', on, rodo=.1, n=6)
    loft([(0, 1.44, -.03), (0, 1.53, -.035), (0, 1.63, -.03), (0, 1.73, -.02), (0, 1.79, -.03), (0, 1.81, -.05)], [(.15, .13), (.135, .14), (.135, .15), (.115, .135), (.07, .09), (.02, .03)], 'capa', on, 24)
    en(T(0, 1.6, .045) @ Matrix.Scale(1.25, 4)); loft([(0, -.075, .03), (0, -.04, .055), (0, .0, .062), (0, .045, .05)], [(.045, .03), (.06, .045), (.06, .05), (.04, .036)], 'goma', on, 16); [rev((s * .045, -.03, .075), [(.036, 0), (.042, .01), (.042, .05), (0, .052)], 'closca', on, (s * .8, -.25, .55), 16) for s in (-1, 1)]; [rev((s * .034, .062, .03), [(.032, 0), (.034, .03), (.028, .036), (.026, .03), (0, .03)], 'vidre', on, 'z', 16) for s in (-1, 1)]
    en(None); loft([(.21, 1.33, 0), (.29, 1.14, .06), (.32, 1.06, .2), (.32, 1.1, .32)], [(.085, .085), (.075, .07), (.065, .06), (.05, .045)], 'capa', on, 16); loft([(-.21, 1.33, 0), (-.29, 1.1, .02), (-.31, .86, .05)], [(.085, .085), (.075, .07), (.055, .05)], 'capa', on, 16)
    for p in ((.32, 1.11, .355), (-.31, .82, .055)): rev(p, [(.0, -.05), (.036, -.03), (.042, .0), (.036, .035), (0, .05)], 'negre', on, 'z', 12)
    rev((.32, 1.15, .3), [(.035, 0), (.04, .04), (.04, .12), (.07, .16), (.075, .19), (.06, .19), (.0, .17)], 'groc', on, 'z', 20); caixa((0, 1.05, -.21), (.34, .42, .13), 'fosc', on, bis=.04)
    on = peca('petit', 'bota'); loft([(0, .42, -.02), (0, .25, -.02), (0, .12, -.01), (0, .05, .03)], [(.075, .075), (.065, .065), (.055, .065), (.055, .1)], 'cuiro', on, 16); loft([(0, .055, .0), (0, .05, .08), (0, .045, .15), (0, .04, .19)], [(.052, .05), (.055, .045), (.05, .035), (.025, .02)], 'cuiro', on, 14); caixa((0, .015, .05), (.115, .03, .29), 'negre', on, bis=.012)


# ─── De lluny ────────────────────────────────────────────────────────────────

def lluny():
    on = peca('lluny', 'sostre_dip'); volta([(RD + .1, 8.9), (RD + .1, 9.1), (6.5, 9.75), (1.2, 10.2), (.01, 10.2)], 'p_ferro', on, n=6); [tubx([(math.sin(a) * RD, 9.05, math.cos(a) * RD), (math.sin(a) * RD, 10.1, math.cos(a) * RD)], .04, 'groc', on, n=6) for a in (-.33, -.11, .11, .33)]; [tubx([(math.sin(a) * RD, y, math.cos(a) * RD) for a in [-PI / 8 + PI / 4 * k / 6 for k in range(7)]], .035, 'groc', on, n=6) for y in (9.6, 10.1)]
    # la torre de pujada: quatre potes amb creus, el tub al mig, el dipòsit i el braç de càrrega
    on = peca('lluny', 'torre'); H = 24.; f = lambda t, sx, sz: (sx * (5.4 - 2.9 * t), H * t, sz * (5.4 - 2.9 * t)); K = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for sx, sz in K: tubx([f(0, sx, sz), f(1, sx, sz)], .32, 'p_ferro', on, n=10); caixa((sx * 5.4, .4, sz * 5.4), (1.8, .9, 1.8), 'formigo', on, bis=.08)
    for k in range(5):
        a, b_ = k / 5, (k + 1) / 5
        for (p, q) in zip(K, K[1:] + K[:1]): tubx([f(a, *p), f(b_, *q)], .11, 'p_ferro', on); tubx([f(a, *q), f(b_, *p)], .11, 'p_ferro', on); tubx([f(b_, *p), f(b_, *q)], .16, 'p_ferro', on)
    rev((0, 0, 0), [(1.15, 0), (1.15, H + 1)], 'crema', on, 'y', 20); [anell((0, y, 0), 1.1, 1.4, .25, 'ferro', on, 'y', 20) for y in range(2, 25, 4)]; caixa((0, H + .1, 0), (7, .3, 7), 'galva', on, bis=.03); [tubx([(sx * 3.4, H + 1.3, -3.4), (sx * 3.4, H + 1.3, 3.4)], .05, 'groc', on) for sx in (-1, 1)]; [tubx([(-3.4, H + 1.3, s * 3.4), (3.4, H + 1.3, s * 3.4)], .05, 'groc', on) for s in (-1, 1)]; [tubx([(sx * 3.4, H, sz * 3.4), (sx * 3.4, H + 1.3, sz * 3.4)], .05, 'groc', on) for sx in (-1, 0, 1) for sz in (-1, 1)]
    rev((0, H + 1, 0), [(1.2, 0), (2.3, .7), (2.3, 3.6), (1.4, 4.4), (0, 4.6)], 'crema', on, 'y', 24); tubx([(0, H + 3, 0), (7.5, H + 4.6, 0), (9.6, H + 4.4, 0), (9.6, H + 1.8, 0)], .42, 'blau', on, rodo=1., n=12); rev((9.6, H + 1.9, 0), [(.42, 0), (.75, -.3), (.8, -1.), (.6, -1.)], 'fosc', on, 'y', 18); tubx([(0, H + 5.5, 0), (6, H + 4.8, 0)], .09, 'ferro', on)
    # la boca del congost, per la banda del camp
    on = peca('lluny', 'portal'); W, HP = 18.8, 27.6; [caixa((s * (W + 3), HP / 2, 0), (6, HP + 6, 9), 'formigo', on, bis=.3) for s in (-1, 1)]; caixa((0, HP + 4.5, 0), (W * 2 + 12, 9, 9), 'formigo', on, bis=.3); [caixa((s * (W + 3), 0, 5.4), (7.5, 3, 3), 'formigo', on, bis=.3) for s in (-1, 1)]; caixa((0, HP / 2, -9), (W * 2, HP, .6), 'negre', on); [caixa((0, HP / 2, 3 - k * 4), (.01, .01, .01), 'negre', on) for k in range(1)]; en(T(0, HP + 4.6, 4.52)); lletra('CONGOST', (0, 0, .1), 5.8, 'blanc', on); en(None)


def soroll(p, e, o=6): return noise.fractal(p * e, .9, 2.1, o)


def penya():
    """La paret de roca del sud, amb el forat del portal (x -22..22, fins a 34 m). Fa 1100 m, mira a +z i té l'origen al peu, al mig."""
    on = peca('penya', 'penya'); bm = bmesh.new(); nx, ny = 280, 44; f = []
    for i in range(nx + 1):
        x = -550 + 1100 * i / nx; A = []; cim = 92 + soroll(V((x, 0, 9)), .006) * 38 + soroll(V((x, 0, 3)), .03) * 14 - 26 * max(0, 1 - abs(x + 10) / 120)
        for j in range(ny + 1):
            t = j / ny; y = -4 + (cim + 4) * min(1, t * 1.12); p = V((x, y, 0)); q_ = V((x, y * .3, 0)); w_ = (y + soroll(p, .012) * 5) / 11.; e = math.floor(w_) + min(1, (w_ % 1) * 3.2); z = -y * .2 - e * 2.4 + soroll(q_, .017) * 30 * (1 - .8 * max(0, 1 - abs(x) / 60)) + soroll(q_, .07, 4) * 5 + soroll(p, .2, 3) * 1.2
            if t > .9: z -= (t - .9) * 900
            A.append(bm.verts.new((x, y, z)))
        f.append(A)
    for i in range(nx):
        for j in range(ny):
            c = (f[i][j].co + f[i + 1][j + 1].co) / 2
            if abs(c.x) < 21 and c.y < 32: continue
            bm.faces.new((f[i][j], f[i + 1][j], f[i + 1][j + 1], f[i][j + 1]))
    bm.transform(GB); obj('p', bm, 'roca_', True, on)


def dunes():
    """La pols arrambada al peu dels dipòsits i a les parets. Només la forma."""
    on = peca('penya', 'duna'); bm = bmesh.new(); f = []
    for i in range(19):
        u = i / 18 * 2 - 1; a = u * .62; k = (1 - u * u) ** 1.3; A = []
        for j in range(9): t = j / 8; r = RD - .15 + (1.2 + 1.5 * k) * t; h = .42 * k * (1 - t) ** 1.7 * (1 + soroll(V((a * 9, t * 2, 5)), .9, 3) * .4) - .02 * t - .015; A.append(bm.verts.new((r * math.sin(a), h, r * math.cos(a))))
        f.append(A)
    for A, B in zip(f, f[1:]): [bm.faces.new((A[j], A[j + 1], B[j + 1], B[j])) for j in range(8)]
    bm.normal_update()
    if sum(q.normal.y for q in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.transform(GB); obj('d', bm, 'fang', True, on)
    on = peca('penya', 'duna_gran'); monticle(on, 7.5, 1.6, 'fang', 11, 40, 14, y0=-.2, forma=1.9)


def main():
    mats(); [f() for f in (diposits, diposits_extres, edificis, camp, pila, caseta, ronda, lluny, penya, dunes)]
    for a in ATLES.values():
        for k, L in a.items(): [Z.recorda(o) for o in L]
    print({a: sum(len(o.data.polygons) for L in d.values() for o in L) for a, d in ATLES.items()}, flush=True)
    if '--render' in Z.ARGS:
        n = 0
        def posa(k, m, copia=False):
            for o in next(d[k] for d in ATLES.values() if k in d):
                if copia: o = o.copy(); o.data = o.data.copy(); S.collection.objects.link(o)
                o.data.transform(GB @ m @ GB.inverted())
        for i, k in enumerate(('aqua', 'ferrum', 'terra2', 'lessa')): [posa(k, T(i * 30, 0, 0) @ R(q * PI / 4, 'y'), True) for q in (-1, 1)]; posa(k, T(i * 30, 0, 0)); posa('n_' + k, T(i * 30, 5.2 if k != 'aqua' else 6.8, RD)); 
        posa('escala', T(30, 0, 0) @ R(-.13, 'y') @ T(0, 0, RD + .2)); posa('nivell', T(60, 0, 0) @ R(-.3, 'y') @ T(0, 0, RD)); posa('sortida', T(90, 0, 0) @ R(-.25, 'y') @ T(0, 0, RD)); posa('guix', T(90, 0, 0) @ R(.2, 'y') @ T(0, 0, RD)); posa('duna', T(60, 0, 0) @ R(.3, 'y'))
        for i, k in enumerate(('mur', 'mur_finestra', 'mur_clima')): posa(k, T(130 + i * 3.6, 0, 0))
        posa('vidre', T(133.6, 0, 0)); posa('porta', T(130, 0, .1)); posa('llum_porta', T(130, 0, .1)); posa('fris', T(133.6, 4.2, 0)); posa('mur_h', T(143, 0, 0)); posa('moll', T(152.4, 0, 0)); posa('num3', T(152.4, 9.7, .02)); posa('sirena', T(152.4, 11, 0)); posa('canto', T(128, 0, 0)); posa('penjador', T(133.6, 0, .1)); posa('visites', T(134.32, 1.2, .18)); posa('quadre', T(137.2, 0, .1)); posa('comporta', T(139.5, 0, .4)); posa('sostre', T(0, -50, 0))
        for i, k in enumerate(('num1', 'num2', 'num4', 'num5')): posa(k, T(0, -60, 0))
        x = 180; [posa(k, T(x + q * 4, 0, 0), True) for k, q in (('mur_canal', 0), ('mur_canal', 1))]; posa('mur_canal', T(x - 4, 0, 0)); posa('pont', T(x, 0, -3) @ R(PI / 2, 'y')); posa('tanca_pont', T(x + 5, 0, 3)); posa('barana', T(x - 5, 0, 4)); posa('cano', T(x - 6, 0, 1.6)); posa('colze', T(x - 8, 0, 1.6)); posa('toc', T(x - 6, 0, 1.6)); posa('bidons', T(x + 8, 0, 2)); posa('caixes', T(x + 11, 0, 2)); posa('tanca', T(x + 12, 0, 5)); posa('reixa', T(x + 14, 0, 0)); posa('pal', T(x + 2.5, 0, 4)); [posa('bombeta', T(x + 2.5, h, 4.22), True) for h in (3.35, 3.7, 4.05)]; posa('bombeta', T(0, -60, 0))
        posa('pila', T(215, 0, 0)); posa('caseta', T(235, 0, 0) @ R(PI, 'y')); posa('ombra', T(250, 0, 0)); posa('bota', T(250.1, 0, .1)); posa('mascareta', T(251, 1.5, 0)); posa('r_fora', T(252.5, 0, 0)); posa('r_pols', T(254.3, 0, 0)); posa('r_guarda', T(256, 0, 0)); posa('duna_gran', T(262, 0, -5)); posa('torre', T(300, 0, 0)); posa('sostre_dip', T(330, -8, 0)); posa('portal', T(0, -200, -10)); posa('penya', T(0, -200, 0))
        Z.imatges({'dips1': ((20, 3, 34), (16, 4.4, 8), 55), 'dips2': ((80, 3, 34), (76, 4.4, 8), 55), 'guix': ((93.6, 1.5, 13.6), (92, 1.1, 10.8), 45), 'edif': ((138, 3, 15), (141, 5, 0), 62), 'paret': ((135.4, 1.7, 4.6), (135.2, 1.6, 0), 60), 'camp': ((182, 3.6, 14), (182.5, 1.2, 0), 62), 'pila': ((206, 2.2, 9.5), (214, 2.2, 0), 55), 'agafar': ((208.2, 1.75, 6.8), (210.7, 1.1, 4.3), 45), 'caseta': ((235.6, 1.8, 7.5), (234.6, 1.3, -.5), 55), 'ronda': ((251.6, 1.7, 4.4), (252.4, 1.2, 0), 55), 'torre': ((318, 5, 34), (305, 15, 0), 55), 'penya': ((60, -192, 330), (0, -160, 0), 60)}); return
    llocs = {}
    for a, d in ATLES.items():
        x = 0.
        for k, L in d.items():
            xs = [((GB.inverted() @ v.co).x) for o in L for v in o.data.vertices]; x -= min(xs); llocs[k] = (x, 0, 0); m = GB @ T(x, 0, 0) @ GB.inverted(); x += max(xs) + 3
            for o in L: o.data.transform(m); o.data.update()
    cou_oclusio('cabal', {a: (Z.ajunta(d), MIDES[a]) for a, d in ATLES.items()}, llocs)


if __name__ == '__main__': main()
