"""
La presa de la Kessel: formigó amb les marques de tots els nivells que ha tingut l'aigua, les comportes, la caseta de control, els talussos
que la lliguen a la vall i, a baix, la porta que l'aigua tapava.

    blender -b -P models/presa.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/presa.py                                                 public/presa: presa.glb i les textures

Coordenades: x al llarg de la presa, y l'alçada de debò (la del joc), z cap al llac; l'origen, a PRESA (mides.ts). Es modela dreta i `GIR` la posa
de cara a la nau, com a lloc.ts. El fons del llac és a y = 2; al començament del joc l'aigua arriba a 12, i al final, a 5,6.
"""
import math, os, sys, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
import carrer as K
from cuina import G, M, P, S, b, torn, tub, tela, obj
from carrer import F
from textos import text

MUR, TALUS, TAPA = [], [], []
C.LLEU = True
GIR = math.atan2(-40 - 268, 230 + 242); POSE = Matrix.Rotation(GIR, 4, 'Y')
TOP, PX, PY = 23., 5.5, 7.                                         # la coronació; la porta: centre i llindar
rnd = random.Random(4)
LLETRES = {}


def mascara():
    """KESSEL pintat a la paret, una lletra per tram: es dibuixa a una imatge (una lletra enganxada a 500 m parpellejaria)."""
    if LLETRES: return LLETRES['im']
    w, h = 1320, 120; a = np.zeros((h, w), np.float32); yy, xx = np.mgrid[0:h, 0:w]; px, py = (xx + .5) / 20 - 33, (yy + .5) / 20      # 66 × 6 m, a 20 píxels per metre
    for k, t in enumerate('KESSEL'):
        cu = bpy.data.curves.new('l', 'FONT'); cu.body = t; cu.size = 6.6; cu.align_x = 'CENTER'; cu.resolution_u = 5; o = bpy.data.objects.new('l', cu); S.collection.objects.link(o); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
        for tr in me.loop_triangles:
            q = [(me.vertices[i].co.x * 1.12 - 27.5 + 11 * k, me.vertices[i].co.y + .6) for i in tr.vertices]; d = lambda A, B: (B[0] - A[0]) * (py - A[1]) - (B[1] - A[1]) * (px - A[0]); e = [d(q[0], q[1]), d(q[1], q[2]), d(q[2], q[0])]
            a[((e[0] >= 0) & (e[1] >= 0) & (e[2] >= 0)) | ((e[0] <= 0) & (e[1] <= 0) & (e[2] <= 0))] = 1
        bpy.data.objects.remove(o)
    im = bpy.data.images.new('lletres', w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.stack([a, a, a, np.ones_like(a)], 2).ravel()); im.pack(); LLETRES['im'] = im; return im


def nivells(g, z, n1, n2, col):
    """Les marques de l'aigua: calç blanca on s'ha aturat, llim fosc i verdet a sota."""
    zz = g.op('ADD', z, g.op('MULTIPLY', g.op('SUBTRACT', n1, .5), .35))
    col = g.mes(g.op('MULTIPLY', g.rampa(zz, 17.2, 12.2), .35), col, '#b9b3a2')
    baix = g.rampa(zz, 12.15, 11.75); col = g.mes(g.op('MULTIPLY', baix, .88), col, g.mes(g.rampa(n2, .35, .68), '#3a3c34', '#6b675a'))
    col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', baix, g.rampa(n1, .48, .66)), .55), col, '#46543c')
    for y, q in ((16.9, .35), (14.1, .40), (12.05, .95), (9.4, .30), (7.9, .22), (5.7, .55)):
        l = g.op('MULTIPLY', g.rampa(zz, y - .30, y - .02), g.rampa(zz, y + .10, y + .03)); col = g.mes(g.op('MULTIPLY', l, g.op('MULTIPLY', q, g.rampa(n2, .30, .55))), col, '#cfcabb')
    return g.mes(g.rampa(zz, 4.4, 2.6, 0, .8), col, g.mes(n2, '#5b5346', '#7d7364'))


def mats():
    K.mats()
    for nom, a, b_, lletres in (('formigo', '#8f8b82', '#aaa59a', True), ('formigo2', '#7d7a73', '#9b968b', False)):
        g = G(nom); x, y, z = Z.loc(g); n0, n1, n2, n3 = g.soroll(.09, 5), g.soroll(.6, 8, .65), g.soroll(2.6, 8, .7), g.soroll(.3, 7, .6)
        col = g.mes(g.rampa(n0, .35, .65), a, b_); col = g.mes(g.rampa(n2, .48, .74, 0, .5), col, '#6f6b62')
        wn = g.n('ShaderNodeTexWhiteNoise'); c = g.n('ShaderNodeCombineXYZ'); g.l(g.op('FLOOR', g.op('DIVIDE', x, 2.2)), c.inputs[0]); g.l(g.op('FLOOR', g.op('DIVIDE', z, 1.15)), c.inputs[1]); g.l(c.outputs[0], wn.inputs[0]); col = g.mes(g.op('MULTIPLY', wn.outputs['Value'], .28), col, '#77726a')     # cada encofrat
        jt = 0.
        for q, p in ((x, 2.2), (z, 1.15)): d = g.op('SUBTRACT', .5, g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('DIVIDE', q, p)), .5))); r = g.rampa(d, .045 / p, .015 / p); jt = g.op('MAXIMUM', jt, r) if hasattr(jt, 'node') else r
        col = g.mes(g.op('MULTIPLY', jt, .38), col, '#4e4a43')
        if lletres:
            v = g.n('ShaderNodeCombineXYZ'); g.l(g.op('DIVIDE', g.op('ADD', x, 33.), 66.), v.inputs[0]); g.l(g.op('DIVIDE', g.op('SUBTRACT', z, 13.9), 6.), v.inputs[1]); t = g.n('ShaderNodeTexImage', image=mascara(), extension='CLIP'); g.l(v.outputs[0], t.inputs[0])
            cara = g.rampa(g.op('MULTIPLY', y, -1.), 3.9, 3.95); queda = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', n1, .5)), .86, .76); col = g.mes(g.op('MULTIPLY', g.op('MULTIPLY', t.outputs[0], cara), g.op('MULTIPLY', queda, .85)), col, '#b5523f')
        st = g.n('ShaderNodeTexNoise'); st.inputs['Detail'].default_value = 5; c = g.n('ShaderNodeCombineXYZ'); g.l(g.op('MULTIPLY', x, 1.5), c.inputs[0]); g.l(y, c.inputs[1]); g.l(g.op('MULTIPLY', z, .07), c.inputs[2]); st.inputs['Scale'].default_value = 1.; g.l(c.outputs[0], st.inputs['Vector'])
        re = g.op('MULTIPLY', g.rampa(st.outputs[0], .50, .70), g.rampa(z, 11., 22.5, .25, 1.)); col = g.mes(g.op('MULTIPLY', re, .62), col, '#3f3c36'); col = g.mes(g.op('MULTIPLY', g.rampa(st.outputs[0], .36, .26), .45), col, '#c4bfb0')
        col = nivells(g, z, n1, n2, col)
        w = g.n('ShaderNodeVectorMath', operation='ADD'); nn = g.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = .5; g.l(g.pos, nn.inputs['Vector']); g.l(g.pos, w.inputs[0]); sc = g.n('ShaderNodeVectorMath', operation='SCALE'); g.l(nn.outputs[1], sc.inputs[0]); sc.inputs['Scale'].default_value = 2.2; g.l(sc.outputs[0], w.inputs[1])
        vq = g.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vq.inputs['Scale'].default_value = .11; g.l(w.outputs[0], vq.inputs['Vector']); esq = g.op('MULTIPLY', g.rampa(vq.outputs[0], .006, .0), g.rampa(n3, .48, .58)); col = g.mes(g.op('MULTIPLY', esq, .85), col, '#2c2925')
        M[nom] = g.fi(col, .92, g.op('SUBTRACT', g.op('ADD', g.op('MULTIPLY', n2, .5), g.op('MULTIPLY', wn.outputs['Value'], .25)), g.op('ADD', jt, esq)), .05, brut=.6, pols=.5)
    def acer(nom, a, b_, rov, q=.5):
        g = G(nom); x, y, z = Z.loc(g); n1, n2 = g.soroll(.9, 7, .65), g.soroll(5, 8, .7); col = g.mes(g.rampa(n1, .35, .65), a, b_); ro = g.rampa(g.op('ADD', g.op('ADD', n2, g.op('MULTIPLY', g.vora(.05), .2)), g.rampa(z, 13., 6., 0, .10)), .70 - .16 * q, .76 - .16 * q)
        col = g.mes(ro, col, g.mes(n2, rov, '#8a5230')); col = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(1., 4, .6, estira=(5, 5, .25)), .5, .7), .5), col, '#4a3020'); M[nom] = g.fi(col, .6, g.op('MULTIPLY', ro, n2), .01, brut=.7, pols=.4)
    acer('comporta', '#4d6f79', '#658a92', '#5a3322', .55); acer('porta', '#a5543c', '#bf6a4c', '#4a2b1e', .7); acer('ferral', '#3b3d3f', '#55575a', '#5d3826', .6); acer('groc', '#b98a2c', '#d1a13d', '#5a3826', .5)
    g = G('franges'); x, y, z = Z.loc(g); f = g.rampa(g.op('ABSOLUTE', g.op('SUBTRACT', g.op('FRACT', g.op('MULTIPLY', g.op('ADD', x, z), 1.1)), .5)), .24, .26); n2 = g.soroll(4, 8, .7); M['franges'] = g.fi(g.mes(g.rampa(n2, .50, .62), g.mes(f, '#c39a3a', '#2b2a29'), '#6a5a48'), .7, n2, .006)
    for nom, a, b_ in (('talus', '#6b655b', '#8d8577'), ('roca', '#5d5850', '#8a8275')):
        g = G(nom); x, y, z = Z.loc(g); n1, n2 = g.soroll(.5, 8, .68), g.soroll(3.2, 8, .7); col = g.mes(g.rampa(n1, .34, .66), a, b_); col = g.mes(g.rampa(n2, .5, .75, 0, .6), col, '#4c473f'); col = nivells(g, z, n1, n2, col) if nom == 'roca' else g.mes(g.rampa(g.op('ADD', z, g.op('MULTIPLY', n1, 1.2)), 12.8, 12.3, 0, .6), col, '#4b463c'); M[nom] = g.fi(col, .95, g.op('ADD', n1, n2), .12 if nom == 'talus' else .05, brut=.7, pols=.5)


def mur():
    f = F(0, 0, 0, MUR); d = F(0, 0, math.pi, MUR)
    # els paraments, amb el forat de la porta; el de darrere, llis
    for x0, x1, y0, y1 in ((-48, PX - 2.7, 0, TOP), (PX + 2.7, 48, 0, TOP), (PX - 2.7, PX + 2.7, 0, PY), (PX - 2.7, PX + 2.7, PY + 4.1, TOP)):
        n = max(1, round((x1 - x0) / 12)); [f.quad(x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n, y0, y1, 4., 'formigo') for k in range(n)]
    d.quad(-48, 48, 0, TOP, 4., 'formigo2')
    for k in (1, 3): f.costat(k).quad(-4, 4, 0, TOP, 48, 'formigo2')
    # contraforts que s'eixamplen cap a baix, i dues cornises
    for k in range(-4, 5):
        x = k * 11; b(x, 0, 4.3, 1.4, TOP - 1.2, 1.2, 'formigo2', .06, on=MUR); b(x, 0, 4.75, 2.0, 4.6, 1.9, 'formigo2', .12, on=MUR); b(x, 4.6, 4.6, 1.7, .5, 1.5, 'formigo2', .15, on=MUR); b(x, TOP - 1.9, 4.45, 1.9, .9, 1.7, 'formigo2', .1, on=MUR)
    for k in range(-4, 4):
        for y, h in ((20.6, .45),) + (((12.9, .30),) if k != 0 else ()): b(k * 11 + 5.5, y, 4.15, 9.6, h, .55, 'formigo2', .05, on=MUR)
    # la coronació: volada, ampit, barana i fanals
    b(0, TOP - .35, 0, 97, .55, 10.6, 'formigo2', .08, on=MUR); b(0, TOP + .2, 4.95, 97, .75, .35, 'formigo2', .04, on=MUR)
    for x in [-47 + 2.35 * k for k in range(41)]: b(x, TOP + .2, -4.9, .08, 1.15, .08, 'ferral', 0, on=MUR); b(x, TOP + .95, 4.95, .08, .55, .08, 'ferral', 0, on=MUR)
    for y, z in ((1.33, -4.9), (.8, -4.9), (1.5, 4.95)): tub([(-47, TOP + y, z), (47, TOP + y, z)], .04, 'ferral', MUR, n=8)
    for k, x in enumerate((-44, -33, 0, 11, 22, 33, 44)): gx = .9 if k != 3 else 2.2; tub([(x, TOP + .2, 4.4), (x + (.0 if k != 3 else .9), TOP + 4.6, 4.4), (x, TOP + 5.2, 4.9), (x, TOP + 5.1, 6.2)], .07, 'ferral', MUR, .5, 8); torn(x, TOP + 4.82, 6.1, [(.34, 0), (.30, .12), (.10, .26), (0, .28)], 'esmalt', 16, None, MUR)


def porta():
    """El marc de formigó, el passadís i la porta d'acer que algú va tancar; l'escala que hi pujava des del fons de la vall."""
    q = F(PX, 0, 0, MUR); y0, y1 = PY, PY + 4.1
    for s in (-1, 1): q.b(s * 3.35, 6.9, 4.6, 1.3, 5., 1.6, 'formigo2', .08); q.b(s * 2.72, y0, 3., .06, 4.1, 3.6, 'formigo2', 0)
    q.b(0, y1, 4.6, 5.45, .9, 1.6, 'formigo2', .08); q.b(0, y1, 3., 5.4, .06, 3.6, 'formigo2', 0); q.b(0, y0 - .5, 3.6, 5.45, .5, 4.6, 'formigo2', .06); q.b(0, y1 + .85, 4.9, 8.6, .35, 2.6, 'formigo2', .08)
    for s in (-1, 1):                                             # dues fulles d'acer amb nervis
        q.b(s * 1.33, y0, 2.55, 2.64, 4.1, .16, 'porta', .03)
        for k in range(5): q.b(s * 1.33, y0 + .25 + k * .86, 2.72, 2.5, .13, .22, 'porta', .02)
        for x in (.18, 1.33, 2.5): q.b(s * x, y0 + .1, 2.70, .14, 3.9, .18, 'porta', .02)
        for k in range(3): q.b(s * 2.62, y0 + .5 + k * 1.4, 2.8, .18, .5, .3, 'ferral', .02)
    q.b(0, y0, 2.85, .12, 4.1, .14, 'ferral', .02); tub([(PX + math.cos(a) * .62, y0 + 1.9 + math.sin(a) * .62, 3.15) for a in [2 * math.pi * k / 28 for k in range(29)]], .06, 'groc', MUR, .02, 8)
    for k in range(3): a = k * math.pi / 3 + .3; tub([(PX - math.cos(a) * .6, y0 + 1.9 - math.sin(a) * .6, 3.15), (PX + math.cos(a) * .6, y0 + 1.9 + math.sin(a) * .6, 3.15)], .04, 'groc', MUR, n=8)
    torn(PX, y0 + 1.9, 2.8, [(.16, 0), (.16, .42), (0, .44)], 'ferral', 16, (0, 0, 1), MUR)
    for s in (-1, 1): q.b(s * 2.95, y0, 5.44, .35, 4.1, .10, 'franges', .01)
    q.b(0, y1 + .12, 5.45, 3.4, .62, .10, 'porta', .02); q.text(text('kessel'), 0, y1 + .43, 5.52, .46, 'lletra')
    for s in (-1, 1): q.b(s * 2.2, y1 + .38, 5.55, .28, .28, .25, 'ferral', .03); torn(PX + s * 2.2, y1 + .52, 5.6, [(.16, 0), (.16, .2), (.10, .28), (0, .3)], 'vermell', 14, (0, 0, 1), MUR)
    # el replà i l'escala, que baixa arran de la paret
    q.b(0, y0 - .55, 6.6, 6.4, .5, 2.6, 'formigo2', .05)
    for x, z in ((-2.6, 7.4), (2.6, 7.4)): q.b(x, 1., z, .6, y0 - 1.5, .6, 'formigo2', .05)
    # 19 graons iguals de 27 × 42 cm, del replà (6,95) fins al fang (1,55): els peus de l'Iri hi van un a un (desguas.ts, ESCALA_PORTA)
    n = 19
    for k in range(n): q.b(3.41 + k * .42, y0 - .35 - (k + 1) * .27, 6.7, .44, .30, 1.9, 'formigo2', .02)
    tela(lambda s, t: (PX + 3.2 + 8. * s, y0 - .55 - 5.15 * s - .35 * t, 5.75), 1, 1, 'formigo2', .25, MUR); tela(lambda s, t: (PX + 3.2 + 8. * s, y0 - .55 - 5.15 * s - .35 * t, 7.65), 1, 1, 'formigo2', .25, MUR)
    R = [(PX - 3.1, y0 + 1., 5.6), (PX - 3.1, y0 + 1., 7.8), (PX + 3.2, y0 + 1., 7.8), (PX + 11., y0 - 4., 7.8)]
    for h in (0, -.5): tub([(x, y + h, z) for x, y, z in R], .045, 'ferral', MUR, .1, 8)
    for k in range(6): b(PX - 3.1 + k * 1.25, y0 - .05, 7.8, .07, 1.05, .07, 'ferral', 0, on=MUR)
    for k in range(6): b(PX + 4.4 + k * 1.2, y0 - 1.45 - k * .79, 7.8, .07, 1.2, .07, 'ferral', 0, on=MUR)


def maquinaria():
    # dues comportes als trams de l'esquerra, amb els seus cargols
    for k in (-3, -2):
        q = F(k * 11 + 5.5, 0, 0, MUR)
        for s in (-1, 1): q.b(s * 3.1, 2.4, 4.5, .55, 9.2, 1.0, 'formigo2', .05)
        q.b(0, 11.4, 4.5, 6.75, .6, 1.1, 'formigo2', .06); q.b(0, 2.2, 4.35, 5.7, 5.2 if k != -3 else 4., .35, 'comporta', .03)
        for j in range(5 if k != -3 else 4): q.b(0, 2.7 + j * 1., 4.62, 5.6, .22, .30, 'comporta', .03)
        for x in (-1.9, 0, 1.9): q.b(x, 2.3, 4.6, .24, 4.9 if k != -3 else 3.7, .22, 'comporta', .03)
        for s in (-1, 1): tub([(k * 11 + 5.5 + s * 1.5, 7., 4.75), (k * 11 + 5.5 + s * 1.5, TOP + .6, 4.75)], .10, 'ferral', MUR, n=10)
        for s in (-1, 1): b(k * 11 + 5.5 + s * 1.5, TOP + .2, 4.2, .9, 1.1, 1.5, 'comporta', .06, on=MUR); c = (k * 11 + 5.5 + s * 1.5, TOP + .8); tub([(c[0] + math.cos(a) * .40, c[1] + math.sin(a) * .40, 3.28) for a in [2 * math.pi * j / 24 for j in range(25)]], .035, 'groc', MUR, .01, 8); [tub([(c[0] - math.cos(a) * .4, c[1] - math.sin(a) * .4, 3.28), (c[0] + math.cos(a) * .4, c[1] + math.sin(a) * .4, 3.28)], .022, 'groc', MUR, n=6) for a in (.4, 1.45, 2.5)]; tub([(*c, 3.24), (*c, 3.5)], .05, 'ferral', MUR, n=8)
        b(k * 11 + 5.5, TOP + .55, 4.0, 2.2, .35, .4, 'ferral', .03, on=MUR)
    # les preses de la dreta: reixes i canonades que s'enduien l'aigua
    for x, y in ((17.5, 5.4), (28.5, 5.4)):
        torn(x, y, 3.9, [(1.75, 0), (1.75, .9), (1.95, .9), (1.95, 1.25), (1.45, 1.25), (1.40, .3), (0, .3)], 'ferral', 36, (0, 0, 1), MUR)
        for k in range(16): a = 2 * math.pi * k / 16; torn(x + math.cos(a) * 1.7, y + math.sin(a) * 1.7, 5.1, [(.11, 0), (.11, .14), (0, .16)], 'ferral', 6, (0, 0, 1), MUR)
        for k in range(-3, 4): h = math.sqrt(1.4 ** 2 - (k * .4) ** 2); b(x + k * .4, y - h, 5.02, .07, 2 * h, .12, 'ferral', 0, on=MUR)
    tub([(35.5, TOP + 1.2, 5.6), (35.5, 14, 5.6), (35.5, 1.5, 5.6)], .62, 'comporta', MUR, .2, 24); tub([(35.5, TOP + 1.2, 5.6), (35.5, TOP + 3.6, 5.6), (35.5, TOP + 3.6, -7.)], .62, 'comporta', MUR, 1.2, 24)
    for y in (4, 8, 12, 16, 20): torn(35.5, y, 5.6, [(.64, 0), (.80, .01), (.80, .28), (.64, .3)], 'ferral', 24, None, MUR); b(35.5, y + .02, 4.6, 1.9, .24, 1.6, 'ferral', .03, on=MUR)
    for s in (-1, 1): tub([(44.5 + s * .25, 1.5, 4.35), (44.5 + s * .25, TOP + 1.3, 4.35)], .035, 'ferral', MUR, n=6)           # l'escala de gat
    for k in range(56): b(44.5, 2. + k * .38, 4.35, .5, .035, .035, 'ferral', 0, on=MUR)
    # l'escala de nivell, pintada: el que marcava quanta aigua quedava
    b(-5.5 + 1.8, 2.5, 4.08, .8, 18., .10, 'crema', 0, on=MUR)
    for k in range(36): b(-3.95 if k % 2 else -3.7, 2.6 + k * .5, 4.16, .4 if k % 2 else .9, .10, .03, 'vermell' if k in (32, 33) else 'negre', 0, on=MUR)
    # la caseta de control i la grua de dalt
    q = F(-16.5, -.4, 0, MUR); w, h, d = 8.5, 4.2, 5.2; y = TOP + .2
    q.b(0, y, 0, w, h, d, 'formigo2', .06); q.b(0, y + h, 0, w + 1.2, .35, d + 1.4, 'formigo2', .06); q.b(0, y + 1.5, d / 2 + .02, w - 1., 1.6, .06, 'vidrebrut', 0)
    for k in range(8): q.b(-w / 2 + .5 + k * (w - 1) / 7, y + 1.45, d / 2 + .08, .14, 1.7, .14, 'ferral', .01)
    for s in (-1, 1): g = q.costat(s); g.b(0, y + 1.5, w / 2 + .02, 2.6, 1.5, .06, 'vidrebrut', 0); g.b(0, y + 1.4, w / 2 + .05, 2.9, .12, .2, 'ferral', .01)
    tub([(-19, y + h, -1), (-19, y + h + 6.5, -1)], .06, 'ferral', MUR, n=8); [tub([(-19 - r, y + h + t, -1), (-19 + r, y + h + t, -1)], .03, 'ferral', MUR, n=6) for r, t in ((1.1, 4.4), (.8, 5.2), (.5, 6.))]; torn(-14.5, y + h + .35, .6, [(.3, 0), (.3, 1.1), (.45, 1.15), (.45, 1.3), (0, 1.5)], 'ferral', 16, None, MUR)
    for x in (24.2, 30.8):
        for z in (-3.2, 3.2): tub([(x, y, z), (x * .96 + 27.5 * .04, y + 6.2, z * .8)], .14, 'groc', MUR, n=8)
        tub([(x * .96 + 27.5 * .04, y + 6.2, -2.6), (x * .96 + 27.5 * .04, y + 6.2, 2.6)], .14, 'groc', MUR, n=8); tub([(x, y + .3, -3.2), (x * .97 + .8, y + 5.6, 2.5)], .07, 'groc', MUR, n=6)
    b(27.5, y + 6.1, 2.2, 8.6, .55, .4, 'groc', .03, on=MUR); b(27.5, y + 6.1, -2.2, 8.6, .55, .4, 'groc', .03, on=MUR); b(26.2, y + 6.5, .8, 1.5, .9, 5.4, 'ferral', .05, on=MUR); tub([(26.2, y + 6.4, 3.3), (26.2, y - 3.8, 6.2)], .035, 'ferral', MUR, n=6); tub([(26.2, y + 6.4, 3.3), (26.2, y + 6.4, 6.2), (26.2, y - 4.2, 6.2)], .035, 'ferral', MUR, n=6); b(26.2, y - 4.9, 6.2, .5, .7, .35, 'groc', .08, on=MUR)


def carena(x, x1, y1):
    """L'alçada del camí de dalt del talús: arrenca arran de la coronació (hi ha de poder passar l'Iri) i baixa fins a la falda."""
    return TOP + .2 + (y1 - TOP - .2) * max(0, (x - 48.6) / (x1 - 48.6)) ** .9


def darrere():
    """El parament d'avall: contraforts, el desguàs d'on surt el rierol, amb la seva solera, i una escala de gat."""
    for k in range(-4, 5):
        if k == 0: continue
        x = k * 11; b(x, -1.5, -4.5, 1.6, TOP - .3, 1.6, 'formigo2', .06, on=MUR); b(x, -1.5, -5.3, 2.2, 9.5, 2.6, 'formigo2', .12, on=MUR); b(x, 8., -4.9, 1.9, .5, 2.0, 'formigo2', .15, on=MUR)
    for k in (-4, -3, -2, 1, 2, 3): b(k * 11 + 5.5, 15.4, -4.15, 9.4, .45, .55, 'formigo2', .05, on=MUR)
    b(0, -1.5, -4.9, 9., 8.2, 2., 'formigo2', .12, on=MUR); b(0, 6.7, -5.1, 9.8, .5, 2.8, 'formigo2', .08, on=MUR)
    for x in (-2.5, 0, 2.5):
        torn(x, 2.6, -5.8, [(.85, 0), (.85, .5), (1.05, .5), (1.05, .78), (.74, .78), (.70, .1), (0, .1)], 'ferral', 30, (0, 0, -1), MUR)
        for k in range(12): a = 2 * math.pi * k / 12; torn(x + math.cos(a) * .93, 2.6 + math.sin(a) * .93, -6.5, [(.07, 0), (.07, .12), (0, .13)], 'ferral', 6, (0, 0, -1), MUR)
        for k in range(-2, 3): h = math.sqrt(.70 ** 2 - (k * .26) ** 2); b(x + k * .26, 2.6 - h, -6.5, .05, 2 * h, .05, 'ferral', 0, on=MUR)
    b(0, -1.8, -10., 9., 2.3, 9., 'formigo2', .1, on=MUR)
    for s in (-1, 1): b(s * 5., -1.8, -10., 1.1, 5., 10., 'formigo2', .12, on=MUR)
    for k in range(5): b(-3 + k * 1.5, .5, -13.2, .7, .7, .8, 'formigo2', .08, on=MUR)
    q = F(0, 0, math.pi, MUR); q.b(0, 5.3, 5.95, 3.2, .7, .08, 'porta', .02); q.text(text('perillSobtada'), 0, 5.62, 6.0, .20, 'lletra')
    for s in (-1, 1): tub([(-22 + 5.5 + s * .25, -.5, -4.3), (-22 + 5.5 + s * .25, TOP + 1.3, -4.3)], .035, 'ferral', MUR, n=6)
    for k in range(60): b(-16.5, .2 + k * .38, -4.3, .5, .035, .035, 'ferral', 0, on=MUR)


def talussos():
    """Els dos talussos d'escullera, de la punta de la presa a la falda. (1999: després d'exportar, `node models/assenta-roques.mjs`, que hi enfonsa els blocs.)"""
    for s, x1, y1 in ((-1, 94, 12.5), (1, 92, 13.5)):
        bm = bmesh.new(); V = []; nx, nz = 60, 44
        for j in range(nz + 1):
            t = j / nz * 2 - 1; V.append([])
            for i in range(nx + 1):
                x = 36. + (x1 - 36.) * i / nx; x = 48.6 if abs(x - 48.6) < (x1 - 36.) / nx / 2 else x; c = carena(x, x1, y1); ample = 4.6 * (1 - .4 * i / nx); z = t * (ample + 28); la = math.hypot(max(0, abs(z) - ample), max(0, 48.6 - x) * 2.4); y = c - la * .72 + (1.1 * noise.noise(Vector((x * .22 * s, z * .22, 1))) + .5 * noise.noise(Vector((x * .8 * s, z * .8, 5)))) * min(1, la / 2)
                V[-1].append(bm.verts.new(P(s * x, max(-2, y), z)))
        for j in range(nz):
            for i in range(nx): bm.faces.new((V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if sum(f.normal.z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        obj('talus', bm, 'talus', True, TALUS)
        for k in range(300):
            x = 38 + (x1 - 40) * rnd.random() ** 1.2; c = carena(x, x1, y1); la = rnd.random() ** .8 * 24; y = c - math.hypot(la, max(0, 48.6 - x) * 2.4) * .72
            if y > 1.6:
                r = rnd.uniform(.5, 1.5); bloc(s * x, y, 4.6 * (1 - .4 * (x - 36) / (x1 - 36)) + r * 1.1 + la, r)
                # (1614) cap al capdamunt, els de tocar el llom fan nosa a qui hi baixa en línia recta (a peu s'hi aturava, i la bici s'hi encallava):
                # fora (sense canviar l'atzar, que les altres es quedin on eren)
                if x > 60 and la + r * 1.1 < 5.5: o = TALUS.pop(); bpy.data.objects.remove(o)
    for k in range(60): bloc(rnd.uniform(-46, 46), 2.05, 6.2 + abs(rnd.gauss(0, 4)), rnd.uniform(.2, .8))


def bloc(x, y, z, r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1); q = rnd.random() * 99; e = Vector((rnd.uniform(.7, 1.3), rnd.uniform(.7, 1.2), rnd.uniform(.5, .9)))
    for v in bm.verts: v.co = Vector([max(-.72, min(.72, k)) * 1.3 for k in v.co]) * (1 + .30 * noise.noise(v.co * 1.3 + Vector((q, 0, 0)))); v.co = Vector([a * b_ * r for a, b_ in zip(v.co, e)])
    bm.transform(Matrix.Translation(P(x, y, z)) @ Matrix.Rotation(rnd.random() * 6, 4, 'Z') @ Matrix.Rotation(rnd.uniform(-.5, .5), 4, 'X')); obj('bloc', bm, 'roca', False, TALUS)


def barca(u, v, gir):
    """Una barca enfonsada fa temps, que torna a sortir."""
    q = []; n = 18
    def costat(s, t): z = (t - .5) * 4.4; a = .78 * max(.02, 1 - abs(t * 2 - 1) ** 2.6) ** .6; h = .62 + .22 * abs(t * 2 - 1) ** 2; e = (s - .5) * 2; return a * math.copysign(abs(e) ** .6, e), h * abs(e) ** 2.2, z
    tela(costat, 16, n, 'p_blau', .05, q)
    for z in (-.9, .5): b(0, .40, z, 1.35, .05, .26, 'fusta_u', .01, on=q)
    Z.recta(q, (.06, gir, .42), (u, 2.15, v)); MUR.extend(q)


def main():
    mats(); mur(); porta(); maquinaria(); darrere(); talussos(); barca(-3.5, 10.5, 1.1)
    C.pla((-400, 2, -400), (400, 2, -400), (400, 2, 400), (-400, 2, 400), 'polsm', TAPA)
    if TAPA[0].data.polygons[0].normal.z < 0: TAPA[0].data.flip_normals()
    Z.posa(MUR + TALUS, POSE)
    if '--render' in Z.ARGS:
        q = lambda x, y, z: tuple(POSE @ Vector((x, y, z)))
        Z.imatges({'tot': (q(-25, 14, 120), q(0, 13, 0), 50), 'porta': (q(-6, 5, 30), q(6, 9, 0), 42), 'final': (q(0, 48, 560), q(5.5, 9.3, 5), 5), 'dalt': (q(-40, 29, 24), q(-12, 22, 0), 50), 'darrere': (q(20, 8, -42), q(0, 7, -5), 60), 'cami': (q(64, 23.5, 1), q(30, 24, 0), 60), 'cami2': (q(-64, 23.5, 1), q(-30, 24, 0), 60), 'sobre': (q(8, 25, 1.5), q(40, 24, 0), 60)}); return
    Z.cou('presa', {'mur': ([C.uneix(MUR, 'mur')], 4096, None), 'talus': ([C.uneix(TALUS, 'talus')], 2048, None)}, mats, marge=.0007)


main()
