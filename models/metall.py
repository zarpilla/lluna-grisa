"""
El que comparteixen els models de metall amb llum de debò (cambra.py, llancadora.py...): planxes, reblons, quadernes, reixes, portes de cantells
rodons, i la cocció amb color, normal, rugositat i oclusió (sense llum cuita). Al joc, `carregaPeces` (src/gris/peces.ts).
"""
import math, os
import bmesh
from mathutils import Matrix
import zona as Z
import cuina as C
import textos
from peces_cisterna import caixa, rev, hexa, tubx, V, GB, ESPAI
from cuina import S, obj

T = lambda x, y, z: Matrix.Translation(V((x, y, z)))


# Peces planes, dins de `en(T)`: u al llarg, y amunt, +z cap enfora

def planxa(u0, u1, y0, y1, mat, on, z=0., gr=.014, bis=.004):
    """Una planxa bisellada sense la cara del darrere (no es veu mai)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); w, h = u1 - u0, y1 - y0
    for v in bm.verts: v.co = V((v.co.x * w, v.co.y * h, v.co.z * gr))
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(v.co.z > 0 for v in e.verts)], offset=min(bis, .4 * gr, .3 * min(w, h)), segments=1, affect='EDGES')
    bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.9], context='FACES')
    bm.transform(GB @ ESPAI[0] @ T((u0 + u1) / 2, (y0 + y1) / 2, z + gr / 2)); return obj('p', bm, mat, on=on)


def icona_sortida(u, y, z, w, on, fons='verd', tinta='blanc'):
    """(1849) El rètol de sortida, sense lletres: el mateix dibuix que src/gris/sortida.ts."""
    h = w / 2; s = h * .8; X, Y = lambda x: u + (x - .3) * s, lambda q: y - h * .4 + q * s; planxa(u - w / 2, u + w / 2, y - h / 2, y + h / 2, fons, on, z, .002, .0006); z += .002
    def taca(pts, k): bm = bmesh.new(); bm.faces.new([bm.verts.new((*p, z + .0004 + k * .00004)) for p in pts]); bm.transform(GB @ ESPAI[0]); obj('i', bm, tinta, on=on)
    cercle = lambda x, q, r, a0=0., a1=math.tau, n=24: [(x + math.cos(a0 + (a1 - a0) * i / n) * r, q + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + (a1 - a0 < 6))]
    taca([(X(.47), Y(.03)), (X(.93), Y(.03)), (X(.93), Y(.97)), (X(.47), Y(.97))], 0); taca(cercle(X(.1), Y(.87), .085 * s), 1); k = 2
    for gr, *q in ((.17, .05, .66, -.02, .44), (.075, .08, .69, .22, .56, .35, .64), (.075, .03, .7, -.15, .68, -.23, .53), (.095, 0, .42, .18, .31, .15, .08), (.095, -.03, .42, -.1, .22, -.32, .17)):
        P = [(X(a), Y(b)) for a, b in zip(q[::2], q[1::2])]
        for a, b in zip(P, P[1:]): g = math.atan2(b[1] - a[1], b[0] - a[0]); taca(cercle(*b, gr * s / 2, g - math.pi / 2, g + math.pi / 2, 10) + cercle(*a, gr * s / 2, g + math.pi / 2, g + 1.5 * math.pi, 10), k); k += 1


def rebló(u, y, z, on, mat, r=.0085): rev((u, y, z), [(r, 0), (r * .75, r * .55), (0, r * .8)], mat, on, 'z', 8, base=False)


def quaderna(u, y0, y1, on, mat='quaderna'):
    """Un perfil en T reblonat: el pla contra la paret i l'ànima cap a dins."""
    planxa(u - .055, u + .055, y0, y1, mat, on, .006, .008, .002); planxa(u - .008, u + .008, y0, y1, mat, on, .012, .045, .003); planxa(u - .025, u + .025, y0, y1, mat, on, .056, .008, .002)
    n = max(2, round((y1 - y0) / .2))
    for k in range(n):
        for s in (-1, 1): rebló(u + s * .038, y0 + (k + .5) * (y1 - y0) / n, .014, on, mat)


def reixa(u0, u1, y0, y1, fons, on, barres, dreta=True):
    """La reixa: el pou fosc de darrere, el marc cargolat i les barres; dins de `en`, enrasada a z = 0."""
    for a, b_, eix in ((u0, u1, 'h'), ):
        planxa(a, b_, y0, y1, 'pou', on, -fons)
        caixa(((a + b_) / 2, y0 - .005, -fons / 2), (b_ - a, .01, fons), 'pou', on, bis=0); caixa(((a + b_) / 2, y1 + .005, -fons / 2), (b_ - a, .01, fons), 'pou', on, bis=0)
        for x in (a - .005, b_ + .005): caixa((x, (y0 + y1) / 2, -fons / 2), (.01, y1 - y0, fons), 'pou', on, bis=0)
    f = .045
    planxa(u0 - f, u1 + f, y0 - f, y0 + .008, 'galva', on, 0, .01); planxa(u0 - f, u1 + f, y1 - .008, y1 + f, 'galva', on, 0, .01)
    planxa(u0 - f, u0 + .008, y0 + .008, y1 - .008, 'galva', on, 0, .01); planxa(u1 - .008, u1 + f, y0 + .008, y1 - .008, 'galva', on, 0, .01)
    for k in range(6):
        for y in (y0 - f * .45, y1 + f * .45): hexa((u0 + (k + .5) * (u1 - u0) / 6, y, .008), .01, .007, 'acer', on)
    for k in range(barres):
        t = (k + .5) / barres
        if dreta: caixa((u0 + t * (u1 - u0), (y0 + y1) / 2, -.012), (.012, y1 - y0, .032), 'galva', on, bis=.002)
        else: caixa(((u0 + u1) / 2, y0 + t * (y1 - y0), -.012), (u1 - u0, .012, .032), 'galva', on, bis=.002)
    for t in (.33, .67):
        if dreta: tubx([(u0, y0 + t * (y1 - y0), -.016), (u1, y0 + t * (y1 - y0), -.016)], .006, 'galva', on, rodo=.001, n=6)
        else: tubx([(u0 + t * (u1 - u0), y0, -.016), (u0 + t * (u1 - u0), y1, -.016)], .006, 'galva', on, rodo=.001, n=6)


def _rodo(w, h, r, n=7):
    """Els punts d'un rectangle de cantells rodons, centrat a l'origen."""
    return [(sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + k * 90 / (n - 1)) for k in range(n)]]


def contorn(u, y, w, h, r, z, t, mat, on):
    """Un tub (la goma, una junta) que segueix el cantell."""
    p = [(u + a, y + b_, z) for a, b_ in _rodo(w, h, r)]; return tubx([*p, p[0]], t, mat, on, rodo=.001, n=8)


def fulla(u, y, w, h, r, z, g, mat, on, bis=.006):
    """Una planxa de cantells rodons, amb l'aresta bisellada i sense la cara del darrere."""
    bm = bmesh.new(); p = _rodo(w, h, r); n = len(p)
    files = [[bm.verts.new((x * e, q * f, zz)) for x, q in p] for zz, e, f in ((0, 1, 1), (g - bis, 1, 1), (g, 1 - 2 * bis / w, 1 - 2 * bis / h))]
    for A, B in zip(files, files[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(files[-1]); bm.transform(GB @ ESPAI[0] @ T(u, y, z)); return obj('f', bm, mat, on=on)


def cou_oclusio(nom, atles, llocs={}, sense=(), prop=.5):
    """Com zona.cou, però sense llum cuita: color, normal, rugositat i oclusió (`_o`). atles: {nom: (la malla de Z.ajunta, mida)}. Surt a public/<nom>/.
    llocs: {peça: (x, y, z)}, on s'ha posat cada peça perquè no es facin ombra entre elles; en exportar, torna a l'origen.
    prop: fins a quants metres una cosa en fosqueix una altra.
    sense: malles que ja porten la seva textura (i la UV «bake»): només s'exporten, però fan ombra a les altres."""
    import bpy
    C.OUT = os.path.join(C.AQUI, '..', 'public', nom); os.makedirs(C.OUT, exist_ok=True); C.SAGNA = 3
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.light_settings.distance = prop
    textos.desfes(llocs); textos.a_atles({n: [o] for n, (o, _) in atles.items()})
    for n, (o, d) in atles.items(): C.desplega([o], .0011)
    for n, (o, d) in atles.items():
        for q, _ in atles.values(): q.hide_render = q is not o            # l'altra sala és al mateix lloc
        d = d // 4 if Z.RAPID else d; C.cycles(16); C.desa(C.cuina_([o], n, d, 'EMIT', 'color'), n + '.webp', 88)
        C.desa(C.cuina_([o], n + '_n', d, 'NORMAL', colorspace='Non-Color', normal_space='TANGENT'), n + '_n.webp', 86); C.desa(C.cuina_([o], n + '_r', d // 4, 'EMIT', 'rug', 'Non-Color'), n + '_r.webp', 88)
        C.cycles(64); C.desa(C.cuina_([o], n + '_o', d // 2, 'AO', colorspace='Non-Color'), n + '_o.webp', 90)
    nu = bpy.data.materials.new('nu'); tots = [p for o, _ in atles.values() for p in Z.separa(o)] + list(sense); bpy.ops.object.select_all(action='DESELECT')
    for o in tots:
        if o.name in llocs: o.data.transform(GB @ T(*[-c for c in llocs[o.name]]) @ GB.inverted())
        o.hide_render = False; o.data.materials.clear(); o.data.materials.append(nu); o.select_set(True)
        for q in [q for q in o.data.uv_layers if q.name != 'bake']: o.data.uv_layers.remove(q)
    bpy.ops.export_scene.gltf(filepath=os.path.join(C.OUT, nom + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='EXPORT', export_animations=False)
    print(nom.upper(), 'cares', {o.name: len(o.data.polygons) for o in tots}, flush=True)


def aparta(parts, pas=6.):
    """Separa unes peces fetes a l'origen, una al costat de l'altra al llarg de x. Torna els llocs, per a `cou_oclusio`."""
    llocs = {}
    for i, (k, L) in enumerate(parts.items()):
        llocs[k] = (i * pas, 0, 0); m = GB @ T(*llocs[k]) @ GB.inverted()
        for o in L: o.data.transform(m); o.data.update()
    return llocs
