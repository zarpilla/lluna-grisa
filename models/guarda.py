"""
La Guarda 3 de la Kessel, amb l'acabat de Lluna Grisa: la guarda de Vesper (vesper/models/blender/guarda.py) feta de debò, per veure-la de prop
quan es pilota (src/gris/vol.ts). Un dron sense cabina: el nucli rodó de planxa pintada amb l'ull al davant, quatre braços en X cap enrere amb
els motors, i a sota el dipòsit de la recollida i l'acoblament de la mànega, en lloc dels canons. Al costat dret, l'escotilla de la cambra de
bombes (la de la part 3) i, a banda i banda, la placa amb la matrícula (node «numero»: les guardes de l'hangar hi posen la seva). La porta de
l'escotilla és un node a part, «escotilla», amb l'origen a la frontissa: l'hangar de la part 5 l'obre girant-la sobre l'eix (0,158, 0,987, 0).

    blender -b -P models/guarda.py -- --render carpeta [--rapid] [--nomes vista]     imatges de control, amb els materials sense coure
    blender -b -P models/guarda.py [-- --rapid]                                          public/models/guarda.glb, amb les textures a dins
    blender -b -P models/guarda.py -- --exporta                                          només exporta, amb les textures ja cuites (models/cache/guarda)

Mida, origen i orientació, les de la de Vesper (la fan servir negada.ts, presa/sales.ts, terminal/sales.ts i vol.ts tal com és): coordenades de
three (P), el morro (l'ull) cap a -z, y amunt, i de -2,8 a 3,3 d'alt. Surt com un glb normal (materials PBR amb les textures cuites a dins), perquè
qualsevol GLTFLoader la carregui sense res més. Les flames dels motors es diuen «flama…» (les amaguen quan és aturada), i la matrícula, «numero».
"""
import math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import textos
from cuina import G, M, P, S, torn, tub, b
from textos import text as txt

COS, BRILLA, NUMERO, PORTA = [], [], [], []     # el que es cou (tot en una sola malla), el que no (llums, vidre i flames, amb material propi) i la matrícula
MATRICULA = 'G3-0417'               # la de la Guarda 3; a l'hangar de la terminal, les altres amaguen el node «numero» i hi posen la seva


def mats():
    def simple(nom, a, b_, rug, esc=6, gruix=.0006, **k): g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), gruix, **k)
    # la pintura de la Kessel: granat fosc, pelada a les vores, amb regalims de brutícia cap avall
    g = G('kessel'); n = g.soroll(3, 6); reg = g.rampa(g.soroll(7, 5, .55, (6, 6, .3)), .5, .72)
    col = g.mes(g.rampa(n, .3, .7), '#451713', '#5e221b'); col = g.mes(g.rampa(g.soroll(1.6, 6, .7), .55, .75, 0., .7), col, '#6e3524')      # taques on el sol l'ha cremat
    col = g.mes(g.op('MULTIPLY', reg, .7), col, '#231c18')                                                                                  # els regalims, cap avall
    M['kessel'] = g.fi(col, .5, g.soroll(28, 4), .0008, metall=.15, gasta='#6d6a66', quantgasta=1., pols=.35, brut=.65)
    simple('acer', '#4e5256', '#6a6e72', .42, 8, metall=.7, gasta='#8c8f91', quantgasta=.8, pols=.25, brut=.6)
    simple('galva', '#62666a', '#7d8184', .55, 5, metall=.55, gasta='#4a3426', quantgasta=.5, pols=.4, brut=.6)
    simple('fosc', '#1a1b1d', '#2a2b2e', .6, 10, metall=.3, pols=.25, brut=.4)
    simple('goma', '#161616', '#232221', .85, 14, pols=.4)
    simple('groc', '#a8822a', '#c29a3a', .5, 9, gasta='#4a4440', quantgasta=1., pols=.3, brut=.6)
    simple('blanc', '#cfcabd', '#e0dbcf', .55, 12, gasta='#4a1915', quantgasta=.9, pols=.3, brut=.4)
    # el que no es cou: brilla (l'ull, els llums, les flames) o és vidre
    def llum(nom, c, f=8.):
        m = bpy.data.materials.new(nom); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = C.lin(c)
        p.inputs['Emission Color'].default_value = C.lin(c); p.inputs['Emission Strength'].default_value = f; p.inputs['Roughness'].default_value = .3; M[nom] = m
    llum('ull', '#ff2a14', 12); llum('llum_r', '#ff3020', 6); llum('llum_v', '#30ff70', 6); llum('llum_b', '#fff2dc', 4); llum('flama', '#ff8a3c', 3.5)
    n = bpy.data.materials.new('numero'); n.use_nodes = True; p = n.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = C.lin('#d8d3c6'); p.inputs['Roughness'].default_value = .6; M['numero'] = n
    v = bpy.data.materials.new('vidre'); v.use_nodes = True; p = v.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = C.lin('#140c0c'); p.inputs['Roughness'].default_value = .04; p.inputs['Metallic'].default_value = .2; M['vidre'] = v


def biga(a, c, w, h, mat, up=(0, 1, 0), bisell=.025, on=None, tapa=(1., 1.)):
    """Una barra de secció rectangular (w d'ample, h de gruix) d'a a c (coordenades de three); `up`, cap on mira el gruix. `tapa`: com s'aprima (a, c)."""
    A, B_ = P(*a), P(*c); x = (B_ - A); L = x.length; x.normalize(); u = P(*up); z = (u - x * u.dot(x)).normalized(); y = z.cross(x)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = tapa[0] if v.co.x < 0 else tapa[1]; v.co = Vector((v.co.x * L, v.co.y * w * k, v.co.z * h * k))
    if bisell: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisell, .3 * min(w, h) * min(tapa)), segments=2, profile=.6, affect='EDGES')
    R = Matrix((x, y, z)).transposed().to_4x4(); bm.transform(Matrix.Translation((A + B_) / 2) @ R)
    return C.obj('biga', bm, mat, on=COS if on is None else on)


def bola(c, r, mat, on, n=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=r); bm.transform(Matrix.Translation(P(*c))); return C.obj('bola', bm, mat, True, on)


def text(t, mida, c, normal, mat, on=None, gruix=.006):
    """Unes lletres pintades (amb una mica de gruix) en una cara plana: c, el centre; normal, cap on mira la cara (a x positiu o negatiu)."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = mida; cu.extrude = gruix; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = bpy.data.objects.new('t', cu); S.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
    s = 1 if normal > 0 else -1; R = Matrix(((0, 0, s), (s, 0, 0), (0, 1, 0))).to_4x4()      # (lletra x → al llarg, lletra y → amunt, lletra z → enfora)
    assert R.determinant() > 0; loc = textos.punts(bm); bm.transform(Matrix.Translation(P(*c)) @ R); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return textos.marca(C.obj('text', bm, mat, on=COS if on is None else on), t, mida, 1, loc)


# ─── La guarda ─────────────────────────────────────────────────────────────────
DAVANT, DARRERE = (0, 0, -1), (0, 0, 1)


def nucli():
    # el cos: de revolució, del cul (z = 2,05) a la boca de l'ull (z = -1,62); amb les soldadures i els reblons de les planxes
    perfil = [(0, -2.05), (.42, -2.02), (.82, -1.92), (1.18, -1.72), (1.48, -1.38), (1.70, -.92), (1.83, -.40), (1.87, .10), (1.84, .55), (1.74, 1.00), (1.56, 1.38), (1.40, 1.58), (1.25, 1.62)]
    torn(0, 0, 0, perfil, 'kessel', 64, DAVANT, COS)
    for h, r in ((-.92, 1.70), (.55, 1.84)):           # les juntes de les planxes, una mica sortides, amb reblons
        torn(0, 0, 0, [(r + .018, h - .05), (r + .032, h - .03), (r + .032, h + .03), (r + .018, h + .05)], 'acer', 64, DAVANT, COS, tapa=False)
        for k in range(36): a = 2 * math.pi * (k + .5) / 36; bola((math.cos(a) * (r + .03), math.sin(a) * (r + .03), -h - .075), .022, 'acer', COS, 8)
    for k in range(8):                                  # les soldadures del llarg
        a = 2 * math.pi * (k + .5) / 8 + .2; pts = [(math.cos(a) * (r + .006), math.sin(a) * (r + .006), -h) for r, h in perfil[2:-1]]; tub(pts, .014, 'kessel', COS, .2, 6)
    # el cul: una tapa de servei amb la reixa de ventilació
    torn(0, 0, 0, [(.62, -2.0), (.66, -2.06), (.62, -2.10), (.0, -2.10)], 'acer', 40, DAVANT, COS)
    for k in range(-3, 4): b(k * .14, -.30, 2.09, .07, .6, .05, 'fosc', .01, on=COS)
    # l'ull: la conca fosca, el diafragma de làmines, l'iris i la pupil·la que fa llum darrere el vidre
    torn(0, 0, 0, [(1.32, 1.56), (1.30, 1.68), (1.16, 1.74), (1.02, 1.66), (.78, 1.52), (0, 1.40)], 'fosc', 64, DAVANT, COS)
    for k in range(12):
        a = 2 * math.pi * k / 12; ca, sa = math.cos(a), math.sin(a); t = (-sa, ca, 0)
        biga((ca * .60 + t[0] * .05, sa * .60 + t[1] * .05, -1.62), (ca * 1.10 - t[0] * .06, sa * 1.10 - t[1] * .06, -1.66), .30, .035, 'acer', DAVANT, .008)
    torn(0, 0, 0, [(.66, 1.55), (.60, 1.72), (.50, 1.80), (.44, 1.80)], 'fosc', 48, DAVANT, COS, tapa=False)
    torn(0, 0, 0, [(.47, 1.76), (.47, 1.86), (.36, 1.92), (.30, 1.92), (.30, 1.85)], 'acer', 48, DAVANT, COS, tapa=False)
    torn(0, 0, 0, [(.31, 1.78), (.26, 1.92), (.12, 2.0), (0, 2.02)], 'ull', 32, DAVANT, BRILLA)
    torn(0, 0, 0, [(.33, 1.86), (.30, 1.96), (.17, 2.05), (0, 2.07)], 'vidre', 32, DAVANT, BRILLA)
    # l'antena, al llom, cap enrere, amb el llum blanc
    torn(0, 1.70, 1.35, [(.12, 0), (.12, .08), (.05, .10), (.035, .10), (.035, 1.35), (.02, 1.35), (.02, 1.5)], 'acer', 12, None, COS)
    bola((0, 3.24, 1.35), .06, 'llum_b', BRILLA, 10)


def bracos():
    for sx in (-1, 1):
        for sy in (-1, 1):
            de, a = (sx * 1.05, sy * .72, .30), (sx * 2.62, sy * 1.78, .62)
            biga(de, a, .34, .24, 'fosc', (0, 0, -1), tapa=(1.15, .8))                                            # el braç, una biga que s'aprima
            biga((sx * 1.15, sy * .80, .55), (sx * 2.55, sy * 1.74, .78), .18, .12, 'acer', (0, 0, -1), .015)        # el tirant de darrere
            # la placa de blindatge al damunt del braç, pintada, amb el número de la guarda a les de dalt
            n = Vector((sx * -.56, sy * .83, 0)).normalized() * sy; n = (n.x, n.y, 0)
            biga((sx * 1.35 + n[0] * .16, sy * .95 + n[1] * .16, .10), (sx * 2.30 + n[0] * .16, sy * 1.60 + n[1] * .16, .55), .62, .05, 'kessel', n, .02)
            tub([(sx * 1.2, sy * .82 + .08 * sy, .12), (sx * 1.9, sy * 1.28 + .12 * sy, .30), (sx * 2.5, sy * 1.70 + .10 * sy, .40)], .035, 'goma', COS, .3, 8)       # la mànega hidràulica
            motor(sx, sy)


def motor(sx, sy):
    x, y, z = sx * 2.92, sy * 1.92, .55
    # la góndola: la boca d'entrada al davant, el cos, la franja groga i la tovera al darrere (cap a +z)
    # (torn sempre tapa el primer anell: els perfils comencen per dins, on la tapa queda amagada darrere el ventilador)
    torn(x, y, z, [(.31, -.38), (.31, -.58), (.34, -.635), (.41, -.62), (.45, -.54), (.46, -.30), (.46, .30), (.42, .45), (.36, .52), (.33, .56)], 'kessel', 40, DARRERE, COS, tapa=False)
    torn(x, y, z, [(.465, -.12), (.47, -.10), (.47, .10), (.465, .12)], 'groc', 40, DARRERE, COS, tapa=False)
    torn(x, y, z, [(.30, .30), (.30, .40), (.28, .56), (.26, .70), (.22, .72), (.20, .60)], 'fosc', 36, DARRERE, COS, tapa=False)
    torn(x, y, z, [(.29, .55), (.30, .62), (.27, .72), (.23, .74)], 'acer', 36, DARRERE, COS, tapa=False)
    torn(x, y, z, [(.305, -.44), (.10, -.44), (.10, -.48), (.07, -.54), (0, -.56)], 'fosc', 28, DARRERE, COS); torn(x, y, z, [(.075, -.50), (.06, -.56), (0, -.58)], 'acer', 16, DARRERE, COS)                    # el ventilador, a dins de la boca
    for k in range(9): a = 2 * math.pi * k / 9; biga((x + math.cos(a) * .08, y + math.sin(a) * .08, z - .47), (x + math.cos(a) * .29, y + math.sin(a) * .29, z - .46), .1, .012, 'acer', (math.sin(a) * .5, -math.cos(a) * .5, .85), .004)
    # el pern on s'articula amb el braç
    torn(x - sx * .40, y - sy * .14, z + .05, [(.15, -.16), (.15, .16)], 'acer', 18, (sx, 0, 0), COS)
    # el llum de navegació, a fora: vermell a l'esquerra (x negativa), verd a la dreta
    bola((x + sx * .47, y, z + .1), .05, 'llum_v' if sx > 0 else 'llum_r', BRILLA, 10)
    # la flama (la té encesa quan vola)
    f = torn(x, y, z, [(.21, .70), (.15, .86), (.06, 1.02), (0, 1.08)], 'flama', 24, DARRERE, BRILLA); f.name = f'flama{sx}{sy}'


def diposit():
    # el dipòsit de la recollida, penjat sota el nucli amb dues cingles, i l'acoblament de la mànega a sota
    c = (0, -2.22, .25); torn(*c, [(0, -1.12), (.26, -1.08), (.42, -.96), (.50, -.75), (.52, -.55), (.52, .55), (.50, .75), (.42, .96), (.26, 1.08), (0, 1.12)], 'galva', 40, DARRERE, COS)
    for h in (-.55, .55):
        torn(c[0], c[1], c[2] + h, [(.535, -.07), (.545, -.05), (.545, .05), (.535, .07)], 'fosc', 40, DARRERE, COS, tapa=False)
        for s in (-1, 1): biga((s * .42, c[1] + .25, c[2] + h), (s * .62, -1.62, c[2] + h * 1.1), .1, .09, 'fosc', (0, 0, 1), .01)
    torn(0, -2.70, .05, [(.16, -.06), (.22, -.06), (.22, .02), (.13, .02), (.13, .10), (.18, .12), (.18, .18), (.0, .18)], 'acer', 24, (0, -1, 0), COS)
    b(0, -2.80, .05, .1, .02, .1, 'groc', .005, on=COS)                    # (la tapa de l'acoblament)
    bola((0, -2.74, .95), .045, 'llum_b', BRILLA, 8)
    # la placa de la matrícula, a banda i banda del dipòsit: «KESSEL S.A.» a dalt (cuit) i la matrícula a sota (node «numero», a part)
    for s in (-1, 1):
        biga((s * .55, -2.22, -.35), (s * .55, -2.22, .75), .40, .03, 'kessel', (s, 0, 0), .01)
        text(txt('kessel'), .075, (s * .568, -2.09, .2), s, 'blanc', gruix=.003); text(MATRICULA, .16, (s * .568, -2.27, .2), s, 'numero', NUMERO)


def escotilla():
    # l'escotilla de la cambra de bombes, al costat dret (x positiva), damunt la planxa del nucli: el marc, la porta amb la roda groga i les frontisses
    z = .25; n = Vector((1, -.16, 0)).normalized(); t = Vector((-n.y, n.x, 0)); o = n * 1.84
    Q = lambda du, dz, off: tuple(o + t * du + n * off + Vector((0, 0, dz)))
    N = tuple(n)
    for dz in (-.47, .47): biga(Q(-.55, dz, .02), Q(.55, dz, .02), .08, .08, 'acer', N, .012)
    for du in (-.55, .55): biga(Q(du, -.47, .02), Q(du, .47, .02), .08, .08, 'acer', N, .012)
    PORTA.append(biga(Q(-.5, 0, .03), Q(.5, 0, .03), .88, .05, 'galva', N, .012))                     # la porta (es cou amb el cos, i se'n separa en exportar)
    PORTA.append(torn(*Q(0, 0, .055), [(.17, 0), (.17, .03), (0, .03)], 'fosc', 20, N, COS))
    PORTA.append(torn(*Q(0, 0, .08), [(.03, 0), (.03, .1)], 'groc', 10, N, COS))
    PORTA.append(torn(*Q(0, 0, .17), [(.21, -.018), (.225, 0), (.21, .018), (.195, 0)], 'groc', 24, N, COS, tapa=False))   # la roda
    for k in range(3): a = math.pi * k / 3; PORTA.append(biga(Q(-.2 * math.sin(a), -.2 * math.cos(a), .17), Q(.2 * math.sin(a), .2 * math.cos(a), .17), .025, .025, 'groc', N, .004))
    global FRONTISSA; FRONTISSA = Q(0, -.53, .04)
    for du in (-.35, .35): torn(*Q(du, -.53, .04), [(.04, 0), (.04, .12)], 'acer', 10, DARRERE, COS)                       # les frontisses
    for s in (-1, 1): biga(Q(.62, s * .2, .01), Q(.62, s * .5, .01), .1, .02, 'groc', N, .005)                            # les marques de perill


def main():
    mats(); nucli(); bracos(); diposit(); escotilla()
    if '--render' in Z.ARGS:
        Z.imatges({'tres-quarts': ((5.8, 2.4, -6.4), (0, -.3, 0), 40), 'darrere': ((-4.2, 3.0, 9.5), (0, 0, 0), 40), 'costat': ((9.0, -.6, .2), (0, -.4, .2), 36), 'ull': ((1.4, .6, -5.4), (0, 0, -1.6), 30), 'placa': ((2.6, -2.5, -1.2), (.5, -2.22, .2), 30)}, sol=3.6)
        return
    cou()


textos.NOMS['cos'] = 'guarda'      # (com s'exporta)


def cou():
    """Una sola malla amb tot el que es cou (color, normal i rugositat), i a l'exportar, un material PBR que les fa servir; la resta, tal com és."""
    out = os.path.join(C.AQUI, 'cache', 'guarda'); os.makedirs(out, exist_ok=True); C.OUT = out
    for o in PORTA: C.aplica(o); o.vertex_groups.new(name='porta').add(list(range(len(o.data.vertices))), 1., 'REPLACE')
    cos = C.uneix(COS, 'cos'); C.desplega([cos], .002)
    mida = 512 if C.RAPID else 2048; C.cycles(16)
    for nom, d, tipus, mode, cs, k in () if '--exporta' in C.ARGS else (('color', mida, 'EMIT', 'color', 'sRGB', {}), ('normal', mida, 'NORMAL', 'surt', 'Non-Color', {'normal_space': 'TANGENT'}), ('rug', mida // 2, 'EMIT', 'rug', 'Non-Color', {})):
        im = C.cuina_([cos], 'g_' + nom, d, tipus, mode, cs, **k); C.desa(im, nom + '.webp', 92)
    # el material que s'exporta: les tres textures, i un pèl de metall
    m = bpy.data.materials.new('guarda'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'bake'
    def tex(nom, cs):
        n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(out, nom + '.webp')); n.image.colorspace_settings.name = cs; t.links.new(uv.outputs[0], n.inputs[0]); return n
    t.links.new(tex('color', 'sRGB').outputs[0], p.inputs['Base Color'])
    sep = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex('rug', 'Non-Color').outputs[0], sep.inputs[0]); t.links.new(sep.outputs['Green'], p.inputs['Roughness'])
    nm = t.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'bake'; t.links.new(tex('normal', 'Non-Color').outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], p.inputs['Normal'])
    p.inputs['Metallic'].default_value = .25
    cos.data.materials.clear(); cos.data.materials.append(m); cos.name = cos.data.name = 'guarda'
    for q in [q for q in cos.data.uv_layers if q.name != 'bake']: cos.data.uv_layers.remove(q)
    # la porta de l'escotilla: fora del cos, amb la mateixa textura, i l'origen a la frontissa
    bpy.ops.object.select_all(action='DESELECT'); cos.select_set(True); bpy.context.view_layer.objects.active = cos
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); cos.vertex_groups.active_index = cos.vertex_groups['porta'].index
    bpy.ops.object.vertex_group_select(); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    porta = [o for o in bpy.context.selected_objects if o is not cos][0]; porta.name = porta.data.name = 'escotilla'
    S.cursor.location = P(*FRONTISSA); bpy.ops.object.select_all(action='DESELECT'); porta.select_set(True); bpy.context.view_layer.objects.active = porta
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); BRILLA.append(porta)
    for o in (cos, porta): o.vertex_groups.clear()
    num = C.uneix(NUMERO, 'numero'); num.name = num.data.name = 'numero'; BRILLA.append(num)
    for o in BRILLA: C.aplica(o)                       # (aplica deixa seleccionat només el que aplica: primer totes, després la selecció)
    bpy.ops.object.select_all(action='DESELECT'); cos.select_set(True)
    for o in BRILLA: o.select_set(True)
    surt = os.path.join(C.AQUI, '..', 'public', 'models', 'guarda.glb')
    bpy.ops.export_scene.gltf(filepath=surt, export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_image_format='WEBP', export_animations=False)
    print('GUARDA cares', len(cos.data.polygons) + sum(len(o.data.polygons) for o in BRILLA), 'mida', os.path.getsize(surt), flush=True)


main()
