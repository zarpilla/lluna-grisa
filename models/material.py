"""
La pila de material d'obra de dalt de la presa: el que la Kessel hi ha pujat per aixecar-la fins al nivell «previst». Dues caixes de fusta, cinc canonades
i una lona lligada. L'Iri s'hi amaga quan algú mira per la finestra de la caseta (buidatge.ts, PILA): ha de fer més de 2 m d'alt.
Al mig i a y = 0; x, al llarg de la coronació, i z, cap al llac (per on treuen el cap les canonades).
    blender -b -P models/material.py -- --render carpeta [--rapid] [--nomes vista]
    TMPDIR=~/.cache blender -b -P models/material.py                             public/material
"""
import math, os, random, sys
import bpy, bmesh
from mathutils import noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import cuina as C
from peces_cisterna import caixa, rev, anell, tubx, en, R, V, GB, obj
from cuina import G, M
from metall import cou_oclusio, T

C.LLEU = True
P = {'pila': []}
RC, YC, ZC = .27, 1.10, (-1.2, 1.36)                    # les canonades: radi, on reposen i de z a z
TUBS = [(-.56, YC + RC), (0, YC + RC), (.56, YC + RC), (-.28, YC + RC * 2.72), (.28, YC + RC * 2.72)]


def mats():
    def fusta(nom, a, b_, eix):
        g = G(nom); n = g.soroll(2, 6); q = g.xyz()[eix]
        v = g.op('ADD', g.op('MULTIPLY', g.op('SINE', g.op('ADD', g.op('MULTIPLY', q, 210.), g.op('MULTIPLY', n, 14.))), .3), g.op('MULTIPLY', g.soroll(9, 8, .7), 1.6))
        M[nom] = g.fi(g.mes(g.rampa(v, .1, 1.5), a, b_), .88, v, .0012, gasta='#a8977c', quantgasta=.6, pols=.4, brut=.9)
    fusta('post', '#5f5344', '#857865', 2); fusta('llisto', '#4d4336', '#6f6250', 2)      # (vetes ajagudes; z de Blender, amunt)
    g = G('galva'); n1, n2 = g.soroll(1.6, 6), g.soroll(7, 9, .7); ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.015), .4)), .58, .72)
    M['galva'] = g.fi(g.mes(ro, g.mes(g.rampa(n1, .3, .7), '#5f686b', '#7b8486'), '#5e3a26'), .55, g.op('MULTIPLY', ro, n2), .002, .2, pols=.35, brut=.8)
    g = G('dins'); n = g.soroll(3, 8); M['dins'] = g.fi(g.mes(g.rampa(n, .3, .7), '#3a2820', '#5a3a28'), .9, n, .002, pols=0, brut=.9)
    g = G('lona'); n1, n2 = g.soroll(1.3, 7), g.soroll(9, 7, .7); col = g.mes(g.rampa(n1, .3, .7), '#5f6349', '#7b7d5e'); col = g.mes(g.op('MULTIPLY', g.rampa(n2, .55, .72), .45), col, '#46483a')
    M['lona'] = g.fi(col, .85, g.op('ADD', n2, g.op('MULTIPLY', g.soroll(120, 3), .3)), .0015, gasta='#9b9a80', quantgasta=.5, pols=.55, brut=.8)
    g = G('corda'); n = g.soroll(40, 5); M['corda'] = g.fi(g.mes(g.rampa(n, .3, .7), '#9a8b68', '#bcae8a'), .95, n, .002, pols=.2, brut=.7)
    g = G('acer'); n = g.soroll(12, 5); M['acer'] = g.fi(g.mes(g.rampa(n, .3, .7), '#4a4a48', '#6a5142'), .6, n, .0008, .3, pols=.2, brut=.8)


def caixes(on):
    """Tres travesses i, a sobre, dues caixes de posts amb els seus marcs."""
    rnd = random.Random(4)
    for z in (-1.0, 0, 1.0): caixa((rnd.uniform(-.02, .02), .06, z), (1.9, .12, .14), 'llisto', on, bis=.01)
    for zc in (-.6, .6):
        en(T(rnd.uniform(-.015, .015), .12, zc) @ R(rnd.uniform(-.015, .015), 'y')); W, H, D = 1.72, .96, 1.14
        caixa((0, H / 2, 0), (W - .07, H - .04, D - .07), 'dins', on, bis=.01)
        for k in range(6):
            y = .02 + (k + .5) * (H - .04) / 6; h = (H - .04) / 6 - .012
            for s in (-1, 1):
                caixa((rnd.uniform(-.006, .006), y, s * (D / 2 - .03)), (W - .02, h, .025), 'post', on, R(rnd.uniform(-.004, .004)), bis=.004)
                caixa((s * (W / 2 - .03), y, rnd.uniform(-.006, .006)), (.025, h, D - .02), 'post', on, R(rnd.uniform(-.004, .004), 'x'), bis=.004)
        for k in range(7): caixa((-W / 2 + (k + .5) * W / 7, H - .012, 0), (W / 7 - .012, .026, D), 'post', on, bis=.004)
        for s in (-1, 1):
            for t in (-1, 1):
                caixa((t * (W / 2 - .06), H / 2, s * D / 2), (.1, H, .035), 'llisto', on, bis=.006); caixa((s * W / 2, H / 2, t * (D / 2 - .06)), (.035, H, .1), 'llisto', on, bis=.006)
                for y in (.08, H - .08):
                    for q in (-.022, .022): rev((t * (W / 2 - .06) + q, y, s * (D / 2 + .017)), [(.007, 0), (.005, .003), (0, .004)], 'acer', on, (0, 0, s), 8); rev((s * (W / 2 + .017), y, t * (D / 2 - .06) + q), [(.007, 0), (.005, .003), (0, .004)], 'acer', on, (s, 0, 0), 8)
            caixa((s * W / 2, H / 2, 0), (.032, .1, D - .22), 'llisto', on, R(s * .68, 'x'), bis=.006)
        en(None)


def canonades(on):
    rnd = random.Random(8)
    for x, y in TUBS:
        d = rnd.uniform(-.05, .05); l = ZC[1] - ZC[0]
        rev((x, y, ZC[0] + d), [(RC - .03, 0), (RC, .004), (RC, l - .13), (RC + .001, l - .126), (RC + .001, l - .004), (RC - .003, l), (RC - .026, l), (RC - .03, l - .004), (RC - .03, 0)], 'galva', on, 'z', 40, False, False)
        anell((x, y, ZC[0] + .02 + d), 0.001, RC - .029, .01, 'dins', on, 'z', 40)
    for s in (-1, 1):                                    # els tascons que les falquen
        for z in (-.9, .95): caixa((s * .83, YC + .05, z), (.09, .1, .16), 'llisto', on, R(s * .35), bis=.008)


def lona(on):
    """La lona, deixada caure de debò damunt de les caixes i les canonades, i dues cordes ben tibants."""
    S = bpy.context.scene; bm = bmesh.new()
    vs = [bm.verts.new((x + (RC + .01) * math.cos(a), y + (RC + .01) * math.sin(a), z)) for x, y in TUBS for a in [k * math.tau / 20 for k in range(20)] for z in (ZC[0], ZC[1])]
    r = bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.delete(bm, geom=list({v for v in r['geom_interior'] + r['geom_unused'] if isinstance(v, bmesh.types.BMVert)}), context='VERTS')
    q = bmesh.new(); bmesh.ops.create_cube(q, size=1)
    for v in q.verts: v.co = V((v.co.x * 1.78, v.co.y * 1.1 + .55, v.co.z * 2.38))
    me = bpy.data.meshes.new('q'); q.to_mesh(me); q.free(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); fora = []; topa = obj('topa', bm, 'dins', False, fora)
    m = topa.modifiers.new('c', 'COLLISION'); topa.collision.thickness_outer = .012; topa.collision.thickness_inner = .15; topa.collision.cloth_friction = 12
    W, D, nx, nz = 3.95, 2.3, 120, 70; bm = bmesh.new(); L = [[bm.verts.new((W * (i / nx - .5) * (1 + .02 * noise.noise(V((j * .1, 3, 0)))), 2.16 + .03 * noise.noise(V((i * .07, j * .07, 2))), -1.32 + D * j / nz + .05 * noise.noise(V((i * .06, 9, 0))) - .06 * i / nx)) for j in range(nz + 1)] for i in range(nx + 1)]
    for a, b_ in zip(L, L[1:]):
        for j in range(nz): bm.faces.new((a[j], a[j + 1], b_[j + 1], b_[j]))
    bm.transform(GB); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('l', me); S.collection.objects.link(o)
    c = o.modifiers.new('t', 'CLOTH'); s = c.settings; s.quality = 10; s.mass = .35; s.bending_stiffness = 6; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 8; s.air_damping = 1.5
    k = c.collision_settings; k.use_self_collision = True; k.self_distance_min = .012; k.distance_min = .012; k.collision_quality = 4
    F = 130; S.frame_start, S.frame_end = 1, F; c.point_cache.frame_start, c.point_cache.frame_end = 1, F
    for f in range(1, F + 1): S.frame_set(f); bpy.context.view_layer.update()
    fi = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); S.frame_set(1); topa.modifiers.clear(); bpy.data.objects.remove(topa)
    bm = bmesh.new(); bm.from_mesh(fi)
    for _ in range(3): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    pts = [(v.co.x, v.co.z, -v.co.y) for v in bm.verts]; print('LONA', [round(f(p[i] for p in pts), 2) for i in range(3) for f in (min, max)], flush=True)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.008); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('lona', bm, 'lona', True, on)
    for z0 in (-.75, .5):                                # la corda va tibada: segueix l'embolcall convex del tall de la lona, i es lliga a les travesses
        t = sorted({(round(x, 3), round(y, 3)) for x, y, z in pts if abs(z - z0) < .06 and y > .35}); h = []
        for p in t:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) >= 0: h.pop()
            h.append(p)
        h = [p for i, p in enumerate(h) if not i or math.dist(p, h[i - 1]) > .03 or i == len(h) - 1]; e = .02
        cam = [(-.93, .1, z0)] + [(x + e * max(-1, min(1, x / .6)), y + e, z0) for x, y in h] + [(.93, .1, z0)]
        tubx(cam, .013, 'corda', on, rodo=.02, n=10)
        for s in (-1, 1): anell((s * .94, .1, z0 - .02), .022, .034, .04, 'acer', on, 'z', 14); tubx([(s * .94, .12, z0), (s * 1.0, .04, z0 + .05), (s * 1.02, .012, z0 + .22), (s * .99, .012, z0 + .34)], .012, 'corda', on, rodo=.04, n=8)


def main():
    mats(); on = P['pila']; caixes(on); canonades(on); lona(on)
    if '--render' in Z.ARGS: return Z.imatges({'est': ((4.6, 2.4, 4.2), (0, 1.0, 0), 34), 'oest': ((-5.4, 1.7, 2.2), (0, 1.0, 0), 34)})
    cou_oclusio('material', {'material': (Z.ajunta(P), 2048)})


main()
