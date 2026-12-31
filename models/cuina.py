"""
La cuina de la bomba: la primera habitació amb l'acabat definitiu. Formes simples, materials i llum de debò.

    blender -b -P models/cuina.py -- --render carpeta     una imatge de control des de la càmera del joc (Cycles)
    blender -b -P models/cuina.py                         cuina.glb i les textures (uns minuts de GPU)
    blender -b -P models/cuina.py -- --dibuix             color_d i mobils_d: els colors de la versió dibuixada, sobre el cuina.glb que hi ha
                                                          (abans: node eines/comprimeix.mjs --desfes cuina)

Coordenades: les de lloc.ts, relatives al centre de la casa: u a l'est, y amunt, v al sud (a Blender, x = u, y = -v, z = y).

Com es fa la llum: la càmera del joc és fixa, així que la llum indirecta (cel, rebots i reflexos) es cuina tal com es veu des
d'allà, en dues versions: amb l'aire d'ara i amb el cel ja negre. El sol directe no es cuina: el posa el joc, perquè l'Iri hi
pugui fer ombra. Les cares que la càmera no veu mai no porten textura: així els texels van on calen.

Surt a public/cuina/: cuina.glb (`fix`: tot el que no es mou; la resta, amb nom, es mou), color, normal, rugositat, llum1, llum2 i mobils.
"""
import math, os, sys, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import textos

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'public', 'cuina')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RAPID = '--rapid' in ARGS
random.seed(7)
LLEU = False                                                       # carrer.py: arestes d'un sol tall a les peces petites
CAM, MIRA, FOV = (-4.4, 2.65, 2.9), (-.9, .7, -.9), 60
SOL = Vector((-.78, -.28, .5)).normalized()                       # cap al sol (de main.ts)
NOM, AMAGA, GUARDA, PAPER = 'cuina', ['munt'], (lambda p: False), (-1.75, 1.64, .30, .40)      # taller.py en fa servir el bake: com es diu, què no hi és mentre es cou, quines cares es queden sempre i on és el paper dibuixat (u, y, ample, alt)
FES = lambda: fes()
ESCALA_LLUM = 2.0                                                 # llum1/llum2 desen (radiància / ESCALA) ^ (1 / 3,2): prou passos a les fosques (cuina.ts ho desfà)
P = lambda u, y, v: Vector((u, -v, y))

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


# ─── Materials (procedurals; es cuinen) ────────────────────────────────────────

class G:
    """Un material i les quatre coses que calen per fer-ne els nodes sense perdre's."""
    def __init__(s, nom):
        s.m = bpy.data.materials.new(nom); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.geo = s.n('ShaderNodeNewGeometry'); s.pos = s.geo.outputs['Position']
    def n(s, tipus, **k):
        x = s.t.nodes.new(tipus)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def l(s, a, b):
        if hasattr(a, 'node'): s.t.links.new(a, b)
        else: b.default_value = a
    def op(s, o, a, b=0., c=0.):
        x = s.n('ShaderNodeMath', operation=o)
        for i, v in enumerate((a, b, c)): s.l(v, x.inputs[i])
        return x.outputs[0]
    def vec(s, escala):
        x = s.n('ShaderNodeVectorMath', operation='MULTIPLY'); s.l(s.pos, x.inputs[0]); x.inputs[1].default_value = escala; return x.outputs[0]
    def soroll(s, esc, det=5, rug=.6, estira=None, dist=0.):
        x = s.n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = esc; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rug; x.inputs['Distortion'].default_value = dist
        s.l(s.vec(estira) if estira else s.pos, x.inputs['Vector']); return x.outputs[0]
    def rampa(s, x, a, b, y0=0., y1=1.):
        r = s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for i, v in enumerate((x, a, b, y0, y1)): s.l(v, r.inputs[i])
        return r.outputs[0]
    def mes(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); s.l(f, x.inputs[0])
        s.l(lin(a) if isinstance(a, str) else a, x.inputs[6]); s.l(lin(b) if isinstance(b, str) else b, x.inputs[7]); return x.outputs[2]
    def xyz(s, quin=None):
        x = s.n('ShaderNodeSeparateXYZ'); s.l(quin or s.pos, x.inputs[0]); return x.outputs
    def vora(s, r=.012):
        """On hi ha una aresta viva: 0 a les cares planes, cap a 1 a les vores."""
        b = s.n('ShaderNodeBevel', samples=8); b.inputs['Radius'].default_value = r
        d = s.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); s.l(b.outputs[0], d.inputs[0]); s.l(s.geo.outputs['Normal'], d.inputs[1])
        return s.rampa(d.outputs['Value'], .985, .86)
    def cau(s, d=.25):
        a = s.n('ShaderNodeAmbientOcclusion', samples=12); a.inputs['Distance'].default_value = d; return a.outputs['AO']
    def fi(s, col, rug=.8, alt=None, gruix=.002, metall=0., pols=.6, brut=.55, gasta=None, quantgasta=.6):
        fi_ = s.soroll(38, 3)
        if gasta:                                                       # les vores pelades
            v = s.op('MULTIPLY', s.vora(), s.rampa(s.soroll(14), .38, .62)); v = s.op('MULTIPLY', v, quantgasta); col = s.mes(v, col, gasta)
        ao = s.cau(); col = s.mes(s.op('MULTIPLY', s.rampa(ao, .85, .25), brut), col, '#2e2a25', 'MULTIPLY')     # brutícia als racons
        nz = s.xyz(s.geo.outputs['Normal'])[2]
        dal = s.op('MULTIPLY', s.rampa(nz, .55, .95), s.rampa(s.op('ADD', s.soroll(2.3, 6), s.op('MULTIPLY', s.op('SUBTRACT', 1., ao), .35)), .36, .70))
        dal = s.op('MULTIPLY', dal, s.op('MULTIPLY', pols, s.rampa(fi_, .2, .6, .75, 1.)))
        col = s.mes(dal, col, '#a29d92')                                                                     # la pols de la Gris
        r = s.op('ADD', rug if hasattr(rug, 'node') else float(rug), s.op('MULTIPLY', s.op('SUBTRACT', fi_, .5), .12)); r = s.op('ADD', s.op('MULTIPLY', r, s.op('SUBTRACT', 1., dal)), s.op('MULTIPLY', dal, .95))
        p = s.n('ShaderNodeBsdfPrincipled'); s.l(col, p.inputs['Base Color']); s.l(r, p.inputs['Roughness']); p.inputs['Metallic'].default_value = metall
        if alt is not None:
            b = s.n('ShaderNodeBump'); b.inputs['Distance'].default_value = gruix; b.inputs['Strength'].default_value = 1; s.l(alt, b.inputs['Height']); s.l(b.outputs[0], p.inputs['Normal'])
        o = s.n('ShaderNodeOutputMaterial', name='surt'); s.l(p.outputs[0], o.inputs[0])
        e = s.n('ShaderNodeEmission', name='color'); s.l(col, e.inputs[0])
        e = s.n('ShaderNodeEmission', name='rug'); c = s.n('ShaderNodeCombineColor'); [s.l(r, c.inputs[i]) for i in range(3)]; s.l(c.outputs[0], e.inputs[0])
        p.name = 'bsdf'; return s.m


def estil_dibuix():
    """A partir d'aquí, els materials que es facin surten dibuixats: un to, taques retallades i colors més vius; sense brutícia, pols ni gra."""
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
    G.rampa, G.soroll, G.fi, G.mes = rampa, soroll, fi, mes


def imatge(nom, a):
    """Una imatge feta amb numpy (alt, ample, 3), en sRGB."""
    h, w = a.shape[:2]; im = bpy.data.images.new(nom, w, h); im.colorspace_settings.name = 'sRGB'
    im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h, w, 1))], 2).astype(np.float32).ravel()); im.pack(); return im


def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def rajola():
    """Una rajola hidràulica de 20 cm: estrella de vuit puntes i quarts de cercle a les cantonades (en fan un de sencer entre quatre)."""
    n = 512; y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; ax, ay = np.abs(x), np.abs(y); a = np.tile(hx('#c9bda3'), (n, n, 1))
    rc = np.hypot(1 - ax, 1 - ay); a[rc < .62] = hx('#5d7a80'); a[rc < .50] = hx('#c9bda3'); a[rc < .34] = hx('#9a5f47')
    quad = np.maximum(ax, ay); rom = ax + ay; est = np.minimum(quad / .42, rom / .60); a[est < 1] = hx('#5d7a80'); a[est < .72] = hx('#c9bda3'); a[np.hypot(x, y) < .14] = hx('#b88a45')
    a[(np.minimum(ax, ay) < .025) & (rom > .6)] = hx('#9a5f47'); return imatge('rajola', a)


def calendari():
    """L'últim mes: els dies passats, ratllats. S'atura en un dijous."""
    w, h = 360, 480; a = np.tile(hx('#ddd5c0'), (h, w, 1)); a[:150] = hx('#5d7a80'); a[30:120, 40:320] = hx('#c3b48f')
    yy, xx = np.mgrid[0:h, 0:w]; a[((xx - 110) ** 2 + (yy - 70) ** 2) < 500] = hx('#d9a441'); a[(yy > 95 + 12 * np.sin(xx / 30)) & (yy < 120) & (xx > 40) & (xx < 320)] = hx('#4d6a5a')
    for f in range(5):
        for c in range(7):
            x, y = 18 + c * 47, 175 + f * 58; a[y:y + 46, x:x + 1] = a[y:y + 46, x + 40:x + 41] = a[y:y + 1, x:x + 40] = a[y + 45:y + 46, x:x + 41] = hx('#8d8674'); a[y + 8:y + 18, x + 6:x + 14] = hx('#3b372f')
            if f * 7 + c <= 17:
                for k in range(34):
                    for d in (0, 1, 2): a[y + 6 + k, x + 4 + k + d if x + 4 + k + d < w else w - 1] = hx('#4a4038')
    return imatge('calendari', a)


def mats():
    M = {}
    g = G('paret'); z = g.xyz()[2]; n1, n2 = g.soroll(1.6, 6), g.soroll(9, 6)
    gui = g.mes(n1, '#bdb7a9', '#ddd7ca'); gui = g.mes(g.rampa(g.soroll(.9, 4, estira=(3, 3, .5)), .52, .72, 0, .5), gui, '#8d8573')       # regalims
    vora_ = g.op('ADD', z, g.op('MULTIPLY', g.op('SUBTRACT', n2, .5), .012))
    pint = g.mes(n1, '#62908b', '#8fb3aa'); pela = g.rampa(g.op('ADD', g.op('MULTIPLY', g.soroll(3.2, 8, .7), 1.), g.rampa(z, .5, 0, 0, .12)), .57, .60)
    pint = g.mes(pela, pint, gui); pint = g.mes(g.rampa(vora_, 1.085, 1.09), pint, '#39524f'); dins = g.op('SUBTRACT', 1., g.rampa(vora_, 1.118, 1.122))
    col = g.mes(dins, gui, pint)
    vo = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 1.1
    w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 5; g.l(g.pos, nn.inputs['Vector']); g.l(g.pos, w.inputs[0]); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = .18; g.l(sc.outputs[0], w.inputs[1]); g.l(w.outputs[0], vo.inputs['Vector'])
    esq = g.op('MULTIPLY', g.rampa(vo.outputs[0], .006, .0), g.rampa(g.soroll(.8, 2), .57, .64)); col = g.mes(g.op('MULTIPLY', esq, .8), col, '#3a352e')
    M['paret'] = g.fi(col, .88, g.op('SUBTRACT', g.op('SUBTRACT', g.op('MULTIPLY', n2, .8), g.op('MULTIPLY', g.op('MULTIPLY', pela, dins), .5)), esq), .004, brut=.8)

    g = G('terra'); x, y, _ = g.xyz(); T = .2
    te = g.n('ShaderNodeTexImage', image=rajola()); g.l(g.vec((1 / T, 1 / T, 1)), te.inputs[0])
    cel = g.n('ShaderNodeVectorMath', operation='FLOOR'); g.l(g.vec((1 / T, 1 / T, 0)), cel.inputs[0]); wn = g.n('ShaderNodeTexWhiteNoise'); g.l(cel.outputs[0], wn.inputs[0]); r = wn.outputs['Value']
    # una catifa de rajoles i, al voltant, una sanefa llisa
    dv = g.op('MINIMUM', g.op('MINIMUM', g.op('ADD', x, 4.7), g.op('SUBTRACT', .72, x)), g.op('MINIMUM', g.op('ADD', y, 3.2), g.op('SUBTRACT', 3.2, y)))
    ll = g.mes(g.rampa(g.op('FLOORED_MODULO', g.op('ADD', g.xyz(cel.outputs[0])[0], g.xyz(cel.outputs[0])[1]), 2.), .4, .6), '#8a5743', '#7d5040')
    col = g.mes(g.rampa(dv, .499, .501), ll, te.outputs[0]); col = g.mes(g.op('MULTIPLY', r, .35), col, '#6b6255', 'MULTIPLY')
    col = g.mes(g.rampa(g.soroll(2.2, 7, .65), .44, .68, 0, .62), col, '#9c9689')                                         # gastat i empolsat
    cami = g.rampa(g.op('ADD', g.op('ABSOLUTE', g.op('ADD', g.op('MULTIPLY', x, .75), g.op('SUBTRACT', g.op('MULTIPLY', y, -.4), -.1))), g.op('MULTIPLY', g.soroll(2.), .4)), .75, .4, 0, .25); col = g.mes(cami, col, '#4c453b')
    fx = lambda c: g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', c, 1 / T)), .5)); junt = g.rampa(g.op('MAXIMUM', fx(x), fx(y)), .488, .496)
    col = g.mes(junt, col, '#4e483f')
    M['terra'] = g.fi(col, g.rampa(g.soroll(1.7, 5), .35, .65, .30, .55), g.op('ADD', g.op('SUBTRACT', g.op('MULTIPLY', r, .7), junt), g.op('MULTIPLY', g.soroll(20), .25)), .0022, pols=.8, brut=.9)

    def fusta(nom, a, b, eix, rug=.6, pintada=None, pols=.6):
        g = G(nom); e = [26, 26, 26]; e[eix] = 1.6; v = g.soroll(1., 7, .62, estira=tuple(e), dist=.6); e2 = [90, 90, 90]; e2[eix] = 3; v2 = g.soroll(1., 3, .5, estira=tuple(e2))
        col = g.mes(g.rampa(v, .32, .68), a, b); col = g.mes(g.rampa(v2, .55, .75, 0, .45), col, '#2a1d13'); alt = g.op('ADD', v, g.op('MULTIPLY', v2, .5))
        if pintada:
            n = g.op('ADD', g.soroll(5, 8, .7), g.op('MULTIPLY', v2, .22)); pe = g.rampa(g.op('ADD', n, g.op('MULTIPLY', g.vora(.02), .16)), .665, .70); pi = g.mes(g.soroll(2.5), pintada, g.mes(.25, pintada, '#d8d2c2'))
            col = g.mes(pe, pi, col); alt = g.op('SUBTRACT', g.op('MULTIPLY', v2, .25), pe)
        M[nom] = g.fi(col, rug, alt, .0016, gasta=None if pintada else '#b8946a', quantgasta=.55, pols=pols)
    for k, e in (('u', 0), ('v', 1), ('y', 2)):
        fusta('fusta_' + k, '#5a3f2a', '#86623f', e); fusta('biga_' + k, '#4d3a2a', '#725640', e, .8); fusta('verda_' + k, '#5a4632', '#7a6246', e, .55, '#7c9a8c'); fusta('ocre_' + k, '#5a4632', '#7a6246', e, .5, '#c08c38')
    def simple(nom, a, b, rug, metall=0., esc=6, gruix=.0006, **k):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b), rug, g.soroll(esc * 4, 4), gruix, metall, **k)
    simple('sostre', '#b3ac9d', '#cfc8b9', .9, gruix=.002)
    simple('marbre', '#a5a39c', '#cbc8c0', .32, esc=3, gruix=.0004, gasta='#dedad0', quantgasta=.4); simple('pica', '#8d8b85', '#b3b0a8', .4, pols=.5)
    simple('obra', '#938c7e', '#b9b2a3', .9, gruix=.004, gasta='#8a5b45', quantgasta=.7)
    simple('tub', '#3f6c82', '#56869b', .42, gasta='#8f4f31', quantgasta=.95); simple('bomba', '#6d8f79', '#86a890', .4, gasta='#2a2420', quantgasta=.9, gruix=.0012); simple('ferro', '#2c2d2e', '#45413c', .5, .5, gasta='#7d6a58', quantgasta=.5)
    simple('acer', '#8b8e90', '#b5b7b8', .3, .9, pols=.3); simple('llauto', '#8d6a2c', '#bd9444', .32, .85, pols=.2); simple('coure', '#8a4c30', '#b36b47', .34, .85, pols=.4)
    simple('esmalt', '#d2cdbf', '#e8e4d8', .22, gasta='#2f2b28', quantgasta=1.); simple('crema', '#b9a983', '#cfc09a', .28, gasta='#2f2b28', quantgasta=1.); simple('ocrem', '#c48f2e', '#d9a441', .25, gasta='#3a2c20', quantgasta=.6)
    simple('teula', '#8f5a42', '#b07355', .75); simple('vidre', '#6f8a86', '#8ba5a0', .12); simple('paper', '#d8d0ba', '#e6dfcc', .9, gruix=.0002, brut=.3, pols=.25)
    simple('palla', '#a98a52', '#c9aa70', .85, esc=30, gruix=.003); simple('sorra', '#8f8b83', '#aaa69d', .97, esc=8, gruix=.006, pols=0)
    simple('vermell', '#8f3a2c', '#b3483a', .5); simple('negre', '#1d1c1b', '#2c2a28', .6, pols=.3)
    g = G('drap'); x, y, z = g.xyz(); q = lambda c, f: g.rampa(g.op('SINE', g.op('MULTIPLY', c, f)), -.2, .2)
    col = g.mes(q(g.op('ADD', x, y), 62.), '#c9a566', '#ddd0b0'); col = g.mes(g.op('MULTIPLY', q(z, 62.), .5), col, '#b5823c'); M['drap'] = g.fi(col, .95, g.soroll(160, 2), .0006, pols=.2)
    g = G('hule'); x, y, _ = g.xyz(); col = g.mes(g.op('MULTIPLY', q(x, 45.), .55), '#d3cbb6', '#8aa39d'); col = g.mes(g.op('MULTIPLY', q(y, 45.), .55), col, '#8aa39d'); M['hule'] = g.fi(col, .36, g.soroll(5), .003, pols=.75)
    g = G('drapblau'); x, y, z = g.xyz(); M['drapblau'] = g.fi(g.mes(g.rampa(g.op('SINE', g.op('MULTIPLY', z, 70.)), .6, .8), '#c9c6ba', '#54727a'), .95, g.soroll(160, 2), .0006, pols=.15)
    g = G('calendari'); te = g.n('ShaderNodeTexImage', image=calendari(), extension='EXTEND'); uv = g.n('ShaderNodeUVMap', uv_map='dibuix'); g.l(uv.outputs[0], te.inputs[0]); M['calendari'] = g.fi(te.outputs[0], .9, pols=.1, brut=.3)
    return M


M = {}
FIX, MOB, TAPA = [], {}, []       # el que es cuina; el que es mou (nom: objectes); el que només tapa la llum


# ─── Formes ────────────────────────────────────────────────────────────────────

def obj(nom, bm, mat, suau=False, on=FIX):
    me = bpy.data.meshes.new(nom); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); me.materials.append(M[mat])
    if suau:
        for p in me.polygons: p.use_smooth = True
        o.modifiers.new('n', 'EDGE_SPLIT').split_angle = math.radians(38)
    on.append(o); return o


def b(u, y, v, w, h, d, mat, bisell=.006, gir=0., tomba=0., on=None, sacs=0.):
    """Una caixa amb les arestes bisellades; (u, y, v) és el centre de la base, com a lloc.ts. `sacs`: soroll, perquè no sigui perfecta."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for x in bm.verts: x.co = Vector((x.co.x * w, x.co.y * d, (x.co.z + .5) * h))
    if bisell: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisell, .3 * min(w, h, d)), segments=1 if LLEU and min(w, h, d) < .14 else 2, profile=.6, affect='EDGES')
    if sacs:
        for x in bm.verts: x.co += noise.noise_vector(x.co * 3 + Vector((u, v, y))) * sacs
    bm.transform(Matrix.Translation(P(u, y, v)) @ Matrix.Rotation(gir, 4, 'Z') @ Matrix.Rotation(tomba, 4, 'X')); return obj('c', bm, mat, on=FIX if on is None else on)


def torn(u, y, v, perfil, mat, n=28, eix=None, on=None, tapa=True):
    """Una peça de revolució: perfil [(radi, alçada)…], dreta (o al llarg d'`eix`)."""
    bm = bmesh.new(); files = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in [2 * math.pi * k / n for k in range(n)]] for r, z in perfil]
    for A, B in zip(files, files[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if perfil[0][0] > 1e-4: bm.faces.new(files[0][::-1])
    if perfil[-1][0] > 1e-4 and tapa: bm.faces.new(files[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    R = Vector((0, 0, 1)).rotation_difference(Vector((eix[0], -eix[2], eix[1]))).to_matrix().to_4x4() if eix else Matrix()
    bm.transform(Matrix.Translation(P(u, y, v)) @ R); return obj('t', bm, mat, True, FIX if on is None else on)


def tub(punts, r, mat, on=None, rodo=.06, n=14):
    cu = bpy.data.curves.new('tub', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True; sp = cu.splines.new('POLY'); Q = [P(*p) for p in punts]; pts = [Q[0]]
    if not rodo: pts += Q[1:-1]; cu.bevel_resolution = 2      # una corba que ja és suau, tal com ve i amb menys cares
    for A, B, C in zip(Q, Q[1:], Q[2:]) if rodo else ():      # els colzes, arrodonits
        a, c = (A - B), (C - B); ra = min(rodo, a.length / 2, c.length / 2); p0, p1 = B + a.normalized() * ra, B + c.normalized() * ra
        pts += [p0.lerp(B, t).lerp(B.lerp(p1, t), t) for t in [k / 6 for k in range(7)]]
    pts.append(Q[-1]); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('tub', cu); S.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return obj('tub', bm, mat, True, FIX if on is None else on)


def tela(f, nu, nv, mat, gruix=.004, on=None):
    """Una tela: f(s, t) → (u, y, v), s i t de 0 a 1."""
    bm = bmesh.new(); V = [[bm.verts.new(P(*f(i / nu, j / nv))) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu): bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    bm.normal_update(); r = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=gruix); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return obj('tela', bm, mat, True, FIX if on is None else on)


def pla(a, b_, c, d, mat, on=None):
    bm = bmesh.new(); bm.faces.new([bm.verts.new(P(*q)) for q in (a, b_, c, d)]); return obj('pla', bm, mat, on=FIX if on is None else on)


# ─── L'habitació ───────────────────────────────────────────────────────────────

U0, U1, V0, V1, H = -4.685, .705, -3.185, 3.185, 2.985       # un centímetre i mig cap endins de les caixes grises de lloc.ts


def paret(eix, on_, a, z, forats, dins):
    """Una paret amb forats [(centre, ample, baix, dalt)], que mira cap a `dins` (+1 o -1), i els brancals."""
    q = lambda s, y: (s, y, on_) if eix == 'u' else (on_, y, s)
    def tros(s0, s1, y0, y1):
        if s1 - s0 < .005 or y1 - y0 < .005: return
        c = [q(s0, y0), q(s1, y0), q(s1, y1), q(s0, y1)]
        o = pla(*c, 'paret'); n = o.data.polygons[0].normal; w = -dins if eix == 'u' else dins
        if (n.y if eix == 'u' else n.x) * w < 0: o.data.flip_normals()
    x = a
    for m, w, y0, y1 in forats:
        tros(x, m - w / 2, 0, H); tros(m - w / 2, m + w / 2, 0, y0); tros(m - w / 2, m + w / 2, y1, H); x = m + w / 2
    tros(x, z, 0, H)


def finestra(eix, on_, m, w, y0, y1, fora):
    """Brancals gruixuts, bastiment amb creuera, ampit de pedra i els vidres (al joc). `fora`: cap on és el carrer (+1 o -1)."""
    W = lambda s, y, p, a, h, g, mat, **k: b(s, y, on_ + p * fora, a, h, g, mat, **k) if eix == 'u' else b(on_ + p * fora, y, s, g, h, a, mat, **k)
    g = .30; mt = lambda k: 'verda_' + k; llarg = 'u' if eix == 'u' else 'v'
    for s in (-1, 1): W(m + s * (w / 2 + .012), y0 - .02, g / 2 + .002, .03, y1 - y0 + .04, g, 'sostre', bisell=.004)
    W(m, y1 + .001, g / 2 + .002, w + .05, .03, g, 'sostre', bisell=.004)
    W(m, y0 - .035, .09, w + .16, .045, .30 + .09, 'marbre', bisell=.008)
    for s in (-1, 1): W(m + s * (w / 2 - .03), y0, .17, .06, y1 - y0, .05, mt('y'))
    for y in (y0 + .005, y1 - .062): W(m, y, .17, w - .11, .06, .05, mt(llarg))
    W(m, y0 + .06, .17, .045, y1 - y0 - .12, .045, mt('y')); W(m, y0 + (y1 - y0) * .62, .17, w - .11, .032, .04, mt(llarg))


def cadira(u, v, gir):
    R = Matrix.Rotation(gir, 2); q = lambda x, z: (u + x * math.cos(gir) + z * math.sin(gir), v - x * math.sin(gir) + z * math.cos(gir))
    for x in (-.17, .17):
        b(*_y(q(x, .17), .0), .035, .45, .035, 'fusta_y', gir=gir); b(*_y(q(x, -.18), .0), .035, .94, .035, 'fusta_y', gir=gir, tomba=-.06)
    for y, z in ((.16, .17), (.22, -.17)): b(*_y(q(0, z), y), .33, .022, .022, 'fusta_u', gir=gir)
    for x in (-.17, .17): b(*_y(q(x, 0), .19), .022, .022, .33, 'fusta_v', gir=gir)
    b(*_y(q(0, 0), .425), .40, .035, .38, 'palla', .014, gir=gir)
    for y in (.60, .72, .84): b(*_y(q(0, -.19 - (y - .4) * .055), y), .32, .05, .016, 'fusta_u', gir=gir, tomba=-.06)


def _y(q, y): return q[0], y, q[1]


def tassa(u, y, v, mat, gir=0., on=None, tombada=False):
    e = (math.cos(gir), 0, math.sin(gir)) if tombada else None
    torn(u, y + (.038 if tombada else 0), v, [(.026, 0), (.034, .004), (.038, .03), (.039, .085), (.036, .086), (.034, .03), (.025, .01), (.0, .009)], mat, 22, e, on)
    if not tombada: tub([(u + math.cos(gir) * k, y + h, v - math.sin(gir) * k) for k, h in ((.036, .072), (.062, .066), (.062, .03), (.036, .024))], .0045, mat, on, .018)


def fes():
    M.update(mats())
    pla((U0, .002, V0), (U1, .002, V0), (U1, .002, V1), (U0, .002, V1), 'terra'); o = FIX[-1]
    if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
    paret('u', V0, U0, U1, [(-2.9, 1.4, 1.2, 2.2)], 1); paret('u', V1, U0, U1, [(-2.7, 1.4, 1, 2), (-.2, 1.1, 0, 2.1)], -1)
    paret('v', U0, V0, V1, [(0, 1.4, 1, 2)], 1); paret('v', U1, V0, V1, [(.9, 1.2, 0, 2.2)], -1)
    # el sostre: revoltons plans entre bigues
    pla((U0, H, V0), (U1, H, V0), (U1, H, V1), (U0, H, V1), 'sostre')
    if FIX[-1].data.polygons[0].normal.z > 0: FIX[-1].data.flip_normals()
    for k in range(6): b(-4.25 + k * .93, H - .15, 0, .13, .155, V1 - V0, 'biga_v', .01, sacs=.006)
    finestra('u', V0, -2.9, 1.4, 1.2, 2.2, -1); finestra('u', V1, -2.7, 1.4, 1, 2, 1); finestra('v', U0, 0, 1.4, 1, 2, -1)
    # el sòcol i el marc de la porta del taller i de la d'entrada
    for a, z in ((V0, .28), (1.52, V1)): b(U1 - .01, 0, (a + z) / 2, .02, .09, z - a, 'biga_v', .004)
    for a, z in ((U0, -.78), (.38, U1)): b((a + z) / 2, 0, V1 - .01, z - a, .09, .02, 'biga_u', .004)
    b(U0 + .01, 0, .75, .02, .09, 4.8, 'biga_v', .004)
    for v in (.27, 1.53): b(.79, 0, v, .21, 2.24, .07, 'verda_y')
    b(.79, 2.2, .9, .21, .07, 1.33, 'verda_v')
    for u in (-.77, .37): b(u, 0, V1 + .05, .06, 2.13, .16, 'verda_y')
    b(-.2, 2.1, V1 + .05, 1.2, .06, .16, 'verda_u'); b(-.2, -.01, V1 + .12, 1.1, .03, .3, 'marbre')

    # ── La pica: taulell d'obra, marbre, la cubeta i la cortineta de sota
    b(-3.92, 0, -2.86, .10, .84, .64, 'obra', .012, sacs=.006); b(-2.28, 0, -2.86, .10, .84, .64, 'obra', .012, sacs=.006)
    for u, w in ((-3.745, .45), (-2.465, .47)): b(u, .84, -2.86, w, .06, .68, 'marbre', .01)
    b(-3.1, .84, -3.15, .84, .06, .10, 'marbre', .006); b(-3.1, .84, -2.55, .84, .06, .07, 'marbre', .01)
    for u in (-3.53, -2.67): b(u, .66, -2.85, .03, .235, .54, 'pica', .008)
    for v in (-3.105, -2.59): b(-3.1, .66, v, .86, .235, .03, 'pica', .008)
    b(-3.1, .66, -2.85, .86, .03, .54, 'pica', .004); torn(-3.1, .69, -2.85, [(.035, 0), (.035, .004), (.02, .005), (.0, .002)], 'acer')
    tub([(-3.86, .80, -2.56), (-2.34, .80, -2.56)], .006, 'acer')
    tela(lambda s, t: (-3.86 + 1.02 * s, .80 - .70 * t, -2.555 + .022 * math.sin(s * 34) * (.4 + .6 * t)), 90, 10, 'drap')
    tela(lambda s, t: (-2.62 + .28 * s, .80 - .70 * t, -2.555 + .026 * math.sin(s * 26) * (.4 + .6 * t)), 40, 10, 'drap')
    torn(-2.75, 0, -2.86, [(.10, 0), (.13, .01), (.15, .26), (.155, .262), (.145, .255), (.12, .02), (0, .015)], 'acer'); b(-3.4, 0, -2.9, .26, .34, .2, 'fusta_y')
    for k in range(11): b(-3.87 + .15 * k, .897, -3.176, .144, .144, .012, 'esmalt', .003)
    for k in range(11):
        if k != 8: b(-3.87 + .15 * k, 1.052, -3.176, .144, .10, .012, 'esmalt', .003)
    # sobre el marbre: sabó, un got cap per avall, el drap
    b(-2.52, .90, -3.02, .085, .03, .055, 'crema', .012, gir=.3); tassa(-2.42, .90, -2.78, 'esmalt', .5); torn(-3.80, .90, -2.94, [(.06, 0), (.062, .14), (.03, .19), (.028, .23), (.036, .235), (.0, .236)], 'vidre')
    torn(-3.66, .90, -2.76, [(.085, 0), (.10, .012), (.12, .07), (.124, .072), (.10, .02), (0, .012)], 'esmalt')
    tela(lambda s, t: (-2.60 + .24 * s + .01 * math.sin(t * 5), .905 - (.34 * (t - .35) if t > .35 else 0), -2.64 + (.135 * min(t / .35, 1)) + .006 * math.sin(s * 14) * t), 16, 22, 'drapblau', .005)

    # ── La cuina econòmica, de ferro i esmalt, amb el tub fins al sostre
    b(-4.34, .06, -2.10, .62, .74, .66, 'crema', .02); b(-4.34, .80, -2.10, .66, .035, .70, 'ferro', .008)
    for u in (-4.6, -4.08):
        for v in (-2.38, -1.82): b(u, 0, v, .05, .07, .05, 'ferro')
    for v, r in ((-2.26, .10), (-1.95, .085)): torn(-4.36, .835, v, [(r, 0), (r, .006), (r - .01, .007), (r * .5, .005), (0, .005)], 'ferro')
    b(-4.335, .16, -1.765, .46, .40, .02, 'crema', .012); b(-4.335, .62, -1.765, .46, .11, .02, 'crema', .01); tub([(-4.52, .54, -1.735), (-4.15, .54, -1.735)], .009, 'acer'); torn(-4.335, .675, -1.755, [(.014, 0), (.018, .02), (0, .024)], 'llauto', 16, (0, 0, 1))
    b(-4.02, .18, -2.10, .02, .36, .5, 'crema', .012); torn(-4.5, .835, -2.28, [(.075, 0), (.075, 1.0), (.083, 1.0), (.083, 1.04), (.075, 1.04), (.075, 2.15)], 'ferro')
    torn(-4.30, .845, -1.95, [(.085, 0), (.09, .01), (.092, .13), (.086, .135), (.02, .155), (.018, .17), (.0, .175)], 'esmalt')                # l'olla
    tub([(-4.30 + .09, .95, -1.95), (-4.30 + .125, .95, -1.95)], .012, 'negre')

    # ── La bomba: un motor de ferro colat amb aletes, sobre un sòcol d'obra, i el tub blau
    b(-1.1, 0, -2.84, .84, .34, .58, 'obra', .02, sacs=.008); b(-1.1, .34, -2.84, .66, .035, .36, 'ferro', .006)
    torn(-1.36, .59, -2.84, [(.02, 0), (.12, .012), (.165, .03), (.17, .055), (.17, .36), (.165, .385), (.12, .40), (.12, .43), (.145, .435), (.145, .47), (.06, .48), (0, .485)], 'bomba', 36, (1, 0, 0))
    for k in range(9): torn(-1.27 + k * .032, .59, -2.84, [(.15, 0), (.188, .001), (.188, .010), (.15, .011)], 'bomba', 36, (1, 0, 0))
    for s in (-1, 1): b(-1.16, .37, -2.84 + s * .13, .30, .10, .06, 'bomba', .01)
    torn(-.94, .59, -2.84, [(.15, 0), (.175, .012), (.175, .09), (.15, .11), (.09, .14), (0, .145)], 'bomba', 36, (1, 0, 0))            # la voluta
    for k in range(8): a = k * math.pi / 4; torn(-.935, .59 + .158 * math.sin(a), -2.84 + .158 * math.cos(a), [(.012, 0), (.012, .10), (0, .101)], 'acer', 6, (1, 0, 0))
    b(-1.36, .72, -2.70, .16, .10, .07, 'ferro', .008); tub([(-1.42, .74, -2.68), (-1.62, .60, -2.62), (-1.70, .12, -2.90), (-1.72, .03, -3.14)], .010, 'negre', rodo=.1)
    tub([(-1.1, .74, -2.85), (-1.1, 1.0, -2.85)], .042, 'bomba'); torn(-1.1, .965, -2.85, [(.075, 0), (.075, .022), (.04, .023)], 'ferro', 6)
    tub([(-1.1, 1.22, -2.85), (-1.1, 1.50, -2.85), (-1.1, 1.50, -3.11), (-1.98, 1.50, -3.11), (-1.98, 1.075, -3.11), (-3.1, 1.075, -3.11), (-3.1, 1.075, -2.98)], .030, 'tub', rodo=.075)
    for q, e in (((-1.1, 1.215, -2.85), (0, 1, 0)), ((-1.5, 1.5, -3.11), (1, 0, 0)), ((-1.98, 1.28, -3.11), (0, 1, 0)), ((-2.55, 1.075, -3.11), (1, 0, 0))): torn(*q, [(.052, 0), (.052, .03), (.03, .031)], 'tub', 8, e)
    for u, y in ((-1.3, 1.5), (-1.8, 1.5), (-2.3, 1.075), (-2.85, 1.075)): b(u, y - .045, -3.145, .028, .09, .08, 'ferro', .004)
    tub([(-.80, .59, -2.84), (-.62, .59, -2.84), (-.62, .22, -3.12), (.70, .22, -3.12)], .032, 'tub', rodo=.07); torn(-.40, .22, -3.12, [(.054, 0), (.054, .03), (.03, .031)], 'tub', 8, (1, 0, 0)); torn(-.74, .59, -2.84, [(.056, 0), (.056, .03), (.03, .031)], 'tub', 8, (1, 0, 0))
    # l'aixeta: de la paret a la pica
    torn(-3.1, 1.075, -3.0, [(.034, 0), (.034, .03), (.022, .04), (.022, .10), (0, .101)], 'llauto', 18, (0, 0, 1)); tub([(-3.1, 1.075, -2.93), (-3.1, 1.10, -2.84), (-3.1, 1.00, -2.79)], .014, 'llauto', rodo=.07); torn(-3.1, 1.085, -2.95, [(.013, 0), (.013, .055), (0, .056)], 'llauto', 12)
    # el manòmetre
    torn(-.35, 1.61, -3.175, [(.17, 0), (.175, .01), (.175, .045), (.165, .055), (.155, .055), (.153, .022)], 'llauto', 40, (0, 0, 1), tapa=False); torn(-.35, 1.61, -3.145, [(.154, 0), (0, .0005)], 'esmalt', 40, (0, 0, 1))
    for k in range(13):
        a = math.radians(-120 + k * 20); r = .128; b(-.35 + r * math.sin(a), 1.61 + r * math.cos(a) - .011, -3.141, .005 if k % 3 else .009, .022, .004, 'vermell' if k > 9 else 'negre', 0)
    tub([(-.35, 1.44, -3.14), (-.35, 1.2, -3.14), (-.72, 1.02, -3.02), (-.94, .77, -2.86)], .008, 'coure', rodo=.1)

    # ── La taula, les cadires i el que hi ha a sobre
    for u in (-3.12, -1.68):
        for v in (.22, .98): b(u, 0, v, .065, .72, .065, 'fusta_y')
    b(-2.4, .60, .20, 1.42, .11, .025, 'fusta_u'); b(-2.4, .60, 1.0, 1.42, .11, .025, 'fusta_u'); b(-3.13, .60, .6, .025, .11, .76, 'fusta_v'); b(-1.67, .60, .6, .025, .11, .76, 'fusta_v')
    for k in range(4): b(-2.4, .715, .6 - .357 + k * .238, 1.6, .035, .234, 'fusta_u', .006)
    caiguda = lambda x, m: max(0, abs(x) - m)
    def hule(s, t):
        x, z = (s - .5) * 1.30, (t - .5) * 1.26; dz = caiguda(z, .475); return (-2.46 + x + .05 * z * .2, .754 + .002 * math.sin(x * 9) - dz * .97, .6 + math.copysign(min(abs(z), .475 + .012 * math.sin(x * 15 + z) * (dz > 0)), z) + (math.copysign(.008 + dz * .12, z) if dz else 0))
    tela(hule, 40, 44, 'hule', .003)
    cadira(-3.0, 1.42, math.pi); cadira(-1.82, 1.44, math.pi + .12); cadira(-3.0, -.22, -.06); cadira(-.9, -.5, .95)
    for s, g_ in ((-1, .0), (1, .05)): b(-2.2 + s * .077, .762, .62, .15, .012, .21, 'paper', .003, gir=-.25 + g_)
    for k in range(8): b(-2.28 + (.004 * k), .7745, .545 + k * .019, .10 - .02 * (k % 3 == 2), .0008, .003, 'negre', 0, gir=-.25)
    tub([(-2.02, .768, .50), (-1.90, .768, .60)], .004, 'ocrem')
    torn(-2.75, .757, .62, [(.05, 0), (.052, .01), (.040, .075), (.036, .085), (.043, .165), (.046, .17), (.012, .188), (.010, .20), (.0, .205)], 'acer', 8)                     # la cafetera
    tub([(-2.79, .90, .62), (-2.835, .895, .62), (-2.83, .80, .62)], .009, 'negre', rodo=.02); tassa(-2.60, .757, .83, 'ocrem', 2.2); tassa(-1.98, .757, .86, 'esmalt', .6); tassa(-2.84, .757, .33, 'esmalt', 4.); tassa(-1.88, .757, .34, 'esmalt', 1., tombada=True)
    torn(-2.45, .757, .42, [(.05, 0), (.06, .01), (.13, .055), (.135, .06), (.125, .057), (.055, .015), (0, .012)], 'teula'); torn(-2.43, .772, .42, [(0, 0), (.03, .005), (.034, .025), (.028, .05), (.0, .052)], 'ocrem', 16)
    # el llum, apagat
    tub([(-2.4, 2.84, .6), (-2.4, 2.36, .6)], .006, 'negre'); torn(-2.4, 2.18, .6, [(.185, 0), (.19, .005), (.16, .05), (.07, .12), (.035, .14), (.035, .19), (0, .195)], 'tub', 36); torn(-2.4, 2.16, .6, [(0, 0), (.03, .02), (.032, .05), (.018, .08), (0, .081)], 'vidre', 16)

    # ── El rebost: un armari baix amb prestatges, a la paret del taller
    b(.50, 0, -1.88, .38, .84, 1.22, 'verda_y', .01); b(.49, .84, -1.88, .42, .035, 1.28, 'fusta_v')
    for v in (-2.18, -1.58): b(.305, .10, v, .02, .68, .54, 'verda_y', .006); torn(.295, .46, v + (.2 if v < -1.8 else -.2), [(.010, 0), (.014, .012), (.016, .022), (0, .028)], 'llauto', 14, (-1, 0, 0))
    for y in (1.32, 1.68): b(.58, y, -1.88, .24, .03, 1.22, 'fusta_v')
    for v in (-2.44, -1.32): b(.58, 1.16, v, .20, .20, .03, 'fusta_y')
    pot = lambda u, y, v, r, h, m, t=None: (torn(u, y, v, [(r * .9, 0), (r, .01), (r, h * .78), (r * .75, h * .88), (r * .75, h), (0, h + .001)], m, 22), t and torn(u, y + h * .93, v, [(r * .82, 0), (r * .82, .03), (0, .032)], t, 22))
    for v, r, h, m, t in ((-2.34, .05, .17, 'vidre', 'acer'), (-2.21, .05, .17, 'vidre', 'acer'), (-2.07, .055, .13, 'teula', None), (-1.72, .05, .17, 'vidre', 'ocrem'), (-1.44, .06, .20, 'crema', None)): pot(.58, 1.35, v, r, h, m, t)
    for v, r, h, m, t in ((-2.36, .06, .18, 'esmalt', None), (-1.60, .045, .22, 'vidre', None), (-1.47, .045, .20, 'vidre', None)): pot(.58, 1.71, v, r, h, m, t)
    for k in range(5): torn(.50, .878 + k * .011, -2.22, [(.07, 0), (.11, .008), (.115, .014), (.07, .006), (0, .005)], 'esmalt', 30)
    torn(.50, .876, -1.62, [(.13, 0), (.14, .01), (.14, .14), (.146, .145), (.135, .14), (.13, .015), (0, .012)], 'teula', 30)
    b(.49, .876, -1.92, .20, .02, .28, 'fusta_v', .006, gir=.12); b(.46, .896, -1.95, .025, .012, .13, 'negre', .004, gir=.2); b(.46, .897, -2.06, .022, .002, .13, 'acer', 0, gir=.2)
    # la paret: el calendari, un davantal penjat i un clau sense res
    o = pla((-1.75, 1.64, V0 + .006), (-1.45, 1.64, V0 + .006), (-1.45, 2.04, V0 + .006), (-1.75, 2.04, V0 + .006), 'calendari'); uv = o.data.uv_layers.new(name='dibuix')
    if o.data.polygons[0].normal.y > 0: o.data.flip_normals()
    for l in o.data.loops: q = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((q.x + 1.75) / .30, (q.z - 1.64) / .40)
    tub([(-1.6, 2.06, V0), (-1.6, 2.06, V0 + .025)], .003, 'ferro'); b(.69, 1.72, 2.05, .02, .06, .7, 'fusta_v')
    for v in (1.82, 2.05, 2.28): tub([(.68, 1.755, v), (.62, 1.745, v), (.605, 1.785, v)], .006, 'llauto', rodo=.02)
    tela(lambda s, t: (.615 + .02 * math.sin(s * 17) * t, 1.75 - .78 * t - .05 * (2 * s - 1) ** 2, 1.82 + (s - .5) * (.10 + .34 * min(1, t * 2.2))), 30, 22, 'drapblau')
    b(.685, 1.62, -.55, .012, .30, .24, 'sostre', 0)                                                                                           # on hi havia un quadre: la paret més clara
    torn(.70, 1.95, -.55, [(.004, 0), (.004, .03), (0, .031)], 'ferro', 8, (-1, 0, 0))
    # la pols que entra per sota la porta i als racons
    def duna(u, v, ru, rv, h, n=34):
        bm = bmesh.new(); W = [[None] * (n + 1) for _ in range(n + 1)]
        for j in range(n + 1):
            for i in range(n + 1):
                x, z = i / n * 2 - 1, j / n * 2 - 1; d = min(1, math.hypot(x, z)); uu, vv = min(U1 - .003, max(U0 + .003, u + x * ru)), min(V1 - .003, max(V0 + .003, v + z * rv))
                W[j][i] = bm.verts.new(P(uu, -.004 + h * (math.cos(d * math.pi) + 1) / 2 * (.75 + .5 * noise.noise(Vector((uu * 3, vv * 3, 0)))), vv))
        for j in range(n):
            for i in range(n): bm.faces.new((W[j][i], W[j + 1][i], W[j + 1][i + 1], W[j][i + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return obj('duna', bm, 'sorra', True)
    duna(-.2, 3.2, .95, .75, .085); duna(-4.7, .2, .5, 1.1, .05); duna(.72, -3.2, .5, .5, .05); duna(-4.7, 3.2, .7, .6, .06)
    for u, v, r, s in ((-1.35, 1.9, .012, 0), (-1.2, 2.1, .009, 1), (-.75, 1.75, .014, 2)): b(u, 0, v, r * 2, r, r * 1.6, 'teula', .003, gir=s)        # engrunes de rajola

    # ── El que es mou. L'origen de cada peça és el de la caixa de lloc.ts a qui substitueix (vegeu cuina.ts)
    def mob(nom): MOB[nom] = []; return MOB[nom]
    L = mob('valvula')
    torn(-1.1, 1.0, -2.85, [(.036, 0), (.036, .03), (.062, .04), (.076, .075), (.076, .13), (.062, .165), (.036, .175), (.036, .215), (0, .216)], 'llauto', 26, on=L)
    for y in (.008, .188): torn(-1.1, 1.0 + y, -2.85, [(.052, 0), (.052, .024), (.03, .025)], 'llauto', 6, on=L)
    b(-1.1, 1.065, -2.768, .014, .055, .010, 'negre', .002, on=L); [b(-1.1 + s * .013, 1.108, -2.769, .012, .034, .010, 'negre', .002, gir=0, on=L) for s in (-1, 1)]
    L = mob('aixeta'); torn(-3.1, 1.135, -2.95, [(.018, 0), (.020, .012), (.012, .018), (0, .019)], 'llauto', 16, on=L); tub([(-3.175, 1.148, -2.95), (-3.025, 1.148, -2.95)], .008, 'llauto', on=L); [torn(u, 1.148, -2.95, [(0, -.014), (.012, -.006), (.012, .006), (0, .014)], 'llauto', 12, on=L) for u in (-3.175, -3.025)]
    L = mob('agulla'); b(-.35, 1.60, -3.128, .008, .125, .004, 'vermell', .001, on=L); torn(-.35, 1.608, -3.132, [(.014, 0), (.012, .010), (0, .011)], 'negre', 16, (0, 0, 1), on=L)
    L = mob('porta')
    for k in range(6): b(-.2 - .455 + k * .182, .012, 3.35, .178, 2.085, .045, 'ocre_y', .005, on=L)
    for y in (.22, 1.04, 1.80): b(-.2, y, 3.315, 1.04, .13, .03, 'ocre_u', .006, on=L)
    b(.18, 1.02, 3.28, .30, .035, .03, 'ferro', .006, on=L); b(.27, .97, 3.29, .05, .13, .03, 'ferro', .006, on=L); tub([(.10, 1.035, 3.275), (.10, 1.035, 3.235)], .009, 'ferro', on=L)
    for y in (.28, 1.86): b(-.60, y, 3.295, .30, .035, .012, 'ferro', .003, on=L)
    L = mob('cortina')
    for k in range(17):
        if k in (4, 11): continue
        v = .34 + k * .070; m = ('drap', 'tub', 'teula', 'crema', 'verda_y')[k * 3 % 5]; fi_ = .04 + .03 * (k * 7 % 5) + (.75 if k == 8 else 0)
        tela(lambda s, t, v=v, k=k: (.79 + .004 * math.sin(t * 6 + k), 2.18 - (2.18 - fi_) * t, v + (s - .5) * .058 + .006 * math.sin(t * 4 + k * 2)), 1, 14, m, .002, on=L)
    L = mob('munt')                                                # el munt de pols que entra en obrir
    bm = bmesh.new(); n = 40; W = {}
    for j in range(n + 1):
        for i in range(n + 1):
            x, z = i / n * 2 - 1, j / n * 2 - 1; d = min(1, math.hypot(x * .95, z * .95)); W[i, j] = bm.verts.new(P(-.2 + x * .85, -.01 + (.16 + .05 * noise.noise(Vector((x * 2, z * 2, 3)))) * (math.cos(d * math.pi) + 1) / 2, 3.0 + z * .95))
    for j in range(n):
        for i in range(n): bm.faces.new((W[i, j], W[i, j + 1], W[i + 1, j + 1], W[i + 1, j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('munt', bm, 'sorra', True, L)

    # ── El que només tapa la llum (no s'exporta): les altres parets i el taller, amb el forat de l'escala
    T = TAPA; g = 'obra'
    b((U0 + U1) / 2, -.2, 0, U1 - U0 + 1, .2, V1 - V0 + 1, g, 0, on=T)      # sota terra: si no, el peu de les parets hi veu el cel
    def mur(eix, a, z, o_, fo):
        x = a; f = lambda s0, s1, y0, y1: (b((s0 + s1) / 2, y0, o_, s1 - s0, y1 - y0, .28, g, 0, on=T) if eix == 'u' else b(o_, y0, (s0 + s1) / 2, .28, y1 - y0, s1 - s0, g, 0, on=T)) if s1 > s0 and y1 > y0 else None
        for m_, w, y0, y1 in fo: f(x, m_ - w / 2, 0, 3); f(m_ - w / 2, m_ + w / 2, 0, y0); f(m_ - w / 2, m_ + w / 2, y1, 3); x = m_ + w / 2
        f(x, z, 0, 3)
    mur('u', .8, 5, 3.36, [(2.6, 1.2, 1, 2)]); mur('u', .8, 5, -3.36, [(2, 1.2, 1.4, 2.2)]); mur('v', -3.2, 3.2, 4.86, []); b(0, 3.01, 0, 3.4, .2, 7, g, 0, on=T); b(-2.5, 3.01, 0, 5, .2, 7, g, 0, on=T); b(2.6, 3.01, 0, 1.8, .2, 7, g, 0, on=T); b(4.2, 3.01, 1.95, 1.6, .2, 3.1, g, 0, on=T)
    b(2.9, -.2, 0, 4.1, .19, 6.6, g, 0, on=T); b(4.05, 0, -1.4, 1.3, 1.6, 3., g, 0, on=T)


# ─── Llum, render i bake ───────────────────────────────────────────────────────

def mon(aire):
    """El cel, com el del joc: `aire` 1 = ara; 0 = quan la Draga ja s'ha endut l'aire."""
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputWorld'); bg = t.nodes.new('ShaderNodeBackground'); t.links.new(bg.outputs[0], o.inputs[0])
    tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0]); cr = t.nodes.new('ShaderNodeValToRGB'); t.links.new(sp.outputs[2], cr.inputs[0])
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; t.links.new(sp.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], cr.inputs[0]); e = cr.color_ramp.elements
    ter, hor, zen = ('#8d8980', '#c9d2d8', '#6f86a2') if aire else ('#8a857b', '#39414a', '#05070c')
    e[0].position = .46; e[0].color = lin(ter); e[1].position = .52; e[1].color = lin(hor); x = e.new(.95); x.color = lin(zen); t.links.new(cr.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 2.6 if aire else .5
    return bg


def sol():
    l = bpy.data.lights.new('sol', 'SUN'); l.angle = math.radians(.6); l.color = (1, .95, .86); o = bpy.data.objects.new('sol', l); S.collection.objects.link(o); o.rotation_euler = SOL.to_track_quat('Z', 'Y').to_euler(); return o


def camera():
    c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(FOV); c.clip_start = .05; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; o.location = P(*CAM)
    m = P(-1.6, 1., -.6).lerp(P(*MIRA), .72); o.rotation_euler = (m - o.location).to_track_quat('-Z', 'Y').to_euler(); S.render.resolution_x, S.render.resolution_y = 1600, 900


def cycles(n):
    S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    S.cycles.device = 'GPU'; S.cycles.samples = n; S.cycles.use_denoising = True; S.cycles.max_bounces = 10; S.cycles.diffuse_bounces = 8; S.cycles.sample_clamp_indirect = 6
    S.view_settings.view_transform = 'AgX'


def aplica(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)


def uneix(objs, nom):
    textos.recull(nom, objs)
    for o in objs: aplica(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = nom; o.data.name = nom; return o


ESCALA = None                                                      # (cantimplora.py) material → quants texels li toquen: 1, com els altres
def desplega(objs, marge):
    textos.nomes()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); uv = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = uv; uv.active_render = True
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:                                                  # el sostre i les bigues gairebé no es veuen: menys texels
        d, uv = o.data, o.data.uv_layers['bake'].data; nm = [s.material.name for s in o.material_slots]
        for p in d.polygons:
            if nm[p.material_index].startswith(('sostre', 'biga')) and (p.center.z > 2.7 or p.center.z < .1):
                for l in p.loop_indices: uv[l].uv *= .45
            elif ESCALA and (e := ESCALA(nm[p.material_index])) != 1:
                for l in p.loop_indices: uv[l].uv *= e
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=marge, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')


SAGNA = None                                                       # (zona.py, cou)
def cuina_(objs, nom, mida, tipus, mode='surt', colorspace='sRGB', flotant=False, marge=None, **k):
    textos.nomes(); textos.desa(textos.NOMS); im = bpy.data.images.new(nom, mida, mida, float_buffer=flotant); im.colorspace_settings.name = 'Linear Rec.709' if flotant else colorspace
    for m in {s.material for o in objs for s in o.material_slots}:
        t = m.node_tree; n = t.nodes.get('_bake') or t.nodes.new('ShaderNodeTexImage'); n.name = '_bake'; n.image = im; t.nodes.active = n
        uv = t.nodes.get('_uv') or t.nodes.new('ShaderNodeUVMap'); uv.name = '_uv'; uv.uv_map = 'bake'; t.links.new(uv.outputs[0], n.inputs[0])
        t.links.new(t.nodes['bsdf' if mode == 'surt' else mode].outputs[0], t.nodes['surt'].inputs[0])
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; print('bake', nom, flush=True)
    bpy.ops.object.bake(type=tipus, margin=marge or SAGNA or (24 if im.size[0] > 2048 else 12), margin_type='EXTEND', use_clear=True, **k); return im


def desa(im, nom, q=90):
    if '--retols' in ARGS: return
    s = S.render.image_settings; im.filepath_raw = os.path.join(OUT, nom); im.file_format = 'WEBP'; im.save(filepath=os.path.join(OUT, nom), quality=q)


def pix(im): a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)


def dibuix():
    """Les UV no surten mai iguals, així que no es refà res: cada cara del cuina.glb pren el material de la cara de fes() que té al mateix lloc."""
    from mathutils.bvhtree import BVHTree
    estil_dibuix(); FES(); ref = {'fix': uneix(FIX, 'r_fix'), **{n: uneix(l, 'r_' + n) for n, l in MOB.items()}}
    abans = set(S.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, NOM + '.glb')); nous = {o.name: o for o in S.objects if o not in abans and o.type == 'MESH'}
    for n, o in nous.items():
        r = ref[n].data; arbre = BVHTree.FromPolygons([ref[n].matrix_world @ v.co for v in r.vertices], [tuple(p.vertices) for p in r.polygons]); d = o.data; d.uv_layers[0].name = 'bake'; d.materials.clear(); lluny = 0
        for m in r.materials: d.materials.append(m)
        uv = d.uv_layers.new(name='dibuix')
        for p in d.polygons:
            c = o.matrix_world @ p.center; q = arbre.find_nearest_range(c, .004) or [arbre.find_nearest(c)]; lluny += q[0][3] > .004
            p.material_index = r.polygons[min(q, key=lambda h: round(h[3], 4) - .001 * abs(h[1].dot(p.normal)))[2]].material_index
        for l in d.loops: q = d.vertices[l.vertex_index].co; w = o.matrix_world @ q; uv.data[l.index].uv = ((w.x - PAPER[0]) / PAPER[2], (w.z - PAPER[1]) / PAPER[3])
        print('DIBUIX', n, len(d.polygons), 'cares sense parella:', lluny, flush=True)
    for o in ref.values(): o.hide_render = True
    cycles(4); D = 1024 if RAPID else 4096
    desa(cuina_([nous['fix']], 'color_d', D // 2, 'EMIT', 'color'), 'color_d.webp', 90); desa(cuina_([o for n, o in nous.items() if n != 'fix'], 'mobils_d', 1024, 'EMIT', 'color'), 'mobils_d.webp', 90)


def main():
    if '--dibuix' in ARGS: return dibuix()
    FES()
    if '--render' in ARGS:
        mon('--sec' not in ARGS); s = sol(); s.data.energy = 3.1 if '--sec' not in ARGS else 3.8; camera(); cycles(48 if RAPID else 160); S.view_settings.exposure = 1.65
        for n in AMAGA:
            for l in MOB[n]: l.hide_render = True
        S.render.filepath = os.path.join(ARGS[ARGS.index('--render') + 1], NOM + '.png'); bpy.ops.render.render(write_still=True); return
    os.makedirs(OUT, exist_ok=True)
    tot = uneix(FIX, 'fix'); tapa = uneix(TAPA, 'tapa'); camera(); cycles(16)
    for n, l in MOB.items(): MOB[n] = uneix(l, n)
    # les cares que la càmera no veurà mai, a part: fan ombra i reboten llum, però no es texturen ni s'exporten
    cam = P(*CAM); bpy.ops.object.select_all(action='DESELECT'); tot.select_set(True); bpy.context.view_layer.objects.active = tot
    for p in tot.data.polygons: p.select = (cam - p.center).dot(p.normal) < -.002 and not GUARDA(p)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
    for p in tot.data.polygons: p.select = (cam - p.center).dot(p.normal) < -.002 and not GUARDA(p)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    ocult = next(o for o in bpy.context.selected_objects if o is not tot); ocult.name = 'ocult'
    desplega([tot], .0014); mobils = list(MOB.values()); desplega(mobils, .004)
    D = 1024 if RAPID else 4096
    col = cuina_([tot], 'color', D, 'EMIT', 'color'); desa(col, 'color.webp', 90); rug = cuina_([tot], 'rugositat', D // 4, 'EMIT', 'rug', 'Non-Color'); desa(rug, 'rugositat.webp', 88)
    nor = cuina_([tot], 'normal', D // 2, 'NORMAL', colorspace='Non-Color', normal_space='TANGENT'); desa(nor, 'normal.webp', 90)
    cm = cuina_(mobils, 'mobils', 1024, 'EMIT', 'color'); desa(cm, 'mobils.webp', 88)
    for m in {s.material for o in mobils for s in o.material_slots}: m.node_tree.links.new(m.node_tree.nodes['bsdf'].outputs[0], m.node_tree.nodes['surt'].inputs[0])      # si no, els materials que només són al que es mou fan llum (la cuina d'ara es va coure així)
    for n in AMAGA: MOB[n].hide_render = True
    s = sol(); S.render.bake.view_from = 'ACTIVE_CAMERA'
    for k, (aire, esol) in enumerate(((1, 3.1), (0, 3.8)), 1):
        cycles(24 if RAPID else 220); d = D if k == 1 else D // 2
        mon(aire); s.hide_render = True; a = pix(cuina_([tot], f'cel{k}', d, 'COMBINED', flotant=True, pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'TRANSMISSION', 'EMIT'}))
        mon(aire).inputs[1].default_value = 0; s.hide_render = False; s.data.energy = esol; e = pix(cuina_([tot], f'sol{k}', d, 'COMBINED', flotant=True, pass_filter={'INDIRECT', 'DIFFUSE', 'GLOSSY', 'TRANSMISSION'}))
        x = np.clip(a[..., :3] + e[..., :3], 0, None); print('llum', k, 'mitjana', x.mean(), 'p99', np.percentile(x, 99), flush=True)
        os.makedirs(os.path.join(AQUI, 'cache'), exist_ok=True); np.save(os.path.join(AQUI, 'cache', f'{NOM}-llum{k}.npy'), x.astype(np.float16))    # per tornar-la a desar sense recuinar
        y = np.clip(x / ESCALA_LLUM, 0, 1); y = y ** (1 / 3.2); y += (np.random.default_rng(1).random(y.shape) - .5) / 255
        im = bpy.data.images.new(f'llum{k}', d, d); im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(np.concatenate([y, np.ones((d, d, 1))], 2).astype(np.float32).ravel()); desa(im, f'llum{k}.webp', 95)
    # el glb: només formes i UV; les textures les posa el joc
    nu = bpy.data.materials.new('nu')
    for o in [tot, *mobils]:
        o.data.materials.clear(); o.data.materials.append(nu)
        for uv in [u for u in o.data.uv_layers if u.name != 'bake']: o.data.uv_layers.remove(uv)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in [tot, *mobils]]
    for n in AMAGA: MOB[n].hide_render = False
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, NOM + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print(NOM, 'cares', len(tot.data.polygons), 'mòbils', sum(len(o.data.polygons) for o in mobils))


if __name__ == '__main__': main()      # (carrer.py en fa servir les eines)
