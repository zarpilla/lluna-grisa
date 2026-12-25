"""
La carlinga de la Llavor per dins, vista des dels ulls de l'Iri: el pròleg (1644, src/gris/proleg/main.ts).

    blender -b -P models/carlinga.py -- --render carpeta [--rapid]
    blender -b -P models/carlinga.py                                 public/carlinga: carlinga.glb i les textures

L'origen són els ulls; x a la dreta, y amunt, -z cap a la proa. Amb llum de debò (el sol entra pel vidre i gira amb la nau). A part, perquè es mouen: la
palanca, el gas, el fre, la planta i l'agulla (que és una per a tots els rellotges: el joc en fa còpies). LLOCS diu on és el punt on giren.
"""
import math, os, random, sys
import bmesh
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import peces_cisterna as P
from peces_cisterna import caixa, rev, anell, disc, hexa, lletra, loft, tubx, en, interruptor, R, V, GB, ESPAI
from cuina import G, M, S, obj
from metall import planxa, rebló, fulla, contorn, cou_oclusio, T
from textos import text

C.LLEU = True
rnd = random.Random(16)
LLOCS = {'carlinga': (0, 0, 0), 'palanca': (.0, -.80, -.40), 'gas': (-.47, -.44, -.42), 'fre': (.27, .30, -.50), 'planta': (.405, -.235, -.60), 'agulla': (0, 3, 0)}
QUADRE = T(0, -.455, -.66) @ R(-.42, 'x')               # la cara del quadre: u al llarg, y amunt, +z cap als ulls
RELLOTGES = [(-.315, .0, .043, 'caRumb'), (-.17, .0, .053, 'caPressio'), (0., -.004, .070, 'caAigua'), (.17, .0, .053, 'caAire'), (.315, .0, .043, 'caForca')]
LLUMS = [(-.255 + .102 * k, .094) for k in range(6)]


def mats():
    P.mats()
    def pintat(nom, a, b_, rov, gasta, q=.3, rug=.45, met=.1, pols=.06, brut=.75, gruix=.0012):
        g = G(nom); n1, n2 = g.soroll(3.2, 6), g.soroll(13, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_); rat = g.rampa(g.soroll(1., 4, .7, estira=(150, 9, 60)), .66, .70); col = g.mes(g.op('MULTIPLY', rat, .45), col, gasta)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.006), .32)), .70, .78); col = g.mes(g.op('MULTIPLY', ro, q), col, rov); M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.85, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=8, gasta=None, gruix=.0006): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 5, 5), gruix, met, pols=.05, brut=.7, gasta=gasta, quantgasta=.8)
    pintat('marc', '#c9c0ae', '#dcd4c3', '#6f5a48', '#8c8f91'); pintat('mari', '#23273f', '#2f3552', '#5a4a40', '#868b90'); pintat('quadre', '#3a4244', '#475052', '#5b4b3e', '#9a9e9f', q=.2); pintat('coral', '#b9502f', '#d0663f', '#5b3426', '#9a948c')
    simple('goma', '#171716', '#242322', .75); simple('negre', '#141414', '#201f1e', .45, gasta='#6d6d6c'); simple('acer', '#85898b', '#aeb2b4', .28, .75, 12); simple('coure', '#8a5636', '#ab764c', .35, .7); simple('esfera', '#0c0d0d', '#121414', .5)
    simple('pell', '#4d2d1d', '#6e432b', .52, 0, 9, '#9d7652', .0025); simple('paper', '#cfc5a8', '#ddd4ba', .85, 0, 5); simple('tinta', '#1d2540', '#27304f', .8); simple('cinta_', '#c9b98a', '#d8ca9f', .6); simple('llauna', '#9a9c98', '#c0c2bd', .3, .8, 7, '#6a4a34')
    simple('terra', '#2c2119', '#46362a', .95, 0, 30, None, .006); simple('tija', '#5c6b2f', '#76853f', .7); simple('sec', '#a08a55', '#bda56a', .85); simple('flor', '#d9b32e', '#efcb45', .7); simple('etiqueta', '#a5402c', '#bb5038', .6)
    g = G('fulla'); n = g.soroll(22, 5); M['fulla'] = g.fi(g.mes(g.rampa(n, .35, .65), '#4c6b2a', '#7c9a45'), .55, n, .0015, pols=.05, brut=.4)


def costat(s, p): return (s * p[0], p[1], p[2])


def marc(on):
    """Els ferros de la bombolla: la vora, el cèrcol de sobre, els dos muntants de proa, el llom, i la goma del vidre."""
    def ferro(ps, r=.021, mat='marc'): tubx(ps, r, mat, on, rodo=.12, n=14); tubx([(x * .965, y - (.017 if y > 0 else 0), z + .012) for x, y, z in ps], r * .72, 'goma', on, rodo=.12, n=10)
    def corba(a, q, f, n=16): a, q, f = Vector(a), Vector(q), Vector(f); return [tuple(a * (1 - t) ** 2 + q * 2 * t * (1 - t) + f * t * t) for t in [k / n for k in range(n + 1)]]
    vora = corba((-.60, -.25, .60), (-.64, -.25, -.40), (-.45, -.245, -.86), 14)[:-1] + corba((-.45, -.245, -.86), (-.32, -.24, -1.12), (0, -.24, -1.14), 10); vora += [(-x, y, z) for x, y, z in vora[-2::-1]]; ferro(vora, .026)
    cer = corba((-.625, -.24, -.18), (-.63, .36, -.24), (0, .47, -.27), 20); cer += [(-x, y, z) for x, y, z in cer[-2::-1]]; ferro(cer, .025)
    for x, y, z in cer[2:-2:3]: rev((x * .955, y * .955 if y > 0 else y, z + .025), [(.006, 0), (.0045, .004), (0, .005)], 'acer', on, 'z', 8, False)
    for s in (-1, 1): ferro(corba(costat(s, (.44, -.24, -.88)), costat(s, (.46, .20, -.80)), costat(s, (.335, .405, -.265)), 16), .019)
    ferro(corba((0, .47, -.27), (0, .50, .2), (0, .40, .65), 12), .022); ferro(corba((-.60, -.24, .52), (-.58, .52, .5), (0, .42, .5), 14) + [(-x, y, z) for x, y, z in corba((-.60, -.24, .52), (-.58, .52, .5), (0, .42, .5), 14)[-2::-1]], .022)
    # els nusos on es troben: dues platines amb cargols
    for s in (-1, 1):
        en(T(s * .335, .392, -.262) @ R(s * -.62, 'z')); fulla(0, 0, .12, .055, .02, .012, .008, 'mari', on, .002); [hexa((k * .042, 0, .02), .007, .005, 'acer', on) for k in (-1, 1)]; en(None)
        en(T(s * .605, -.20, -.18) @ R(s * -.9, 'y')); planxa(-.05, .05, -.05, .05, 'mari', on, .022, .006, .002); [hexa((a * .034, b_ * .034, .028), .006, .005, 'acer', on) for a in (-1, 1) for b_ in (-1, 1)]; en(None)
    # l'agafador de l'esquerra i el mirall petit de dalt
    tubx([(-.565, -.02, -.20), (-.525, 0, -.17), (-.505, .17, -.18), (-.53, .20, -.215)], .011, 'coral', on, rodo=.03, n=10)


def parets(on):
    """Els costats, de la vora cap avall: planxa, coixins de cuir, tubs i la consola de cada banda; i el terra."""
    for s in (-1, 1):
        en(R(-s * math.pi / 2, 'y'))      # (u, y, z): z cap a dins
        f = lambda u: s * u              # u cap a popa
        for a, b_ in ((-.95, -.56), (-.55, -.18), (-.17, .24), (.25, .65)):
            x0, x1 = sorted((f(a), f(b_))); planxa(x0, x1, -.95, -.27, 'mari', on, -.60, .012, .003)
            for k in range(5): rebló(x0 + .03 + k * (x1 - x0 - .06) / 4, -.295, -.588, on, 'acer', .005); rebló(x0 + .03 + k * (x1 - x0 - .06) / 4, -.90, -.588, on, 'acer', .005)
        for k in range(4): loft([(f(-.50 + .20 * k + d), -.355, -.578) for d in (0, .012, .09, .168, .18)], [(.035, .012), (.050, .022), (.054, .026), (.050, .022), (.035, .012)], 'pell', on, 14)
        en(None)
        for k, (y, r, m) in enumerate(((-.445, .013, 'coure'), (-.475, .009, 'acer'), (-.50, .011, 'goma'))): tubx([(s * .565, y, .6), (s * .565, y, -.35), (s * .55, y - .03, -.62), (s * .46, y - .05, -.78)], r, m, on, rodo=.08, n=9)
        for z in (.3, -.05, -.4): caixa((s * .572, -.473, z), (.02, .10, .022), 'negre', on, bis=.003)
    caixa((0, -1.0, 0), (1.3, .03, 2.2), 'negre', on, bis=0); planxa(-.62, .62, -1.0, -.30, 'negre', on, -1.05, .01)
    bm = bmesh.new(); fs = [(z, [bm.verts.new((x * s_, -.262, z)) for s_ in (-1, -.5, 0, .5, 1)]) for z, x in ((-.60, .60), (-.70, .56), (-.80, .50), (-.90, .435), (-1.0, .35), (-1.08, .23), (-1.13, .08))]   # la coberta, mat, entre el coixí i el vidre
    for (_, A), (_, B) in zip(fs, fs[1:]): [bm.faces.new((A[k], A[k + 1], B[k + 1], B[k])) for k in range(4)]
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.006); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('coberta', bm, 'goma', False, on)
    en(T(0, -.99, -.62) @ R(-1.05, 'x'))
    for s in (-1, 1): caixa((s * .17, .06, 0), (.10, .17, .018), 'acer', on, bis=.004); [caixa((s * .17, -.0 + k * .03, .012), (.085, .008, .008), 'goma', on, bis=.002) for k in range(5)]
    en(None)
    # l'esquerra: la consola del gas, amb la ranura, els números i quatre interruptors
    caixa((-.47, -.56, -.36), (.17, .22, .62), 'mari', on, bis=.012); en(T(-.47, -.449, -.36) @ R(-math.pi / 2, 'x')); fulla(0, 0, .15, .58, .02, 0, .006, 'quadre', on, .002); caixa((0, .06, .0065), (.018, .24, .003), 'goma', on, bis=0)
    for k in range(9): caixa((.026, -.05 + k * .0275, .0068), (.016 if k % 4 == 0 else .009, .0025, .001), 'escala', on, bis=0)
    for k in range(3): interruptor((-.045 + k * .045, -.19, .006), on, k != 1)
    en(None)
    # la dreta: la ràdio, amb l'altaveu, dos botons, el quadrant i la cinta amb el nom
    en(T(.50, -.47, -.50) @ R(-.62, 'y') @ R(-.35, 'x')); caixa((0, 0, -.05), (.23, .19, .12), 'negre', on, bis=.01); fulla(0, 0, .215, .175, .012, .010, .006, 'quadre', on, .002)
    disc((-.045, .018, .016), .054, .003, 'tela_alt', on, n=30); anell((-.045, .018, .016), .052, .060, .006, 'acer', on, n=30)
    for a in (-.03, 0, .03): caixa((-.045, .018 + a, .021), (2 * math.sqrt(.054 ** 2 - a * a), .004, .003), 'acer', on, bis=.001)
    for y, r in ((.045, .018), (-.005, .014)): rev((.062, y, .016), [(r, 0), (r, .012), (r * .85, .017), (0, .017)], 'baquelita', on, 'z', 20); caixa((.062 + r * .3, y + r * .5, .034), (.003, r * .8, .001), 'escala', on, R(-.6), bis=0)
    en(ESPAI[0] @ T(0, -.062, .017) @ R(.03)); caixa((0, 0, 0), (.12, .032, .001), 'cinta_', on, bis=0); lletra(text('caRadio'), (0, 0, .001), .024, 'tinta', on); en(None)
    tubx([(.50, -.55, -.44), (.47, -.66, -.38), (.52, -.70, -.28), (.56, -.60, -.2)], .008, 'goma', on, rodo=.08, n=8)


def quadre(on):
    """El davantal de cuir, la cara del quadre amb els cinc rellotges, els llums, els interruptors, la nota de la Vet i, a sobre, la llauna de la planta."""
    n = 25; us = [-.56 + 1.12 * k / (n - 1) for k in range(n)]; arc = lambda u: .16 * (abs(u) / .56) ** 2.2
    for dy, dz, r in ((0, 0, .030), (.006, -.05, .028), (.004, -.10, .026)):
        cos_, bm = [], bmesh.new()
        for k, u in enumerate(us):                    # la secció sempre dreta (loft la girava a mig coixí), amb les costures marcades i les puntes tancades
            q = r * (.93 if k % 4 == 0 else 1.0) * (.25 if k in (0, n - 1) else 1); cos_.append([bm.verts.new((u, -.262 + dy - .010 * (abs(u) / .56) ** 3 + q * math.sin(a * math.tau / 16), -.635 + dz + arc(u) + q * math.cos(a * math.tau / 16))) for a in range(16)])
        for A, B in zip(cos_, cos_[1:]):
            for a in range(16): bm.faces.new((A[a], A[(a + 1) % 16], B[(a + 1) % 16], B[a]))
        bm.faces.new(cos_[0]); bm.faces.new(cos_[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('coixi', bm, 'pell', True, on)
    for u in us[1:-1:2]: rev((u, -.262 - .010 * (abs(u) / .56) ** 3 - .004, -.606 + arc(u)), [(.0042, 0), (.003, .003), (0, .004)], 'coure', on, 'z', 8, False)
    en(QUADRE); fulla(0, -.02, 1.02, .285, .03, -.012, .012, 'quadre', on, .003); contorn(0, -.02, 1.0, .265, .026, .001, .0022, 'acer', on)
    for u in (-.485, -.24, .24, .485):
        for y in (.103, -.143): rev((u, y, 0), [(.0065, 0), (.0065, .002), (.005, .004), (0, .004)], 'acer', on, 'z', 12); caixa((u, y, .0042), (.009, .0014, .0006), 'negre', on, R(rnd.random() * 3), bis=0)
    for x, y, r, nom in RELLOTGES:
        rev((x, y, 0), [(r * .97, 0), (r * 1.24, 0), (r * 1.24, .014), (r * 1.15, .021), (r * 1.02, .017), (r * .97, .004)], 'acer' if nom == 'caAigua' else 'negre', on, 'z', 48, False, False); disc((x, y, -.002), r * 1.0, .005, 'esfera', on, n=48)
        for k in range(21):
            a = math.radians(225 - k * 13.5); g = k % 5 == 0; caixa((x + r * (.80 if g else .85) * math.cos(a), y + r * (.80 if g else .85) * math.sin(a), .0036), (.0032 if g else .0016, r * (.22 if g else .12), .0008), 'escala' if k > 3 or nom != 'caAigua' else 'etiqueta', on, R(a - math.pi / 2), bis=0)
        lletra(text(nom), (x, y - r * .50, .0036), r * .20, 'escala', on)
        for k in range(4): a = math.radians(45 + 90 * k); hexa((x + r * 1.13 * math.cos(a), y + r * 1.13 * math.sin(a), .019), .0032, .002, 'acer', on)
    for x, y in LLUMS: rev((x, y, 0), [(.0125, 0), (.0125, .006), (.0095, .008), (.0095, .003)], 'acer', on, 'z', 22, False, False)
    for k in range(7): interruptor((-.225 + .075 * k, -.118, 0), on, k not in (2, 5))
    for x in (-.41, .41): rev((x, -.075, 0), [(.022, 0), (.022, .012), (.018, .017), (0, .017)], 'baquelita', on, 'z', 24); caixa((x, -.065, .0175), (.003, .016, .001), 'escala', on, bis=0)
    en(QUADRE @ T(-.418, .042, .006) @ R(.07)); tela_ = [];                                          # la nota: un paper amb cinta
    caixa((0, 0, 0), (.108, .072, .0012), 'paper', on, bis=0); l = text('caNota').split('\n'); [lletra(q, (0, .012 - .026 * k, .0009), .0165, 'tinta', on) for k, q in enumerate(l)]; caixa((0, .036, .001), (.04, .016, .0008), 'cinta_', on, R(-.05), bis=0)
    en(None)


def palanca(on):
    x, y, z = LLOCS['palanca']; rev((x, y, z), [(.045, 0), (.042, .02), (.030, .05), (.022, .07)], 'goma', on, 'y', 24)
    tubx([(x, y + .04, z), (x, y + .20, z - .012), (x, y + .30, z - .005)], .012, 'acer', on, rodo=.05, n=14)
    loft([(x, y + .27, z - .006), (x, y + .30, z - .004), (x, y + .33, z), (x, y + .37, z + .002), (x, y + .41, z - .004), (x, y + .43, z - .010)], [(.017, .017), (.021, .023), (.019, .021), (.020, .023), (.021, .024), (.013, .015)], 'baquelita', on, 20)
    rev((x + .004, y + .424, z - .004), [(.0075, 0), (.0075, .008), (0, .010)], 'etiqueta', on, 'y', 14); loft([(x, y + .39, z - .022), (x, y + .37, z - .034), (x, y + .345, z - .030)], [(.006, .005), (.007, .005), (.005, .004)], 'etiqueta', on, 10)


def gas(on):
    x, y, z = LLOCS['gas']; tubx([(x, y, z), (x, y + .085, z)], .007, 'acer', on, n=10); rev((x - .022, y + .092, z), [(.0, 0), (.017, .003), (.020, .010), (.020, .034), (.017, .041), (0, .044)], 'coral', on, 'x', 24)


def fre(on):
    """La maneta del fre: penja d'una caixa al costat del cèrcol; ratllada, amb la placa."""
    x, y, z = LLOCS['fre']; rev((x, y, z), [(.013, 0), (.013, -.03), (.006, -.034), (.006, -.075)][::-1], 'acer', on, 'y', 16)
    a = [(x - .055 + k * .0137, y - .088, z) for k in range(9)]
    for k in range(8): tubx([a[k], a[k + 1]], .0125, 'coral' if k % 2 == 0 else 'paper', on, n=16)
    for s in (-1, 1): rev((x + s * .055, y - .088, z), [(.0145, 0), (.0145, .006), (.010, .010), (0, .010)], 'acer', on, (s, 0, 0), 16)


def suport_fre(on):
    x, y, z = LLOCS['fre']; tubx([(.36, .335, -.40), (.30, .345, -.46), (x, y + .035, z)], .010, 'mari', on, rodo=.04, n=10); caixa((x, y + .024, z), (.085, .05, .05), 'mari', on, bis=.006); en(T(x, y + .025, z + .026)); planxa(-.038, .038, -.02, .02, 'coral', on, 0, .002, .0005); lletra(text('caFre'), (0, .006, .003), .015, 'escala', on); lletra(text('caUnCop'), (0, -.010, .003), .0075, 'escala', on); en(None)


def planta(on):
    """La mala herba, en una llauna: una rosseta de fulles dentades, dues tiges, una flor groga i un plomall."""
    x, y, z = LLOCS['planta']; rev((x, y - .012, z), [(0, 0), (.030, 0), (.0315, .002), (.030, .005), (.030, .018), (.031, .020), (.030, .022), (.030, .040), (.031, .042), (.030, .044), (.030, .062), (.0325, .065), (.030, .067), (.028, .058), (0, .058)], 'llauna', on, 'y', 36)
    rev((x, y + .046, z), [(0, 0), (.027, 0), (.024, .004), (.012, .007), (0, .008)], 'terra', on, 'y', 20, False, False)
    b0 = Vector((x, y + .050, z))
    def fulla_(a, L, puja, w):
        bm = bmesh.new(); n = 12; A, B, C_ = [], [], []; d = Vector((math.cos(a), 0, math.sin(a))); c = Vector((-d.z, 0, d.x))
        for i in range(n + 1): t = i / n; p = b0 + d * (L * t) + Vector((0, puja * math.sin(t * 2.5) - .018 * t * t, 0)); h = w * math.sin(math.pi * min(1, t * .92 + .08)) ** .8 * (1 - .55 * (i % 2)) * (.35 + t); A.append(bm.verts.new(p + c * h + Vector((0, h * .4, 0)))); B.append(bm.verts.new(p)); C_.append(bm.verts.new(p - c * h + Vector((0, h * .4, 0))))
        for i in range(n): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i])); bm.faces.new((B[i], B[i + 1], C_[i + 1], C_[i]))
        bm.normal_update(); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.0009); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('f', bm, 'fulla', True, on)
    for k in range(11): fulla_(k * 2.4 + rnd.uniform(-.2, .2), rnd.uniform(.050, .085), rnd.uniform(.016, .050), rnd.uniform(.010, .014))
    for k, (dx, dz, h) in enumerate(((.012, .008, .125), (-.016, .004, .098))):
        t = b0 + Vector((dx, h, dz)); tubx([tuple(b0), tuple(b0 + Vector((dx * .2, h * .5, dz * .1))), tuple(t)], .0017, 'tija', on, rodo=.04, n=7)
        if k == 0:
            rev(tuple(t - Vector((0, .008, 0))), [(.001, 0), (.006, .003), (.0065, .010), (.004, .012)], 'tija', on, 'y', 12)
            for r_, m, inc in ((.018, 22, .15), (.013, 17, .5), (.007, 11, 1.0)):
                for q in range(m): a = q * math.tau / m + r_ * 50; e = Vector((math.cos(a) * math.cos(inc), math.sin(inc), math.sin(a) * math.cos(inc))); tubx([tuple(t + e * .003), tuple(t + e * r_)], .0013, 'flor', on, n=5)
        else:
            rev(tuple(t - Vector((0, .004, 0))), [(0, 0), (.003, .001), (.003, .004), (0, .006)], 'sec', on, 'y', 10)
            for q in range(46): v = 1 - 2 * (q + .5) / 46; a = q * 2.39996; e = Vector((math.sqrt(1 - v * v) * math.cos(a), v, math.sqrt(1 - v * v) * math.sin(a))); tubx([tuple(t), tuple(t + e * .015)], .00035, 'paper', on, n=4); rev(tuple(t + e * .015), [(0, 0), (.0011, .0005), (0, .001)], 'paper', on, tuple(e), 5)


def corretja(on):
    """La llauna, lligada al davantal amb una corretja de goma."""
    x, y, z = LLOCS['planta']; n = 24; tubx([(x + .0325 * math.cos(k * math.tau / n), y + .012, z + .0325 * math.sin(k * math.tau / n)) for k in range(n + 1)], .003, 'etiqueta', on, rodo=.001, n=6)
    for s in (-1, 1): tubx([(x + s * .031, y + .012, z + .01), (x + s * .055, y - .02, z + .012)], .003, 'etiqueta', on, n=6); rev((x + s * .055, y - .024, z + .012), [(.006, 0), (.006, .006), (0, .008)], 'coure', on, 'y', 10)


def agulla(on):
    """Llarga 1, dreta cap amunt (+y), de cara a +z: el joc l'escala a cada rellotge."""
    x, y, z = LLOCS['agulla']; q = .05; caixa((x, y + .30 * q, z + .002), (.030 * q * 1.3, 1.0 * q, .0008), 'escala', on, bis=0); disc((x, y, z + .0015), .10 * q, .0030, 'negre', on, n=16)


def main():
    mats(); parts = {k: [] for k in LLOCS}; q = parts['carlinga']; marc(q); parets(q); quadre(q); suport_fre(q); corretja(q); palanca(parts['palanca']); gas(parts['gas']); fre(parts['fre']); planta(parts['planta']); agulla(parts['agulla'])
    if '--render' in Z.ARGS: return Z.imatges({'davant': ((0, 0, .02), (0, -.12, -1), 62), 'quadre': ((0, -.05, -.25), (0, -.40, -.72), 60), 'dreta': ((.1, .02, -.1), (.42, -.26, -.62), 50)}, 2.2)
    cou_oclusio('carlinga', {'carlinga': (Z.ajunta(parts), 4096)}, LLOCS)


main()
