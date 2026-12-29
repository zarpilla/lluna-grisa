"""
«La Libèl·lula», la moto de la Kessel (1844): vella, granat, sense rodes. Dues hèlixs carenades l'aguanten a un pam de terra o d'aigua. És la proposta B
de _esbossos/lluna-grisa/moto (les altres dues, el Mastí i el Trineu, són allà i a l'inventari de models). L'Iri hi munta (src/gris/moto.ts).

    blender -b -P models/moto.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/moto.py                                                 public/moto: moto.glb i les textures

Coordenades: avança cap a z positiu; y = 0 és una mica per sota de les hèlixs (la vora de baix és a BAIX), i x positiu, l'esquerra de qui hi va. Cada
peça que es mou surt com a malla solta, ja al seu lloc: «direccio» (la forquilla, el far i la carcassa del davant), «helix_d» i «helix_t». El que
brilla (calor_d, calor_t, far, cua) també va a part, sense textura: el material l'hi posa moto.ts. Els punts de gir han de coincidir amb els d'allà.
"""
import math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, P, b, torn, tub, tela, pla

C.LLEU = True
DAV, DAR, RD, RT, EIX_Y, BAIX = .86, -.80, .37, .40, .36, .255          # eixos de les hèlixs (z), radis, alçada de l'eix i vora de baix
COS, DIRECCIO, HELIX_D, HELIX_T, CALOR_D, CALOR_T, FAR, CUA, TAPA = [[] for _ in range(9)]
q = lambda x, y, z: (x, y, z)


def mats():
    K.mats()
    def simple(nom, a, b_, rug, esc=6, gruix=.0006, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    # la pintura de la Kessel (guarda.py), més vermella: aquesta l'han cuidada
    g = G('kessel'); n = g.soroll(4, 6); reg = g.rampa(g.soroll(9, 5, .55, (6, 6, .3)), .52, .72); col = g.mes(g.rampa(n, .3, .7), '#7a1d15', '#98291c'); col = g.mes(g.rampa(g.soroll(2.4, 6, .7), .56, .75, 0., .6), col, '#8f4530')
    col = g.mes(g.op('MULTIPLY', reg, .45), col, '#2a1a15'); M['kessel'] = g.fi(col, .34, g.soroll(28, 4), .0005, metall=.1, gasta='#8a8680', quantgasta=1., pols=.3, brut=.6)
    # la carcassa de les hèlixs: crema, amb la vora de baix fumada
    g = G('carcassa'); n = g.soroll(5, 6); y = g.xyz()[2]; col = g.mes(g.rampa(n, .3, .7), '#a99d7f', '#c4b796'); col = g.mes(g.op('MULTIPLY', g.rampa(g.op('ADD', y, g.op('MULTIPLY', g.soroll(11, 5), .10)), .40, .29), .7), col, '#3a3028')
    M['carcassa'] = g.fi(col, .42, g.soroll(26, 4), .0008, gasta='#5a3a28', quantgasta=1., pols=.45, brut=.6)
    simple('acer', '#5f6366', '#85898c', .34, 9, metall=.75, gasta='#a5a8aa', quantgasta=.7, pols=.2, brut=.6); simple('cromat', '#8a8d8f', '#b9bbbb', .24, 10, metall=.6, gasta='#6a3f2a', quantgasta=.8, pols=.2, brut=.5)
    simple('fosc', '#1c1d1f', '#2d2e30', .5, 10, metall=.3, gasta='#6d6a66', quantgasta=.7, pols=.3, brut=.4); simple('goma', '#1b1a19', '#2b2927', .85, 14, pols=.5); simple('cuir', '#4a2d1d', '#6b452d', .5, 14, .0012, gasta='#9a7650', quantgasta=.9, pols=.2, brut=.6)
    simple('coure', '#6d3d28', '#9a5e3c', .34, 9, metall=.7, gasta='#c08a5c', quantgasta=.6, pols=.2, brut=.6); simple('cremat', '#3d3330', '#6a4a52', .4, 7, metall=.7, pols=.2); simple('llauto', '#7d5f2a', '#ad873f', .32, 9, metall=.7, pols=.2, brut=.7)
    simple('lletra', '#d3cab2', '#e2dac4', .5, 14, gasta='#6b1c15', quantgasta=.9, pols=.2, brut=.3); simple('groc', '#a8822a', '#c29a3a', .5, 9, gasta='#4a4440', quantgasta=1., pols=.3, brut=.6)
    g = G('esfera'); M['esfera'] = g.fi(g.mes(g.rampa(g.soroll(20), .3, .7), '#d9d2bb', '#cbc2a6'), .3, pols=.1, brut=.2)
    for n_, c, f in (('calor', '#ff9a4a', 5), ('far', '#ffe9c4', 5), ('cua', '#ff3a20', 6)):      # (només per a les imatges de control)
        m = bpy.data.materials.new(n_); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = p.inputs['Emission Color'].default_value = C.lin(c); p.inputs['Emission Strength'].default_value = f; M[n_] = m


def buc(sec, mat, on, e=2.6, n=36, passos=6):
    """Un cos estirat. A cada secció: (z, mitja amplada a dalt, a baix, y de dalt, y de baix)."""
    Q = []
    for i in range(len(sec) - 1):
        a, b_, c, d = sec[max(0, i - 1)], sec[i], sec[i + 1], sec[min(len(sec) - 1, i + 2)]
        for k in range(passos): t = k / passos; Q.append([.5 * (2 * u + (v - o) * t + (2 * o - 5 * u + 4 * v - w) * t * t + (3 * u - o - 3 * v + w) * t ** 3) for o, u, v, w in zip(a, b_, c, d)])
    Q.append(list(sec[-1])); bm = bmesh.new(); an = []
    for z, wt, wb, yt, yb in Q:
        r = []
        for k in range(n):
            t = k / n * math.tau; c, s = math.cos(t), math.sin(t); sx = math.copysign(abs(c) ** (2 / e), c); sy = math.copysign(abs(s) ** (2 / e), s); w = wb + (wt - wb) * (sy + 1) / 2; r.append(bm.verts.new(P(max(.002, w) * sx, (yt + yb) / 2 + (yt - yb) / 2 * sy, z)))
        an.append(r)
    for a, b_ in zip(an, an[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b_[(k + 1) % n], b_[k]))
    bm.faces.new(an[0]); bm.faces.new(an[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return C.obj('buc', bm, mat, True, on)


def corba(p, r, mat, on, n=10, m=7):
    """Un tub que passa pels punts, sense colzes."""
    p = [Vector(x) for x in p]; Q = []
    for i in range(len(p) - 1):
        a, b_, c, d = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for k in range(m): t = k / m; Q.append(.5 * (2 * b_ + (c - a) * t + (2 * a - 5 * b_ + 4 * c - d) * t * t + (3 * b_ - a - 3 * c + d) * t ** 3))
    return tub([tuple(x) for x in Q + [p[-1]]], r, mat, on, .001, n)


def cercle(c, R, r, mat, on, eix='y', n=48, m=8):
    bm = bmesh.new(); f = []
    for k in range(n):
        a = k * math.tau / n; u = Vector((math.cos(a), 0, math.sin(a))) if eix == 'y' else Vector((0, math.cos(a), math.sin(a))) if eix == 'x' else Vector((math.cos(a), math.sin(a), 0)); e = Vector((0, 1, 0)) if eix == 'y' else Vector((1, 0, 0)) if eix == 'x' else Vector((0, 0, 1))
        f.append([bm.verts.new(P(*(Vector(c) + u * (R + r * math.cos(t)) + e * r * math.sin(t)))) for t in [j * math.tau / m for j in range(m)]])
    for k in range(n):
        for j in range(m): bm.faces.new((f[k][j], f[k][(j + 1) % m], f[(k + 1) % n][(j + 1) % m], f[(k + 1) % n][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return C.obj('cercle', bm, mat, True, on)


def molla(a, c, R, r, voltes, mat, on):
    a, c = Vector(a), Vector(c); d = (c - a); L = d.length; d.normalize(); u = d.cross(Vector((1, 0, 0))).normalized(); v = d.cross(u); n = int(voltes * 12)
    tub([tuple(a + d * L * k / n + (u * math.cos(k * math.tau / 12) + v * math.sin(k * math.tau / 12)) * R) for k in range(n + 1)], r, mat, on, .001, 5)


def rebla(p, eix, on, r=.007, mat='acer'): torn(*p, [(r, -.002), (r, .003), (r * .6, .006), (0, .006)], mat, 6, eix, on)


def lletres(t, mida, c, s, sobre, on, mat='lletra', espai=1.06):
    """Unes lletres pintades al costat (s: 1, l'esquerre; -1, el dret), enganxades a la forma de `sobre`."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = mida; cu.align_x = cu.align_y = 'CENTER'; cu.resolution_u = 4; cu.space_character = espai; cu.fill_mode = 'FRONT'
    o = bpy.data.objects.new('t', cu); C.S.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()); bpy.data.objects.remove(o)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .02], cuts=3); bmesh.ops.triangulate(bm, faces=bm.faces[:]); arbre = BVHTree.FromObject(sobre, bpy.context.evaluated_depsgraph_get()); fora = P(s, 0, 0)
    for v in bm.verts:
        z, y = c[2] - s * v.co.x, c[1] + v.co.y; h = arbre.ray_cast(P(s * 1., y, z), -fora); assert h[0] is not None, (t, y, z); v.co = h[0] + fora * .0012
    bm.normal_update()
    if sum(f.normal.dot(fora) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return C.obj('lletres', bm, mat, on=on)


def helix(z, R, on, pales, calor):
    """La carcassa (on), les pales (pales) i l'anell que crema a sota (calor)."""
    y = EIX_Y; torn(0, 0, z, [(R - .004, y - .02), (R, y - .085), (R + .012, y - .104), (R + .034, y - .100), (R + .056, y - .045), (R + .058, y + .015), (R + .044, y + .058), (R + .016, y + .080), (R - .004, y + .072), (R - .004, y - .02)], 'carcassa', 60, None, on, False)
    cercle((0, y - .015, z), R + .058, .008, 'fosc', on, n=60); cercle((0, y + .078, z), R + .012, .0055, 'acer', on, n=60)
    for k in range(18): a = k * math.tau / 18 + .1; torn((R + .0545) * math.cos(a), y + .036, z + (R + .0545) * math.sin(a), [(.0085, -.004), (.0085, .002), (.005, .005), (0, .005)], 'acer', 6, (math.cos(a), .45, math.sin(a)), on)
    # la reixa de dalt i els braços que aguanten l'eix
    for k in range(5): a = k * math.tau / 5 + math.pi / 10; corba([(.05 * math.cos(a), y + .050, z + .05 * math.sin(a)), (.5 * R * math.cos(a + .10), y + .082, z + .5 * R * math.sin(a + .10)), ((R + .004) * math.cos(a), y + .074, z + (R + .004) * math.sin(a))], .0085, 'acer', on, 7, 5)
    for r in (.36, .58, .80): cercle((0, y + .084 - .010 * abs(r - .55), z), R * r, .0032, 'acer', on, n=44, m=5)
    torn(0, y + .038, z, [(.062, 0), (.062, .022), (.050, .034), (.024, .046), (.022, .054), (0, .056)], 'fosc', 26, None, on); torn(0, y + .094, z, [(.017, 0), (.017, .006), (0, .008)], 'llauto', 6, None, on)
    # les pales, torçades, i el con
    torn(0, y - .055, z, [(0, -.03), (.030, -.022), (.052, 0), (.056, .03), (.056, .085), (.045, .092), (0, .092)], 'acer', 26, None, pales)
    for k in range(7):
        a = k * math.tau / 7
        def pala(s, t, a=a): r = .045 + (R - .058) * t; g = .95 - .55 * t; w = (.040 + .058 * math.sin(math.pi * (.18 + .62 * t))) * (s - .5); e = a + .22 * t * t; return r * math.cos(e) - w * math.cos(g) * math.sin(e), y - .012 + w * math.sin(g) + .010 * (1 - (2 * s - 1) ** 2), z + r * math.sin(e) + w * math.cos(g) * math.cos(e)
        tela(pala, 5, 8, 'fosc', .004, pales)
    cercle((0, y - .088, z), R - .010, .0085, 'calor', calor, n=56, m=8)


def bastidor():
    on = COS
    for s in (-1, 1):
        corba([q(s * .040, .85, .50), q(s * .095, .775, .34), q(s * .115, .755, .10), q(s * .115, .755, -.18), q(s * .125, .73, -.46), q(s * .19, .62, -.60), q(s * .30, .455, -.60)], .0175, 'kessel', on)             # el tub de dalt
        corba([q(s * .040, .78, .50), q(s * .10, .60, .43), q(s * .125, .41, .30), q(s * .125, .345, .08), q(s * .125, .345, -.20), q(s * .19, .37, -.42), q(s * .315, .395, -.53)], .0175, 'kessel', on)            # el de baix
        tub([q(s * .118, .74, -.40), q(s * .127, .35, -.24)], .013, 'kessel', on, n=10); tub([q(s * .20, .60, -.605), q(s * .17, .37, -.38)], .011, 'kessel', on, n=8)
        for z, y in ((.10, .755), (-.24, .755)): torn(s * .100, y, z, [(.022, 0), (.022, .032), (0, .034)], 'acer', 12, (s, 0, 0), on)
        # l'amortidor del darrere, i l'agafador de la carcassa
        a, c = q(s * .150, .72, -.50), q(s * .235, .455, -.70); tub([a, c], .009, 'cromat', on, n=8); molla(Vector(a).lerp(Vector(c), .12), Vector(a).lerp(Vector(c), .78), .021, .0048, 7, 'acer', on); torn(*a, [(.020, -.012), (.020, .012), (0, .013)], 'fosc', 12, (s, 0, 0), on)
        b(s * .315, .425, -.575, .055, .035, .10, 'acer', .006, .35 * s, on=on); rebla((s * .315, .462, -.555), None, on); rebla((s * .315, .462, -.60), None, on)
        # l'estrep, i les palanques
        torn(s * .125, .335, .045, [(.014, 0), (.014, .13), (.016, .13), (.016, .135), (0, .137)], 'acer', 10, (s, 0, 0), on); b(s * .210, .345, .045, .105, .012, .070, 'goma', .004, on=on)
        for k in range(4): b(s * (.172 + k * .025), .356, .045, .007, .005, .066, 'goma', 0, on=on)
        corba([q(s * .150, .345, .04), q(s * .175, .34, .13), q(s * .195, .365, .19)], .006, 'cromat', on, 7); torn(s * .180, .367, .192, [(.009, 0), (.009, .05), (0, .052)], 'goma', 10, (s, 0, 0), on)
    torn(0, .765, .507, [(.034, 0), (.034, .012), (.029, .014), (.029, .125), (.034, .127), (.034, .140), (0, .141)], 'kessel', 18, (0, 1, -.27), on)          # el tub de la direcció
    for z in (-.10, -.34): tub([q(-.115, .755, z), q(.115, .755, z)], .010, 'kessel', on, n=8)


def motor():
    on = COS; buc([(-.215, .060, .055, .50, .385), (-.18, .092, .085, .545, .355), (-.02, .100, .092, .535, .345), (.13, .095, .088, .505, .345), (.185, .055, .050, .465, .37)], 'fosc', on, 4., 32, 4)      # el càrter
    for s in (-1, 1):
        torn(s * .090, .445, .045, [(.088, 0), (.088, .018), (.078, .032), (.050, .038), (.030, .048), (0, .050)], 'acer', 30, (s, 0, 0), on)
        for k in range(8): a = k * math.tau / 8; rebla((s * .121, .445 + math.sin(a) * .073, .045 + math.cos(a) * .073), (s, 0, 0), on, .006)
        torn(s * .088, .445, -.120, [(.062, 0), (.062, .016), (.052, .026), (.024, .030), (0, .030)], 'acer' if s > 0 else 'llauto', 26, (s, 0, 0), on)
    lletres('KESSEL', .026, (0, .4455, .045), 1, _tapa(on), on, 'fosc')
    # els dos cilindres en V, amb les aletes
    for a, z in ((.38, .085), (-.42, -.085)):
        d = Vector((0, math.cos(a), math.sin(a))); o = Vector((0, .515, z)); torn(*o, [(.050, 0), (.050, .185), (0, .185)], 'fosc', 22, tuple(d), on)
        for k in range(8): p = o + d * (.022 + k * .0195); r = .074 - .0022 * abs(k - 3); torn(*p, [(.048, 0), (r, .001), (r, .0062), (.048, .0072)], 'acer', 26, tuple(d), on, False)
        p = o + d * .180; torn(*p, [(.068, 0), (.070, .012), (.060, .030), (.038, .038), (0, .040)], 'acer', 26, tuple(d), on)
        for s in (-1, 1): torn(s * .036, p.y + d.y * .024, p.z + d.z * .024, [(.013, 0), (.013, .012), (0, .013)], 'llauto', 6, tuple(d), on)
        corba([tuple(p + d * .035), tuple(p + d * .055 + Vector((.05, 0, 0))), q(.105, .60, z * .3), q(.100, .50, 0)], .0042, 'goma', on, 6)      # el cable de la bugia
    # el carburador i el filtre, entre els cilindres, a la dreta
    torn(-.045, .625, 0, [(.026, 0), (.026, .045), (.034, .047), (.034, .055), (.052, .060), (.056, .070), (.056, .098), (.048, .106), (0, .108)], 'cromat', 26, (-1, 0, 0), on); cercle((-.128, .625, 0), .0565, .003, 'fosc', on, 'x', 30, 5)
    # els tubs d'escapament: surten de davant, passen per sota i acaben enlaire al darrere
    for s, z0 in ((1, .165), (-1, .150)):
        p = [q(s * .045, .655, z0), q(s * .115, .625, z0 + .085), q(s * .180, .50, z0 + .070), q(s * .205, .425, .02), q(s * .215, .425, -.20), q(s * .235, .505, -.50), q(s * .245, .600, -.86), q(s * .245, .640, -1.12)]; corba(p, .0245, 'coure', on, 14, 8)
        torn(s * .045, .655, z0, [(.034, -.006), (.034, .010), (.027, .012)], 'acer', 16, (s * .6, -.2, .75), on, False)
        torn(s * .2445, .637, -1.09, [(.029, 0), (.034, .012), (.036, .16), (.043, .19), (.043, .194), (.034, .194), (.030, .15), (.030, .02), (0, .018)], 'cromat', 24, (0, .12, -1), on)
        cinta = Vector(p[4]).lerp(Vector(p[5]), .1), Vector(p[4]).lerp(Vector(p[5]), .8)
        for k in range(9): c = cinta[0].lerp(cinta[1], k / 8); c.y -= .012 * math.sin(math.pi * k / 8); torn(*c, [(.0245, -.010), (.0290, -.009), (.0290, .009), (.0245, .010)], 'cremat', 14, (s * .05, .25, -1), on, False)      # l'escalfor, embenada
    # la bateria i les eines, sota el seient
    b(0, .565, -.335, .165, .165, .13, 'fosc', .012, on=on)
    for s in (-1, 1): b(s * .085, .60, -.335, .006, .095, .085, 'llauto', .002, on=on); torn(s * .045, .73, -.335, [(.011, 0), (.011, .014), (0, .015)], 'llauto', 10, None, on)


def _tapa(on):      # la tapa del cigonyal de l'esquerra (la darrera peça gran del costat bo)
    return next(o for o in reversed(on) if o.name.startswith('t') and max(v.co.x for v in o.data.vertices) > .139 and len(o.data.vertices) > 100 and min(v.co.x for v in o.data.vertices) > .08)


def diposit_seient():
    on = COS; dip = buc([(-.115, .050, .060, .895, .790), (-.06, .092, .092, .925, .775), (.08, .138, .138, .962, .765), (.24, .152, .146, .980, .765), (.37, .125, .122, .958, .775), (.455, .070, .072, .910, .795), (.480, .030, .030, .880, .820)], 'kessel', on, 2.5, 44, 8)
    for s in (-1, 1): lletres('KESSEL', .064, (0, .884, .245), s, dip, on)
    arbre = BVHTree.FromObject(dip, bpy.context.evaluated_depsgraph_get()); dalt = lambda z: arbre.ray_cast(P(0, 1.5, z), P(0, -1, 0))[0].z
    def cinta(s, t): z = -.10 + .545 * t; return (s - .5) * .030, dalt(z) + .0022, z      # una tira d'acer per dalt, de cap a cap
    tela(cinta, 2, 26, 'cromat', .002, on); torn(0, dalt(.20) - .004, .20, [(.044, 0), (.044, .010), (.038, .012), (.036, .024), (.030, .029), (0, .030)], 'cromat', 28, None, on)
    for k in range(10): a = k * math.tau / 10; b(math.cos(a) * .037, dalt(.20) + .010, .20 + math.sin(a) * .037, .005, .012, .005, 'cromat', 0, -a, on=on)
    for s in (-1, 1):      # on van els genolls: dues peces de goma
        def genoll(u, t, s=s):
            a = (u - .5) * 2; z = -.055 + .135 * t; y = .835 + a * .040 * math.sqrt(max(.02, 1 - (2 * t - 1) ** 4)); h = arbre.ray_cast(P(s, y, z), P(-s, 0, 0))[0]; return h.x + s * (.002 + .008 * (1 - a * a) ** .5), y, z
        tela(genoll, 8, 12, 'goma', .003, on)
    # el seient: cuir, en rotlles cosits
    def y_seient(z): return .868 + .055 * max(0, (-z - .42) / .42) ** 1.5 + .012 * max(0, (z + .22) / .14) ** 2
    def ample(z): t = (z + .86) / .78; return .148 - .062 * max(0, (t - .55) / .45) ** 1.6 - .045 * max(0, (.16 - t) / .16) ** 2
    def seient(u, t):
        z = -.86 + .78 * t; a = (u - .5) * 2; w = ample(z); r = abs(math.sin(t * math.pi * 11)) ** .5; vora = max(0, 1 - ((2 * t - 1) ** 12)); return w * math.sin(a * 1.45) / math.sin(1.45), y_seient(z) - .068 * max(0, 1 - t / .045) ** 1.7 - .085 * abs(a) ** 3 * min(1, t / .045) - .02 * (1 - vora) + .010 * r * (1 - a ** 4), z
    tela(seient, 16, 77, 'cuir', -.030, on)
    for s in (-1, 1): corba([q(s * ample(z) * 1.0, y_seient(z) - .088, z) for z in (-.85, -.70, -.5, -.3, -.10)], .0065, 'cuir', on, 7, 6)
    buc([(-.875, .060, .070, .845, .800), (-.80, .120, .110, .835, .775), (-.45, .125, .110, .79, .745), (-.10, .070, .070, .80, .755)], 'kessel', on, 3., 28, 5)      # la base
    # la cua: l'agafador i el llum
    corba([q(-.105, .815, -.74), q(-.12, .845, -.93), q(-.07, .885, -1.03), q(0, .893, -1.045), q(.07, .885, -1.03), q(.12, .845, -.93), q(.105, .815, -.74)], .0095, 'cromat', on, 8)
    torn(0, .815, -.865, [(.036, 0), (.040, .006), (.042, .040), (.038, .046), (.032, .046)], 'cromat', 24, (0, .1, -1), on); torn(0, .8195, -.910, [(.033, 0), (.030, .010), (.016, .017), (0, .018)], 'cua', 20, (0, .1, -1), CUA)
    # l'alforja, al costat dret, i una manta enrotllada al darrere del seient
    x = -.205; b(x, .585, -.415, .085, .170, .235, 'cuir', .020, on=on, sacs=.004); b(x - .010, .690, -.415, .092, .075, .245, 'cuir', .018, on=on, sacs=.004)
    for z in (-.485, -.345): b(x - .057, .600, z, .006, .125, .022, 'cuir', .002, on=on); b(x - .061, .655, z, .006, .026, .030, 'llauto', .002, on=on)
    tub([q(x + .02, .760, -.47), q(-.115, .765, -.47)], .008, 'cuir', on, n=8); tub([q(x + .02, .760, -.36), q(-.115, .765, -.36)], .008, 'cuir', on, n=8)


def direccio():
    on = DIRECCIO
    for s in (-1, 1):      # la forquilla: dues barres amb molla, fins a la carcassa del davant
        a, c = Vector(q(s * .070, .985, .425)), Vector(q(s * .175, .455, .78)); tub([tuple(a), tuple(a.lerp(c, .55))], .0165, 'cromat', on, n=14); tub([tuple(a.lerp(c, .52)), tuple(c)], .0215, 'fosc', on, n=14); molla(a.lerp(c, .24), a.lerp(c, .53), .0235, .0046, 7, 'acer', on)
        torn(*a.lerp(c, .52), [(.026, -.008), (.026, .010), (.021, .012)], 'cromat', 16, tuple(c - a), on, False); b(s * .185, .425, .795, .060, .038, .085, 'acer', .006, -.25 * s, on=on)
        for z in (.775, .820): rebla((s * .185, .465, z), None, on)
        tub([tuple(c), q(s * .235, .445, .90), q(s * .285, .440, .96)], .012, 'acer', on, .03, 8)
    for t, w in ((.045, .076), (.20, .090)):      # les dues platines
        z, y = .425 + .355 * t, .985 - .53 * t; b(0, y - .012, z - .012, w * 2.35, .026, .062, 'acer', .008, on=on)
        for s in (-1, 1): rebla((s * w * .55, y + .014, z - .012), None, on, .009)
    # el manillar, amb els punys, les manetes i els cables
    corba([q(-.375, 1.045, .235), q(-.27, 1.060, .325), q(-.13, 1.075, .405), q(-.05, 1.028, .432), q(.05, 1.028, .432), q(.13, 1.075, .405), q(.27, 1.060, .325), q(.375, 1.045, .235)], .0125, 'cromat', on, 12, 7)
    for s in (-1, 1):
        b(s * .040, .985, .432, .026, .058, .034, 'acer', .005, on=on); a, c = Vector(q(s * .285, 1.0585, .313)), Vector(q(s * .392, 1.0425, .218)); d = c - a; L = d.length; torn(*a, [(.024, -.004), (.024, .004), (.0185, .006)] + [(.0185 + .0015 * (k % 2), .010 + k * (L - .02) / 14) for k in range(15)] + [(.023, L - .006), (.023, L), (0, L + .003)], 'goma', 18, tuple(d), on)
        b(s * .262, 1.040, .335, .034, .036, .040, 'fosc', .008, -.7 * s, on=on); corba([q(s * .262, 1.052, .352), q(s * .315, 1.040, .345), q(s * .385, 1.025, .275)], .0055, 'cromat', on, 7); torn(s * .387, 1.0245, .273, [(.0085, -.006), (.0085, .006), (0, .008)], 'cromat', 10, tuple(d), on)
        corba([q(s * .250, 1.045, .345), q(s * .19, 1.02, .47), q(s * .085, .93, .52), q(s * .075, .80, .54)], .0045, 'goma', on, 6)
        corba([q(s * .235, 1.075, .345), q(s * .27, 1.165, .325), q(s * .315, 1.205, .315)], .0045, 'cromat', on, 6); torn(s * .335, 1.215, .305, [(.036, 0), (.040, .006), (.040, .012), (.022, .020), (0, .021)], 'fosc', 22, (0, .05, 1), on); torn(s * .335, 1.215, .3045, [(.036, 0), (0, .001)], 'cromat', 22, (0, -.05, -1), on)      # els miralls
    # el far, dins d'un bol de cromat, amb visera i reixeta
    z0 = .545; y0 = .900; torn(0, y0, z0, [(0, 0), (.040, .004), (.072, .030), (.092, .072), (.098, .105), (.106, .108), (.106, .124), (.097, .128), (.090, .126), (.090, .112), (0, .108)], 'cromat', 40, (0, -.04, 1), on); torn(0, y0 - .0045, z0 + .112, [(.089, 0), (.080, .010), (.050, .019), (0, .023)], 'far', 32, (0, -.04, 1), FAR)
    def visera(u, t): a = math.pi * (.18 + .64 * u); r = .108; return math.cos(a) * r, y0 - .004 + math.sin(a) * r, z0 + .095 + .085 * t * math.sin(math.pi * (.1 + .8 * u))
    tela(visera, 18, 4, 'cromat', .003, on)
    for s in (-1, 1): torn(s * .098, y0, z0 + .06, [(.013, 0), (.013, .016), (0, .017)], 'acer', 6, (s, 0, 0), on); tub([q(s * .110, y0, z0 + .06), q(s * .088, y0 - .01, z0 - .05)], .009, 'fosc', on, n=8)
    for k in (-1, 0, 1): x = k * .040; h = math.sqrt(.098 ** 2 - x * x); corba([q(x, y0 - .005 - h, z0 + .124), q(x, y0 - .005, z0 + .143), q(x, y0 - .005 + h, z0 + .124)], .0028, 'cromat', on, 5, 5)
    # els dos rellotges
    for s, r in ((1, .034), (-1, .028)):
        c, n = q(s * .040, 1.062, .462), (0, .80, -.60); torn(*c, [(0, -.034), (r * .8, -.030), (r, -.010), (r, .004), (r - .004, .006)], 'cromat', 26, n, on); torn(*c, [(r - .003, .002), (0, .0025)], 'esfera', 26, n, on)
        e = Vector(n).normalized(); u = Vector((1, 0, 0)); v = u.cross(e) * -1; o = Vector(c) + e * .0045; tub([tuple(o), tuple(o + (u * -.5 + v * .6).normalized() * r * .72)], .0012, 'vermell', on, n=5)
        for k in range(9): a = math.pi * (-.2 + 1.4 * k / 8); p = o + (u * math.cos(a) + v * math.sin(a)) * r * .76; tub([tuple(p), tuple(p + (u * math.cos(a) + v * math.sin(a)) * r * .12)], .0009, 'fosc', on, n=4)


def prima(objs, k):
    """Al joc, la meitat de cares: les peces amb moltes (els tubs i els torns) es redueixen sense que es noti."""
    for o in objs:
        if len(o.data.polygons) < 500: continue
        S = bpy.context; S.view_layer.objects.active = o; m = o.modifiers.new('prim', 'DECIMATE'); m.ratio = k; m.use_collapse_triangulate = True; S.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)


def main():
    mats(); bastidor(); motor(); diposit_seient(); direccio(); helix(DAR, RT, COS, HELIX_T, CALOR_T); helix(DAV, RD, DIRECCIO, HELIX_D, CALOR_D)
    pla((-20, BAIX - .16, 20), (20, BAIX - .16, 20), (20, BAIX - .16, -20), (-20, BAIX - .16, -20), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    if '--render' in Z.ARGS: Z.imatges({'davant': ((1.75, 1.15, 2.35), (0, .60, .0), 38), 'darrere': ((-1.85, 1.35, -2.2), (0, .58, -.05), 38), 'costat': ((2.9, .85, 0), (0, .62, 0), 34), 'motor': ((1.15, .85, .75), (0, .60, 0), 32), 'iri': ((.35, 1.75, -1.15), (0, .95, .45), 48)}); return
    prima(COS, .45); prima(DIRECCIO, .45)
    Z.cou('moto', {'moto': ([Z.ajunta({'cos': COS, 'direccio': DIRECCIO, 'helix_d': HELIX_D, 'helix_t': HELIX_T})], 2048, None)}, mats, [C.uneix(o, n) for o, n in ((CALOR_D, 'calor_d'), (CALOR_T, 'calor_t'), (FAR, 'far'), (CUA, 'cua'))], marge=.0012)


main()
