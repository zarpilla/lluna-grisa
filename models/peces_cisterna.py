"""
Els objectes de la cisterna de debò (1595), que eren models de three (cisterna/peces.ts i mobles.ts): la bomba de la mànega, la taula de la ràdio i la
caixa de la cabina, la cabina de la 6 (el final), la trapa, els contenidors de la bodega, les vàlvules de la mànega, la boca de l'acoblament, els vestidors (granotes, rentadora,
cistell, banc), l'armari, els prestatges del magatzem, el carro de recanvis i el panell de la purga. Els fa cisterna.py, i van a un atles propi d'alta
resolució (public/cisterna/peces.glb, peces.webp i peces_l.webp, amb la llum cuita), no al de les sales, perquè tenen molt de detall petit.

Fixes: les de FIXES (el joc les posa i prou). Les que es mouen (PECES), cadascuna amb el nom de la peça de three que les porta (cisterna/sales.ts):
`acoblament`, `rodet` i `filtre` (la bomba), `filtre0..2` (les tres peces del filtre de la ràdio, que giren), `agulla` (la del soroll), `valvula0..4`
(els volants), `armariPorta`, `caixaEines`, `purgaA` i `purgaB`. Totes en coordenades del món i en repòs.

La bomba: una bomba peristàltica (de mànega): el motor, l'acoblament de mordasses, el reductor i el capçal obert, amb la mànega fent la volta i el
rotor amb els dos rodets; a la sortida, el filtre. El que es toca va pintat de taronja de taller (l'aranya de l'acoblament, el tap del rodet i el
cartutx del filtre; a la ràdio, l'índex dels tres selectors): el mateix color a tot arreu, gastat com la resta.
"""
import math, os, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import cuina as C
from cuina import G, M, obj, tub
import textos
from textos import text as txt

GB = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # del joc (x, y amunt, z cap a la càmera) a Blender
V = Vector
EIX = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}
FIXES = {k: [] for k in ('bomba', 'radio', 'caixa', 'manometre', 'cabina', 'trapa', 'valvules', 'contenidors', 'boca', 'vestidors', 'armari', 'magatzem', 'carro', 'purga', 'cabina6')}
PECES = {k: [] for k in ('acoblament', 'rodet', 'filtre', 'filtre0', 'filtre1', 'filtre2', 'agulla', 'agullaBomba', 'valvula0', 'valvula1', 'valvula2', 'valvula3', 'valvula4',
                         'armariPorta', 'caixaEines', 'purgaA', 'purgaB')}


def R(a, eix='z'): return Matrix.Rotation(a, 4, V(EIX[eix]))


def caixa(c, mida, mat, on, rot=None, bis=.004):
    """Una caixa amb les arestes bisellades, centrada a c (coordenades del joc); `rot`, al voltant del seu centre."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = V((v.co.x * mida[0], v.co.y * mida[1], v.co.z * mida[2]))
    if bis: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bis, .3 * min(mida)), segments=2 if min(mida) > .05 else 1, profile=.6, affect='EDGES')
    bm.transform(GB @ ESPAI[0] @ Matrix.Translation(V(c)) @ (rot or Matrix())); return obj('c', bm, mat, on=on)


def rev(c, perfil, mat, on, eix='z', n=32, tapa=True, base=True):
    """Una peça de revolució que comença a c i creix cap a +eix; perfil [(radi, alçada)…]. Sense `base` ni `tapa`, i amb el perfil tancat, un anell."""
    e = V(EIX[eix] if isinstance(eix, str) else eix).normalized()
    rot = R(math.pi, 'x') if e.z < -.999 else V((0, 0, 1)).rotation_difference(e).to_matrix().to_4x4()
    bm = bmesh.new(); files = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in [math.tau * k / n for k in range(n)]] for r, z in perfil]
    for A, B in zip(files, files[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if base and perfil[0][0] > 1e-4: bm.faces.new(files[0][::-1])
    if tapa and perfil[-1][0] > 1e-4: bm.faces.new(files[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bm.transform(GB @ ESPAI[0] @ Matrix.Translation(V(c)) @ rot); return obj('t', bm, mat, True, on)


def anell(c, r0, r1, h, mat, on, eix='z', n=32):
    """Un anell (secció rectangular) de r0 a r1, de c a c + h·eix."""
    return rev(c, [(r0, 0), (r1, 0), (r1, h), (r0, h), (r0, 0)], mat, on, eix, n, False, False)


def disc(c, r, gruix, mat, on, eix='z', n=32): return rev(c, [(0, 0), (r, 0), (r, gruix), (0, gruix)], mat, on, eix, n)


def hexa(c, r, h, mat, on, eix='z'): return rev(c, [(0, 0), (r, 0), (r, h * .8), (r * .8, h), (0, h)], mat, on, eix, 6)


def lletra(t, c, mida, mat, on):
    """Un text pla, de cara a +z (coordenades del joc), centrat a c."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = mida; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .0008; cu.resolution_u = 4
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
    for f in bm.faces:                                                  # (tan primes, recalc_face_normals no sap quina cara és la de davant: les grosses sortien del revés)
        f.normal_update()
        if abs(f.normal.z) > .5 and (f.normal.z > 0) != (f.calc_center_median().z > 0): f.normal_flip()
    loc = textos.punts(bm); bm.transform(GB @ ESPAI[0] @ Matrix.Translation(V(c))); return textos.marca(obj('t', bm, mat, on=on), t, mida, 1, loc)


# ─── Materials ─────────────────────────────────────────────────────────────────

def mats():
    def pintat(nom, a, b_, rov, gasta, q=.4, rug=.5, met=0., pols=.4, brut=.6, gruix=.003):
        """Pintura sobre metall: dos tons, rovell o brutícia a taques i les vores pelades (`gasta`)."""
        g = G(nom); n1, n2 = g.soroll(2.2, 6), g.soroll(9, 8, .7); col = g.mes(g.rampa(n1, .3, .7), a, b_)
        ro = g.rampa(g.op('ADD', n2, g.op('MULTIPLY', g.vora(.02), .3)), .7, .78); col = g.mes(g.op('MULTIPLY', ro, q), col, rov)
        M[nom] = g.fi(col, rug, g.op('MULTIPLY', ro, n2), gruix, met, gasta=gasta, quantgasta=.75, pols=pols, brut=brut)
    def simple(nom, a, b_, rug, met=0., esc=6, pols=.3, brut=.5, gasta=None):
        g = G(nom); n = g.soroll(esc, 6); M[nom] = g.fi(g.mes(g.rampa(n, .3, .7), a, b_), rug, g.soroll(esc * 4, 4), .0006, met, pols=pols, brut=brut, gasta=gasta, quantgasta=.8)
    # la bomba: blau de màquina, amb oli i les vores fins a l'acer; el que es toca, taronja de taller
    pintat('maquina', '#2f4153', '#3a4e62', '#3a2e22', '#8b8f92', q=.45, rug=.42, met=.15, pols=.3, brut=.85)
    pintat('taronja', '#b4461a', '#c85626', '#4a2a1c', '#8d8a84', q=.2, rug=.38, pols=.15, brut=.55)
    pintat('tub_b', '#4a5a4c', '#57685a', '#5a3a26', '#7d7a72', q=.5, rug=.5, met=.1, pols=.45, brut=.7)
    simple('greix', '#3d3a34', '#57524a', .22, .6, esc=5, pols=0, brut=.6)
    simple('cromat', '#8c9194', '#c2c6c8', .14, .95, esc=3, pols=.1, brut=.3)
    simple('alumini', '#9fa29f', '#b9bbb7', .32, .8, esc=14, pols=.15, brut=.4)
    simple('baquelita', '#100c09', '#1e1611', .24, esc=4, pols=.1, brut=.2)
    simple('escala', '#d6ccae', '#e2d9be', .38, esc=4, pols=.05, brut=.35)
    simple('vidre_verd', '#1e6a3a', '#2b8a4e', .08, esc=3, pols=0, brut=.1)
    simple('vermell_b', '#8a1c14', '#a8261c', .3, esc=3, pols=.1, brut=.3)
    simple('verd_b', '#245a2c', '#2d6e36', .3, esc=3, pols=.1, brut=.3)
    pintat('rovell', '#5a3424', '#74452c', '#3a2418', '#8a5a3a', q=.8, rug=.85, pols=.3, brut=.7)
    pintat('vermell', '#8a2a1e', '#a3352a', '#4a2a1c', '#8d8a84', q=.35, rug=.45, pols=.2, brut=.6)
    for nom, a_, b2 in (('bido_g', '#4f5d66', '#5e6c74'), ('bido_v', '#6e3024', '#80392b'), ('bido_e', '#475540', '#55644c')): pintat(nom, a_, b2, '#5a3a26', '#8a8d8f', q=.4, rug=.5, met=.2)
    simple('tela_m', '#55644f', '#62725b', .95, esc=10, pols=.3, brut=.6)
    simple('manta', '#7e3f2a', '#8f4c34', .95, esc=14, pols=.25, brut=.5)
    simple('coixi', '#cfc6ae', '#ddd5bf', .9, esc=10, pols=.2, brut=.5)
    simple('foto', '#7a705e', '#a59a84', .5, esc=3, pols=.1, brut=.2)
    for nom, a_, b2 in (('llibre1', '#5e3226', '#6e3a2c'), ('llibre2', '#2c4054', '#33475a'), ('llibre3', '#6e5f36', '#7a6a3c'), ('llibre4', '#34503c', '#3c5a44')): simple(nom, a_, b2, .8, esc=8, pols=.4, brut=.5)
    simple('cartro', '#8a7452', '#a08760', .9, esc=9, pols=.5, brut=.6)
    simple('cinta', '#b49a62', '#c4ab72', .5, esc=6, pols=.2, brut=.3)
    pintat('planxa6', '#45484b', '#515457', '#4a3626', '#868a8d', q=.3, rug=.48, met=.15, pols=.35, brut=.7, gruix=.0015)       # la cabina de la 6: vella
    simple('cuir', '#2b2724', '#3a342e', .55, esc=7, pols=.25, brut=.55, gasta='#6a5c4e')
    simple('arnes', '#39392c', '#45463a', .85, esc=16, pols=.3, brut=.5)
    pintat('panell', '#2a2f33', '#343a3f', '#3e3026', '#70757a', q=.15, rug=.5, met=.2, pols=.35, brut=.6, gruix=.0015)
    # la tela de l'altaveu: un teixit de dos fils
    g = G('tela_alt'); x, y, z = g.xyz(); q = lambda c: g.rampa(g.op('SINE', g.op('MULTIPLY', c, 520.)), -.3, .3)
    col = g.mes(g.op('MULTIPLY', q(x), q(z)), '#3b3128', '#584a3a'); M['tela_alt'] = g.fi(col, .9, g.op('MULTIPLY', q(x), q(z)), .0004, pols=.3, brut=.4)


# ─── La bomba de la mànega (sala de màquines, x -7,5..-3,1) ────────────────────

MY, MZ = .52, .75                      # l'eix del motor i de l'acoblament (al llarg de x)
HX, HY, HZ = -5.15, .92, .93           # el capçal: el centre i on comença (el darrere); l'eix, al llarg de z
RA = math.radians(50)                  # el rotor: el rodet que es toca a 50°, l'altre a 230°
ROT = .24                              # on van els rodets, des del centre
FX, FZ = -3.75, 1.15                   # el filtre
POS = {
    'acoblament': (-5.97, MY, MZ),
    'rodet': (HX + ROT * math.cos(RA), HY + ROT * math.sin(RA), 1.15),
    'filtre': (FX, .845, FZ),
}


def bomba():
    on = FIXES['bomba']
    # la bancada: dos perfils en C, travessers i la xapa estriada; els cargols d'ancoratge
    for z, s in ((.36, -1), (1.42, 1)):
        caixa((-5.3, .08, z + s * .054), (4.3, .16, .012), 'ferro', on)
        for y in (.006, .154): caixa((-5.3, y, z), (4.3, .012, .12), 'ferro', on)
    for x in (-7.35, -6.3, -5.0, -3.25): caixa((x, .07, .89), (.1, .14, .94), 'ferro', on)
    caixa((-5.3, .15, .89), (4.25, .02, .96), 'xapa', on, bis=.002)
    for x in (-7.38, -3.22):
        for z in (.36, 1.42): hexa((x, .16, z), .022, .025, 'acer', on, 'y'); rev((x, .16, z), [(0, 0), (.009, 0), (.009, .045), (0, .05)], 'acer', on, 'y', 10)
    # el motor: carcassa amb aletes, els escuts, la tapa del ventilador, els peus i la caixa de bornes
    rev((-7.25, MY, MZ), [(0, 0), (.27, 0), (.27, .85), (0, .85)], 'maquina', on, 'x', 40)
    for k in range(24):
        a = k * math.tau / 24
        if abs(math.sin(a) + 1) < .25: continue                       # a sota, els peus
        caixa((-6.83, MY + .292 * math.sin(a), MZ + .292 * math.cos(a)), (.78, .05, .012), 'maquina', on, R(math.pi / 2 - a, 'x'), bis=.003)
    rev((-6.4, MY, MZ), [(.27, 0), (.275, .02), (.21, .07), (.1, .085), (0, .09)], 'maquina', on, 'x', 40)
    rev((-7.25, MY, MZ), [(.25, 0), (.3, .02), (.3, .2), (.27, .22), (0, .22)], 'maquina', on, (-1, 0, 0), 40)
    for z in (MZ - .2, MZ + .2):
        caixa((-6.83, .22, z), (.62, .12, .12), 'maquina', on, bis=.015)
        for x in (-7.08, -6.58): hexa((x, .28, z), .02, .02, 'acer', on, 'y')
    caixa((-6.75, MY + .34, MZ), (.26, .15, .26), 'maquina', on, bis=.02); caixa((-6.75, MY + .42, MZ), (.28, .018, .28), 'maquina', on, bis=.006)
    for dx in (-.11, .11):
        for dz in (-.11, .11): hexa((-6.75 + dx, MY + .429, MZ + dz), .012, .008, 'acer', on, 'y')
    rev((-6.75, MY + .34, MZ - .13), [(0, 0), (.026, 0), (.026, .03), (.02, .045), (0, .045)], 'acer', on, (0, 0, -1), 12)
    tub([(-6.75, MY + .34, MZ - .17), (-6.75, MY + .34, .13), (-6.75, 1.15, .1)], .02, 'negre', on, rodo=.12, n=10)
    caixa((-6.83, .89, MZ), (.018, .06, .05), 'acer', on)                                                 # l'argolla d'hissar
    anell((-6.83, .93, MZ - .01), .022, .034, .02, 'acer', on, 'z', 16)
    caixa((-6.55, MY, MZ + .292), (.14, .08, .006), 'alumini', on, bis=.001)                              # la placa del motor
    # l'arrencador, a la paret: la caixa, els dos botons i el seccionador
    caixa((-6.75, 1.38, .085), (.3, .44, .17), 'armari', on, bis=.012)
    for x, m in ((-6.82, 'verd_b'), (-6.68, 'vermell_b')): rev((x, 1.5, .17), [(0, 0), (.028, 0), (.028, .012), (.02, .028), (0, .03)], m, on)
    disc((-6.75, 1.3, .17), .045, .008, 'negre', on); caixa((-6.75, 1.3, .19), (.016, .07, .025), 'vermell_b', on, R(.6), bis=.004)
    # l'eix del motor
    rev((-6.31, MY, MZ), [(0, 0), (.032, 0), (.032, .22), (0, .22)], 'acer', on, 'x', 16)
    # l'acoblament de mordasses (es treu sencer): dos botons d'acer amb tres dents cadascun i l'aranya de goma, taronja
    L = PECES['acoblament']; x0 = -6.10
    rev((x0, MY, MZ), [(0, 0), (.072, 0), (.08, .008), (.08, .075), (0, .075)], 'acer', L, 'x', 32)
    rev((x0 + .155, MY, MZ), [(0, 0), (.08, 0), (.08, .067), (.072, .075), (0, .075)], 'acer', L, 'x', 32)
    rev((x0 + .075, MY, MZ), [(0, 0), (.07, 0), (.07, .08), (0, .08)], 'taronja', L, 'x', 32)
    for k in range(6):
        a = k * math.pi / 3; xx = x0 + (.0925 if k % 2 else .1375)
        caixa((xx, MY + .056 * math.cos(a), MZ + .056 * math.sin(a)), (.055, .036, .034), 'acer', L, R(a, 'x'), bis=.004)
    for xx in (x0 + .035, x0 + .195): hexa((xx, MY + .078, MZ), .01, .008, 'negre', L, 'y')
    # el reductor: carcassa de fosa amb nervis, el tap de l'oli, el visor, i la llanterna cap al capçal
    rev((-5.92, MY, MZ), [(0, 0), (.03, 0), (.03, .1), (0, .1)], 'acer', on, 'x', 16)
    rev((-5.86, MY, MZ), [(0, 0), (.1, 0), (.1, .06), (0, .06)], 'maquina', on, 'x', 32)
    caixa((-5.3, .61, .63), (1.0, .78, .48), 'maquina', on, bis=.05)
    caixa((-5.3, .19, .63), (1.1, .06, .56), 'maquina', on, bis=.01)
    for x in np.arange(-5.7, -4.85, .1): caixa((float(x), 1.01, .63), (.018, .04, .42), 'maquina', on, bis=.004)
    for x in (-5.7, -4.9):
        for z in (.4, .86): hexa((x, .22, z), .018, .018, 'acer', on, 'y')
    rev((-5.6, 1.0, .5), [(0, 0), (.035, 0), (.035, .02), (.022, .04), (0, .04)], 'llauto', on, 'y', 12)
    rev((-5.6, .5, .87), [(0, 0), (.042, 0), (.042, .012), (.03, .016), (0, .016)], 'cromat', on, 'z', 24)
    disc((-5.6, .5, .884), .028, .002, 'vidre', on)
    rev((HX, HY, .86), [(0, 0), (.2, 0), (.2, .025), (.15, .03), (.15, .07), (0, .07)], 'maquina', on, 'z', 32)
    # el capçal: la carcassa (oberta: la tapa és fora), el greix del fons, els cargols de la tapa i les dues boques a sota
    rev((HX, HY, HZ), [(0, 0), (.5, 0), (.5, .34), (.53, .34), (.53, .38), (.445, .38), (.445, .07), (0, .07)], 'maquina', on, 'z', 72)
    disc((HX, HY, HZ + .065), .444, .01, 'greix', on, n=64)
    for k in range(12):
        a = (k + .5) * math.tau / 12; hexa((HX + .488 * math.cos(a), HY + .488 * math.sin(a), HZ + .38), .02, .016, 'acer', on)
    for s in (-1, 1):
        x = HX + s * .37 * math.cos(math.radians(70))
        rev((x, .36, FZ), [(0, 0), (.07, 0), (.07, .16), (0, .16)], 'maquina', on, 'y', 24)
        rev((x, .3, FZ), [(0, 0), (.1, 0), (.1, .028), (.075, .035), (0, .035)], 'maquina', on, 'y', 24)
        for k in range(4): a = k * math.pi / 2 + math.pi / 4; hexa((x + .085 * math.cos(a), .335, FZ + .085 * math.sin(a)), .012, .012, 'acer', on, 'y')
    # la mànega: entra per l'esquerra, fa la volta per dalt i surt per la dreta
    arc = [(HX + .37 * math.cos(math.radians(a)), HY + .37 * math.sin(math.radians(a)), FZ) for a in range(250, -71, -10)]
    tub([(arc[0][0], .3, FZ)] + arc + [(arc[-1][0], .3, FZ)], .062, 'goma', on, rodo=.12, n=16)
    # el rotor: el boixó, el braç i els dos rodets (el de 230° es queda; el passador del de 50° es veu quan no hi és)
    rev((HX, HY, HZ + .07), [(0, 0), (.09, 0), (.09, .2), (.055, .225), (0, .225)], 'acer', on, 'z', 32)
    hexa((HX, HY, HZ + .29), .035, .025, 'acer', on)
    caixa((HX, HY, 1.053), (.62, .11, .045), 'acer', on, R(RA), bis=.01)
    for a in (RA, RA + math.pi):
        rev((HX + ROT * math.cos(a), HY + ROT * math.sin(a), 1.075), [(0, 0), (.026, 0), (.026, .15), (0, .15)], 'acer', on, 'z', 16)
    def rodet(a, L, tap):
        c = (HX + ROT * math.cos(a), HY + ROT * math.sin(a))
        rev((c[0], c[1], 1.09), [(0, 0), (.085, 0), (.1, .012), (.1, .108), (.085, .12), (0, .12)], 'acer', L, 'z', 40)
        rev((c[0], c[1], 1.205), [(0, 0), (.07, 0), (.07, .012), (.05, .018), (0, .018)], tap, L, 'z', 32)
        hexa((c[0], c[1], 1.22), .026, .02, 'acer', L)
    rodet(RA + math.pi, on, 'acer'); rodet(RA, PECES['rodet'], 'taronja')
    # la sortida: el tub fins al filtre, amb un manòmetre
    tub([(arc[-1][0], .3, FZ), (arc[-1][0], .24, FZ), (FX - .25, .24, FZ)], .055, 'tub_b', on, rodo=.08, n=14)
    tub([(-4.6, .24, FZ), (-4.6, .5, FZ)], .012, 'llauto', on, rodo=.01, n=8)
    rev((-4.6, .565, FZ - .04), [(0, 0), (.068, 0), (.068, .04), (0, .04)], 'negre', on, 'z', 32)
    rev((-4.6, .565, FZ), [(.056, 0), (.07, 0), (.07, .006), (.058, .01), (.056, 0)], 'cromat', on, 'z', 32, False, False)
    disc((-4.6, .565, FZ), .057, .002, 'escala', on)
    for k in range(9):
        a = math.radians(225 - k * 270 / 8); caixa((-4.6 + .046 * math.cos(a), .565 + .046 * math.sin(a), FZ + .0025), (.003, .01, .001), 'negre', on, R(a - math.pi / 2), bis=0)
    caixa((-4.6 + .015, .565 + .012, FZ + .004), (.003, .045, .001), 'vermell_b', on, R(math.radians(-50)), bis=0)
    # l'entrada: de la boca de l'esquerra cap avall, a la cisterna
    tub([(arc[0][0], .3, FZ), (arc[0][0], -.05, FZ)], .055, 'tub_b', on, rodo=.01, n=14)
    rev((arc[0][0], .16, FZ), [(0, 0), (.09, 0), (.09, .02), (0, .02)], 'tub_b', on, 'y', 24)
    # el filtre: el cos (fosa), les brides i les boques; el cartutx és una peça
    rev((FX, .16, FZ), [(0, 0), (.17, 0), (.17, .03), (.13, .04), (.13, .5), (.17, .51), (.17, .55), (0, .55)], 'maquina', on, 'y', 40)
    for k in range(8): a = k * math.tau / 8; hexa((FX + .152 * math.cos(a), .71, FZ + .152 * math.sin(a)), .013, .012, 'acer', on, 'y')
    anell((FX, .7, FZ), .068, .1, .012, 'goma', on, 'y', 32)
    rev((FX, .7, FZ), [(0, 0), (.03, 0), (.03, .06), (0, .06)], 'acer', on, 'y', 16)
    rev((FX - .12, .24, FZ), [(0, 0), (.065, 0), (.065, .14), (0, .14)], 'maquina', on, (-1, 0, 0), 24)
    rev((FX + .12, .6, FZ), [(0, 0), (.065, 0), (.065, .12), (0, .12)], 'maquina', on, 'x', 24)
    rev((FX, .22, FZ + .16), [(0, 0), (.02, 0), (.02, .06), (0, .06)], 'llauto', on, 'z', 12)       # la purga
    # el tub cap a la trapa: puja, va a la paret i hi entra; brides i suports
    ps = [(FX + .24, .6, FZ), (-3.25, .6, FZ), (-3.0, .75, .85), (-.01, .75, .85)]
    tub(ps, .07, 'tub_b', on, rodo=.18, n=16)
    for x in (-2.3, -1.1): rev((x, .75, .85), [(0, 0), (.11, 0), (.11, .03), (0, .03)], 'tub_b', on, 'x', 24)
    for x in (-2.0, -.8):
        caixa((x, .34, .85), (.06, .68, .06), 'ferro', on); caixa((x, .015, .85), (.2, .03, .2), 'ferro', on)
        anell((x - .025, .75, .85), .068, .09, .05, 'ferro', on, 'x', 24)
    rev((-.06, .75, .85), [(0, 0), (.13, 0), (.13, .05), (0, .05)], 'ferro', on, 'x', 32)
    # el cartutx del filtre: taronja, amb les estries per agafar-lo, l'etiqueta i la femella de dalt
    L = PECES['filtre']
    rev((FX, .71, FZ), [(0, 0), (.105, 0), (.125, .012), (.125, .24), (.112, .262), (.04, .272), (0, .272)], 'taronja', L, 'y', 48)
    for k in range(20): a = k * math.tau / 20; caixa((FX + .126 * math.cos(a), .76, FZ + .126 * math.sin(a)), (.012, .07, .018), 'taronja', L, R(-a, 'y'), bis=.003)
    rev((FX, .81, FZ), [(.1262, 0), (.1262, .1)], 'paper', L, 'y', 48, False, False)
    hexa((FX, .975, FZ), .032, .026, 'acer', L, 'y')


# ─── La taula de la ràdio (la cabina, x -43,4..-39) ───────────────────────────

PF = .378                              # la cara del panell
FILTRES = (-42.5, -41.7, -40.9)        # on són les tres peces del filtre (y 1,35), com a sales.ts
AGULLA = (-39.9, 1.2)                  # l'eix de l'agulla del soroll


def radio():
    on = FIXES['radio']
    # la taula: el sobre, tres columnes de calaixos (la del mig, un calaix i dues portes), el sòcol
    caixa((-41.2, .865, .64), (3.68, .04, 1.01), 'fusta_u', on, bis=.006)
    caixa((-41.2, .425, .62), (3.62, .84, .96), 'fusta_y', on, bis=.006)
    caixa((-41.2, .03, 1.095), (3.58, .06, .02), 'negre', on, bis=.003)
    for x0, x1 in ((-43.0, -42.16), (-40.24, -39.4)):
        for y0, y1 in ((.07, .33), (.35, .59), (.61, .83)):
            cx = (x0 + x1) / 2; caixa((cx, (y0 + y1) / 2, 1.112), (x1 - x0 - .02, y1 - y0 - .012, .025), 'fusta_u', on, bis=.006)
            caixa((cx, (y0 + y1) / 2 + .02, 1.13), (.13, .022, .018), 'llauto', on, bis=.005)
            caixa((cx, y1 - .04, 1.127), (.07, .03, .006), 'llauto', on, bis=.001); caixa((cx, y1 - .04, 1.129), (.058, .02, .004), 'paper', on, bis=0)
    caixa((-41.2, .72, 1.112), (1.88, .2, .025), 'fusta_u', on, bis=.006); caixa((-41.2, .74, 1.13), (.16, .022, .018), 'llauto', on, bis=.005)
    for s in (-1, 1):
        caixa((-41.2 + s * .47, .34, 1.112), (.92, .52, .025), 'fusta_u', on, bis=.006)
        caixa((-41.2 + s * .1, .38, 1.13), (.022, .1, .018), 'llauto', on, bis=.005)
    # l'aparell: la caixa, tres plafons cargolats, les nanses
    caixa((-41.2, 1.375, .205), (4.42, 1.06, .33), 'panell', on, bis=.02)
    plafons = ((-43.38, -42.79), (-42.77, -40.53), (-40.51, -39.02))
    for x0, x1 in plafons:
        caixa(((x0 + x1) / 2, 1.38, PF - .006), (x1 - x0, .99, .012), 'panell', on, bis=.003)
        for x in (x0 + .03, x1 - .03):
            for y in (.915, 1.845): rev((x, y, PF), [(0, 0), (.009, 0), (.009, .002), (.006, .005), (0, .006)], 'cromat', on, 'z', 12)
    for x in (-43.32, -39.08): tub([(x, 1.12, PF), (x, 1.12, PF + .05), (x, 1.64, PF + .05), (x, 1.64, PF)], .011, 'cromat', on, rodo=.03, n=10)
    # els dos rellotges de l'esquerra
    for y in (1.62, 1.28):
        x = -43.07
        disc((x, y, PF), .074, .006, 'escala', on, n=48)
        rev((x, y, PF), [(.071, 0), (.092, 0), (.092, .016), (.078, .022), (.073, .008), (.071, 0)], 'baquelita', on, 'z', 48, False, False)
        for k in range(11):
            a = math.radians(150 - k * 12); caixa((x + .056 * math.cos(a), y - .02 + .056 * math.sin(a), PF + .0065), (.003, .012 if k % 5 else .018, .001), 'negre', on, R(a - math.pi / 2), bis=0)
        caixa((x - .01, y + .005, PF + .0075), (.003, .062, .001), 'negre', on, R(math.radians(25)), bis=0)
        disc((x, y - .02, PF + .006), .008, .003, 'negre', on, n=12)
    # els comandaments petits de baix a l'esquerra
    for x in (-43.2, -42.94):
        rev((x, .99, PF), [(0, 0), (.032, 0), (.032, .02), (.026, .03), (0, .032)], 'baquelita', on, 'z', 24)
        caixa((x, 1.012, PF + .031), (.004, .016, .002), 'escala', on, bis=0)
    # el dial de sintonia, a dalt: l'escala, les ratlles, l'índex vermell, el marc; i el botó gran
    caixa((-41.7, 1.8, PF + .002), (1.8, .1, .004), 'escala', on, bis=.001)
    for k in range(61):
        x = -42.55 + k * 1.7 / 60; caixa((x, 1.785 + (.008 if k % 5 == 0 else 0), PF + .0045), (.0025, .022 if k % 5 else .04, .001), 'negre', on, bis=0)
    caixa((-41.35, 1.8, PF + .006), (.004, .09, .002), 'vermell_b', on, bis=0)
    for y in (1.745, 1.855): caixa((-41.7, y, PF + .006), (1.84, .012, .012), 'cromat', on, bis=.003)
    for x in (-42.615, -40.785): caixa((x, 1.8, PF + .006), (.012, .122, .012), 'cromat', on, bis=.003)
    rev((-40.27, 1.66, PF), [(0, 0), (.065, 0), (.065, .014), (.052, .018), (.05, .05), (.04, .058), (0, .06)], 'baquelita', on, 'z', 48)
    # els tres selectors del filtre: l'escut d'alumini, les tres marques i la lletra; el botó és una peça
    for i, x in enumerate(FILTRES):
        disc((x, 1.35, PF), .12, .003, 'alumini', on, n=48)
        anell((x, 1.35, PF), .118, .127, .0045, 'cromat', on, 'z', 48)
        for a in (0, 2 * math.pi / 3, 4 * math.pi / 3):
            d = (-math.sin(a), math.cos(a)); caixa((x + d[0] * .104, 1.35 + d[1] * .104, PF + .0035), (.008, .022, .001), 'negre', on, R(a), bis=0)
        caixa((x, 1.165, PF + .002), (.07, .045, .004), 'alumini', on, bis=.002)
        lletra('ABC'[i], (x, 1.165, PF + .004), .032, 'negre', on)
        L = PECES['filtre' + str(i)]
        rev((x, 1.35, PF + .003), [(0, 0), (.085, 0), (.085, .01), (.062, .016), (.056, .022), (.056, .05), (.046, .058), (0, .061)], 'baquelita', L, 'z', 48)
        for k in range(18):
            a = k * math.tau / 18; caixa((x + .057 * math.cos(a), 1.35 + .057 * math.sin(a), PF + .039), (.006, .006, .03), 'baquelita', L, R(a), bis=.002)
        caixa((x, 1.35 + .058, PF + .0155), (.02, .064, .005), 'taronja', L, bis=.0015)
        caixa((x, 1.35 + .024, PF + .0635), (.012, .042, .004), 'taronja', L, bis=.001)
    # els interruptors i el pilot verd, sota els selectors
    for x in (-42.1, -41.3):
        hexa((x, 1.03, PF), .016, .01, 'cromat', on); tub([(x, 1.03, PF + .008), (x, 1.05, PF + .045)], .0045, 'cromat', on, rodo=.001, n=8)
    anell((-40.95, 1.03, PF), .016, .022, .012, 'cromat', on, 'z', 20)
    rev((-40.95, 1.03, PF + .01), [(0, 0), (.017, 0), (.016, .008), (.01, .015), (0, .017)], 'vidre_verd', on, 'z', 20)
    # el rellotge del soroll: el marc, l'esfera, l'escala (vermella a la dreta, on hi ha soroll) i el botó de l'eix; l'agulla és una peça
    ax, ay = AGULLA
    caixa((ax, 1.275, PF + .004), (.5, .4, .008), 'baquelita', on, bis=.003)
    caixa((ax, 1.275, PF + .009), (.44, .34, .002), 'escala', on, bis=0)
    for k in range(23):
        a = math.radians(90 - 66 + k * 132 / 22); r0 = .19
        vermell = k < 7
        caixa((ax + r0 * math.cos(a), ay + r0 * math.sin(a), PF + .0105), (.003 if k % 2 else .004, .014 if k % 2 else .024, .001), 'vermell_b' if vermell else 'negre', on, R(a - math.pi / 2), bis=0)
    for k in range(30):
        a = math.radians(90 - 66 + k * 40 / 29); caixa((ax + .215 * math.cos(a), ay + .215 * math.sin(a), PF + .0105), (.01, .008, .001), 'vermell_b', on, R(a - math.pi / 2), bis=0)
    for k in range(60):
        a = math.radians(90 - 66 + k * 132 / 59); caixa((ax + .177 * math.cos(a), ay + .177 * math.sin(a), PF + .0105), (.006, .002, .001), 'negre', on, R(a - math.pi / 2), bis=0)
    caixa((ax, 1.105, PF + .0105), (.11, .03, .001), 'escala', on, bis=0)
    rev((ax, ay, PF + .01), [(0, 0), (.022, 0), (.022, .006), (0, .008)], 'baquelita', on, 'z', 24)
    L = PECES['agulla']
    caixa((ax, ay + .1, PF + .015), (.0035, .2, .0015), 'negre', L, bis=0)
    caixa((ax, ay - .025, PF + .015), (.012, .03, .0015), 'negre', L, bis=0)
    disc((ax, ay, PF + .016), .008, .004, 'cromat', L, n=16)
    # l'altaveu: el con de tela i la reixa cromada
    sx, sy, sr = -39.5, 1.66, .16
    disc((sx, sy, PF), sr, .004, 'tela_alt', on, n=56)
    rev((sx, sy, PF), [(sr - .004, 0), (sr + .016, 0), (sr + .016, .012), (sr + .004, .016), (sr - .002, .006), (sr - .004, 0)], 'cromat', on, 'z', 56, False, False)
    for k in range(-6, 7):
        y = sy + k * .022; w = 2 * math.sqrt(max(sr ** 2 - (k * .022) ** 2, 0)) - .01
        if w > .03: caixa((sx, y, PF + .007), (w, .008, .005), 'cromat', on, bis=.002)
    # les preses dels auriculars i del micròfon
    for x in (-40.2, -39.7):
        anell((x, .99, PF), .008, .02, .012, 'cromat', on, 'z', 16)
        disc((x, .99, PF + .001), .008, .002, 'negre', on, n=12)
    # damunt de la taula: els auriculars (amb el cable fins a la presa), el micròfon, la llibreta i el llapis, el manipulador
    T = .885
    for x in (-40.32, -40.1):
        rev((x, T, .82), [(0, 0), (.046, 0), (.048, .012), (.046, .034), (.036, .04), (0, .04)], 'baquelita', on, 'y', 32)
        rev((x, T + .04, .82), [(0, 0), (.04, 0), (.04, .004), (0, .006)], 'negre', on, 'y', 24)
    tub([(-40.32, T + .03, .82), (-40.32, T + .1, .82), (-40.21, T + .14, .82), (-40.1, T + .1, .82), (-40.1, T + .03, .82)], .007, 'cromat', on, rodo=.06, n=10)
    tub([(-40.32, T + .01, .78), (-40.4, T + .004, .62), (-40.3, T + .004, .5), (-40.2, T + .02, .42), (-40.2, .99, PF + .014)], .0035, 'negre', on, rodo=.1, n=8)
    mx, mz = -41.75, .62
    rev((mx, T, mz), [(0, 0), (.075, 0), (.075, .012), (.06, .028), (0, .03)], 'baquelita', on, 'y', 40)
    tub([(mx, T + .025, mz), (mx, T + .19, mz)], .008, 'cromat', on, rodo=.01, n=10)
    rev((mx, T + .19, mz), [(0, 0), (.03, 0), (.038, .02), (.038, .07), (.03, .09), (0, .095)], 'cromat', on, 'y', 32)
    for k in range(5): anell((mx, T + .207 + k * .013, mz), .036, .0395, .006, 'negre', on, 'y', 32)
    caixa((mx + .05, T + .02, mz + .03), (.03, .012, .05), 'baquelita', on, bis=.003)
    tub([(mx - .04, T + .005, mz - .05), (mx - .2, T + .004, .42), (-39.7, T + .004, .4), (-39.7, .99, PF + .014)], .0035, 'negre', on, rodo=.12, n=8)
    caixa((-42.45, T + .006, .84), (.21, .012, .29), 'paper', on, R(.18, 'y'), bis=.002)
    caixa((-42.45, T + .0125, .74), (.18, .002, .03), 'paper', on, R(.18, 'y'), bis=0)
    tub([(-42.56, T + .016, .88), (-42.36, T + .016, .78)], .004, 'ocrem', on, rodo=.01, n=6)
    caixa((-42.85, T + .012, .58), (.16, .024, .09), 'fusta_u', on, bis=.004)
    caixa((-42.85, T + .04, .58), (.13, .008, .016), 'llauto', on, R(.06), bis=.002)
    rev((-42.79, T + .044, .58), [(0, 0), (.02, 0), (.02, .012), (.016, .018), (0, .02)], 'baquelita', on, 'y', 20)


def caixa_fusta():
    """La caixa de fusta (x -43,85..-43,25, z 1,5..2,1, 0,5 d'alt): taulons, cantoneres i la tapa. Entre la taula i la paret: al mig tapava la peça del mig del filtre (1621)."""
    on = FIXES['caixa']; cx, cz = -43.55, 1.8
    for k in range(4):
        y = .065 + k * .123
        for s in (-1, 1):
            caixa((cx, y, cz + s * .31), (.62, .118, .02), 'biga_u', on, bis=.004)
            caixa((cx + s * .31, y, cz), (.02, .118, .62), 'biga_v', on, bis=.004)
    for k in range(4): caixa((cx, .51, cz - .225 + k * .15), (.64, .02, .145), 'biga_u', on, bis=.004)
    for sx in (-1, 1):
        for sz in (-1, 1): caixa((cx + sx * .3, .25, cz + sz * .3), (.05, .5, .05), 'biga_y', on, bis=.006)
    for s in (-1, 1): caixa((cx, .5, cz + s * .325), (.6, .05, .012), 'biga_u', on, bis=.003)


# ─── La resta de la cisterna (1595): el que eren models de three (cisterna/peces.ts i mobles.ts) ─────────────

def loft(punts, radis, mat, on, n=14, tapes=True):
    """Un tub de secció el·líptica per uns punts (coordenades del joc, dins d'ESPAI): radis [(ample, fons)…], un per punt. Per a la roba."""
    bm = bmesh.new(); P_ = [V(p) for p in punts]; files = []
    for i, p in enumerate(P_):
        t = (P_[min(i + 1, len(P_) - 1)] - P_[max(i - 1, 0)]).normalized()
        s = V((1, 0, 0)) - t * t.x; s = s.normalized() if s.length > 1e-4 else V((0, 0, 1)); u = t.cross(s)
        rx, rz = radis[i]
        files.append([bm.verts.new(p + s * (rx * math.cos(a)) + u * (rz * math.sin(a))) for a in [math.tau * k / n for k in range(n)]])
    for A, B in zip(files, files[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if tapes: bm.faces.new(files[0][::-1]); bm.faces.new(files[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.transform(GB @ ESPAI[0]); return obj('l', bm, mat, True, on)


ESPAI = [Matrix()]                     # on es posa el que es fa (una granota girada, la tapa de la boca…): es multiplica abans de passar a Blender


def en(T):
    """Tot el que es faci fins al pròxim `en(None)`, dins de T (coordenades del joc)."""
    ESPAI[0] = T if T is not None else Matrix()


def tubx(punts, r, mat, on, rodo=.06, n=14): return tub([tuple(ESPAI[0] @ V(p)) for p in punts], r, mat, on, rodo, n)


def roda_maniobra(c, r, mat, on, radis=3, eix='z', marca=None):
    """Un volant de vàlvula (de cara a +eix): la llanta, els radis, el boixó i, si cal, una marca de color en un radi."""
    n = 40
    tubx([(c[0] + r * math.cos(k * math.tau / n), c[1] + r * math.sin(k * math.tau / n), c[2]) for k in range(n + 1)], .018 * (r / .15) ** .5, mat, on, rodo=.001, n=10)
    for k in range(radis):
        a = math.pi / 2 + k * math.tau / radis; tubx([c, (c[0] + r * math.cos(a), c[1] + r * math.sin(a), c[2])], .011 * (r / .15) ** .5, mat, on, rodo=.001, n=8)
    rev((c[0], c[1], c[2] - .03), [(0, 0), (.035, 0), (.035, .05), (.025, .06), (0, .06)], 'acer', on, 'z', 16)
    if marca: tubx([(c[0] + r * .3, c[1], c[2] + .012), (c[0] + r * .85, c[1], c[2] + .012)], .009 * (r / .15) ** .5, marca, on, rodo=.001, n=8)


def trapa():
    """La trapa de la mànega (paret x = 0 de la sala de màquines, mira a −x): la brazola, la porta estanca, les grapes, el volant i el visor."""
    on = FIXES['trapa']; c = V((-.15, 0, 3.2)); en(Matrix.Translation(c))
    for y, h in ((1.72, .14), (.2, .14)): caixa((0, y, 0), (.16, h, 1.34), 'ferro', on, bis=.035)
    for z in (-.6, .6): caixa((0, .96, z), (.16, 1.66, .14), 'ferro', on, bis=.035)
    caixa((-.4, .006, 0), (.5, .012, 1.4), 'franja', on, bis=0)
    caixa((-.06, .96, 0), (.1, 1.42, 1.08), 'portaf', on, bis=.09)
    caixa((-.115, .96, 0), (.02, 1.3, .96), 'portaf', on, bis=.08)
    for y in (.55, 1.37): caixa((-.125, y, 0), (.035, .07, .9), 'portaf', on, bis=.012)
    for z in (-.3, .3): caixa((-.125, .96, z), (.035, .9, .07), 'portaf', on, bis=.012)
    for y in (.45, 1.47):                                                             # les frontisses (costat z +)
        caixa((-.1, y, .56), (.08, .14, .1), 'acer', on, bis=.012); rev((-.1, y - .1, .6), [(0, 0), (.03, 0), (.03, .2), (0, .2)], 'acer', on, 'y', 14)
    for y, z in ((.45, -.4), (1.47, -.4), (.96, -.62), (.45, .2), (1.47, .2)):          # les grapes
        caixa((-.12, y, z), (.05, .1, .12), 'acer', on, bis=.01); caixa((-.155, y, z), (.03, .05, .2), 'acer', on, R(.3, 'x'), bis=.008)
    en(Matrix.Translation(c) @ R(-math.pi / 2, 'y'))                                    # el volant i el visor, de cara a −x
    roda_maniobra((0, .96, .2), .2, 'acer', on)
    rev((-.3, 1.42, .1), [(0, 0), (.085, 0), (.085, .02), (.072, .025), (0, .025)], 'acer', on, 'z', 28)
    disc((-.3, 1.42, .118), .07, .004, 'vidre', on, n=28)
    en(None)


def valvules():
    """Les cinc vàlvules de la mànega (a la paret z 2,2, entre tram i tram): el tub que puja, el cos, el bonet, la tija i el volant (una peça)."""
    on = FIXES['valvules']
    for i in range(5):
        x, y, z = 10 + i * 12 + 1.1, 1.05, 2.2; enc = i in (1, 3)
        tubx([(x - .34, 0, z + .07), (x - .34, y, z + .07), (x - .13, y, z + .07)], .045, 'ferro', on, rodo=.1, n=14)
        tubx([(x + .13, y, z + .07), (x + .34, y, z + .07), (x + .34, 2.05, z + .07)], .045, 'ferro', on, rodo=.1, n=14)
        for xx, yy in ((x - .34, .45), (x - .34, .8), (x + .34, 1.65)): caixa((xx, yy, z + .03), (.13, .03, .08), 'ferro', on); anell((xx, yy - .03, z + .07), .045, .06, .06, 'ferro', on, 'y', 16)
        for s_ in (-1, 1):
            rev((x + s_ * .13, y, z + .07), [(0, 0), (.075, 0), (.075, .022), (0, .022)], 'ferro', on, (s_, 0, 0), 20)
            for k in range(4): a = k * math.pi / 2 + math.pi / 4; hexa((x + s_ * .152, y + .06 * math.cos(a), z + .07 + .06 * math.sin(a)), .011, .01, 'acer', on, (s_, 0, 0))
        rev((x - .11, y, z + .07), [(0, 0), (.05, 0), (.085, .05), (.085, .17), (.05, .22), (0, .22)], 'ferro', on, 'x', 28)      # el cos
        rev((x, y, z + .1), [(0, 0), (.06, 0), (.06, .025), (.045, .03), (.035, .06), (0, .06)], 'ferro', on, 'z', 24)               # el bonet
        rev((x, y, z + .155), [(0, 0), (.014, 0), (.014, .05), (0, .05)], 'acer' if not enc else 'rovell', on, 'z', 12)
        en(None); L = PECES['valvula' + str(i)]
        roda_maniobra((x, y, z + .18), .13, 'rovell' if enc else 'vermell', L, 3)


def contenidors():
    """La cara de les portes dels vuit contenidors de davant (la bodega, z 3,25): pals, cantoneres, les dues fulles amb nervis, les barres i les frontisses."""
    on = FIXES['contenidors']; h, z = 2.1, 3.25
    for i in range(8):
        x0 = -24.6 + i * 1.85; x1 = x0 + 1.5; cx = (x0 + x1) / 2; m = 'contenidor' if i % 2 else 'contenidor2'
        for x in (x0 + .04, x1 - .04): caixa((x, h / 2, z + .03), (.08, h, .06), m, on, bis=.008)
        caixa((cx, h - .05, z + .03), (1.5, .1, .06), m, on, bis=.008); caixa((cx, .06, z + .035), (1.5, .12, .07), m, on, bis=.008)
        for x in (x0 + .07, x1 - .07):
            for y in (.07, h - .07):
                caixa((x, y, z + .045), (.15, .13, .09), 'ferro', on, bis=.01); caixa((x, y, z + .088), (.06, .03, .006), 'negre', on, bis=.004)
        for a, b_ in ((x0 + .08, cx - .005), (cx + .005, x1 - .08)):
            caixa(((a + b_) / 2, 1.06, z + .006), (b_ - a, 1.86, .012), m, on, bis=.003)
            for k in range(1, 4): caixa((a + k * (b_ - a) / 4, 1.06, z + .016), (.07, 1.74, .016), m, on, bis=.006)
            for y in (.3, .78, 1.3, 1.8):
                xh = a + .02 if a < cx else b_ - .02; caixa((xh, y, z + .03), (.05, .1, .04), 'ferro', on, bis=.008)
        for dx in (-.12, .12):
            rev((cx + dx, .12, z + .055), [(0, 0), (.016, 0), (.016, h - .24), (0, h - .24)], 'ferro', on, 'y', 10)
            for y in (.16, h - .16): caixa((cx + dx, y, z + .05), (.07, .07, .05), 'ferro', on, bis=.008)
            for y in (.55, 1.5): caixa((cx + dx, y, z + .04), (.06, .03, .04), 'ferro', on, bis=.005)
            caixa((cx + dx + .03 * (1 if dx > 0 else -1), .8, z + .075), (.035, .3, .03), 'ferro', on, bis=.008)
            caixa((cx + dx, .97, z + .07), (.05, .04, .035), 'ferro', on, bis=.008)
        caixa((cx, 1.06, z + .02), (.012, 1.86, .012), 'negre', on, bis=0)


def boca():
    """La boca de l'acoblament a Nimbus (c = (80, 0,75, 3,1), al llarg de x): el tub, la brida amb cargols, el forat, els peus, la placa i la tapa oberta."""
    on = FIXES['boca']; c = V((80, .75, 3.1)); en(Matrix.Translation(c))
    rev((0, 0, 0), [(.55, 0), (.62, 0), (.62, .87), (.75, .87), (.75, .97), (.55, .97), (.55, 0)], 'nimbus', on, 'x', 64, False, False)
    rev((-.4, 0, 0), [(0, 0), (.56, 0), (.56, .02), (0, .02)], 'negre', on, 'x', 48)
    for k in range(16): a = k * math.tau / 16; hexa((.97, .68 * math.cos(a), .68 * math.sin(a)), .028, .022, 'acer', on, 'x')
    for z in (-.45, .45): caixa((.45, -.64, z), (.16, .22, .1), 'nimbus_t', on, bis=.012)
    caixa((1.6, -.744, 0), (1.4, .012, 1.9), 'franja', on, bis=0)
    rev((1.0, -.2, -.78), [(0, 0), (.06, 0), (.06, .4), (0, .4)], 'acer', on, 'y', 14)
    en(Matrix.Translation(c + V((1.0, 0, -.78))) @ R(1.9, 'y'))
    rev((0, 0, .75), [(0, 0), (.72, 0), (.72, .12), (0, .12)], 'nimbus', on, 'x', 64)
    rev((.12, 0, .75), [(0, 0), (.5, 0), (.5, .1), (0, .1)], 'nimbus_t', on, 'x', 48)
    for k in range(16): a = k * math.tau / 16; hexa((.0, .64 * math.cos(a), .75 + .64 * math.sin(a)), .025, .03, 'acer', on, (-1, 0, 0))
    en(Matrix.Translation(c + V((1.0, 0, -.78))) @ R(1.9, 'y') @ Matrix.Translation(V((.24, 0, .75))) @ R(math.pi / 2, 'y'))
    roda_maniobra((0, 0, 0), .26, 'acer', on, 4)
    en(None)


def roba(files, mat, on, tapa=None):
    """Una peça de tela feta d'anells de punts (coordenades del joc, dins d'ESPAI); `tapa`: el material del fons que es veu per la boca de dalt."""
    bm = bmesh.new(); L = [[bm.verts.new(V(q)) for q in f] for f in files]; n = len(L[0])
    for A, B in zip(L, L[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(L[-1]); bm.faces.new(L[0][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])      # (amb tants plecs, a vegades quedava del revés: es coïa negra)
    if tapa: bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in L[0] for v in f.verts)], context='FACES_ONLY')
    bm.transform(GB @ ESPAI[0]); obj('roba', bm, mat, True, on)
    if tapa:
        m = sum((V(q) for q in files[2]), V()) / n; bm = bmesh.new(); bm.faces.new([bm.verts.new(m + (V(q) - m) * .97) for q in files[2]]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('fons', bm, tapa, on=on)


def corba(T_, t):
    """Una interpolació suau per punts (t, valor)."""
    for (a, va), (b_, vb) in zip(T_, T_[1:]):
        if t <= b_: u = max(0, (t - a) / (b_ - a)); u = u * u * (3 - 2 * u); return va + (vb - va) * u
    return T_[-1][1]


def granotes():
    """Les dotze granotes penjades (els vestidors): el ganxo i la perxa, i la roba buida (1751): el cos cau en plecs des de les espatlles, la cintura va arrugada
    per la goma, les mànigues i les cames pengen xafades, amb els plecs del colze i del genoll; el coll obert, la cremallera i una butxaca amb tapeta."""
    on = FIXES['vestidors']; ona = lambda a, q, F: .6 * math.sin(a * 4 + F[0] + q * 2.1) + .4 * math.sin(a * 7 + F[1] - q * 3)
    for i in range(12):
        r = random.Random(40 + i); F = [r.uniform(0, 6.28) for _ in range(8)]; inc = r.uniform(-.03, .03)
        m = 'tela' if i % 3 else 'tela2'; en(Matrix.Translation(V((90.75 + i * .4, 1.78, .35))) @ R(.65 + r.uniform(-.12, .12), 'y') @ R(.04 * ((i * 7) % 3 - 1), 'z'))
        tubx([(0, .02, 0), (0, .07, 0), (.03, .1, 0), (0, .12, 0), (-.03, .1, 0)], .004, 'acer', on, rodo=.02, n=6)
        tubx([(-.17, -.045, 0), (0, .02, 0), (.17, -.045, 0), (-.17, -.045, 0)], .005, 'acer', on, rodo=.02, n=6)
        def tors(t, a):
            w = corba([(0, .062), (.05, .08), (.13, .155), (.22, .178), (.45, .165), (.7, .135), (.8, .148), (1, .125)], t); d = corba([(0, .045), (.08, .05), (.25, .062), (.55, .068), (.7, .05), (.82, .06), (1, .035)], t)
            c, s_ = math.cos(a), math.sin(a); k = 1 + (.02 + .3 * max(0, t - .12) ** .8) * ona(a, t, F) * (1 if t < .92 else .5) + (.07 * math.sin(a * 16 + F[2]) * math.exp(-((t - .7) / .05) ** 2))
            x = w * math.copysign(abs(c) ** .85, c) * (1 + (k - 1) * .35); return (x + inc * t, .0 - .54 * t - .06 * (abs(x) / .17) ** 2 * (1 - t), d * s_ * k)
        roba([[tors(j / 21, math.tau * k / 30) for k in range(30)] for j in range(22)], m, on, 'negre')
        for s in (-1, 1):
            q = r.uniform(.01, .035); obre = r.uniform(-.01, .02); G_ = F[3 + (s > 0)]
            files = []                                                                                    # la cama
            for j in range(17):
                t = j / 16; w = corba([(0, .07), (.1, .08), (.25, .077), (.6, .064), (1, .07)], t); d = corba([(0, .05), (.1, .062), (.5, .038), (1, .042)], t); gen = .13 * math.exp(-((t - .52) / .13) ** 2) + .1 * math.exp(-((t - .95) / .08) ** 2)
                files.append([(s * (.074 + .012 * t + obre * t) + inc * (1 + t) + w * math.cos(a) * (1 + .09 * ona(a, t * 2, F[2:])), -.44 - .66 * t + .006 * math.sin(a * 2 + G_), q * math.sin(t * 3) + d * math.sin(a) * (1 + .22 * ona(a, t * 2, F[1:]) + gen * math.sin(t * 60 + G_ + 1.4 * math.cos(a)))) for a in [math.tau * k / 18 for k in range(18)]])
            roba(files, m, on)
            anell_ = files[-2]; roba([[(x * 1.0 + (x - s * .086 - inc * 2) * .05, y + dy, z * 1.06) for x, y, z in anell_] for dy in (.012, -.03)], m, on)      # la vora girada
            files = []                                                                                    # la màniga, buida, que surt de l'espatlla
            for j in range(16):
                t = j / 15; w = corba([(0, .035), (.15, .055), (.5, .048), (1, .044)], t); d = corba([(0, .035), (.15, .046), (.55, .03), (1, .036)], t); cx_ = s * (.135 + .072 * math.sin(min(1, t * 3.5) * math.pi / 2) + .012 * t); col = .16 * math.exp(-((t - .5) / .17) ** 2) + .04
                files.append([(cx_ + inc * t + w * math.cos(a) * (1 + .08 * ona(a, t, F[4:])), -.075 - .56 * t + .02 * math.cos(a) * s * (1 - t), .012 + q * math.sin(t * 2.6) + d * math.sin(a) * (1 + .12 * ona(a, t, F[3:]) + col * math.sin(t * 44 + G_ + 1.6 * math.cos(a)))) for a in [math.tau * k / 16 for k in range(16)]])
            roba(files, m, on)
            bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((s * .006, -.075, .072), (s * .05, .012, .03), (s * .082, -.02, .035), (s * .062, -.085, .07))]; bm.faces.new(vs)      # les ales del coll, obertes
            bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.006); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('coll', bm, m, on=on)
        davant = lambda x, t: max((tors(t, a) for a in [math.pi * k / 40 for k in range(1, 40)]), key=lambda p: -abs(p[0] - x - inc * t))
        tubx([(x, y, z + .001) for x, y, z in [davant(0, .1 + .88 * k / 12) for k in range(13)]], .0045, 'negre', on, rodo=.001, n=6)      # la cremallera
        bm = bmesh.new(); g = [[bm.verts.new(V(davant(.045 + .085 * u / 3, .2 + .17 * w / 3)) + V((0, 0, .004))) for u in range(4)] for w in range(4)]      # la butxaca del pit, enganxada a la tela, i la tapeta
        for w in range(3):
            for u in range(3): bm.faces.new((g[w][u], g[w][u + 1], g[w + 1][u + 1], g[w + 1][u]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.transform(GB @ ESPAI[0]); obj('butxaca', bm, m, True, on)
        c0, c1 = davant(.043, .2), davant(.132, .2); caixa(((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2 - .008, max(c0[2], c1[2]) + .009), (.098, .032, .006), m, on, R(math.atan2(c1[1] - c0[1], c1[0] - c0[0])), bis=.002)
    en(None)


def vestidors():
    """La rentadora (cara de davant, z 1,3), el cistell de les brutes, el banc de llistons i la caixa d'eines (una peça)."""
    on = FIXES['vestidors']
    cx, z = 97.1, 1.3; en(Matrix.Translation(V((cx, 0, z))) @ Matrix.Diagonal((.8, .8, 1, 1)) @ Matrix.Translation(V((-cx, 0, -z))))      # (1703) feia 1,6 m d'alt: més que la Vet
    caixa((cx, .8, z + .005), (1.72, 1.52, .01), 'nimbus_s', on, bis=.004)
    rev((cx, .6, z), [(.25, 0), (.33, 0), (.33, .03), (.3, .06), (.25, .045), (.25, 0)], 'cromat', on, 'z', 48, False, False)
    disc((cx, .6, z), .255, .02, 'vidre', on, n=48)
    caixa((cx + .36, .6, z + .04), (.05, .14, .04), 'cromat', on, bis=.012)
    for y in (.45, .75): caixa((cx - .34, y, z + .025), (.05, .1, .04), 'cromat', on, bis=.01)
    caixa((cx - .55, 1.12, z + .012), (.36, .14, .02), 'nimbus_t', on, bis=.006)
    for k in range(3): rev((cx - .65 + k * .1, 1.12, z + .02), [(0, 0), (.025, 0), (.025, .02), (.02, .03), (0, .03)], 'negre', on, 'z', 18)
    caixa((cx + .55, 1.12, z + .015), (.3, .1, .03), 'nimbus_t', on, bis=.008); caixa((cx + .55, 1.12, z + .033), (.08, .02, .01), 'negre', on, bis=.003)
    for x in (cx - .8, cx + .8): rev((x, 0, z - .05), [(0, 0), (.035, 0), (.03, .03), (0, .03)], 'negre', on, 'y', 12)
    en(None)
    # el cistell: reixa (anells i barres) i la roba
    c = V((98.95, 0, .7))
    for y in (.02, .35, .68): anell((c.x, c.y + y - .008, c.z), .372, .388, .016, 'acer', on, 'y', 48)
    for k in range(24):
        a = k * math.tau / 24; rev((c.x + .38 * math.cos(a), .01, c.z + .38 * math.sin(a)), [(0, 0), (.006, 0), (.006, .68), (0, .68)], 'acer', on, 'y', 5)
    disc((c.x, .01, c.z), .37, .01, 'acer', on, 'y', 40)
    for k, (dx, dz, sx, sy, sz, m) in enumerate(((.1, .1, .22, .1, .18, 'tela'), (-.12, -.05, .2, .12, .2, 'tela2'), (0, -.15, .18, .1, .16, 'tela'), (-.05, .14, .2, .11, .18, 'tela2'), (.08, -.08, .16, .1, .15, 'tela2'))):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
        for v in bm.verts:
            d = v.co.copy(); n_ = 1 + .18 * math.sin(d.x * 7 + k) * math.cos(d.y * 6 - k) + .08 * math.sin(d.z * 13)
            v.co = V((d.x * sx * n_, d.y * sy * n_, d.z * sz * n_))
        bm.transform(GB @ Matrix.Translation(c + V((dx, .55 + k * .035, dz))) @ R(k * 1.3, 'y')); obj('roba', bm, m, True, on)
    loft([(c.x + .38, .66, c.z + .05), (c.x + .41, .55, c.z + .07), (c.x + .42, .42, c.z + .06)], [(.04, .03), (.042, .028), (.038, .026)], 'tela2', on)
    # el banc: com l'altre dels vestidors (trastos.py, seient; 1703), de la mateixa mida
    c = V((93.45, 0, 4.95))
    for k in range(4): caixa(c + V((0, .432, -.2 + k * .133)), (1.9, .034, .112), 'fusta_u', on, bis=.007)
    for x in (-.74, .74):
        tubx([tuple(c + V(q)) for q in ((x, .0, -.24), (x, .4, -.2), (x, .4, .2), (x, .0, .24))], .017, 'ferro', on, rodo=.05, n=12); tubx([tuple(c + V(q)) for q in ((x, .13, -.227), (x, .13, .227))], .012, 'ferro', on, rodo=.001, n=10); caixa(c + V((x, .411, 0)), (.05, .008, .46), 'ferro', on, bis=.002)
        for z_ in (-.24, .24): rev(tuple(c + V((x, 0, z_))), [(.026, 0), (.026, .02), (.02, .03), (.0175, .03)], 'goma', on, 'y', 16)
    tubx([tuple(c + V((-.74, .13, 0))), tuple(c + V((.74, .13, 0)))], .012, 'ferro', on, rodo=.001, n=10)
    # la caixa d'eines (es pot endur): taronja, la tapa, la nansa, els tancaments i un tornavís
    L = PECES['caixaEines']; p = V((93.4, .6, 4.95))
    caixa(p + V((0, -.04, 0)), (.55, .22, .26), 'taronja', L, bis=.018); caixa(p + V((0, .1, 0)), (.57, .07, .28), 'taronja', L, bis=.018)
    caixa(p + V((0, .066, 0)), (.565, .01, .275), 'negre', L, bis=.002)
    for x in (-.2, .2): caixa(p + V((x, .07, .145)), (.05, .06, .018), 'acer', L, bis=.008)
    tubx([tuple(p + V(q)) for q in ((-.12, .135, 0), (-.12, .2, 0), (.12, .2, 0), (.12, .135, 0))], .012, 'negre', L, rodo=.04, n=8)
    tubx([tuple(p + V((.04, .15, -.06))), tuple(p + V((.2, .2, -.06)))], .006, 'acer', L, rodo=.01, n=6)
    tubx([tuple(p + V((-.02, .13, -.06))), tuple(p + V((.05, .155, -.06)))], .013, 'ocrem', L, rodo=.01, n=8)


def armari():
    """L'armari dels vestidors (x 100,2..101,8, z 0,1..1,15, 2,3 d'alt): la carcassa, el sòcol, la porta dreta i l'esquerra (una peça, s'obre)."""
    on = FIXES['armari']; x0, x1, z0, z1, alt = 100.2, 101.8, .1, 1.15, 2.3; w, cx = x1 - x0, (x0 + x1) / 2
    caixa((cx, .05, (z0 + z1) / 2 - .02), (w - .02, .1, z1 - z0 - .06), 'negre', on, bis=.004)
    for x in (x0 + .01, x1 - .01): caixa((x, alt / 2 + .05, (z0 + z1) / 2 - .02), (.02, alt - .1, z1 - z0 - .04), 'armari', on, bis=.006)
    caixa((cx, alt - .01, (z0 + z1) / 2 - .02), (w, .02, z1 - z0 - .04), 'armari', on, bis=.006); caixa((cx, alt / 2 + .05, z0 + .01), (w, alt - .1, .02), 'armari', on, bis=.004)
    caixa((cx, .11, (z0 + z1) / 2), (w, .02, z1 - z0 - .06), 'armari', on, bis=.004); caixa((cx, alt / 2 + .05, (z0 + z1) / 2), (.015, alt - .2, z1 - z0 - .1), 'armari', on, bis=.004)
    caixa((cx, 1.55, (z0 + z1) / 2), (w - .04, .015, z1 - z0 - .1), 'armari', on, bis=.003)
    tubx([(x0 + .05, 1.85, (z0 + z1) / 2), (x1 - .05, 1.85, (z0 + z1) / 2)], .012, 'acer', on, rodo=.01, n=8)
    caixa((cx, alt / 2, z0 + .03), (w - .06, alt - .3, .01), 'negre', on, bis=0)
    def porta(xa, s, L):
        pw = w / 2 - .03; xc = xa + s * pw / 2
        caixa((xc, .12 + (alt - .2) / 2, z1 - .015), (pw, alt - .2, .03), 'armari', L, bis=.01)
        for y0 in (.3, alt - .62):
            for k in range(6): caixa((xc, y0 + k * .045, z1 + .003), (pw * .55, .018, .012), 'negre', L, R(-.5, 'x'), bis=.002)
        caixa((xa + s * (pw - .08), .12 + (alt - .2) / 2, z1 + .02), (.03, .22, .03), 'acer', L, bis=.008)
        caixa((xa + s * (pw - .08), .12 + (alt - .2) / 2 - .16, z1 + .006), (.05, .07, .012), 'acer', L, bis=.004)
        caixa((xc, alt - .95, z1 + .003), (.18, .08, .006), 'acer', L, bis=.002); caixa((xc, alt - .95, z1 + .006), (.15, .055, .002), 'paper', L, bis=0)
        lletra('07' if s > 0 else '08', (xc, alt - .95, z1 + .007), .04, 'negre', L)
        for y in (.35, alt - .4): caixa((xa - s * .005, y, z1 - .01), (.012, .1, .03), 'acer', L, bis=.003)
    porta(x0 + .02, 1, PECES['armariPorta']); porta(x1 - .02, -1, on)


def magatzem():
    """Els dos prestatges del magatzem (muntants perforats, travessers, el fons) i el que hi ha a sobre, igual que sales.ts (el mateix atzar)."""
    on = FIXES['magatzem']; z0, z1, alt = .1, .75, 2.6
    for x0 in (113, 116.5):
        x1 = x0 + 2.6
        caixa(((x0 + x1) / 2, alt / 2, z0 + .015), (x1 - x0, alt, .02), 'armari', on, bis=.003)
        for x in (x0 + .025, x1 - .025):
            for z in (z0 + .035, z1 - .025):
                caixa((x, alt / 2, z), (.05, alt, .05), 'nimbus_t', on, bis=.005)
                for k in range(26): caixa((x, .08 + k * .1, z + .026), (.018, .035, .003), 'negre', on, bis=0)
        for y in (.04, .575, 1.275, 1.975, alt - .03): caixa(((x0 + x1) / 2, y, z1 - .02), (x1 - x0, .06, .035), 'nimbus_t', on, bis=.006)
    r = [7]
    def rnd(): r[0] = (r[0] * 9301 + 49297) % 233280; return r[0] / 233280
    for x0 in (113, 116.5):
        for y in (.05, .65, 1.35, 2.05):
            x = x0 + .1
            while x < x0 + 2.4:
                k = rnd(); w = .25 + rnd() * .35
                if x0 == 113 and y == 1.35 and 113.9 < x < 114.6: x += .15; continue
                if k < .5:
                    h = .2 + rnd() * .25; d = .35 + rnd() * .2; col = math.floor(rnd() * 3)
                    caixa((x + w / 2, y + .12 + .05, .42), (w, h, d), 'cartro', on, bis=.006)
                    caixa((x + w / 2, y + .12 + .05 + h / 2 + .001, .42), (.05, .002, d + .004), 'cinta', on, bis=0)
                    caixa((x + w / 2, y + .12 + .05, .42 + d / 2 + .001), (min(.14, w * .6), .08, .002), 'paper', on, bis=0)
                elif k < .8:
                    h = .35 + rnd() * .2; col = math.floor(rnd() * 3)
                    rev((x + .15, y, .42), [(0, 0), (.13, 0), (.14, .015), (.14, h - .015), (.13, h), (0, h)], ['bido_g', 'bido_v', 'bido_e'][col], on, 'y', 24)
                    for yy in (h * .33, h * .66): anell((x + .15, y + yy, .42), .138, .145, .015, ['bido_g', 'bido_v', 'bido_e'][col], on, 'y', 24)
                    hexa((x + .2, y + h, .38), .02, .012, 'acer', on, 'y')
                else:
                    rev((x + .15, y + .0, .42), [(.08, 0), (.16, 0), (.16, .08), (.08, .08), (.08, 0)], 'goma', on, 'y', 24, False, False)
                x += w + .08


def carro():
    """El carro de recanvis de l'hangar (x 161,1..162, z 5,8..6,8): el bastidor de ferro amb rodes, la caixa de llistons i el que hi ha a dins."""
    on = FIXES['carro']; x0, x1, z0, z1, alt = 161.1, 162., 5.8, 6.8, .9; w, d, cx, cz = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2
    caixa((cx, .17, cz), (w, .05, d), 'ferro', on, bis=.008)
    for x in (x0 + .1, x1 - .1):
        for z in (z0 + .1, z1 - .1):
            caixa((x, .13, z), (.08, .04, .08), 'ferro', on, bis=.005); rev((x - .02, .07, z), [(0, 0), (.065, 0), (.07, .01), (.07, .03), (.065, .04), (0, .04)], 'goma', on, 'x', 20)
            caixa((x, .1, z), (.05, .07, .02), 'ferro', on, bis=.004)
    tubx([(x0 - .05, .2, z0 + .1), (x0 - .25, .75, z0 + .1), (x0 - .25, .75, z1 - .1), (x0 - .05, .2, z1 - .1)], .018, 'ferro', on, rodo=.06, n=8)
    for k in range(4):
        y = .25 + k * ((alt - .3) / 4) + .06
        caixa((cx, y, z0 + .02), (w, .12, .03), 'biga_u', on, bis=.005); caixa((cx, y, z1 - .02), (w, .12, .03), 'biga_u', on, bis=.005)
        caixa((x0 + .02, y, cz), (.03, .12, d), 'biga_v', on, bis=.005); caixa((x1 - .02, y, cz), (.03, .12, d), 'biga_v', on, bis=.005)
    for x in (x0 + .03, x1 - .03):
        for z in (z0 + .03, z1 - .03): caixa((x, .2 + (alt - .2) / 2, z), (.05, alt - .2, .05), 'biga_y', on, bis=.005)
    anell((cx - .1, alt - .09, cz), .09, .17, .08, 'goma', on, 'y', 24)
    rev((cx + .02, alt - .02, cz + .15), [(0, 0), (.08, 0), (.08, .26), (0, .26)], 'llauto', on, 'x', 18)
    caixa((cx + .1, alt - .08, cz - .2), (.3, .1, .25), 'paper', on, bis=.03)


def purga():
    """El panell de la purga (comptadors, x 127,4..130,6): els tubs i els cossos de les vàlvules A i B; els volants són peces (taronja: es toquen)."""
    on = FIXES['purga']
    for x, nom in ((128.2, 'purgaA'), (129.8, 'purgaB')):
        tubx([(x, .5, .36), (x, 1.18, .36)], .045, 'nimbus_t', on, rodo=.01, n=14)
        tubx([(x, 1.42, .36), (x, 1.56, .36), (x, 1.6, .29)], .045, 'nimbus_t', on, rodo=.05, n=14)
        rev((x, 1.18, .36), [(0, 0), (.07, 0), (.09, .04), (.09, .2), (.07, .24), (0, .24)], 'nimbus_t', on, 'y', 24)
        rev((x, 1.3, .36), [(0, 0), (.05, 0), (.05, .08), (.035, .1), (.025, .14), (0, .14)], 'nimbus_t', on, 'z', 20)
        anell((x, .9, .36), .044, .065, .03, 'acer', on, 'y', 20)
        roda_maniobra((x, 1.3, .52), .17, 'taronja', PECES[nom], 4)


def manometre():
    """El manòmetre gran de la paret de les màquines (eix de l'agulla a (-2, 1,5)): la caixa rodona, l'esfera amb l'escala i el tub fins a la canonada."""
    on = FIXES['manometre']; x, y = -2, 1.5
    rev((x, y, 0), [(0, 0), (.3, 0), (.3, .09), (.28, .1), (0, .1)], 'negre', on, 'z', 56)
    rev((x, y, .1), [(.255, 0), (.31, 0), (.31, .02), (.29, .04), (.262, .045), (.255, 0)], 'cromat', on, 'z', 56, False, False)
    disc((x, y, .1), .258, .022, 'escala', on, n=56)
    for k in range(25):
        a = math.radians(90 - 63 + k * 126 / 24); r0 = .2; gros = k % 4 == 0
        caixa((x + r0 * math.cos(a), y + r0 * math.sin(a), .1225), (.006 if gros else .003, .04 if gros else .022, .001), 'negre', on, R(a - math.pi / 2), bis=0)
    for k in range(20):
        a = math.radians(90 + 63 - k * 30 / 19); caixa((x + .225 * math.cos(a), y + .225 * math.sin(a), .1225), (.014, .012, .001), 'vermell_b', on, R(a - math.pi / 2), bis=0)
    disc((x, y, .122), .02, .006, 'negre', on, n=16)
    caixa((x, y - .13, .1225), (.12, .035, .001), 'negre', on, bis=0)
    for a in (45, 135, 225, 315): hexa((x + .285 * math.cos(math.radians(a)), y + .285 * math.sin(math.radians(a)), .1), .012, .01, 'acer', on)
    tubx([(x - .05, y - .3, .05), (x - .05, .95, .05), (x - .05, .82, .2), (x - .05, .8, .78)], .008, 'coure', on, rodo=.06, n=8)
    L = PECES['agullaBomba']
    caixa((x, y + .1, .128), (.006, .24, .002), 'negre', L, bis=0); caixa((x, y - .03, .128), (.02, .05, .002), 'negre', L, bis=0)
    disc((x, y, .128), .012, .006, 'cromat', L, n=16)


def cabina():
    """La llitera de la Vet, el prestatge (tassa, llibres, la foto, la llanterna) i la consola de la ruta, amb la pantalla (la de three, a sobre)."""
    on = FIXES['cabina']
    x0, x1, z0, z1 = -43.85, -43.0, 2.6, 4.6; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    for x in (x0 + .03, x1 - .03):
        for z in (z0 + .03, z1 - .03): rev((x, 0, z), [(0, 0), (.022, 0), (.022, .5), (0, .5)], 'ferro', on, 'y', 10); rev((x, 0, z), [(0, 0), (.03, 0), (.03, .015), (0, .015)], 'goma', on, 'y', 10)
        tubx([(x, .42, z0 + .03), (x, .42, z1 - .03)], .02, 'ferro', on, rodo=.01, n=10)
    for z in (z0 + .03, z1 - .03):
        tubx([(x0 + .03, .42, z), (x1 - .03, .42, z)], .02, 'ferro', on, rodo=.01, n=10)
        tubx([(x0 + .03, .5, z), (x0 + .03, .78, z), (x1 - .03, .78, z), (x1 - .03, .5, z)], .016, 'ferro', on, rodo=.06, n=10)
    for k in range(9): tubx([(x0 + .06, .43, z0 + .2 + k * .2), (x1 - .06, .43, z0 + .2 + k * .2)], .005, 'acer', on, rodo=.01, n=6)
    # el matalàs (de vores rodones, amb els botons), la manta caiguda d'un costat i el coixí
    caixa((cx, .52, cz), (x1 - x0 - .07, .14, z1 - z0 - .08), 'tela_m', on, bis=.05)
    for i in range(3):
        for j in range(8): disc((x0 + .2 + i * .22, .59, z0 + .25 + j * .22), .012, .004, 'tela_m', on, 'y', 8)
    bm = bmesh.new(); nu, nv = 10, 14; W, D = x1 - x0 + .14, 1.2
    vs = [[bm.verts.new((0, 0, 0)) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv; x = x0 - .07 + u * W; z = z1 - .05 - v * D
            yy = .603 + .006 * (1 + math.sin(v * 9 + u * 3)) + .004 * (1 + math.sin(u * 14))
            if x > x1 - .02: yy -= (x - (x1 - .02)) * 3.2; x = x1 - .02 + (x - (x1 - .02)) * .3
            if x < x0 + .02: yy -= (x0 + .02 - x) * 3.2; x = x0 + .02 - (x0 + .02 - x) * .3
            vs[j][i].co = GB.to_3x3() @ V((x, yy, z))
    for j in range(nv):
        for i in range(nu): bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.012); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); obj('manta', bm, 'manta', True, on)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    for v in bm.verts: d = v.co.copy(); v.co = V((d.x * .26 * (1 - .15 * d.z ** 2), d.y * .15, d.z * .07 * (1 - .3 * d.x ** 2)))
    bm.transform(GB @ Matrix.Translation(V((cx, .65, z0 + .26))) @ R(.08, 'y') @ R(math.pi / 2, 'x')); obj('coixi', bm, 'coixi', True, on)
    # el prestatge: la lleixa, les mènsules, cinc llibres (un de tombat), la tassa, la foto i la llanterna
    p0, p1, y = -34.3, -32.5, 1.65
    caixa(((p0 + p1) / 2, y, .14), (p1 - p0, .035, .26), 'fusta_u', on, bis=.006)
    for x in (p0 + .15, p1 - .15): caixa((x, y - .09, .02), (.03, .16, .03), 'ferro', on); caixa((x, y - .03, .12), (.03, .03, .2), 'ferro', on); tubx([(x, y - .16, .03), (x, y - .03, .2)], .008, 'ferro', on, rodo=.01, n=6)
    for i, (m, h) in enumerate((('llibre1', .2), ('llibre2', .24), ('llibre3', .22), ('llibre4', .2), ('llibre1', .21))):
        caixa((p0 + .12 + i * .05, y + .02 + h / 2, .14), (.042, h, .16), m, on, R(.25 if i == 4 else 0), bis=.004)
        caixa((p0 + .12 + i * .05 - (.0 if i < 4 else .02), y + .02 + h / 2, .221), (.03, h - .02, .002), 'paper', on, R(.25 if i == 4 else 0), bis=0)
    tx = p0 + .7
    rev((tx, y + .018, .15), [(0, 0), (.04, 0), (.045, .1), (.041, .1), (.036, .01), (0, .01)], 'esmalt', on, 'y', 28)
    tubx([(tx + .044, y + .08, .15), (tx + .075, y + .075, .15), (tx + .075, y + .04, .15), (tx + .042, y + .035, .15)], .007, 'esmalt', on, rodo=.02, n=8)
    en(Matrix.Translation(V((p0 + 1.05, y + .13, .12))) @ R(-.15, 'x'))
    caixa((0, 0, 0), (.18, .22, .015), 'fusta_u', on, bis=.004); caixa((0, 0, .008), (.14, .18, .002), 'foto', on, bis=0)
    en(None)
    rev((p0 + 1.36, y + .05, .16), [(0, 0), (.03, 0), (.03, .14), (.038, .16), (.038, .2), (0, .2)], 'vermell', on, 'x', 20)
    disc((p0 + 1.56, y + .05, .16), .03, .002, 'vidre', on, 'x', 16)
    # la consola de la ruta: el moble (portes, reixetes, botons), el pupitre inclinat i la caixa de la pantalla, que mira com la de three (rx -0,5)
    on = FIXES['cabina']; x0, x1, z0, z1 = -36.4, -34.6, .2, 1.0; cx = (x0 + x1) / 2
    caixa((cx, .52, (z0 + z1) / 2), (x1 - x0 + .02, 1.04, z1 - z0 + .02), 'panell', on, bis=.02)
    caixa((cx, .04, z1 - .02), (x1 - x0 - .04, .08, .03), 'negre', on, bis=.004)
    for s in (-1, 1):
        caixa((cx + s * .45, .5, z1 + .012), (.84, .76, .012), 'panell', on, bis=.006)
        for k in range(8): caixa((cx + s * .45, .2 + k * .025, z1 + .02), (.4, .01, .006), 'negre', on, bis=0)
        caixa((cx + s * .08, .55, z1 + .03), (.02, .12, .02), 'cromat', on, bis=.006)
    caixa((cx, 1.0, z1 - .15), (x1 - x0 + .04, .06, .4), 'panell', on, R(-.35, 'x'), bis=.012)
    for k in range(6):
        rev((x0 + .25 + k * .26, 1.03, z1 - .06), [(0, 0), (.022, 0), (.022, .02), (.017, .03), (0, .03)], ['verd_b', 'vermell_b', 'baquelita'][k % 3], on, (0, .94, .34), 16)
    T = Matrix.Translation(V((-35.5, 1.45, .7))) @ R(-.5, 'x'); en(T)
    caixa((0, 0, -.07), (1.46, .78, .12), 'panell', on, bis=.03)
    for (px, py, w, h) in ((0, .355, 1.46, .07), (0, -.355, 1.46, .07), (-.695, 0, .07, .78), (.695, 0, .07, .78)): caixa((px, py, .0), (w, h, .02), 'baquelita', on, bis=.006)
    caixa((0, -.5, -.18), (.3, .5, .08), 'panell', on, R(.5, 'x'), bis=.01)
    en(None)


def banc_adaptador():
    """El banc de l'adaptador al magatzem (x 119,4..121,6, z 0,2..1,2, 0,9 d'alt): el tauler, els peus, el calaix, l'estant de sota, un cargol de banc."""
    on = FIXES['magatzem']; x0, x1, z0, z1, alt = 119.4, 121.6, .2, 1.2, .9; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    caixa((cx, alt - .03, cz), (x1 - x0 + .03, .06, z1 - z0 + .03), 'fusta_u', on, bis=.008)
    for x in (x0 + .04, x1 - .04):
        for z in (z0 + .04, z1 - .04): caixa((x, (alt - .06) / 2, z), (.05, alt - .06, .05), 'nimbus_t', on, bis=.006)
        caixa((x, .15, cz), (.05, .05, z1 - z0 - .08), 'nimbus_t', on, bis=.006)
    caixa((cx, .18, cz), (x1 - x0 - .08, .025, z1 - z0 - .06), 'nimbus_t', on, bis=.004)
    for z in (z0 + .02, z1 - .02): caixa((cx, .5, z), (x1 - x0 - .06, .6, .015), 'armari', on, bis=.004)
    caixa((x0 + .4, .68, z1 + .002), (.6, .2, .02), 'armari', on, bis=.006); caixa((x0 + .4, .68, z1 + .02), (.14, .025, .02), 'acer', on, bis=.006)
    for x in (x0 + .07, x1 - .07): caixa((x, .5, cz), (.015, .6, z1 - z0 - .06), 'armari', on, bis=.004)
    vx = x1 - .25
    caixa((vx, alt + .04, z1 - .12), (.16, .08, .12), 'nimbus_t', on, bis=.01); caixa((vx, alt + .1, z1 - .12), (.2, .06, .03), 'nimbus_t', on, bis=.006)
    tubx([(vx, alt + .07, z1 - .05), (vx, alt + .07, z1 + .1)], .01, 'acer', on, rodo=.01, n=8); tubx([(vx - .07, alt + .07, z1 + .1), (vx + .07, alt + .07, z1 + .1)], .007, 'acer', on, rodo=.01, n=6)
    for k in range(6):
        b_ = (k * 37) % 11 / 11; caixa((x0 + .3 + k * .12, alt + .004, z0 + .25 + b_ * .2), (.06, .008, .14), ['acer', 'negre', 'llauto'][k % 3], on, R(b_ * 2, 'y'), bis=.002)
    # (1757) l'adaptador de tres cables: la caixa del llumet, un peu per a cada etiqueta (la placa la posa el joc: diu de quina pota de la vella surt) amb el seu born, i
    # els tres cables, que hi van per damunt del banc
    bx, bz = x1 - .25, .8; caixa((bx, alt + .03, bz), (.26, .06, .2), 'baquelita', on, bis=.008); caixa((bx, alt + .062, bz), (.22, .006, .16), 'alumini', on, bis=.002)
    anell((bx, alt + .064, bz), .05, .064, .014, 'cromat', on, 'y', 24)
    for sx in (-1, 1):
        for sz in (-1, 1): disc((bx + sx * .095, alt + .064, bz + sz * .065), .007, .004, 'cromat', on, 'y', 8)
    for k, (x, mat) in enumerate(((120.0, 'vermell_b'), (120.5, 'taronja'), (121.0, 'negre'))):
        caixa((x, alt + .012, 1.04), (.3, .024, .2), 'baquelita', on, bis=.005); caixa((x, alt + .0796, 1.0845), (.38, .165, .01), 'planxa6', on, R(-.8, 'x'), bis=.002)      # el faristol de l'etiqueta
        for sx in (-1, 1): caixa((x + sx * .12, alt + .05, 1.04), (.012, .07, .04), 'acer', on, bis=.002)
        rev((x, alt + .024, .985), [(.018, 0), (.018, .012), (.008, .014), (.008, .034), (.015, .036), (.015, .052), (0, .055)], 'llauto', on, 'y', 14)      # el born
        z_ = bz - .06 + k * .06; ps = [(bx - .13, alt + .03, z_), (bx - .19, alt + .024, z_), (bx - .3 - .08 * (2 - k), alt + .009, z_ - .05 + .02 * k), (x + .2, alt + .009, .72 + .06 * k), (x + .06, alt + .009, .78), (x - .04, alt + .012, .87), (x - .01, alt + .045, .94), (x, alt + .042, .98)]
        tubx(ps, .009, mat, on, rodo=.05, n=10); rev((bx - .13, alt + .03, z_), [(.014, 0), (.014, .012), (.01, .02)], 'goma', on, (-1, 0, 0), 12)


def rellotge(c, r, nom, on, marques=11, arc=270):
    """Un rellotge d'avió (dins d'ESPAI, de cara a +z): l'esfera negra, les marques i el nom crema, l'agulla, el bisell amb quatre cargols."""
    x, y, z = c
    disc((x, y, z), r, .006, 'baquelita', on, n=48)
    rev((x, y, z), [(r * .96, 0), (r * 1.22, 0), (r * 1.22, .02), (r * 1.1, .028), (r * 1.0, .012), (r * .96, 0)], 'negre', on, 'z', 48, False, False)
    for k in range(marques):
        a = math.radians(90 + arc / 2 - k * arc / (marques - 1)); gros = k % 2 == 0
        caixa((x + r * .8 * math.cos(a), y + r * .8 * math.sin(a), z + .0065), (.004 if gros else .0025, r * (.22 if gros else .13), .001), 'escala', on, R(a - math.pi / 2), bis=0)
    lletra(nom, (x, y - r * .42, z + .007), r * .22, 'escala', on)
    a = math.radians(90 + arc / 2 - arc * .37); caixa((x + r * .3 * math.cos(a), y + r * .3 * math.sin(a), z + .009), (.005, r * .75, .001), 'escala', on, R(a - math.pi / 2), bis=0)
    disc((x, y, z + .007), r * .08, .004, 'negre', on, n=12)
    for k in range(4):
        a = math.radians(45 + 90 * k); disc((x + r * 1.12 * math.cos(a), y + r * 1.12 * math.sin(a), z + .018), .007, .003, 'cromat', on, n=8)


def interruptor(c, on, amunt=True):
    """Un interruptor de palanca (dins d'ESPAI): la placa, la femella i la palanca cromada."""
    x, y, z = c
    caixa((x, y, z + .002), (.05, .07, .004), 'negre', on, bis=.001)
    hexa((x, y, z + .004), .011, .008, 'cromat', on)
    rev((x, y, z + .012), [(.003, 0), (.0045, .04), (.006, .045), (0, .046)], 'cromat', on, (0, .35 if amunt else -.35, 1), 10)


def cabina6():
    """La cabina de la 6, al final (x 200..204, finestra a z 0): el marc del parabrisa amb la goma i l'eixugaparabrises, el tauler inclinat
    (rellotges, els marcs de les dues pantalles i dels llumets, que són de three i fan llum), el moble de sota, els dos volants, la consola del mig
    amb el gas, els pedals, els dos seients (el de la dreta, amb l'arnès) i un extintor. Les mans i els peus de la Vet (cisterna/peces.ts) hi encaixen."""
    on = FIXES['cabina6']
    # el parabrisa: el marc, tres vidres (el de fora és la vista de three), la goma de cada vidre, els reblons, l'eixugaparabrises del mig
    caixa((202, 2.3, .07), (3.64, .16, .14), 'planxa6', on, bis=.02); caixa((202, .52, .07), (3.64, .1, .14), 'planxa6', on, bis=.015)
    for x, w in ((200.25, .16), (201.15, .08), (202.85, .08), (203.75, .16)): caixa((x, 1.41, .07), (w, 1.7, .14), 'planxa6', on, bis=.015)
    for x0, x1 in ((200.33, 201.11), (201.19, 202.81), (202.89, 203.67)):
        cx = (x0 + x1) / 2
        for y in (.585, 2.21): caixa((cx, y, .05), (x1 - x0, .03, .03), 'goma', on, bis=.006)
        for x in (x0 + .015, x1 - .015): caixa((x, 1.4, .05), (.03, 1.6, .03), 'goma', on, bis=.006)
    for x in (201.15, 202.85):
        for k in range(9): disc((x, .7 + k * .19, .14), .008, .004, 'planxa6', on, n=8)
    for k in range(15): disc((200.6 + k * .2, 2.27, .14), .008, .004, 'planxa6', on, n=8)
    disc((202, .66, .12), .025, .02, 'negre', on, n=16)
    en(Matrix.Translation(V((202, .66, .13))) @ R(.35))
    caixa((0, .32, 0), (.018, .64, .012), 'negre', on, bis=.003); caixa((-.03, .62, .02), (.02, .6, .012), 'goma', on, R(-.05), bis=.004)
    en(None)
    # el tauler: inclinat (com el de three), amb la visera a dalt
    T = Matrix.Translation(V((202, .95, .55))) @ R(-.75, 'x'); en(T)
    caixa((0, 0, 0), (3.5, .62, .12), 'planxa6', on, bis=.02)
    caixa((0, .33, .1), (3.56, .05, .26), 'negre', on, bis=.015)
    caixa((0, -.32, .03), (3.5, .03, .06), 'negre', on, bis=.006)
    for i, nom in enumerate((txt('esferaAlt'), txt('esferaVel'), txt('esferaRumb'))): rellotge((-1.25 + i * .26, .05, .06), .1, nom, on)
    for i, nom in enumerate((txt('esferaPres'), txt('esferaTemp'))): rellotge((-1.55 + i * 1.03, -.1 if i else .1, .06), .06, nom, on, 7, 240)
    for x in (-.35, .45):
        for (px, py, w, h) in ((0, .155, .5, .05), (0, -.155, .5, .05), (-.235, 0, .03, .36), (.235, 0, .03, .36)): caixa((x + px, .04 + py, .072), (w, h, .024), 'baquelita', on, bis=.006)
        for sx in (-1, 1):
            for sy in (-1, 1): disc((x + sx * .23, .04 + sy * .155, .084), .006, .003, 'cromat', on, n=8)
        for k in range(5): caixa((x - .16 + k * .08, -.18, .07), (.05, .035, .02), 'baquelita', on, bis=.004)
    for i in range(8):
        x, y = .95 + (i % 4) * .09, -.12 + (i // 4) * .09; anell((x, y, .06), .022, .03, .014, 'cromat', on, 'z', 16)
    caixa((1.085, .14, .062), (.36, .06, .004), 'alumini', on, bis=.001); lletra(txt('avisos'), (1.085, .14, .065), .03, 'negre', on)
    for i in range(6): interruptor((-1.3 + i * .12, -.2, .06), on, i % 2 == 0)
    for x in (-1.7, -.12, .8, 1.7):
        for y in (-.27, .27): disc((x, y, .06), .007, .003, 'cromat', on, n=8)
    en(None)
    # el moble de sota: el frontal, unes reixetes i el sòcol
    caixa((202, .46, .35), (3.5, .92, .5), 'planxa6', on, bis=.02)
    for s in (-1, 1):
        for k in range(7): caixa((202 + s * 1.1, .15 + k * .03, .605), (.5, .012, .01), 'negre', on, bis=0)
    caixa((202, .03, .61), (3.46, .06, .02), 'negre', on, bis=.004)
    # els volants: la columna surt del moble, el volant de banyes, la funda de goma
    for x in (201.25, 202.75):
        rev((x, .8, .6), [(.065, 0), (.07, .03), (.05, .06), (.06, .09), (.045, .12), (.04, .14)], 'goma', on, 'z', 20, False)
        rev((x, .8, .7), [(.026, 0), (.026, .17), (.034, .18), (.034, .2), (0, .2)], 'acer', on, 'z', 20)
        caixa((x, .83, .9), (.16, .1, .05), 'negre', on, bis=.02)
        tubx([(x - .2, .975, .91), (x - .2, .82, .91), (x - .12, .8, .91), (x + .12, .8, .91), (x + .2, .82, .91), (x + .2, .975, .91)], .022, 'negre', on, rodo=.05, n=12)
        for s in (-1, 1): rev((x + s * .2, .86, .91), [(.028, 0), (.03, .02), (.03, .1), (.026, .115), (0, .12)], 'goma', on, 'y', 14)
        caixa((x + .13, .97, .91), (.02, .02, .02), 'vermell_b', on, bis=.004)
        # els pedals
        for s in (-1, 1):
            caixa((x + s * .1, .14, .82), (.09, .2, .025), 'ferro', on, R(.5, 'x'), bis=.006)
            for k in range(4): caixa((x + s * .1, .07 + k * .045, .835 - k * .024), (.08, .008, .006), 'goma', on, R(.5, 'x'), bis=0)
            tubx([(x + s * .1, .14, .8), (x + s * .1, .14, .6)], .012, 'acer', on, rodo=.01, n=8)
    # la consola del mig, amb el quadrant del gas (la palanca de l'esquerra, la que fa servir la Vet) i la roda de compensació
    caixa((202, .3, 1.25), (.4, .6, .7), 'planxa6', on, bis=.03)
    caixa((202, .615, 1.25), (.36, .03, .62), 'negre', on, bis=.008)
    for x in (201.95, 202.07):
        caixa((x, .632, 1.22), (.025, .01, .36), 'baquelita', on, bis=.002)
        rot = R(-.4, 'x'); en(Matrix.Translation(V((x, .62, 1.24))) @ rot)
        caixa((0, .1, 0), (.018, .2, .018), 'acer', on, bis=.004)
        en(None)
    rev((201.95, .8, 1.16), [(0, 0), (.03, .005), (.036, .03), (.03, .055), (0, .06)], 'vermell_b', on, (0, .92, -.39), 16)
    rev((202.07, .8, 1.16), [(0, 0), (.026, .005), (.03, .025), (.024, .045), (0, .05)], 'negre', on, (0, .92, -.39), 16)
    en(Matrix.Translation(V((202, .63, 1.47))) @ R(-math.pi / 2, 'x'))
    for k in range(4): interruptor((-.1 + k * .065, 0, 0), on, k % 2 == 1)
    en(None)
    rev((202.2, .42, 1.25), [(0, 0), (.1, 0), (.1, .025), (0, .025)], 'negre', on, 'x', 32)
    for k in range(16):
        a = k * math.tau / 16; caixa((202.215, .42 + .1 * math.sin(a), 1.25 + .1 * math.cos(a)), (.03, .012, .012), 'negre', on, bis=.002)
    # els seients: el peu, el seient i el respatller de cuir amb els bonys dels costats, el reposacaps, el braç de fora
    for x, s in ((201.25, -1), (202.75, 1)):
        disc((x, 0, 1.55), .22, .015, 'ferro', on, 'y', 24)
        for k in range(4): a = k * math.pi / 2 + math.pi / 4; hexa((x + .16 * math.cos(a), .015, 1.55 + .16 * math.sin(a)), .012, .01, 'acer', on, 'y')
        rev((x, .015, 1.55), [(.06, 0), (.06, .2), (.05, .22), (.05, .32), (.07, .34)], 'acer', on, 'y', 20, False)
        caixa((x, .35, 1.52), (.48, .04, .48), 'ferro', on, bis=.008)
        caixa((x, .43, 1.5), (.46, .14, .5), 'cuir', on, bis=.06)
        for sx in (-1, 1): caixa((x + sx * .24, .46, 1.52), (.09, .14, .5), 'cuir', on, bis=.04)
        en(Matrix.Translation(V((x, .85, 1.83))) @ R(.18, 'x'))
        caixa((0, 0, .03), (.48, .74, .13), 'cuir', on, bis=.06)
        for sx in (-1, 1): caixa((sx * .25, -.05, -.02), (.1, .6, .17), 'cuir', on, bis=.045)
        caixa((0, .02, -.05), (.58, .8, .04), 'planxa6', on, bis=.015)
        for sx in (-1, 1): rev((sx * .09, .37, -.02), [(.012, 0), (.012, .12), (0, .12)], 'cromat', on, 'y', 10)
        caixa((0, .54, -.01), (.32, .17, .1), 'cuir', on, bis=.04)
        for k in range(4): caixa((0, -.25 + k * .15, .072), (.4, .006, .004), 'negre', on, bis=0)
        if s > 0:
            for sx in (-1, 1): loft([(sx * .14, .37, .08), (sx * .13, .1, .1), (sx * .1, -.2, .1), (sx * .06, -.42, .2)], [(.025, .004)] * 4, 'arnes', on, 6)
            caixa((0, -.4, .21), (.06, .05, .015), 'cromat', on, R(.2, 'x'), bis=.003)
        en(None)
        bx = x + s * .29
        caixa((bx, .64, 1.6), (.07, .05, .4), 'cuir', on, bis=.02); caixa((bx, .52, 1.72), (.035, .2, .035), 'ferro', on, bis=.006)
    # l'extintor, a la paret de l'esquerra
    rev((200.12, .55, 2.0), [(0, 0), (.065, 0), (.065, .38), (.05, .43), (.022, .45), (0, .45)], 'vermell', on, 'y', 24)
    rev((200.12, 1.0, 2.0), [(.012, 0), (.012, .05), (0, .05)], 'negre', on, 'y', 10); caixa((200.12, 1.06, 2.03), (.02, .02, .09), 'negre', on, bis=.004)
    tubx([(200.12, 1.02, 1.95), (200.12, .98, 1.92), (200.12, .7, 1.91)], .008, 'goma', on, rodo=.04, n=8)
    for y in (.65, .88): caixa((200.06, y, 2.0), (.03, .025, .16), 'acer', on, bis=.004)
    caixa((200.12, .78, 2.066), (.06, .08, .002), 'paper', on, bis=0)


def fes():
    mats(); bomba(); radio(); caixa_fusta(); manometre(); cabina(); banc_adaptador(); cabina6()
    trapa(); valvules(); contenidors(); boca(); granotes(); vestidors(); armari(); magatzem(); carro(); purga()
    print('cantimplora', {k: len(v) for k, v in {**FIXES, **PECES}.items()}, flush=True)


# ─── Coure ─────────────────────────────────────────────────────────────────────

def cou(OUT, desplega, suau, rapid):
    """peces.webp (color), peces_l.webp (llum, com les sales: arrel i guany) i peces.glb, un objecte per nom. Torna el guany."""
    os.makedirs(OUT, exist_ok=True); C.OUT = OUT
    grups = {**FIXES, **PECES}; noms = list(grups); objs = {}
    for i, nom in enumerate(noms):
        o = C.uneix(grups[nom], nom); at = o.data.attributes.new('peca', 'INT', 'FACE'); at.data.foreach_set('value', [i] * len(o.data.polygons)); objs[nom] = o
    tot = C.uneix([objs[n] for n in noms], 'peces')
    textos.a_atles({'peces': noms}); desplega(tot, .002); d = 1024 if rapid else 4096
    C.cycles(16); C.desa(C.cuina_([tot], 'peces', d, 'EMIT', 'color'), 'peces.webp', 90)
    # (1663) la caixa d'eines s'agafa: mentre es cou la llum, 1,2 m més amunt; si no, al banc hi quedava un rectangle negre
    def alca(d):
        k = noms.index('caixaEines'); vs = {v for f, i in zip(tot.data.polygons, tot.data.attributes['peca'].data) if i.value == k for v in f.vertices}
        for v in vs: tot.data.vertices[v].co.z += d
        tot.data.update()
    alca(1.2)
    C.cycles(32 if rapid else 256)
    a = C.pix(C.cuina_([tot], 'peces_l', d // 2, 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, flotant=True, marge=8))[..., :3].mean(2)
    alca(-1.2)
    a = suau(a, 1); g_ = .92 / max(np.percentile(a[a > 0], 99.5), 1e-4)
    y = np.clip(a * g_, 0, 1) ** .5; im = bpy.data.images.new('peces_l', d // 2, d // 2); im.colorspace_settings.name = 'sRGB'
    im.pixels.foreach_set(np.stack([y, y, y, np.ones_like(y)], 2).astype(np.float32).ravel()); C.desa(im, 'peces_l.webp', 93)
    # les sales es couen després, amb aquestes peces de debò al davant: els materials, tornats a la pintura
    for m in {s.material for s in tot.material_slots}: m.node_tree.links.new(m.node_tree.nodes['bsdf'].outputs[0], m.node_tree.nodes['surt'].inputs[0])
    tots = []
    for i, nom in reversed(list(enumerate(noms))):
        bpy.ops.object.select_all(action='DESELECT'); tot.select_set(True); bpy.context.view_layer.objects.active = tot
        if i == 0: tot.name = tot.data.name = nom; tots.append(tot); break
        abans = set(bpy.data.objects); bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(tot.data); lay = bm.faces.layers.int['peca']
        for f in bm.faces: f.select_set(f[lay] == i)
        bmesh.update_edit_mesh(tot.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
        nou = (set(bpy.data.objects) - abans).pop(); nou.name = nou.data.name = nom; tots.append(nou)
    bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'peces.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_animations=False, export_normals=False)      # (el joc no les il·lumina: la llum és cuita)
    print('PECES', {o.name: len(o.data.polygons) for o in tots}, 'guany', g_, flush=True)
    return float(g_)
