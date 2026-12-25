"""
Dins de la llançadora 4, retirada (src/gris/nimbus/, el pla «nf-4c»): la que va traslladar la gent de Lessa. Una caixa de càrrega on la Kessel va
cargolar bancs de transport, com els dels trens de miners: bastidor de tub i llistons de fusta a sobre, cada plaça amb el seu número. Tres files, dos bancs
per fila i dues persones per banc, dotze en total. Les dues primeres, a l'alçada d'una cadira; la del fons, amb les potes serrades, de criatura. L'origen és
al mig de l'escotilla (el forat és a z = 0, d'1,06 × 1,56); la gent s'hi asseia de cara a la porta (+z).

    blender -b -P models/la4.py -- --render carpeta [--rapid] [--nomes vista]
    blender -b -P models/la4.py                                     public/la4
    node eines/comprimeix.mjs la4                                   (després)
"""
import math, os, random, sys
import bpy, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zona as Z
import nimbus as NB
from nimbus import tubx
from peces_cisterna import caixa, hexa, lletra, en, R, V, GB
from cuina import G, M, obj
from metall import cou_oclusio, T, aparta

PI = math.pi; P = {}; W, H, D = 2.3, 2.0, 2.6; TERRA = -H / 2
# (el centre del seient, l'alçada): entre un respatller i el seient de darrere hi ha uns 45 cm per a les cames
FILES = ((-.62, .43), (-1.40, .43), (-2.18, .27)); BANC, MIG = .76, .735


def mats():
    NB.mats()
    # fusta de caixa: tres to diferents, fibra al llarg de la x, i més clara on s'hi ha segut
    for k, (a, b) in enumerate((('#7b5a38', '#94714a'), ('#8a6a45', '#a98659'), ('#6a4c30', '#84623f'))):
        g = G(f'tauló{k}'); f = g.soroll(9, 9, .7, estira=(.09, 1, 1)); n = g.soroll(2.2, 6); v = g.vora(.012); c = g.mes(g.rampa(f, .32, .68), a, b); c = g.mes(g.op('MULTIPLY', g.rampa(f, .60, .70), .55), c, '#3f2b1a')
        c = g.mes(g.op('MULTIPLY', g.rampa(n, .55, .75), .45), c, '#4d4437'); c = g.mes(g.op('MULTIPLY', v, .55), c, '#c2a37a'); M[f'tauló{k}'] = g.fi(c, g.rampa(f, .3, .7, .62, .8), f, .002, 0, pols=0, brut=.35)

    g = G('cinta'); n = g.soroll(6, 6); c = g.mes(g.rampa(n, .35, .7), '#3a3d36', '#565a4c'); M['cinta'] = g.fi(c, .85, g.soroll(90, 3), .0015, 0, pols=0, brut=.3)


def banc(s, z, y, on, rnd, n0, peus):
    """Un banc de transport: el bastidor de tub d'acer de la Kessel, cargolat a les guies i a la paret, amb llistons de fusta a sobre. `s`: el costat; `n0`:
    el número de la primera plaça; `peus`: un llistó perquè hi arribin els que no toquen a terra."""
    x = s * MIG; f = BANC / 2; mt = lambda: f'tauló{rnd.randrange(3)}'; Y = TERRA + y; baix = y < .35; alt = .30 if baix else .42; r = .015; r0 = z - .17
    for dx in (-f + .07, f - .07):                                                                       # els costats: una pota al davant, i el tub de darrere, que puja i fa el respatller
        q = x + dx; tubx([(q, TERRA, z + .13), (q, Y - .035, z + .13), (q, Y - .035, r0)], r, 'blau', on, rodo=.04, n=12)
        tubx([(q, TERRA, r0 + .01), (q, Y - .02, r0), (q, Y + alt, r0 - .05)], r, 'blau', on, rodo=.05, n=12); tubx([(q, TERRA + .10, r0 + .01), (q, TERRA + .10, z + .13)], .009, 'blau', on, rodo=.001, n=8)
        for dz in (z + .13, r0 + .01): caixa((q, TERRA + .004, dz), (.075, .008, .06), 'acer', on, bis=.001); [hexa((q + k, TERRA + .008, dz), .008, .006, 'acer', on, 'y') for k in (-.026, .026)]
        if baix: [caixa((q, TERRA + .035, dz), (.042, .05, .042), 'ferro', on, bis=.002) for dz in (z + .13, r0 + .01)]      # (les potes, serrades i encaixades en un tros de tub quadrat)
    tubx([(x - f + .07, Y - .035, z + .13), (x + f - .07, Y - .035, z + .13)], .012, 'blau', on, rodo=.001, n=10); tubx([(x - f + .07, Y + alt, r0 - .05), (x + f - .07, Y + alt, r0 - .05)], r, 'blau', on, rodo=.001, n=12)
    tubx([(x + s * (f - .07), Y - .06, r0), (s * (W / 2 - .06), Y - .06, r0)], .012, 'blau', on, rodo=.001, n=10); caixa((s * (W / 2 - .03), Y - .06, r0), (.02, .09, .09), 'acer', on, bis=.002)
    # els llistons, prims i separats, amb un cargol a cada tub
    for k in range(4):
        dz = .135 - k * .083; caixa((x + rnd.uniform(-.006, .006), Y - .009, z + dz), (BANC, .02, .066), mt(), on, R(rnd.uniform(-.006, .006), 'y'), bis=.004); [hexa((x + dx, Y + .001, z + dz), .007, .0025, 'acer', on, 'y') for dx in (-f + .07, f - .07)]
    for h_ in ((.20,) if baix else (.19, .31)):
        dz = r0 - .05 * h_ / alt + .024; caixa((x + rnd.uniform(-.006, .006), Y + h_, dz), (BANC, .085, .018), mt(), on, R(-.11, 'x'), bis=.004); [hexa((x + dx, Y + h_, dz + .008), .007, .004, 'acer', on, 'z') for dx in (-f + .07, f - .07)]
    # a cada plaça, la xapa amb el número (al respatller, de cara a la porta) i les dues meitats de la corretja, caigudes
    for p in (0, 1):
        cx = x + (p - .5) * f; top = .20 if baix else .31; dz = r0 - .05 * top / alt + .034
        en(T(cx, Y + top, dz) @ R(-.11, 'x')); caixa((0, 0, 0), (.085, .06, .003), 'crema', on, bis=.001); lletra(str(n0 + p), (0, 0, .0022), .045, 'negre', on); en(None)
        for q, l in ((-1, rnd.uniform(.02, .08)), (1, rnd.uniform(.05, .12))): corretja(on, [(cx + q * .15, Y - .03, r0 + .012), (cx + q * .145, Y + .006, z - .10), (cx + q * l, Y + .006, z + rnd.uniform(-.02, .05)), (cx + q * (l + .02), Y + .006, z + .165), (cx + q * (l + .02), Y - rnd.uniform(.07, .16), z + .182)], sivella=q > 0)
    if peus:
        tubx([(x - f + .07, TERRA + .16, z + .13), (x - f + .07, TERRA + .16, z + .22), (x + f - .07, TERRA + .16, z + .22), (x + f - .07, TERRA + .16, z + .13)], .011, 'blau', on, rodo=.03, n=10); caixa((x, TERRA + .178, z + .215), (BANC - .1, .016, .07), mt(), on, bis=.004)


def corretja(on, pts, sivella=False, ample=.036):
    """Una cinta plana que segueix els punts, sempre de cara amunt o endavant."""
    q = []; P_ = [V(p) for p in pts]
    for a, b, c in zip(P_, P_[1:], P_[2:]): q += [b.lerp(a, .35).lerp(b.lerp(c, .35), t / 5) if True else b for t in range(6)]
    q = [P_[0]] + q + [P_[-1]]; bm = bmesh.new(); F = []
    for i, p in enumerate(q):
        t = (q[min(i + 1, len(q) - 1)] - q[max(i - 1, 0)]).normalized(); l = V((1, 0, 0)); l = (l - t * l.dot(t)).normalized(); n = t.cross(l) if t.cross(l).dot(V((0, 1, .6))) > 0 else l.cross(t)
        F.append([bm.verts.new(p + l * (sx * ample / 2) + n * h) for sx, h in ((-1, 0), (1, 0), (1, .0025), (-1, .0025))])
    for A, B in zip(F, F[1:]): [bm.faces.new((A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k])) for k in range(4)]
    bm.faces.new(F[0]); bm.faces.new(F[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB); obj('cinta', bm, 'cinta', True, on)
    if sivella: p = q[-1]; caixa((p.x, p.y, p.z + .003), (.055, .045, .008), 'acer', on, bis=.002); caixa((p.x, p.y - .004, p.z + .009), (.024, .018, .005), 'taronja', on, bis=.0015)


def interior():
    on = P['interior4'] = []; rnd = random.Random(4)
    for c, m, mt in (((0, 0, -D), (W, H, .04), 'crema'), ((-W / 2, 0, -D / 2), (.04, H, D), 'crema'), ((W / 2, 0, -D / 2), (.04, H, D), 'crema'), ((0, H / 2, -D / 2), (W, .04, D), 'fosc'), ((0, TERRA - .02, -D / 2), (W, .04, D), 'ferro')): caixa(c, m, mt, on, bis=0)
    for s in (-1, 1):
        for a0, a1, b0, b1 in ((-W / 2, -.53, -H / 2, H / 2), (.53, W / 2, -H / 2, H / 2)) if s < 0 else ((-.53, .53, .78, H / 2), (-.53, .53, -H / 2, -.78)): caixa(((a0 + a1) / 2, (b0 + b1) / 2, -.04), (a1 - a0, b1 - b0, .05), 'fosc', on, bis=0)
    # les costelles de la nau i la barra d'on es lligava la càrrega; el terra, amb guies
    for z in (-.32, -1.05, -1.80, -2.50):
        for s in (-1, 1): caixa((s * (W / 2 - .035), 0, z), (.05, H, .06), 'llis', on, bis=.006)
        caixa((0, H / 2 - .035, z), (W, .05, .06), 'llis', on, bis=.006)
    for s in (-1, 1): tubx([(s * (W / 2 - .085), .42, -.1), (s * (W / 2 - .085), .42, -D + .06)], .016, 'groc', on, rodo=.001, n=10); caixa((s * .30, TERRA + .006, -D / 2), (.035, .012, D - .1), 'acer', on, bis=.002)
    for i, (z, y) in enumerate(FILES): [banc(s, z, y, on, rnd, 1 + i * 4 + (0 if s < 0 else 2), i == 1) for s in (-1, 1)]
    caixa((0, .55, -D + .1), (1.0, .55, .14), 'ferro', on, bis=.02)


def main():
    mats(); interior(); print(len(P['interior4']), sum(len(o.data.polygons) for o in P['interior4']), flush=True)
    if '--render' in Z.ARGS:
        l = bpy.data.lights.new('l', 'POINT'); l.energy = 18; l.shadow_soft_size = .15; o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = GB @ V((.1, .6, -.3))
        # una persona dreta de 1,62 com la Vet, asseguda a la segona fila: el tors, les cuixes i les cames, per a la mida
        if '--vet' in Z.ARGS:
            on = []; z, y = FILES[1]; x = -MIG + .19; y0 = TERRA + y
            for c, m in (((x, y0 + .27, z - .08), (.3, .54, .2)), ((x, y0 + .66, z - .06), (.16, .22, .18)), ((x, y0 + .07, z + .14), (.28, .13, .46)), ((x, y0 - .2, z + .35), (.26, .46, .12))): caixa(c, m, 'groc', on, bis=.04)
        return Z.imatges({'pla': ((.1, .35, .5), (-.75, -.6, -1.7), 52), 'dret': ((0, .5, .2), (0, -.45, -1.7), 60), 'costat': ((.95, .3, -.12), (-.6, -.6, -1.7), 60)})
    llocs = aparta(P, 4.); cou_oclusio('la4', {'la4': (Z.ajunta(P), 2048)}, llocs)


if __name__ == '__main__': main()
