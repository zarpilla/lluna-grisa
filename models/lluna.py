#!/usr/bin/env python3
"""
La Lluna Gris del pròleg (1644), vista de prop. Un sol catàleg de cràters per a dues imatges, que així encaixen:
  lluna    tota la lluna (equirectangular): color, i la normal en coordenades de la lluna
  tros     el tros on cau el raig (una graella plana, tangent al punt +Y, de ±TROS radis): color amb les ombres i la llum cuites (el sol no es mou),
           la normal, i el relleu (uint16, per deformar la malla). Al mig, la vall.
També hi copia Hèlix (../vesper/models/planetes, el mateix planeta de Vesper).

    python3 models/lluna.py [--rapid] [--mira carpeta]        surt a public/proleg/
"""
import math, os, sys
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'public', 'proleg'); VESPER = os.path.join(AQUI, '..', '..', 'vesper', 'models')
sys.path.insert(0, VESPER)
from planetes import Soroll, rampa  # noqa: E402

RAPID = '--rapid' in sys.argv
TROS = .42                                                # mig costat del tros, en radis de la lluna
SOL = np.array([-.86, .36, .40]); SOL = SOL / np.linalg.norm(SOL)      # (igual que a src/gris/proleg/main.ts)
VALL = .021                                               # el radi de la vall
r = np.random.default_rng(1644)


def cataleg(n, a, b, alfa, prop=None):
    """n cràters (direcció, radi), amb llei de potències entre a i b; `prop`: només a menys d'aquest angle de +Y."""
    x = r.random(n); rad = (a ** (1 - alfa) + x * (b ** (1 - alfa) - a ** (1 - alfa))) ** (1 / (1 - alfa))
    if prop is None: c = r.normal(size=(n, 3))
    else: u = r.uniform(-prop, prop, (n, 2)); c = np.stack([u[:, 0], np.ones(n), u[:, 1]], 1)
    return c / np.linalg.norm(c, axis=1, keepdims=True), rad, r.random(n), r.integers(0, 1 << 30, n)


GRANS = cataleg(2600, .008, .26, 2.0); XICS = cataleg(16000, .0011, .011, 2.35, TROS)


def perfil(d, rad, vell):
    """L'alçada d'un cràter (en radis del cràter), segons la distància al centre: el bol o el fons pla, la vora i el que en va saltar."""
    if rad > .05: h = np.where(d < .62, -.17, -.17 + .23 * np.clip((d - .62) / .38, 0, 1) ** 1.4) + .10 * np.clip(1 - d / .17, 0, 1) ** 1.3 + .008 * np.sin(d * 34) * np.clip((d - .62) * 8, 0, 1) * np.clip((1 - d) * 8, 0, 1)
    else: h = -.30 + .36 * np.clip(d, 0, 1) ** 2.1
    fora = .06 * np.clip(d, 1, None) ** -3.4 * np.clip((2.6 - d) / 1.6, 0, 1); return np.where(d < 1, h, fora) * (1 - .75 * vell) * min(1, (.03 / rad) ** .62)      # (com més grans, més plans)


def bony(alt, clar, P, finestra, cat, minim):
    """Suma els cràters a un relleu. `finestra(c, ext)`: el tall de la imatge on cau cadascun (o None)."""
    for c, rad, v, sem in zip(*cat):
        if rad < minim: continue
        jove = v < .035 and rad < .06; vell = 0 if jove else min(1, v * 1.15); ext = rad * (6 if jove else 2.6); t = finestra(c, ext)
        if t is None: continue
        Q = P[t]; d = np.arccos(np.clip(Q @ c, -1, 1)) / rad
        q = np.random.default_rng(sem); e1 = np.cross(c, [.3, .2, .9]); e1 /= np.linalg.norm(e1); e2 = np.cross(c, e1); a = np.arctan2(Q @ e2, Q @ e1)
        f = [q.uniform(0, 6.28) for _ in range(4)]; d2 = d * (1 + .05 * np.sin(a * 3 + f[0]) + .035 * np.sin(a * 5 + f[1]) + .02 * np.sin(a * 9 + f[2]))      # (rodons del tot, semblaven fets amb compàs)
        dins = np.clip(1 - d2, 0, 1); alt[t] = alt[t] * (1 - .55 * np.clip(dins * 4, 0, 1) * (1 - vell)) + perfil(d2, rad, vell) * rad
        if jove: ra = sum(np.exp(-((((a - q.uniform(-3.14, 3.14)) + math.pi) % math.tau - math.pi) / q.uniform(.03, .10)) ** 2) for _ in range(13)); clar[t] += np.where(d2 < 1.15, .42, np.clip(ra, 0, 1) * .34 * np.clip(1 - (d2 - 1) / 5, 0, 1) ** 1.5 + .2 * np.clip(2.1 - d2, 0, 1))
        else: clar[t] += np.where(d2 < .9, -.045, .05 * np.exp(-((d2 - 1.) / .12) ** 2)) * (1 - vell)


S1, S2, S3, S4 = Soroll(41), Soroll(44), Soroll(43), Soroll(97)
def base(P, fi):
    """El relleu gros, i la claror del terra: les mars, fosques i llises, i les terres altes."""
    mar = np.clip((S2.fbm(P * 1.15 + 3.1, 5) - .53) * 9, 0, 1); alt = (S1.fbm(P * 3, 6) - .5) * .030 * (1 - .6 * mar) + (S3.fbm(P * 26, 5 if fi else 3) - .5) * .0045 * (1 - .7 * mar)
    if fi: q = np.abs(S4.fbm(P * 60, 5) - .5); alt += (.10 - q) * .006 * (1 - .8 * mar) + (S3.fbm(P * 330, 4) - .5) * .0007
    return alt, mar


def color(P, mar, clar, fi):
    c = rampa(S1.fbm(P * 4 + 9, 6) * 1.5 - .25, [(0, '#66625f'), (.5, '#8d8883'), (1, '#b1aca5')]) / 255.; c = c * (1 - mar[..., None] * .52) + np.array([.19, .185, .19]) * mar[..., None] * .52
    g = S3.fbm(P * 90, 5) - .5; c *= (1 + .34 * g)[..., None]
    if fi: c *= (1 + .30 * (S4.fbm(P * 700, 3) - .5))[..., None]
    return np.clip(c * (1 + np.clip(clar, -.3, .75))[..., None], 0, 1)


def desa(a, nom, q=90): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, nom + '.webp'), quality=q, method=6); print(nom, a.shape, flush=True)


def sencera(w):
    h = w // 2; lon = (np.arange(w) + .5) / w * math.tau; lat = (.5 - (np.arange(h) + .5) / h) * math.pi
    P = np.stack([-np.cos(lon)[None] * np.cos(lat)[:, None], np.repeat(np.sin(lat)[:, None], w, 1), np.sin(lon)[None] * np.cos(lat)[:, None]], -1)
    def finestra(c, ext):
        f = np.nonzero(np.abs(lat - math.asin(c[1])) < ext)[0]
        if not len(f): return None
        k = max(math.cos(min(abs(math.asin(c[1])) + ext, math.pi / 2 - 1e-3)), 1e-3); lc = math.atan2(c[2], -c[0]) % math.tau
        g = np.arange(w) if ext / k >= math.pi else np.nonzero(np.abs((lon - lc + math.pi) % math.tau - math.pi) < ext / k)[0]; return np.ix_(f, g) if len(g) else None
    alt, mar = base(P, False); clar = np.zeros((h, w)); bony(alt, clar, P, finestra, GRANS, 5 / w)
    # la normal, en coordenades de la lluna
    X = P * (1 + alt)[..., None]; du = np.roll(X, -1, 1) - np.roll(X, 1, 1); dv = np.empty_like(X); dv[1:-1] = X[2:] - X[:-2]; dv[0], dv[-1] = dv[1], dv[-2]
    n = np.cross(dv, du); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12; n *= np.sign((n * P).sum(-1, keepdims=True)); pol = np.clip((np.abs(lat) - 1.5) * 20, 0, 1)[:, None, None]; n = n * (1 - pol) + P * pol
    desa(color(P, mar, clar, False), 'lluna'); desa(n * .5 + .5, 'lluna_n', 93)


def tros(n):
    u = (np.arange(n) + .5) / n * 2 - 1; X, Z = np.meshgrid(u * TROS, u * TROS); P = np.stack([X, np.ones_like(X), Z], -1); P /= np.linalg.norm(P, axis=-1, keepdims=True); pas = 2 * TROS / n
    def finestra(c, ext):
        if c[1] < .3: return None
        x, z = c[0] / c[1], c[2] / c[1]; e = ext / c[1] ** 2 * (1.1 if ext < .1 else 2.2); i0, i1 = (int((q + TROS) / pas) for q in (x - e, x + e)); j0, j1 = (int((q + TROS) / pas) for q in (z - e, z + e)); i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, n), min(j1, n)
        return np.s_[j0:j1, i0:i1] if i1 - i0 > 1 and j1 - j0 > 1 else None
    alt, mar = base(P, True); mar *= .5; clar = np.zeros((n, n)); bony(alt, clar, P, finestra, GRANS, 0); bony(alt, clar, P, finestra, XICS, 1.5 * pas)
    # la vall: un clot fondo amb les parets de roca, irregular, i el fons pla
    a = np.arctan2(Z, X); d = np.hypot(X, Z) / VALL; d *= 1 + .16 * np.sin(a * 2 + 1.1) + .09 * np.sin(a * 3 + .4) + .30 * (S4.fbm(P * 85, 4) - .5); k = np.clip((1.25 - d) / .5, 0, 1); k = k * k * (3 - 2 * k)
    serra = np.exp(-((d - 1.45) / .42) ** 2) * (.45 + 1.5 * np.abs(S4.fbm(P * 120, 5) - .5) * 2); alt = alt * (1 - k) - .0125 * k + serra * .0088
    # el pendent i la normal
    gx, gz = np.gradient(alt, pas, axis=1), np.gradient(alt, pas, axis=0); N = np.stack([-gx, np.ones_like(gx), -gz], -1) + (P - np.array([0, 1, 0])); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    # les ombres: de cada punt cap al sol, si alguna cosa el tapa (la lluna és corba: l'horitzó baixa)
    f = 2 if n > 2048 else 1; A = alt[::f, ::f]; m = A.shape[0]; p2 = pas * f; h = np.hypot(SOL[0], SOL[2]); dx, dz = SOL[0] / h, SOL[2] / h; ombra = np.full((m, m), 9., np.float32); J, I = np.meshgrid(np.arange(m), np.arange(m), indexing='ij'); s = 1.5
    pend = (SOL[1] + X[::f, ::f] * SOL[0] + Z[::f, ::f] * SOL[2]) / h                      # l'altura del sol a cada punt
    while s < (90 if RAPID else 330):
        i, j = I + dx * s, J + dz * s; i0, j0 = np.clip(np.rint(i).astype(int), 0, m - 1), np.clip(np.rint(j).astype(int), 0, m - 1); L = s * p2; v = pend - (A[j0, i0] - A - L * L / 2) / L; ombra = np.minimum(ombra, v); s *= 1.035; s += .4
    ll = np.clip(ombra / .05 + .5, 0, 1); ll = np.repeat(np.repeat(ll, f, 0), f, 1)
    # el rebot del cel i la foscor dels clots
    def suau(q, k):
        for eix in (0, 1): c = np.cumsum(np.concatenate([np.repeat(np.take(q, [0], eix), k + 1, eix), q, np.repeat(np.take(q, [-1], eix), k, eix)], eix), eix); q = (np.take(c, range(2 * k + 1, c.shape[eix]), eix) - np.take(c, range(0, c.shape[eix] - 2 * k - 1), eix)) / (2 * k + 1)
        return q
    clot = sum(np.clip((suau(alt, int(k * n / 4096)) - alt) / (k * 2 * TROS / 4096) * 1.1, 0, .8) for k in (6, 22, 70)) / 2
    c = color(P, mar, clar, True); roca = np.clip((1 - N[..., 1]) * 6, 0, 1)[..., None]; c = c * (1 - .25 * roca)
    dins = np.clip((1.05 - d) / .5, 0, 1)[..., None]; c = c * (1 - dins * .55) + np.array([.33, .36, .30]) * dins * .55      # a la vall, el terra ja no és gris del tot
    v = Image.fromarray((np.dstack([np.clip(c, 0, 1), np.clip(ll * (1 - .45 * clot), 0, 1)]) * 255 + .5).astype(np.uint8)); a4 = np.array(v)
    desa(a4[..., :3] / 255., 'tros', 90); desa(np.dstack([a4[..., 3] / 255., np.clip(1 - clot, 0, 1), np.clip(k, 0, 1)]), 'tros_l', 88); desa(N * .5 + .5, 'tros_n', 93)
    g = 513; ix = np.clip(np.rint(np.linspace(0, n - 1, g)).astype(int), 0, n - 1); R = suau(alt, max(1, n // 1400))[np.ix_(ix, ix)]; a0, a1 = -.05, .03; (np.clip((R - a0) / (a1 - a0), 0, 1) * 65535).astype('<u2').tofile(os.path.join(OUT, 'tros.bin')); print('relleu', R.min(), R.max())
    if '--mira' in sys.argv: L = np.clip((N @ SOL), 0, 1) * ll; q = np.clip(c * (L * 2.4 + .05 * (1 - clot))[..., None], 0, 1) ** .8; Image.fromarray((q * 255).astype(np.uint8)).resize((1600, 1600), 1).save(os.path.join(sys.argv[sys.argv.index('--mira') + 1], 'tros.png')); m = n // 2; w = n // 9; Image.fromarray((q[m - w:m + w, m - w:m + w] * 255).astype(np.uint8)).resize((1000, 1000), 1).save(os.path.join(sys.argv[sys.argv.index('--mira') + 1], 'vall.png'))


os.makedirs(OUT, exist_ok=True)
tros(1024 if RAPID else 4096); sencera(1024 if RAPID else 4096)
Image.open(os.path.join(VESPER, 'planetes', 'helix.jpg')).save(os.path.join(OUT, 'helix.webp'), quality=88, method=6)
