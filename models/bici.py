"""
La bicicleta del poble: vella, blava, de passeig (sense barra alta), amb portaequipatges i una caixa de fruita lligada al darrere. L'Iri hi munta (src/gris/bici.ts).

    blender -b -P models/bici.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/bici.py                                                 public/bici: bici.glb i les textures

Coordenades: avança cap a z positiu; y = 0 és a terra, i x positiu, l'esquerra de qui hi va (com a bruna.ts). Cada peça que es mou surt com a malla
solta, ja al seu lloc; els punts al voltant dels quals giren són a bici.ts i han de coincidir amb els d'aquí.
"""
import math, os, sys
import bmesh
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, b, torn, tub, tela, pla
from carrer import F

C.LLEU = True
R, DAV, DAR, EIX = .33, .56, -.50, (-.04, .29)                       # radi de roda; eixos (z); el pedaler (z, y)
QUADRE, DIRECCIO, RODA_D, RODA_T, BIELES, PEDAL_E, PEDAL_D, PEU, TAPA = [[] for _ in range(9)]


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.0006, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    simple('pintura', '#2f6478', '#447d90', .38, 9, gasta='#6a3a26', quantgasta=1., pols=.25, brut=.5); simple('goma', '#1b1a19', '#2b2927', .9, 12, pols=.8); simple('cuir', '#4a2d1d', '#6b452d', .55, 14, gasta='#8a6a4a', quantgasta=.8, pols=.2)
    simple('cromat', '#85888a', '#b4b6b6', .32, 10, gasta='#6a3f2a', quantgasta=1., pols=.3, metall=.5); simple('rovellat', '#5a3a2a', '#80543a', .8, 20, .001, pols=.3)


def arc(c, r, a0, a1, n=40, x=0.): return [(c[0] + x, c[1] + math.sin(a) * r, c[2] + math.cos(a) * r) for a in [a0 + (a1 - a0) * k / n for k in range(n + 1)]]


def anella(z, perfil, mat, on, n=72):
    """Un anell de secció tancada: perfil [(radi, x)…]."""
    bm = bmesh.new(); A = [2 * math.pi * k / n for k in range(n)]; f = [[bm.verts.new(C.P(x, R + math.sin(a) * r, z + math.cos(a) * r)) for a in A] for r, x in perfil]
    for p, q in zip(f, f[1:] + f[:1]):
        for k in range(n): bm.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); C.obj('anella', bm, mat, True, on)


def roda(z, on):
    c = (0, R, z)
    anella(z, [(R - .036, -.014), (R - .014, -.019), (R - .003, -.010), (R, 0), (R - .003, .010), (R - .014, .019), (R - .036, .014)], 'goma', on)
    anella(z, [(R - .032, -.013), (R - .046, -.011), (R - .050, 0), (R - .046, .011), (R - .032, .013)], 'cromat', on)
    torn(-.045, R, z, [(0, 0), (.012, 0), (.012, .006), (.024, .008), (.024, .012), (.013, .016), (.013, .074), (.024, .078), (.024, .082), (.012, .084), (.012, .09), (0, .09)], 'cromat', 18, (1, 0, 0), on)
    for k in range(28):                                              # els radis, en creu
        s = 1 if k % 2 else -1; a = 2 * math.pi * k / 28; q = a + (.42 if k % 4 < 2 else -.42)
        tub([(s * .033, R + math.sin(q) * .022, z + math.cos(q) * .022), (s * .004, R + math.sin(a) * (R - .048), z + math.cos(a) * (R - .048))], .0017, 'cromat', on, n=5)
    tub([(.004, R - (R - .05), z), (.006, R - (R - .09), z)], .0035, 'cromat', on, n=6)


def quadre():
    q = lambda z, y, x=0.: (x, y, z); pz, py = EIX; t = lambda a, b_, r=.0145, m='pintura': tub([q(*a), q(*b_)], r, m, QUADRE, n=12)
    dalt, cap0, cap1 = (-.235, .74), (.375, .615), (.318, .825)
    t((pz, py), dalt, .0150); t(cap0, cap1, .0200); t((pz, py), (.362, .655), .0165);
    # quadre de passeig: sense barra alta, un tub corbat i baix, que l'Iri hi pugui passar la cama per davant (la caixa no la deixa passar per darrere)
    tub([q(.334, .772), q(.235, .625), q(.085, .490), q(-.098, .424)], .0140, 'pintura', QUADRE, .12, 14)
    for s in (-1, 1):
        tub([q(pz - .02, py, s * .030), q(-.20, py + .012, s * .048), q(DAR, R, s * .060)], .0090, 'pintura', QUADRE, .06, 10); tub([q(-.222, .70, s * .018), q(-.27, .65, s * .045), q(DAR, R, s * .060)], .0075, 'pintura', QUADRE, .05, 10)
        torn(s * .050, R, DAR, [(0, 0), (.020, 0), (.020, s * .012 if s > 0 else .012), (0, .014)], 'cromat', 14, (s, 0, 0), QUADRE)
    for p, r in ((cap0, .0235), (cap1, .0235)): tub([q(p[0] - .003, p[1] + .011), q(p[0] + .003, p[1] - .011)], r, 'cromat', QUADRE, n=16)
    torn(-.042, py, pz, [(0, 0), (.024, 0), (.024, .084), (0, .084)], 'pintura', 18, (1, 0, 0), QUADRE)
    # el selló
    tub([q(-.225, .71), q(-.262, .838)], .0125, 'cromat', QUADRE, n=12); torn(0, .845, -.262, [(.02, 0), (.02, .02), (0, .02)], 'rovellat', 12, None, QUADRE)
    def sello(s, u):
        z = -.395 + .285 * u; a = (.088 * (1 - u) ** .55 + .019) * (1 if u > .04 else .80) * (1 - .5 * max(0, u - .93) / .07); e = (s - .5) * 2; caient = .050 * abs(e) ** 2.4 * (1 - .4 * u)
        return e * a, .894 + .014 * (1 - u) ** 2 + .006 * u - caient, z
    tela(sello, 18, 22, 'cuir', .014, QUADRE)
    for s in (-1, 1): tub([(s * .05, .862, -.36), (s * .035, .85, -.27), (s * .012, .872, -.13)], .0045, 'cromat', QUADRE, .04, 8); torn(s * .052, .835, -.355, [(.015, 0), (.018, .008), (.015, .016), (.018, .024), (.015, .032), (0, .034)], 'cromat', 12, None, QUADRE)
    # parafang, portaequipatges i la caixa
    parafang((0, R, DAR), .10, 2.72, QUADRE)
    y = .735
    for s in (-1, 1): tub([q(-.255, y - .05, s * .03), q(-.33, y, s * .065), q(-.74, y, s * .065), q(-.76, y, s * .02)], .0055, 'cromat', QUADRE, .04, 8); tub([q(-.60, y, s * .065), q(DAR - .01, R + .01, s * .066)], .0045, 'cromat', QUADRE, n=8)
    for z in (-.36, -.46, -.56, -.66, -.75): tub([q(z, y, -.065), q(z, y, .065)], .0045, 'cromat', QUADRE, n=8)
    for s in (-1, 1):
        for k in range(3): b(s * .15, y + .012 + k * .068, -.565, .010, .055, .42, 'fusta_u', .002, on=QUADRE, sacs=.002)
        for k in range(3): b(0, y + .012 + k * .068, -.565 + s * .21, .31, .055, .010, 'fusta_u', .002, on=QUADRE, sacs=.002)
        for k in (-1, 1): b(s * .138, y + .010, -.565 + k * .196, .020, .20, .020, 'fusta_v', .002, on=QUADRE)
    for k in range(5): b(-.12 + k * .06, y + .006, -.565, .050, .008, .42, 'fusta_u', .001, on=QUADRE)
    for z in (-.66, -.47): tub([(-.158, y + .18, z), (-.160, y, z), (0, y - .012, z), (.160, y, z), (.158, y + .18, z)], .005, 'corda', QUADRE, .02, 6)
    # el cobrecadena, el peu i el fanal del darrere
    def guarda(s, u): z = pz + .085 - (pz + .085 - DAR) * u; h = .098 - .056 * u; e = (s - .5) * 2; return -.072, py + (R - py) * u + h * math.copysign(abs(e) ** .8, e), z + .07 * math.sqrt(max(0, 1 - e * e)) * (1 if u < .5 else -1) * (abs(u - .5) * 2) ** 6
    tela(guarda, 14, 26, 'pintura', .004, QUADRE)
    tub([q(-.17, .27, .03), q(-.20, .25, .07), q(-.30, .055, .13)], .0065, 'cromat', PEU, .04, 8)           # el cavallet: es plega a bici.ts (gira a (.03, .27, -.17))
    b(0, .51, DAR - .345, .05, .045, .035, 'vermell', .006, on=QUADRE); b(0, .515, DAR - .325, .022, .035, .03, 'cromat', .001, on=QUADRE)


def parafang(c, a0, a1, on):
    g = Vector(c)
    def f(s, u): a = a0 + (a1 - a0) * u; e = (s - .5) * 2; r = R + .022 - .012 * e * e; return g.x + e * .027, g.y + math.sin(a) * r, g.z + math.cos(a) * r
    tela(f, 8, 44, 'pintura', .0025, on)
    for s in (-1, 1): a = a0 + (a1 - a0) * (.80 if c[2] < 0 else .18); tub([(s * .062, R, c[2]), (s * .028, R + math.sin(a) * (R + .012), c[2] + math.cos(a) * (R + .012))], .0025, 'cromat', on, n=6)


def direccio():
    q = lambda z, y, x=0.: (x, y, z)
    for s in (-1, 1): tub([q(.380, .60, s * .022), q(.392, .575, s * .052), q(.425, .48, s * .054), q(.49, .385, s * .054), q(DAV, R, s * .054)], .0095, 'pintura', DIRECCIO, .05, 10); torn(s * .048, R, DAV, [(0, 0), (.015, 0), (.015, .014), (0, .016)], 'cromat', 12, (s, 0, 0), DIRECCIO)
    tub([q(.380, .60, -.032), q(.380, .60, .032)], .016, 'cromat', DIRECCIO, n=12); parafang((0, R, DAV), .42, 2.62, DIRECCIO)
    tub([q(.316, .83), q(.290, .925), q(.315, .948)], .0115, 'cromat', DIRECCIO, .02, 12)
    tub([q(.10, .985, -.30), q(.235, .995, -.27), q(.315, .965, -.13), q(.318, .950, -.03), q(.318, .950, .03), q(.315, .965, .13), q(.235, .995, .27), q(.10, .985, .30)], .0105, 'cromat', DIRECCIO, .07, 12)
    for s in (-1, 1):
        tub([q(.085, .984, s * .303), q(.195, .992, s * .279)], .0165, 'goma', DIRECCIO, n=14)
        tub([q(.245, .985, s * .262), q(.215, .965, s * .276), q(.115, .950, s * .300)], .0045, 'cromat', DIRECCIO, .02, 8)                    # les manetes del fre
        tub([q(.25, .98, s * .255), q(.36, .95, s * .16), q(.40, .84, s * .02), q(.40, .66, s * .012)], .0028, 'negre', DIRECCIO, .07, 6)
    torn(.17, .985, .285, [(.020, 0), (.026, .004), (.026, .010), (.020, .020), (.008, .027), (0, .028)], 'cromat', 20, None, DIRECCIO)     # el timbre
    torn(0, .79, .395, [(.0, 0), (.022, .006), (.040, .030), (.046, .060), (.046, .068), (.040, .070)], 'cromat', 24, (0, 0, 1), DIRECCIO); torn(0, .79, .395, [(.041, .063), (.030, .070), (0, .074)], 'crema', 24, (0, 0, 1), DIRECCIO)
    tub([q(.340, .80), q(.40, .79)], .006, 'cromat', DIRECCIO, n=8)


def pedals():
    pz, py = EIX; torn(-.058, py, pz, [(0, 0), (.016, 0), (.016, .116), (0, .116)], 'cromat', 14, (1, 0, 0), BIELES)
    for a in range(5): tub([(-.052, py, pz), (-.052, py + math.sin(a * 1.2566) * .085, pz + math.cos(a * 1.2566) * .085)], .006, 'cromat', BIELES, n=6)
    tub(arc((0, py, pz), .088, 0, 2 * math.pi, 44, -.052), .0045, 'rovellat', BIELES, .01, 6)
    # l'esquerra, avall; la dreta, amunt
    for s, d, on in ((1, -1, PEDAL_E), (-1, 1, PEDAL_D)):
        x = s * .066; tub([(x, py, pz), (x + s * .014, py + d * .168, pz)], .0095, 'cromat', BIELES, n=10); c = (s * .125, py + d * .168, pz); tub([(s * .078, c[1], pz), (s * .170, c[1], pz)], .0065, 'cromat', on, n=8)
        for k in (-1, 1): b(c[0], c[1] - .011, pz + k * .032, .085, .022, .020, 'goma', .004, on=on)
        for k in (-1, 1): b(c[0] + k * .042, c[1] - .008, pz, .005, .016, .075, 'cromat', .001, on=on)


def main():
    mats()
    if 'corda' not in M: g = G('corda'); n = g.soroll(30, 6); M['corda'] = g.fi(g.mes(g.rampa(n, .3, .7), '#8d7c5c', '#b3a27e'), .95, n, .002, pols=.4)
    quadre(); direccio(); roda(DAV, RODA_D); roda(DAR, RODA_T); pedals()
    pla((-20, 0, 20), (20, 0, 20), (20, 0, -20), (-20, 0, -20), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    if '--render' in Z.ARGS: Z.imatges({'costat': ((-1.9, .95, .25), (0, .52, 0), 42), 'davant': ((1.1, 1.25, 1.5), (0, .55, 0), 42), 'darrere': ((-1.0, 1.3, -1.5), (0, .6, -.1), 42)}); return
    Z.cou('bici', {'bici': ([Z.ajunta({'quadre': QUADRE, 'direccio': DIRECCIO, 'roda_d': RODA_D, 'roda_t': RODA_T, 'bieles': BIELES, 'pedal_e': PEDAL_E, 'pedal_d': PEDAL_D, 'peu': PEU})], 2048, None)}, mats, marge=.0012)


main()
