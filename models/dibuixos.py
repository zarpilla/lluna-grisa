"""
Els dibuixos que tapaven els vidres de l'escola (1816): el poble va omplir l'aula d'aigua d'amagat, i els deures de dilluns («dibuixeu un riu») van servir perquè des
de la plaça no es veiés. Els de baix, l'aigua els ha desenganxat; en queden uns quants i la cinta dels altres.

    blender -b -P models/dibuixos.py -- --render carpeta [--rapid]
    blender -b -P models/dibuixos.py                                public/dibuixos

Al joc: src/gris/escola.ts. En coordenades de l'escola (escola.py), entre el bastiment i el vidre, de cara a la plaça.
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
import zona as Z
import cuina as C
from mathutils import Vector
from peces_cisterna import GB, obj
from cuina import G, M
from metall import cou_oclusio

C.LLEU = True
P = {'dibuixos': []}; ON = P['dibuixos']; rnd = random.Random(16)
FIN = (-.2, 2.6, 5.3); COLS = (-.62, -.25, .25, .62); FILES = (2.30, 2.055, 1.755, 1.47, 1.18); ZV = 3.890      # el centre de cada finestra, les columnes i les files de fulls, i el pla (el vidre és a 3,9)
W, H = .345, .235
# de cada finestra, els que encara hi són: (columna, fila): com pengen (0, bé; 1, d'una sola cantonada; 2, moll i arrugat, a tocar de l'aigua)
HI_SON = ({(0, 0): 0, (1, 0): 0, (3, 0): 0, (0, 1): 0, (1, 1): 1, (3, 1): 0, (0, 2): 0}, {(0, 0): 0, (2, 0): 0, (3, 0): 0, (0, 1): 0, (2, 1): 0, (3, 1): 1, (3, 2): 0, (0, 3): 2}, {(0, 0): 0, (1, 0): 0, (2, 0): 0, (1, 1): 0, (3, 1): 0})


def mats():
    def simple(nom, a, b_, esc=14, brut=.3, q=0., taca='#8a7a55'):
        g = G(nom); n = g.soroll(esc, 6); c = g.mes(g.rampa(n, .3, .7), a, b_)
        if q: c = g.mes(g.op('MULTIPLY', g.rampa(g.soroll(5, 6, .6), .48, .62), q), c, taca)
        M[nom] = g.fi(c, .92, g.soroll(60, 4), .0002, 0., pols=.1, brut=brut)
    simple('full', '#d9cfb4', '#e6dec7', 5, .35, .35); simple('fullm', '#a89d7c', '#c0b592', 6, .5, .7, '#5f6648'); simple('cinta', '#a88f56', '#c0a86c', 9, .3)
    for nom, a, b_ in (('blau', '#3a6c94', '#5486ab'), ('blaufosc', '#2c4f74', '#41668b'), ('groc', '#cda03a', '#dcb557'), ('verd', '#4f7f47', '#6c9a60'), ('vermell', '#a8452f', '#bd604a'), ('negre', '#3a3733', '#56524b'), ('marro', '#7a5636', '#94704c')): simple(nom, a, b_, 90, 0.)


def full(cx, cy, com, k):
    """Un full enganxat pels dos caps de dalt, amb un dibuix de cera. `com`: vegeu HI_SON."""
    a = rnd.gauss(0, .035); w, h = W * rnd.uniform(.94, 1), H * rnd.uniform(.94, 1.02); dz = rnd.uniform(0, .002); s1 = rnd.choice((-1, 1)); cu = rnd.uniform(.004, .012)
    if com == 1: a = s1 * .62; cx -= s1 * .03; cy -= .03
    def sup(u, v, z=0.):
        """De (u, v) dins del full (0–1, v cap amunt) a l'escola. Es corba cap a dins (−z), més com més avall."""
        x, y = (u - .5) * w, (v - 1) * h; baix = (1 - v) ** 2; e = -cu * baix * (1 + 1.6 * abs(u - .5) * 2)
        if com == 1: e -= .03 * ((1 - v) * .7 + (u if s1 > 0 else 1 - u) * .5) ** 2
        if com == 2: e -= .035 * baix + .006 * math.sin(u * 13) * (1 - v); x *= 1 - .12 * baix; y *= 1 - .10 * (1 - v)
        return Vector((cx + x * math.cos(a) - y * math.sin(a), cy + h / 2 + x * math.sin(a) + y * math.cos(a), ZV - dz + e + z))
    bm = bmesh.new(); n, m = 12, 10; V = [[[bm.verts.new(sup(i / n, j / m, z)) for i in range(n + 1)] for j in range(m + 1)] for z in (0, -.0006)]
    for q, L in enumerate(V):
        for j in range(m):
            for i in range(n): f = (L[j][i], L[j][i + 1], L[j + 1][i + 1], L[j + 1][i]); bm.faces.new(f if q == 0 else f[::-1])
    bm.transform(GB); obj('full', bm, 'fullm' if com == 2 else 'full', True, ON)
    def tra(p, r, mat, tanca=False):
        """Un traç de cera: una cinta plana damunt del full. `p`: punts (u, v); `r`: el gruix (m)."""
        p = [(max(.02, min(.98, u)), max(.03, min(.97, v))) for u, v in p]; p = p + p[:1] if tanca else p; bm = bmesh.new(); A = []
        for i, (u, v) in enumerate(p):
            q0, q1 = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; du, dv = (q1[0] - q0[0]) * w, (q1[1] - q0[1]) * h; l = math.hypot(du, dv) or 1; g = r * rnd.uniform(.8, 1.2); nu, nv = -dv / l * g / w, du / l * g / h
            A.append([bm.verts.new(sup(u + s * nu, v + s * nv, .0005 + tra.z)) for s in (-1, 1)])
        for B, D in zip(A, A[1:]): bm.faces.new((B[0], D[0], D[1], B[1]))
        bm.transform(GB); obj('tra', bm, mat, True, ON); tra.z += .00003
    tra.z = 0.
    f0, am = rnd.uniform(0, 6), rnd.uniform(.05, .12); y0 = rnd.uniform(.28, .5); ones = rnd.choice((1.2, 1.8, 2.5)); riu = lambda t, d=0.: (t, y0 + am * math.sin(t * math.tau * ones + f0) - .12 * (t - .5) + d)
    for d in (-.09, -.045, 0, .045, .09)[:rnd.choice((3, 4, 5))]: tra([riu(t / 26, d + rnd.gauss(0, .004)) for t in range(1, 26)], .0042, rnd.choice(('blau', 'blau', 'blaufosc')))
    c, r = (rnd.choice((.16, .84)), .82), .075
    if k % 3 != 1: tra([(c[0] + r * math.cos(t) * h / w, c[1] + r * math.sin(t)) for t in [j / 14 * math.tau for j in range(14)]], .004, 'groc', True); [tra([(c[0] + q * math.cos(t) * h / w, c[1] + q * math.sin(t)) for q in (.10, .15)], .0025, 'groc') for t in [j / 8 * math.tau for j in range(8)]]
    x = .5 + rnd.uniform(-.12, .12); y = riu(x)[1] + .14
    if k % 4 == 0:      # una casa
        tra([(x - .09, y), (x - .09, y + .17), (x + .09, y + .17), (x + .09, y), (x - .09, y)], .0028, 'marro'); tra([(x - .12, y + .16), (x, y + .30), (x + .12, y + .16)], .0032, 'vermell'); tra([(x, y), (x, y + .09)], .005, 'marro')
    elif k % 4 == 1:    # una barca
        y -= .10; tra([(x - .11, y + .06), (x - .06, y), (x + .06, y), (x + .11, y + .06), (x - .11, y + .06)], .0035, 'vermell'); tra([(x, y + .06), (x, y + .27)], .002, 'negre'); tra([(x + .01, y + .25), (x + .09, y + .10), (x + .01, y + .10)], .003, 'groc')
    elif k % 4 == 2:    # dos ninots que es donen la mà
        for d, q in ((-.06, .85), (.06, 1.05)):
            u = x + d; tra([(u + .022 * math.cos(t), y + .22 * q + .036 * math.sin(t)) for t in [j / 9 * math.tau for j in range(9)]], .0022, 'negre', True); tra([(u, y + .18 * q), (u, y + .08)], .0022, 'negre'); tra([(u - .025, y), (u, y + .08), (u + .025, y)], .0022, 'negre'); tra([(u - .05, y + .13), (u + .05, y + .13)], .0022, 'negre')
    else:               # un peix i un arbre
        u, v = .3, riu(.3)[1]; tra([(u + .05 * math.cos(t), v + .035 * math.sin(t)) for t in [j / 11 * math.tau for j in range(11)]], .003, 'vermell', True); tra([(u - .05, v), (u - .09, v + .035), (u - .09, v - .035), (u - .05, v)], .003, 'vermell')
        tra([(.7, y - .02), (.7, y + .15)], .0045, 'marro'); [tra([(.7 + q * math.cos(t) * h / w, y + .23 + q * math.sin(t)) for t in [j / 10 * math.tau for j in range(10)]], .0045, 'verd', True) for q in (.03, .06, .09)]
    for j in range(rnd.choice((3, 6))): u = rnd.uniform(.08, .92); v = max(.05, riu(u)[1] - .19); tra([(u, v), (u + .01, v + .06)], .002, 'verd')
    for s in (-1, 1):
        if com != 1 or s == -s1: q = sup(.5 + s * .47, .97); cinta(q.x, q.y, s * .7 + rnd.gauss(0, .15))


def cinta(x, y, gir, tros=False):
    """Un bocí de cinta de pintor, groga de vella; `tros`: amb la punta del full que s'hi va quedar."""
    def pla(pts, mat, z): bm = bmesh.new(); bm.faces.new([bm.verts.new((x + u * math.cos(gir) - v * math.sin(gir), y + u * math.sin(gir) + v * math.cos(gir), z)) for u, v in pts]); bm.transform(GB); obj('cinta', bm, mat, False, ON)
    l = rnd.uniform(.019, .027); pts = [(-l, -.009), (l, -.009 + rnd.gauss(0, .001)), (l + rnd.gauss(0, .002), .009), (-l, .009)]; pla(pts, 'cinta', ZV + .0035); pla(pts[::-1], 'cinta', ZV + .0030)
    if tros: t = [(-.03, -.028), (.004, -.022), (.022, .004), (-.008, .012)]; pla(t, 'full', ZV + .002); pla(t[::-1], 'full', ZV + .0015)


def fes():
    k = 0
    for m, hi in zip(FIN, HI_SON):
        for j, y in enumerate(FILES):
            for i, x in enumerate(COLS):
                if (i, j) in hi: full(m + x, y, hi[(i, j)], k); k += 1; continue
                for s in (-1, 1):
                    if rnd.random() < (.7 if y > 1.6 else .4): cinta(m + x + s * W * .46 + rnd.gauss(0, .006), y + H * .47 + rnd.gauss(0, .006), s * .7 + rnd.gauss(0, .2), rnd.random() < .3)


def main():
    mats(); fes()
    if '--render' in Z.ARGS: return Z.imatges({'tots': ((2.55, 1.9, 7.6), (2.55, 1.75, 3.9), 42), 'prop': ((2.6, 1.95, 5.4), (2.6, 1.85, 3.9), 50)})
    cou_oclusio('dibuixos', {'dibuixos': (Z.ajunta(P), 2048)})


main()
